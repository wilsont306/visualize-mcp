// The names in the picture of a 3D model (src/page/rignames.js): each a tag at a part that shows, beside it with a line to it,
// never on the part itself or on another name, from any side and all through the move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { poseAt, duration, partOrder } from '../src/engines/rig.js';
import { look, place, kinds, hiders } from '../src/page/rignames.js';

const rad = (d) => (d * Math.PI) / 180;
const [W, H] = [826, 360];
const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// The model as the page builds it, seen from yaw and pitch with all of it in the picture.
function sight(parts, { pose, yaw = 0.5, pitch = 0.35, dist = 9, clear = () => false, through = () => false, size: [w, h] = [W, H], centre = [0, 0, 0], of } = {}) {
  const at = new Map();
  const spin = new THREE.Group();
  for (const p of partOrder({ parts })) {
    const g = new THREE.Group();
    g.position.fromArray(p.at ?? [0, 0, 0]);
    if (p.parent) g.quaternion.setFromAxisAngle(new THREE.Vector3(...AXIS[p.axis]), rad(pose?.joints[p.id] ?? 0));
    else if (pose) {
      g.position.add(new THREE.Vector3(...pose.move));
      g.rotation.set(...pose.turn.map(rad));
    }
    const body = new THREE.Object3D();
    body.position.fromArray(p.offset ?? [0, 0, 0]);
    g.add(body);
    (p.parent ? at.get(p.parent).g : spin).add(g);
    at.set(p.id, { g, body });
  }
  spin.position.set(...centre).negate();
  spin.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(35, w / h, 0.01, 1000);
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const m = camera.matrixWorld.elements;
  const tall = Math.tan(rad(35 / 2));
  const axis = (k, by) => [m[k] * by, m[k + 1] * by, m[k + 2] * by];
  const view = {
    solids: parts.map((p, i) => ({ ...(of ? { part: of[i] } : {}), through: through(p.id), shape: p.shape, size: p.size, inverse: at.get(p.id).body.matrixWorld.clone().invert().elements, clear: clear(p.id) })),
    eye: [m[12], m[13], m[14]], ahead: axis(8, -1), right: axis(0, tall * camera.aspect), up: axis(4, tall), w, h,
  };
  const seen = look(view);
  // Where the middle of a part is in the picture.
  const middle = (id) => {
    const v = at.get(id).body.getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  };
  return { seen, view, middle };
}
const words = (id) => id.replaceAll('-', ' ');
const sized = (lines) => lines.map((l) => ({ parts: l.parts, w: l.name.length * 6.6, h: 18 }));
const front = (seen, { x, y }) => seen.front[Math.min(seen.rows - 1, Math.floor(y / seen.dy)) * seen.cols + Math.min(seen.cols - 1, Math.floor(x / seen.dx))];
const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const turn = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
const meet = ([p, q], [r, s]) => turn(p, q, r) !== turn(p, q, s) && turn(r, s, p) !== turn(r, s, q);
// What must hold of every picture: no name closer than 4px to another or to the edge; each with a line from its part, and off that
// part; no line through a name, or longer than it may be; and no name at a part that hardly shows.
function sound(spots, seen, where) {
  const { w, h } = seen;
  spots.forEach((s, i) => {
    if (!s?.box) return;
    const { box, line, on } = s;
    const near = 4 - 1e-6;
    assert.ok(box.x >= near && box.y >= near && box.x + box.w <= w - near && box.y + box.h <= h - near, `${where}: name ${i} is in the picture`);
    const round = { x: box.x - near, y: box.y - near, w: box.w + 2 * near, h: box.h + 2 * near };
    const points = seen.middles[on] ? Math.max(1, seen.shown[on]) : seen.shown[on];
    assert.ok(points && points >= 0.2 * seen.all[on], `${where}: the part of name ${i} shows`);
    spots.forEach((o, k) => k !== i && o?.line && assert.ok([...Array(41).keys()].every((n) => !over({ x: o.line[0].x + ((o.line[1].x - o.line[0].x) * n) / 40, y: o.line[0].y + ((o.line[1].y - o.line[0].y) * n) / 40, w: 0, h: 0 }, box)), `${where}: the line of name ${k} is not over name ${i}`));
    assert.ok(line, `${where}: name ${i} has a line`);
    assert.ok(Math.hypot(line[0].x - line[1].x, line[0].y - line[1].y) <= 96 + 8 * Math.sqrt(points), `${where}: the line of name ${i} is short`);
    spots.forEach((o, k) => k > i && o?.box && assert.ok(!over(round, o.box), `${where}: names ${i} and ${k} are apart`));
    for (const [fx, fy] of [[0.05, 0.1], [0.5, 0.5], [0.95, 0.9]]) {
      const under = front(seen, { x: box.x + fx * box.w, y: box.y + fy * box.h });
      assert.notEqual(under, on, `${where}: name ${i} is off its part`);
    }
    // A part smaller than the grid can be between its points: its line starts at its middle then.
    const at = seen.middles[on];
    assert.ok(seen.shown[on] ? front(seen, line[0]) === on : Math.hypot(line[0].x - at.x, line[0].y - at.y) < 1, `${where}: the line of name ${i} starts on its part`);
  });
}

