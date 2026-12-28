// The pictures in 3D (src/scene/): the first six in src/pictures are laid out and drawn as a lesson does it, without a
// page, and what a student would see is read from the dots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { checkLesson, readLesson } from '../src/lesson/check.js';
import { LIMITS, checkScene } from '../src/scene/check.js';
import { draw, drawing, growing, print, printing, rgb, stepTime } from '../src/scene/draw.js';
import { INK, LOOKS, NOW, TONES } from '../src/scene/look.js';
import { inked, model, modelling, present, whole } from '../src/scene/model.js';
import { CELL, frame, layout, lead, placing, prints } from '../src/scene/names.js';
import { nearby, stand, survey } from '../src/scene/near.js';
import { inside, mix } from '../src/scene/shape.js';
import { solids } from '../src/scene/solid.js';
import { close, measured, scaled } from '../src/scene/view.js';
import { STOCK } from '../src/scene/words.js';

const SIX = ['cone', 'geyser', 'lock', 'plant-cell', 'roman-bath', 'speaker'];
const PICTURES = await Promise.all(SIX.map(async (name) => [name, JSON.parse(await readFile(new URL(`../src/pictures/${name}.json`, import.meta.url), 'utf8'))]));
const WIDTHS = [230, 345, 620];
const measure = (name) => ({ wide: name.length * 7.6 + 8, lines: 1 }); // about as wide as the page's font sets it

const box = (id, at, size, more = {}) => ({ id, shape: 'box', at, size, ...more });
const oval = (id, at, size, more = {}) => ({ id, shape: 'oval', at, size, ...more });
const path = (id, points, more = {}) => ({ id, shape: 'path', points, ...more });
const pipe = (id, points, wide, more = {}) => ({ id, shape: 'pipe', points, wide, ...more });
const hole = (id, at, size, more = {}) => box(id, at, size, { empty: true, ...more });
const water = (id, room, level, more = {}) => ({ id, shape: 'fill', in: room, level, tone: 'blue', ...more });

/** What the ready-made pictures need and none of the six has, as small as it goes: a bag with rooms; flat sides; circles; what stands behind the cut; what goes along a line. */
const BAG = [
  path('heart', [[0, -6], [4, -3], [6, 1], [5, 4], [2, 5], [0, 4], [-3, 5], [-6, 3], [-5, -2], [-2, -5]], { name: 'Heart', smooth: true, round: 'all', deep: 4, tone: 'rose' }),
  path('left', [[1, -4], [3, -2], [4, 1], [3, 3], [1, 1]], { name: 'Left room', in: 'heart', empty: true, smooth: true }),
  path('right', [[-1, -3], [0, 0], [-1, 3], [-3, 3.4], [-4.6, 2], [-3, 0]], { name: 'Right room', in: 'heart', empty: true, smooth: true }),
  water('blood', 'right', 0.5, { tone: 'red' }),
];
const PYRAMID = [
  box('sand', [0, -1], [14, 2], { deep: 14, tone: 'cream' }),
  path('pyramid', [[-5, 0], [5, 0], [0, 7]], { name: 'Pyramid', round: 'standing', sides: 4, tone: 'straw' }),
  hole('chamber', [0, 2], [1.6, 1], { name: 'Chamber', in: 'pyramid' }),
];
const EYE = [
  oval('eye', [0, 0], [10, 10], { name: 'Eye', tone: 'white' }),
  { id: 'jelly', shape: 'oval', at: [0, 0], size: [9, 9], in: 'eye', empty: true },
  oval('lens', [-3, 0], [1.2, 3], { name: 'Lens', in: 'jelly', round: 'lying', tone: 'violet' }),
  pipe('thread', [[-3, 1.5], [-3, 3.2]], 0.12, { name: 'Threads', in: 'jelly', tone: 'straw', row: { n: 16, round: 'lens' } }),
];
const BEHIND = [
  pipe('aorta', [[-1, 0], [-1.6, 3], [0, 5], [2.5, 4], [3, 0], [3, -4]], 1.2, { name: 'Aorta', smooth: true, back: [0, 1, 2, 2.4, 2.6, 2.6], tone: 'red' }),
  pipe('lung', [[-3, -1], [-1.4, 2], [1, 3], [4, 3]], 1.2, { name: 'Lung artery', smooth: true, tone: 'blue' }),
  oval('ball', [7, 0], [3, 3], { name: 'Ball', back: 3, tone: 'green' }),
  box('post', [7, -1], [1, 4], { deep: 1, tone: 'cream' }),
];
const WIRE = [
  pipe('wire', [[-6, 0], [-4, 3], [0, 4], [4, 3], [6, 0]], 0.3, { name: 'Wire', smooth: true, tone: 'grey' }),
  oval('electron', undefined, [0.8, 0.8], { name: 'Electron', along: 'wire', row: { n: 4 }, tone: 'blue' }),
];
const ROUND = { round: 'standing', tone: 'straw' };
const TABLE = [
  box('floor', [0, -3.8], [13, 0.8], { name: 'Floor', ...ROUND, tone: 'grey' }),
  box('leg', [0, -1.9], [1, 3], ROUND),
  box('table', [0, 0], [6, 0.8], { name: 'Table', ...ROUND }),
  box('chair', [5, -2], [1.4, 2.8], { name: 'Chair', tone: 'red', row: { n: 8, round: 'table' } }),
];
const drawnFrom = (parts, stages) => ({ v: 1, id: 'x', caption: 'A picture for a test.', guess: { q: 'What is it?', options: ['This', 'That'], answer: 0, because: 'It is this.', ...(stages && { after: 1 }) }, parts, ...(stages && { stages }) });
const press = { do: 'Press', then: 'It gets smaller' };
const NEW = [
  ['a bag', drawnFrom(BAG, [{ ...press, change: { left: { points: [[1, -4], [2, -2], [2.4, 1], [2, 2], [1, 1]] }, blood: { level: 0.9 } }, first: ['blood'] }])],
  ['a pyramid', drawnFrom(PYRAMID)],
  ['circles', drawnFrom(EYE, [{ ...press, change: { thread: { points: [[-3, 1.6], [-3, 2.6]] } } }])],
  ['behind the cut', drawnFrom(BEHIND)],
  ['along a line', drawnFrom(WIRE, [{ ...press, change: { electron: { go: 0.35 } } }])],
  ['chairs round a table', drawnFrom(TABLE)],
];

/** Every moment of a picture: its start, and each stage with the way to it half gone. */
const moments = (m) => Array.from({ length: m.count + 1 }, (_, stage) => (stage ? [0.5, 1] : [1]).map((t) => ({ stage, t, pieces: m.at(stage, t) }))).flat();

test('the six pictures are drawn at every width and moment: each name points at its own part, on the page and in 3D, and no wall has a hole', () => {
  assert.equal(PICTURES.length, 6);
  for (const [name, picture] of [...PICTURES, ...NEW]) {
    const m = model(picture);
    for (const W of WIDTHS) {
      const { v, H, names, faults } = layout(m, W, measure);
      assert.equal(faults, 0, `${name}, ${W}px: no name’s line crosses another`);
      for (const { stage, t, pieces } of moments(m)) {
        const how = { lit: stage > 0, quick: t < 1 };
        const drawn = { page: print(pieces, v, how), solid: draw(pieces, v, how) };
        for (const [side, { who, rgba }] of Object.entries(drawn)) {
          const what = `${name}, ${W}px, stage ${stage}, ${t}, ${side}`;
          assert.equal(rgba.length, W * H * 4, what);
          assert.ok(who.some(Boolean), `${what}: something is there`);
          if (t < 1) continue;
          const dots = names.flatMap(({ tips }) => (tips[stage]?.[side] ? [tips[stage][side]] : []));
          dots.forEach(([x, y], i) => assert.ok(dots.slice(0, i).every(([a, b]) => Math.hypot(a - x, b - y) >= 6), `${what}: two dots touch`));
          for (const { id, tips } of names) {
            const tip = tips[stage]?.[side];
            const part = pieces.find((piece) => piece.id === id && present(piece));
            assert.equal(Boolean(tip), Boolean(part), `${what}: ${id} has a name while it is there`);
            if (!tip || inked(part)) continue;
            // Under the dot at the end of its line, 5 pixels wide, is the part, or what fills it. (Between the windings of a
            // spring there is what is behind it.)
            const under = [-2, -1, 0, 1, 2].flatMap((b) => [-2, -1, 0, 1, 2].map((a) => pieces[who[Math.floor(tip[1] + b) * W + Math.floor(tip[0] + a)] - 1]));
            assert.ok(under.some((piece) => piece?.id === id || piece?.home?.id === id), `${what}: the name of ${id} points at ${under[12]?.id}`);
          }
        }
        // Where the page shows a thing, there is something in 3D too. None of them is open at the back, so nobody looks
        // through a space in it at the desk behind either. (What stands behind the cut is a little elsewhere in 3D.)
        const gone = new Map();
        drawn.page.who.forEach((k, o) => k && !drawn.solid.who[o] && gone.set(k, (gone.get(k) ?? 0) + 1));
        for (const [k, dots] of gone) assert.ok(inked(pieces[k - 1]) || pieces[k - 1].rear || dots < 2, `${name}, ${W}px, stage ${stage}, ${t}: the desk shows through ${pieces[k - 1].id} at ${dots} dots`);
      }
    }
  }
});

test('in a low window a picture is no higher than it may be, and all its names have a place in it', () => {
  for (const [name, picture] of PICTURES) {
    const m = model(picture);
    for (const W of [345, 460, 620, 646]) {
      const free = layout(m, W, measure);
      for (const high of [190, 204, 260]) {
        const l = whole(placing(m, frame(m, W, measure, 1, high)));
        assert.equal(l.H, Math.min(free.H, high), `${name}, ${W}px`);
        assert.equal(l.faults, 0, `${name}, ${W} by ${high}: no name’s line crosses another`);
        assert.equal(l.names.length, free.names.length, `${name}, ${W} by ${high}: a name for each part`);
        const at = l.names.map(({ side, end: [, b] }) => [side, b]);
        for (const [side, b] of at) {
          assert.ok(b >= 8 && b <= l.H - 8, `${name}, ${W} by ${high}: a name at ${b}`);
          assert.equal(at.filter(([s, c]) => s === side && Math.abs(c - b) < 16).length, 1, `${name}, ${W} by ${high}: two names touch`);
        }
      }
    }
  }
});

test('the flat page is the cut: the points of a cut face, and the front edges of the walls behind it, lie on the same dot on the page and in 3D', () => {
  const near = ([a, b], [c, d]) => Math.hypot(a - c, b - d) < 0.01;
  /** How far a point is from an outline. */
  const from = ([x, y], loops) =>
    Math.min(
      ...loops.map((loop) =>
        loop.reduce((least, [ax, ay], i) => {
          const [bx, by] = loop[(i + 1) % loop.length];
          const [dx, dy] = [bx - ax, by - ay];
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          return Math.min(least, Math.hypot(ax + dx * t - x, ay + dy * t - y));
        }, Infinity),
      ),
    );
  let [points, edges] = [0, 0];
  for (const [name, picture] of PICTURES) {
    const m = model(picture);
    const { v } = frame(m, Math.max(...WIDTHS), measure);
    const [ex, ey, D] = v.eye;
    // Where the eye sees a place in space, in pixels: how the drawing in 3D puts it.
    const seen = (x, y, z) => [(ex + ((x - ex) * D) / (D - z) - v.x0) * v.s, (v.y1 - ey - ((y - ey) * D) / (D - z)) * v.s];
    for (const { pieces } of moments(m)) {
      const { faces, pos, who, count } = whole(solids(pieces, () => 12));
      for (const { g, z } of faces.filter((face) => face.page))
        for (const [x, y] of g.loops.flat()) {
          points += 1;
          assert.ok(near(seen(x, y, z), v.px(x, y)), `${name}: a point of ${g.id}`);
        }
      for (let i = 0; i < count * 4; i++) {
        const [x, y, z] = pos.subarray(i * 3, i * 3 + 3);
        const piece = pieces[who[Math.floor(i / 4)] - 1];
        if (Math.abs(z) > 1e-6 || !['back', 'stand', 'lie'].includes(piece.way)) continue;
        edges += 1;
        assert.ok(from([x, y], piece.loops) * v.s < 0.01, `${name}: a wall of ${piece.id} starts ${from([x, y], piece.loops) * v.s} pixels off its outline`);
      }
    }
  }
  assert.ok(points > 1000 && edges > 1000, `${points} points and ${edges} edges were looked at`);
});

