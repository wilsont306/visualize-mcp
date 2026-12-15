import { test } from 'node:test';
import assert from 'node:assert/strict';
import { niceStep, tickText } from '../src/page/graph.js';

test('a graph step is the smallest 1, 2, 2.5 or 5 times a power of ten that covers the gap', () => {
  assert.deepEqual([0.31, 0.185, 0.45, 2.002, 0.0007, 7].map(niceStep), [0.5, 0.2, 0.5, 2.5, 0.001, 10]);
});

test('tick text has the digits its step needs and no trailing zeros', () => {
  const cases = [
    [0.25, 0.25, '0.25'],
    [0.5, 0.25, '0.5'],
    [-0.5, 0.25, '-0.5'],
    [0, 0.25, '0'],
    [15, 7.5, '15'],
    [0.1 + 0.2, 0.1, '0.3'],
    [2000, 1000, '2000'],
    [125000, 25000, '1.25e5'],
    [150000, 25000, '1.5e5'],
    [100000, 20000, '1e5'],
  ];
  for (const [v, step, text] of cases) assert.equal(tickText(v, step), text, `${v} at step ${step}`);
});