// Two balls on a stick, and a bead behind the big one.
const PAIR = [
  { id: 'big-ball', shape: 'sphere', size: [2, 2, 2], tone: 'wood' },
  { id: 'stick', parent: 'big-ball', axis: 'x', at: [0, 0, 0], offset: [1.8, 0, 0], shape: 'cylinder', size: [0.15, 1.2, 0.15] },
  { id: 'small-ball', parent: 'big-ball', axis: 'x', at: [0, 0, 0], offset: [3, 0, 0], shape: 'sphere', size: [0.5, 0.5, 0.5], tone: 'blue' },
  { id: 'bead', parent: 'big-ball', axis: 'x', at: [0, 0, 0], offset: [0, 0, -1.6], shape: 'sphere', size: [0.4, 0.4, 0.4] },
];

// Whether a tag lies on the paper, and over no part.
const onPaper = (seen, { x, y, w, h }) => [0.02, 0.25, 0.5, 0.75, 0.98].every((fx) => [0.1, 0.5, 0.9].every((fy) => front(seen, { x: x + fx * w, y: y + fy * h }) === -1));

test('a name is a tag beside its part, on the paper where there is room, with a short line to it; and a part behind another has none', () => {
  const { seen, middle } = sight(PAIR, { yaw: 0, pitch: 0 });
  const spots = place(sized(kinds(PAIR, (p) => words(p.id))), seen);
  sound(spots, seen, 'the pair');
  const [big, stick, small, bead] = spots;
  for (const [s, id, long] of [[big, 'big-ball', 110], [stick, 'stick', 60], [small, 'small-ball', 60]]) {
    assert.ok(onPaper(seen, s.box), `the name of ${id} is on the paper`);
    assert.ok(Math.hypot(s.line[0].x - middle(id).x, s.line[0].y - middle(id).y) < 12, `its line comes from ${id}`);
    assert.ok(Math.hypot(s.line[0].x - s.line[1].x, s.line[0].y - s.line[1].y) < long, 'and is short');
  }
  assert.equal(bead, null, 'the bead is behind the ball');
  // From the other side the bead is in front, and has its name.
  const back = sight(PAIR, { yaw: Math.PI, pitch: 0 });
  assert.ok(place(sized(kinds(PAIR, (p) => words(p.id))), back.seen)[3]?.box, 'from behind the bead has its name');
});

test('one name for parts of a kind goes to the one that shows, and a part that is nearly hidden has none', () => {
  // The first bead is behind the ball, the second beside it.
  const beads = [PAIR[0], { ...PAIR[3], id: 'bead-1' }, { ...PAIR[3], id: 'bead-2', offset: [0, 2, 0] }];
  const { seen, middle } = sight(beads, { yaw: 0, pitch: 0 });
  const spots = place(sized(kinds(beads, (p) => words(p.id))), seen);
  sound(spots, seen, 'the beads');
  assert.equal(spots.length, 2);
  assert.ok(Math.hypot(spots[1].line[0].x - middle('bead-2').x, spots[1].line[0].y - middle('bead-2').y) < 12, 'at the bead that shows');
  // As it turns, the name stays at the bead it was at while that shows, though another shows more of itself.
  const pair = [PAIR[0], { ...PAIR[3], id: 'bead-1', offset: [-2, 0, 0] }, { ...PAIR[3], id: 'bead-2', offset: [2, 0, 0] }];
  const [names, side] = [sized(kinds(pair, (p) => words(p.id))), (yaw) => sight(pair, { yaw, pitch: 0 }).seen];
  const [left, right] = [side(-0.9), side(0.9)];
  assert.notEqual(Math.sign(left.shown[1] - left.shown[2]), Math.sign(right.shown[1] - right.shown[2]), 'each is the larger one once');
  const first = place(names, left);
  assert.equal(place(names, right, [], first)[1].on, first[1].on);
  // A plate of which a strip looks out from behind the ball.
  const plate = [PAIR[0], { ...PAIR[3], id: 'plate', shape: 'box', size: [2, 1.2, 0.1], offset: [0.3, 0, -1.2] }];
  const strip = sight(plate, { yaw: 0, pitch: 0 }).seen;
  assert.ok(strip.shown[1] > 0 && strip.shown[1] < 0.2 * strip.all[1], `${strip.shown[1]} of ${strip.all[1]}`);
  assert.equal(place(sized(kinds(plate, (p) => words(p.id))), strip)[1], null);
});

