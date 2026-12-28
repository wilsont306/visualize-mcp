// The parts a 3D model is made of (src/page/rig/parts.js and what it takes from): each fills its box, is a closed solid with
// its faces outward and has no more triangles than a page can draw; gears mesh; a right hand is a right hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE; // as on the page
const { buildPart, buildLink, fineOf, pathOf, SHAPES } = await import('../src/page/rig/parts.js');
const { HAND_POSES, handSize } = await import('../src/page/rig/hand.js');
const { creased, skin } = await import('../src/page/rig/solids.js');
const { volume } = await import('../src/page/rig/shapes.js');
const { pitchRadius, halfTooth } = await import('../src/page/rig/machine.js');

// The kit without a screen: the same meshes, letters of a guessed width.
const kit = {
  eye: [0.5, 0.4],
  paint: (name, how = {}) => new THREE.MeshPhysicalMaterial({ name, opacity: how.clear ?? 1, transparent: how.clear < 1 }),
  solid(geometry, material, { line = 'line', crease } = {}) {
    const mesh = new THREE.Mesh(crease === undefined && geometry.userData.smooth ? geometry : creased(geometry, crease ?? 0.6), material);
    if (!line) return mesh;
    const edge = new THREE.Mesh(skin(geometry), new THREE.ShaderMaterial({ uniforms: {} }));
    edge.userData.line = true;
    mesh.userData.own = geometry;
    return mesh.add(edge);
  },
  print(words, height) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
    mesh.scale.set(height * (0.7 * words.length + 0.15), height * 1.3, 1);
    mesh.userData.print = words;
    return mesh;
  },
  inkOn: () => 'dark',
};

const KIND = { atom: 'C', hand: 'right open' };
const partOf = (shape, size, more) => ({ id: shape, shape, size, kind: KIND[shape], ...more });
const boxed = SHAPES.filter((s) => s !== 'tube');
// The solids of a part: no letters, no lines, and none of the leaves that only shine on glass.
function solidsOf(group) {
  const all = [];
  group.updateMatrixWorld(true);
  group.traverse((o) => o.isMesh && !o.userData.print && !o.userData.line && o.material.colorWrite && !(o.material.isMeshBasicMaterial) && all.push(o));
  return all;
}
const points = (mesh) => {
  const at = mesh.geometry.attributes.position;
  return Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld));
};
const boxOf = (group) => new THREE.Box3().setFromPoints(solidsOf(group).flatMap(points));
const triangles = (group) => solidsOf(group).reduce((n, { geometry: g }) => n + (g.index?.count ?? g.attributes.position.count) / 3, 0);

const SIZES = [[1, 1, 1], [4, 1, 1], [0.2, 3, 0.2], [2, 2, 0.3], [1.3, 0.4, 2.1], [0.02, 0.03, 0.01]];

test('every shape fills its box, whatever its size', () => {
  for (const shape of boxed) {
    for (const size of SIZES) {
      const box = boxOf(buildPart(partOf(shape, size), kit));
      size.forEach((v, i) => {
        const [low, high] = [box.min.getComponent(i), box.max.getComponent(i)];
        // a gear's box is the circle round its tips, and not every gear has a tooth at the very top
        const near = shape === 'gear' && i < 2 ? 0.03 * v : 2e-3 * v;
        assert.ok(Math.abs(low + v / 2) <= near && Math.abs(high - v / 2) <= near, `${shape} ${size}, side ${i}: ${low} to ${high}`);
      });
    }
  }
});

// The sheet of a letter is a little larger than the letter.
test('letters stay on their part', () => {
  for (const shape of ['box', 'cylinder', 'sphere', 'ring', 'gear', 'wheel', 'magnet', 'battery']) {
    for (const size of SIZES) {
      const group = buildPart(partOf(shape, size, { print: 'AB3' }), kit);
      group.updateMatrixWorld(true);
      let printed = 0;
      group.traverse((o) => {
        if (!o.userData.print) return;
        printed++;
        const box = new THREE.Box3().setFromPoints(points(o));
        size.forEach((v, i) => assert.ok(box.min.getComponent(i) >= -0.56 * v && box.max.getComponent(i) <= 0.56 * v, `${shape} ${size}: ${o.userData.print} from ${box.min.toArray()} to ${box.max.toArray()}`));
      });
      assert.ok(printed, shape);
    }
  }
});

