import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fitLabels } from '../src/page/doodle.js';
import { checkLesson, LIMITS } from '../src/lesson/check.js';

// The columns a drawing stands in: a card in a 360px, a 375px and a 390px phone, in Claude's side panel, in the chat and
// on a wide screen. A picture is at most 360px tall, and 280px in the chat.
const COLUMNS = [294, 309, 324, 475, 572, 648];
const HIGH = 360;
const CHAT = 280;

// The points on a line through some others, at most a px apart.
const dense = (pts) =>
  pts.slice(1).flatMap((b, i) => {
    const a = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
const outlines = (L) => new Map([...L.ideal].map(([id, pts]) => [id, dense(pts)]));
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const holds = (box, pts) => pts.some(([x, y]) => meet(box, [x, y, x, y]));
const middle = ([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];
// How far a box is from some points.
const gap = ([x0, y0, x1, y1], pts) => pts.reduce((least, [x, y]) => Math.min(least, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))), Infinity);
// Is the point inside the closed outline (even-odd rule)?
function inside([x, y], pts) {
  let hit = false;
  for (let i = 1; i < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i - 1], pts[i]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

// Each label is clear of every outline and of the other labels, and no leader line runs through words. It stands in its
// shape, or its line ends in it or on it; only the name of a line may do without a pointer, right by its line.
function assertClear(L, where = '') {
  const drawn = outlines(L);
  for (const l of L.labels) {
    const [x0, y0, x1, y1] = l.box;
    const off = l.side === 'in' ? 0 : 5; // letters are lower than their line
    const on = [...drawn].filter(([, pts]) => holds([x0 - 5, y0 - off, x1 + 5, y1 + off], pts)).map(([id]) => id);
    assert.deepEqual(on, [], `${where}: "${l.text}" is on the drawing`);
    if (!l.leader && l.side !== 'in') {
      const own = gap(l.box, drawn.get(l.on));
      assert.ok(!L.forms.get(l.on).closed && own <= 16.5, `${where}: "${l.text}" has no pointer, so it is the name of a line and right by it`);
      const nearer = L.labels.filter((o) => !L.forms.get(o.on).closed && gap(l.box, drawn.get(o.on)) < own - 2).map((o) => o.text);
      assert.deepEqual(nearer, [], `${where}: "${l.text}" is nearer to its own line than to another with a name`);
    } else {
      const end = l.leader?.[1] ?? middle(l.box);
      assert.ok(inside(end, L.ideal.get(l.on)) || gap([...end, ...end], drawn.get(l.on)) < 1, `${where}: "${l.text}" stands in its shape, or its line ends in it`);
    }
    for (const o of L.labels.filter((x) => x !== l)) {
      assert.ok(!meet([x0 - 13, y0 - 3, x1 + 13, y1 + 3], o.box), `${where}: "${l.text}" and "${o.text}" read as one`);
      assert.ok(!l.leader || !holds(o.box, dense(l.leader)), `${where}: the line of "${l.text}" runs through "${o.text}"`);
    }
  }
  return L.labels;
}

// The drawing is no wider than its column. Boxes with arrows are where that is what puts every name in its box.
function assertWidth(L, width, where) {
  assert.ok(L.W <= width * (L.by ?? 1) + 0.01, `${where}: ${L.W} wide`);
  if (L.by) assert.ok(L.labels.every((l) => l.side === 'in' || !L.forms.get(l.on).closed), `${where}: ${L.by} times as wide as the column, with a name outside its box`);
}

// Each label is read as its own shape's: it is in no other. Of those with a label, its line runs through none and along
// the edge of none, and it is right by one (within a line's height) only if its own is as near.
function assertOwn(L, where) {
  const drawn = outlines(L);
  for (const l of L.labels) {
    const own = L.ideal.get(l.on);
    for (const [id, other] of L.ideal) {
      if (id === l.on || !L.forms.get(id).closed || own.some((p) => inside(p, other))) continue;
      assert.ok(!inside(middle(l.box), other), `${where}: "${l.text}" stands in "${id}"`);
      if (!l.leader || !L.labels.some((o) => o.on === id)) continue;
      assert.ok(!dense(l.leader).some((p) => inside(p, other) || gap([...p, ...p], drawn.get(id)) < 2), `${where}: the line of "${l.text}" runs through "${id}", or along it`);
      const near = gap(l.box, drawn.get(id));
      assert.ok(near > 20 || gap(l.box, drawn.get(l.on)) < near + 2, `${where}: "${l.text}" is right by "${id}"`);
    }
  }
}
// Nor is it read as the name of another labelled arrow: its line crosses none, and where it stands right by one, it is
// right by its own as well, or nearer to it.
function assertOffArrows(b, L, where) {
  const drawn = outlines(L);
  const arrows = L.labels.filter((l) => b.shapes.find((s) => s.id === l.on).kind === 'arrow');
  for (const l of L.labels.filter((x) => x.side !== 'in')) {
    const own = gap(l.box, drawn.get(l.on));
    for (const { on } of arrows.filter((o) => o !== l)) {
      assert.ok(!l.leader || !dense(l.leader).some((p) => gap([...p, ...p], drawn.get(on)) < 1), `${where}: the line of "${l.text}" runs over the arrow "${on}"`);
      const near = gap(l.box, drawn.get(on));
      assert.ok(near > 20 || own < 15 || own < near + 2, `${where}: "${l.text}" stands by the arrow "${on}", ${near}px off, and ${own}px from its own`);
    }
  }
}
const topOf = (L, id) => Math.min(...L.ideal.get(id).map((p) => p[1]));
const read = async (file) => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
const diagrams = async (name) => (await read(`../docs/examples/${name}.json`)).lesson.blocks.filter((x) => x.type === 'diagram');
// The drawings of lessons that Claude wrote (salt to pyramid, the graphs, the chloroplast, osmosis), and everyday ones.
const drawings = await read('drawings.json');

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
  const L = fitLabels(FUNCTION_CALL, { width: 475, height: HIGH });
  const by = Object.fromEntries(assertClear(L).map((l) => [l.on, l]));
  assert.equal(by.params.side, 'above');
  const [body, params] = ['body', 'params'].map((id) => topOf(L, id));
  assert.ok(by.params.box[3] <= body, 'above the body box');
  const [from, into] = by.params.leader;
  assert.ok(from[1] < body && into[1] > params, 'the line goes from the label into its shape');
  assert.equal(by.args.side, 'below', '"args" would fit in its box, but stands with "body", asked to the same side');
  for (const id of ['body', 'ret']) assert.equal(Math.round(gap(by[id].box, outlines(L).get(id))), 8, `"${id}" had room and stays by its shape`);
});

