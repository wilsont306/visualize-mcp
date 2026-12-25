// node model.mjs : where things are after a stage, how deep they are, and which are cut open: each rule on a small picture.
import { model } from '../src/scene/model.js';
const box = (id, at, size, more = {}) => ({ id, shape: 'box', at, size, ...more });
const path = (id, points, more = {}) => ({ id, shape: 'path', points, ...more });
const oval = (id, at, size, more = {}) => ({ id, shape: 'oval', at, size, ...more });
const hole = (id, at, size, more = {}) => box(id, at, size, { empty: true, ...more });
const water = (id, room, level, more = {}) => ({ id, shape: 'fill', in: room, level, tone: 'blue', ...more });
const tank = [box('tank', [0, 5], [12, 10]), hole('room', [0, 5.5], [10, 9], { in: 'tank' }), water('sea', 'room', 0.5)]; // the water stands from 1 to 5.5

/** The picture after all its stages, in the author's own numbers: id -> { x, y (its middle), foot, top, left, right, far, back, cut, way, hidden }. */
function seen(parts, ...changes) {
  const m = model({ id: 'x', caption: '', guess: {}, parts, stages: changes.map((c) => (c.change || c.show || c.hide ? c : { change: c })) });
  const u = (v) => +(v / m.scene.unit).toFixed(3);
  return Object.fromEntries(m.at(m.count).map((g) => [g.key, { x: u(g.cx), y: u(g.cy), foot: u(g.b[1]), top: u(g.b[3]), left: u(g.b[0]), right: u(g.b[2]), far: g.far && u(g.far), back: u(g.back), cut: Boolean(g.cut), way: g.way, hidden: g.hidden, axis: g.axis && u(g.axis) }]));
}
const ship = [[-2, 5], [2, 5], [2.5, 7], [-2.5, 7]];
const house = [box('house', [0, 5], [12, 10]), hole('hall', [0, 5], [10, 8], { in: 'house' })]; // its floor is at 1, its ceiling at 9
const cells = [box('block', [0, 5], [16, 10]), hole('cell', [-4, 5], [3, 8], { in: 'block', row: { n: 3, step: 4 } })];
const posts = [box('ground', [0, 0], [30, 2]), box('post', undefined, [1, 4], { on: 'ground', x: -4, row: { n: 3, step: 4 } })];

const tray = box('tray', [0, 2], [16, 4]);
const cups = hole('cup', [-5, 2.5], [3.8, 3], { in: 'tray', row: { n: 3, step: 5, rows: 3 } });
const pots = (more) => [box('pot', [-4, 3], [3, 4], { round: 'standing', row: { n: 3, step: 4, rows: 2 }, ...more }), hole('inside', [-4, 3.3], [2.4, 3.4], { in: 'pot', row: { n: 3, step: 4, rows: 2 } })];

