// Code with lines of its own in a question, its options or what is said of the answer. Every other line break of a lesson
// becomes a space, but a program on one line can't be read, and Python means something else there. So code keeps its lines,
// between two rows of three backticks: the page shows what stands there as code (lesson.js). Claude may write those rows,
// or one pair of single backticks round all of it, wherever in the text it starts and ends, or a pair round each line, or only
// the lines: then they are known by what they say.

// The rows, with what stands between them. A name after the first ("```python") is left out.
const FENCE = /```[\w+#-]*[^\S\n]*\n([\s\S]*?)\n[^\S\n]*```(?!`)[^\S\n]*/;
const fence = (code) => `\`\`\`\n${code}\n\`\`\``;
const oneBreak = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
const flat = (text) => text.replace(/\s+/g, (run) => (run.includes('\n') ? ' ' : run));
const indentOf = (line) => line.match(/^\s*/)[0].length;

// Lines that can only be code...
const SURE = [
  /^(?:const|var) [\w{[].* ?=|^let \w+ = .*;$|^(?:async )?function \w*\(.*\) ?\{|^console\.log\(|^#include\b/,
  /^def \w+\(.*\).*:|^import [a-z][\w.]*(?: as \w+)?(?:, [\w.]+)*$|^from [\w.]+ import [\w*(]/,
  /^(?:\w+(?:, ?\w+)* = )?(?:[\w\])'"]+\.[a-z_]\w{2,}|print|printf|len|range|input|int|str|float|list|dict|set|sorted|type|enumerate|zip)\(.*\)$/,
  /^[\w.]+\(.*\);$|^(?:return|cout|System\.out)\b.*;$|^(?:for|while|if) ?\(.*\) ?\{$/,
  /^[\w.[\]'"]+ (?:[-+*/%]|\/\/|\*\*)= ./, // total += n
  /^\w+ = (?:['"].*['"]|[[{][\]}]|\{.*:.*|[[({].*['"].*)$|^[a-z_]\w+ = \[.*,.*\]$/, // word = 'cat', nums = [2, 4]
  /^SELECT (?:\*|\w)|^INSERT INTO \w|^DELETE FROM \w|^CREATE TABLE \w|^UPDATE \w+ SET\b/,
  /^<\/?[a-z][\w-]*(?: [\w-]+(?:=.*)?)?\/?>/, // <p>, <a href="…">
  /^>>> ?\S|^\$ [a-z][\w-]* \S/,
];
// ...a line that opens a block, sure where the next one is set in under it, as prose with a colon is not...
const OPENS = /^(?:for \w+(?:, ?\w+)* in \S.*|while (?:True|\w+|.*[=<>()[\]].*)|(?:el)?if (?:not )?(?:\w+|.*[=<>%()[\]].*| in .*)|with \w+\(.*|class \w+(?:\(.*\))?|try|except.*|finally|else):$/;
// ...and lines that are code beside such a one: a value given to a name, a word of the language, a comment, a bracket.
const BESIDE = [
  /^[\w.]+(?:\[.*?\])*(?:, ?[\w.]+(?:\[.*?\])*)* ?= ?\S/,
  /^[\w.]+\(.*\)[;:]?$|^(?:for|while|if|elif|else|with|try|except|finally|class)\b.*:/,
  /^(?:pass|break|continue|return\b.*|raise\b.*|assert\b.*|del \w.*|global \w.*|@\w.*|\} ?else ?\{)$/,
  /^(?:#|\/\/|--|\/\*|\*\/)/,
  /^[\])}]+[,;]?$|^\S.*[{;]$/,
  /^(?:FROM|WHERE|AND|OR|(?:LEFT |RIGHT |INNER |FULL )?(?:OUTER )?JOIN|ON|GROUP BY|ORDER BY|HAVING|LIMIT|SET|VALUES)\b/,
];
// Words in a row, as only a sentence has them: what is in quotes or in a comment doesn't count.
const isProse = (line) => /(?:^|\s)(?:[\p{L}’']+,? ){3,}[\p{L}’']+/u.test(line.replace(/(['"])(?:(?!\1).)*\1/g, '0').replace(/(?:#|\/\/|--).*$/, ''));

// Where code stands among the lines, as [first, after the last] of each piece.
function codeIn(lines) {
  if (lines.some((l) => l.includes('```'))) return []; // a row with none to end it
  // A question that speaks of a program or of what is printed: names that are given values are then code, too ("x = 5"),
  // which in a sum may be what is known.
  const about = /\b(?:code|program|script|snippet|prints?|printed|Python|JavaScript)\b/i.test(lines.filter((l) => !BESIDE.some((r) => r.test(l))).join(' '));
  const kinds = lines.map((line, i) => {
    const [t, next] = [line.trim(), lines[i + 1] ?? ''];
    if (!t) return 'empty';
    if (SURE.some((r) => r.test(t)) || (OPENS.test(t) && next.trim() && indentOf(next) > indentOf(line))) return 'sure';
    if (isProse(t)) return 'prose';
    if (/^[\w.]+(?:, ?[\w.]+)* = \S/.test(t) && about) return 'sure';
    return BESIDE.some((r) => r.test(t)) ? 'beside' : 'other';
  });
  const pieces = [];
  for (let i = 0; i < lines.length; i++) {
    if (kinds[i] !== 'sure' && kinds[i] !== 'beside') continue;
    let [end, sure, shell] = [i, false, false];
    for (let k = i; k < lines.length && kinds[k] !== 'prose'; k++) {
      if (kinds[k] === 'empty') continue;
      // Set in under a line of code, or printed under what was typed in a shell, a line belongs to it.
      if (kinds[k] === 'other' && !(shell && !lines[k].trim().endsWith('?')) && !(indentOf(lines[k]) > indentOf(lines[i]))) break;
      sure ||= kinds[k] === 'sure';
      shell ||= /^\s*>>>/.test(lines[k]);
      end = k + 1;
    }
    if (sure) pieces.push([i, end]);
    i = Math.max(i, end - 1);
  }
  return pieces;
}
// The pieces of code over several lines between one pair of backticks, "What does `x = 1\nprint(x)` print?", as [from, to, code]
// of each in the text. A pair on one line is a word of its sentence, and stays one.
const LANGUAGE = /^[^\S\n]*(?:python3?|py|javascript|js|typescript|ts|java|kotlin|ruby|php|sql|html|css|json|bash|cpp|c\+\+|csharp|c#)[^\S\n]*\n(?=[^\S\n]*\S)/i;
const OR_A_WORD = /^[^\S\n]*(?:c|r|go|rust|swift|sh|shell|console)[^\S\n]*\n/i; // one of these only over code: `c\nb\na` may be what is printed
const MOST = 60; // backticks in a text, or rows of them: no question has so many
const filled = (code) => code.split('\n').filter((l) => l.trim());
const isCode = (lines) => {
  const [known] = codeIn(lines);
  return known?.[0] === 0 && known[1] === lines.length;
};
const balanced = (code) => ['()', '[]', '{}'].every(([open, shut]) => code.split(open).length === code.split(shut).length);
const OPEN = /\S[^\S\n]+$/;
const isProgram = (code) => !OPEN.test(code) && code.split('`').length % 2 === 1 && balanced(code) && filled(code).length > 1 && isCode(filled(code.replace(LANGUAGE, '')));
function pairs(text) {
  const runs = [...text.matchAll(/`+/g)];
  const found = [];
  if (runs.length > MOST) return found;
  for (let i = 0; i < runs.length; i++) {
    const { 0: ticks, index: at } = runs[i];
    const from = at + ticks.length;
    const ends = runs.flatMap((run, k) => (k > i && run[0] === ticks ? [k] : []));
    if (!ends.length) continue;
    let end = ends[0];
    const between = (k = end) => text.slice(from, runs[k].index);
    // Code can have backticks of its own, as JavaScript has round `Hi ${name}`: after a space ("const a = `x`;") one opens such a
    // text, if there is a whole program up to a later one, and what holds several lines goes on until its brackets are closed.
    if (OPEN.test(between())) end = ends.find((k) => isProgram(between(k))) ?? end;
    if (filled(between()).length > 1) {
      if (!balanced(between())) end = ends.find((k) => balanced(between(k))) ?? end;
      // Its first line is set in as far as the backtick is that it starts after.
      const margin = text.slice(text.lastIndexOf('\n', at) + 1, at);
      let code = `${margin.trim() ? '' : margin}${between()}`.replace(LANGUAGE, '');
      if (OR_A_WORD.test(code) && isCode(filled(code.replace(OR_A_WORD, '')))) code = code.replace(OR_A_WORD, '');
      // Where a backtick is left over in the text, what stands between two of them may be the words of a sentence.
      if (runs.length % 2 === 0 || isCode(filled(code))) found.push([at, runs[end].index + ticks.length, code]);
    }
    i = end;
  }
  return found;
}
// A program with each of its lines in a pair of backticks of its own, on lines of their own: one pair round all of it.
const LINE_BY_LINE = /^[^\S\n]*`[^`\n]+`[^\S\n]*(?:\n\s*`[^`\n]+`[^\S\n]*)+$/gm;
const inOne = (text) =>
  text.replace(LINE_BY_LINE, (run) => {
    const code = run.replace(/`/g, '');
    return isCode(filled(code)) ? `${code.replace(/\S/, '`$&').trimEnd()}\`` : run;
  });
// Code without the empty lines round it, the spaces at the ends of its lines, and those all of them start with.
function trimmed(lines) {
  const all = lines.map((l) => l.trimEnd());
  while (all.length && !all[0]) all.shift();
  while (all.length && !all.at(-1)) all.pop();
  const margin = Math.min(...all.filter(Boolean).map(indentOf));
  return all.map((l) => l.slice(margin)).join('\n');
}

// What a text is made of, in order: { words } and { code }.
export const pieces = (text) =>
  String(text)
    .split(FENCE)
    .map((part, i) => (i % 2 ? { code: part } : { words: part.trim() }))
    .filter((p) => p.code || p.words);

// The text on one line, but for the code in it, which keeps its lines in rows of its own. lines: the words keep theirs, too.
// Done again it changes nothing.
const LONGEST = 5000; // no text of a question may be so long, so none longer is searched
export function keepCode(text, lines = false) {
  const put = lines ? oneBreak : flat;
  if (!text.includes('\n') || text.length > LONGEST) return put(text);
  const out = [];
  let found = false;
  const isWords = (k) => out.length + k >= 0 && !out.at(k).startsWith('```');
  const add = (code) => {
    if (!code) return;
    if (isWords(-1)) out.push(...[out.pop().replace(/\s*\($/, '')].filter(Boolean));
    out.push(fence(code));
    found = true;
  };
  const say = (words) => {
    let said = put(words).trim();
    // What ends the sentence that the code stands in goes with its words: "What does this print:" and "?", or nowhere.
    const [ends] = (out.length && !isWords(-1) && said.match(/^[.,;:!?)]+(?=\s|$)/)) || [''];
    said = said.slice(ends.length).trim();
    if (/[!?]/.test(ends) && isWords(-2) && !/[.!?]$/.test(out.at(-2))) out[out.length - 2] = `${out.at(-2).replace(/[\s:,]+$/, '')}${ends.match(/[!?]/)[0]}`;
    if (said) out.push(said);
  };
  // Lines with no backticks round them.
  const read = (part) => {
    const rows = part.split('\n');
    let from = 0;
    for (const [first, after] of codeIn(rows)) {
      say(rows.slice(from, first).join('\n'));
      add(trimmed(rows.slice(first, after)));
      from = after;
    }
    say(rows.slice(from).join('\n'));
  };
  text.split(FENCE).forEach((between, i) => {
    if (i % 2) return add(trimmed(between.split('\n')));
    const part = inOne(between);
    let from = 0;
    for (const [start, end, code] of pairs(part)) {
      read(part.slice(from, start));
      add(trimmed(code.split('\n')));
      from = end;
    }
    read(part.slice(from));
  });
  return found ? out.join('\n') : put(text);
}

// The text with its code on one line, too, and without the rows round it, for a list, a tooltip or a length...
export const onOneLine = (text) => (text.includes('```\n') ? flat(pieces(text).map((p) => p.words ?? p.code).join(' ')) : text);
// ...and its words alone.
export const wordsOnly = (text) => (text.includes('```\n') ? pieces(text).flatMap((p) => p.words ?? []).join(' ') : text);

// Whether a text speaks of a line by its number, "line 3" or "lines 3 and 4", so that whoever reads it needs numbers to
// look at. In the other languages a lesson is often in, too.
const BY_NUMBER = /(?<!\p{L})(?:lines?|zeilen?|lignes?|l[ií]neas?|linhas?|righ?[ae]|regels?) \d|第\s*\d+\s*行/iu;
export const namesLine = (text) => BY_NUMBER.test(text);
// Or by its place, "the last line", which is told in English only. Not the last line of a letter, or of people, one that is
// drawn, or what it all comes to.
const BY_PLACE = /(?<!\b(?:draw|sketch|rule|trace|extend|queue in) )\b(?:the|this|that|its) (?:very )?(?:first|second|third|fourth|fifth|next|last|top|bottom) lines?\b(?! of (?!the (?:code|program|function|loop)|its|`)| is (?:that|this)\b|:)/i;
export const pointsAtLine = (text) => namesLine(text) || BY_PLACE.test(text);