test('with no paper near, a name lies over a part it does not speak of; on its own part only where it has to be there', () => {
  const wall = (wide) => [{ id: 'wall', shape: 'box', size: [wide, 5, 0.1] }, { ...PAIR[3], parent: 'wall', offset: [0, 0, 0.3] }];
  const [near, far] = [2.4, 4.6].map((wide) => {
    const { seen } = sight(wall(wide), { yaw: 0, pitch: 0 });
    const spots = place(sized(kinds(wall(wide), (p) => words(p.id))).slice(1), seen);
    sound(spots, seen, `a wall ${wide} wide`);
    return { box: spots[0].box, paper: onPaper(seen, spots[0].box) };
  });
  assert.ok(near.paper, 'beside a narrow wall it is on the paper');
  assert.ok(far.box && !far.paper, 'on a wide one it is on the wall');
  // The wall itself, so near that it fills the picture.
  const close = sight(wall(30).slice(0, 1), { yaw: 0, pitch: 0, dist: 3 }).seen;
  const [name] = sized(kinds(wall(30).slice(0, 1), (p) => words(p.id)));
  assert.equal(place([name], close)[0].box, null);
  assert.ok(place([{ ...name, must: true }], close)[0].box, 'one that has to be there is');
});

test('a name that has to be there is given to a part of which only a sliver shows, and finds its room before the others', () => {
  const plate = [PAIR[0], { ...PAIR[3], id: 'plate', shape: 'box', size: [2, 1.2, 0.1], offset: [0.3, 0, -1.2] }];
  const { seen } = sight(plate, { yaw: 0, pitch: 0 });
  const names = sized(kinds(plate, (p) => words(p.id)));
  assert.equal(place(names, seen)[1], null);
  assert.ok(place(names.map((n) => ({ ...n, must: true })), seen)[1].box);
  // Room for one tag alone: the last of three has to be there, so the two before it do without.
  const pair = sight(PAIR, { yaw: 0, pitch: 0 }).seen;
  const { box: its, line: [dot] } = place([sized(kinds(PAIR, (p) => words(p.id)))[2]], pair)[0];
  const [x0, y0] = [Math.min(its.x, dot.x) - 5, Math.min(its.y, dot.y) - 5];
  const room = { x: x0, y: y0, w: Math.max(its.x + its.w, dot.x) + 5 - x0, h: Math.max(its.y + its.h, dot.y) + 5 - y0 };
  const taken = [[0, 0, W, room.y], [0, room.y + room.h, W, H], [0, 0, room.x, H], [room.x + room.w, 0, W, H]].map(([x, y, w, h]) => ({ x, y, w, h }));
  const three = sized(kinds(PAIR, (p) => words(p.id))).slice(0, 3).map((n, i) => ({ ...n, must: i === 2 }));
  const spots = place(three, pair, taken);
  assert.ok(spots[2].box && !spots[0].box && !spots[1].box, JSON.stringify(spots.map((s) => s.box)));
});

test('the line of a part with letters on it starts near its edge, off what there is to read', () => {
  const { seen, middle } = sight(PAIR, { yaw: 0, pitch: 0 });
  const [name] = sized(kinds(PAIR, (p) => words(p.id)));
  const off = (more) => {
    const { line: [from] } = place([{ ...name, ...more }], seen)[0];
    assert.equal(front(seen, from), 0, 'it starts on the ball');
    return Math.hypot(from.x - middle('big-ball').x, from.y - middle('big-ball').y);
  };
  assert.ok(off({}) < 12);
  assert.ok(off({ aside: true }) > 40);
});

