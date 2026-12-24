// How a typed answer is read and compared: as the student meant it, whatever keyboard typed it. A phone types curly
// quotes for straight ones and, in many countries, a comma for the decimal point; a maths keyboard types a minus sign
// for a hyphen. (No document here: the unit tests read it in Node.)

// The quotes a phone or a word processor types in place of the straight ones: the straight one, then how to find them.
const CURLY = [
  ["'", /[‘’‚‛]/, /[‘’‚‛]/g],
  ['"', /[“”„‟]/, /[“”„‟]/g],
];
// The typed text with its curly quotes made straight, where the answer it is checked against has none of that kind:
// a phone types ‘kiwi’ for 'kiwi'. Where the answer has curly quotes of its own, the typed ones stay as they are.
export function straighten(typed, answer) {
  let s = String(typed);
  for (const [straight, has, all] of CURLY) if (!has.test(String(answer))) s = s.replace(all, straight);
  return s;
}
// Output as it is compared: lines without trailing spaces, no blank lines at the end. A prediction is compared more
// loosely, ignoring all spaces, since "[1,2]" and "[1, 2]" mean the same to a student, and with the curly quotes a
// phone types as the straight ones Python printed. Capitals count: Python prints what it prints.
export const sameOutput = (a, b) => tidyOut(a) === tidyOut(b);
export const samePrediction = (typed, out) => tidyOut(straighten(typed, out)).replace(/\s+/g, '') === tidyOut(out).replace(/\s+/g, '');
function tidyOut(s) {
  const lines = String(s).replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd());
  while (lines.length && !lines.at(-1)) lines.pop();
  return lines.join('\n');
}

// ---- A typed answer against one the lesson accepts ----
// The same answer is right however it was typed. But in code, a sum or a time, one sign or one space can be all that a
// wrong answer has wrong, so each rule names what it must not let through.