test('in every column the labels of the example lessons keep their size, and are clear of the drawing and of each other', async () => {
  for (const b of [...(await diagrams('balisong-y2k')), ...(await diagrams('python-basics')), FUNCTION_CALL]) {
    for (const width of COLUMNS) {
      const L = fitLabels(b, { width, height: HIGH });
      const where = `${b.id} at ${width}px`;
      assertClear(L, where);
      assertOwn(L, where);
      assert.ok(L.W <= width && L.H <= HIGH, `${where}: ${L.W} by ${L.H}`);
      // As wide as its words and 20px a line, whatever the shapes' scale: the drawing gives way, not the words.
      for (const l of L.labels) {
        assert.equal(l.lines.join(' '), l.text, where);
        const [x0, y0, x1, y1] = l.box;
        const off = [x1 - x0 - Math.max(...l.lines.map(L.type.width)), y1 - y0 - 20 * l.lines.length];
        assert.ok(off.every((v) => Math.abs(v) < 0.01), `${where}: "${l.text}" is ${off} px off its words' size`);
      }
    }
  }
});

// The shapes keep nine tenths of the size they would have with no labels, but where names stand beside a drawing as wide
// as the column: five names by five rows, seven names of two words by two rows of boxes, the name of a lane, a graph with names all round it,
// and eleven names in and round one shape.
const SMALLEST = { 'sort-picture': 0.65, joins: 0.75, 'swim-lanes': 0.85, price: 0.85, 'price-shift': 0.75, chloroplast: 0.85 };
test('in drawings of real lessons each name is by its own shape, no line runs through a word, and the shapes stay big', () => {
  for (const b of drawings) {
    for (const [width, height] of [...[294, 309, 324, 475].flatMap((w) => [[w, CHAT], [w, HIGH]]), [572, CHAT]]) {
      const L = fitLabels(b, { width, height });
      const where = `${b.id} at ${width} by ${height}`;
      assertClear(L, where);
      assertOwn(L, where);
      assert.ok(L.share > (SMALLEST[b.id] ?? 0.9) - 0.01, `${where}: the shapes are at ${L.share} of their size`);
      assertWidth(L, width, where);
      assert.ok(L.H <= height * 1.25, `${where}: ${L.H} high`);
    }
  }
});

