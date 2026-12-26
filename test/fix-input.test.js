// What a phone keyboard types, read as the student means it: curly quotes where the answer has straight ones, a comma
// for the decimal point where it can't group thousands, a minus sign; and Python stopping on a curly quote, in plain
// words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNumber, isRightNumber, holdsOne, hasOtherUnit, countOnly, isAccepted, holdsRight, readsAnother, isNear, shownNumber, sameText, straighten, samePrediction, otherForm, countsFrom } from '../src/page/answers.js';
import { plainError } from '../src/page/codeview.js';

test('a number reads a comma as the decimal point only where it cannot group thousands', () => {
  const cases = {
    '2,5': 2.5,
    '0,25': 0.25,
    '-2,5': -2.5,
    '12,3456': 12.3456,
    '1,000': 1000,
    '12,345': 12345,
    '1,234,567': 1234567,
    '1,000.5': 1000.5,
    '2.5': 2.5,
    '-2': -2,
    '−2': -2, // a minus sign, as a maths keyboard types it
    '0,125': 0.125,
    '1 000': 1000,
    'x = 5': 5,
    '20.': 20,
    '1e3': 1000,
  };
  for (const [typed, value] of Object.entries(cases)) assert.equal(readNumber(typed), value, typed);
  for (const typed of ['none', '', '-', '3 or 4', '1/2/3', '1/0', '2-3', '5 × 4', '1,2,3', '1.2.3', '12 3']) assert.ok(Number.isNaN(readNumber(typed)), `${typed} is not one number`);
  assert.deepEqual(['–5', '1’000', '3 × 10^5', '3×10⁻²'].map((typed) => readNumber(typed)), [-5, 1000, 3e5, 0.03]);
  assert.deepEqual(['20 metres', 'about 20', '3 or 4', 'twenty'].map(holdsOne), [true, true, false, false]);
});

test('a number may have its unit with it, however that is written, or words that are no unit, but not another unit', () => {
  const same = {
    'm³': '20 cubic metres|20 m^3|20m3|20 meters cubed', 'cubic metres': '20 m³', 'km/h': '20 kph|20 kmh|20 km/hr|20 kilometres per hour|20 kilometres an hour', 'miles per hour': '20 mph', 'm/s²': '20 m/s^2|20 m s⁻²', 'm/s': '20 ms⁻¹|20 m s-1',
    mL: '20 ml|20 millilitres', '°C': '20 C|20 degrees|20 degrees Celsius|20 ºC', kg: '20 KG|20 kgs|20 kilos', feet: '20 ft|20 foot', inches: '20 in', pounds: '20 lb|£20|20 pounds', MB: '20 mb|20 megabytes', Hz: '20 hz', 'cm²': '20 sq cm|20 square centimetres',
    dollars: '$20|20$|20 dollars', '%': '20%|20 per cent', comparisons: '20 comparisons|20 comparison|20 of them', boxes: '20 box', '$\\text{m}^3$': '20 m³', '$^\\circ$C': '20 °C', '$\\mu$m': '20 μm',
  };
  for (const [unit, all] of Object.entries(same)) for (const typed of all.split('|')) assert.equal(readNumber(typed, { unit }), 20, `${typed} for ${unit}`);
  const other = { 'm³': '20 metres|20 m|20 square metres|20 m²|20 cm³', 'cubic metres': '20 metres', 'm/s': '20 m|20 km/h', mW: '20 MW', kg: '20 g' };
  for (const [unit, all] of Object.entries(other)) for (const typed of all.split('|')) assert.ok(Number.isNaN(readNumber(typed, { unit })), `${typed} for ${unit}`);
  // With no unit of the lesson's own, the one the question asks for.
  for (const [question, right, wrong] of [
    ['How many cubic metres does it hold?', '20 m³', '20 metres'], ['How many centimetres long is it?', '20 cm', '20 m'], ['How fast is it, in m/s?', '20 m/s', '20 m'], ['What is the area in m^2?', '20 m²', '20 m'], ['How many hours are 120 minutes?', '20 h', '20 minutes'],
    ['How many metres per second is that?', '20 m/s', '20 metres'], ['How many rounds does it take?', '20 rounds', null], ['How many seats per row?', '20 seats', null], ['What is 4 times 5?', '20 cm', null],
  ]) {
    assert.equal(readNumber(right, { question }), 20, `${right}: ${question}`);
    if (wrong) assert.ok(Number.isNaN(readNumber(wrong, { question })), `${wrong}: ${question}`);
  }
});