test('on a ball so small that the grid is coarser than it, the line still starts on the ball and off its letters', () => {
  const ball = [{ id: 'ball', shape: 'sphere', size: [0.8, 0.8, 0.8] }];
  const { seen, middle } = sight(ball, { yaw: 0, pitch: 0, size: [322, 276], dist: 13 });
  const round = (322 / 2 / (Math.tan(rad(35 / 2)) * (322 / 276))) * (0.4 / 13); // how many pixels it is from its middle to its edge
  const far = ({ x, y }) => Math.hypot(x - middle('ball').x, y - middle('ball').y);
  const { line: [from] } = place([{ parts: [0], w: 60, h: 18, must: true, aside: true }], seen, [], [], (_, at) => (far(at) < round ? 2 : 0))[0];
  assert.ok(far(from) > 0.3 * round && far(from) < round, `${far(from)} of ${round} pixels from its middle`);
});

test('a name lies on what one could read only where there is no other room, and not for letters behind something', () => {
  const wall = [{ id: 'wall', shape: 'box', size: [30, 5, 0.1] }, { ...PAIR[3], parent: 'wall', offset: [0, 0, 0.3] }];
  const { seen } = sight(wall, { yaw: 0, pitch: 0 });
  const [name] = sized(kinds(wall, (p) => words(p.id))).slice(1);
  const at = (letters, taken = []) => place([{ ...name, must: true }], seen, taken, [], undefined, letters)[0].box;
  const first = at([]);
  const letter = { part: 0, x: first.x + 4, y: first.y + 2, w: 12, h: 14 };
  const beside = at([letter]);
  assert.ok(over(first, letter) && beside && !over(beside, letter), JSON.stringify([first, beside]));
  assert.deepEqual(at([{ ...letter, part: 1 }]), first, 'letters of a part that is not in front there are not read');
  assert.ok(at([{ part: 0, x: 0, y: 0, w: W, h: H }]), 'it is there all the same where all of it is letters');
});

test('the line of a name goes round the letters of another part where there is a way, and may touch those of its own', () => {
  const wall = [{ id: 'wall', shape: 'box', size: [2.4, 5, 0.1] }, { ...PAIR[3], parent: 'wall', offset: [0, 0, 0.3] }];
  const { seen } = sight(wall, { yaw: 0, pitch: 0 });
  const [name] = sized(kinds(wall, (p) => words(p.id))).slice(1);
  const line = (letters) => place([{ ...name, must: true }], seen, [], [], undefined, letters)[0].line;
  const first = line([]);
  const [x, y] = ['x', 'y'].map((k) => first[0][k] + (first[1][k] - first[0][k]) * 0.6);
  const letter = { part: 0, x: x - 6, y: y - 6, w: 12, h: 12 };
  const goes = ([from, to]) => Array.from({ length: 101 }, (_, k) => k / 100).some((k) => over({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, w: 0, h: 0 }, letter));
  assert.ok(goes(first), JSON.stringify([first, letter]));
  assert.ok(!goes(line([letter])), JSON.stringify([line([letter]), letter]));
  assert.deepEqual(line([{ ...letter, part: 1 }]), first);
});

test('several boxes that stand in for one part are one part: it shows, is counted and is named as one', () => {
  // A ring of four boxes, with a ball in front of it.
  const side = (at, size) => ({ id: `side-${at}`, shape: 'box', size, offset: at });
  const four = [side([0, 1, 0], [2.4, 0.4, 0.4]), side([0, -1, 0], [2.4, 0.4, 0.4]), side([1, 0, 0], [0.4, 2.4, 0.4]), side([-1, 0, 0], [0.4, 2.4, 0.4])];
  const one = [four[0], ...four.slice(1).map((p) => ({ ...p, parent: four[0].id, axis: 'x', at: [0, 0, 0] })), { ...PAIR[3], parent: four[0].id, offset: [0, 0, 1] }];
  const { seen } = sight(one, { yaw: 0, pitch: 0, of: [0, 0, 0, 0, 1] });
  assert.equal(seen.shown.length, 2);
  assert.equal(seen.shown[0], seen.all[0], 'where two of its boxes lie on each other, a point counts once');
  const spots = place([{ parts: [0], w: 60, h: 18 }, { parts: [1], w: 60, h: 18 }], seen);
  sound(spots, seen, 'the ring');
  assert.ok(spots[0].box && spots[1].box);
});