// ---- From the page to 3D ---------------------------------------------------------------------------------------------------
test('a thing grows out of its page: the change is the page itself at its start and the 3D picture itself at its end, dot for dot, and jumps nowhere', () => {
  /** What one sees of a drawing on its paper: three numbers for each dot. */
  const laid = ({ rgba }, paper) => {
    const seen = new Float32Array((rgba.length / 4) * 3);
    for (let p = 0, q = 0; p < rgba.length; p += 4) for (let c = 0; c < 3; c++) seen[q++] = mix(paper[c], rgba[p + c], rgba[p + 3] / 255);
    return seen;
  };
  /** What share of the dots differs by more than that, of 255. */
  const share = (a, b, more) => {
    let dots = 0;
    for (let i = 0; i < a.length; i += 3) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > more) dots += 1;
    return dots / (a.length / 3);
  };
  const same = (a, b) => a.rgba.length === b.rgba.length && a.rgba.every((value, i) => value === b.rgba[i]);
  for (const [name, picture] of [...PICTURES, ...NEW]) {
    const m = model(picture);
    for (const [W, look, stages] of [[345, LOOKS.light, [...Array(m.count + 1).keys()]], [620, LOOKS.dark, [m.count]]]) {
      const { v } = layout(m, W, measure);
      for (const stage of stages) {
        const what = `${name}, ${W}px, stage ${stage}`;
        const pieces = m.at(stage);
        const how = { look, lit: stage > 0 };
        const at = whole(growing(pieces, v, how));
        assert.ok(same(at(0), print(pieces, v, how)), `${what}: it begins at the page`);
        assert.ok(same(at(1), draw(pieces, v, { ...how, quick: true })), `${what}: it ends in 3D`);
        // Once it moves, the first and the last frame are still those two: at the page nothing but its first trace of colour.
        const seen = (grown) => laid(at(grown), rgb(look.paper));
        assert.equal(share(seen(0), seen(0.0005), 3), 0, `${what}: its first frame is the page`);
        const last = share(seen(0.9999), seen(1), 40);
        assert.ok(last < 0.0005, `${what}: its last frame is the 3D picture, but for ${last} of the dots`);
        if (stage) continue;
        // On the way each frame is close to the one before, and the frame at a share is the same however one came to it.
        const way = Array.from({ length: 41 }, (_, i) => seen(i / 40));
        const most = Math.max(...way.slice(1).map((frame, i) => share(way[i], frame, 40)));
        assert.ok(most < 0.04, `${what}: between two frames ${most} of the dots change at a stroke`);
        assert.equal(share(way[13], seen(13 / 40), 0), 0, `${what}: the way back is the same`);
      }
    }
  }
});

// ---- What an author can count on ------------------------------------------------------------------------------------------

test('things go where a stage puts them, take along what belongs to them, are as deep as they should be, and are cut open where the inside counts', () => {
  /** The picture after all its stages, in the author's own numbers: id -> its middle, its edges, how far back it begins and how far it goes, and how. */
  const seen = (parts, ...changes) => {
    const m = model({ id: 'x', caption: '', guess: {}, parts, stages: changes.map((change) => (change.change || change.hide ? change : { change })) });
    const own = (value) => value && value / m.scene.unit;
    return Object.fromEntries(m.at(m.count).map((g) => [g.key, { x: own(g.cx), y: own(g.cy), left: own(g.b[0]), foot: own(g.b[1]), right: own(g.b[2]), top: own(g.b[3]), far: own(g.far), back: g.back && own(g.back), cut: Boolean(g.cut), way: g.way, axis: own(g.axis), hidden: g.hidden }]));
  };
  const tank = [box('tank', [0, 5], [12, 10]), hole('room', [0, 5.5], [10, 9], { in: 'tank' }), water('sea', 'room', 0.5)]; // the water stands from 1 to 5.5
  const ship = path('ship', [[-2, 5], [2, 5], [2.5, 7], [-2.5, 7]], { in: 'sea' });
  const house = [box('house', [0, 5], [12, 10]), hole('hall', [0, 5], [10, 8], { in: 'house' })];
  const hill = box('hill', [0, 0], [20, 8], { deep: 9 });
  const ground = box('ground', [0, 0], [20, 10]);
  const cave = hole('cave', [0, 0], [12, 9], { in: 'ground' });
  const lift = [box('lift', [0, 0], [4, 1]), box('crate', undefined, [1, 1], { on: 'lift', x: 1 })];
  const wax = box('wax', [0, 5], [4, 10], { round: 'standing' });
  const standing = { round: 'standing' };
  const lawn = box('lawn', [0, 0], [30, 4], { deep: 10 });
  const rock = box('rock', [0, 5], [12, 10], { deep: 10 });
  const doll = [box('large', [0, 5], [6, 10], standing), hole('inside', [0, 5], [5, 9], { in: 'large' }), box('small', [0, 4], [4, 7], { in: 'inside' })];
  const cup = [hole('hollow', [0, 4.5], [3, 6], { in: 'small' }), water('tea', 'hollow', 0.5)];
  const mountain = path('mountain', [[-6, 4], [0, 12], [6, 4]], standing);
  const tray = box('tray', [0, 2], [16, 4]);
  const cells = hole('cell', [-5, 2.5], [3.8, 3], { in: 'tray', row: { n: 3, step: 5, rows: 3 } });
  const egg = oval('egg', undefined, [2, 2], { in: 'cell.4' });
  const twice = { row: { n: 3, step: 4, rows: 2 } };
  const pots = (more) => [box('pot', [-4, 3], [3, 4], { ...standing, ...twice, ...more }), hole('soup', [-4, 3.3], [2.4, 3.4], { in: 'pot', ...twice })];
  const rules = {
    // What goes with what.
    'a part drawn with points goes where a stage puts its middle': [seen([...tank, ship], { ship: { at: [1, 6] } }).ship, { x: 1, y: 6 }],
    'and sideways with x alone': [seen([...tank, ship], { ship: { x: 2 } }).ship, { x: 2, y: 6 }],
    'x after at leaves the height as it was': [seen([ground, box('b', [0, 9], [1, 1])], { b: { at: [0, 7] } }, { b: { x: 3 } }).b, { x: 3, y: 7 }],
    'what sticks out of the water rises with it': [seen([...tank, ship], { sea: { level: 0.7 } }).ship, { foot: 6.8 }],
    'a stone on the ground does not': [seen([...tank, box('stone', [3, 4], [1, 6], { in: 'sea' })], { sea: { level: 0.7 } }).stone, { foot: 1 }],
    'nor a pipe': [seen([...tank, { id: 'straw', shape: 'pipe', points: [[0, 3], [0, 12]], wide: 0.5, in: 'sea' }], { sea: { level: 0.2 } }).straw, { foot: 3 }],
    'nor what is under water': [seen([...tank, box('fish', [0, 3], [2, 1], { in: 'sea' })], { sea: { level: 0.9 } }).fish, { y: 3 }],
    'what is in a thing goes along with it': [seen([box('car', [0, 0], [6, 3]), hole('seat', [1, 0], [2, 2], { in: 'car' }), box('man', [1, 0], [1, 1], { in: 'seat' })], { car: { at: [5, 1] } }).man, { x: 6, y: 1 }],
    'not when that only grows or shrinks at one end': [seen([box('wax', [0, 5], [4, 10]), box('wick', [0, 4], [0.4, 6], { in: 'wax' })], { wax: { at: [0, 4], size: [4, 8] } }).wick, { y: 4 }],
    'unless it would be left in the air': [seen([wax, hole('pool', [0, 9.5], [3, 1], { in: 'wax' }), water('melt', 'pool', 1)], { wax: { at: [0, 3], size: [4, 6] } }).melt, { foot: 5, top: 6 }],
    'what stands on a thing goes up with it': [seen(lift, { lift: { at: [0, 5] } }).crate, { x: 1, foot: 5.5 }],
    'a place of its own lets go of that': [seen(lift, { crate: { at: [9, 9] } }).crate, { x: 9, y: 9 }],
    'with: goes along, wherever it is': [seen([box('rod', [0, 0], [1, 6]), box('head', [8, 8], [1, 1], { with: 'rod' })], { rod: { at: [2, -1] } }).head, { x: 10, y: 7 }],
    'on a room is on its floor': [seen([...house, box('table', undefined, [3, 2], { on: 'hall' })]).table, { foot: 1 }],
    'under a room is from its ceiling': [seen([...house, box('lamp', undefined, [1, 2], { under: 'hall' })]).lamp, { top: 9 }],
    'a table stands on the floor of its room': [seen([...house, box('table', undefined, [3, 2], { in: 'hall', on: 'house' })]).table, { foot: 1 }],
    'a lamp hangs from the ceiling of its room': [seen([...house, box('lamp', undefined, [1, 2], { in: 'hall', under: 'house' })]).lamp, { top: 9 }],
    'and below the house if nothing is said of the room': [seen([...house, box('lamp', undefined, [1, 2], { under: 'house' })]).lamp, { top: 0 }],
    'what is in something hidden is hidden': [seen([box('car', [0, 0], [6, 3]), box('man', [1, 0], [1, 1], { in: 'car' })], { hide: 'car' }).man, { hidden: true }],
    // Liquids.
    'a liquid stands up to its share of the height': [seen(tank).sea, { foot: 1, top: 5.5 }],
    'never higher than the walls': [seen([box('cup', [0, 5], [6, 10]), hole('room', [0, 7], [4, 12], { in: 'cup' }), water('sea', 'room', 1)]).sea, { foot: 1, top: 10 }],
    'and never out of the side': [seen([box('rock', [5, 5], [10, 10]), hole('way', [2, 5], [6, 2], { in: 'rock' }), water('sea', 'way', 1)]).sea, { left: 0, right: 5 }],
    // How far back.
    'the sea is as deep as the land beside it': [seen([box('land', [-5, 0], [10, 6], { deep: 7 }), box('sea', [3, 0], [6, 5])]).sea, { far: 7 }],
    'a house that stands alone is no long hall': [seen([hill, box('hut', [15, 0], [3, 3])]).hut, { far: 3 }],
    'what is held is as deep as what holds it': [seen([hill, box('coal', [2, 0], [6, 1], { in: 'hill' })]).coal, { far: 9 }],
    'what is in the middle of a round thing is round with it': [seen([box('can', [0, 0], [8, 9], standing), hole('room', [0, 0], [6, 7], { in: 'can' })]).room, { way: 'stand' }],
    'a small thing on it is as deep as it is wide': [seen([lawn, box('child', undefined, [1.6, 5], { on: 'lawn', x: 3 })]).child, { far: 1.6 }],
    'with all that lies beside it': [seen([lawn, box('left', undefined, [0.4, 3], { on: 'lawn', x: -2 }), box('right', undefined, [0.4, 3], { on: 'lawn', x: 2 }), path('roof', [[-2.4, 5], [0, 6], [2.4, 5]], { on: ['left', 'right'] })]).left, { far: 4.8 }],
    'a wide one goes as far back as its ground': [seen([lawn, path('dyke', [[-6, 2], [0, 7], [6, 2]], { on: 'lawn' })]).dyke, { far: 10 }],
    'so does what lies all in the ground': [seen([lawn, box('sewer', [0, 0], [2, 2], { in: 'lawn' })]).sewer, { far: 10 }],
    'and a door, which shuts its passage': [seen([rock, hole('way', [0, 5], [10, 3], { in: 'rock' }), box('door', [0, 5], [0.5, 3], { in: 'way' })]).door, { far: 9 }],
    // The line that a round thing is round about.
    'what lies in the middle of a round thing shares its line': [seen(doll).small, { way: 'stand', axis: 0 }],
    'taken out and set down beside it, it has its own': [seen(doll, { small: { at: [9, 4] } }).small, { way: 'stand', axis: 9 }],
    'and so has what is in it': [seen([...doll, ...cup], { small: { at: [9, 4] } }).tea, { x: 9, axis: 9 }],
    'a hole through flat ground and the round mountain on it is round all the way down': [seen([hill, mountain, hole('vent', [0, 5], [1, 14], { in: ['hill', 'mountain'] })]).vent, { way: 'stand', axis: 0 }],
    'beside the middle of the mountain it is not': [seen([hill, mountain, hole('vent', [2, 3], [1, 10], { in: ['hill', 'mountain'] })]).vent, { way: 'back' }],
    // Rows.
    'a row can have a list of widths and a list of heights': [seen([lawn, box('post', undefined, [[1, 1, 2], [1, 2, 3]], { on: 'lawn', row: { n: 3, step: 4 } })])['post.3'], { left: 3, right: 5, top: 5 }],
    'a row that stands on a row is one on each': [seen([lawn, box('low', undefined, [1, 2], { on: 'lawn', row: { n: 3, step: 4 } }), box('high', undefined, [1, 1], { on: 'low', row: { n: 3, step: 4 } })])['high.3'], { x: 4, foot: 4 }],
    'one beam on a row of posts stays one': [seen([lawn, box('post', undefined, [1, 2], { on: 'lawn', row: { n: 3, step: 4 } }), box('beam', [0, 4.5], [10, 1], { on: 'post' })]).beam, { x: 0, foot: 4 }],
    'what sticks out of its side is as deep as it is thick': [seen([box('trunk', [0, 0], [8, 9], standing), box('nail', [4, 0], [4, 0.5], { in: 'trunk' })]).nail, { far: 0.5 }],
    'a block is as deep as the rows of holes in it need': [seen([tray, cells]).tray, { far: 15 }],
    'even where the author says less': [seen([{ ...tray, deep: 3 }, cells]).tray, { far: 15 }],
    'and as deep as he says where they have room': [seen([{ ...tray, deep: 14 }, cells]).tray, { far: 14 }],
    'so is the floor that they stand on': [seen([box('floor', [0, 0], [30, 1]), box('post', undefined, [1, 4], { on: 'floor', x: -4, row: { n: 3, step: 8, rows: 3 } })]).floor, { far: 24 }],
    'and a house with rows in its hall': [seen([...house, box('post', [-3, 5], [1, 8], { in: 'hall', ...standing, row: { n: 3, step: 3, rows: 6 } })]).hall, { far: 18 }],
    'what is in a hole of the second row is in the middle of that hole': [seen([tray, cells, egg]).egg, { x: -5, back: 6.9 }],
    'a round hole has its middle in its row': [seen([tray, { ...cells, ...standing }, egg]).egg, { x: -5, back: 5 }],
    'what lies all behind the cut is whole': [seen([tray, { ...cells, ...standing }, water('ink', 'cell', 0.5)])['ink.4'], { cut: false, back: 5 }],
    'so is a pot in a hall behind the first row': [seen([...house, ...pots({ in: 'hall' })])['pot.4'], { cut: false }],
    'of pots that stand free the second row is cut like the first': [seen(pots())['pot.4'], { cut: true }],
    // Cut open or whole.
    'what has something in it is cut open': [seen([oval('egg', [0, 0], [6, 8]), oval('yolk', [0, 0], [3, 3], { in: 'egg' })]).egg, { cut: true }],
    'what has nothing in it stays whole': [seen([oval('egg', [0, 0], [6, 8]), oval('yolk', [0, 0], [1.6, 1.6], { in: 'egg' })]).yolk, { cut: false }],
    'cut: true cuts it': [seen([oval('ball', [0, 0], [6, 6], { cut: true })]).ball, { cut: true }],
    'something large in the ground is cut with it': [seen([ground, oval('core', [0, 0], [8, 8], { in: 'ground' })]).core, { cut: true }],
    'something small is not': [seen([ground, oval('seed', [0, 0], [2, 2], { in: 'ground' })]).seed, { cut: false }],
    'nor what lies in a room': [seen([ground, cave, oval('ball', [0, 0], [8, 8], { in: 'cave' })]).ball, { cut: false }],
    'also when it is given in what holds the room': [seen([ground, cave, oval('ball', [0, 0], [8, 8], { in: 'ground' })]).ball, { cut: false }],
    'nor a rod that sticks out': [seen([box('wax', [0, 0], [6, 8], standing), box('wick', [0, 1], [0.6, 8], { in: 'wax' })]).wick, { cut: false }],
    'a layer is cut with what it is in': [seen([box('trunk', [0, 0], [6, 8], standing), box('core', [0, 0], [2, 8], { in: 'trunk' })]).core, { cut: true }],
    'a lid is cut with its pot': [seen([box('pot', [0, 0], [10, 8], standing), hole('room', [0, 0.5], [8, 7], { in: 'pot' }), box('lid', [0, 4.5], [10, 1], standing)]).lid, { cut: true }],
    'a ring stays whole': [seen([box('ring', [0, 0], [8, 1], standing), hole('eye', [0, 0], [4, 1], { in: 'ring' })]).ring, { cut: false }],
    'but not when its hole has a name': [seen([box('ring', [0, 0], [8, 1], standing), hole('eye', [0, 0], [4, 1], { in: 'ring', name: 'Eye' })]).ring, { cut: true }],
    // Drawn by hand.
    'a round outline a little uneven is made even': [seen([path('vase', [[-3, 0], [3.1, 0], [4, 8], [-4.1, 8]], standing)]).vase, { left: -4.05, right: 4.05 }],
  };
  for (const [rule, [is, want]] of Object.entries(rules))
    for (const [what, value] of Object.entries(want)) assert.ok(typeof value === 'number' ? Math.abs(is[what] - value) < 0.06 : is[what] === value, `${rule}: ${what} is ${is[what]}, not ${value}`);
});