test('a number may be typed as a fraction, but not as the sum the question sets, and in the digits of any script', () => {
  const cases = { '1/2': 0.5, '1 1/2': 1.5, '½': 0.5, '2¾': 2.75, '-3/4': -0.75, '1/2 kg': 0.5, '٥': 5, '५': 5, '５': 5, '٢٫٥': 2.5, '۱۲': 12, '১২': 12 };
  for (const [typed, value] of Object.entries(cases)) assert.equal(readNumber(typed, { unit: 'kg' }), value, typed);
  for (const [typed, question] of [['12/4', 'How many each?'], ['1/2', 'What is 1/2 as a decimal?'], ['1/2', 'What is ½ as a decimal?'], ['7/2', 'Divide 7 by 2.'], ['7/2', 'What is 7 ÷ 2?']]) assert.ok(Number.isNaN(readNumber(typed, { question })), `${typed}: ${question}`);
  for (const [typed, question, value] of [
    ['2/5', '2 of 5 marbles are red. What is the probability of red?', 0.4],
    ['1/2', 'A road goes up 1 m for every 2 m. What is its slope?', 0.5],
    ['7 days', 'How many days in a week?', 7],
    ['60 minutes', 'How many minutes in an hour?', 60],
    ['1000 g', 'How many grams in a kilogram?', 1000],
    ['12 months', 'How many months in a year?', 12],
  ]) assert.equal(readNumber(typed, { question }), value, `${typed}: ${question}`);
  for (const [typed, question] of [['2/5', '2 of 5 marbles are red. Write the chance as a decimal.'], ['1/2', 'What is $\\frac{1}{2}$ as a number?'], ['3 in', 'How many days in a week?']]) assert.ok(Number.isNaN(readNumber(typed, { question })), `${typed}: ${question}`);
  const taken = (typed, answer) => isRightNumber(typed, readNumber(typed), { answer });
  for (const [typed, answer] of [['1/3', 0.33], ['2/3', 0.67], ['1/7', 0.14], ['1/12', 0.083], ['4/3', 1.3], ['75 percent', 0.75], ['75 per cent', 0.75], ['75 Percent', 0.75], ['1/10', 0.1]]) assert.ok(taken(typed, answer), `${typed} for ${answer}`);
  for (const [typed, answer] of [['1/9', 0.1], ['2/9', 0.2], ['1/6', 0.2], ['6/11', 0.5], ['1/99', 0.01], ['1/19', 0.05], ['7 percent', 0.75]]) assert.ok(!taken(typed, answer), `${typed} for ${answer}`);
  assert.equal(readNumber('7/2', { question: 'A rope of 14 m is cut into 4. How long is a piece?' }), 3.5);
  const powers = { '10^3': 1000, '10³': 1000, '10^-3': 0.001, '3 x 10^5': 3e5, '- 8': -8, '2/4': 0.5, '7/64': 0.109375 };
  for (const [typed, value] of Object.entries(powers)) assert.equal(readNumber(typed), value, typed);
  for (const typed of ['5x', '5 π', '5+', '2^3', '5 = x']) assert.ok(Number.isNaN(readNumber(typed)), typed);
  assert.ok(Number.isNaN(readNumber('10^3', { question: 'What is 10³?' })));
  const right = (typed, q) => isRightNumber(typed, readNumber(typed, { unit: q.unit, question: q.q }), q);
  for (const [typed, q] of [['1/3', { answer: 0.33 }], ['50 %', { answer: 0.5 }], ['50%', { answer: 50, unit: '%' }], ['50%', { answer: 50, q: 'How big is it, in percent?' }], ['0.4', { answer: 0.33, tolerance: 0.1 }]]) assert.ok(right(typed, q), typed);
  for (const [typed, q] of [['0.334', { answer: 0.33 }], ['2/5', { answer: 0.33 }], ['1/3', { answer: 0 }], ['0.334 km/h', { answer: 0.33 }], ['2/4', { answer: 2 }], ['50%', { answer: 0.5, unit: '%' }]]) assert.ok(!right(typed, q), typed);
});

test('a number with a word or a letter that makes it larger is read whole, or asked again, and never cut off after its digits', () => {
  const whole = { '3 million': 3e6, '1.2 billion': 1.2e9, '2 thousand': 2000, '2 dozen': 24, '3 hundred thousand': 3e5, '3 and a half': 3.5, '3 and a half million': 3.5e6, '1 1/2 million': 1.5e6, '-2 Million': -2e6, '$3 million': 3e6, 'x = 3 million': 3e6 };
  for (const [typed, value] of Object.entries(whole)) assert.equal(readNumber(typed), value, typed);
  assert.equal(readNumber('3 million dollars', { unit: '$' }), 3e6);
  assert.equal(readNumber('3 million people', { question: 'How many people live there?' }), 3e6);
  for (const typed of ['5k', '5 K', '1M', '3 halves', '3 half', '3 quarters', '3 lakh', '3 hundredths', '3 millionths', '3 bn', '3 and a quarter', '3 million and a half']) assert.ok(Number.isNaN(readNumber(typed, { question: 'What is half of 7?' })), typed);
  // Where the word or the letter is the unit, the number is a number of those.
  for (const [typed, q] of [
    ['3 million', { unit: 'million' }], ['3 millions', { unit: 'million people' }], ['3', { unit: 'million' }], ['3 million', { question: 'How large is it, in millions of dollars?' }], ['3 dozen', { question: 'How many dozen eggs?' }],
    ['3 m', { unit: 'm' }], ['3 K', { unit: 'K' }], ['3 M', { unit: 'M' }], ['3 k', { unit: 'k' }], ['3 K', { question: 'How warm is it, in K?' }], ['3 quarters', { question: 'How many quarters are left?' }],
  ]) assert.equal(readNumber(typed, q), 3, `${typed}: ${JSON.stringify(q)}`);
  for (const [typed, unit] of [['3 M', 'm'], ['3k', 'K'], ['3k', '$']]) assert.ok(Number.isNaN(readNumber(typed, { unit })), `${typed} for ${unit}`);
  assert.equal(readNumber('3 million', { question: 'What is 1 million times 3?' }), 3e6);
});

test('words after a number that are no part of it change nothing', () => {
  for (const words of ['total', 'in total', 'altogether', 'times', 'each', 'left', 'or so', 'persons', 'people in all', 'micromolar per second', 'comparisons', 'cm width', 'and that is all', 'parts per million'])
    assert.equal(readNumber(`20 ${words}`, { question: 'How many does she have?' }), 20, words);
});