test('the lines of a picture do not cross each other, end at one spot, or go through a name, from any side', () => {
  for (const [what, { parts }, centre, dist, size] of [['molecule', SWAP, [0.37, -0.56, -0.46], 9.07, [324, 219]], ['crane', CRANE, [1.4, 1.19, -1.41], 11.15, [571, 220]]]) {
    let crossed = 0;
    let joined = 0;
    for (let k = 0; k < 24; k++) {
      const { seen } = sight(parts, { yaw: (2 * Math.PI * k) / 24, centre, dist, size });
      const spots = place(sized(kinds(parts, (p) => words(p.id))), seen);
      sound(spots, seen, `${what}, side ${k}`);
      const lines = spots.flatMap((s) => (s?.line ? [s.line] : []));
      crossed += lines.filter((l, i) => lines.slice(i + 1).some((other) => meet(l, other))).length;
      joined += lines.filter(([, end], i) => lines.slice(i + 1).some(([, other]) => Math.hypot(end.x - other.x, end.y - other.y) < 12)).length;
    }
    assert.equal(crossed, 0, what);
    assert.equal(joined, 0, `${what}: ends`);
  }
});

test('a faded part hides nothing that is not faded', () => {
  const lit = sight(PAIR, { yaw: 0, pitch: 0, clear: (id) => id !== 'bead' });
  const spots = place(sized(kinds(PAIR, (p) => words(p.id))), lit.seen);
  assert.ok(spots[3]?.box, 'the bead shows through the ball that is faded, and has its name');
});

test('what leaves next to nothing of a named part free is to be seen through, and stays so a little longer; not what hides little, nor what must stay', () => {
  const block = { id: 'block', shape: 'box', size: [2, 2, 1] };
  // Seen straight from the front, a screen over so much of the block, and a post that only touches its edge.
  const before = (share, wide = 1500) => sight([block, { id: 'screen', parent: 'block', axis: 'y', at: [-1 + share, 0, 1], shape: 'box', size: [2 * share, 2, 0.1] }, { id: 'post', parent: 'block', axis: 'y', at: [1, 0, 0.9], shape: 'box', size: [0.1, 2, 0.1] }], { yaw: 0, pitch: 0, dist: 60, size: [wide, wide] }).view;
  assert.deepEqual([...hiders(before(0.95), [0])], [1], 'the screen, and not the post');
  assert.deepEqual([...hiders(before(0.4), [0])], []);
  assert.deepEqual([...hiders(before(0.77), [0])], [], 'not yet');
  assert.deepEqual([...hiders(before(0.77), [0], new Set(), new Set([1]))], [1], 'still, once it was');
  assert.deepEqual([...hiders(before(0.95), [0], new Set([1]))], [], 'one that must stay');
  assert.deepEqual([...hiders(before(0.95), [0, 1])], [], 'nor one that is named too');
  assert.deepEqual([...hiders(before(0.95, 6000), [0])], [], 'nor where the strip that is free is large enough for a line to end on');
});

test('a part that shows through what is before it has its name where it is, and a name’s line ends where one sees the part, or there is none', () => {
  const parts = [{ id: 'wall', shape: 'box', size: [3, 3, 0.2] }, { id: 'arrow', parent: 'wall', axis: 'y', at: [0.4, 0.2, -1], shape: 'box', size: [0.6, 0.6, 0.6] }];
  const name = { parts: [1], w: 60, h: 18, must: true };
  const where = { yaw: 0, pitch: 0 };
  assert.equal(place([name], sight(parts, where).seen)[0], null, 'behind the wall');
  const { seen, middle } = sight(parts, { ...where, through: (id) => id === 'arrow' });
  const [spot] = place([name], seen);
  const { x, y } = middle('arrow');
  assert.ok(Math.hypot(spot.line[0].x - x, spot.line[0].y - y) < 8, JSON.stringify([spot.line[0], { x, y }]));
  // Where half of it is under glass, the line ends on the other half; where all of it is, it ends on that all the same.
  const [bare] = place([name], seen, [], [], (part, p) => (p.x < x - 5 ? 2 : 1));
  assert.ok(bare.line[0].x < x - 5, JSON.stringify(bare.line[0]));
  assert.ok(place([name], seen, [], [], () => 1)[0].line);
  // The picture itself is asked whether the part is there: only its left half is.
  const [half] = place([name], seen, [], [], (part, p) => 2 * (part === 1 && p.x < x - 5));
  assert.ok(half.line[0].x < x - 5 && half.line[0].x > x - 30, JSON.stringify(half.line[0]));
  assert.equal(place([name], seen, [], [], () => 0)[0], null);
});