// In the side panel and on a laptop the drawing stands beside the words, in a column between those of a phone and the chat.
test('a name does not stand by another one’s arrow, nor does its line run over one', async () => {
  const [rooms] = await diagrams('photosynthesis-notes');
  for (const b of [rooms, ...drawings]) {
    for (const width of [...COLUMNS, 408, 415, 425, 431, 435, 437, 486]) {
      for (const height of [CHAT, HIGH]) assertOffArrows(b, fitLabels(b, { width, height }), `${b.id} at ${width} by ${height}`);
    }
  }
  for (const width of [408, 415, 425, 431, 435, 437, 486]) {
    const L = fitLabels(rooms, { width, height: HIGH });
    assertClear(L, `rooms at ${width}px`);
    const stroma = L.labels.find((l) => l.on === 'stroma');
    assert.ok(gap(stroma.box, outlines(L).get('stroma')) < 15, `${width}px: "stroma" is by its dot`);
  }
});

// Owners on the left, dogs on the right, a line for each match: a name beside its box can have another box in between.
test('in the joins drawing no pointer line runs through another box, in a narrow column or a wide one', () => {
  const joins = drawings.find((b) => b.id === 'joins');
  for (const width of [330, 390, 470, 530, 560, 760]) {
    for (const height of [CHAT, HIGH]) {
      const L = fitLabels(joins, { width, height });
      assertClear(L, `${width} by ${height}`);
      assertOwn(L, `${width} by ${height}`);
    }
  }
});

test('as numbers of a question, and in Larger text, the names of those drawings are clear of each other and their lines', () => {
  const { type } = fitLabels(FUNCTION_CALL, { width: 324, height: CHAT });
  const larger = { ...type, line: type.line * 1.25, width: (words) => type.width(words) * 1.25 };
  for (const b of drawings) {
    for (const [width, height] of [[324, CHAT], [475, HIGH]]) {
      const where = `${b.id} at ${width} by ${height}`;
      const quiz = fitLabels(b, { width, height, numbered: b.labels.map((l) => l.on) });
      assertClear(quiz, `${where}, numbers`);
      assertOwn(quiz, `${where}, numbers`);
      const L = fitLabels(b, { width, height, type: larger });
      assertClear(L, `${where}, larger`);
      assertWidth(L, width, `${where}, larger`);
    }
  }
});

// A tree of counts: a box for each group, with an arrow to each part of it that says how large the part is.
test('in a tree of boxes and arrows each name is in its box, and each arrow’s by its arrow, on a phone too', () => {
  const counts = drawings.find((b) => b.id === 'counts');
  for (const width of [264, 279, ...COLUMNS, 408, 437]) {
    for (const height of [CHAT, HIGH]) {
      const where = `${width} by ${height}`;
      const L = fitLabels(counts, { width, height });
      assertClear(L, where);
      assertOffArrows(counts, L, where);
      for (const l of L.labels) assert.ok(L.forms.get(l.on).closed ? l.side === 'in' : !l.leader, `${where}: "${l.text}" (${l.on}) is ${l.side}${l.leader ? ', with a pointer' : ''}`);
      assert.ok(!L.sideways, `${where}: it can be read whole`);
    }
  }
});

