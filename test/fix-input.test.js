// What a phone keyboard types, read as the student means it: curly quotes where the answer has straight ones, a comma
// for the decimal point where it can't group thousands, a minus sign; and Python stopping on a curly quote, in plain
// words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNumber, sameText, straighten, samePrediction } from '../src/page/answers.js';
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
  for (const typed of ['none', '', '-', '3 or 4', '1/2', '2-3', '1,2,3', '1.2.3', '12 3', '20 metres', '$5']) assert.ok(Number.isNaN(readNumber(typed)), `${typed} is not one number`);
});

test('a number may have its own unit with it, however that is written, or the thing the question counts, and no other', () => {
  const same = [
    ['20 cubic metres', { unit: 'm³' }], ['20 m^3', { unit: 'm³' }], ['20m3', { unit: 'cubic metres' }], ['20 meters cubed', { unit: 'm³' }], ['20 kilometres per hour', { unit: 'km/h' }], ['20 m/s²', { unit: 'm/s^2' }],
    ['20 comparisons', { unit: 'comparisons' }], ['20 kilos', { unit: 'kg' }], ['$20', { unit: 'dollars' }], ['20%', { unit: 'percent' }], ['20 percent', { question: 'What is it in %?' }],
    ['20 rounds', { question: 'How many rounds does it take?' }], ['20 cubic metres', { question: 'How many cubic metres does it hold?' }],
  ];
  for (const [typed, of] of same) assert.equal(readNumber(typed, of), 20, `${typed}, ${JSON.stringify(of)}`);
  const other = [
    ['20 metres', { unit: 'm³' }], ['20 metres', { unit: 'cubic metres' }], ['20 square metres', { unit: 'm³' }], ['20 metres', { unit: 'm/s' }], ['20 MW', { unit: 'mW' }], ['20 g', { unit: 'kg' }],
    ['20 metres', { question: 'How many cubic metres does it hold?' }], ['20 metres', { question: 'How many metres per second is that?' }], ['20 metres', { unit: 'cm', question: 'How many metres?' }],
  ];
  for (const [typed, of] of other) assert.ok(Number.isNaN(readNumber(typed, of)), `${typed}, ${JSON.stringify(of)}`);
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