test('a name that means one place on its part has its line end there, or at the next best where that can’t be seen', () => {
  const { seen, middle } = sight([{ id: 'hand', shape: 'box', size: [4, 2, 1] }], { yaw: 0, pitch: 0 });
  const { x, y } = middle('hand');
  const thumb = { x: x + 70, y: y - 20 };
  const [spot] = place([{ parts: [0], w: 60, h: 18, at: [thumb] }], seen);
  assert.ok(Math.hypot(spot.line[0].x - thumb.x, spot.line[0].y - thumb.y) < 6, JSON.stringify([spot.line[0], thumb]));
  const finger = { x: x - 60, y };
  const [other] = place([{ parts: [0], w: 60, h: 18, at: [thumb, finger] }], seen, [], [], (part, p) => (p.x > x ? 1 : 2));
  assert.ok(Math.hypot(other.line[0].x - finger.x, other.line[0].y - finger.y) < 6, JSON.stringify([other.line[0], finger]));
});

test('names keep off what is taken, and there is none where there is no room', () => {
  const { seen } = sight(PAIR, { yaw: 0, pitch: 0 });
  const names = sized(kinds(PAIR, (p) => words(p.id)));
  const [, stick] = place(names, seen);
  const taken = [{ ...stick.box }];
  const moved = place(names, seen, taken);
  assert.ok(moved[1].box && !over(moved[1].box, taken[0]), 'it goes elsewhere');
  const none = place(names, seen, [{ x: 0, y: 0, w: W, h: H }]);
  assert.ok(none.every((s) => !s?.box), 'nowhere');
});

test('the names of the balisong are at its parts all through the move and from every side, and do not jump about as it plays', async () => {
  const file = JSON.parse(await readFile(new URL('../docs/examples/balisong-y2k.json', import.meta.url)));
  const rig = (file.lesson ?? file).blocks.find((b) => b.type === 'rig');
  const names = sized(kinds(rig.parts, (p) => words(p.id)));
  const size = Math.max(...rig.parts.flatMap((p) => p.size));
  const T = duration(rig);
  for (let turn = 0; turn < 12; turn++) {
    for (const pitch of [-0.8, 0.35, 1.2]) {
      const { seen } = sight(rig.parts, { pose: poseAt(rig, (T * turn) / 12), yaw: (2 * Math.PI * turn) / 12, pitch, dist: size * 6 });
      sound(place(names, seen), seen, `side ${turn}, ${pitch}`);
    }
  }
  let was = [];
  let jumps = 0;
  const frames = 200;
  for (let i = 0; i <= frames; i++) {
    const { seen } = sight(rig.parts, { pose: poseAt(rig, (T * i) / frames), dist: size * 6 });
    const now = place(names, seen, [], was);
    sound(now, seen, `frame ${i}`);
    now.forEach((s, k) => {
      const b = was[k];
      if (s?.box && b?.box && Math.hypot(s.box.x - s.heart.x - (b.box.x - b.heart.x), s.box.y - s.heart.y - (b.box.y - b.heart.y)) > 40) jumps += 1;
    });
    was = now;
  }
  assert.ok(jumps <= 12, `${jumps} times a name changed its side in ${frames} frames of ${names.length} names`);
});

test('parts of one kind are one line, and ones that say what they go with are for the key', () => {
  const parts = [
    { id: 'carbon', shape: 'sphere', tone: 'ink' },
    { id: 'bond-to-hydrogen', shape: 'cylinder', tone: 'ink' },
    { id: 'wheel-1', shape: 'cylinder', tone: 'metal' },
    { id: 'bond-to-methyl', shape: 'cylinder', tone: 'ink' },
    { id: 'wheel-2', shape: 'cylinder' },
    { id: 'wheel-3', shape: 'cylinder', tone: 'wood' },
    { id: 'bond-to-bromine', shape: 'box', tone: 'wood' },
  ];
  assert.deepEqual(kinds(parts, (p) => words(p.id)), [
    { name: 'carbon', parts: [0], tone: 'ink', many: false },
    { name: 'bond to hydrogen, methyl', parts: [1, 3], tone: 'ink', many: true },
    { name: 'wheel', parts: [2, 4], tone: 'metal', many: false },
    { name: 'wheel 3', parts: [5], tone: 'wood', many: false },
    { name: 'bond to bromine', parts: [6], tone: 'wood', many: false },
  ]);
});

