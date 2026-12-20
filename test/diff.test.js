// The output diff under a code prediction (src/page/codeview.js): your guess and what Python printed, with only the
// words that differ marked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffWords } from '../src/page/codeview.js';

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
