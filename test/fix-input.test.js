// What a phone keyboard types, read as the student means it: curly quotes where the answer has straight ones, a comma
// for the decimal point where it can't group thousands, a minus sign; and Python stopping on a curly quote, in plain
// words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNumber, sameText, straighten } from '../src/page/answers.js';
import { samePrediction } from '../src/page/python.js';
import { plainError } from '../src/page/codeview.js';

test('a number reads a comma as the decimal point only where it cannot group thousands', () => {
  const cases = {
    '2,5': 2.5,
    '0,25': 0.25,
    '-2,5': -2.5,
    '12,3456': 12.3456,
    '1,5 m': 1.5,
    '1,000': 1000,
    '12,345': 12345,
    '1,234,567': 1234567,
    '1,000.5': 1000.5,
    '2.5': 2.5,
    '-2': -2,
    '−2': -2, // a minus sign, as a maths keyboard types it
    '15 comparisons': 15,
    '1e3': 1000,
  };
  for (const [typed, value] of Object.entries(cases)) assert.equal(readNumber(typed), value, typed);
  assert.ok(Number.isNaN(readNumber('none')));
  assert.ok(Number.isNaN(readNumber('')));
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
