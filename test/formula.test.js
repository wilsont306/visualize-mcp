// npm test (this file: node --test test/formula.test.js)
//
// Where a formula starts and ends in the lesson's words, and where a line may break in it (src/page/formula.js). How it looks
// on a phone is in page-tests/host-robust.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { formulas, MEASURE } from '../src/page/formula.js';

// Each formula in [ ], and each part of one that a line may start at in ( ), if it has parts of its own.
const inside = (part) => (typeof part === 'string' ? part : `(${part.map(inside).join(' ')})`);
const shown = (text, opts) => formulas(text, opts).map((part) => (typeof part === 'string' ? part : `[${part.map(inside).join(' | ')}]`)).join('');
const whole = (part) => (typeof part === 'string' ? part : part.map(whole).join(' '));

test('a line breaks in a formula before "=" first, then before "+", then before "×", and what is in brackets is one part', () => {
  for (const [text, says] of [
    ['P(sick | positive) = P(sick) × P(positive | sick) ÷ P(positive)', '[P(sick | positive) | (= P(sick) × P(positive | sick) ÷ P(positive))]'],
    ['0.04 × 0.95 + 0.96 × 0.05 = 0.086', '[((0.04 × 0.95) (+ 0.96 × 0.05)) | = 0.086]'],
    ['So 38 + 48 = 86 people test positive.', 'So [(38 + 48) | = 86 people] test positive.'],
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

test('a number that counts the first or the last thing of a formula is in it, in the middle of a sentence too', () => {
  for (const [text, says] of [
    ['Written out, the reaction is 2 H₂ + O₂ → 2 H₂O, with the same atoms.', 'Written out, the reaction is [(2 H₂ + O₂) | → 2 H₂O,] with the same atoms.'],
    ['Plants do 6 CO₂ + 6 H₂O + light → C₆H₁₂O₆ + 6 O₂ all day.', 'Plants do [(6 CO₂ + 6 H₂O + light) | (→ C₆H₁₂O₆ + 6 O₂)] all day.'],
    ['After both walks you are 5 km − 3 km = 2 km from the house.', 'After both walks you are [(5 km − 3 km) | = 2 km] from the house.'],
    ['Its energy is ½ m × v² here.', 'Its energy is [½ m | × v²] here.'],
    ['Take 2 sin x + 3 cos x = 1 as it is.', 'Take [(2 sin x + 3 cos x) | = 1] as it is.'],
    ['After 6 steps 6 × 6 = 36 of them are up.', 'After 6 steps [(6 × 6) | = 36] of them are up.'],
    ['1 000 + 2 000 = 3 000 in all.', '[(1 000 + 2 000) | = 3 000] in all.'],
    ['The 4 of 5 = 0.8 is a share.', 'The 4 of [5 | = 0.8] is a share.'],
    ['It is 3 − 1 = 2 in all.', 'It is [(3 − 1) | = 2] in all.'],
  ]) assert.equal(shown(text), says);
});

test('after “=” a slash and a “*” between words are signs too, and “at” is a × t where no preposition stands', () => {
  for (const [text, says] of [
    ['speed = distance / time', '[speed | (= distance / time)]'],
    ['Density = total mass / volume, in short.', '[Density | (= total mass / volume,)] in short.'],
    ['Then area = width * height for each.', 'Then [area | (= width * height)] for each.'],
    ['v = u + at', '[v | (= u + at)]'],
    ['With v = u + at, where u is the start, v = at = 6.', 'With [v | (= u + at,)] where u is the start, [v | = at | = 6.]'],
    ['The price is P = 4 at most.', 'The price is [P | = 4] at most.'],
    ['It costs 2 + at most 3.', 'It costs 2 + at most 3.'],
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

test('a number and the sign of its unit are one piece; what a number only counts, and a unit by its long name, are words', () => {
  const pieces = (text) => text.match(new RegExp(MEASURE, 'gu')) ?? [];
  for (const [text, says] of [
    ['Stimulus 2 brings it to −50 mV and stimulus 3 to −40 mV. A bag holds 503 g, or 48.5 g.', ['−50 mV', '−40 mV', '503 g', '48.5 g']],
    ['It is 10 % less at 20 °C: 4.0 µM/s, then 5–10 mL/min (at 120/80 mmHg).', ['10 %', '20 °C', '4.0 µM/s', '5–10 mL/min', '120/80 mmHg']],
    ['It falls at 9.8 m/s² or 9.8 m s⁻², so take 8.3 J K⁻¹ mol⁻¹, 10⁻⁵ M and 500 s^-1.', ['9.8 m/s²', '9.8 m s⁻²', '8.3 J K⁻¹ mol⁻¹', '10⁻⁵ M', '500 s^-1']],
    ['After 5 minutes 3 apples fell 2 times, 3 Apples in 4 days. The pump puts 3 Na⁺ out and 2 K⁺ in, for 40 ATP.', []],
    ['A table of 2 columns, 3 gears and 5 Meters.', []],
    ['At 60 mph or 3 rad/s, 30 psi, 400 IU/mL, 4 mEq/L, 2 hrs, 5 wt% and 2 mS, over 5 m2 or 3 cm3.', ['60 mph', '3 rad/s', '30 psi', '400 IU/mL', '4 mEq/L', '2 hrs', '5 wt%', '2 mS', '5 m2', '3 cm3']],
    ['It has 0.000000000000000000160 C.', []], // no line ends within so long a number, and the unit may stand on the next
  ]) assert.deepEqual(pieces(text), says, text);
  assert.deepEqual(formulas('With k = 8.3 J K⁻¹ mol⁻¹ here'), ['With ', ['k', '= 8.3 J K⁻¹ mol⁻¹'], ' here'], 'nor does a formula end within a unit');
});
