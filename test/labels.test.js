import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { layoutLabels, fitLabels, shownAt } from '../src/page/doodle.js';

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

// Does the segment a-b pass through box? Sampled every px, like crossings().
function segmentCrosses([a, b], box) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let k = 0; k <= n; k++) {
    const [x, y] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    if (x > box[0] && x < box[2] && y > box[1] && y < box[3]) return true;
  }
  return false;
}

test('in a column a phone wide, labels go above and below their shapes, drawn big enough to read, and stay clear', async () => {
  for (const name of ['balisong-y2k', 'python-basics']) {
    const ex = JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
    for (const b of ex.lesson.blocks.filter((x) => x.type === 'diagram')) {
      // 316px: the column of a lesson in a 390px frame. 365px: a diagram beside its steps on a wide screen.
      for (const width of [316, 365]) {
        const L = fitLabels(b, width);
        const full = layoutLabels(b);
        if (shownAt(full, width) >= 13) {
          assert.equal(L.narrow, false, `${b.id} at ${width}px keeps its full layout`);
          continue;
        }
        assert.equal(L.narrow, true, `${b.id} at ${width}px`);
        assert.ok(shownAt(L, width) >= 13, `${b.id} at ${width}px: labels show at ${shownAt(L, width).toFixed(1)}px`);
        for (const l of L.labels) {
          assert.ok(l.side === 'above' || l.side === 'below', `${b.id}: "${l.on}" is ${l.side}`);
          assert.deepEqual(crossings(L.ideal, l.place.box), [], `${b.id} at ${width}px: label on "${l.on}" crosses the drawing`);
          for (const o of L.labels.filter((x) => x !== l)) {
            assert.ok(!meet(l.place.box, o.place.box), `${b.id} at ${width}px: "${l.on}" and "${o.on}" overlap`);
            assert.ok(!segmentCrosses(l.place.leader, o.place.box), `${b.id} at ${width}px: the leader line of "${l.on}" crosses "${o.on}"`);
          }
        }
      }
    }
  }
});