test('an outline becomes another with more corners or fewer, a slanting hole is open where it comes out, and where two holes cross nothing is torn', () => {
  const scene = (parts, ...changes) => model({ id: 'x', caption: '', guess: {}, parts, stages: changes.map((change) => ({ change })) });
  // Half-way from four corners to six: the four that both have stay, and what is new is half there.
  const grown = scene([path('leaf', [[0, 0], [10, 0], [10, 6], [0, 6]])], { leaf: { points: [[0, 0], [10, 0], [14, 3], [10, 6], [5, 10], [0, 6]] } });
  const [leaf] = grown.at(1, 0.5);
  const own = (value) => value / grown.scene.unit;
  const has = (x, y) => leaf.loops[0].some(([a, b]) => Math.hypot(own(a) - x, own(b) - y) < 0.1);
  for (const [x, y] of [[0, 0], [10, 0], [10, 6], [0, 6]]) assert.ok(has(x, y), `the corner at ${x}, ${y} stays`);
  assert.ok(Math.abs(own(leaf.b[2]) - 12) < 0.1 && Math.abs(own(leaf.b[3]) - 8) < 0.1, `half-way it goes to ${own(leaf.b[2])} and up to ${own(leaf.b[3])}`);

  const ground = box('ground', [0, 0], [20, 10], { deep: 8 });
  const mouth = scene([ground, { id: 'burrow', shape: 'pipe', points: [[-4, -2], [3, 5]], wide: 2, empty: true, in: 'ground' }]);
  const end = mouth.at(0).find((piece) => piece.id === 'burrow').run[1][1] / mouth.scene.unit;
  assert.ok(end > 5.6, `the hole ends at ${end}, and one side of it is still in the ground, which goes up to 5`);

  // A shaft and a passage, as wide as each other, also through a seam: nobody sees the desk where they meet.
  const mine = scene([box('rock', [0, 0], [36, 20], { deep: 8 }), box('seam', [0, -6], [36, 1.6], { in: 'rock' }), hole('shaft', [-6, 1.4], [2, 17.2], { in: ['rock', 'seam'], round: 'standing' }), hole('passage', [0, -6], [26, 2], { in: ['rock', 'seam'], round: 'lying' })]);
  const { v } = frame(mine, 620, measure);
  const pieces = mine.at(0);
  const [flat, deep] = [print(pieces, v, {}), draw(pieces, v, {})].map(({ who }) => who);
  const torn = [...flat].filter((k, o) => k && pieces[k - 1].id === 'passage' && !deep[o]).length;
  assert.equal(torn, 0, 'dots of the desk seen through the passage');

  // A hole only takes away. In something round nothing of its walls stands out, though the round is lower behind the page.
  const shafts = { shape: 'pipe', points: [[-4, 5], [-4, 12]], wide: 1.6, row: { n: 3, step: [4, 2], rows: 2 } };
  const slots = { shape: 'box', at: [-4, 9], size: [2, 7], row: { n: 3, step: [4, 2.4], rows: 2 } };
  const window = { shape: 'box', at: [7, 5], size: [8, 3] };
  for (const round of ['lying', 'standing'])
    for (const [name, space] of Object.entries({ shafts, slots, window })) {
      const log = scene([box('log', [0, 5], [16, 10], { round }), { id: 'hole', empty: true, in: 'log', ...space }]);
      const all = log.at(0);
      const view = frame(log, 620, measure).v;
      const [holed, solid] = [all, all.slice(0, 1)].map((some) => draw(some, view, {}).who);
      const out = holed.filter((k, o) => k && !solid[o]).length;
      assert.ok(out < 5, `${name} in a ${round} log: ${out} dots of their walls stand out of it`);
    }
});

test('rows of holes that go back: seen from above there is a hole where one is, with what is in it, and the block where none is', () => {
  const standing = { round: 'standing' };
  const top = { at: [0, 2], size: [16, 4] };
  const blocks = { straight: top, 'said to be too thin': { ...top, deep: 2 }, 'round and cut': { ...top, ...standing }, 'round and whole': { ...top, ...standing, cut: false } };
  const holes = {
    round: hole('hole', [-4, 2.5], [2.4, 3], { ...standing, row: { n: 3, step: [4, 3], rows: 2 } }),
    straight: hole('hole', [-3, 2.5], [2, 3], { row: { n: 3, step: 3, rows: 2 } }),
    'a shaft': { id: 'hole', shape: 'pipe', points: [[-4, 1], [-4, 4.5]], wide: 1.6, empty: true, row: { n: 5, step: [2, 2], rows: 3 } },
  };
  for (const [kind, block] of Object.entries(blocks))
    for (const [form, space] of Object.entries(holes)) {
      const m = model({ id: 'x', caption: '', guess: {}, parts: [{ id: 'block', name: 'Block', shape: 'box', ...block }, { ...space, in: 'block' }, water('water', 'hole', 0.6)] });
      const pieces = m.at(0);
      const [solid, ...rest] = pieces;
      const view = scaled(frame(m, 500, measure).v, 1);
      const { who } = draw(pieces, view, {});
      const far = solid.way === 'back' ? solid.far : solid.w / 2;
      /** How far a place is from the rim of a hole; below 0 it is in there. */
      const rim = (g, x, z) => (g.way === 'back' ? Math.max(Math.abs(x - g.cx) - g.w / 2, Math.abs(z - g.back - g.far / 2) - g.far / 2) : Math.hypot(x - g.cx, z - g.back) - g.w / 2);
      const spaces = rest.filter((g) => g.empty);
      let tried = 0;
      for (let x = solid.b[0] + 0.15; x < solid.b[2]; x += 0.17)
        for (let z = 0.15; z < far - 0.1; z += 0.17) {
          if (solid.way !== 'back' && Math.hypot(x - solid.axis, z) > far - 0.15) continue;
          const near = spaces.reduce((a, g) => (rim(g, x, z) < rim(a, x, z) ? g : a));
          if (Math.abs(rim(near, x, z)) < 0.12) continue;
          const [column, line] = view.px(x, solid.b[3], -z).map(Math.floor);
          const there = pieces[who[line * view.W + column] - 1];
          const right = rim(near, x, z) < 0 ? there?.id !== 'block' && there?.i === near.i : there?.id === 'block';
          assert.ok(right, `${kind} block, ${form} holes, at ${x.toFixed(1)} and ${z.toFixed(1)} back: ${there?.key}`);
          tried++;
        }
      assert.ok(tried > 500, `${kind} block, ${form} holes: ${tried} places`);
    }

  // What sticks out of something round, or is open at its edge, has room behind the page as long as the rest of it has.
  const rows = { row: { n: 3, step: [3.5, 2.4], rows: 2 } };
  const guess = { q: 'What is this?', options: ['This', 'That'], answer: 0, because: 'It is this.' };
  const names = [{ name: 'Whole' }, { name: 'Part' }];
  for (const [name, parts] of Object.entries({
    'candles in a cake': [box('cake', [0, 2], [12, 4], standing), box('candle', [-3.5, 5], [0.7, 5], { in: 'cake', ...standing, ...rows })],
    'shafts in a log': [box('log', [0, 5], [16, 10], { round: 'lying' }), { id: 'shaft', shape: 'pipe', points: [[-3.5, 5], [-3.5, 11]], wide: 1.4, in: 'log', empty: true, ...rows }],
  }))
    assert.deepEqual(checkScene({ id: 'x', caption: 'Something cut open.', guess, parts: parts.map((part, i) => ({ ...part, ...names[i] })) }).problems, [], name);
});

test('the top of a liquid is level in a barrel and an egg that lie on their side too: it goes back to the wall of its room, and no further', () => {
  const lying = { round: 'lying' };
  const inside = { in: 'vessel', empty: true };
  const vessels = {
    barrel: { parts: [box('vessel', [0, 4], [14, 8], lying), box('room', [0, 4], [12, 6.6], inside)], wall: () => 3.3 },
    egg: { parts: [oval('vessel', [0, 4], [14, 8]), oval('room', [0, 4], [12, 6.6], inside)], wall: (x) => 3.3 * Math.sqrt(1 - (x / 6) ** 2) },
  };
  for (const [name, { parts, wall }] of Object.entries(vessels))
    for (const level of [0.3, 0.7]) {
      const m = model({ id: 'x', caption: '', guess: {}, parts: [...parts, water('wine', 'room', level)] });
      const pieces = m.at(0);
      const view = frame(m, 620, measure).v;
      const { who } = draw(pieces, view, {});
      const { unit } = m.scene;
      const y = 6.6 * level - 3.3; // how high it stands, from the middle of the room
      let tried = 0;
      for (let x = -5.7; x < 5.7; x += 0.21)
        for (let z = 0.1; z < 4; z += 0.11) {
          const end = Math.sqrt(Math.max(0, wall(x) ** 2 - y ** 2));
          if (Math.abs(z - end) < 0.16) continue;
          const [column, line] = view.px(x * unit, (y + 4) * unit, -z * unit).map(Math.floor);
          const there = pieces[who[line * view.W + column] - 1]?.id;
          assert.equal(there === 'wine', z < end, `${name}, filled to ${level}, at ${x.toFixed(1)} and ${z.toFixed(1)} back: ${there}`);
          tried++;
        }
      assert.ok(tried > 1000, `${name}: ${tried} places`);
    }
});

test('round on every side: a thing is as deep everywhere as it is wide there, or as deep as it says, and a room in it stays in it', () => {
  const ring = Array.from({ length: 40 }, (_, i) => [4 * Math.cos((i * Math.PI) / 20), 4 * Math.sin((i * Math.PI) / 20)]);
  for (const deep of [4, 2]) {
    const m = model({ id: 'x', caption: '', guess: {}, parts: [path('ball', ring, { round: 'all', deep })] });
    const { pos, count } = whole(solids(m.at(0), () => 12));
    const unit = m.scene.unit;
    for (let i = 0; i < count * 4; i++) {
      const [x, y, z] = pos.subarray(i * 3, i * 3 + 3).map((c) => c / unit / 4);
      assert.ok(Math.abs(Math.hypot(x, y, (z * 4) / deep) - 1) < 0.08, `${deep} deep: ${x}, ${y}, ${z}`);
    }
  }
  // Behind the page: the wall of a room is before the back of what it is in, however deep the room says it is.
  const parts = BAG.map((part) => (part.id === 'left' ? { ...part, deep: 9 } : part));
  const pieces = model({ id: 'x', caption: '', guess: {}, parts }).at(0);
  const [heart, left] = pieces;
  assert.deepEqual([heart.way, left.way, heart.cut, left.squash <= heart.squash], ['all', 'all', true, true]);
});

