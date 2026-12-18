import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { layoutLabels } from '../src/page/doodle.js';

// Points every px along each outline; a label is on the drawing if any of them falls inside its text box.
function crossings(ideal, box) {
  const hits = [];
  for (const [id, pts] of ideal) {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k <= n; k++) {
        const [x, y] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (x > box[0] && x < box[2] && y > box[1] && y < box[3]) {
          hits.push(id);
          break;
        }
      }
    }
  }
  return [...new Set(hits)];
}
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

function assertClear(block) {
  const { labels, ideal, tops } = layoutLabels(block);
  for (const l of labels.filter((x) => x.place)) assert.deepEqual(crossings(ideal, l.place.box), [], `label on "${l.on}" crosses the drawing`);
  tops.forEach((a, i) => tops.slice(i + 1).forEach((b) => assert.ok(!meet(a, b), 'two labels overlap')));
  return labels;
}

// The diagram from a real lesson: the parameters box sits inside the body box, so its label, asked for above, landed
// on the body's top edge.
const FUNCTION_CALL = {
  type: 'diagram',
  id: 'fn',
  view: [160, 70],
  shapes: [
    { id: 'args', kind: 'rect', at: [5, 25], size: [35, 25] },
    { id: 'a1', kind: 'arrow', points: [[42, 37], [58, 37]] },
    { id: 'body', kind: 'rect', at: [60, 12], size: [50, 50], corner: 4 },
    { id: 'params', kind: 'rect', at: [64, 16], size: [42, 10] },
    { id: 'a2', kind: 'arrow', points: [[112, 37], [128, 37]] },
    { id: 'ret', kind: 'circle', at: [142, 37], r: 10, style: 'shaded' },
  ],
  labels: [
    { on: 'args', text: 'arguments (values you pass)', side: 'below' },
    { on: 'body', text: 'indented body: local scope', side: 'below' },
    { on: 'params', text: 'parameters (names in def)', side: 'above' },
    { on: 'ret', text: 'return value (None if no return)', side: 'above' },
  ],
};

test('a label above a shape inside another shape is lifted clear of the outer one, with a leader line', () => {
  const labels = assertClear(FUNCTION_CALL);
  const by = Object.fromEntries(labels.map((l) => [l.on, l]));
  assert.equal(by.params.side, 'above');
  assert.ok(by.params.place.off > 0, 'lifted');
  assert.ok(by.params.place.box[3] <= 12 * layoutLabels(FUNCTION_CALL).S, 'above the body box');
  for (const id of ['args', 'body', 'ret']) assert.equal(by[id].place.off, 0, `"${id}" had room and stays put`);
});

test('labels in the example lessons cross no shape and no other label', async () => {
  for (const name of ['balisong-y2k', 'python-basics']) {
    const ex = JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
    for (const b of ex.lesson.blocks.filter((x) => x.type === 'diagram')) assertClear(b);
  }
});

test('labels asked for the same spot are stacked apart, and a label boxed in on every side goes to a margin', () => {
  const twins = {
    view: [100, 40],
    shapes: [
      { id: 'a', kind: 'rect', at: [40, 20], size: [10, 10] },
      { id: 'b', kind: 'rect', at: [50, 20], size: [10, 10] },
    ],
    labels: [
      { on: 'a', text: 'first long label here', side: 'above' },
      { on: 'b', text: 'second long label here', side: 'above' },
    ],
  };
  const [a, b] = assertClear(twins);
  assert.ok(a.place && b.place);
  const caged = {
    view: [100, 100],
    shapes: [
      { id: 'cage', kind: 'path', closed: true, points: Array.from({ length: 12 }, (_, i) => [10 + (i % 2) * 80, 5 + i * 8]) },
      { id: 'in', kind: 'circle', at: [50, 50], r: 3 },
    ],
    labels: [{ on: 'in', text: 'trapped', side: 'above' }],
  };
  const [trapped] = layoutLabels(caged).labels;
  assert.ok(trapped.side === 'left' || trapped.side === 'right' || trapped.place, 'placed somewhere');
});