test('parts of one kind that the lesson’s words tell apart keep their own names', () => {
  const parts = ['gear-a', 'gear-b', 'wheel-1', 'wheel-2', 'wheel-10'].map((id) => ({ id, shape: 'cylinder' }));
  const names = (said) => kinds(parts, (p) => words(p.id), said).map((l) => l.name);
  assert.deepEqual(names('Turn the gear, then wheel 100.'), ['gear', 'wheel']);
  assert.deepEqual(names('Turn Gear B by hand.'), ['gear a', 'gear b', 'wheel']);
  assert.deepEqual(names('[{"caption":"Wheel 1 turns."}]'), ['gear', 'wheel 1', 'wheel 2', 'wheel 10']);
});

// Three likely models, with the sizes and the camera the page gives them.
const ball = (id, r, offset, tone, more = {}) => ({ id, shape: 'sphere', size: [r, r, r], offset, tone, ...more });
const on = (parent, axis = 'z', at = [0, 0, 0]) => ({ parent, axis, at });
// A molecule: one group comes, another leaves, and three swing over.
const SWAP = {
  parts: [
    ball('carbon', 0.9, [0, 0, 0], 'ink'),
    ball('H', 0.6, [0, 0.514, 0.961], 'paper', on('carbon', 'y')),
    ball('CH3', 1, [0, 0.721, -1.349], 'metal', on('carbon', 'y')),
    ball('C2H5', 1.3, [0, -1.53, 0], 'skin', on('carbon')),
    ball('HO-', 1.05, [0, -60, 0], 'accent', on('carbon', 'z', [-1.43, 60, 0])),
    { id: 'new-bond', shape: 'box', size: [0.98, 0.2, 0.2], offset: [0.49, 0, 0], tone: 'accent', ...on('HO-', 'x', [0, -60, 0]) },
    ball('Br', 1.4, [0, -60, 0], 'wood', on('carbon', 'z', [1.94, 60, 0])),
    { id: 'old-bond', shape: 'box', size: [1.49, 0.2, 0.2], offset: [-0.745, 0, 0], tone: 'wood', ...on('Br', 'x', [0, -60, 0]) },
  ],
  keyframes: [
    { t: 0, joints: { C2H5: -19.471, H: -22.208, CH3: 22.208, 'HO-': -1.194, Br: 0 }, turn: [-12.847, 3.895, 6.701] },
    { t: 3, joints: { C2H5: 0, H: 0, CH3: 0, 'HO-': -0.573, Br: 0.477 } },
    { t: 9, joints: { C2H5: 5.841, H: 6.662, CH3: -6.662, 'HO-': -0.363, Br: 0.592 } },
    { t: 12, joints: { C2H5: 19.471, H: 22.208, CH3: -22.208, 'HO-': 0, Br: 1.194 } },
  ],
};
// A crane, with a thin cable and a small hook.
const CRANE = {
  parts: [
    { id: 'tracks', shape: 'box', size: [2, 0.4, 1.4], offset: [0, 0.2, 0], tone: 'ink' },
    { id: 'turntable', shape: 'cylinder', size: [1, 0.2, 1], offset: [0, 0.5, 0], tone: 'metal', ...on('tracks', 'y') },
    { id: 'cab', shape: 'box', size: [0.8, 0.8, 0.9], offset: [0.4, 1, 0], tone: 'accent', ...on('turntable') },
    { id: 'counterweight', shape: 'box', size: [0.5, 0.6, 1], offset: [-0.8, 0.9, 0], tone: 'ink', ...on('turntable') },
    { id: 'boom', shape: 'box', size: [3, 0.2, 0.2], offset: [1.5, 0, 0], tone: 'accent', ...on('turntable', 'z', [0.4, 1.5, 0]) },
    { id: 'cable', shape: 'cylinder', size: [0.05, 1.4, 0.05], offset: [3, -0.7, 0], tone: 'metal', ...on('boom') },
    { id: 'hook', shape: 'sphere', size: [0.2, 0.3, 0.2], offset: [3, -1.5, 0], tone: 'metal', ...on('boom') },
    { id: 'load', shape: 'box', size: [0.7, 0.5, 0.7], offset: [3, -1.95, 0], tone: 'wood', ...on('boom') },
  ],
  keyframes: [{ t: 0 }, { t: 2, joints: { boom: 30, turntable: 60 } }],
};
// The planets, the moon a dot among them.
const PLANETS = {
  parts: [
    ball('sun', 2, [0, 0, 0], 'accent'),
    ...[['mercury', 0.16, 1.4], ['venus', 0.28, 1.85], ['earth', 0.3, 2.4], ['moon', 0.1, 2.7], ['mars', 0.22, 3.1], ['jupiter', 0.8, 4], ['saturn', 0.66, 5.2], ['uranus', 0.45, 6.2], ['neptune', 0.45, 7]].map(([id, r, x]) => ball(id, r, [x, 0, 0], 'blue', on('sun', 'y'))),
  ],
  keyframes: [{ t: 0 }, { t: 3, joints: { mercury: 200, venus: 150, earth: 100, moon: 100, mars: 70, jupiter: 30, saturn: 20, uranus: 10, neptune: 6 } }],
};
// Plays it as the page does, at half speed and 60 pictures a second: how often a name hops (goes more than 14px from one
// picture to the next, while no part goes more than 5), and how often one comes or goes.
function played(rig, view) {
  const names = sized(kinds(rig.parts, (p) => words(p.id)));
  const frames = duration(rig) * 120;
  let [was, hops, blinks] = [[], 0, 0];
  for (let i = 0; i <= frames; i++) {
    const { seen } = sight(rig.parts, { pose: poseAt(rig, (duration(rig) * i) / frames), ...view });
    const spots = place(names, seen, [], was);
    if (i % 10 === 0) sound(spots, seen, `picture ${i}`);
    spots.forEach((s, k) => {
      if (i && Boolean(s?.box) !== Boolean(was[k]?.box)) blinks += 1;
      if (s?.box && was[k]?.box && Math.hypot(s.box.x - was[k].box.x, s.box.y - was[k].box.y) > 14) hops += 1;
    });
    was = spots;
  }
  return { hops, blinks };
}