test('a round thing can have flat sides, and so has what lies on its middle line: a pyramid with its chamber', () => {
  const m = model(NEW[1][1]);
  const pieces = m.at(0);
  const pyramid = pieces.find((g) => g.id === 'pyramid');
  assert.deepEqual([pyramid.way, pyramid.cut, pieces.find((g) => g.id === 'chamber').sides], ['stand', true, 4]);
  const { pos, who, count } = whole(solids(pieces, () => 12));
  const [, foot, , top] = pyramid.b;
  let seen = 0;
  for (let q = 0; q < count; q++) {
    if (pieces[who[q] - 1] !== pyramid) continue;
    // Every place on it lies on one of its flat sides: so far from the middle as the outline is wide at that height.
    for (let i = q * 4; i < q * 4 + 4; i++) {
      const [x, y, z] = pos.subarray(i * 3, i * 3 + 3);
      if (y < foot + 1e-6) continue; // it stands on that
      assert.ok(Math.abs(Math.max(Math.abs(x - pyramid.axis), Math.abs(z)) - ((top - y) / (top - foot)) * (pyramid.w / 2)) < 0.01, `${x}, ${y}, ${z}`);
      seen++;
    }
  }
  assert.ok(seen > 20, `${seen} places`);
});

test('a row in a circle: each copy is as far from the middle line as the first, two lie in the cut, and before a cut there is none', () => {
  const pieces = model(NEW[2][1]).at(0);
  const lens = pieces.find((g) => g.id === 'lens');
  const threads = pieces.filter((g) => g.id === 'thread');
  assert.equal(threads.length, 16);
  // The lens is whole, so its threads go all round; round something cut open the ones before the cut are gone with the rest.
  assert.equal(threads.filter((g) => g.hidden).length, 0);
  assert.deepEqual(threads.filter((g) => !g.turn).map((g) => g.key), ['thread.1', 'thread.9']);
  assert.ok(Math.abs(threads[0].cy + threads[8].cy - 2 * lens.cy) < 1e-9 && threads[0].cy > threads[8].cy);
  const { pos, who, count } = whole(solids(pieces, () => 12));
  const [low, high] = [threads[0].b[1] - lens.cy, threads[0].b[3] - lens.cy];
  for (let i = 0; i < count * 4; i++) {
    const g = pieces[who[Math.floor(i / 4)] - 1];
    if (g.id !== 'thread') continue;
    const angle = (2 * Math.PI * g.i) / 16;
    const [y, z] = [pos[i * 3 + 1] - lens.cy, -pos[i * 3 + 2]];
    const far = y * Math.cos(angle) + z * Math.sin(angle);
    assert.ok(far > low - 0.1 && far < high + 0.1, `${g.key} is ${far} from the middle`);
    assert.ok(Math.abs(z * Math.cos(angle) - y * Math.sin(angle)) < 0.1, `${g.key} stands where its turn is`);
  }
  const cut = model({ id: 'x', caption: '', guess: {}, parts: [box('hub', [0, 0], [3, 2], { round: 'lying', cut: true }), box('coil', [0, 1.5], [2.6, 1], { row: { n: 8, round: 'hub' } })] }).at(0);
  assert.deepEqual(cut.filter((g) => g.hidden).map((g) => g.key), ['coil.6', 'coil.7', 'coil.8']);
});

test('what stands behind the cut is seen on the page where nothing is before it, and is so far back in 3D', () => {
  const m = model(NEW[3][1]);
  const pieces = m.at(0);
  const by = Object.fromEntries(pieces.map((g) => [g.id, g]));
  const { v } = layout(m, 620, measure);
  const { who } = print(pieces, v, {});
  const on = (x, y) => pieces[who[Math.floor(v.px(x, y)[1]) * v.W + Math.floor(v.px(x, y)[0])] - 1]?.id;
  assert.deepEqual([on(by.ball.cx, by.ball.cy), on(by.ball.cx + 0.4 * by.ball.w, by.ball.cy)], ['post', 'ball']);
  const { pos, who: whose, count } = whole(solids(pieces, () => 12));
  const deep = (id) => Array.from({ length: count * 4 }, (_, i) => (pieces[whose[Math.floor(i / 4)] - 1].id === id ? -pos[i * 3 + 2] / m.scene.unit : NaN)).filter((z) => !Number.isNaN(z));
  const middle = (all) => (Math.min(...all) + Math.max(...all)) / 2;
  assert.ok(Math.abs(middle(deep('ball')) - 3) < 0.05, `the ball is ${middle(deep('ball'))} back`);
  // The aorta begins in the cut and ends 2.6 behind it.
  assert.ok(Math.min(...deep('aorta')) < 0 && Math.abs(Math.max(...deep('aorta')) - 3.2) < 0.1, `the aorta goes back to ${Math.max(...deep('aorta'))}`);
});

test('what goes along a line stays on it all the way, and comes in again at its start', () => {
  const m = model(NEW[4][1]);
  const [wire] = m.at(0);
  const off = (g) => Math.min(...wire.run.slice(1).map((b, i) => {
    const a = wire.run[i];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((g.cx - a[0]) * dx + (g.cy - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a[0] + t * dx - g.cx, a[1] + t * dy - g.cy);
  }));
  for (const t of [0, 0.3, 0.7, 0.999]) for (const g of m.at(1, t).slice(1)) assert.ok(off(g) < 0.02, `${g.key} is ${off(g)} beside the wire`);
  // Four of them, an eighth to seven eighths along; the stage moves each 0.225 on, and the last one past the end.
  const last = m.at(1).at(-1);
  assert.ok(m.at(0).at(-1).cx > wire.cx && last.cx < wire.cx);
});

test('of what a stage changes, some can move first: the rest waits until they are there', () => {
  const m = model(NEW[0][1]);
  const at = (t) => Object.fromEntries(m.at(1, t).map((g) => [g.id, g]));
  const [start, half, end] = [m.at(0), at(0.5), m.at(1)].map((all) => (Array.isArray(all) ? Object.fromEntries(all.map((g) => [g.id, g])) : all));
  assert.deepEqual([half.blood.level, half.left.w], [end.blood.level, start.left.w]);
  assert.ok(at(0.25).blood.level > start.blood.level && at(0.75).left.w < start.left.w && end.left.w < at(0.75).left.w);
});

test('what belongs to a thing goes with it all the way, whether that moves first, later or round the bends of a line', () => {
  /** How far each part is from another at some shares of the way, for how far it was at first; and where the other is. */
  const way = (parts, stage, id, ...others) => {
    const m = model(drawnFrom(parts, [{ ...press, ...stage }]));
    return [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const at = Object.fromEntries(m.at(1, t).map((g) => [g.key, g]));
      return { x: at[id].cx / m.scene.unit, off: others.map((other) => [at[other].cx - at[id].cx, at[other].cy - at[id].cy, at[other].back - at[id].back].map((d) => d / m.scene.unit)) };
    });
  };
  const together = (all, what) => all.forEach(({ off }, i) => off.forEach((d, k) => d.forEach((c, j) => assert.ok(Math.abs(c - all[0].off[k][j]) < 0.02, `${what}, ${i} quarters of the way: part ${k} is ${c} from it, not ${all[0].off[k][j]}`))));
  const car = [box('road', [0, -0.5], [20, 1], { deep: 6 }), box('car', undefined, [5, 2.4], { on: 'road', x: -6, deep: 3 }), hole('cabin', undefined, [3.6, 1.6], { in: 'car' }), oval('man', undefined, [1, 1.2], { in: 'cabin' }), box('flag', [-8, 3], [1, 1], { with: 'car' }), box('gate', [5, 5], [0.6, 4])];
  const drive = { car: { x: 1 }, gate: { at: [5, 2] } };
  const early = way(car, { change: drive, first: ['car'] }, 'car', 'cabin', 'man', 'flag');
  together(early, 'the car goes first');
  assert.deepEqual(early.map(({ x }) => Math.round(x * 10) / 10), [-6, -2.5, 1, 1, 1]);
  together(way(car, { change: drive, first: ['gate'] }, 'car', 'cabin', 'man', 'flag'), 'the car goes last');
  // Who changes his place in the car first is in it all the time, and goes on with it.
  const moved = way(car, { change: { car: { x: 1 }, man: { at: [2, 1.2] } }, first: ['man'] }, 'car', 'man').map(({ off: [[x]] }) => Math.round(x * 10) / 10);
  assert.deepEqual(moved, [0, 0.5, 1, 1, 1]);
  // A cart on a rail that goes down and on: its load stays on it, and so does what is in or with a thing on a line that goes back.
  const rail = { id: 'rail', shape: 'line', points: [[-6, 3], [-3, 3], [0, 0], [3, 0], [6, 0]] };
  const cart = [rail, box('cart', undefined, [2, 1], { along: 'rail', go: 0.1 }), box('load', undefined, [1.2, 0.8], { on: 'cart' }), box('sign', [-4, 5], [1, 1], { with: 'cart' })];
  together(way(cart, { change: { cart: { go: 0.8 } } }, 'cart', 'load', 'sign'), 'on a rail');
  const vessel = pipe('vessel', [[-6, 0], [-2, 0], [2, 4], [6, 4]], 1, { back: [0, 4, 4, 0] });
  together(way([vessel, oval('cell', undefined, [2, 2], { along: 'vessel', row: { n: 3 } }), oval('core', undefined, [1, 1], { in: 'cell' })], { change: { cell: { go: 0.4 } } }, 'cell.1', 'core.1'), 'in a vessel');
  // What stands in a circle goes along with what it stands round.
  together(way([box('hub', [0, 0], [3, 1], ROUND), oval('ball', [3, 0], [1, 1], { row: { n: 8, round: 'hub' } })], { change: { hub: { at: [2, 1] } } }, 'hub', 'ball.1', 'ball.4'), 'round a hub');
});

test('a pipe that goes back on its way keeps its depth: with more points or fewer, while it slides in, and for what goes along it', () => {
  const rear = pipe('rear', [[-5, 0], [-2.5, 0.2], [2.5, 0.4], [5, 0]], 1.6, { back: [0, 3, 3, 0], smooth: true });
  const post = pipe('post', [[0, -4], [0, 4]], 2);
  const deepAt = (g, x) => {
    const [a, b] = g.run.slice(1).map((p, i) => [g.run[i], p]).find(([p, q]) => x >= p[0] && x <= q[0]);
    return g.back + mix(a[2], b[2], (x - a[0]) / (b[0] - a[0]));
  };
  const more = model(drawnFrom([post, rear], [{ ...press, change: { rear: { points: [[-5, 2], [-2.5, 2.2], [0, 2.6], [2.5, 2.4], [5, 2]] } } }, { ...press, change: { rear: { points: [[-5, -2], [5, -2]] } } }]));
  const { unit } = more.scene;
  const [start, half, five, two] = [more.at(0), more.at(1, 0.5), more.at(1), more.at(2)].map((all) => all.find((g) => g.id === 'rear'));
  for (const g of [start, half, five]) for (const [x, deep] of [[-4.99, 0], [-2.5, 3], [2.5, 3], [4.99, 0]]) assert.ok(Math.abs(deepAt(g, x * unit) / unit - deep) < 0.4, `at ${x} it is ${deepAt(g, x * unit) / unit} back`);
  assert.ok(two.run.every(([, , z]) => Math.abs(two.back + z) < 1e-6), 'its two ends lie in the cut');
  for (const g of [start, half, five, two]) assert.ok(whole(solids([g], () => 8)).pos.every(Number.isFinite));
  const slides = model(drawnFrom([post, { ...rear, hide: 'left' }], [{ ...press, show: ['rear'] }])).at(1, 0.6).find((g) => g.id === 'rear');
  assert.ok(Math.max(...slides.run.map((p) => p[2])) > 0.5, 'it is bent while it slides in');
  const m = model(drawnFrom([post, rear, oval('drop', undefined, [0.8, 0.8], { along: 'rear', row: { n: 6 } })], [{ ...press, change: { drop: { go: 0.3 } } }]));
  for (const [n, t] of [[0, 1], [1, 0.3], [1, 0.7], [1, 1]]) {
    const [, line, ...drops] = m.at(n, t);
    for (const g of drops) assert.ok(Math.abs(g.back - deepAt(line, g.cx)) < 0.02, `${g.key} is ${g.back} back, and its pipe ${deepAt(line, g.cx)}`);
  }
});

test('a step whose frames are slow to draw still moves, for longer; only where they are very slow it is there at once', () => {
  assert.deepEqual([5, 50, 75, 100, 160, 161].map(stepTime), [700, 700, 1050, 1400, 1400, 0]);
});

test('what goes through many layers still belongs to the ground at their foot', () => {
  const layers = Array.from({ length: 14 }, (_, i) => (i ? { id: `layer${i}`, shape: 'box', x: 0, on: `layer${i - 1}`, size: [20, 1], tone: i % 2 ? 'grey' : 'rose' } : box('layer0', [0, 1.5], [20, 1], { tone: 'rose' })));
  const vent = { id: 'vent', name: 'Vent', shape: 'pipe', points: [[0, -3], [0, 14]], wide: 2, tone: 'red', in: ['soil', ...layers.map(({ id }) => id)] };
  assert.deepEqual(checkScene(drawnFrom([box('soil', [0, -2], [30, 6], { name: 'Soil', tone: 'green' }), ...layers, vent]), { stock: true }).problems, []);
});

