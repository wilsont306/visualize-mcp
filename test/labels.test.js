import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { layoutLabels, fitLabels } from '../src/page/doodle.js';

// The columns a drawing stands in: a card in a 360px and a 390px phone, in Claude's side panel, in the chat and on a
// wide screen. A picture is at most 360px tall.
const COLUMNS = [294, 324, 475, 572, 648];
const HIGH = 360;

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

// Does the segment a-b pass through box? Sampled every px, like crossings().
function segmentCrosses([a, b], box) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let k = 0; k <= n; k++) {
    const [x, y] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    if (x > box[0] && x < box[2] && y > box[1] && y < box[3]) return true;
  }
  return false;
}

// The labels above and below their shapes are off every outline, off each other, and no leader line runs through words.
function assertClear(L, where = '') {
  const over = L.labels.filter((x) => x.place);
  for (const l of over) {
    const [x0, y0, x1, y1] = l.place.box;
    assert.deepEqual(crossings(L.ideal, [x0 - 5, y0 - 5, x1 + 5, y1 + 5]), [], `${where}: the label on "${l.on}" is within 5px of the drawing`);
    for (const o of over.filter((x) => x !== l)) {
      assert.ok(!meet([x0 - 13, y0 - 3, x1 + 13, y1 + 3], o.place.box), `${where}: "${l.on}" and "${o.on}" read as one`);
      assert.ok(!segmentCrosses(l.place.leader, o.place.box), `${where}: the leader line of "${l.on}" crosses "${o.on}"`);
    }
  }
  return L.labels;
}
const topOf = (L, id) => Math.min(...L.ideal.get(id).map((p) => p[1]));
const diagrams = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8')).lesson.blocks.filter((x) => x.type === 'diagram');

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
  const L = fitLabels(FUNCTION_CALL, { width: 648, height: HIGH });
  const by = Object.fromEntries(assertClear(L).map((l) => [l.on, l]));
  assert.equal(by.params.side, 'above');
  const [body, params] = ['body', 'params'].map((id) => topOf(L, id));
  assert.ok(by.params.place.box[3] <= body, 'above the body box');
  const [from, into] = by.params.place.leader;
  assert.ok(from[1] < body && into[1] > params, 'the line goes from the label into its shape');
  for (const id of ['args', 'body', 'ret']) assert.equal(by[id].place.off, 8, `"${id}" had room and stays by its shape`);
});

test('in every column the labels of the example lessons keep their size, and are clear of the drawing and of each other', async () => {
  for (const b of [...(await diagrams('balisong-y2k')), ...(await diagrams('python-basics')), FUNCTION_CALL]) {
    for (const width of COLUMNS) {
      const L = fitLabels(b, { width, height: HIGH });
      const where = `${b.id} at ${width}px`;
      assertClear(L, where);
      assert.ok(L.W <= width && L.H <= HIGH, `${where}: ${L.W} by ${L.H}`);
      // As wide as its words and 20px a line, whatever the shapes' scale: the drawing gives way, not the words.
      for (const l of L.labels) {
        const at = l.place ? l.over : l.aside;
        assert.equal(at.lines.join(' '), l.text, where);
        assert.equal(at.h, 20 * at.lines.length, `${where}: "${l.text}"`);
        assert.equal(at.w, L.type.width(at.lines.reduce((a, x) => (x.length > a.length ? x : a), '')), `${where}: "${l.text}"`);
      }
    }
  }
});

test('a name over a curve is clear of the bulge between its points', () => {
  const hill = {
    view: [100, 40],
    shapes: [{ id: 'hill', kind: 'path', curve: true, points: [[10, 30], [40, 10], [60, 10], [90, 30]] }],
    labels: [{ on: 'hill', text: 'top of the hill', side: 'above' }],
  };
  const L = fitLabels(hill, { width: 572, height: HIGH });
  const [name] = assertClear(L, 'the hill');
  assert.equal(name.place.box[3], topOf(L, 'hill') - 8, 'as near as to any other shape');
});

test('the blank a lesson leaves round its shapes is not drawn, and one small part is not blown up to fill the card', () => {
  const pair = {
    shapes: [{ id: 'box', kind: 'rect', at: [30, 20], size: [20, 20] }, { id: 'ball', kind: 'circle', at: [80, 30], r: 10 }],
    labels: [{ on: 'box', text: 'a box' }, { on: 'ball', text: 'a ball' }],
  };
  const [close, blank] = [[92, 42], [180, 60]].map((view) => fitLabels({ view, ...pair }, { width: 324, height: HIGH }));
  assert.deepEqual([blank.S, blank.W, blank.H], [close.S, close.W, close.H]);
  const dot = { view: [120, 90], shapes: [{ id: 'dot', kind: 'circle', at: [60, 45], r: 3 }], labels: [{ on: 'dot', text: 'a dot', side: 'above' }] };
  const across = 6 * fitLabels(dot, { width: 324, height: HIGH }).S;
  assert.ok(across < 60, `the dot is ${across}px across`);
});