const MORE = [
  ...[6, 7, 12, 24, 40, 80].map((n) => partOf('gear', [2, 2, 0.3], { n })),
  ...[1, 5, 12, 40, 60].flatMap((n) => [undefined, 'square'].map((kind) => partOf('coil', [1.5, 1, 0.8], { n, kind }))),
  partOf('coil', [3, 3, 0.1], { n: 20 }), partOf('coil', [3, 3, 0.1], { n: 20, kind: 'square' }),
  ...[2, 40].map((n) => partOf('spring', [1, 2, 1], { n })),
  ...[3, 36].map((n) => partOf('wheel', [2, 2, 0.3], { n })),
  partOf('bolt', [0.3, 4, 0.3]), partOf('bolt', [3, 0.5, 3]),
  ...[[0, 90], [150, 210], [200, 20], [-60, 60]].flatMap((arc) => [partOf('ring', [2, 2, 0.5], { arc }), partOf('magnet', [2, 2, 1], { arc }), partOf('magnet', [2, 2, 1], { arc, kind: 'S', hole: 0.3 })]),
  partOf('magnet', [1, 1, 1], { kind: 'N' }), partOf('ring', [2, 2, 1], { hole: 0.1 }), partOf('ring', [2, 2, 0.1], { hole: 0.95 }),
  partOf('bulb', [1, 1.7, 1], { tone: 'yellow' }), partOf('beaker', [1, 1.4, 1], { tone: 'blue' }),
  { id: 't', shape: 'tube', thick: 0.1, path: [[0, 0, 0], [1, 0, 0]] },
  { id: 't', shape: 'tube', thick: 0.1, path: [[0, 0, 0], [0, 2, 0], [1, 2, 0], [1, 0, 1], [0.2, 0, 0]] },
  { id: 't', shape: 'tube', thick: 0.02, path: Array.from({ length: 12 }, (_, i) => [Math.cos(i), i / 4, Math.sin(i)]) },
  ...HAND_POSES.flatMap((pose) => ['left', 'right'].map((side) => partOf('hand', [2, 1, 1.3], { kind: `${side} ${pose}` }))),
];

// Edges that have not one face on each of their two sides.
function openEdges(mesh) {
  const at = mesh.geometry.attributes.position;
  const far = new THREE.Box3().setFromBufferAttribute(at).getSize(new THREE.Vector3()).length();
  const known = new Map();
  const spot = (i) => {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round((v / far) * 2e5)).join();
    if (!known.has(key)) known.set(key, known.size);
    return known.get(key);
  };
  const of = mesh.geometry.index?.array ?? Array.from({ length: at.count }, (_, i) => i);
  const edges = new Map();
  for (let i = 0; i < of.length; i += 3) {
    const [a, b, c] = [spot(of[i]), spot(of[i + 1]), spot(of[i + 2])];
    if (a === b || b === c || a === c) continue;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const key = p < q ? `${p} ${q}` : `${q} ${p}`;
      edges.set(key, (edges.get(key) ?? 0) + (p < q ? 1 : -1));
    }
  }
  return [...edges.values()].filter(Boolean).length;
}

// How squarely one looks at a point of a print as the model opens: 1 from straight before it, 0 along the surface, below 0 from behind.
const EYE = new THREE.Vector3(Math.sin(0.5) * Math.cos(0.4), Math.sin(0.4), Math.cos(0.5) * Math.cos(0.4));
const printsOf = (group) => {
  const all = [];
  group.updateMatrixWorld(true);
  group.traverse((o) => o.userData.print && all.push(points(o)));
  return all;
};

test('a print on a round part has its middle where one looks as the model opens', () => {
  for (const shape of ['cylinder', 'sphere']) {
    for (const print of ['A', 'B2', 'PISTON']) {
      const [at] = printsOf(buildPart(partOf(shape, [1.2, 1.2, 1.2], { print }), kit));
      const turns = at.map((p) => Math.atan2(p.x, p.z) - 0.5).filter((turn) => Math.abs(turn) < 1);
      const [first, last] = [Math.min(...turns), Math.max(...turns)];
      assert.ok(Math.abs(first + last) < 0.02 && last - first < 1.7, `${shape} ${print}: from ${first} to ${last}`);
    }
  }
});