test('signs show on what stands behind the cut too, and of a row on the nearest ones', () => {
  const signs = (parts, W = 620) => {
    const m = model(drawnFrom(parts));
    const { words, cramped } = layout(m, W, measure);
    return [words[0].flatMap((w) => (w.page && w.solid ? [w.text] : [])).sort(), [...cramped]];
  };
  const poles = ['+', '-'].map((sign, i) => box(`pole${i}`, [i * 6 - 3, 0], [3, 3], { print: sign, back: 1 }));
  assert.deepEqual(signs([box('floor', [0, -3], [14, 1], { deep: 7 }), ...poles]), [['+', '-'], []]);
  assert.deepEqual(signs([box('cell', [-4, 0], [2.4, 2.4], { print: ['A', 'B', 'C'], back: 2, row: { n: 3, step: 4 } })]), [['A', 'B', 'C'], []]);
  assert.deepEqual(signs([pipe('wire', [[-6, 0], [0, 1], [6, 0]], 0.4, { back: 4 }), oval('e', undefined, [1.6, 1.6], { print: '-', along: 'wire', row: { n: 4 } })]), [['-', '-', '-', '-'], []]);
  // Something stands before them: what it covers has none, and the others keep theirs.
  const post = (wide) => box('post', [0, 0], [wide, 8], { deep: 1 });
  const wire = pipe('wire', [[-7, 0], [-3, 0.2], [3, 0.4], [7, 0]], 1.8, { back: 4, cut: true, smooth: true });
  const electrons = oval('e', undefined, [1.4, 1.4], { print: '-', along: 'wire', row: { n: 6 } });
  for (const W of [345, 420, 620, 900]) assert.deepEqual(signs([post(2), wire, electrons], W), [Array(W < 620 ? 4 : 6).fill('-'), []]);
  const letters = box('k', [-6, 0], [2, 2], { print: ['A', 'B', 'C', 'D', 'E'], back: 9, row: { n: 5, step: 3 } });
  assert.deepEqual(signs([post(2), letters]), [['A', 'B', 'D', 'E'], []]);
  assert.deepEqual(signs([post(4), box('k', [0, 0], [2, 2], { print: 'C', back: 9 })]), [[], ['k']]);
  assert.equal(prints([]).small.size, 0);
});

test('a bag keeps inside its outline, also in narrow tips: a tooth, a leaf and a star have no barbs', () => {
  const star = Array.from({ length: 10 }, (_, i) => [0, 1].map((d) => (i % 2 ? 2 : 5) * (d ? Math.sin : Math.cos)((i * Math.PI) / 5)));
  const shapes = {
    tooth: [[-2, 4], [-1, 4.3], [0, 3.8], [1, 4.3], [2, 4], [2.2, 2.5], [1.6, 0], [1.4, -4], [0.6, -1], [0, -0.2], [-0.6, -1], [-1.4, -4], [-1.6, 0], [-2.2, 2.5]],
    leaf: [[-5, 0], [-2, 1.8], [1, 1.8], [5, 0], [1, -1.8], [-2, -1.8]],
    star,
  };
  for (const [name, points] of Object.entries(shapes))
    for (const smooth of [false, true]) {
      const [g] = model({ id: 'x', caption: '', guess: {}, parts: [path('it', points, { round: 'all', smooth })] }).at(0);
      const { pos, count } = whole(solids([g], () => 12));
      const [loop] = g.loops;
      const off = (x, y) => Math.min(...loop.map(([ax, ay], i) => {
        const [bx, by] = loop[(i + 1) % loop.length];
        const [dx, dy] = [bx - ax, by - ay];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(ax + t * dx - x, ay + t * dy - y);
      }));
      let most = 0;
      for (let i = 0; i < count * 4; i++) {
        const [x, y] = pos.subarray(i * 3, i * 3 + 2);
        if (!inside(loop, x, y)) most = Math.max(most, off(x, y));
      }
      assert.ok(most < 0.06, `${name}, ${smooth ? 'smooth' : 'with corners'}: it reaches ${most} out of its outline`);
    }
});

test('the eye looks straight at a round table with chairs, and nothing reaches out of the box in which outlines are drawn', () => {
  const vessel = pipe('vessel', [[-6, 0], [-3, 0.2], [3, 0.4], [6, 0]], 1.6, { back: [0, 5, 5, 0] });
  const studs = [pipe('tube', [[-6, 0], [6, 0]], 3), box('stud', [0, 2], [0.8, 1.4], { row: { n: 8, round: 'tube' } })];
  for (const [name, parts] of Object.entries({ table: TABLE, vessel: [vessel], studs })) {
    const m = model(drawnFrom(parts));
    const { v } = frame(m, 480, measure);
    if (name === 'table') assert.ok(Math.abs(v.eye[0] - (v.box[0] + v.box[2]) / 2) < 1e-6, 'it stands before the middle');
    const { pos, count } = whole(solids(m.at(0), () => 12));
    let out = 0;
    for (let i = 0; i < count * 4; i++) {
      const [x, y] = v.px(...pos.subarray(i * 3, i * 3 + 3));
      const [left, low] = [(v.edge[0] - v.x0) * v.s, (v.y1 - v.edge[1]) * v.s];
      const [right, high] = [(v.edge[2] - v.x0) * v.s, (v.y1 - v.edge[3]) * v.s];
      out = Math.max(out, left - x, x - right, high - y, y - low);
    }
    assert.ok(out < 2.5, `${name}: ${out} pixels beyond it`);
  }
});

test('from near a part without a name goes by the name of one that looks just like it, and not of one with other sides, round in another way or bent back', () => {
  const goesBy = (one, more) => {
    const parts = [{ ...one, id: 'one', name: 'One' }, { ...one, id: 'two', points: one.points?.map(([x, y]) => [x + 8, y]), at: one.at && [8, 0], ...more }, box('floor', [4, -6], [16, 1], { name: 'Floor' })];
    const m = model(drawnFrom(parts));
    return survey(m, 0, layout(m, 620, measure).seen[0]).whose[1]?.p.id ?? null;
  };
  const nut = box('', [0, 0], [3, 3], { round: 'standing', sides: 6 });
  assert.equal(goesBy(nut), 'one');
  for (const more of [{ sides: 8 }, { sides: undefined }, { round: 'lying' }]) assert.equal(goesBy(nut, more), null);
  const hose = pipe('', [[-3, 0], [0, 2], [3, 0]], 1, { back: [0, 2, 0] });
  assert.equal(goesBy(hose), 'one');
  assert.equal(goesBy(hose, { back: [0, 0, 2] }), null);
  assert.equal(goesBy(oval('', [0, 0], [3, 3]), { back: 2 }), 'one', 'a ball further back is a ball all the same');
});

test('near a part things are two to six times as large, or a little less where all of it fits then, and the names there are clear of each other', () => {
  let visits = 0;
  for (const [name, picture] of PICTURES) {
    const m = model(picture);
    for (const W of [345, 620]) {
      const l = layout(m, W, measure);
      // About where the page puts what is said of the part and the way back.
      const slip = l.small ? [8, l.H - 60, W - 8, l.H - 8] : [12, l.H - 92, 242, l.H - 12];
      const back = [10, 10, 138, 42];
      const room = l.small ? [18, 18, W - 18, slip[1] - 18] : [18, back[3], W - 18, slip[1] - 18];
      for (let stage = 0; stage <= m.count; stage++) {
        const pieces = m.at(stage);
        const far = survey(m, stage, l.seen[stage]);
        for (const part of m.scene.parts.filter((other) => other.name)) {
          const it = far.whose.find((who) => who?.p === part);
          if (!it) continue;
          visits += 1;
          const what = `${name}, ${W}px, stage ${stage}, near ${part.id}`;
          const to = stand(m, stage, it, far, l.v, [room]);
          assert.ok(to.times >= (to.whole ? 1.7 : 2) && to.times <= 6, `${what}: ${to.times} times`);
          const { v, s, whose, names } = whole(nearby(m, stage, it, to, { far, view: l.v, slip, back, sizes: ({ name: full, small }) => ({ wide: measure(full ?? small).wide, high: 25 }) }));
          // All of what shows of it from far shows here too, but for the cells at its edge.
          const mine = (who) => who.reduce((sum, k) => sum + (far.whose[k - 1]?.g === it.g ? 1 : 0), 0);
          if (to.whole) assert.ok(mine(s.solid) >= mine(l.seen[stage].solid) * to.times ** 2 * 0.8, `${what}: a part of it is out of view`);
          const boxes = [slip, back, ...names.map((other) => other.box)];
          names.forEach(({ id, box: [x0, y0, x1, y1], tip, it: shown }, i) => {
            assert.ok(x0 >= 0 && y0 >= 0 && x1 <= v.W && y1 <= v.H, `${what}: the name of ${id} is cut by the edge`);
            assert.ok(boxes.every(([a, b, c, d], j) => j === i + 2 || x0 >= c || x1 <= a || y0 >= d || y1 <= b), `${what}: the name of ${id} touches another`);
            const under = whose[s.solid[Math.floor(tip[1] / CELL) * s.W + Math.floor(tip[0] / CELL)] - 1];
            assert.ok(inked(shown.g) || under?.p.id === id, `${what}: the name of ${id} points at ${under?.p.id}`);
          });
        }
      }
    }
  }
  assert.ok(visits > 60, `${visits} parts were gone near to`);
});

test('every kind of shape can be in every other, cut open, in rows, hidden and on its way: what passes the check is drawn', () => {
  const guess = { q: 'What is in {a}?', options: ['Water', 'Air'], answer: 0, because: 'It is full of water.' };
  const outer = {
    box: { shape: 'box', at: [0, 0], size: [12, 8] },
    oval: { shape: 'oval', at: [0, 0], size: [12, 8] },
    path: { shape: 'path', points: [[-6, -4], [6, -4], [6, 4], [-6, 4]] },
    pipe: { shape: 'pipe', points: [[-6, 0], [6, 0]], wide: 6 },
  };
  const inner = {
    box: { shape: 'box', at: [0, 0], size: [6, 3] },
    oval: { shape: 'oval', at: [0, 0], size: [6, 3] },
    path: { shape: 'path', points: [[-3, -1.5], [3, -1.5], [3, 1.5], [-3, 1.5]] },
    pipe: { shape: 'pipe', points: [[-3, 1], [0, -1], [3, 1]], wide: 1 },
  };
  const ways = { plain: {}, standing: { round: 'standing' }, lying: { round: 'lying' }, deep: { deep: 2 }, row: { row: { n: 2, step: 0.5, rows: 2 } } };
  // What is in the inner one, and what a stage changes of it.
  const things = {
    none: [],
    fill: [{ shape: 'fill', level: 0.5 }, { level: 0.9 }],
    full: [{ shape: 'fill', level: 1 }, { level: 0.2 }],
    box: [{ shape: 'box', size: [1, 1] }, { at: [0.8, 0.2] }],
    oval: [{ shape: 'oval', size: [1, 1] }, { at: [0.8, 0.2] }],
    pipe: [{ shape: 'pipe', points: [[-1, 0], [1, 0]], wide: 0.4 }, { points: [[-0.8, 0.1], [1.2, 0.1]] }],
    spring: [{ shape: 'spring', size: [1, 1.4] }, { at: [0.8, 0.2] }],
  };
  const SIDES = ['left', 'right', 'above', 'below', true];
  const all = [];
  for (const o of Object.keys(outer)) for (const oh of Object.keys(ways)) for (const i of Object.keys(inner)) for (const ih of Object.keys(ways)) for (const empty of [true, false]) for (const k of Object.keys(things)) for (const stage of ['none', 'moves', 'comes']) all.push([o, oh, i, ih, empty, k, stage]);
  let drawn = 0;
  for (const [n, [o, oh, i, ih, empty, k, stage]] of all.entries()) {
    const [thing, change] = things[k];
    // One in eight of them, evenly spread: all of them take a minute and a half.
    if ((n * 5) % 8 !== 3 || oh === 'row' || (stage !== 'none' && !thing) || (!empty && thing?.shape === 'fill')) continue;
    const parts = [{ id: 'a', name: 'Outer', tone: 'cream', ...outer[o], ...ways[oh] }, { id: 'b', name: 'Inner', in: 'a', tone: 'red', ...(empty && { empty }), ...inner[i], ...ways[ih] }];
    if (thing) parts.push({ id: 'c', name: 'Thing', in: 'b', tone: 'blue', ...thing, ...(stage === 'comes' && { hide: SIDES[n % 5] }) });
    const stages = { none: undefined, moves: [{ do: 'Go', then: 'It moves', change: { c: change } }], comes: [{ do: 'Go', then: 'It comes', show: 'c' }] }[stage];
    const picture = { v: 1, id: 'x', caption: 'Something cut open.', guess: stages ? { ...guess, after: 1 } : guess, parts, ...(stages && { stages }) };
    const what = JSON.stringify([o, oh, i, ih, empty, k, stage]);
    assert.doesNotThrow(() => {
      const { problems, m } = checkScene(picture);
      if (problems.length) return;
      const v = scaled(layout(m, n % 9 ? 230 : 570, measure).v, 1 / 2);
      for (const { stage: at, pieces } of moments(m)) {
        draw(pieces, v, { quick: true, lit: at > 0 });
        print(pieces, v, { lit: at > 0 });
      }
      drawn += 1;
    }, what);
  }
  assert.ok(drawn > 200, `${drawn} pictures were drawn`);
});

