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
// Words as they are compared: any case, spaces run together, without the punctuation and quotes round them.
export const normal = (t) => String(t).toLowerCase().replace(/[\s]+/g, ' ').replace(/^[\s.,;:!?'"]+|[\s.,;:!?'"]+$/g, '');
// A typed answer against one the lesson accepts.
export const sameText = (typed, accepted) => normal(straighten(typed, accepted)) === normal(accepted);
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
