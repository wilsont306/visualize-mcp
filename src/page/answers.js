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

// An answer that is all signs, such as ; or !=, has only the quotes round it taken off.
const signs = (s) => s.trim().replace(/^(['"`])((?:(?!\1).)*)\1$/, '$2');

// The text without the quotes or backticks it stands in. Quotes that close before its end are its own, as in
// ' '.join(words), and so are a space just inside them and the backticks of a JavaScript template, `Hi ${name}`.
const unwrapped = (s) => s.trim().replace(/^`((?!.*\$\{)[^`]+)`$/, '$1').replace(/^(['"])(?! )((?:(?!\1).|(?<=\p{L})'(?=\p{L}))+)(?<! )\1?$/u, '$2');
// Nor a sentence's marks round it. Its own stay: ".5" is not "5", "!x" is not "x", "cd .." is not "cd", and where there is
// no word, "n!" is not "n".
const START = /^(?:[\s;:?]|[.,](?!\d))+/;
const END = /( \.+)?[\s.,;:!?]*$/;
const END_OF_SUM = /( \.+| ?[!?])?[\s.,;:!?]*$/;
function bare(s) {
  const t = unwrapped(s).replace(START, '').replace(/\p{L}{2}/u.test(s) ? END : END_OF_SUM, '$1');
  return t === s ? s : bare(t);
}
// What is left of them round a typed answer, where the lesson's has none.
const LEFT = /^(?:\s|['"](?! ))+|(?:[\s.,;:!?]|(?<! )['"])+$/g;

// The words in front that one of the two may leave out: "the far bulge" is "far bulge". But the "a" of "a and b" or "a 1" is
// a letter, "a few" is not "few", and "a la" and "an der" are Spanish and German.
const LEAD = /^(?:at (?=[\p{L}\p{N}]))?(?:(?:the|an(?! d)) (?=[\p{L}\p{N}])|a (?!(?:and|or|in|is|if|few|little|las?|los)\b)(?=\p{L}[\p{L}-]|\p{N}.*\p{L}))?/u;

// A clock time, as a lesson writes one: with a colon, or with am or pm. In minutes, or as text where it could be in the
// morning or the evening ("6:35"), which only another such time is the same as. Null for anything else.
function clock(s) {
  const [, h, m = '00', half] = s.match(/^(?:at )?(\d\d?)(?:[:.](\d\d))?(?: ?([ap])\.? ?m)?$/) ?? [];
  if (!h || !(half || s.includes(':')) || h > 23 || m > 59 || (half === 'a' && h > 12)) return null;
  if (!half && h > 0 && h < 13) return `${+h}:${m}`;
  return (half ? (h % 12) + (half === 'p' ? 12 : 0) : +h) * 60 + +m;
}
// A typed time with its colon put in: "1835", "18.35", "635 pm".
const asClock = (s) => s.replace(/(?<=^(?:at )?)(?:(\d\d)(\d\d)$|(\d\d?)\.(\d\d)$|(\d\d?) ?(\d\d)(?= ?[ap]\.? ?m))/, '$1$3$5:$2$4$6');

// The words, numbers and signs of an answer. A space beside a sign makes no difference ("id=1" is "id = 1"), nor does one
// between a number and a letter ("10kg"): one counts between two words or two numbers ("a part" is not "apart").
const parts = (s) => s.replace(/(?<=\p{N}) (?=\p{L})|(?<=\p{L}) (?=\p{N})/gu, '').match(/[\p{L}\p{M}\p{N}_]+|\S/gu)?.join('\n');
// But in code more of them count. A typed answer has to have these just as the lesson wrote them:
const AS_WRITTEN = new RegExp(
  [
    // What is in quotes: split(' ') is not split('').
    /(?<![\p{L}\p{N}])(?:f(?=.[^'"]*\{))?(?:'[^']*'|"[^"]*"|`[^`]*`)/u,
    // The signs of one operator: "= =" is not "==". So are the 2 and the > that send a shell's errors to a file.
    /[=!<>+\-*/&|:?]==?|(?<sign>[+\-*/&|<>:?])\k<sign>|[=-]>|<-(?= )|(?<= )2>(?:&1)?/u,
    // A word of code and its number: "LIMIT5" is not "LIMIT 5". Two names, though a number ends the first: "file1 file2".
    /(?<![\p{L}\p{N}])(?:select|limit|offset|top|between|and|or|then|else|return|case|exit) \p{N}|(?<=\p{L}\p{N}*)\p{N} (?=\p{L})/u,
    // The space before an option, a path or a CSS class: "ls-la" is not "ls -la".
    /(?<=[\p{L}\p{N}.~/'"]) (?:(?:[-+]{1,2}|[.~/\\$#:]+|\*\.)[\p{L}\p{N}][\p{L}\p{N}_-]*|[-~/.]+$)/u,
    // Or no space there: "div .note" is not "div.note", and "rm -r notes /" is not "rm -r notes/".
    /[\p{L}\p{N}][.#](?=\p{L})|(?<!\[[^\]]*)\p{L}:(?=\p{L})|\p{L}\/(?= |$)/u,
    // A shell's test: "[-f a.txt]" is not "[ -f a.txt ]".
    / ?\[ (?:[-$!]|"\$)[^\],]* \]/u,
    // The marks that start a line in Markdown: "#Title" is not "# Title", nor "-milk" "- milk".
    /^(?:#+|[-*+]|\d+[.)]) (?=\p{L}{2})|^#+\p{L}/u,
    // A length in CSS: "width: 12 px" is not "width: 12px".
    /(?<=:.*)\p{N}(?:%|(?:px|r?em|v[hw]|fr|deg|m?s)\b)/u,
  ].map((part) => part.source).join('|'),
  'gu',
);
// In an answer of plain words, a hyphen between two is a space: "left-join". Between single letters it is a minus: "x-y".
const PLAIN = /^(?:[\p{L}\p{M}\p{N} ',]|(?<=\p{L})-(?=\p{L}))+$/u;
const unhyphened = (s) => s.replace(/(?<=\p{L}{2})-(?=\p{L})|(?<=\p{L})-(?=\p{L}{2})/gu, ' ');
// A name in small letters has its number with it, as in code: "python 3" is not "python3", while "CO 2" is "CO2".
const NAMES = /(?<![\p{L}\p{N}])\p{L}*\p{Ll}\p{N}/gu;
function same(t, a) {
  if (parts(t) !== parts(a) && !(PLAIN.test(a) && parts(unhyphened(t)) === parts(unhyphened(a)))) return false;
  let from = 0;
  return (a.match(AS_WRITTEN) ?? []).every((part) => (from = t.indexOf(part, from) + 1));
}

export function sameText(typed, accepted) {
  const said = straighten(typed, accepted);
  const want = String(accepted);
  if (!/[\p{L}\p{N}]/u.test(want)) return said.trim() !== '' && signs(said) === signs(want);
  let [t, a] = [said, want].map((s) => bare(s.toLowerCase().replace(/\s+/g, ' ')));
  if (!/^[.,!'"]|[.!?'"]$/.test(a)) t = t.replace(LEFT, '');
  const [at, due] = [clock(asClock(t)), clock(a)];
  if (at !== null && due !== null) return at === due;
  if (want.match(NAMES)?.some((name) => !t.includes(name.toLowerCase()))) return false;
  if (same(t, a)) return true;
  const [front, lead] = [t, a].map((s) => s.match(LEAD)[0]);
  return front !== lead && (front.includes(lead) || lead.includes(front)) && same(t.slice(front.length), a.slice(lead.length));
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