// The text as a plain keyboard types it, whichever apostrophe or dash is in it: "it’s", "1914–1918", "−5", "5′10″".
const plain = (s) => straighten(s, '').replace(/′/g, "'").replace(/″/g, '"').replace(/[‐‑–−]/g, '-').toLowerCase().replace(/\s+/g, ' ');
// The text without the quotes or backticks it stands in. Quotes that close before its end are its own, as in
// ' '.join(words), and so are a space just inside them and the backticks of a JavaScript template, `Hi ${name}`.
// Each quote has a half of the pattern to itself, so that a character fits in one way only. (In one for both, an apostrophe
// fitted in two, and a text with n of them took 2^n tries.)
const unwrapped = (s) => s.trim().replace(/^`((?!.*\$\{)[^`]+)`$/, '$1').replace(/^(?:"(?! )([^"]+)(?<! )"?|'(?! )((?:[^']|(?<=\p{L})'(?=\p{L}))+)(?<! )'?)$/u, '$1$2');
// Nor a sentence's marks round it. Its own stay: ".5" is not "5", "!x" is not "x", "./a" is not "/a", ".*a" is not "*a",
// "...list" is not "list", "?a=1" is not "a=1", "cd .." is not "cd", "sudo !!" is not "sudo", "a\." is not "a\?", and where
// there is no word, "n!" is not "n".
const START = /^(?:[\s;:]|[.,](?!\d|\.?\/|[*+{]|\.\. ?\p{L}\S*$))+/u;
const END = /( \.+| !!|\/\.\.|\\.)?[\s.,;:!?]*$/;
const END_OF_SUM = /( ?(?:!!?|\?)|\\.)?[\s.,;:!?]*$/;
function bare(s) {
  const t = unwrapped(s).replace(/\p{L}{2}/u.test(s) ? END : END_OF_SUM, '$1').replace(START, '');
  return t === s ? s : bare(t);
}
// The f or r of a string in Python, which is part of it. But in "f'(x) + r'(x)" they are functions.
const PREFIX = /(?<![\p{L}\p{N}_])(?:f(?=.[^'"]*\{)|r(?!'[^']*'\())/.source;
// Where no quote in the answer opens a string, each is a sign after a number or a letter: 5'10", 40° 26' 46", y''. There a " is
// two of ', and a space beside a unit, or before the last one, changes nothing. The last unit may be left out where another
// before it tells what it is, 5'10 or 9" by 13, but not in 1' = 12".
const PRIMES = new RegExp(`^(?!.*${PREFIX}'[^']*')${/(?:[^'"]*(?:\p{N}['"]+|[\p{L})]'+))+[^'"]*$/u.source}`, 'u');
const UNIT = /(?<=\p{N}) ?('+)(?: (?=[\p{L}\p{N}]))?| ('+)$/gu;
const TOLD = /\p{N}[°'][^=]*(?<![\p{L}_](?<!'x)\p{N}*)\p{N}('+)$/u;
function primed(t, a) {
  [t, a] = [t, a].map((s) => s.replace(/"/g, "''").replace(UNIT, '$1$2'));
  const last = a.match(TOLD)?.[1];
  return [last ? t.replace(/(?<=\p{N})[\s.,;:!?]*$/u, last) : t, a];
}
// What a typed answer still has round it goes too, where it is not the lesson's own: quotes, "?" or "..." in front, and marks
// after it, even after a mark of the lesson's own: "n!?" is "n!". But the same mark again is another answer: "n!!", or "x''"
// for "x'".
const BEFORE = /^(?:['"](?! )|(?:\?|\.{3})(?=.*[\p{L}\p{N}]))+/u;
const AFTER = /(?:[\s.,;:!?]|(?<! )['"])*$/;
function stripped(t, a) {
  if (!/^[.,!?'"]/.test(a)) t = t.replace(BEFORE, '');
  const own = a.match(AFTER)[0];
  const again = own.match(/['.!]$/)?.[0];
  return unwrapped(t.replace(AFTER, (marks) => (marks.startsWith(own) && marks[own.length] !== again ? own : marks)));
}

const anyOf = (...parts) => `(?:${parts.map((part) => part.source ?? part).join('|')})`;
// The words in front that one of the two may leave out: "the far bulge" is "far bulge". But the "a" of "a 1" is a letter.
const LEAD = /^(?:at )?(?:the |an |a (?=\p{L}[\p{L}-]|\p{N}.*\p{L}))?/u;
// Nor may the first word of these go: "at last" is not "last", and in a lesson on another language "a" is a word that the
// student has to know. (Which language it is only shows in the answer: by an accent, or by a word English does not have.)
const NO_LEAD = new RegExp(
  `^(?:at )?${anyOf(
    /at (?:all|first|last|least|most|once)$/,
    /a (?:and|or|in|is|if|few|little)\b/,
    /a (?:las?|los|mis?|tus?|sus?|tiempo|veces|menudo|casa|scuola|destra|sinistra)\b/,
    /a (?:\p{N}+ ans|faim|soif|peur|fini|choisi|vendu|perdu|attendu|eu|vu|lu|bu|pu|voulu|connu|dormi|fait|pris|appris|compris|dit)\b|a .*[ß-öø-ž]/,
    /an (?:d|ein)/,
  )}`,
  'u',
);

// A clock time, as a lesson writes one: with a colon, or with am or pm. In minutes, or as text where it could be in the
// morning or the evening ("6:35"), which only another such time is the same as. Null for anything else.
function clock(s) {
  const [, h, m = '00', half] = s.match(/^(?:at )?(\d\d?)(?:[:.](\d\d))?(?: ?([ap])\.? ?m)?$/) ?? [];
  if (!h || !(half || s.includes(':')) || h > 23 || m > 59 || (half === 'a' && h > 12)) return null;
  if (!half && h > 0 && h < 13) return `${+h}:${m}`;
  return (half ? (h % 12) + (half === 'p' ? 12 : 0) : +h) * 60 + +m;
}
// A typed time with its colon put in: "1835", "18.35", "635 pm".
const asClock = (s) => s.replace(/(\d\d)(\d\d)$|(\d\d?)\.(\d\d)$|(\d\d?) ?(\d\d)(?= ?[ap]\.? ?m)/, '$1$3$5:$2$4$6');

// Then the two may differ in their spaces, but only where one changes nothing. Elsewhere it makes another answer: "ls-la" is
// not "ls -la", nor "< p>" "<p>", "$ HOME" "$HOME", "div .note" "div.note", "a part" "apart".
// These stay as the lesson wrote them, and are one \0 in the rules below.
const WHOLE = new RegExp(
  anyOf(
    // What is in quotes, as split(' ') is not split('').
    `(?:${PREFIX}|(?<![\\p{L}\\p{N}]))${/(?:'[^']*'|"[^"]*"|`[^`]*`)/.source}`,
    // A sum in CSS, which one space less breaks, "calc(100%-20px)", and a colour, "#00ff00".
    /calc\([^)]*\)|#[\da-f]{3,8}/,
    // The start of "name='Ana'", "name=$1", "dir=/tmp" and "--color=auto": a shell takes no space there.
    /^(?:local )?[\p{L}_][\p{L}\p{N}_]*=(?:\$[\p{L}\p{N}_]*|(?=['"`/]))|^--[\p{L}\p{N}-]+=/,
    // A regular expression between slashes, "split(/, /)", and a web address that asks for something, "a.io/?q=cats&page=2".
    /(?<=^|[([{=,:;!?&|] ?|return )\/[^/*][^/]*\/|[^\s'"`()]*\?[\p{L}_]+=(?!=)[^\s'"`(),;]*/,
  ),
  'gu',
);
// An operator with no space round it: "x=5", "n-1", "3:1", "x[i:j]". But between letters a - or / may be in a name or a path,
// "<b>" is a tag, "a:hover" has a colon of its own, and "cat|dog" is a regular expression.
const OPERATOR = anyOf(
  /[=!]==|[=!<>+\-*/%&|:]=|[-=]>|\*\*|\/\/|&&|\|\||\?\?|<<|>>|<>|[=+*%&^×÷·≤≥≠→∈]/,
  /(?<=\P{L})[-/]|[-/](?=\P{L})/,
  /<(?!\/?\p{L}[^<>&|]*>)|(?<!<\/?\p{L}[^<>&|]*)>/,
  /(?<=\p{N}|[[{(][^\]})]*):/,
);
// Between a number and a letter or its sign: "10 kg", "CO 2", "50 %", "20 °C". But "file1 file2" are two names, and "LIMIT5" and
// "1AND" are no SQL.
const NUMBER_AND_UNIT = anyOf(
  /(?<!\p{L}\p{N}*)(?<=\p{N}) (?=\p{L})(?!(?:and|or|offset|then|else|end|as|from)\b)|(?<=\p{N})(?=\p{L})|(?<=\p{N}) ?(?=[%°‰\p{Sc}])|(?<=°) ?|(?<=\p{L})(?=\p{N})/,
  /(?<=\p{L})(?<!(?<![\p{L}\p{N}])(?:select|limit|offset|top|between|and|or|not|in|is|if|while|then|else|return|yield|void|case|print|echo)) (?=\p{N})/,
);
// Not after the colon of a CSS declaration, "width: 12px" ("6:35 pm" has none, nor "std::max"), nor in "@media screen and (".
const NOT_IN_CSS = /(?<!(?:\p{L} ?:(?!:)|^@media ).*)/.source;
// Every place where a typed answer may have a space or not.
const FREE = new RegExp(
  anyOf(
    // Round a sign with a space on both sides: "x = 5", "a -> b". (Not the last star of "0 9 * * 1".)
    /(?<! \*) [^\p{L}\p{N}\s_.,;()[\]{}\\\0]+ (?=[-+±!*&$@~√|.#\\]?[\p{L}\p{N}_([{\0])/,
    `${/(?<=[\p{L}\p{M}\p{N}_)\]}\0′])/.source}${OPERATOR}${/(?=[-+±!*&$@~√|\\]?[\p{L}\p{N}_([{\0])/.source}`,
    // Beside a comma, and round the colon of "a: b" and the bar of "P(A|B)".
    / ?[,;] ?| ?: |(?<=pr?\([^()]*) ?\| ?(?=[^()]*\)(?![\p{L}+*?{]))/,
    // Inside brackets, and before them: "print (x)". But "[link] (address)" is no link, nor "a [href]" the CSS "a[href]", nor
    // ":nth-child (2)" its ":nth-child(2)", nor "{ { name } }" the "{{ name }}" of a template.
    /(?<=[({])(?<!(?<!= ?)\{(?=\{[^{}]*\}\})) ?|(?<!(?<!= ?)\{\{[^{}]*\}) ?(?=[)}])|(?<=\[)|(?=\])|(?<=[\p{L}\p{M}\p{N}_)}]) ?(?=\[(?!\p{L}{2}))|(?<=[\p{L}\p{M}\p{N}_)}\]]) ?(?=\{)/,
    `${NOT_IN_CSS}${/(?<=[\p{L}\p{M}\p{N}_)}′])(?<!\p{L}{2}-\p{L}+) ?(?=\()/.source}`,
    // CSS wants its numbers as they are, too: "12px", "0 auto".
    `${NOT_IN_CSS}${NUMBER_AND_UNIT}`,
    // After the sign of a number, "$ 5" or "- 3" (but "(+ 1 2)" is Lisp), after one at the start, "=SUM(A1:A5)", "!x" or "+ C",
    // and before one at the end, "n!" or "i++".
    /(?<=[\p{Sc}√]) ?(?=\p{N})|(?<=(?:^|[([,;=<>*/+] ?)[-+±]) ?(?=[\p{N}.(])(?<!\([-+] )/,
    /(?<=^(?:[=!>]|\.{3})) ?(?=[\p{L}\p{N}(])|(?<=^[-+]) ?(?=\p{L}(?!\p{L}))|(?<=[\p{L}\p{N})]) ?(?=[!?]$)|(?<=[\p{L}\p{N}])(?=(?:\+\+?|--?|#)$)/,
    // In a tag before its end, and just inside or between tags: "<br />", "<h1> Title </h1>".
    /(?<=<\/?\p{L}[^<>&|]*) ?(?=\/?>)|(?<=<\p{L}[^<>&|]*>)|(?=<\/\p{L})|(?<=>)(?=<)/,
    // In a comment: "//note", "/* note */", or HTML's. (The page takes no code with an HTML comment's start in it.)
    /(?<=^(?:<!-{2}|\/[/*])) ?| ?(?=(?:-{2}>|\*\/)$)/,
    // And where both ways are common: "int *p" and "int* p", "#include <stdio.h>", "J. K. Rowling".
    /(?<=^[^*&]*\p{L}) ?[*&] ?(?=\p{L}[^*&]*$)|(?<=#include) |(?<=\p{L}\.) |(?<=\p{L}\.)(?=\p{L}\.)/,
  ),
  'gu',
);
// But in a shell's command a space ends a word, so it counts everywhere except round "|", "&&" or ">" and beside ";":
// "export X = 5", "chmod u + x a.sh", "head -n 5a.txt" and "cd my app" are all wrong. A command is known by its first word
// (but "ls = [1, 2]" is Python), by an option ("ls -l", "ls --color=auto"), by a test ([ "$a" = "$b" ]), by "2>" or ">&2",
// or by a list in braces that belongs to a word: "{a,b}.txt", "src/{a,b}", "{1..5}".
const SHELL = new RegExp(
  anyOf(
    /^(?:cd|ls|git|mkdir|rm|mv|cp|npm|npx|pip3?|brew|apt(?:-get)?|sudo|docker|chmod|alias|kill|sleep|exit) (?!=)|^export \S+=/,
    /(?<=(?:\p{L}\p{N}*|[./~"'[!]) )--?\p{L}|\[ "?\w*\$| [12]>|>&\d/,
    /[./]\{[^\s(}]*,|\{(?:[\p{L}\p{N}]+\.\.|[^\s(}]*,[^\s(}]*\}[./\p{L}][^\s(]*(?!\S))/,
  ),
  'u',
);
const FREE_IN_SHELL = / [|&<>]{1,2} | ?; ?|(?<= [12]>>?) ?(?!&)/gu;
// And in a regular expression every space counts: "[a-z ]+", "\d{2, 4}" and "(ab )+" find something else than "[a-z]+",
// "\d{2,4}" and "(ab)+". It is known by "\d" or "\.", by "(?:", by a "^" at its start, by "[^a]" or a range, unless that is an
// index ("x[n-k]"), and with no space in it by "cat|dog", "gr[ae]y", "(ab)+", "(ab){2}" or "a{2,}".
const REGEX = new RegExp(
  anyOf(
    /\\(?:[dwsb](?!\p{L})|[.+*?^])|\(\?[:=!<]|^\^/,
    /(?<![\p{L}\p{N}_)\]])\[(?:\^|[^\]\s=]*(?:(?<!\p{L})\p{L}-\p{L}(?!\p{L}(?!-))|\p{N}-\p{N})[^\]\s]*\])/,
    /^(?!pr?\()\S*(?:\p{L}\|\p{L}|[^[]\]\p{L}|[)\]](?:[+*](?:[)$]|$)|\{\d+[,}])|[\p{L}\p{N}.]\{\d+,\d*\}|\{\d+,\})\S*$/,
  ),
  'u',
);
// "km / h" is "km/h" and "x - y" is "x-y", but "docs/ plan.md" is not "docs/plan.md".
const JOINT = /(?<=\p{L})\/(?=\p{L})|(?<=(?<!\p{L})\p{L})-(?=\p{L}(?!\p{L}))/gu;
// In an answer of plain words, a hyphen between two is a space: "left-join".
const PLAIN = /^[\p{L}\p{M}\p{N} '′,-]+$/u;
const HYPHEN = /(?<=\p{L}{2})[ -](?=\p{L})|(?<=\p{L})[ -](?=\p{L}{2})/gu;
// Is the typed text the accepted answer, but for such spaces? The answer is made a pattern, where \n is a space or none.
const escaped = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
function same(t, a, words) {
  if (t === a) return true;
  // Most wrong answers differ in more than spaces and hyphens, and need no pattern.
  if (t.replace(/[ -]/g, '') !== a.replace(/[ -]/g, '')) return false;
  const whole = a.match(WHOLE) ?? [];
  const rest = a.replace(WHOLE, '\0');
  if (REGEX.test(rest)) return false;
  const shell = SHELL.test(a);
  let pattern = escaped(rest.replace(shell ? FREE_IN_SHELL : FREE, (found) => `\n${found.trim()}\n`));
  if (!shell) pattern = pattern.replace(JOINT, '(?:$&| $& )');
  if (!shell && words) pattern = pattern.replace(HYPHEN, '[ -]');
  pattern = pattern.replace(/\n+/g, ' ?').replace(/\0/g, () => escaped(whole.shift() ?? '\0'));
  return new RegExp(`^${pattern}$`, 'u').test(t);
}
// A name in small letters has its number with it, as in code: "python 3" is not "python3", while "CO 2" is "CO2", "Ca 2+" is
// "Ca2+" and the x in 8.5"x11" is no name.
const NAMES = /(?<![\p{L}\p{N}]|\p{N}['"])\p{L}*\p{Ll}(?<!\p{Lu}\p{Ll})\p{N}/gu;
function hasNames(t, want) {
  let from = 0;
  return (want.match(NAMES) ?? []).every((name) => (from = t.indexOf(name.toLowerCase(), from) + 1));
}

// An answer that is all signs, such as != or [], may have other spaces too, and quotes or a mark round it: "[ ]." is "[]". But
// where it is all marks, or dots and dashes as in Morse, each one counts: ";;" is not ";", nor "-." "-".
const EACH_COUNTS = /^(?:[\s.,;:!?'"]*|(?=.*[.-])[\s./-]*)$/;
function sameSigns(typed, accepted) {
  const [t, a] = [typed, accepted].map((s) => s.trim().replace(/^(?:(['"])((?:(?!\1).)*)\1|`([^`]+)`)$/, '$2$3'));
  if (t === a || t === accepted) return typed.trim() !== '';
  if (EACH_COUNTS.test(a)) return false;
  const own = a.replace(/(?<!\\);$/, '');
  return same(stripped(t.replace(/\s+/g, ' '), own), own, false);
}

export function sameText(typed, accepted) {
  const want = String(accepted);
  if (!/[\p{L}\p{N}]/u.test(want)) return sameSigns(straighten(typed, want), want);
  // An ending keeps its apostrophe: 's is not "s", nor "s'".
  const ending = plain(want).trim();
  if (/^'\p{L}{1,2}$/u.test(ending)) return plain(typed).replace(/^[\s"`]+|[\s"`.,;:!?]+$/g, '') === ending;
  let [t, a] = [typed, want].map((s) => bare(plain(s)));
  if (t === `'${a}'` || t === `"${a}"`) return true; // '6'' for 6'
  const primes = PRIMES.test(a);
  if (primes) [t, a] = primed(t, a);
  t = stripped(t, a);
  // The rules below are to see no string in 9'' by 13'', from one ' to the next.
  if (primes) [t, a] = [t, a].map((s) => s.replace(/'/g, '′'));
  const [at, due] = [clock(asClock(t)), clock(a)];
  if (at !== null && due !== null) return at === due;
  if (!hasNames(t, want)) return false;
  // ".card-title", ":first-child" and "--dry-run" are no words but names in code.
  const words = PLAIN.test(a) && !/^[-.:]/.test(unwrapped(plain(want)));
  if (same(t, a, words)) return true;
  // The A of "A minor" is a note, and that of "A positive" a blood group. (But "A negative number" is "negative number".)
  if (/^A /.test(want) && /^a (?:(?:flat |sharp )?(?:minor|major)|flat|sharp|natural|positive|negative)$/.test(a)) return false;
  const [front, lead] = [t, a].map((s) => (NO_LEAD.test(s) ? '' : s.match(LEAD)[0]));
  return front !== lead && (front.includes(lead) || lead.includes(front)) && same(t.slice(front.length), a.slice(lead.length), words);
}

// ---- The look of a question's options ----
// Set in code type, all of them, where one is code, or a number with no sentence beside it. An apostrophe is not a quote,
// and a number of things ("3 rows") is not code.
const CODE_SIGNS = /^(?:`[^`]+`|[\w[\]{}().,:'" +\-*/=<>!%]+)$/;
const CODE = [
  /^`/,
  /[[\]{}=]/, // [1, 2], x = 5
  /[\w\])]\((?!s\))|^[\w.]+\(s\)$/, // len(x), but not "3 row(s)"
  /^\((?:.*,.*)?\)$/, // (1, 2)
  /^(['"]).*\1(?!,? ?\w)|[+*%<>] ?['"]/, // 'gold', name + '!'
  /^(?=.*\d)[\w.()]+(?: [-+*/%<>!]+ [\w.()]+|[+*/%<>!]+[\w.()]+|(?<=\b\w)-\w\b)+$/, // n - 1
];
const NUMBER = /^[^a-z]*\d(?:e[-+]?\d+)?[^a-z]*$/i;
const isSentence = (t) => (t.match(/[a-z][\w'-]*/gi) ?? []).length > 3;
export function looksLikeCode(options) {
  const texts = options.map((t) => t.trim());
  if (!texts.every((t) => CODE_SIGNS.test(t))) return false;
  return texts.some((t) => CODE.some((code) => code.test(t))) || (texts.some((t) => NUMBER.test(t)) && !texts.some(isSentence));
}

// A number as it is typed: "2.5", "-3", "1,000", "15 comparisons". One comma and no point is a decimal point ("2,5"),
// as many phones type it, unless exactly three digits follow it ("1,000"): then, as wherever there is more than one,
// commas group thousands. NaN where there is no number.
export function readNumber(text) {
  let s = String(text).trim().replace(/−/g, '-');
  const decimal = (s.match(/,/g) ?? []).length === 1 && !s.includes('.') && !/,\d{3}(?!\d)/.test(s);
  s = decimal ? s.replace(',', '.') : s.replace(/,/g, '');
  return Number(s.match(/-?\d*\.?\d+(?:e-?\d+)?/i)?.[0]);
}
// The attributes that keep a phone from changing what is typed in a box: no capital to start it, no corrections, no
// spelling marks. Answers and code are not prose.
export function asTyped(field) {
  field.setAttribute('autocapitalize', 'off');
  field.setAttribute('autocorrect', 'off');
  field.spellcheck = false;
  return field;
}