test('labels asked for the same spot are set apart, and a label boxed in on every side goes to a margin', () => {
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
  const [a, b] = assertClear(fitLabels(twins, { width: 648, height: HIGH }));
  assert.ok(a.place && b.place);
  const caged = {
    view: [100, 100],
    shapes: [
      { id: 'cage', kind: 'path', closed: true, points: Array.from({ length: 12 }, (_, i) => [10 + (i % 2) * 80, 5 + i * 8]) },
      { id: 'in', kind: 'circle', at: [50, 50], r: 3 },
    ],
    labels: [{ on: 'in', text: 'trapped', side: 'above' }],
  };
  const [trapped] = layoutLabels(caged, { scale: 6 }).labels;
  assert.ok(trapped.side === 'left' || trapped.side === 'right' || trapped.place, 'placed somewhere');
});

test('in a column a phone wide, labels go above and below their shapes, the short names of small parts nearest', async () => {
  const [parts] = await diagrams('balisong-y2k');
  const L = fitLabels(parts, { width: 324, height: HIGH });
  assert.equal(L.narrow, true);
  for (const l of L.labels) assert.ok(l.side === 'above' || l.side === 'below', `"${l.on}" is ${l.side}`);
  const off = Object.fromEntries(L.labels.map((l) => [l.on, l.place.off]));
  for (const short of ['pivot', 'latch', 'blade']) assert.ok(off[short] <= 14, `"${short}" is by its part: ${JSON.stringify(off)}`);
  // A narrower column makes the shapes smaller, not the words.
  const least = fitLabels(parts, { width: 260, height: HIGH });
  assert.ok(least.S < L.S && least.W <= 260);
  assertClear(least, 'at 260px');
});

test('the labels stand in the margins where a lesson asks for them, while the shapes keep most of their size', async () => {
  const cell = {
    id: 'cell',
    view: [100, 90],
    shapes: [
      { id: 'wall', kind: 'rect', at: [6, 6], size: [88, 78], corner: 10 },
      { id: 'vacuole', kind: 'ellipse', at: [56, 48], r: [22, 18] },
      { id: 'nucleus', kind: 'circle', at: [24, 28], r: 9 },
    ],
    labels: [
      { on: 'wall', text: 'cell wall', side: 'left' },
      { on: 'vacuole', text: 'vacuole (stores water)', side: 'right' },
      { on: 'nucleus', text: 'nucleus (holds the DNA)', side: 'left' },
    ],
  };
  const wide = fitLabels(cell, { width: 648, height: HIGH });
  assert.deepEqual(wide.labels.map((l) => l.side), ['left', 'right', 'left']);
  assert.deepEqual(wide.labels.map((l) => l.aside.lines), [['cell wall'], ['vacuole', '(stores water)'], ['nucleus (holds', 'the DNA)']], 'in even lines');
  const phone = fitLabels(cell, { width: 324, height: HIGH });
  assert.ok(phone.labels.every((l) => l.place), 'a phone has no room for margins');
  assertClear(phone, 'cell at 324px');
  assert.ok(phone.S > fitLabels(cell, { width: 648, height: HIGH }).S * 0.75, 'and its shapes stay big');
  // Two short names beside a drawing leave it room on a phone, too.
  const alias = (await diagrams('python-basics')).find((b) => b.id === 'alias');
  for (const width of COLUMNS) assert.deepEqual(fitLabels(alias, { width, height: HIGH }).labels.map((l) => l.side), ['left', 'left', 'below'], `${width}px`);
});

test('a label of the quiz is a number in a disc of its own size, and takes no room for its name', async () => {
  const [parts] = await diagrams('balisong-y2k');
  const on = parts.labels.slice(0, 3).map((l) => l.on);
  const L = fitLabels(parts, { width: 324, height: HIGH, numbered: on });
  assertClear(L, 'numbered');
  assert.deepEqual(on.map((id) => L.labels.find((l) => l.on === id).over), ['1', '2', '3'].map((n) => ({ lines: [n], w: 24, h: 24 })));
  assert.ok(L.H < fitLabels(parts, { width: 324, height: HIGH }).H, 'less tall than with its names');
});