test('no letter on the round side of a magnet is cut by its edge as the model opens', () => {
  for (const [kind, arc] of [[undefined, [180, 360]], [undefined, [0, 180]], [undefined, [20, 340]], ['N', [145, 215]], ['S', [-35, 35]]]) {
    for (const at of printsOf(buildPart(partOf('magnet', [1.6, 1.6, 0.8], { kind, arc }), kit))) {
      const seen = at.filter((p) => Math.abs(p.z) < 0.399).map((p) => p.clone().setZ(0).normalize().dot(EYE));
      assert.ok(seen.every((v) => v > 0.3) || seen.every((v) => v < 0), `${kind} ${arc}: ${Math.min(...seen)} to ${Math.max(...seen)}`);
    }
  }
});

test('closed solids with their faces outward, no point missing, and not too many triangles', () => {
  for (const fine of [1, 0.5, 0.3]) for (const p of [...boxed.map((shape) => partOf(shape, [1, 1.4, 0.8])), ...MORE]) {
    if (fine < 1 && p.shape === 'hand') continue; // it is always the same
    const what = `${p.shape} ${p.kind ?? ''} n ${p.n} arc ${p.arc} fine ${fine}`;
    const group = buildPart(p, kit, fine);
    group.traverse((o) => {
      if (!o.isMesh) return;
      for (const name of ['position', 'normal']) for (const v of o.geometry.attributes[name]?.array ?? []) assert.ok(Number.isFinite(v), `${what}: a ${name} that is no number`);
    });
    for (const mesh of solidsOf(group)) {
      const flesh = mesh.material.vertexColors; // the skin of a hand ends in the sleeve
      if (!flesh) assert.equal(openEdges(mesh), 0, `${what}: open edges in ${mesh.material.name}`);
      assert.ok(volume(mesh.geometry) > 0, `${what}: ${mesh.material.name} is inside out`);
    }
    const most = p.shape === 'hand' ? 20000 : 8000;
    assert.ok(triangles(group) <= most, `${what}: ${triangles(group)} triangles`);
  }
});

test('a whole model has 150,000 triangles at most, whatever its forty parts are, and one of few parts is as fine as can be', () => {
  // All that is drawn of a part but its ink line and its letters.
  const all = (p, fine) => {
    let sum = 0;
    (p.between ? buildLink(p, kit, fine).group : buildPart(p, kit, fine)).traverse((o) => o.isMesh && !o.userData.line && !o.userData.print && (sum += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3));
    return sum;
  };
  const whole = (parts) => parts.reduce((sum, p) => sum + all(p, fineOf(parts)), 0);
  const some = (n, shape, more) => Array.from({ length: n }, () => partOf(shape, [1.6, 1.6, 1.2], more));
  const rich = [['gear', { n: 40 }], ['spring', { n: 14 }], ['coil', { n: 14 }], ['bolt'], ['battery'], ['magnet'], ['wheel'], ['pulley'], ['bulb'], ['beaker', { tone: 'blue' }], ['lens'], ['ring'], ['hand', { kind: 'right fist' }]];
  const mixed = [...rich, ...rich, ...rich].flatMap(([shape, more]) => some(1, shape, more)).concat({ id: 'x', shape: 'spring', between: ['a', 'b'], thick: 0.4 });
  assert.equal(mixed.length, 40);
  assert.ok(whole(mixed) <= 150000, `of every shape: ${whole(mixed)}`);
  for (const shape of boxed.filter((s) => s !== 'hand')) {
    const parts = some(40, shape, shape === 'gear' ? { n: 40 } : shape === 'beaker' ? { tone: 'blue' } : {});
    assert.ok(40 * all(parts[0], fineOf(parts)) <= 150000, `forty of ${shape}: ${40 * all(parts[0], fineOf(parts))}`);
  }
  // A bicycle's gears, or a motor: nothing is taken from them.
  assert.equal(fineOf([...some(4, 'gear', { n: 24 }), ...some(2, 'pulley'), ...some(1, 'wheel'), ...some(18, 'box'), ...some(1, 'hand')]), 1);
});