test('boxes and arrows whose names have no room in the column are drawn wider, and any other drawing never is', () => {
  const [w, h] = [40, 22];
  const at = { asked: [4, 34], planned: [56, 34], built: [108, 10], tested: [108, 58], delivered: [156, 34] };
  const joins = [['asked', 'planned', 45, 45], ['planned', 'built', 42, 24], ['planned', 'tested', 48, 66], ['built', 'delivered', 24, 40], ['tested', 'delivered', 66, 50]];
  const way = {
    view: [200, 90],
    shapes: [
      ...Object.entries(at).map(([id, p]) => ({ id, kind: 'rect', at: p, size: [w, h] })),
      ...joins.map(([a, b, y0, y1]) => ({ id: `${a}-${b}`, kind: 'arrow', points: [[at[a][0] + w, y0], [at[b][0], y1]] })),
    ],
    labels: [['asked', 'Requirements'], ['planned', 'Specification'], ['built', 'Implementation'], ['tested', 'Documentation'], ['delivered', 'Maintenance'], ['planned-built', 'code', 'above'], ['planned-tested', 'text', 'below']].map(([on, text, side]) => ({ on, text, side })),
  };
  for (const width of [294, 324, 408]) {
    const L = fitLabels(way, { width, height: HIGH });
    assertClear(L, `${width}px`);
    assertWidth(L, width, `${width}px`);
    assert.ok(L.sideways && L.W > width, `${width}px: it scrolls sideways`);
  }
  const L = fitLabels(way, { width: 648, height: HIGH });
  assert.ok(!L.by && L.W <= 648 && L.labels.every((l) => l.side === 'in' || !l.leader), 'in a wide column there is room for all');
  for (const b of drawings.filter((d) => !['counts', 'joins', 'swim-lanes'].includes(d.id))) assert.ok(!fitLabels(b, { width: 294, height: CHAT }).by, b.id);
});

// A graph asks for the name of each axis at its tip, of each line at its end, and of each value at the axis.
test('the names on a graph are at the ends of their lines, on the side the lesson asks for, and need no pointer', () => {
  const at = (L, id) => {
    const { on, side, box, leader } = L.labels.find((l) => l.on === id);
    assert.ok(!leader, `"${on}" needs no pointer`);
    return { side, box, ends: [L.ideal.get(id)[0], L.ideal.get(id).at(-1)] };
  };
  const by = (box, [x, y]) => gap(box, [[x, y]]);
  for (const [id, prices, amounts, lines] of [['price', ['fourdollars'], ['fifty'], ['demand', 'supply']], ['price-shift', ['oldprice', 'newprice'], ['oldquantity', 'newquantity'], ['demand', 'before', 'after']]]) {
    const graph = drawings.find((b) => b.id === id);
    for (const [width, height] of [294, 309, 324, 408, 437, 475, 572, 648].flatMap((w) => [[w, CHAT], [w, HIGH]])) {
      const where = `${id} at ${width} by ${height}`;
      const L = fitLabels(graph, { width, height });
      const price = at(L, 'price');
      const tip = price.ends[1];
      assert.ok(price.box[3] < tip[1] && by(price.box, tip) < 16, `${where}: "Price" is over the tip of its axis`);
      // Where the column has no room past its tip, "Quantity" is under the end of its axis.
      const { side, box, ends: [, end] } = at(L, 'quantity');
      assert.ok(side === 'right' ? box[0] > end[0] : width <= 324 && box[1] > end[1] && box[2] > end[0], `${where}: "Quantity" is ${side}`);
      assert.ok(by(box, end) < 16, `${where}: "Quantity" is by the tip of its axis`);
      for (const on of prices) {
        const { box: words, ends: [start] } = at(L, on);
        assert.ok(words[2] < start[0] && words[1] < start[1] && words[3] > start[1] && by(words, start) < 16, `${where}: "${on}" is left of its line, level with it`);
      }
      for (const on of amounts) {
        const { box: words, ends: [, foot] } = at(L, on);
        assert.ok(words[1] > foot[1] && words[0] < foot[0] && words[2] > foot[0] && by(words, foot) < 16, `${where}: "${on}" is right under its line`);
      }
      for (const on of lines) {
        const { box: words, ends } = at(L, on);
        assert.ok(ends.some((p) => by(words, p) < 16), `${where}: "${on}" is at an end of its line`);
      }
    }
  }
});