test('a drawing never holds the page up: it pauses at least every 60 milliseconds', () => {
  const LIMIT = 60;
  /** The longest a piece of work takes without a pause, in milliseconds. */
  const longest = (work) => {
    let most = 0;
    for (;;) {
      const [from, cpu] = [performance.now(), process.cpuUsage()];
      const { done } = work.next();
      const { user, system } = process.cpuUsage(cpu);
      most = Math.max(most, Math.min(performance.now() - from, (user + system) / 1000)); // not what other programs took
      if (done) return most;
    }
  };
  // The middle of three, which the third no longer changes when two are quick or two are slow.
  const middle = (work) => {
    const two = [longest(work()), longest(work())];
    if (two[0] < LIMIT === two[1] < LIMIT) return Math.max(...two);
    return [...two, longest(work())].sort((a, b) => a - b)[1];
  };
  // As much as a ready-made picture may have: four hearts with their rooms, and eighty parts more, a third of them in or on another.
  const fuller = (points) => points.flatMap((p, i) => Array.from({ length: 8 }, (_, k) => [0, 1].map((d) => mix(p[d], points[(i + 1) % points.length][d], k / 8)))); // as one that is traced has
  const many = [0, 1, 2, 3].flatMap((i) => BAG.map((p) => ({ ...p, id: p.id + i, name: undefined, ...(p.in && { in: p.in + i }), ...(p.points && { points: fuller(p.points).map(([x, y]) => [x + 14 * i, y]) }) })));
  for (let i = 0; i < 24; i++) many.push(box(`block${i}`, [i * 2.2 - 4, -9], [1.8, 2.4], { deep: 6 }), hole(`hole${i}`, [i * 2.2 - 4, -9], [1, 1.4], { in: `block${i}` }), i % 2 ? oval(`egg${i}`, undefined, [1, 1], { on: `block${i}`, x: i * 2.2 - 4 }) : pipe(`tube${i}`, [[i * 2.2 - 4, -13], [i * 2.2 - 3, -12], [i * 2.2 - 4, -11]], 0.6, { smooth: true }));
  Object.assign(many[0], { name: 'Heart' });
  Object.assign(many.find(({ id }) => id === 'block0'), { name: 'Block' });
  const stock = drawnFrom(many, [{ ...press, change: { blood0: { level: 0.9 }, block3: { at: [2.6, -8.6] } } }]);
  assert.deepEqual(checkScene(stock, { stock: true }).problems, []);
  const sizes = ({ name, small }) => ({ wide: measure(name ?? small).wide, high: 25 });
  for (const [name, picture] of [...PICTURES, ...NEW, ['one of the size of a ready-made one', stock]]) {
    const m = model(picture);
    const { v: once, seen } = layout(m, 620, measure);
    const v = scaled(once, 2);
    const last = m.at(m.count);
    const works = {
      'the names': () => placing(m, frame(m, 620, measure)),
      'the page': () => printing(last, v),
      '3D': () => drawing(last, v, { lit: true }),
      'the change': () => growing(last, once, { lit: true }),
      'the picture itself': () => modelling(picture),
      'the finer one for near': () => modelling(picture, 4),
      'the names near': () => {
        const [far, slip, back] = [survey(m, m.count, seen[m.count]), [12, once.H - 92, 242, once.H - 12], [10, 10, 138, 42]];
        const it = far.whose.find((who) => who?.p.name);
        return nearby(m, m.count, it, stand(m, m.count, it, far, once, [[18, 42, 602, once.H - 110]]), { far, view: once, slip, back, sizes });
      },
      'near in 3D': () => drawing(model(picture, 4).at(m.count), scaled(close(once, { x: 310, y: once.H / 2, times: 4 }), 2), { lit: true }),
    };
    for (const [what, work] of Object.entries(works)) {
      const most = middle(work);
      assert.ok(most < LIMIT, `${name}, ${what}: ${Math.round(most)} ms without a pause`);
    }
  }
});

test('what the first view of a picture needs is found out part by part, and then there is nothing left to find out', async () => {
  const heart = JSON.parse(await readFile(new URL('../src/pictures/heart.json', import.meta.url), 'utf8'));
  const Plain = globalThis.Float64Array;
  let made = 0; // how deep a round part is, is worked out in lists of this kind
  globalThis.Float64Array = class extends Plain {
    constructor(...all) {
      super(...all);
      made++;
    }
  };
  const listsOf = (work) => {
    made = 0;
    work();
    return made;
  };
  try {
    const all = listsOf(() => frame(model(heart), 358, measure));
    const m = model(heart);
    const work = measured(m);
    let most = 0;
    for (let over = false; !over; ) most = Math.max(most, listsOf(() => (over = work.next().done)));
    assert.ok(all > 100 && most < all / 5, `${most} lists at a stroke, of ${all}`);
    assert.equal(listsOf(() => frame(m, 358, measure)), 0);
  } finally {
    globalThis.Float64Array = Plain;
  }
});

test('eight names of two lines all find a place, clear of each other, at every width and text size', () => {
  const box = (id, at, size, name) => ({ id, name, shape: 'box', at, size });
  for (const high of [1, 4, 8, 16]) {
    const lids = Array.from({ length: 7 }, (_, i) => box(`lid${i}`, [i * 2 - 7, high + 0.5], [1, 1], `Round lid ${i}`));
    const m = model({ id: 'tank', caption: 'A tank with seven lids.', guess: { q: 'q', options: ['a', 'b'], answer: 0, because: 'b' }, parts: [box('tank', [0, high / 2], [16, high], 'Stone tank'), ...lids] });
    for (const text of [1, 1.25, 1.5, 2, 3])
      for (const W of [230, 322, 480, 560, 620, 717, 900]) {
        const { names, small, H } = layout(m, W, () => ({ wide: 6 * 7.6 * text + 8, lines: 2 }), text);
        const what = `${W}px, text ${text}, a tank ${high} high`;
        assert.equal(names.length, 8, `${what}: every name has a place`);
        for (const side of [0, 1]) {
          const column = names.filter((name) => name.side === side).map((name) => name.end[1]).sort((a, b) => a - b);
          // A name takes two lines; where only letters stand, each has its ring.
          const tall = small ? 24 : 34 * text;
          column.forEach((y, i) => assert.ok(y >= tall / 2 - 1 && y <= H - tall / 2 && (!i || y - column[i - 1] >= tall), `${what}: names in a column at ${column}, of ${H}`));
        }
      }
  }
});

test('the name of a thing that goes all round another points at the side it stands on, not across to the far one', () => {
  const m = model(Object.fromEntries(PICTURES).cone);
  const middle = m.at(0).find((piece) => piece.id === 'cone').cx;
  for (let W = 230; W <= 900; W += 5) {
    const { v, names } = layout(m, W, measure);
    const { side, tips } = names.find((name) => name.id === 'cone');
    for (const { page } of tips) assert.equal(page[0] > v.px(middle, 0)[0], side === 1, `${W}px: the cone’s name stands on the ${side ? 'right' : 'left'}`);
  }
});

test('what is to grow out of nothing has no name before it is there, however wide the picture', () => {
  const crust = (size) => ({ id: 'x', caption: '', guess: {}, parts: [box('pot', [0, 0], [12, 6], { name: 'Pot' }), box('crust', [0, 3 + size / 2], [8, size], { name: 'Crust' })], stages: [{ change: { crust: { at: [0, 4], size: [8, 2] } } }] });
  for (let W = 230; W <= 900; W += 10) {
    const at = (size) => layout(model(crust(size)), W, measure).names.find((name) => name.id === 'crust').tips.map((tip) => Boolean(tip?.page));
    assert.deepEqual(at(0.004), [false, true], `${W}px: a hair`);
    assert.deepEqual(at(0.3), [true, true], `${W}px: a thin crust`);
  }
});

test('a flap that is seen has its name at every width, shut or open, and the line ends on it with a dot', () => {
  // A leaf of a valve in the heart: at a phone's width less than five pixels thick.
  const shut = [[0.72, 0.38], [1.01, 0.28], [1.16, 0.61], [1.08, 0.98]];
  const open = [[0.72, 0.38], [0.63, 0.72], [0.55, 1.01], [0.46, 1.3]];
  const m = model({ id: 'x', caption: '', guess: {}, parts: [box('wall', [0, 0], [18, 14], { name: 'Wall' }), hole('room', [1, 0.5], [4, 5], { in: 'wall' }), pipe('flap', shut, 0.19, { name: 'Flap', in: 'room', smooth: true })], stages: [{ change: { flap: { points: open } } }] });
  for (let W = 230; W <= 480; W += 1) {
    const { v, names } = layout(m, W, measure);
    const { side, end, tips } = names.find((name) => name.id === 'flap');
    tips.forEach((tip, n) => {
      assert.ok(tip?.page, `${W}px, stage ${n}: the flap has no name`);
      const { dot } = lead(end, side ? -1 : 1, tip.page);
      const [l, foot, r, top] = m.at(n).find((piece) => piece.id === 'flap').b;
      const [[x0, y0], [x1, y1]] = [v.px(l, top), v.px(r, foot)];
      assert.ok(dot && dot[0] > x0 - 2 && dot[0] < x1 + 2 && dot[1] > y0 - 2 && dot[1] < y1 + 2, `${W}px, stage ${n}: its line ends beside it`);
    });
  }
});

test('the name of a space points at the air in it, not at the liquid, wherever there is room for a dot', () => {
  const tube = path('tube', [[-1.4, 1.5], [1.4, 1.5], [1.4, 4.5], [0.6, 5.2], [0.6, 18.5], [-0.6, 18.5], [-0.6, 5.2], [-1.4, 4.5]], { name: 'Tube', in: 'glass', empty: true });
  const at = (level, W) => {
    const l = layout(model({ id: 'x', caption: '', guess: {}, parts: [box('glass', [0, 10], [12, 20], { name: 'Glass' }), tube, water('red', 'tube', level)] }), W, measure);
    const [, top] = l.v.px(0, l.seen[0].pieces.find((piece) => piece.id === 'red').b[3]);
    return Object.values(l.names.find((name) => name.id === 'tube').tips[0]).map(([, y]) => y < top);
  };
  for (let W = 230; W <= 900; W += 10) {
    assert.deepEqual(at(0.3, W), [true, true], `${W}px: in the air above the liquid`);
    assert.deepEqual(at(1, W), [false, false], `${W}px: full to the brim, so on the liquid`);
  }
});

test('at something as fine as a pea the line of a name ends at its edge, without a dot that would hide it, and the other lines go round it', () => {
  const plate = box('plate', [0, 0], [12, 1], { name: 'Plate' });
  const lamp = box('lamp', [0, 6], [3, 1], { name: 'Lamp' });
  const pea = oval('pea', undefined, [0.6, 0.6], { name: 'Pea', on: 'plate', x: 2 });
  for (let W = 230; W <= 620; W += 30) {
    const m = model({ id: 'x', caption: '', guess: {}, parts: [plate, lamp, pea] });
    const { v, names } = layout(m, W, measure);
    const small = m.at(0).find((piece) => piece.id === 'pea');
    const wide = small.w * v.s;
    for (const { id, side, end, tips: [{ page }] } of names) {
      const { d, dot } = lead(end, side ? -1 : 1, page);
      const [x, y] = d.split(/[ L]/).slice(-2).map(Number);
      const far = Math.hypot(...v.px(small.cx, small.cy).map((middle, i) => middle - [x, y][i]));
      const what = `${W}px, ${id}: its line ends ${far} pixels from the middle of the pea, which is ${wide} wide`;
      if (id === 'pea' && wide < 13) assert.ok(!dot && far >= wide / 2 && far < wide / 2 + 3, what);
      else assert.ok(dot && Math.hypot(dot[0] - x, dot[1] - y) < 0.1 && (id === 'pea' || far > wide / 2 + 2), what);
    }
  }
});

test('how high a liquid stands can be read in 3D: its surface is paler than its cut face, and the marker runs round the cut face alone', () => {
  const m = model({ id: 'x', caption: '', guess: {}, parts: [box('tank', [0, 5], [12, 10]), hole('room', [0, 5.5], [10, 9], { in: 'tank' }), water('sea', 'room', 0.3)], stages: [{ change: { sea: { level: 0.5 } } }] });
  const { v } = frame(m, 620, measure);
  const pieces = m.at(1);
  const k = pieces.findIndex((piece) => piece.id === 'sea');
  const [left, foot, right, top] = pieces[k].b;
  const [[x0, y0], [x1, y1]] = [v.px(left, top), v.px(right, foot)];
  const [plain, marked] = [false, true].map((lit) => draw(pieces, v, { lit }));
  const light = (x, y) => plain.rgba.subarray((Math.floor(y) * v.W + Math.floor(x)) * 4).slice(0, 3).reduce((sum, c) => sum + c, 0);
  const middle = (x0 + x1) / 2;
  for (const y of [y0 - 12, y0 + 12]) assert.equal(plain.who[Math.floor(y) * v.W + Math.floor(middle)], k + 1, 'above its level one looks down on it, below at the cut');
  assert.ok(light(middle, y0 - 12) > light(middle, y0 + 12) + 60, `the surface ${light(middle, y0 - 12)}, the cut face ${light(middle, y0 + 12)}`);
  const yellow = Array.from(plain.who, (_, o) => o).filter((o) => [0, 1, 2].some((c) => Math.abs(plain.rgba[o * 4 + c] - marked.rgba[o * 4 + c]) > 40));
  const off = yellow.map((o) => [o % v.W, Math.floor(o / v.W)]).filter(([x, y]) => x < x0 - 8 || x > x1 + 8 || y < y0 - 8 || y > y1 + 8);
  assert.ok(yellow.length > 400 && !off.length, `${yellow.length} dots of the marker, ${off.length} of them not at the cut face`);
});

