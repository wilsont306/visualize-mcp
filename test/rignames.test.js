// The names in the picture of a 3D model (src/page/rignames.js): each at a part that shows, on the part or beside it with a
// line, never on another name, from any side and all through the move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { poseAt, duration, partOrder } from '../src/engines/rig.js';
import { look, place, kinds } from '../src/page/rignames.js';

const rad = (d) => (d * Math.PI) / 180;
const [W, H] = [826, 360];
const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// The model as the page builds it, seen from yaw and pitch with all of it in the picture.
function sight(parts, { pose, yaw = 0.5, pitch = 0.35, dist = 9, clear = () => false } = {}) {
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
  spin.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(35, W / H, 0.01, 1000);
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const m = camera.matrixWorld.elements;
  const tall = Math.tan(rad(35 / 2));
  const axis = (k, by) => [m[k] * by, m[k + 1] * by, m[k + 2] * by];
  const seen = look({
    solids: parts.map((p) => ({ shape: p.shape, size: p.size, inverse: at.get(p.id).body.matrixWorld.clone().invert().elements, clear: clear(p.id) })),
    eye: [m[12], m[13], m[14]], ahead: axis(8, -1), right: axis(0, tall * camera.aspect), up: axis(4, tall), w: W, h: H,
  });
  // Where the middle of a part is in the picture.
  const middle = (id) => {
    const v = at.get(id).body.getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
  };
  return { seen, middle };
}
const words = (id) => id.replaceAll('-', ' ');
const sized = (lines) => lines.map((l) => ({ parts: l.parts, w: l.name.length * 6.6, h: 18 }));
const front = (seen, { x, y }) => seen.front[Math.min(seen.rows - 1, Math.floor(y / seen.dy)) * seen.cols + Math.min(seen.cols - 1, Math.floor(x / seen.dx))];
const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// What must hold of every picture: no name on another or over the edge, one with a line on the ground and its line from its
// part, one without a line on its part alone.
function sound(spots, seen, where) {
  spots.forEach((s, i) => {
    if (!s?.box) return;
    const { box, line, on } = s;
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= W && box.y + box.h <= H, `${where}: name ${i} is in the picture`);
    spots.forEach((o, k) => k > i && o?.box && assert.ok(!over(box, o.box), `${where}: names ${i} and ${k} are apart`));
    for (const [fx, fy] of [[0.05, 0.1], [0.5, 0.5], [0.95, 0.9]]) {
      const under = front(seen, { x: box.x + fx * box.w, y: box.y + fy * box.h });
      assert.equal(under, line ? -1 : on, `${where}: name ${i} is ${line ? 'on the ground' : 'on its part'}`);
    }
    if (line) assert.equal(front(seen, line[0]), on, `${where}: the line of name ${i} starts on its part`);
  });
}

// Two balls on a stick, and a bead behind the big one.
const PAIR = [
  { id: 'big-ball', shape: 'sphere', size: [2, 2, 2], tone: 'wood' },
  { id: 'stick', parent: 'big-ball', axis: 'x', at: [0, 0, 0], offset: [1.8, 0, 0], shape: 'cylinder', size: [0.15, 1.2, 0.15] },
  { id: 'small-ball', parent: 'big-ball', axis: 'x', at: [0, 0, 0], offset: [3, 0, 0], shape: 'sphere', size: [0.5, 0.5, 0.5], tone: 'blue' },
  { id: 'bead', parent: 'big-ball', axis: 'x', at: [0, 0, 0], offset: [0, 0, -1.6], shape: 'sphere', size: [0.4, 0.4, 0.4] },
];

test('a name stands on its part where it fits, beside it with a line where it does not, and a part behind another has none', () => {
  const { seen, middle } = sight(PAIR, { yaw: 0, pitch: 0 });
  const spots = place(sized(kinds(PAIR, (p) => words(p.id))), seen);
  sound(spots, seen, 'the pair');
  const [big, stick, small, bead] = spots;
  assert.equal(big.line, null);
  const m = middle('big-ball');
  assert.ok(Math.hypot(big.box.x + big.box.w / 2 - m.x, big.box.y + big.box.h / 2 - m.y) < 12, 'in the middle of its part');
  for (const [s, id] of [[stick, 'stick'], [small, 'small-ball']]) {
    assert.ok(s.line, `${id} is too small for its name`);
    assert.ok(Math.hypot(s.line[0].x - middle(id).x, s.line[0].y - middle(id).y) < 12, `its line comes from ${id}`);
    assert.ok(Math.hypot(s.line[0].x - s.line[1].x, s.line[0].y - s.line[1].y) < 60, 'and is short');
  }
  assert.equal(bead, null, 'the bead is behind the ball');
  // From the other side the bead is in front, and has its name.
  const back = sight(PAIR, { yaw: Math.PI, pitch: 0 });
  assert.ok(place(sized(kinds(PAIR, (p) => words(p.id))), back.seen)[3]?.box, 'from behind the bead has its name');
});

test('a faded part hides nothing that is not faded', () => {
  const lit = sight(PAIR, { yaw: 0, pitch: 0, clear: (id) => id !== 'bead' });
  const spots = place(sized(kinds(PAIR, (p) => words(p.id))), lit.seen);
  assert.ok(spots[3]?.box, 'the bead shows through the ball that is faded, and has its name');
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