test('where a charge or an oxidation number is asked for, a sign after the number is its sign; elsewhere it is not', () => {
  const ask = ['What is the charge of one sulfate ion, in units of the charge of a proton? Type it with its sign.', 'Which charge does it have?', 'What is the oxidation number of S in H₂S?', 'Give the oxidation state of iron.', 'What’s the overall charge?'].map((question) => ({ question }));
  for (const q of [...ask, { question: 'And of an oxide ion?', unit: 'e' }]) {
    for (const [typed, n] of [['2-', -2], ['2−', -2], ['2 -', -2], ['2⁻', -2], ['²⁻', -2], ['2-.', -2], ['2+', 2], ['3+', 3], ['3 +', 3], ['-2', -2], ['2', 2]]) assert.equal(readNumber(typed, q), n, `${q.question} ${typed}`);
    for (const typed of ['3-4', '2 - 1', '2-1', '3+4', '2 + 1', 'minus 2-']) assert.ok(Number.isNaN(readNumber(typed, q)), `${q.question} ${typed}`);
  }
  for (const question of ['How many are left?', 'What is the mass of an ion with a charge of 2−?', 'How many electrons give it that charge?', 'What is the charge for 2 nights?', 'What is the charge density?', '']) {
    for (const unit of ['', 'kJ']) assert.equal(readNumber('5-', { question, unit }), 5, question);
    for (const typed of ['5+', '3-4', '2 - 1']) assert.ok(Number.isNaN(readNumber(typed, { question })), `${question} ${typed}`);
  }
});

test('minus and negative before a number are its sign, with a unit or none', () => {
  for (const [typed, n] of [['minus 2', -2], ['Minus 2.', -2], ['negative 2', -2], ['minus 2.5', -2.5], ['minus 3/4', -0.75], ['minus 3 million', -3e6]]) assert.equal(readNumber(typed), n, typed);
  assert.equal(readNumber('minus 5 kJ', { unit: 'kJ' }), -5);
  for (const typed of ['5 minus 2', '2 below zero', 'minus zero', 'minus', 'minus -2', 'minus 5 minus 2', 'minus 2 or 3', 'negative feedback 2']) assert.ok(Number.isNaN(readNumber(typed)), typed);
  assert.ok(Number.isNaN(readNumber('minus 5 kg', { unit: 'kJ' })));
});

test('minus and negative go before a number in words, too', () => {
  for (const [typed, n] of [['minus two', -2], ['Negative forty-two.', -42], ['minus a hundred', -100]]) assert.equal(readNumber(typed), n, typed);
  assert.equal(readNumber('minus five degrees', { unit: '°C' }), -5);
  for (const typed of ['five minus two', 'two minus', 'minus two or three', 'two below zero', 'minus five dogs']) assert.ok(Number.isNaN(readNumber(typed)), typed);
});

test('small digits and signs of a name are its plain ones, but a power is none', () => {
  for (const [typed, a] of [['NADPH₂', 'NADPH2'], ['NADPH + H⁺', 'NADPH + H+'], ['Ca²⁺', 'Ca2+'], ['SO₄²⁻', 'SO42-'], ['NH₄⁺', 'NH4+'], ['Ca₃(PO₄)₂', 'Ca3(PO4)2'], ['x₁', 'x1'], ['5 cm²', '5 cm2'], ['x²', 'x^2']]) assert.ok(isAccepted(typed, { accept: [a] }), typed);
  for (const [typed, a] of [['x²', 'x2'], ['x²', '2'], ['x²', 'x'], ['10²', '102'], ['10₂', '102'], ['x⁻¹', 'x-1'], ['NADPH₂', 'NADPH'], ['NADP⁺', 'NADP'], ['H⁻', 'H+'], ['log₂8', 'log28'], ['O²', 'O2']]) assert.ok(!isAccepted(typed, { accept: [a] }), `${typed} ${a}`);
  assert.ok(!isAccepted('CO₂', { accept: ['CO2'], wrong: [{ answer: 'CO₂' }] }), 'not where the lesson names it as wrong');
});

test('a number that goes on in words is asked again, and zero is 0 only by itself, with a unit or with what is asked for', () => {
  const eggs = { question: 'How many eggs from zero to one are there?' };
  for (const typed of ['zero point five', 'zero point 5', 'zero point zero five', 'minus zero point five', 'zero, 5', 'zero, maybe 1', 'zero or one', 'zero to one', 'zero one', '3 thousand five hundred', '2 million five hundred thousand', '2 hundred fifty', '3 hundred and twenty', '3 point five', '3 or four', '2 times ten', '3 mln', '3 mio', '3 Millionen', '5 below zero', '5 degrees below zero', '1 hour and a half', '3 grand'])
    for (const q of [{}, eggs]) assert.ok(Number.isNaN(readNumber(typed, q)), typed);
  for (const [typed, q] of [['zero', {}], ['Zero.', {}], ['zero eggs', eggs], ['zero egg', eggs], ['zero degrees', {}], ['zero kg', { unit: 'kg' }], ['zero of them', {}]]) assert.equal(readNumber(typed, q), 0, typed);
  for (const typed of ['5 squared', '2 cubed', '2 a half', '5 micro', '5 to the third']) assert.ok(Number.isNaN(readNumber(typed, eggs)), typed);
  for (const typed of ['3 comparisons in one pass', '3 eggs', '3 under the lamp', '3 total']) assert.equal(readNumber(typed, eggs), 3, typed);
});

test('a number in words is read where that is all there is, or with what is asked for', () => {
  const q = { question: 'How many comparisons does it take?' };
  const reads = { four: 4, 'Forty-two.': 42, 'forty two': 42, nineteen: 19, 'a hundred': 100, 'two hundred and ten': 210, 'one hundred twenty': 120, 'five comparisons': 5, 'ten kg': 10, 'two million': 2e6, 'four and a half': 4.5 };
  for (const [typed, n] of Object.entries(reads)) assert.equal(readNumber(typed, q), n, typed);
  for (const typed of ['four or five', 'one half', 'two thirds', 'one in four', 'one out of three', 'four point five', 'five dogs', 'two less than four', 'two thousand five hundred', 'forty-', 'two hundred and', 'someone', 'one two', 'hundred'])
    assert.ok(Number.isNaN(readNumber(typed, q)), typed);
});

