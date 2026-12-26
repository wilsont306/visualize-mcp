// Code with lines of its own in a question, its options or what is said of the answer. Every other line break of a lesson
// becomes a space, but a program on one line can't be read, and Python means something else there. So code keeps its lines,
// between two rows of three backticks: the page shows what stands there as code (lesson.js). Claude may write those rows,
// or only the lines: they are known by what they say.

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
  const add = (code) => {
    if (code) out.push(fence(code));
    found ||= Boolean(code);
  };
  const say = (words) => words.trim() && out.push(put(words).trim());
  text.split(FENCE).forEach((part, i) => {
    if (i % 2) return add(trimmed(part.split('\n')));
    const rows = part.split('\n');
    let from = 0;
    for (const [first, after] of codeIn(rows)) {
      say(rows.slice(from, first).join('\n'));
      add(trimmed(rows.slice(first, after)));
      from = after;
    }
    say(rows.slice(from).join('\n'));
  });
  return found ? out.join('\n') : put(text);
}

// The text with its code on one line, too, and without the rows round it, for a list, a tooltip or a length...
export const onOneLine = (text) => (text.includes('```\n') ? flat(pieces(text).map((p) => p.words ?? p.code).join(' ')) : text);
// ...and its words alone.
export const wordsOnly = (text) => (text.includes('```\n') ? pieces(text).flatMap((p) => p.words ?? []).join(' ') : text);