test('things that run into each other behind the cut or in their circle are named, and what only seems to is let pass', () => {
  const said = (...parts) => checkScene(drawnFrom(parts.map((p, i) => ({ ...p, ...(i < 2 && { name: `Thing ${i}` }) })))).problems;
  const hub = box('hub', [0, 0], [4, 3], ROUND);
  const cogs = (n, more) => box('cog', [4, 0], [3, 2], { ...more, row: { n, round: 'hub' } });
  assert.deepEqual(said(hub, cogs(12, { deep: 3 })), ['The 12 copies of cog run into each other in their circle. Take at most 6, give cog deep: 1.34 or less, or put them further out.']);
  for (const free of [cogs(5, { deep: 3 }), cogs(12, { deep: 1.3 }), cogs(12)]) assert.deepEqual(said(hub, free), []);
  assert.deepEqual(said(hub, oval('ball', [4, 0], [3, 3], { row: { n: 12, round: 'hub' } })), ['The 12 copies of ball run into each other in their circle. Take at most 8, make them smaller, or put them further out.']);
  assert.deepEqual(said(hub, box('lid', [1, 4], [6, 2], { row: { n: 6, round: 'hub' } })), ['The copies of lid meet in the middle of their circle. Draw it further out from the middle line of hub, or make it smaller.']);
  const curved = [[-6, 0], [0, 3], [6, 0]];
  assert.deepEqual(said({ ...hub, round: undefined }, cogs(5)), ['cog stands in a circle round hub, and hub is straight and has no middle line. Give hub round: "standing" or "lying", or put the circle round something round.']);
  assert.deepEqual(said(pipe('hose', curved, 2), box('cog', [0, 6], [1, 2], { row: { n: 5, round: 'hose' } })), ['cog stands in a circle round hose, and hose bends, so it has no middle line. Take a straight piece of it as a part of its own, or put the circle round something round.']);
  assert.deepEqual(said(box('one', [-3, -4], [4, 2]), box('two', [3, -4], [4, 2]), pipe('hose', curved, 1), oval('pea', undefined, [2, 2], { along: 'hose', row: { n: 12 } })), ['The copies of pea overlap on their line. Take fewer of them, or make them smaller.']);

  const front = box('front', [0, 0], [4, 4], { deep: 4 });
  assert.deepEqual(said(front, box('rear', [2, 1], [4, 4], { back: 2 })), ['rear and front run into each other behind the cut: front goes back to where rear is. Give rear back: 4, move one, or make front less deep.']);
  assert.deepEqual(said(front, box('rear', [2, 1], [4, 4], { back: 4 })), []);
  assert.deepEqual(said(front, box('rear', [2, 1], [4, 4], { back: 4 }), box('last', [-1, 1], [4, 4], { back: 4.5 })).map((what) => what.split(':')[0]), ['last and rear run into each other behind the cut']);
  const post = pipe('post', [[0, -5], [0, 5]], 2);
  const rear = (back) => pipe('rear', [[-5, 0], [0, 0.4], [5, 0]], 2, { back });
  assert.deepEqual(said(post, rear([0, 0.5, 0])).map((what) => what.split(':')[0]), ['rear and post run into each other behind the cut']);
  assert.deepEqual(said(post, rear([0, 3, 0])), []);
  assert.deepEqual(said(front, pipe('rear', [[0, 0], [6, 3]], 1, { back: 2 })), [], 'a pipe that ends in a thing is joined to it');
  const land = box('land', [0, -1], [12, 2], { deep: 3 });
  assert.deepEqual(said(land, box('hut', [1, 2], [3, 4], { back: 5 })), ['hut stands in the air behind land: land goes back only 3, and hut begins 5 behind the cut. Give hut on: "land" and x instead of at, and land goes back as far as that needs.']);
  assert.deepEqual(said({ ...land, deep: undefined }, box('hut', undefined, [3, 4], { on: 'land', x: 1, back: 5 })), []);
});

test('each fault of a picture is named, with the place where it is and the way to put it right', () => {
  const good = () => ({
    id: 'tank',
    caption: 'A tank with a tap, cut open.',
    simplified: 'The wall is drawn thicker than it is.',
    guess: { q: 'The tap opens. What does {water} do?', options: ['It falls', 'It stays'], answer: 0, because: '{water} runs out of the tap.', after: 1 },
    parts: [
      box('tank', [0, 3], [10, 6], { name: 'Tank', tone: 'straw' }),
      hole('room', [0, 3.3], [8, 5], { in: 'tank' }),
      water('water', 'room', 0.9, { name: 'Water' }),
      { id: 'post', name: 'Post', shape: 'box', on: 'tank', x: -3, size: [1, 1], row: { n: 3, step: 3 }, tone: 'grey' },
    ],
    stages: [{ do: 'Open the tap', then: 'The water falls', change: { water: { level: 0.3 } } }],
  });
  assert.deepEqual([checkScene(good()).problems, checkScene(good()).notes], [[], []]);
  const HOSE = [[7, 3], [9, 4], [12, 3]];
  // Cells along a vessel, each with a nucleus: that belongs to the row of the cells, and has none of its own.
  const vessel = good();
  vessel.parts.push(pipe('hose', HOSE, 1.6), pipe('lumen', HOSE, 1.3, { in: 'hose', empty: true }), oval('cell', undefined, [0.9, 0.9], { along: 'lumen', row: { n: 3 } }), oval('core', undefined, [0.4, 0.4], { in: 'cell', tone: 'violet' }));
  assert.deepEqual(checkScene(vessel).problems, []);
  /** What each does to the good picture. */
  const part = (id, more) => (picture) => Object.assign(picture.parts.find((other) => other.id === id), more);
  const add = (...more) => (picture) => picture.parts.push(...more);
  const guess = (more) => (picture) => Object.assign(picture.guess, more);
  const stage = (more) => (picture) => Object.assign(picture.stages[0], more);
  const still = (picture) => {
    delete picture.stages;
    delete picture.guess.after;
  };
  const pump = { id: 'pump', name: 'Pump', shape: 'oval', at: [9, 5], size: [6, 6] };
  const problems = {
    // Words and numbers.
    'caption: is 160 letters long. At most 120.': (picture) => (picture.caption = 'A tank. '.repeat(20)),
    'caption: gives the answer away: the student reads it before the guess.': (picture) => (picture.caption = 'A tank with a tap: see how it falls.'),
    'parts[0] (tank).colour: there is no such field. Use tone.': part('tank', { colour: 'red' }),
    'parts[0] (tank).angle: there is no such field. Nothing turns in a picture. For what turns on a pivot use a rig.': part('tank', { angle: 30 }),
    'parts[0] (tank).shape: must be one of box, oval, path, pipe, fill, spring, arrow or line.': part('tank', { shape: 'cylinder' }),
    'parts[0] (tank).points: a box has none. It has size, corner, round, sides, deep, cut, along and go.': part('tank', { points: [[0, 0], [1, 1]] }),
    'parts[0] (tank).size: must be [width, height], both more than 0.': part('tank', { size: [10, 0] }),
    'parts[1] (room).in: there is no part "Barrel". The parts are tank, room, water and post.': part('room', { in: 'Barrel' }),
    'parts[1] (room).in: there is no part "TANK". Did you mean "tank"?': part('room', { in: 'TANK' }),
    'parts[1] (room).in: "post" comes later in the list. Put post before room.': part('room', { in: 'post' }),
    'parts[1] (room).about: is read near a part that has a name. Give it a name; or small, a name that shows only near.': part('room', { about: 'Here the water is.' }),
    'parts[2] (water).in: a fill must be in an empty part: it fills that space up to level.': part('water', { in: 'tank' }),
    'parts[3].id: "tank" is used twice.': part('post', { id: 'tank' }),
    'parts[3] (post).size: must be a [width, height] for each of the 3 copies, or [widths, heights] with 3 of each.': part('post', { size: [[1, 1], [1, 2]] }),
    'parts[3] (post).small: is for a part without a name. This one has a name.': part('post', { small: 'Pole' }),
    'parts[3] (post).tone: the list needs 3 values, one for each copy: the front row first, from left to right.': part('post', { tone: ['grey', 'red'] }),
    'parts: make 93 things with all their copies. At most 60: show fewer, and say so in simplified.': part('post', { row: { n: 30, step: 0.3, rows: 3 } }),
    'parts[3] (post).round: must be "standing" (round like a bottle), "lying" (round like a barrel on its side) or "all" (round on every side, like a bag).': part('post', { round: 'ball' }),
    'parts[3] (post).sides: must be 4, 6, 8, 10 or 12, and goes with round "standing" or "lying": so many flat sides instead of a true circle.': part('post', { sides: 4 }),
    'parts[3] (post).row: in a circle it is { n: how many all round, round: the part they stand round }, and nothing else.': part('post', { row: { n: 3, round: 'tank', step: 3 } }),
    'parts[3] (post).row.round: there is no part "wheel". The parts are tank, room, water and post.': part('post', { row: { n: 3, round: 'wheel' } }),
    'parts[4] (lid).row: nothing can be in lid, stand on it or go with it: it stands in a circle.': add(box('lid', undefined, [1, 1], { on: 'tank', x: 4, row: { n: 4, round: 'tank' } }), box('knob', undefined, [0.5, 0.5], { on: 'lid.1' })),
    'parts[3] (post).back: must be a number, 0 or more: how far behind the cut it begins.': part('post', { back: -1 }),
    'parts[1] (room).back: is for what stands behind the cut by itself. What is in something lies in the cut with it. Leave out one of the two.': part('room', { back: 1 }),
    'parts[4] (tap).back: must be a number, 0 or more: how far behind the cut it begins. Or a list with one for each point.': add(pipe('tap', [[6, 1], [8, 1]], 0.5, { back: [1, 2, 3] })),
    'parts[4] (drop).along: must be a pipe, an arrow or a line: tank is a box.': add(oval('drop', undefined, [1, 1], { along: 'tank' })),
    'parts[5] (drop).along: already says where it is, with go. Leave out at, x, on and under.': add(pipe('tap', [[6, 1], [9, 1]], 0.5), oval('drop', [7, 1], [1, 1], { along: 'tap' })),
    'parts[3] (post).go: is how far along a line it is. Say along which, with along.': part('post', { go: 0.5 }),
    'stages[0].first: there is no part "valve". The parts are tank, room, water and post.': stage({ first: ['valve'] }),
    'stages[0].lit: there is no "post.9". post has 3 copies: "post.1" is the first.': stage({ lit: 'post.9' }),
    'stages[0].change.post.points: a box has none. It has size, corner, round, sides, deep, cut, along and go.': stage({ change: { post: { points: [[0, 0], [1, 1]] } } }),
    'stages[0].change.leaf.points: must be a list of at least 3 points [x, y] round the outline.': (picture) => {
      picture.parts.push(path('leaf', [[7, 0], [9, 0], [8, 3]]));
      picture.stages[0].change.leaf = { points: [[7, 0], [9, 0]] };
    },
    'stages[0].change.water.size: a fill has none: it fills the space it is in, from its foot up to level.': stage({ change: { water: { size: [8, 2] } } }),
    'guess.after: is missing: which stage shows the answer, from 1 to 1? 0: the 3D itself shows it, before any stage.': (picture) => delete picture.guess.after,
    'guess.answer: must be the number of the right option, from 0 to 1.': guess({ options: ['It falls until it is as low as the tap is', 'It stays'], answer: 2 }),
    'guess: {room} has no name: only a part with a name has a letter.': guess({ q: 'What is {room} for?' }),
    'guess: {post.2}: a row has one letter for all of it, {post}. Say in words which one you mean.': guess({ q: 'What is {post.2} for?' }),
    'stages[0].then: has {water} in it, and only the guess has letters. Write the name itself.': stage({ then: '{water} falls' }),
    "guess: {water} is not there yet when the student guesses (hide, or level 0), so its letter isn't either. Say it in words: Water.": part('water', { level: 0 }),
    "parts[4] (hose).back: a pipe that goes back on its way stays whole: it can't be cut open or have something in it. Give one number for all of it, or leave out deep, cut and what is in it.": add(pipe('hose', HOSE, 1, { back: [0, 2, 0] }), oval('pea', [9, 4], [0.5, 0.5], { in: 'hose' })),
    'parts[5] (cog).back: is for what stands behind the cut by itself. In a circle each has its place round the middle line. Leave out one of the two.': add(box('hub', [10, 3], [2, 2], ROUND), box('cog', [12, 3], [0.6, 1], { back: 2, row: { n: 6, round: 'hub' } })),
    'parts[5] (pea).row: along a line it is { n: how many }, and nothing else: they lie evenly along it.': add(pipe('hose', HOSE, 1), oval('pea', undefined, [0.8, 0.8], { along: 'hose', row: { n: 2, step: 2 } })),
    'parts[5] (pea).along: must be the id of one part: it can go along one line only.': add(pipe('hose', HOSE, 1), oval('pea', undefined, [0.8, 0.8], { along: ['hose', 'room'] })),
    'parts[5] (pea).go: must be a number: how far along its line it is, 0 at the start, 0.5 half-way and 1 at the end. What goes past the end comes in again at the start.': add(pipe('hose', HOSE, 1), oval('pea', undefined, [0.8, 0.8], { along: 'hose', go: 50 })),
    'stages[0].change.post.go: is how far along a line it is. Say along which, with along.': stage({ change: { water: { level: 0.3 }, post: { go: 0.5 } } }),
    'stages[0].first: post does not change, come or go in this stage. What can move first: water.': stage({ first: ['post'] }),
    'stages[0].first: names everything that is new in this stage, so nothing is left to come after it. Leave first out, or name only what comes before the rest.': stage({ first: ['water'] }),
    'parts[4] (hut).deep: must be a number, more than 0.': add(box('hut', [9, 3], [2, 2], { deep: 0 })),
    'parts[4] (hose).sides: a pipe has none. It has points, wide, smooth, deep and cut.': add(pipe('hose', HOSE, 1, { sides: 4 })),
    'parts: 17 things are round on every side, with what is in them. At most 16: draw the small ones as ovals, and a cloud as one outline.': add(oval('ball', [8, 3], [1, 1], { round: 'all', row: { n: 17, step: 1.2 } })),
    // The drawing.
    'ball goes through the wall of room: ball is at x 3.5 to 5.5, y 2 to 4, room at x -4 to 4, y 0.8 to 5.8. Make it fit.': add(oval('ball', [4.5, 3], [2, 2], { in: 'room' })),
    'fish goes through the wall of room: fish is at x 2.8 to 4.4, y 1.6 to 2.4, room at x -4 to 4, y 0.8 to 5.8. Make it fit.': add(box('fish', [3.6, 2], [1.6, 0.8], { in: 'water' })),
    'stone is not in tank: stone is at x 8 to 10, y 0 to 2, tank at x -5 to 5, y 0 to 6. Move it, or leave out in.': add(box('stone', [9, 1], [2, 2], { in: 'tank' })),
    'stone lies inside tank: give stone in: "tank".': add(box('stone', [0, 0.4], [3, 0.6])),
    'The copies of post overlap: its step must be at least 1.': part('post', { row: { n: 3, step: 0.5 } }),
    'The rows of post overlap behind the page: they are 0.5 apart and need 1. Give it step: [3, 1].': part('post', { round: 'standing', row: { n: 3, step: [3, 0.5], rows: 2 } }),
    'cup.4 and cup.6 have no room in pan: pan is round, and behind the page narrower than in the cut. Take fewer in a row or fewer rows, a smaller step, or make pan larger.': add(
      box('pan', [20, 1], [10, 2], { round: 'standing' }),
      hole('cup', [16.5, 1.3], [2.4, 1.4], { in: 'pan', row: { n: 3, step: 3.5, rows: 2 } }),
    ),
    'post does not stand on tank: it is at x 8.5 to 9.5, and tank at x -5 to 5. Give it another x.': part('post', { x: 9, row: undefined }),
    'stages[0] changes nothing you can see. Change it more, or light up a part with lit.': stage({ change: { water: { level: 0.9 } } }),
    'post is never shown. Show it in a stage, or leave out hide.': part('post', { hide: true }),
    'ant is too small to see on a phone. Make it at least 0.5 long and 0.2 thick, or take its name away.': add(box('ant', [2, 7], [0.05, 0.05], { name: 'Ant' })),
    "coin can't be seen in 3D: pump is whole and round, and bulges out of the page before it. Give pump cut: true, or coin more room.": add(pump, box('coin', [9, 1.76], [2, 0.4], { name: 'Coin' })),
    "guess: {crust} can't be seen on the page when the student guesses, so its letter isn't there. Say it in words: Crust.": (picture) => {
      picture.parts.push(box('crust', [0, 0.81], [6, 0.02], { name: 'Crust', in: 'room' }));
      picture.guess.q = 'The tap opens. What does {crust} do?';
      picture.stages[0].change.crust = { at: [0, 1.3], size: [6, 1] };
    },
    "ant: its small name never shows. ant can't be seen near any part that has a name. Make it larger, move it next to one, or leave out small.": add(box('ant', [2, 6.1], [0.02, 0.02], { small: 'Ant' })),
  };
  const notes = {
    'egg.4 and egg.6 stand beside plate, in the air: plate is round, and behind the page narrower than in the cut. Take fewer in a row or fewer rows, a smaller step, or make plate larger.': add(
      box('plate', [10, 0.5], [8, 1], { round: 'standing' }),
      box('egg', undefined, [1, 1], { on: 'plate', x: 7.2, row: { n: 3, step: 2.8, rows: 2 } }),
    ),
    'A little too long, and taken all the same: caption (124 letters, at most 120).': (picture) => (picture.caption = `${'A tank. '.repeat(15)}Look`),
    'flow is there from the first page on without a name, and nobody can tell what it means. Give it one, or hide: true until a stage speaks of it.': add({ id: 'flow', shape: 'arrow', points: [[6, 1], [8, 1]] }),
    'The right answer is much longer than the others, and students pick the longest. Make them alike.': guess({ options: ['It falls until it is as low as the tap', 'It stays'] }),
    '"Wait" has no say: the student sees what happens there, but doesn\'t read why. One line each, if the picture doesn\'t tell it.': (picture) => picture.stages.push({ do: 'Wait', then: 'It runs dry', change: { water: { level: 0.1 } } }),
    'On a phone the word on post has no room and is left out. Make post larger or the word shorter, or give post a name instead.': part('post', { print: 'post office' }),
    'Up to the stage that shows the answer nothing moves, comes or goes: only colours or marks change. Show the answer by a place, a shape or a way; if a colour has to say it, name what it stands for on the part, with print.': stage({ change: { water: { tone: 'red' } } }),
    'Everything goes straight back, so the 3D itself shows nothing new. If a stage shows the answer, name it in guess.after; if not, a diagram does it better.': (picture) => {
      still(picture);
      part('post', { row: undefined })(picture);
    },
  };
  for (const [kind, cases] of Object.entries({ problems, notes }))
    for (const [words, harm] of Object.entries(cases)) {
      const picture = good();
      harm(picture);
      assert.deepEqual(checkScene(picture)[kind], [words]);
    }
});