test('what the question itself has beside a number changes nothing: units², a name with a number in it, f(3) =', () => {
  const leaf = { question: 'How many G3P leave for 3 CO₂? And f(3)?' };
  for (const [typed, n] of [['4 G3P', 4], ['4 CO2', 4], ['8 units²', 8], ['f(3) = 9', 9]]) assert.equal(readNumber(typed, leaf), n, typed);
  for (const typed of ['4 G4P', '4 x2', 'f(2) = 9']) assert.ok(Number.isNaN(readNumber(typed, leaf)), typed);
});

test('a formula after a number is the name of what is counted, and no second number', () => {
  const q = { question: 'How many leave?' };
  for (const [typed, n] of [['18 O2', 18], ['18 molecules of O2', 18], ['15 molecules of CO₂', 15], ['4 C6H12O6', 4], ['6 Ca2+', 6]]) assert.equal(readNumber(typed, q), n, typed);
  for (const typed of ['2 or 3', '2^3', '3 x 6', '5 x2', '2 E5', '18 O2 3', '5 H2 or O2', '3 of 4']) assert.ok(Number.isNaN(readNumber(typed, q)), typed);
  assert.ok(Number.isNaN(readNumber('18 kg of O2', { unit: 'g' })), 'another unit is still another unit');
});

test('where the question asks how much is lost, a minus says no more; elsewhere the sign counts', () => {
  const right = (q, given, answer, more = {}) => isRightNumber(String(given), given, { answer, q, ...more });
  for (const q of ['How many kJ does the water lose?', 'How much heat is given off?', 'By how many degrees does it fall?', 'How many kJ are released?', 'The water falls by how much?']) {
    assert.ok(right(q, -5, 5) && right(q, 5, -5) && !right(q, -4, 5), q);
    assert.ok(!right(q, -5, 5, { wrong: [{ answer: -5 }] }), 'but not where the lesson names it as wrong');
  }
  for (const q of ['To what temperature does it fall?', 'To how many degrees does it fall?', 'How much is left after it loses 5?', 'What is the change in heat?', 'How many electrons does it lose, and what is its charge?', 'How warm is it?', 'How much heat is given off, as ΔH?', 'How much does it gain?']) assert.ok(!right(q, -5, 5), q);
});

test('in a name of some words a hyphen, a slash and a space are one; in a path or after non they are not', () => {
  const name = { accept: ['ribulose bisphosphate carboxylase/oxygenase'], wrong: [{ answer: 'ribulose bisphosphate kinase/oxygenase' }] };
  for (const t of ['ribulose bisphosphate carboxylase-oxygenase', 'Ribulose bisphosphate carboxylase oxygenase', 'ribulose bisphosphate carboxylase / oxygenase']) assert.ok(isAccepted(t, name), t);
  for (const [t, accept] of [['ribulose bisphosphate kinase-oxygenase', name.accept], ['docs-plan', ['docs/plan']], ['pages lesson', ['pages/lesson']], ['cd docs-plan', ['cd docs/plan']], ['weak non-ionic bond', ['weak nonionic bond']], ['carbon 14-15 dating', ['carbon 14/15 dating']]]) assert.ok(!isAccepted(t, { accept }), t);
});

test('a typed answer that holds a right one: maybe the same, unless it turns it down or has another beside it', () => {
  const stroma = { accept: ['stroma', 'the stroma'], wrong: [{ answer: 'thylakoid' }] };
  for (const [t, says] of [['stroma fluid', 'maybe'], ['it’s called stroma', 'maybe'], ['the fluid round the grana (stroma)', 'maybe'], ['chlorophyll', ''], ['stromal', ''], ...['not the stroma', 'isn’t it the stroma', 'non-stroma', 'stroma and grana', 'stroma or grana', 'the stroma, no, the grana', 'stroma thylakoid', 'thylakoid (stroma)'].map((x) => [x, 'denied'])]) assert.equal(holdsRight(t, stroma), says, t);
  assert.equal(holdsRight('the fluid around the thylakoid (stroma)', stroma), 'maybe', 'the words before speak of the wrong one, and are not it');
  assert.equal(holdsRight('l + t = lt', { accept: ['lt'], wrong: [{ answer: 'l t' }] }), 'maybe', 'a sum is no second answer');
  assert.equal(holdsRight('thylakoid = stroma', stroma), 'denied');
  assert.equal(holdsRight('that one (S)', { accept: ['S'] }), 'maybe');
  assert.equal(holdsRight('that S one', { accept: ['S'] }), '', 'a letter alone may be of another word');
  assert.equal(holdsRight('the big rough ER', { accept: ['rough ER'], wrong: [{ answer: 'ER' }] }), 'maybe', 'the wrong one is only a part of the right one');
  assert.equal(holdsRight('plain salt and water mix', { accept: ['salt and water'] }), 'maybe');
});

test('K is kelvin where a temperature is asked for, and B a byte where bytes are', () => {
  for (const q of [{ unit: 'K' }, { unit: 'kelvin' }, { question: 'How warm is it, in kelvin?' }, { question: 'What is the temperature of the gas?' }, { question: 'How hot is it?' }]) assert.equal(readNumber('300 K', q), 300, JSON.stringify(q));
  for (const q of [{ unit: 'bytes' }, { question: 'How many bytes is it?' }]) assert.equal(readNumber('16 B', q), 16, JSON.stringify(q));
  for (const [typed, q] of [['300 K', { question: 'How many people?' }], ['300 K', { unit: '°C', question: 'How warm is it?' }], ['300 k', { unit: 'kelvin' }], ['16 B', { question: 'How many people?' }], ['5 M', { question: 'What is it in mol/L?' }]]) assert.ok(Number.isNaN(readNumber(typed, q)), typed);
});

