// npm test (this file: node --test test/formula.test.js)
//
// Where a formula starts and ends in the lesson's words, and where a line may break in it (src/page/formula.js). How it looks
// on a phone is in page-tests/host-robust.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { formulas } from '../src/page/formula.js';

// Each formula in [ ], and each part of one that a line may start at in ( ), if it has parts of its own.
const inside = (part) => (typeof part === 'string' ? part : `(${part.map(inside).join(' ')})`);
const shown = (text, opts) => formulas(text, opts).map((part) => (typeof part === 'string' ? part : `[${part.map(inside).join(' | ')}]`)).join('');
const whole = (part) => (typeof part === 'string' ? part : part.map(whole).join(' '));

test('a line breaks in a formula before "=" first, then before "+", then before "×", and what is in brackets is one part', () => {
  for (const [text, says] of [
    ['P(sick | positive) = P(sick) × P(positive | sick) ÷ P(positive)', '[P(sick | positive) | (= P(sick) × P(positive | sick) ÷ P(positive))]'],
    ['0.04 × 0.95 + 0.96 × 0.05 = 0.086', '[((0.04 × 0.95) (+ 0.96 × 0.05)) | = 0.086]'],
    ['So 38 + 48 = 86 people test positive.', 'So [(38 + 48) | = 86] people test positive.'],
    ['38 ÷ 86 = 0.442, about 44%.', '[(38 ÷ 86) | = 0.442,] about 44%.'],
    ['It agrees: 0.038 ÷ (0.038 + 0.048) = 0.442.', 'It agrees: [(0.038 ÷ (0.038 + 0.048)) | = 0.442.]'],
    ['6 CO₂ + 6 H₂O + light → C₆H₁₂O₆ + 6 O₂.', '[(6 CO₂ + 6 H₂O + light) | (→ C₆H₁₂O₆ + 6 O₂.)]'],
  ]) assert.equal(shown(text), says);
});

test('a formula starts and ends where its names do, and a sentence round it is words', () => {
  for (const [text, says] of [
    ['Stroke volume = EDV − ESV. Cardiac output = stroke volume × heart rate.', '[Stroke volume | (= EDV − ESV.)] [Cardiac output | (= stroke volume × heart rate.)]'],
    ['With P = 4 and Q = 50 the sides are equal.', 'With [P | = 4] and [Q | = 50] the sides are equal.'],
    ['In a minute that is 55 × 80 = 4400 mL, or 4.4 litres.', 'In a minute that is [(55 × 80) | = 4400 mL,] or 4.4 litres.'],
    ['What is P(sick | positive), in percent?', 'What is [P(sick | positive),] in percent?'],
    ['It takes O(n log n) time (that is 8 × 3 = 24 here).', 'It takes [O(n log n)] time (that is [(8 × 3) | = 24] here).'],
    ['c = a + b', '[c | (= a + b)]'],
    ['CO = HR x SV, SV = EDV - ESV.', '[CO | = HR x SV,] [SV | (= EDV - ESV.)]'],
  ]) assert.equal(shown(text), says);
});

test('a dash, a slash or a dot between words is no sign, and a text from the right is left to the browser', () => {
  for (const text of ['Read it - then go on.', 'Yes / no', 'Monday – Friday', 'An option - or two - is left.', 'A plus sign ( + ) adds.', '= is a sign, and so is +', 'סכום = מחיר × כמות', ' ', '\n\n']) assert.deepEqual(formulas(text), [text], text);
  assert.equal(shown('9 - 4 is 5, and 7 / 7 is 1.'), '[9 | - 4] is 5, and [7 | / 7] is 1.');
});

test('code is a formula from end to end, or code', () => {
  assert.equal(shown('90 - 10P = 10 + 10P', { code: true }), '[(90 - 10P) | (= 10 + 10P)]');
  for (const text of ['range(1, 4)', 'for n in numbers:', 'x = 5; y = 6', 'fruits[-1]']) assert.deepEqual(formulas(text, { code: true }), [text]);
});

test('put together again, the parts are the text as it was, in every text of the example lessons', () => {
  const texts = [];
  const read = (v) => (typeof v === 'string' ? texts.push(v) : v && typeof v === 'object' && Object.values(v).forEach(read));
  const dir = new URL('../docs/examples/', import.meta.url);
  for (const file of readdirSync(dir)) if (file.endsWith('.json')) read(JSON.parse(readFileSync(new URL(file, dir), 'utf8')));
  texts.push('  8 × 3 = 24  ', 'a\n\nb = c + d\n', 'x  = 5', '(((', '))) = (((', '1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 = 45 and so on');
  for (const text of texts) for (const code of [false, true]) assert.equal(formulas(text, { code }).map(whole).join(''), text);
});
