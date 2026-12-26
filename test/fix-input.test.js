// What a phone keyboard types, read as the student means it: curly quotes where the answer has straight ones, a comma
// for the decimal point where it can't group thousands, a minus sign; and Python stopping on a curly quote, in plain
// words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNumber, isRightNumber, holdsOne, countOnly, isAccepted, sameText, straighten, samePrediction, otherForm, countsFrom } from '../src/page/answers.js';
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
  for (const [answer, tolerance, says] of [[44.2, 0.7, '43.5 to 44.9'], [5400, 50, '5350 to 5450'], [0.33, 0.005, '0.325 to 0.335'], [0.3, 0.1, '0.2 to 0.4']]) assert.equal(countsFrom(answer, tolerance), says);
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