test('two gears of the same tooth size mesh where their pitch circles touch', () => {
  for (const [a, b] of [[6, 6], [6, 80], [8, 13], [12, 24], [17, 40], [30, 31]]) {
    const m = 0.1; // the module: size = m (n + 2)
    const apart = pitchRadius(m * (a + 2), a) + pitchRadius(m * (b + 2), b);
    assert.ok(Math.abs(apart - (m * (a + b)) / 2) < 1e-9);
    const inside = (n, x, y) => { // how deep a point lies in a gear with a tooth at +x, in its own frame
      const r = Math.hypot(x, y) / m;
      if (r > n / 2 + 1) return false;
      if (r < n / 2 - 1.25) return true;
      const pitch = (2 * Math.PI) / n;
      const off = Math.atan2(y, x) / pitch;
      return Math.abs(off - Math.round(off)) * pitch < halfTooth(r, n) - 1e-3;
    };
    for (let step = 0; step < 12; step++) {
      const turnA = ((2 * Math.PI) / a) * (step / 12);
      const turnB = (Math.PI / b) * (b % 2 ? 0 : 1) - (turnA * a) / b; // the other one at +x: half a tooth on where its teeth are even
      let both = 0;
      let touch = Infinity;
      for (let i = 0; i < 90; i++) {
        for (let j = 0; j < 90; j++) {
          const x = pitchRadius(m * (a + 2), a) + (i / 89 - 0.5) * 2.4 * m;
          const y = (j / 89 - 0.5) * 6 * m;
          const inA = inside(a, x * Math.cos(turnA) + y * Math.sin(turnA), -x * Math.sin(turnA) + y * Math.cos(turnA));
          const [u, v] = [x - apart, y];
          const inB = inside(b, u * Math.cos(turnB) + v * Math.sin(turnB), -u * Math.sin(turnB) + v * Math.cos(turnB));
          if (inA && inB) both++;
          if (inA || inB) touch = Math.min(touch, 1);
        }
      }
      assert.equal(both, 0, `${a} and ${b} teeth, step ${step}: they run into each other`);
      assert.equal(touch, 1);
    }
  }
});

test('a right hand is a right hand, a left hand is its mirror image', () => {
  for (const pose of HAND_POSES) {
    for (const side of ['right', 'left']) {
      const group = buildPart(partOf('hand', [4, 1.5, 2.5], { kind: `${side} ${pose}` }), kit);
      const meshes = solidsOf(group);
      const nails = meshes.find((m) => m.material.name === 'nail');
      const flesh = meshes.find((m) => m.material.vertexColors);
      const sleeve = meshes.find((m) => m.material.name === 'cuff');
      const middle = (m) => new THREE.Box3().setFromPoints(points(m)).getCenter(new THREE.Vector3());
      const fingers = middle(flesh).sub(middle(sleeve)).setY(0).setZ(0).normalize(); // from the arm to the fingers
      assert.ok(fingers.x > 0.9, `${side} ${pose}: fingers along +x`);
      if (['open', 'flat'].includes(pose)) {
        const skinAt = points(flesh);
        // of the two that stand out most to the sides the thumb is the one nearer to the arm
        const [one, other] = [1, -1].map((z) => skinAt.reduce((far, p) => (p.z * z > far.z * z ? p : far)));
        const thumb = new THREE.Vector3(0, 0, one.x < other.x ? 1 : -1);
        // the nails are on the back: each lies that way from the middle of the finger round it
        const nail = points(nails).reduce((far, p) => (p.x > far.x ? p : far));
        const near = (all) => all.filter((p) => p.distanceTo(nail) < 0.25).reduce((sum, p, i, { length }) => sum + p.y / length, 0);
        const palm = new THREE.Vector3(0, Math.sign(near(skinAt) - near(points(nails))), 0);
        const way = thumb.clone().cross(fingers).dot(palm);
        assert.equal(Math.sign(way), side === 'right' ? 1 : -1, `${side} ${pose}`);
        assert.ok(palm.y > 0, `${side} ${pose}: the palm looks up`);
      }
    }
  }
});

test('a hand is made once for each pose', () => {
  buildPart(partOf('hand', [4, 1, 2]), kit);
  const from = performance.now();
  buildPart(partOf('hand', [3, 1, 2]), kit);
  assert.ok(performance.now() - from < 120);
});