// ---- Its look -------------------------------------------------------------------------------------------------------------
test('only look.js holds a colour of a picture', async () => {
  const scene = new URL('../src/scene/', import.meta.url);
  const code = (await readdir(scene)).filter((file) => file !== 'look.js').map((file) => new URL(file, scene));
  for (const file of [...code, new URL('../src/page/scene.js', import.meta.url)]) {
    const found = (await readFile(file, 'utf8')).match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\([\d.]/gi) ?? [];
    assert.deepEqual(found, [], String(file));
  }
  const css = await readFile(new URL('../src/page/lesson.html', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/^\s*(\.scene[^{}]*)\{([^{}]*)\}/gm)];
  assert.ok(rules.length > 20, `${rules.length} rules of a picture`);
  for (const [, selector, body] of rules) for (const [, colour] of body.matchAll(/(?:^|[;\s])(?:color|background|fill|stroke):\s*([^;]+)/g)) assert.match(colour.trim(), /^(var\(--scene-[a-z-]+\)|none)$/, selector);
});

test('the design system’s tables have the colours of look.js', async () => {
  const design = await readFile(new URL('../docs/design/system.md', import.meta.url), 'utf8');
  const { light, dark } = LOOKS;
  const rows = [
    ...Object.entries({ paper: [light.paper, dark.paper], ink: [light.ink, dark.ink], under: [light.under, dark.under], edge: [INK, INK], now: [NOW, NOW] }).map(([name, colours]) => [`--scene-${name}`, ...colours]),
    ...Object.entries(TONES).map(([tone, [colour, ink, grey]]) => [tone, colour, ink, grey ? `${Math.round(grey * 100)}%` : 'none']),
  ];
  for (const [name, ...cells] of rows) assert.ok(design.includes(`\n| \`${name}\` | ${cells.join(' | ').replace(/#\w+/g, (hex) => hex.toUpperCase())} |`), name);
});

test('the words on a picture can be read, in both looks and where they are lit', () => {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => {
    const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  for (const [name, { ink, paper }] of Object.entries(LOOKS)) assert.ok(contrast(ink, paper) >= 7, name);
  assert.ok(contrast(INK, NOW) >= 7);
});

test('a picture in a lesson has the ink, the yellow, the paper and the shadow of the website’s first screen', async (t) => {
  const [style, hero] = await Promise.all(['style.css', 'hero/hero.css'].map((file) => readFile(new URL(`../site/${file}`, import.meta.url), 'utf8').catch(() => null)));
  if (!hero) return t.skip('the drawn first screen (site/hero/) is not on this branch yet: once it is, this test reads its colours');
  const found = (text, where) => text.match(where)?.[1].toLowerCase();
  const website = {
    ink: found(style, /--ink: (#[0-9a-f]{6})/i),
    yellow: found(hero, /\.seam i \{[^}]*background: (#[0-9a-f]{6})/i), // the grip of the line
    paper: found(hero, /\.hero-card \{[^}]*background: (#[0-9a-f]{6})/i),
    shadow: found(hero, /\.hero-card \{[^}]*box-shadow: [^;}]*rgb\((\d+ \d+ \d+)/i),
  };
  const shadow = [1, 3, 5].map((i) => parseInt(LOOKS.light.shade.slice(i, i + 2), 16)).join(' ');
  assert.deepEqual({ ink: INK, yellow: NOW, paper: LOOKS.light.paper, shadow }, website);
});

// ---- As a block of a lesson ------------------------------------------------------------------------------------------------
test('what is said of a part does not give the verdict away: it can be read before the proof', () => {
  // The words that the verdict on each question is made of.
  const verdict = { lock: /block|stop|enough|edge/i, cone: /third|\b3\b|three times/i, geyser: /steam|kept|keep|liquid/i, 'plant-cell': /shrink|salt water|pull/i };
  const before = PICTURES.filter(([, picture]) => picture.guess.after > 0);
  assert.deepEqual(before.map(([name]) => name).sort(), Object.keys(verdict).sort());
  for (const [name, picture] of before) {
    const m = model(picture);
    const there = new Set(Array.from({ length: picture.guess.after }, (_, stage) => m.at(stage)).flatMap((pieces) => pieces.filter((piece) => !piece.hidden).map((piece) => piece.id)));
    for (const { id, name: called, small, about } of picture.parts) if (about && there.has(id)) assert.doesNotMatch(`${called ?? small}. ${about}`, verdict[name], `${name}, ${id}`);
  }
});

const BRIEF = { topic: 'Locks', sources: [{ id: 1, title: 'A book on locks', url: 'https://example.com/locks', kind: 'book' }], references: [], safety: [] };
const lessonWith = (picture, more = {}) => ({ topic: 'Locks', level: 'beginner', goal: 'Say what a key does.', blocks: [{ id: 'words', type: 'note', title: 'A lock', text: 'It has pins.', sources: [1] }, { id: 'lock', type: 'scene', title: 'What the key does', picture, sources: [1], ...more }] });
const LOCK = PICTURES.find(([name]) => name === 'lock')[1];

test('the six pictures pass the check, and a lesson may hold them', () => {
  for (const [name, picture] of PICTURES) {
    const { problems, notes } = checkScene(picture);
    assert.deepEqual([problems, notes], [[], []], name);
    assert.deepEqual(checkLesson(lessonWith(picture), { brief: BRIEF }), [], name);
  }
});

test('a ready-made picture may have more parts than one from a chat: the page shows it, and a chat that sends one like it is told', () => {
  const crowd = (n) => ({ ...LOCK, parts: [...LOCK.parts, ...Array.from({ length: n - LOCK.parts.length }, (_, i) => box(`dot${i}`, [i % 20, 40 + 2 * Math.floor(i / 20)], [1, 1]))] });
  const stock = crowd(STOCK.parts);
  assert.ok(STOCK.parts > LIMITS.parts);
  assert.equal(checkScene(stock, { wordsOnly: true, stock: true }).problems.length, 0);
  assert.ok(checkScene(stock, { wordsOnly: true }).problems.some((line) => line.startsWith('parts')));
  assert.ok(checkLesson(lessonWith(stock), { brief: BRIEF }).some((line) => line.startsWith('blocks[1].picture: parts')));
  assert.equal(readLesson(lessonWith(stock), { brief: BRIEF }).lesson.blocks.length, 2);
  assert.equal(readLesson(lessonWith(crowd(STOCK.parts + 1)), { brief: BRIEF }).lesson.blocks.length, 1);
});

test('what is wrong with a picture is said as its own check says it, and a lesson that is read leaves it out and keeps the rest', () => {
  const part = (id, more) => ({ ...LOCK, parts: LOCK.parts.map((p) => (p.id === id ? { ...p, ...more } : p)) });
  const wrong = {
    'another version': { ...LOCK, v: 2 },
    'no picture': undefined,
    'no parts': { ...LOCK, parts: undefined },
    'a row of a million': part('shaft', { row: { n: 1e6, step: 2 } }),
    'a size made of words': part('body', { size: ['wide', 'high'] }),
    'a part in one that is not there': part('plug', { in: 'house' }),
  };
  for (const [what, picture] of Object.entries(wrong)) {
    const said = checkLesson(lessonWith(picture), { brief: BRIEF });
    assert.ok(said.length > 0, what);
    assert.ok(said.every((line) => line.startsWith('blocks[1].picture')), `${what}: ${said.join(' | ')}`);
    if (picture?.v === 1) assert.deepEqual(said, checkScene(picture, { wordsOnly: true }).problems.map((line) => `blocks[1].picture: ${line}`), what);
    assert.deepEqual(readLesson(lessonWith(picture), { brief: BRIEF }).lesson.blocks.map((b) => b.id), ['words'], what);
  }
  const untitled = checkLesson(lessonWith(LOCK, { title: undefined }), { brief: BRIEF });
  assert.ok(untitled.length === 1 && untitled[0].startsWith('blocks[1].title'), untitled.join(' | '));
  assert.equal(readLesson(lessonWith(LOCK), { brief: BRIEF }).lesson.blocks[1].picture.guess.q, LOCK.guess.q);
});