test('where the answer is a number of millions, one in thousands or billions is asked again, never marked wrong', () => {
  const inMillions = [{ unit: 'million dollars' }, { unit: '$ millions', question: 'What is the revenue?' }, { question: 'How many million people live there?' }, { unit: 'dollars', question: 'What is the revenue, in millions?' }, { question: 'What is it in $ million?' }];
  for (const q of inMillions) {
    for (const typed of ['1.2 billion', '2 thousand', '3,000 thousand', '2 dozen', '3 thousand million billion']) assert.ok(Number.isNaN(readNumber(typed, q)), `${typed}: ${JSON.stringify(q)}`);
    assert.deepEqual(['3', '3 million', '1,200', '1 and a half', '2 hundred million'].map((t) => readNumber(t, q)), [3, 3, 1200, 1.5, 200], JSON.stringify(q));
  }
  for (const unit of ['$M', 'M$', '€ bn', '€k']) assert.ok(Number.isNaN(readNumber('3 million', { unit })), unit);
});

test('a number is asked for without its unit only where the unit is all that is wrong with it', () => {
  assert.deepEqual(['20 metres', '20 m²', '-3 km/h', '20k', '20 halves', '3 or 4 m', 'twenty', '20'].map(hasOtherUnit), [true, true, true, false, false, false, false, false]);
});

test('a number in brackets, zero in letters, and a power of ten in brackets', () => {
  const cases = { '(-3)': -3, zero: 0, 'Zero.': 0, '4 x 10^(-5)': 4e-5, '4 × 10^{-5}': 4e-5, '4 × 10^{5}': 4e5 };
  for (const [typed, value] of Object.entries(cases)) assert.equal(readNumber(typed), value, typed);
});

test('a share typed in its other form counts, and the page says how it read it; not where the two could be mixed up', () => {
  const says = (typed, q) => otherForm(typed, readNumber(typed, { unit: q.unit, question: q.q }), { q: '', ...q });
  const chance = { q: 'What is the chance that it is faulty?', answer: 44.2, tolerance: 0.7, unit: '%' };
  const share = { q: 'What is the chance that it is faulty?', answer: 0.44, tolerance: 0.01 };
  for (const [typed, q, note] of [
    ['0.442', chance, '0.442 is 44.2 %.'],
    ['0,442', chance, '0,442 is 44.2 %.'],
    ['.44', chance, '.44 is 44 %.'],
    ['38/86', chance, '38/86 is 44.2 %.'],
    ['0.25', { q: 'What percentage of the 8 slices is left?', answer: 25 }, '0.25 is 25 %.'],
    ['-0.05', { q: 'By how much does the price change?', answer: -5, unit: 'percent' }, '-0.05 is -5 %.'],
    ['44', share, '44 % is 0.44.'],
    ['44.2', share, '44.2 % is 0.442.'],
    ['25', { q: 'What fraction of the slices is left?', answer: 0.25 }, '25 % is 0.25.'],
    ['5', { q: 'Three are faulty on average. What is the chance that none is? Give it as a decimal.', answer: 0.05 }, '5 % is 0.05.'],
    ['12', { q: 'P(A) = 0.3 and P(B) = 0.4. P(A and B) = ?', answer: 0.12 }, '12 % is 0.12.'],
  ]) assert.equal(says(typed, q), note, `${typed} for ${q.answer}`);
  for (const [typed, q, why] of [
    ['0.45', chance, 'too far off'],
    ['0.442 %', chance, 'a percentage already'],
    ['44.2', chance, 'the answer as it is asked'],
    ['0.005', { ...chance, answer: 0.5, tolerance: 0 }, 'an answer below 1 %'],
    ['0.5', { ...chance, answer: 0.5, tolerance: 0 }, 'the same number'],
    ['0.44', { ...chance, wrong: [{ answer: 0.44, why: 'That is the share.' }] }, 'one of the wrong answers'],
    ['0.442', { ...chance, wrong: [{ answer: 0.44, why: 'That is the share.' }] }, 'as good as one of the wrong answers'],
    ['44', { ...share, wrong: [{ answer: 44, why: 'A chance is at most 1.' }] }, 'one of the wrong answers'],
    ['0.44', { q: 'Write 0.44 as a percentage. What percentage is it?', answer: 44 }, 'what the question gives'],
    ['44', { q: 'What is the chance of 44 % as a decimal?', answer: 0.44 }, 'what the question gives'],
    ['44', { q: 'What is 0.2 × 2.2?', answer: 0.44 }, 'no share: the point is in the wrong place'],
    ['44', { q: 'What share of a metre is it?', answer: 0.44, unit: 'm' }, 'a unit of its own'],
    ['0.5', { q: 'What is the chance?', answer: 0.005 }, 'an answer below 1 %'],
    ['50', { q: 'What is the risk ratio?', answer: 0.5 }, 'a ratio of two risks is no share'],
    ['90', { q: 'The chance of rain is 0.3 a day. What is the expected number of rainy days in 3 days?', answer: 0.9 }, 'a number of days, whatever else it speaks of'],
  ]) assert.equal(says(typed, q), '', `${typed} for ${q.answer}: ${why}`);
  assert.equal(says('0.44', { ...chance, wrong: [{ answer: 1, why: 'Not for sure.' }] }), '0.44 is 44 %.', 'a wrong answer that is another number');
});

test('what still counts as a rounded answer is said from the least to the most, in as many decimals as the lesson has', () => {
  for (const [answer, tolerance, says] of [[44.2, 0.7, '43.5 to 44.9'], [5400, 50, '5350 to 5450'], [0.33, 0.005, '0.325 to 0.335'], [0.3, 0.1, '0.2 to 0.4'], [0.047, 0.0006, '0.0464 to 0.0476'], [4.5e-7, 1e-8, '4.4 × 10⁻⁷ to 4.6 × 10⁻⁷'], [6.02e23, 1e21, '6.01 × 10²³ to 6.03 × 10²³']]) assert.equal(countsFrom(answer, tolerance), says);
});