test('hands can be made ready a little at a time, and are the same hands', async () => {
  const slow = await import('../src/page/rig/hand.js?slices'); // with nothing made yet
  const parts = [partOf('hand', [4, 1, 2], { kind: 'left grip' }), partOf('box', [1, 1, 1])];
  assert.equal(await slow.handsReady(parts, { slice: 0, stop: () => true }), false);
  let others = 0; // what else the page does meanwhile
  const beat = setInterval(() => others++);
  assert.equal(await slow.handsReady(parts, { slice: 0 }), true);
  clearInterval(beat);
  assert.ok(others > 3, 'the page goes on meanwhile');
  const [one, other] = [slow.hand(parts[0], kit), buildPart(parts[0], kit)].map((group) => solidsOf(group).map(points));
  assert.deepEqual(one, other);
});

// The rod's place is the one that lessons are told: 0.225 and 0.1 of the box from its middle, 0.118 of its length thick.
test('a rod along the thumb fits into the grip, with the fingers round it', () => {
  const [x, y, z] = handSize('right grip');
  const flesh = solidsOf(buildPart(partOf('hand', [x, y, z], { kind: 'right grip' }), kit)).find((m) => m.material.vertexColors);
  const skinAt = points(flesh).map((p) => ({ out: Math.hypot(p.x - 0.225 * x, p.y - 0.1 * y), round: Math.atan2(p.y - 0.1 * y, p.x - 0.225 * x), z: p.z }));
  const thick = 0.118 * x;
  assert.ok(skinAt.every((p) => p.out > thick / 2), 'nothing runs into the rod');
  const tip = skinAt.reduce((far, p) => (p.z > far.z ? p : far));
  assert.ok(tip.z > 0.49 * z && tip.out > thick, 'the thumb stands out beside the rod');
  const fingers = skinAt.filter((p) => p.z < 0.1 * z && p.out < 3 * thick);
  for (const way of [-90, -45, 0, 45, 90]) assert.ok(fingers.some((p) => Math.abs(p.round - (way * Math.PI) / 180) < 0.1), `a finger at ${way} degrees round the rod`);
});

test('a part between two others reaches from the one to the other, and its ends keep their form', () => {
  const [a, b] = [new THREE.Vector3(1, 2, 3), new THREE.Vector3(-1, 0.5, 4)];
  for (const shape of ['cylinder', 'tube', 'spring', 'arrow']) {
    const { group, set } = buildLink({ id: 'l', shape, thick: 0.2, between: ['a', 'b'] }, kit);
    for (const [from, to] of [[a, b], [b, a], [a, a.clone().add(new THREE.Vector3(0, 7, 0))], [a, a.clone().add(new THREE.Vector3(0, -0.05, 0))]]) {
      set(from, to, true);
      group.updateMatrixWorld(true);
      const way = to.clone().sub(from);
      const long = way.length();
      way.normalize();
      const along = solidsOf(group).flatMap(points).map((p) => p.sub(from).dot(way));
      assert.ok(Math.abs(Math.min(...along)) < 0.02 && Math.abs(Math.max(...along) - long) < 0.02, `${shape}, ${long} long: ${Math.min(...along)} to ${Math.max(...along)}`);
    }
    set(a, b, false);
    assert.equal(group.visible, false);
    set(a, a, true);
    assert.equal(group.visible, false, 'nothing between two points that are one');
  }
});

test('the way of what runs in a part', () => {
  const tube = pathOf({ shape: 'tube', thick: 0.1, path: [[0, 0, 0], [1, 1, 0], [2, 0, 0]] });
  assert.ok(tube.getPointAt(0).distanceTo(new THREE.Vector3(0, 0, 0)) < 1e-6 && tube.getPointAt(1).distanceTo(new THREE.Vector3(2, 0, 0)) < 1e-6);
  for (const p of [partOf('coil', [1, 1, 2]), partOf('coil', [1, 1, 2], { kind: 'square' }), partOf('coil', [2, 2, 0.2], { n: 12 }), partOf('ring', [2, 2, 0.2]), partOf('ring', [2, 2, 0.2], { arc: [30, 200] })]) {
    const line = pathOf(p);
    let turned = 0;
    let last = null;
    for (let i = 0; i <= 600; i++) {
      const q = line.getPointAt(i / 600);
      p.size.forEach((v, k) => assert.ok(Math.abs(q.getComponent(k)) <= v / 2 + 1e-6));
      const a = Math.atan2(q.y, q.x);
      if (last !== null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      last = a;
    }
    assert.ok(turned > 1, `${p.shape}: anticlockwise as seen from the front`);
  }
  assert.equal(pathOf(partOf('box', [1, 1, 1])), null);
});