test('names of rows stand by their rows, in their order', () => {
  const rows = drawings.find((b) => b.id === 'sort-picture');
  for (const width of COLUMNS) {
    const L = fitLabels(rows, { width, height: CHAT });
    const drawn = outlines(L);
    const tops = L.labels.map((l) => l.box[1]);
    assert.deepEqual(tops, [...tops].sort((a, b) => a - b), `${width}px`);
    for (const l of L.labels) for (const o of L.labels) assert.ok(gap(l.box, drawn.get(l.on)) < gap(l.box, drawn.get(o.on)) + 2, `${width}px: "${l.text}" is by the row of "${o.text}"`);
  }
});

test('a name that fits in its shape stands there, and needs no line', () => {
  const inAll = (id, width) => fitLabels(drawings.find((b) => b.id === id), { width, height: CHAT }).labels.every((l) => l.side === 'in');
  for (const width of COLUMNS) for (const id of ['search-tree', 'stack', 'stack-right']) assert.ok(inAll(id, width), `${id} at ${width}px`);
  // But not on a solid shape, where it would not show, nor in one with its own parts in it.
  const box = (more) => ({ view: [100, 40], shapes: [{ id: 'box', kind: 'rect', at: [5, 5], size: [90, 30], ...more }, { id: 'part', kind: 'circle', at: [80, 20], r: 5 }], labels: [{ on: 'box', text: 'box' }] });
  const side = (b) => assertClear(fitLabels(b, { width: 324, height: HIGH }))[0].side;
  assert.equal(side({ ...box(), shapes: box().shapes.slice(0, 1) }), 'in');
  assert.notEqual(side({ ...box({ style: 'filled' }), shapes: box({ style: 'filled' }).shapes.slice(0, 1) }), 'in');
  assert.notEqual(side(box()), 'in');
  const night = { view: [100, 60], shapes: [{ id: 'sky', kind: 'rect', at: [5, 5], size: [90, 50], style: 'filled' }, { id: 'moon', kind: 'circle', at: [50, 30], r: 6 }], labels: [{ on: 'moon', text: 'the moon' }] };
  for (const width of COLUMNS) {
    const { labels, ideal } = fitLabels(night, { width, height: HIGH });
    assert.ok(!inside(middle(labels[0].box), ideal.get('sky')), `${width}px: nor on a solid shape round its own`);
  }
});

test('a name on two lines has a number and its unit on one of them', () => {
  for (const [text, whole] of [['A flow of 4.0 µM/s goes in', '4.0 µM/s'], ['Inside: −70 mV or so', '−70 mV']]) {
    const cell = { view: [100, 60], shapes: [{ kind: 'rect', id: 'cell', at: [30, 5], size: [40, 50] }], labels: [{ on: 'cell', text }] };
    const { lines } = fitLabels(cell, { width: 150, height: HIGH }).labels[0];
    assert.ok(lines.length === 2 && lines.some((line) => line.includes(whole)), JSON.stringify(lines));
  }
});

test('four boxes of one size have their names all in them or all outside', () => {
  const names = ['fetch', 'decode', 'execute', 'write back'];
  const row = { view: [160, 40], shapes: names.map((id, i) => ({ id, kind: 'rect', at: [5 + i * 40, 12], size: [28, 16] })), labels: names.map((id) => ({ on: id, text: id })) };
  for (const width of COLUMNS) {
    const sides = assertClear(fitLabels(row, { width, height: CHAT }), `${width}px`).map((l) => l.side === 'in');
    assert.equal(new Set(sides).size, 1, `${width}px: ${sides}`);
  }
});