test('a number too long to write out is shown with its power of ten, and can be typed so', () => {
  for (const [n, says] of [[6.02e23, '6.02 × 10²³'], [-4.5e-10, '-4.5 × 10⁻¹⁰'], [1e21, '1 × 10²¹'], [1250000, '1250000'], [0.047, '0.047'], [-5, '-5']]) {
    assert.equal(shownNumber(n), says);
    assert.equal(readNumber(says), n);
  }
});

test('how near a number has to be goes by its size: 0 is not a very small one', () => {
  for (const [x, answer, tolerance] of [[0, 4.5e-10], [0, 1e-12], [1e-10, 0], [4.6e-10, 4.5e-10], [4.7e-10, 4.5e-10, 1e-11], [0.051, 0, 0.05], [2.51, 2.5]]) assert.equal(isNear(x, answer, tolerance), false, `${x} for ${answer}`);
  for (const [x, answer, tolerance] of [[0, 0], [-0, 0], [0.05, 0, 0.05], [4.5e-10, 4.5e-10], [4.6e-10, 4.5e-10, 1e-11], [0.1 + 0.2, 0.3], [0.35, 0.4, 0.05], [0.3, 0.2, 0.1], [1.1, 1, 0.1], [6.02e23, 6.02e23], [1e9 + 0.5, 1e9]]) assert.equal(isNear(x, answer, tolerance), true, `${x} for ${answer}`);
});

test('a number marked wrong may be the right one only in another way to write it, never for being near', () => {
  const may = (typed, q) => readsAnother(typed, readNumber(typed, { unit: q.unit, question: q.q }), { q: 'How many?', ...q });
  const share = { q: 'What percentage is faulty?', answer: 0.5, unit: '%' };
  for (const [typed, q] of [['1.250', { answer: 1250 }], ['7,270', { answer: 7.27, tolerance: 0.05, unit: 'g' }], ['0.005', share], ['1.5', { ...share, answer: 150 }], ['0.5', { q: 'What is the chance?', answer: 0.005 }]]) assert.equal(may(typed, q), true, `${typed} for ${q.answer}`);
  for (const [typed, q] of [
    ['324', { answer: 312 }], ['313', { answer: 312 }], ['55.2', { answer: 55.8, tolerance: 0.1 }], ['1.260', { answer: 1250 }], ['1250', { answer: 1.25 }],
    ['0.125', { answer: 125 }], ['0.125', { q: 'How many mL are 0.125 L?', answer: 125, unit: 'mL' }], ['2,500', { q: 'A bag has 2,500 g. How many kg is that?', answer: 2.5, unit: 'kg' }], ['2.500', { q: 'A bag has 2.5 kg. How many g is that?', answer: 2500, unit: 'g' }], ['-5', { answer: 5 }], ['50', { answer: 0.5 }],
    ['0.005', { ...share, wrong: [{ answer: 0.005, why: 'That is the share.' }] }], ['0.005', { ...share, q: 'Write 0.005 as a percentage. What percentage is it?' }], ['0.005 %', share], ['0', { ...share, answer: 0 }],
  ]) assert.equal(may(typed, q), false, `${typed} for ${q.answer}`);
});

test('a more exact number than a rounded answer may be right where the solution itself comes to it', () => {
  const may = (typed, q) => readsAnother(typed, readNumber(typed, { unit: q.unit, question: q.q }), q);
  const share = { q: '2 of 3 bulbs work. What percentage is that?', answer: 67, unit: '%', solution: ['2 ÷ 3 = 0.6667, which is 66.67 %.'] };
  const mass = { q: 'What mass of salt forms?', answer: 312, unit: 'g', solution: ['5.332 × 58.44 = 311.6, so 312 g.'] };
  for (const [typed, q] of [['66.7', share], ['66.67', share], ['66.667', share], ['311.6', mass], ['311.60', mass], ['-311.6', { ...mass, answer: -312, solution: ['It is -311.6 g.'] }]]) assert.equal(may(typed, q), true, `${typed} for ${q.answer}`);
  for (const [typed, q] of [
    ['312.4', mass], ['311.7', mass], ['311', mass], ['313', mass], ['-311.6', mass], ['66.4', share],
    ['311.6', { ...mass, wrong: [{ answer: 311.6, why: 'It is to be rounded.' }] }], ['311.6', { ...mass, q: 'What mass forms, to the nearest gram?' }], ['311.6', { ...mass, q: 'It weighs 311.6 g. What does it weigh?' }],
    ['3.2', { q: 'How many buses are needed?', answer: 3, solution: ['128 ÷ 40 = 3.2'] }], ['311.4', { ...mass, tolerance: 0.5 }],
  ]) assert.equal(may(typed, q), false, `${typed} for ${q.answer}`);
});

test('what no keyboard has is typed another way, unless the lesson names that way as a wrong answer', () => {
  const same = {
    'CO₂': 'CO2|co2|CO_2|CO₂', 'C₆H₁₂O₆': 'C6H12O6', 'Ca²⁺': 'Ca2+|Ca^2+', 'SO₄²⁻': 'SO42-|SO4 2-', 'x²': 'x^2|x**2|x²', 'E = mc²': 'E=mc^2', 'cm²': 'cm2|cm^2', 'm/s²': 'm/s2', '10⁻³': '10^-3|10^(-3)', 'x₁': 'x1|x_1',
    '3 × 4': '3 x 4|3*4|3x4', '6 ÷ 2': '6/2', '≥ 5': '>=5', 'a ≠ b': 'a != b', 'A → B': 'A -> B', '√2': 'sqrt(2)|sqrt 2', '2πr': '2 pi r|2πr', α: 'alpha', '20 °C': '20 C|20 degrees C', '90°': '90 degrees', '½': '1/2', 5: '٥', '1/2': '½',
  };
  for (const [answer, all] of Object.entries(same)) for (const typed of all.split('|')) assert.ok(isAccepted(typed, { accept: [answer] }), `${typed} for ${answer}`);
  const other = { 'CO₂': 'CO|CO3|C2O', 'x²': 'x|x2|x^3', 'E = mc²': 'E = mc2', 'cm²': 'cm|cm3', 'Ca²⁺': 'Ca+|Ca', '10⁻³': '10^3|10-3', '≥ 5': '>5|<=5', '√2': '2', '90°': '90', 'x₁': 'x2|x', '٥': '5', 'café': 'cafe' };
  for (const [answer, all] of Object.entries(other)) for (const typed of all.split('|')) assert.ok(!isAccepted(typed, { accept: [answer] }), `${typed} for ${answer}`);
  // "How is it written, with its small number?"
  const written = { accept: ['CO₂'], wrong: [{ answer: 'CO2', why: 'The 2 stands lower.' }] };
  assert.ok(!isAccepted('CO2', written) && isAccepted('CO₂', written));
});

