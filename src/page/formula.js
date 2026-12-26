// Formulas in running text: where one starts and ends, and where a line may break in it. A browser breaks a line at any
// space, so on a phone "P(sick | positive) = P(sick) × P(positive | sick)" came apart inside its brackets and after a sign.
//
// formulas(text) gives the text in parts, in order. A string is words. A list is a formula, whose parts, a space apart, are
// lists or strings in turn: its sides, which start at "=" or another such sign; their terms, which start at "+" or "−"; and
// the factors of those, which start at "×" or "÷". So a line breaks between two sides where it can, then between two terms.
// What is in brackets is one part, with its name: "P(sick | positive)". The full stop or comma after a formula goes with it.
// Put together again, the parts are the text as it was. code: the text is a piece of code, which is a formula from end to end
// or none at all.

// The signs, from those a line breaks at first. In words, those on the right are often something else ("read / write"): they
// count only between a number, a letter, an abbreviation (EDV) or a bracket and another.
const SIGNS = [
  ['=≈≤≥≠≡→⇌', '<>'],
  ['+−±∓', '-–'],
  ['×÷∙', '·*/'],
];
const levelOf = (sign) => SIGNS.findIndex(([sure, unsure]) => (sure + unsure).includes(sign));
const isSign = (word) => word.length === 1 && levelOf(word) >= 0;
const PLAIN = /^(?:[$€£]?\d[\d.,]*%?\p{L}{0,2}|\p{L}[₀-₉⁰-⁹²³′']*|\p{Lu}{2,5}|.*[)\]}])$/u;

// Words that no name of a quantity has: "so P = 4 and" is a formula from the P to the 4. An "a" by itself may be a letter.
const WORDS = new Set('a after an and are as at be because before but by do does equals for from get give gives has have here if in into is it its let make makes mean means not now of on or same set show shows since so than that the then there they this to until was we were what when where which while who why will with you your'.split(' '));
const isWord = (word) => WORDS.has(word.toLowerCase());

const PAIRS = { ')': '(', ']': '[', '}': '{' };
const LONG = 60; // more in brackets than this is a remark, not a part of a formula

// For each bracket that has its other half, the place of that half, both ways.
function pairs(text) {
  const [open, of] = [[], new Map()];
  for (let i = 0; i < text.length; i++) {
    if ('([{'.includes(text[i])) open.push(i);
    else if (PAIRS[text[i]] && text[open.at(-1)] === PAIRS[text[i]]) {
      const from = open.pop();
      of.set(from, i).set(i, from);
    }
  }
  return of;
}

// The words, each with what is in its brackets, and the space after it. from and to are its own part, without the quote or
// bracket that opens before it and the punctuation after it.
function wordsOf(text) {
  const other = pairs(text);
  const words = [];
  for (let i = text.search(/\S/); i >= 0 && i < text.length; ) {
    let end = i;
    while (end < text.length && !/\s/.test(text[end])) {
      const to = other.get(end);
      // "(0.2 + 0.8) × 5": brackets with a space in them belong to a name before them, or to a sign beside them.
      const held = to > end && to - end <= LONG && (/[\p{L}\p{N}_)\]²³]/u.test(text[end - 1] ?? '') || (end === i && (isSign(words.at(-1)?.text ?? '') || isSign(text.slice(to + 1).match(/^ (\S) /)?.[1] ?? ''))));
      end = held ? to + 1 : end + 1;
    }
    let [from, to] = [i, end];
    while (from < to && (/["“«‘]/.test(text[from]) || ('([{'.includes(text[from]) && !(other.get(from) < end)))) from += 1;
    while (to > from && (/[.,;:!?…"”»’]/.test(text[to - 1]) || (PAIRS[text[to - 1]] && !(other.get(to - 1) >= i)))) to -= 1;
    const gap = text.slice(end).match(/^\s*/)[0];
    words.push({ text: text.slice(i, end), core: text.slice(from, to), opens: from > i, ends: to < end, gap, at: i });
    i = end + gap.length;
  }
  return words;
}

export function formulas(text, { code = false } = {}) {
  if (/[\u0590-\u08FF]/.test(text)) return [text]; // written from the right: the browser sets that in order by itself
  const words = wordsOf(text);
  // The words from a to b (b not among them), as something a sign stands beside: one, or the two or three of a name.
  const name = (a, b) => {
    if (a < 0 || b > words.length || b <= a || b - a > 3) return false;
    const its = words.slice(a, b);
    if (its.some((w, i) => !w.core || isSign(w.text) || (i > 0 && w.opens) || (i < its.length - 1 && (w.ends || w.gap !== ' ')))) return false;
    return its.length === 1 ? /^a$/i.test(its[0].core) || !isWord(its[0].core) : !its.some((w) => isWord(w.core)) && (its.length < 3 || !/^\d/.test(its[0].core));
  };
  const sign = (k) => {
    const [before, it, after] = [words[k - 1], words[k], words[k + 1]];
    if (!before || !after || !isSign(it.text) || before.gap !== ' ' || it.gap !== ' ' || before.ends || after.opens) return false;
    return code || SIGNS[levelOf(it.text)][0].includes(it.text) || (PLAIN.test(before.core) && PLAIN.test(after.core));
  };
  const parts = [];
  let done = 0; // the words before this one have their place,
  let at = 0; // and the text before this
  for (let k = 1; k < words.length; k++) {
    if (!sign(k)) continue;
    // It starts at the word before the sign, or where the sentence does if that is a name of two or three.
    const from = [k - 3, k - 2].find((a) => a >= done && (a === 0 || words[a - 1].ends || words[a - 1].gap !== ' ') && name(a, k)) ?? k - 1;
    if (from < done || !name(from, k)) continue;
    let last = k; // the last sign
    for (let next = k + 1; next < words.length && next - last <= 4; next++) {
      if (!sign(next) || !name(last + 1, next)) continue;
      last = next;
    }
    const to = [last + 4, last + 3].find((b) => b <= words.length && (b === words.length || words[b - 1].ends || words[b - 1].gap !== ' ') && name(last + 1, b)) ?? last + 2;
    if (!name(last + 1, to)) continue;
    parts.push(text.slice(at, words[from].at), split(words.slice(from, to), 0));
    done = to;
    at = words[to - 1].at + words[to - 1].text.length;
    k = to;
  }
  parts.push(text.slice(at));
  if (code) return parts.length === 3 && !parts[0] && !parts[2] ? [parts[1]] : [text];
  // What is left: a name with something of several words in its brackets, by itself.
  return parts.flatMap((part) => (typeof part === 'string' ? named(part) : [part])).filter((part) => part.length);
}

// In parts, each from a sign of this level on; one with no such sign is taken apart at the next.
function split(words, level) {
  if (level === SIGNS.length) return words.map((w) => w.text).join(' ');
  const parts = [];
  words.forEach((w, i) => (i && isSign(w.text) && levelOf(w.text) === level ? parts.push([w]) : (parts.at(-1) ?? parts[parts.push([]) - 1]).push(w)));
  return parts.length === 1 ? split(words, level + 1) : parts.map((part) => split(part, level + 1));
}

// "P(sick | positive)" among words.
function named(text) {
  const parts = [text.match(/^\s*/)[0]];
  for (const w of wordsOf(text)) {
    if (/^\p{L}[\p{L}\p{N}_.]*\(.*\s.*\)$/u.test(w.core)) parts.push([w.text], w.gap);
    else parts[parts.length - 1] += w.text + w.gap;
  }
  return parts;
}