test('the line of a name ends where only its own shape is', () => {
  // Two circles that share more than half of themselves, and a house drawn round its rooms.
  const circles = { view: [120, 80], shapes: [['a', 53], ['b', 67]].map(([id, x]) => ({ id, kind: 'circle', at: [x, 40], r: 30 })), labels: [{ on: 'a', text: 'Mammals' }, { on: 'b', text: 'Swimmers' }] };
  const house = drawings.find((b) => b.id === 'house');
  const end = (l) => l.leader?.[1] ?? middle(l.box);
  for (const width of COLUMNS) {
    const L = fitLabels(circles, { width, height: HIGH });
    const [a, b] = assertClear(L, `circles at ${width}px`);
    assert.ok(!inside(end(a), L.ideal.get('b')) && !inside(end(b), L.ideal.get('a')), `${width}px: a name points at what both circles share`);
    const rooms = fitLabels(house, { width, height: CHAT });
    const whole = rooms.labels.find((l) => l.text === 'The whole house');
    assert.ok(gap([...end(whole), ...end(whole)], outlines(rooms).get(whole.on)) < 1, `${width}px: the house is named at its edge, not between its rooms`);
  }
});

// A chloroplast is all of it: a line that ends in its middle, between its parts, would name the gap there.
test('the name of a shape that holds others stands outside it, and its line ends on its outline, with no dot', () => {
  const plastid = drawings.find((b) => b.id === 'chloroplast');
  for (const [b, on] of [[plastid, 'chloroplast'], [FUNCTION_CALL, 'body']]) {
    for (const width of [...COLUMNS, 431, 480, 830]) {
      for (const numbered of [[], b.labels.map((l) => l.on).filter((id) => id !== on)]) {
        const where = `${b.id} at ${width}px${numbered.length ? ', the others as numbers' : ''}`;
        const L = fitLabels(b, { width, height: HIGH, numbered });
        assertClear(L, where);
        const name = L.labels.find((l) => l.on === on);
        const end = name.leader[1];
        assert.ok(gap([...end, ...end], outlines(L).get(on)) < 1, `${where}: the line of "${name.text}" ends at ${end}`);
        assert.ok(!inside(middle(name.box), L.ideal.get(on)), `${where}: "${name.text}" stands outside`);
        assert.equal(name.dot, false, where);
        for (const l of L.labels) assert.equal(l.dot, Boolean(l.leader) && gap([...l.leader[1], ...l.leader[1]], outlines(L).get(l.on)) >= 1, `${where}: a dot is in its shape, "${l.text}"`);
      }
    }
  }
});

