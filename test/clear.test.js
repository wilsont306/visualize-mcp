// The names over the pictures of the first screen: they keep clear of each other, and two that stand one over the other do not push each other aside as well.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clear, turns } from '../site/hero/clear.js';

const W = 718;
const H = 324;

test('two names that wish to stand at nearly the same place come to stand over each other, and both of them come when the line has passed', () => {
  for (let i = 0; i < 2000; i++) {
    const y = 80 + i * 0.037;
    const names = [
      { x: 460, y, wide: 150, px: 480, py: y + 60, left: 8 },
      { x: 500, y: y + (i % 97) * 0.27, wide: 170, px: 600, py: y + 90, left: 8 },
    ];
    clear(names, [], W, H);
    assert.ok(Math.abs(names[0].y - names[1].y) > 25.8, 'they lie on each other');
    for (const n of names) Object.assign(n, { home: n.x, level: n.y });
    turns(names, W);
    assert.ok(names.every(({ turn }) => turn > 300), `one never comes, for they stand ${Math.abs(names[0].level - names[1].level)} pixels over each other`);
  }
});
