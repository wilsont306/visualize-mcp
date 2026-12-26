// The output diff under a code prediction (src/page/codeview.js): your guess and what Python printed, with only the
// words that differ marked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutTo, diffWords } from '../src/page/codeview.js';

const marked = (parts) => parts.filter((p) => p.mark).map((p) => p.text);
const whole = (parts) => parts.map((p) => p.text).join('');

test('one missing 90 marks one word, not everything after it', () => {
  const [you, python] = diffWords('[70, 85, 90] [70, 85, 90]', '[70, 85] [70, 85, 90]');
  assert.deepEqual(marked(you), [', 90']);
  assert.deepEqual(marked(python), []);
  assert.equal(whole(you), '[70, 85, 90] [70, 85, 90]', 'the guess keeps every character');
  assert.equal(whole(python), '[70, 85] [70, 85, 90]');
});

test('a changed word is marked on both sides, an added one on its side only', () => {
  const [you, python] = diffWords('3 pear', '4 pear');
  assert.deepEqual(marked(you), ['3']);
  assert.deepEqual(marked(python), ['4']);
  const [you2, python2] = diffWords("['fig', 'kiwi']", "['fig', 'kiwi', 'lime']");
  assert.deepEqual(marked(you2), []);
  assert.deepEqual(marked(python2), [", 'lime'"]);
});

test('lines count as words apart, and spacing alone is not a difference', () => {
  const [you, python] = diffWords('1\n2\n3', '1\n2\n3\n4');
  assert.deepEqual(marked(you), []);
  assert.deepEqual(marked(python), ['4']);
  assert.equal(whole(python), '1\n2\n3\n4');
  const [you2, python2] = diffWords('4  pear', '4 pear\n');
  assert.deepEqual([marked(you2), marked(python2)], [[], []]);
  assert.equal(whole(python2), '4 pear', 'trailing space is left out');
});

test('what stands between lines typed on one line is no difference, and only what is missing is marked', () => {
  const [you, python] = diffWords('asked 2, asked 1, answers 0', 'asked 2\nasked 1\nasked 0\nanswers 0');
  assert.deepEqual([marked(you), marked(python)], [[], ['asked 0']]);
  assert.equal(whole(you), 'asked 2, asked 1, answers 0', 'and it is shown as it was typed');
  const [you2, python2] = diffWords('2 -> 1 -> 5', '2\n1\n0');
  assert.deepEqual([marked(you2), marked(python2)], [['5'], ['0']]);
  // Where the program prints commas of its own between them, one more is a difference.
  assert.deepEqual(marked(diffWords('1, 2, 3, 4', '1, 2, 3\n4')[0]), [',']);
  // And so is one between two values of the same line, where print() puts a space.
  assert.deepEqual(diffWords('4, pear', '4 pear').map(marked), [[','], []]);
  assert.deepEqual(diffWords('4, pear, 5 plum', '4 pear\n5 plum').map(marked), [[','], []]);
});

test('a line too many is marked as that line, however alike the lines are', () => {
  const [you, python] = diffWords('row 1\nrow 2\nrow 3', 'row 0\nrow 1\nrow 2');
  assert.deepEqual([marked(you), marked(python)], [['row 3'], ['row 0']]);
  assert.equal(whole(you), 'row 1\nrow 2\nrow 3');
  assert.equal(whole(python), 'row 0\nrow 1\nrow 2');
  // Two lines too many, in the middle; and one at the end.
  const [you2, python2] = diffWords('n = 1\nn = 2\nn = 3\nn = 4', 'n = 1\nn = 4');
  assert.deepEqual([marked(you2), marked(python2)], [['n = 2\nn = 3'], []]);
  const [you3, python3] = diffWords('a: 1\na: 2\na: 3', 'a: 1\na: 2');
  assert.deepEqual([marked(you3), marked(python3)], [['a: 3'], []]);
  // Within a line, only the words that differ.
  const [you4, python4] = diffWords('total: 1 2 2 3', 'total: 1 2 3');
  assert.deepEqual([marked(you4), marked(python4)], [['2'], []]);
});

test('long output stays quick: only the part between what is the same is compared', () => {
  const lines = Array.from({ length: 4000 }, (_, i) => `line ${i}`);
  const changed = lines.slice();
  changed[2000] = 'line two thousand';
  const t = performance.now();
  const [you, python] = diffWords(lines.join('\n'), changed.join('\n'));
  assert.ok(performance.now() - t < 1000, 'well under a second');
  assert.deepEqual(marked(you), ['2000']);
  assert.deepEqual(marked(python), ['two thousand']);
  // Two outputs with nothing in common, too long to compare word by word: all of each is marked.
  const a = Array.from({ length: 3000 }, (_, i) => `a${i}`).join(' ');
  const b = Array.from({ length: 3000 }, (_, i) => `b${i}`).join(' ');
  const [x, y] = diffWords(a, b);
  assert.deepEqual([marked(x), marked(y)], [[a], [b]]);
});

test('of a long guess and a long output the lines round the first difference are there to see, the same ones of each', () => {
  const count = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `n = ${from + i}`).join('\n');
  const cut = (typed, printed) => cutTo(10, diffWords(typed, printed)).map((parts) => [parts.map((p) => p.text).join(''), marked(parts).join('|')]);
  // One line too few at the end, far down.
  assert.deepEqual(cut(count(0, 38), count(0, 39)), [[`…\n${count(30, 38)}`, ''], [`…\n${count(30, 39)}`, 'n = 39']]);
  // A mistake in the middle, with two lines before it.
  const [you, python] = cut(count(0, 39).replace('n = 20', 'n = 21'), count(0, 39));
  assert.match(you[0], /^…\nn = 18\nn = 19\nn = 21\n(?:.*\n){7}…$/);
  assert.match(python[0], /^…\nn = 18\nn = 19\nn = 20\n(?:.*\n){7}…$/);
  // A guess of a few lines, and one with all of it on one line, are whole.
  assert.deepEqual(cut(count(0, 1), count(0, 39)), [[count(0, 1), ''], [`${count(0, 9)}\n…`, count(2, 9).replaceAll('\n', '|')]]);
  assert.equal(cut(count(0, 38).replaceAll('\n', ', '), count(0, 39))[0][0], count(0, 38).replaceAll('\n', ', '));
  // Ten lines are few enough to stay.
  assert.deepEqual(cut(count(0, 9), count(1, 10)).map(([text]) => text), [count(0, 9), count(1, 10)]);
});