// name: [what is true, what it should be]
const cases = {
  // ---- What goes with what
  'a part drawn with points goes where a stage puts its middle': [seen([...tank, path('ship', ship, { in: 'sea' })], { ship: { at: [1, 6] } }).ship, { x: 1, y: 6 }],
  'and sideways with x alone': [seen([...tank, path('ship', ship, { in: 'sea' })], { ship: { x: 2 } }).ship, { x: 2, y: 6 }],
  'what sticks out of the water rises with it': [seen([...tank, path('ship', ship, { in: 'sea' })], { sea: { level: 0.7 } }).ship, { foot: 6.8 }],
  'a stone on the ground does not': [seen([...tank, box('stone', [3, 4], [1, 6], { in: 'sea' })], { sea: { level: 0.7 } }).stone, { foot: 1 }],
  'a pipe does not': [seen([...tank, { id: 'straw', shape: 'pipe', points: [[0, 3], [0, 12]], wide: 0.5, in: 'sea' }], { sea: { level: 0.2 } }).straw, { foot: 3 }],
  'what is under water does not': [seen([...tank, box('fish', [0, 3], [2, 1], { in: 'sea' })], { sea: { level: 0.9 } }).fish, { y: 3 }],
  'what is in a thing goes along with it': [seen([box('car', [0, 0], [6, 3]), hole('seat', [1, 0], [2, 2], { in: 'car' }), box('man', [1, 0], [1, 1], { in: 'seat' })], { car: { at: [5, 1] } }).man, { x: 6, y: 1 }],
  'but not when that only grows or shrinks at one end': [seen([box('wax', [0, 5], [4, 10]), box('wick', [0, 4], [0.4, 6], { in: 'wax' })], { wax: { at: [0, 4], size: [4, 8] } }).wick, { y: 4 }],
  'what would be left in the air goes with the end it was at': [seen([box('wax', [0, 5], [4, 10], { round: 'standing' }), hole('pool', [0, 9.5], [3, 1], { in: 'wax' }), water('melt', 'pool', 1)], { wax: { at: [0, 3], size: [4, 6] } }).melt, { foot: 5, top: 6 }],
  'a well stays, and gets less deep': [seen([box('rock', [0, 5], [14, 10]), hole('well', [0, 6], [2, 8], { in: 'rock' })], { rock: { at: [0, 4], size: [14, 8] } }).well, { foot: 2 }],
  'a lamp in a house hangs from the ceiling': [seen([box('house', [0, 5], [12, 10]), hole('hall', [0, 5], [10, 8], { in: 'house' }), box('lamp', undefined, [1, 2], { in: 'hall', under: 'house' })]).lamp, { top: 9 }],
  'and below the house without a word about its room': [seen([box('house', [0, 5], [12, 10]), hole('hall', [0, 5], [10, 8], { in: 'house' }), box('lamp', undefined, [1, 2], { under: 'house' })]).lamp, { top: 0 }],
  'a table on the floor of its room': [seen([box('house', [0, 5], [12, 10]), hole('hall', [0, 5], [10, 8], { in: 'house' }), box('table', undefined, [3, 2], { in: 'hall', on: 'house' })]).table, { foot: 1 }],
  'a pillar from floor to ceiling': [seen([box('house', [0, 5], [12, 10]), hole('hall', [0, 5], [10, 8], { in: 'house' }), box('pillar', undefined, [1, 1], { in: 'hall', on: 'house', under: 'house', x: 2 })]).pillar, { foot: 1, top: 9 }],
  'what stands on a thing goes up with it': [seen([box('lift', [0, 0], [4, 1]), box('box', undefined, [1, 1], { on: 'lift', x: 1 })], { lift: { at: [0, 5] } }).box, { x: 1, foot: 5.5 }],
  'a place of its own lets go of that': [seen([box('lift', [0, 0], [4, 1]), box('box', undefined, [1, 1], { on: 'lift', x: 1 })], { box: { at: [9, 9] } }).box, { x: 9, y: 9 }],
  'with: goes along, wherever it is': [seen([box('rod', [0, 0], [1, 6]), box('head', [8, 8], [1, 1], { with: 'rod' })], { rod: { at: [2, -1] } }).head, { x: 10, y: 7 }],
  'x after at leaves the height as it was': [seen([box('a', [0, 0], [9, 1]), box('b', [0, 5], [1, 1])], { b: { at: [0, 7] } }, { b: { x: 3 } }).b, { x: 3, y: 7 }],
  'what is in something hidden is hidden': [seen([box('car', [0, 0], [6, 3]), box('man', [1, 0], [1, 1], { in: 'car' })], { hide: 'car' }).man, { hidden: true }],
  // ---- How far back
  'a dyke goes as far back as its ground': [seen([box('ground', [0, 0], [30, 4], { deep: 10 }), path('dyke', [[-6, 2], [0, 7], [6, 2]], { on: 'ground' })]).dyke, { far: 10 }],
  'a child on a lawn is no wall': [seen([box('lawn', [0, 0], [30, 4], { deep: 10 }), box('child', undefined, [1.6, 5], { on: 'lawn', x: 3 })]).child, { far: 1.6 }],
  'nor is a house, with its walls and its roof': [seen([box('ground', [0, 0], [30, 4], { deep: 10 }), box('left', undefined, [0.4, 3], { on: 'ground', x: -2 }), box('right', undefined, [0.4, 3], { on: 'ground', x: 2 }), path('roof', [[-2.4, 5], [0, 6], [2.4, 5]], { on: ['left', 'right'] })]).left, { far: 4.8 }],
  'a lamp in a room': [seen([box('house', [0, 5], [12, 10], { deep: 10 }), hole('hall', [0, 5], [10, 8], { in: 'house' }), box('lamp', undefined, [1, 2], { in: 'hall', under: 'house' })]).lamp, { far: 1 }],
  'a door shuts all of its passage': [seen([box('rock', [0, 5], [12, 10], { deep: 10 }), hole('way', [0, 5], [10, 3], { in: 'rock' }), box('door', [0, 5], [0.5, 3], { in: 'way' })]).door, { far: 9 }],
  'a sewer goes on under the street': [seen([box('street', [0, 0], [30, 8], { deep: 10 }), box('sewer', [0, 0], [2, 2], { in: 'street' })]).sewer, { far: 10 }],
  // ---- Rows
  'a row that stands on a row: one on each': [seen([box('ground', [0, 0], [30, 4]), box('low', undefined, [1, 2], { on: 'ground', row: { n: 3, step: 4 } }), box('high', undefined, [1, 1], { on: 'low', row: { n: 3, step: 4 } })])['high.3'], { x: 4, foot: 4 }],
  'one beam on a row of posts stays one': [seen([box('ground', [0, 0], [30, 4]), box('post', undefined, [1, 2], { on: 'ground', row: { n: 3, step: 4 } }), box('beam', [0, 4.5], [10, 1], { on: 'post' })]).beam, { x: 0, foot: 4 }],
  'on a room is on its floor': [seen([...house, box('table', undefined, [3, 2], { on: 'hall' })]).table, { foot: 1, top: 3 }],
  'under a room is from its ceiling': [seen([...house, box('lamp', undefined, [1, 2], { under: 'hall' })]).lamp, { top: 9 }],
  'from a room\'s floor to its ceiling': [seen([...house, box('pillar', undefined, [1, 1], { on: 'hall', under: 'hall', x: 2 })]).pillar, { foot: 1, top: 9 }],
  'what is wider than the hole lies on its rim': [seen([box('jar', [0, 5], [6, 10]), hole('inside', [0, 5.5], [4, 9], { in: 'jar' }), box('lid', undefined, [6, 1], { on: 'inside' })]).lid, { foot: 10 }],
  'a shaft on a room goes up from it': [seen([box('rock', [0, 10], [12, 20]), hole('hall', [0, 5], [10, 8], { in: 'rock' }), hole('shaft', undefined, [1, 11], { in: 'rock', on: 'hall' })]).shaft, { foot: 9, top: 20 }],
  // ---- Rows. "b.2" is the second, wherever the how-to says that an id stands
  'a liquid in a row of rooms is in each of them': [seen([...cells, water('ink', 'cell', [0.2, 0.5, 1])])['ink.3'], { x: 4, foot: 1, top: 9 }],
  'so is a thing without a place': [seen([...cells, box('ball', undefined, [1, 1], { in: 'cell' })])['ball.3'], { x: 4, foot: 1 }],
  'and one on the floor of the row': [seen([...cells, box('ball', undefined, [1, 1], { in: 'cell', on: 'cell' })])['ball.2'], { x: 0, foot: 1 }],
  'a thing with a place of its own is in one room': [seen([...cells, box('ball', [4, 2], [1, 1], { in: 'cell' })]).ball, { x: 4, y: 2 }],
  'a row in a row of rooms: one in each': [seen([...cells, box('ball', [-4, 2], [1, 1], { in: 'cell', row: { n: 3, step: 4 } })], { hide: 'cell.2' })['ball.2'], { x: 0, hidden: true }],
  'in one room by its name': [seen([...cells, box('ball', undefined, [1, 1], { in: 'cell.3' })]).ball, { x: 4, foot: 1 }],
  'on one post by its name': [seen([...posts, box('bird', undefined, [1, 1], { on: 'post.3' })]).bird, { x: 4, foot: 5 }],
  'with one post by its name, and one post changed': [seen([...posts, box('bird', [0, 9], [1, 1], { with: 'post.2' })], { 'post.2': { at: [0, 5] } }).bird, { x: 0, y: 11 }],
  'the others stay': [seen(posts, { 'post.2': { at: [0, 5] } })['post.3'], { x: 4, foot: 1 }],
  'one post shown by its name': [seen([posts[0], { ...posts[1], hide: true }], { show: 'post.2' })['post.2'], { hidden: false }],
  'and the others not': [seen([posts[0], { ...posts[1], hide: true }], { show: 'post.2' })['post.3'], { hidden: true }],
  'a size for each: one width, three heights': [seen([posts[0], { ...posts[1], size: [1, [2, 3, 4]] }])['post.3'], { foot: 1, top: 5, left: 3.5, right: 4.5 }],
  'a size for each: three widths and three heights': [seen([posts[0], { ...posts[1], size: [[1, 1, 2], [2, 3, 4]] }])['post.3'], { foot: 1, top: 5, left: 3, right: 5 }],
  'a size for each: three pairs': [seen([posts[0], { ...posts[1], size: [[1, 2], [1, 3], [2, 4]] }])['post.3'], { foot: 1, top: 5, left: 3, right: 5 }],
  'the front row comes first in a list': [seen([posts[0], { ...posts[1], row: { n: 2, step: 4, rows: 2 }, size: [1, [2, 3, 4, 5]] }])['post.3'], { x: -4, top: 5 }],
  // ---- The line that a round thing is round about
  'a doll taken out and set down beside the other has its own middle line': [seen([box('large', [0, 5], [6, 10], { round: 'standing' }), hole('room', [0, 5], [5, 9], { in: 'large' }), box('small', [0, 4], [4, 7], { in: 'room' })], { small: { at: [9, 4] } }).small, { way: 'stand', axis: 9 }],
  'so has what is in it': [seen([box('large', [0, 5], [6, 10], { round: 'standing' }), hole('room', [0, 5], [5, 9], { in: 'large' }), box('cup', [0, 4], [4, 7], { in: 'room' }), hole('inside', [0, 4.5], [3, 6], { in: 'cup' }), water('tea', 'inside', 0.5)], { cup: { at: [9, 4] } }).tea, { x: 9, axis: 9 }],
  'a ball that rolls aside in its can': [seen([...tank.map((p) => (p.id === 'tank' ? { ...p, round: 'standing' } : p)), oval('ball', [0, 3], [2, 2], { in: 'room' })], { ball: { at: [3, 3] } }).ball, { axis: 3 }],
  // ---- Liquids
  'a liquid stands up to its share of the height': [seen(tank).sea, { foot: 1, top: 5.5 }],
  'it does not stand higher than the walls': [seen([box('cup', [0, 5], [6, 10]), hole('room', [0, 7], [4, 12], { in: 'cup' }), water('sea', 'room', 1)]).sea, { foot: 1, top: 10 }],
  'nor run out where the space is open to a side': [seen([box('hill', [5, 5], [10, 10]), hole('way', [2, 5], [6, 2], { in: 'hill' }), water('sea', 'way', 1)]).sea, { left: 0, right: 5 }],
  // ---- How far back
  'the sea is as deep as the land beside it': [seen([box('land', [-5, 0], [10, 6], { deep: 7 }), box('sea', [3, 0], [6, 5])]).sea, { far: 7 }],
  'a house that stands alone is no long hall': [seen([box('hill', [0, 0], [20, 8], { deep: 9 }), box('house', [15, 0], [3, 3])]).house, { far: 3 }],
  'what is held is as deep as what holds it': [seen([box('hill', [0, 0], [20, 8], { deep: 9 }), box('coal', [2, 0], [6, 1], { in: 'hill' })]).coal, { far: 9 }],
  'what is in the middle of a round thing is round with it': [seen([box('can', [0, 0], [8, 9], { round: 'standing' }), hole('room', [0, 0], [6, 7], { in: 'can' })]).room, { way: 'stand' }],
  'a shaft from straight ground up through a round hill is round with the hill': [seen([box('ground', [0, -3], [20, 6], { deep: 12 }), path('hill', [[-6, 0], [0, 6], [6, 0]], { on: 'ground', round: 'standing' }), hole('vent', [0, 0], [1, 12], { in: ['ground', 'hill'] })]).vent, { way: 'stand', axis: 0 }],
  'but not beside the middle of it': [seen([box('ground', [0, -3], [20, 6], { deep: 12 }), path('hill', [[-6, 0], [0, 6], [6, 0]], { on: 'ground', round: 'standing' }), hole('vent', [3, 0], [1, 12], { in: ['ground', 'hill'] })]).vent, { way: 'back' }],
  'nor is the gap through two straight walls': [seen([box('foot', [0, 1], [6, 2], { deep: 12 }), box('wall', [0, 5], [6, 6], { deep: 12 }), hole('gap', [0, 4], [1, 8], { in: ['foot', 'wall'] })]).gap, { way: 'back', far: 12 * 0.9 }],
  'what sticks out of its side is as deep as it is thick': [seen([box('trunk', [0, 0], [8, 9], { round: 'standing' }), box('nail', [4, 0], [4, 0.5], { in: 'trunk' })]).nail, { far: 0.5 }],
  'an upright pipe is round about its line': [seen([{ id: 'pipe', shape: 'pipe', points: [[0, 0], [0, 9]], wide: 2 }, hole('bore', [0, 4.5], [1, 9], { in: 'pipe' })]).bore, { way: 'stand' }],
  // ---- Rows that go back
  'a block is as deep as the rows of holes in it need': [seen([tray, cups]).tray, { far: 15 }],
  'even where the author says less': [seen([{ ...tray, deep: 3 }, cups]).tray, { far: 15 }],
  'and as he says where they have room': [seen([{ ...tray, deep: 14 }, cups]).tray, { far: 14 }],
  'so is the floor that they stand on': [seen([box('floor', [0, 0], [30, 1]), box('post', undefined, [1, 4], { on: 'floor', x: -4, row: { n: 3, step: 8, rows: 3 } })]).floor, { far: 24 }],
  'and a house with rows in its hall': [seen([...house, box('post', [-3, 5], [1, 8], { in: 'hall', round: 'standing', row: { n: 3, step: 3, rows: 6 } })]).hall, { far: 18 }],
  'one in a cup of the second row is in the middle of that cup': [seen([tray, cups, oval('egg', undefined, [2, 2], { in: 'cup.4' })]).egg, { x: -5, back: 6.9 }],
  'a round cup has its middle in its row': [seen([tray, { ...cups, round: 'standing' }, oval('egg', undefined, [2, 2], { in: 'cup.4' })]).egg, { x: -5, back: 5 }],
  'what lies all behind the cut is whole': [seen([tray, { ...cups, round: 'standing' }, water('ink', 'cup', 0.5)])['ink.4'], { cut: false, back: 5 }],
  'so is a pot in a hall behind the first row': [seen([...house, ...pots({ in: 'hall' })])['pot.4'], { cut: false }],
  'of pots that stand free the second row is cut like the first': [seen(pots())['pot.4'], { cut: true }],
  // ---- Cut open or whole
  'what has something in it is cut open': [seen([oval('egg', [0, 0], [6, 8]), oval('yolk', [0, 0], [3, 3], { in: 'egg' })]).egg, { cut: true }],
  'what has nothing in it stays whole': [seen([oval('egg', [0, 0], [6, 8]), oval('yolk', [0, 0], [1.6, 1.6], { in: 'egg' })]).yolk, { cut: false }],
  'cut: true cuts it': [seen([oval('ball', [0, 0], [6, 6], { cut: true })]).ball, { cut: true }],
  'something large and round in the ground is cut with it': [seen([box('ground', [0, 0], [20, 10]), oval('core', [0, 0], [8, 8], { in: 'ground' })]).core, { cut: true }],
  'something small and round is not': [seen([box('ground', [0, 0], [20, 10]), oval('seed', [0, 0], [2, 2], { in: 'ground' })]).seed, { cut: false }],
  'nor what names the holder of the room': [seen([box('ground', [0, 0], [20, 10]), hole('cave', [0, 0], [12, 9], { in: 'ground' }), oval('ball', [0, 0], [8, 8], { in: 'ground' })]).ball, { cut: false }],
  'nor an egg in its cup': [seen([path('cup', [[-5, 6], [-4, 6], [-3, 1], [3, 1], [4, 6], [5, 6], [4, 0], [-4, 0]], { round: 'standing' }), oval('egg', [0, 5], [5, 7], { in: 'cup' })]).egg, { cut: false }],
  'nor what lies in a room': [seen([box('ground', [0, 0], [20, 10]), hole('cave', [0, 0], [12, 9], { in: 'ground' }), oval('ball', [0, 0], [8, 8], { in: 'cave' })]).ball, { cut: false }],
  'nor a rod that sticks out': [seen([box('wax', [0, 0], [6, 8], { round: 'standing' }), box('wick', [0, 1], [0.6, 8], { in: 'wax' })]).wick, { cut: false }],
  'a layer is cut with what it is in': [seen([box('trunk', [0, 0], [6, 8], { round: 'standing' }), box('core', [0, 0], [2, 8], { in: 'trunk' })]).core, { cut: true }],
  'a lid is cut with its pot': [seen([box('pot', [0, 0], [10, 8], { round: 'standing' }), hole('room', [0, 0.5], [8, 7], { in: 'pot' }), box('lid', [0, 4.5], [10, 1], { round: 'standing' })]).lid, { cut: true }],
  'a ring stays whole': [seen([box('ring', [0, 0], [8, 1], { round: 'standing' }), hole('eye', [0, 0], [4, 1], { in: 'ring' })]).ring, { cut: false }],
  'but not when its hole has a name': [seen([box('ring', [0, 0], [8, 1], { round: 'standing' }), hole('eye', [0, 0], [4, 1], { in: 'ring', name: 'Eye' })]).ring, { cut: true }],
  // ---- Drawn by hand
  'a round outline a little uneven is made even': [seen([path('vase', [[-3, 0], [3.1, 0], [4, 8], [-4.1, 8]], { round: 'standing' })]).vase, { left: -4.05, right: 4.05 }],
};
let good = 0;
for (const [name, [is, want]] of Object.entries(cases)) {
  const wrong = Object.entries(want).filter(([k, v]) => (typeof v === 'number' ? !(Math.abs(is[k] - v) < 0.06) : is[k] !== v));
  if (!wrong.length) good++;
  else console.log('WRONG:', name, '|', wrong.map(([k, v]) => `${k} is ${is[k]}, not ${v}`).join(', '));
}
console.log(good, 'of', Object.keys(cases).length, 'rules hold');
process.exitCode = good === Object.keys(cases).length ? 0 : 1;