test('as a move plays, a name keeps its place by its part, and does not come and go', () => {
  const sizes = { 1280: [830, 360], 717: [571, 220], 390: [324, 219] };
  for (const [what, rig, centre, dists, most] of [
    ['molecule', SWAP, [0.37, -0.56, -0.46], { 1280: 7.33, 717: 7.33, 390: 9.07 }, { hops: 4, blinks: 0 }],
    ['crane', CRANE, [1.4, 1.19, -1.41], { 717: 11.15, 390: 11.15 }, { hops: 7, blinks: 0 }],
    ['crane', CRANE, [1.4, 1.19, -1.41], { 1280: 11.15 }, { hops: 22, blinks: 0 }],
    ['planets', PLANETS, [2.72, 0, -1.03], { 1280: 8.16, 717: 7.6, 390: 11.16 }, { hops: 10, blinks: 6 }],
  ]) {
    for (const [width, dist] of Object.entries(dists)) {
      const { hops, blinks } = played(rig, { size: sizes[width], centre, dist });
      assert.ok(hops <= most.hops && blinks <= most.blinks, `${what} at ${width}: ${hops} hops, ${blinks} comings and goings`);
    }
  }
});

test('a name and its line keep off a part along which something runs, and off one that has a name of its own', () => {
  // A bead before two boards that fill the picture: its name lies on one of them.
  const boards = [
    { id: 'left', shape: 'box', size: [15, 8, 0.1] },
    { id: 'right', parent: 'left', axis: 'x', offset: [15, 0, 0], shape: 'box', size: [15, 8, 0.1] },
    { ...PAIR[3], parent: 'left', offset: [7.5, 0, 0.3] },
  ];
  const { seen } = sight(boards, { yaw: 0, pitch: 0, centre: [7.5, 0, 0] });
  const [bead] = sized(kinds(boards, (p) => words(p.id))).slice(2);
  const under = ({ box, line: [from, to] }) => {
    const points = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => [{ x: box.x + k * box.w, y: box.y + box.h / 2 }, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }]);
    return [...new Set(points.map((p) => front(seen, p)))].filter((part) => part !== 2);
  };
  const at = (busy, more = []) => place([{ ...bead, must: true }, ...more], seen, [], [], undefined, [], busy)[0];
  assert.deepEqual(under(at([0])), [1]);
  assert.deepEqual(under(at([1])), [0]);
  assert.deepEqual(under(at([], [{ parts: [0], w: 40, h: 18 }])), [1]);
  assert.deepEqual(under(at([], [{ parts: [1], w: 40, h: 18 }])), [0]);
});