test('an accepted answer in a few words that say nothing more is right', () => {
  const chloroplast = 'In which part of the chloroplast does it do its harm?';
  for (const [q, accept, wrong, typed] of [
    [chloroplast, ['stroma', 'in the stroma'], ['grana'], 'chloroplast stroma|the chloroplast stroma|It is the stroma.|it’s in the stroma'],
    ['Atoms of which element in the water turn to it?', ['hydrogen', 'H'], ['oxygen'], 'the element hydrogen|hydrogen (H)|H (hydrogen)|element H|The answer is hydrogen|the answer is: hydrogen'],
    ['Which element is given off?', ['sulfur'], ['carbon'], 'the element sulfur|sulfur (S)|it is the element sulfur'],
    ['Name the main product.', ['cyclohexene', 'C6H10'], ['cyclohexane'], 'C6H10 (cyclohexene)|cyclohexene (C6H10)|It is C6H10 (cyclohexene).'],
    ['Is the 2-azidohexane R or S?', ['S', '(S)'], ['R', '(R)'], 'it is S|S configuration|the S enantiomer|(S) configuration|It’s S'],
    ['What does it return for [1, 4] and [2]?', ['[1, 2, 4]'], ['[1, 2]'], 'the list [1, 2, 4]|it returns [1, 2, 4]|It returns the list [1, 2, 4]'],
    ['What does this print?', ['6.0'], ['6'], 'It prints 6.0|prints 6.0|the output is 6.0'],
    ['Which type of bond holds the ions?', ['ionic'], ['covalent'], 'ionic bond|an ionic bond|ionic bonds|It is an ionic bond|the bond is ionic'],
    ['What kinds of bonds hold them?', ['ionic'], ['covalent'], 'ionic bonds|ionic bond'],
    ['Which acid is it?', ['acetic acid'], [], 'the acid is acetic acid|acid is acetic acid|The acid is: acetic acid.'],
    ['Which gas do plants take in?', ['carbon dioxide', 'CO2'], ['oxygen'], 'carbon dioxide gas|CO2 gas|the gas is CO2|the gas carbon dioxide'],
    ['Which ion is it?', ['sodium'], ['chloride'], 'sodium ion|a sodium ion|the ion is sodium'],
    ['Which process makes sugar?', ['photosynthesis'], [], 'the process is photosynthesis|photosynthesis process'],
    ['Which virus is it?', ['measles'], [], 'measles virus|the measles virus'],
    ['In which year did it start?', ['1914'], ['1918'], 'the year 1914|the year is 1914'],
    ...['metal', 'organ', 'country', 'colour', 'enzyme', 'cell', 'planet', 'class', 'war', 'law'].map((kind) => [`What ${kind} is it?`, ['xenon'], [], `xenon ${kind}|the xenon ${kind}|the ${kind} is xenon|it is the ${kind} xenon`]),
    ['On which side is the heart?', ['left'], ['right'], 'left side|the left side'],
  ]) for (const t of typed.split('|')) assert.ok(isAccepted(t, { q, accept, wrong: wrong.map((answer) => ({ answer })) }), t);
});

test('words round an accepted answer that say anything more leave it wrong', () => {
  for (const [q, accept, wrong, typed] of [
    ['Is it the stroma or the grana of the chloroplast?', ['stroma'], ['grana'], 'grana stroma|stroma grana|stroma or grana|not stroma|it is not the stroma|stroma and grana|the stroma (grana)|chloroplast grana'],
    ['Which gas of these does a leaf take in: carbon dioxide, oxygen or water?', ['carbon dioxide'], ['oxygen'], 'oxygen carbon dioxide|water carbon dioxide|carbon dioxide (O)|it is oxygen|carbon dioxide (oxygen)'],
    ['Name the main product.', ['cyclohexene', 'C6H10'], ['cyclohexanol'], 'cyclohexane|C6H12 (cyclohexene)|cyclohexene (by E2)|cyclohexene (C6H12)|it is cyclohexane'],
    ['What does this print?', ['6.0'], ['6'], '6|it prints 6|6.0 (a float)|the string 6.0|the list 6.0|prints not 6.0'],
    ['Is it R or S?', ['S'], ['R'], 'it is R|R configuration|S (R)|R (S)|it is R or S|R S|not S configuration'],
    ['Which type of bond holds the ions?', ['ionic'], ['covalent'], 'non-ionic|non-ionic bond|polar ionic bond|ionic covalent|ionic covalent bond|covalent bond|not an ionic bond|the bond is not ionic|ionic or covalent bond|ionic type'],
    ['Which acid is it?', ['acetic acid'], [], 'the acid is formic acid|the acid is not acetic acid|the base is acetic acid'],
    ['Which gas do plants take in?', ['carbon dioxide', 'CO2'], ['oxygen'], 'oxygen gas|the gas is oxygen|a product of CO2|carbon monoxide gas|gas|the gas is not CO2|CO2 oxygen gas'],
    ['In which year did it start?', ['1914'], ['1918'], '1918|the year 1918|1914 1918|the year 1914 or 1918'],
    ['What log is it?', ['x'], [], 'log x'],
    ['What is it?', ['x'], [], 'is x'],
    ['Which root is it?', ['2'], [], 'root 2'],
    ['What is short for it is?', ["it's"], ['it is'], 'it is|it'],
    ['Which phrase says it is cold in the text?', ['cold'], [], 'it is cold'],
    ['Which side is it?', ['left'], ['left side'], 'left side|the left side|it is the left side'],
  ]) for (const t of typed.split('|')) assert.ok(!isAccepted(t, { q, accept, wrong: wrong.map((answer) => ({ answer })) }), `${t}: ${q}`);
});