test('a wide column, or one not yet measured, gets the full layout', async () => {
  const ex = JSON.parse(await readFile(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8'));
  const parts = ex.lesson.blocks.find((b) => b.id === 'parts');
  for (const width of [0, 780, 1200]) {
    const L = fitLabels(parts, width);
    assert.equal(L.narrow, false, `${width}px`);
    assert.deepEqual(L.labels.map((l) => l.side), layoutLabels(parts).labels.map((l) => l.side));
  }
  assert.equal(fitLabels(parts, 316).narrow, true);
});

// The diagram of a real lesson on SQL joins: owners on the left, dogs on the right, a line for each match. In a narrow
// column its names were piled up under the last box, and Milo's pointer line ran through Luna and Kiki.
const box = (id, at) => ({ id, kind: 'rect', at, size: [40, 18], corner: 3 });
const JOINS = {
  type: 'diagram',
  id: 'leashes',
  view: [160, 120],
  shapes: [
    box('ana', [8, 10]),
    box('ben', [8, 50]),
    { ...box('cho', [8, 92]), style: 'dashed' },
    box('rex', [112, 4]),
    box('milo', [112, 34]),
    box('luna', [112, 64]),
    box('kiki', [112, 94]),
    { id: 'ana-rex', kind: 'path', points: [[48, 19], [112, 13]] },
    { id: 'ana-milo', kind: 'path', points: [[48, 19], [112, 43]] },
    { id: 'ana-luna', kind: 'path', points: [[48, 19], [112, 73]] },
    { id: 'ben-kiki', kind: 'path', points: [[48, 59], [112, 103]] },
  ],
  labels: [
    { on: 'ana', text: 'Ana, id 1', side: 'left' },
    { on: 'ben', text: 'Ben, id 2', side: 'left' },
    { on: 'cho', text: 'Cho, id 3', side: 'left' },
    { on: 'rex', text: 'Rex, owner_id 1', side: 'right' },
    { on: 'milo', text: 'Milo, owner_id 1', side: 'right' },
    { on: 'luna', text: 'Luna, owner_id 1', side: 'right' },
    { on: 'kiki', text: 'Kiki, owner_id 2', side: 'right' },
  ],
};
const NARROW = [330, 390, 470, 530]; // columns in which the drawing is laid out narrow
// The drawing with some shapes or labels changed: { luna: { style: 'shaded' } }, { luna: { text: 'Lu' } }.
const change = (list, key, by) => list.map((x) => ({ ...x, ...by[x[key]] }));
const joins = ({ shapes = {}, labels = {}, more = [] }) => ({ ...JOINS, shapes: [...more, ...change(JOINS.shapes, 'id', shapes)], labels: change(JOINS.labels, 'on', labels) });
const bounds = (pts) => [0, 1].map((k) => pts.map((p) => p[k])).flatMap((v) => [Math.min(...v), Math.max(...v)]); // [x0, x1, y0, y1]
const sides = (block, width) => Object.fromEntries(fitLabels(block, width).labels.map((l) => [l.on, l.side]));

test('in the joins drawing no pointer line runs through another box, in a narrow column or a wide one', () => {
  for (const width of [...NARROW, 560, 760]) {
    const L = fitLabels(JOINS, width);
    assert.equal(L.narrow, NARROW.includes(width), `${width}px`);
    const edges = Object.fromEntries(JOINS.shapes.filter((s) => s.kind === 'rect').map((s) => [s.id, bounds(L.forms.get(s.id).pts)]));
    for (const l of L.labels) {
      // In a margin a name stands level with its box: nothing crowds it here.
      const [, , top, foot] = edges[l.on];
      const from = [l.side === 'left' ? 0 : JOINS.view[0] * L.S, (top + foot) / 2];
      const line = l.place ? l.place.leader : [from, L.aim(l.on, from)];
      const through = Object.keys(edges).filter((id) => id !== l.on && line && segmentCrosses(line, [edges[id][0], edges[id][2], edges[id][1], edges[id][3]]));
      assert.deepEqual(through, [], `at ${width}px the pointer line of "${l.text}" runs through another box`);
    }
  }
});

test('there each name stands whole in its own box, clear of the outlines, with room for its number in a label question', () => {
  for (const width of NARROW) {
    const L = fitLabels(JOINS, width);
    assert.ok(shownAt(L, width) >= 13, `${width}px: names show at ${shownAt(L, width).toFixed(1)}px`);
    for (const l of L.labels) {
      const [x0, x1, y0, y1] = bounds(L.forms.get(l.on).pts);
      const [left, top, right, foot] = l.place.box;
      assert.equal(l.side, 'in', `${l.on} at ${width}px`);
      assert.ok(left > x0 && right < x1 && top > y0 && foot < y1, `${l.on} at ${width}px is in its box`);
      assert.deepEqual(crossings(L.ideal, l.place.box), [], `${l.on} at ${width}px crosses the drawing`);
      assert.equal(l.place.lines.join(' '), l.text);
      assert.ok(Math.min(right - left, foot - top) > 21.9 * L.zoom, `${l.on} at ${width}px: a number's circle is 22px across`);
    }
  }
});

test('a name that does not fit its shape, or cannot be read in it, stays outside, and the others go in', () => {
  const outside = {
    'too long': joins({ labels: { luna: { text: 'Luna, a dog that belongs to the owner with id 1' } } }),
    'no room for its number': joins({ shapes: { luna: { size: [8, 18] } }, labels: { luna: { text: 'L' } } }),
    shaded: joins({ shapes: { luna: { style: 'shaded' } } }),
    'shaded, and short enough for the box above': joins({ shapes: { luna: { style: 'shaded' } }, labels: { luna: { text: 'Luna' } } }),
    'filled in': joins({ shapes: { luna: { style: 'filled' } } }),
    'round another box': joins({ more: [{ id: 'inner', kind: 'rect', at: [113, 65], size: [38, 16] }] }),
    'open in the middle': joins({ shapes: { luna: { kind: 'path', closed: true, points: [[112, 62], [152, 62], [152, 64], [114, 64], [114, 82], [152, 82], [152, 84], [112, 84]] } } }),
  };
  for (const [why, block] of Object.entries(outside)) {
    for (const width of NARROW) {
      const L = fitLabels(block, width);
      for (const l of L.labels) {
        assert.equal(l.side === 'in', l.on !== 'luna', `${why}, ${width}px: ${l.on} is ${l.side}`);
        for (const o of L.labels.filter((x) => x !== l)) assert.ok(!meet(l.place.box, o.place.box), `${why}, ${width}px: "${l.on}" and "${o.on}" overlap`);
      }
      assert.ok(L.labels.find((l) => l.on === 'luna').place.leader, `${why}: it keeps its pointer line`);
    }
  }
  // A shape that holds others, as a yard holds the dogs, takes nothing from their names, unless it is shaded.
  const yard = { id: 'yard', kind: 'rect', at: [108, 1], size: [48, 116] };
  assert.equal(sides(joins({ more: [yard] }), 390).milo, 'in');
  assert.notEqual(sides(joins({ more: [{ ...yard, style: 'shaded' }] }), 390).milo, 'in');
});

// One box with a name, among whatever else is drawn: where its label goes.
const named = (more, { size = [40, 20], text = 'one' } = {}) => fitLabels({ view: [100, 100], shapes: [{ id: 'one', kind: 'rect', at: [50 - size[0] / 2, 50 - size[1] / 2], size }, ...more], labels: [{ on: 'one', text, side: 'above' }] }, 200).labels[0];
const OVER_UNDER = [{ id: 'over', kind: 'rect', at: [30, 25], size: [40, 12] }, { id: 'under', kind: 'rect', at: [30, 63], size: [40, 12] }];

test('names go into their shapes only where a pointer line would run through another shape', () => {
  assert.equal(named(OVER_UNDER).side, 'in', 'between two boxes');
  assert.notEqual(named([]).side, 'in', 'alone');
  // A line may cross an arrow or a path, leave the shape that holds its own, pass over one that stands in its own, and
  // run along the seam of two others, as that of the Earth does between the two halves of the sea.
  const arrows = [[36, 20, 'over'], [64, 80, 'under']].map(([near, far, id]) => ({ id, kind: 'arrow', points: [[10, far], [50, near], [90, far]] }));
  assert.notEqual(named(arrows).side, 'in', 'arrows');
  const loops = [[20, 36, 'over'], [64, 80, 'under']].map(([y0, y1, id]) => ({ id, kind: 'path', closed: true, points: [[20, y0], [80, y0], [80, y1], [20, y1]] }));
  assert.notEqual(named(loops).side, 'in', 'closed paths');
  assert.notEqual(named([{ id: 'round', kind: 'rect', at: [10, 20], size: [80, 60] }]).side, 'in', 'the shape that holds it');
  assert.notEqual(named([{ id: 'small', kind: 'rect', at: [44, 41], size: [12, 4] }]).side, 'in', 'a shape that stands in it');
  const seam = [[10, 'west'], [90, 'east']].map(([x, id]) => ({ id, kind: 'region', points: [[50, 10], [x, 10], [x, 90], [50, 90], [50, 62], [x + (50 - x) / 2, 50], [50, 38]] }));
  assert.notEqual(named(seam).side, 'in', 'a seam');
});

test('a name in its shape breaks into the lines that leave the most room round it', () => {
  assert.deepEqual(named(OVER_UNDER, { size: [44, 22], text: 'first second' }).place.lines, ['first second']);
  assert.deepEqual(named(OVER_UNDER, { size: [34, 22], text: 'first second' }).place.lines, ['first', 'second']);
});