// Names stand with what they name: an arrow's words at the arrow, and what is in a shape has its name in there too, where
// there is room for it.
test('names of what is in a shape stand in it, an arrow’s words at their arrow', () => {
  const plastid = drawings.find((b) => b.id === 'chloroplast');
  const names = (L, wrong) => L.labels.filter(wrong).map((l) => l.text);
  // On a phone there is no room for all of them between the discs and the cycle.
  for (const [width, most] of [[324, 3], [408, 1], [431, 1], [437, 1], [475, 0], [480, 0], [572, 0], [830, 0]]) {
    for (const height of [CHAT, HIGH]) {
      const where = `${width} by ${height}`;
      const L = fitLabels(plastid, { width, height });
      assertClear(L, where);
      assertOffArrows(plastid, L, where);
      const parts = ['disc1', 'calvin', 'full', 'empty', 'stroma'];
      const out = names(L, (l) => parts.includes(l.on) && !inside(middle(l.box), L.ideal.get('chloroplast')));
      assert.ok(out.length <= most, `${where}: ${out} outside`);
      const away = names(L, (l) => !L.forms.get(l.on).closed && l.leader);
      assert.ok(away.length <= (width === 324 ? 1 : 0), `${where}: ${away} away from their arrow`);
      assert.ok(L.labels.find((l) => l.on === 'full').leader === null, `${where}: "ATP, NADPH" is at its arrow`);
      const lines = L.labels.filter((l) => l.leader).map((l) => l.leader);
      const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      const cross = ([a, b], [c, d]) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
      assert.ok(!lines.some((p, i) => lines.slice(0, i).some((q) => cross(p, q))), `${where}: no two lines cross`);
      // An arrow from one room to the other has its words by it, in either: "much water" is no name of the fuller room.
      const water = fitLabels(drawings.find((b) => b.id === 'osmosis'), { width, height });
      assertClear(water, `osmosis at ${where}`);
      assert.deepEqual(names(water, (l) => !water.forms.get(l.on).closed && l.leader), [], `osmosis at ${where}`);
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
  assert.ok(Math.abs(topOf(L, 'hill') - name.box[3] - 8) < 0.5, 'as near as to any other shape');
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

test('labels asked for the same spot are set apart, and a label boxed in on every side finds a place', () => {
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
  for (const width of [220, 324, 648]) assertClear(fitLabels(twins, { width, height: HIGH }), `twins at ${width}px`);
  const caged = {
    view: [100, 100],
    shapes: [
      { id: 'cage', kind: 'path', closed: true, points: Array.from({ length: 12 }, (_, i) => [10 + (i % 2) * 80, 5 + i * 8]) },
      { id: 'in', kind: 'circle', at: [50, 50], r: 3 },
    ],
    labels: [{ on: 'in', text: 'trapped', side: 'above' }],
  };
  for (const width of COLUMNS) assertClear(fitLabels(caged, { width, height: HIGH }), `caged at ${width}px`);
});

test('in a column a phone wide the short names of small parts are by them, and a narrower one has smaller shapes', async () => {
  const [parts] = await diagrams('balisong-y2k');
  const L = fitLabels(parts, { width: 324, height: HIGH });
  for (const l of L.labels) assert.ok(l.side === 'above' || l.side === 'below', `"${l.on}" is ${l.side}`);
  const off = Object.fromEntries(L.labels.map((l) => [l.on, gap(l.box, outlines(L).get(l.on))]));
  for (const short of ['pivot', 'latch', 'blade']) assert.ok(off[short] <= 15, `"${short}" is by its part: ${JSON.stringify(off)}`);
  // A narrower column makes the shapes smaller, not the words.
  const least = fitLabels(parts, { width: 260, height: HIGH });
  assert.ok(least.S < L.S && least.W <= 260);
  assertClear(least, 'at 260px');
});

test('a label stands on the side its lesson asks for while there is room, unless it fits in its shape', async () => {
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
  assert.deepEqual(wide.labels.map((l) => l.side), ['left', 'in', 'left']);
  assertClear(wide, 'cell at 648px');
  const phone = fitLabels(cell, { width: 324, height: HIGH });
  assertClear(phone, 'cell at 324px');
  assert.ok(phone.S > wide.S * 0.75, 'on a phone its shapes stay big');
  assert.deepEqual(phone.labels[1].lines, ['vacuole', '(stores water)'], 'in even lines');
  // On a phone and wider, two variables and their list are named in their boxes, or right by them.
  const alias = (await diagrams('python-basics')).find((b) => b.id === 'alias');
  for (const width of COLUMNS) {
    const L = fitLabels(alias, { width, height: HIGH });
    for (const l of L.labels) assert.ok(l.side === 'in' || gap(l.box, outlines(L).get(l.on)) < 9, `${width}px: "${l.text}" ${l.side}`);
  }
});

test('a label of the quiz is a number in a disc of its own size, and takes no room for its name', async () => {
  const [parts] = await diagrams('balisong-y2k');
  const on = parts.labels.slice(0, 3).map((l) => l.on);
  const L = fitLabels(parts, { width: 324, height: HIGH, numbered: on });
  assertClear(L, 'numbered');
  const discs = on.map((id) => L.labels.find((l) => l.on === id));
  assert.deepEqual(discs.map(({ lines, box: [x0, y0, x1, y1] }) => [lines, Math.round(x1 - x0), Math.round(y1 - y0)]), ['1', '2', '3'].map((n) => [[n], 24, 24]));
  assert.ok(L.H < fitLabels(parts, { width: 324, height: HIGH }).H, 'less tall than with its names');
});

// How long a drawing keeps the page from answering is how much its labels are held against each other and the shapes.
// It is counted here, as a clock would tell more of the machine.
test('the biggest drawing a lesson may hold is laid out in so many comparisons, and those of real lessons in far fewer', async () => {
  const { lesson } = await read('../docs/examples/balisong-y2k.json');
  const all = Array.from({ length: LIMITS.shapes }, (_, i) => i);
  // Parts in rows, with short names; and curves of as many points as they may have, all across each other, each with a
  // label as long as it may be.
  const parts = {
    view: [160, 110],
    shapes: all.map((i) => ({ id: `s${i}`, kind: 'circle', at: [10 + (i % 8) * 20, 11 + Math.floor(i / 8) * 22], r: 3 })),
    labels: all.map((i) => ({ on: `s${i}`, text: `part ${i}` })),
  };
  const star = (cx, cy, turn) => Array.from({ length: LIMITS.points }, (_, k) => [cx + (k % 2 ? 55 : 18) * Math.cos(turn + (k * Math.PI) / 20), cy + (k % 2 ? 55 : 18) * Math.sin(turn + (k * Math.PI) / 20)]);
  const stars = {
    view: [200, 200],
    shapes: all.map((i) => ({ id: `s${i}`, kind: 'path', closed: true, curve: true, points: star(60 + (i % 8) * 11, 60 + Math.floor(i / 8) * 16, i / 7) })),
    labels: all.map((i) => ({ on: `s${i}`, text: `${i} is a part with a long name in a drawing that has as many as there may be`.padEnd(LIMITS.short, '.') })),
  };
  for (const [name, b] of Object.entries({ parts, stars })) {
    assert.deepEqual(checkLesson({ ...lesson, blocks: [{ type: 'diagram', id: name, title: name, ...b }] }), [], `a lesson may hold the ${name}`);
    for (const width of COLUMNS) {
      for (const height of [CHAT, HIGH]) {
        const L = fitLabels(b, { width, height });
        assert.equal(L.labels.length, LIMITS.shapes);
        assert.ok(L.compared <= 2000000, `${name} at ${width} by ${height}: ${L.compared} comparisons`);
      }
    }
  }
  for (const b of drawings) {
    for (const width of COLUMNS) {
      const { compared } = fitLabels(b, { width, height: CHAT });
      assert.ok(compared < (b.id === 'chloroplast' ? 130000 : 100000), `${b.id} at ${width}px: ${compared} comparisons`); // eleven names, for the most part in one shape
    }
  }
});

test('the numbers under the bars of a chart are a row, also those that would fit in their bars', () => {
  const heights = [2, 6, 18, 40, 52, 40, 18, 6, 2];
  const chart = {
    id: 'heads', view: [120, 70],
    shapes: heights.map((h, i) => ({ id: `b${i}`, kind: 'rect', at: [6 + i * 12, 60 - h], size: [10, h], style: 'shaded' })),
    labels: heights.map((h, i) => ({ on: `b${i}`, text: String(i), side: 'below' })),
  };
  for (const width of COLUMNS) {
    const L = fitLabels(chart, { width, height: HIGH });
    assert.deepEqual([...new Set(L.labels.map((l) => l.side))], ['below'], `${width}px`);
    assert.equal(new Set(L.labels.map((l) => Math.round(l.box[1]))).size, 1, `${width}px: all level`);
  }
  // Bars tall enough for every number: still under them, for in a bar it would read as its value.
  const tall = { ...chart, shapes: chart.shapes.map((s, i) => ({ ...s, at: [s.at[0], 40 - i * 3], size: [10, 20 + i * 3] })) };
  assert.ok(fitLabels(tall, { width: 475, height: HIGH }).labels.every((l) => l.side === 'below'));
});