test('a count typed as words has the thing the question counts with it: seats in seats per row, but not metres in metres per second', () => {
  for (const [typed, question] of [['8 seats', 'How many seats per row are there?'], ['8 beats', 'How many beats per minute?'], ['8 tiles', 'How many square tiles?']]) assert.equal(countOnly(typed, question), '8', question);
  for (const [typed, question] of [['8 metres', 'How many cubic metres?'], ['8 metres', 'How many metres per second?'], ['8 m', 'How fast is it, in m/s?']]) assert.equal(countOnly(typed, question), typed, question);
});

test('curly quotes count as straight ones where the answer has straight ones, or none', () => {
  assert.equal(straighten('[‘kiwi’, ‘lime’]', "['kiwi', 'lime']"), "['kiwi', 'lime']");
  assert.equal(straighten('“gold”', '"gold"'), '"gold"');
  assert.equal(straighten('„gold“', '"gold"'), '"gold"');
  // Where the answer has curly quotes of its own, the typed ones are kept as they are.
  assert.equal(straighten('it’s', 'it’s'), 'it’s');
  assert.equal(straighten("it's", 'it’s'), "it's");
  assert.ok(sameText('[‘kiwi’, ‘lime’]', "['kiwi', 'lime']"));
  assert.ok(sameText('‘gold’', 'gold'));
  assert.ok(sameText('Gold', 'gold'), 'a text answer keeps ignoring case');
  assert.ok(!sameText('[‘kiwi’]', "['kiwi', 'lime']"));
});

test('a prediction counts curly quotes as straight, and still minds capitals', () => {
  assert.ok(samePrediction('[‘fig’, ‘kiwi’, ‘lime’, ‘pear’]', "['fig', 'kiwi', 'lime', 'pear']\n"));
  assert.ok(samePrediction('3 [‘fig’]', "3 ['fig']\n"));
  assert.ok(!samePrediction('Pear 4', 'pear 4\n'), 'Python prints what it prints');
  assert.ok(samePrediction('it’s', 'it’s\n'));
  assert.ok(!samePrediction("it's", 'it’s\n'), 'a curly quote Python printed is not a straight one');
});

test('code that stops on a curly quote, or another character Python cannot read, says so in plain words', () => {
  const tb = (line, last) => `Traceback (most recent call last):\n  File "<exec>", line ${line}\n    print(‘total’, total)\n          ^\n${last}`;
  for (const [ch, code] of [['‘', '2018'], ['’', '2019'], ['“', '201C'], ['”', '201D'], ['„', '201E']]) {
    const said = plainError(tb(2, `SyntaxError: invalid character '${ch}' (U+${code})`));
    assert.equal(said.line, 2);
    assert.match(said.text, /curly quote/, ch);
    assert.match(said.text, /straight/, ch);
    assert.ok(said.text.includes(ch), `names the quote it found: ${said.text}`);
  }
  const dash = plainError(tb(1, "SyntaxError: invalid character '–' (U+2013)"));
  assert.equal(dash.line, 1);
  assert.match(dash.text, /can't read/);
  assert.ok(dash.text.includes('–'));
  const space = plainError(tb(3, 'SyntaxError: invalid non-printable character U+00A0'));
  assert.equal(space.line, 3);
  assert.match(space.text, /hidden character/);
});

test('in a name a hyphen and a space beside a digit are one, with the same digits in the same place; not in a sum or a path', () => {
  const [bis, tri] = ['ribulose-1,5-bisphosphate carboxylase', 'glyceraldehyde 3-phosphate'];
  for (const [t, a] of [['ribulose 1,5-bisphosphate carboxylase', bis], ['ribulose 1,5 bisphosphate carboxylase', bis], ['ribulose 1,5-bisphosphate carboxylase/oxygenase', `${bis}/oxygenase`], ['glyceraldehyde 3 phosphate', tri], ['glyceraldehyde-3-phosphate', tri], ['Glyceraldehyde-3 phosphate', tri], ['carbon-14', 'carbon 14'], ['hexan 2-ol', 'hexan-2-ol']]) assert.ok(isAccepted(t, { accept: [a] }), t);
  for (const [t, a] of [['ribulose 1,6-bisphosphate carboxylase', bis], ['ribulose 15-bisphosphate carboxylase', bis], ['ribulose bisphosphate 1,5-carboxylase', bis], ['glyceraldehyde 2-phosphate', tri], ['3 glyceraldehyde phosphate', tri], ['count 1', 'count-1'], ['docs/plan 2 final', 'docs/plan-2-final.md'], ['docs/plan-2-final', 'docs/plan/2-final'], ['1914 18', '1914-18'], ['len 5', 'len-5']]) assert.ok(!isAccepted(t, { accept: [a] }), `${t} | ${a}`);
  assert.ok(!isAccepted('glyceraldehyde 3 phosphate', { accept: [tri], wrong: [{ answer: 'glyceraldehyde 3 phosphate' }] }), 'not where the lesson names it as wrong');
});
