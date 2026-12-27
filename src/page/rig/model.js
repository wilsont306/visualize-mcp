// A 3D model as it stands in its studio: each part on its hinge, the parts that lie between two others, the arrows of each pose, and
// the small arrowheads that glide where something flows. It takes a pose from the engine (engines/rig.js) and says what the figure
// (rigview.js) needs to know of it: how much of each part is there, which one is under a point, how far the whole move reaches,
// and what stands in for each part when the names look for room (rignames.js).
import { poseAt, filled, framesAt, linkEnds, isRoot, turnsWith } from '../../engines/rig.js';
import { buildPart, buildLink, buildTurn, fineOf, pathOf } from './parts.js';
import { arcOf } from './plain.js';
import { handSpots } from './hand.js';
import { lathe } from './solids.js';

const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const rad = (d) => (d * Math.PI) / 180;
const glass = (p) => p.tone === 'glass' || GLASS.has(p.shape);
const vector = (at = [0, 0, 0]) => new THREE.Vector3(...at);
const turned = (degrees = [0, 0, 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...degrees.map(rad)));

const FREE = 0.7; // how much of an arrow is free of other parts where it starts, if there is such a place
const END_ON = 0.9; // how nearly along its way one looks for an arrowhead that flows to show its tip or its tail
const LEAST = 18; // how long an arrowhead that flows is at least, in pixels, seen from its side
const DASHES = 7; // the most dashes of a part that is half there
const PALE = 0.4; // how much one sees of a part that stands before what a pose is about
const GLASS = new Set(['lens', 'beaker', 'bulb']); // one sees through them, so they hide nothing
const DIM = 0.2; // how much one sees of a part that a step is not about
const ROUND = new Set(['sphere', 'atom']);
// The ways one can go from the middle of a box to a corner, an edge or a side of it, and ways all round a ball: a thing reaches as
// far as its furthest point each way.
const CUBE = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((w) => w.some(Boolean)).map(vector);
const OUT = Array.from({ length: 160 }, (_, k) => {
  const y = 1 - (2 * k + 1) / 160;
  const a = k * Math.PI * (3 - Math.sqrt(5));
  const out = Math.sqrt(1 - y * y);
  return new THREE.Vector3(out * Math.cos(a), y, out * Math.sin(a));
});

// What stands in for a part when the names look for room, as boxes, balls and cylinders, in the part's own space.
const SIGHTS = {
  sphere: ({ size }) => [{ shape: 'sphere', size }],
  cylinder: ({ size }) => [{ shape: 'cylinder', size }],
  cone: ({ size: [x, y, z] }) => [0.85, 0.5, 0.2].map((wide, k) => ({ shape: 'cylinder', size: [x * wide, y / 3, z * wide], at: [0, ((k - 1) * y) / 3, 0] })),
  wheel: ({ size: [x, y, z] }) => [{ shape: 'cylinder', size: [x, z, y], turn: [90, 0, 0] }], // round and flat, and faces z
  ring(p) {
    const { size: [x, y, z], hole = 0.6 } = p;
    const { from, to } = arcOf(p) ?? { from: 0, to: 2 * Math.PI };
    const count = Math.max(3, Math.round((to - from) * 2.2));
    const [far, thick] = [(1 + hole) / 4, (1 - hole) / 2];
    return Array.from({ length: count }, (_, k) => {
      const a = from + ((to - from) * (k + 0.5)) / count;
      return { shape: 'box', size: [thick * x, ((to - from) * far * y) / count, z], at: [far * x * Math.cos(a), far * y * Math.sin(a), 0], turn: [0, 0, (a * 180) / Math.PI] };
    });
  },
  tube(p) {
    const path = pathOf(p);
    const count = 14;
    return Array.from({ length: count }, (_, k) => {
      const [a, b] = [path.getPointAt(k / count), path.getPointAt((k + 1) / count)];
      const way = b.clone().sub(a);
      return { shape: 'cylinder', size: [p.thick, way.length(), p.thick], at: a.add(b).multiplyScalar(0.5).toArray(), way: way.normalize() };
    });
  },
};
const LIKE = { atom: 'sphere', bolt: 'cylinder', battery: 'cylinder', spring: 'cylinder', bulb: 'cylinder', beaker: 'cylinder', gear: 'wheel', pulley: 'wheel', lens: 'wheel' };
function sightsOf(p) {
  if (p.shape === 'coil') return SIGHTS.ring({ ...p, hole: 0.7 });
  if (p.shape === 'magnet' && p.arc) return SIGHTS.ring({ ...p, hole: 0.6 });
  if (p.shape === 'arrow') return [{ shape: 'cylinder', size: [p.size[0] * 0.5, p.size[1], p.size[2] * 0.5] }];
  return (SIGHTS[p.shape] ?? SIGHTS[LIKE[p.shape]] ?? (({ size }) => [{ shape: 'box', size }]))(p);
}

// What stands in for a hand, which fills little of its box: the cells of the box in which some of its skin is.
function cellsOf(body, size) {
  const count = [10, 4, 6];
  const cells = new Map();
  const point = vector();
  body.updateMatrixWorld(true);
  const inverse = body.matrixWorld.clone().invert();
  body.traverse((o) => {
    if (!o.isMesh || o.userData.line) return;
    const own = inverse.clone().multiply(o.matrixWorld);
    const { position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(own);
      const cell = point.toArray().map((v, k) => Math.max(0, Math.min(count[k] - 1, Math.floor((v / size[k] + 0.5) * count[k]))));
      cells.set(cell.join(' '), cell);
    }
  });
  return [...cells.values()].map((cell) => ({ shape: 'box', size: size.map((v, k) => v / count[k]), at: cell.map((n, k) => ((n + 0.5) / count[k] - 0.5) * size[k]) }));
}

// Lets the page go on for a moment where the work so far has taken long: a hand or a model of many parts takes longer to make than a
// page may stand still.
function breather() {
  let from = performance.now();
  return async () => {
    if (performance.now() - from < 12) return;
    await new Promise((go) => setTimeout(go));
    from = performance.now();
  };
}

// b: the rig block. studio: rig/studio.js.
export async function modelOf(b, studio) {
  const breathe = breather();
  const { kit } = studio;
  const frames = filled(b);
  const spin = new THREE.Group();
  studio.scene.add(spin);
  const at = new Map(b.parts.map((p, i) => [p.id, i]));
  const sights = []; // what stands in for the parts: { part, shape, size, node }
  const see = (part, body, { shape, size, at: where, turn, way }) => {
    const node = new THREE.Object3D();
    if (where) node.position.fromArray(where);
    if (way) node.quaternion.setFromUnitVectors(AXIS.y, way);
    else if (turn) node.quaternion.copy(turned(turn));
    body.add(node);
    const sight = { part, shape, size, node };
    sights.push(sight);
    return sight;
  };

  // ---- The parts. Each has its own space (hinge), where the engine puts it, and in that the part itself (body) at its offset.
  const parts = b.parts.map((p) => ({ p, hinge: new THREE.Group(), body: null, link: null, dashes: null, there: 1, half: 0, pale: 1, middle: vector() }));
  const partOf = (id) => parts[at.get(id)];
  const root = parts.find(({ p }) => isRoot(p));
  for (const part of parts) {
    part.up = part.p.parent ? partOf(part.p.parent) : null;
    part.hinge.matrixAutoUpdate = false;
    spin.add(part.hinge);
  }
  const fine = fineOf(b.parts);
  for (const [i, part] of parts.entries()) {
    const { p, hinge } = part;
    if (p.between) {
      part.up ??= root;
      part.link = buildLink(p, kit, fine);
      part.body = part.link.group;
      if (frames.some((f) => p.id in f.half)) {
        // Dashes, for the poses in which it is half there: they are inside it, and it fades from over them.
        part.dashes = new THREE.Group();
        const dash = lathe([[0, -0.5], [p.thick / 2, -0.5], [p.thick / 2, 0.5], [0, 0.5]], { around: 24, crease: 0.5 });
        for (let k = 0; k < DASHES; k++) part.dashes.add(kit.solid(dash, kit.paint(p.tone ?? 'metal'), { line: 'fine' }));
        hinge.add(part.dashes);
      }
      part.sight = see(i, hinge, { shape: 'cylinder', size: [p.thick, 1, p.thick] });
    } else {
      part.body = buildPart(p, kit, fine);
      part.body.position.fromArray(p.offset ?? [0, 0, 0]);
      if (p.shape === 'tube') part.middle.copy(pathOf(p).getPointAt(0.5)); // its box is not centred on it
      if (p.shape !== 'none') for (const sight of p.shape === 'hand' ? cellsOf(part.body, p.size) : sightsOf(p)) see(i, part.body, sight);
    }
    hinge.add(part.body);
    await breathe();
  }

  // How far a part reaches from its middle one way (in its own space): to the side of its box, or of its ball.
  function side({ p }, way) {
    if (p.between || p.shape === 'tube') return p.thick / 2;
    const share = way.toArray().map((v, k) => Math.abs(v) / (p.size[k] / 2));
    return 1 / (ROUND.has(p.shape) ? Math.hypot(...share) : Math.max(...share));
  }
  const world = (part, out) => part.body.localToWorld(out.copy(part.middle));

  // Lays a part between its two ends, which are on the skin of a ball. A rod starts a little inside it, or a gap would show round its
  // flat end; an arrow and a spring just off it.
  const [from, to, way] = [vector(), vector(), vector()];
  function lay(part, frames) {
    const { p, link, sight } = part;
    linkEnds(b, p, frames).forEach((end, k) => (k ? to : from).fromArray(end));
    way.copy(to).sub(from).normalize();
    const loose = p.shape === 'arrow' || p.shape === 'spring';
    p.between.map(partOf).forEach(({ p: end }, k) => {
      if (ROUND.has(end.shape)) (k ? to : from).addScaledVector(way, (k ? 1 : -1) * (end.size[0] / 2) * (loose ? -0.02 : 0.1));
    });
    // A spring or an arrow ends where it comes to any other part, not in its middle: one would see it in there as soon as that is pale.
    if (loose) {
      const far = from.distanceTo(to);
      const deep = p.between.map(partOf).map((end, k) => (ROUND.has(end.p.shape) || !end.p.size ? 0 : side(end, way.clone().multiplyScalar(k ? -1 : 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(end.body.matrixWorld).invert()))));
      if (deep[0] + deep[1] < 0.9 * far) {
        from.addScaledVector(way, deep[0]);
        to.addScaledVector(way, -deep[1]);
      }
    }
    link.set(from, to, true);
    way.copy(to).sub(from);
    if (part.dashes) {
      // As many as leave gaps that show, all of the way.
      const long = way.length();
      const count = Math.min(DASHES, 1 + 2 * Math.max(1, Math.round(long / (3.6 * p.thick)))); // an odd number: there is one in the middle
      part.dashes.children.forEach((dash, k) => {
        dash.visible = k < count;
        dash.position.copy(from).addScaledVector(way, (k + 0.29) / (count - 0.42));
        dash.quaternion.setFromUnitVectors(AXIS.y, way.clone().normalize());
        dash.scale.y = Math.max(1e-6, (0.58 * long) / (count - 0.42));
      });
    }
    sight.size[1] = Math.max(1e-6, way.length());
    sight.node.position.copy(from).add(to).multiplyScalar(0.5);
    sight.node.quaternion.setFromUnitVectors(AXIS.y, way.normalize());
    part.from = from.clone();
    part.to = to.clone();
  }

  // ---- A moment of the move
  let lit = new Set();
  let aside = new Set();
  let now = null;
  function pose(t) {
    now = poseAt(b, t);
    const places = framesAt(b, now);
    for (const part of parts) if (!part.link) part.hinge.matrix.fromArray(places.get(part.p.id));
    spin.updateMatrixWorld(true);
    for (const part of parts) if (part.link) lay(part, places);
    spin.updateMatrixWorld(true);
    for (const { index, entry } of arrows) if (index === now.index) aim(entry);
    for (const part of parts) {
      part.there = 1 - (now.hidden[part.p.id] ?? 0);
      part.half = now.half[part.p.id] ?? 0;
    }
    shade();
    spin.updateMatrixWorld(true);
    return now;
  }
  // How much one sees of each: less of what is going, and of what the step in play is not about.
  function shade() {
    for (const part of parts) {
      const dim = part.there * (lit.size && !lit.has(part.p.id) ? DIM : 1);
      if (part.dashes) studio.fade(part.dashes, part.half ? dim * part.pale : 0, dim > 0.5);
      studio.fade(part.body, dim * part.pale * (1 - part.half), dim * (1 - part.half) > 0.5);
    }
    for (const { index, link } of arrows) link.group.visible = index === now.index;
    for (const { of, turn, cones } of flows) for (const cone of cones) cone.visible = Boolean(turn()) && of.every((part) => part.there > 0.5);
  }

  // ---- How far the move reaches: for each way out, its furthest point in all of the move
  const best = OUT.map(() => ({ far: -Infinity, at: vector() }));
  function furthest(p) {
    const { x, y, z } = p;
    for (let n = 0; n < OUT.length; n++) {
      const way = OUT[n];
      const far = x * way.x + y * way.y + z * way.z;
      if (far <= best[n].far) continue;
      best[n].far = far;
      best[n].at.copy(p);
    }
  }
  // Goes through the move, some moments between each two poses.
  async function through(some, look) {
    const steps = Math.max(2, Math.min(6, Math.round(36 / frames.length)));
    for (const [k, f] of frames.entries()) {
      if (!some(f)) continue;
      const long = (frames[k + 1]?.t ?? f.t) - f.t;
      for (let i = 0; i < (long ? steps : 1); i++) {
        pose(f.t + (long * i) / steps);
        look();
        await breathe();
      }
    }
  }
  // The furthest points of a part's own shape, in its space.
  function cornersOf(body) {
    body.updateMatrixWorld(true);
    const inverse = body.matrixWorld.clone().invert();
    const found = CUBE.map(() => ({ far: -Infinity, at: vector() }));
    const point = vector();
    body.traverse((o) => {
      if (!o.isMesh || o.userData.line || o.userData.print) return;
      const { position } = o.geometry.attributes;
      const own = inverse.clone().multiply(o.matrixWorld);
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(own);
        found.forEach((one, k) => {
          const far = point.dot(CUBE[k]);
          if (far > one.far + 1e-9) {
            one.far = far;
            one.at.copy(point);
          }
        });
      }
    });
    return found.map(({ at: p }) => p).filter((p, k, all) => all.findIndex((other) => other.equals(p)) === k);
  }

  // Each has its box, which a ray is tried on before its triangles.
  const solids = new Map();
  const solidsIn = (body) => {
    if (solids.has(body)) return solids.get(body);
    const meshes = [];
    body.traverse((o) => o.isMesh && !o.userData.line && !o.userData.print && !o.userData.flow && !o.userData.through && meshes.push(o));
    for (const { geometry } of meshes) geometry.computeBoundingBox();
    solids.set(body, meshes);
    return meshes;
  };
  const prints = new Map();
  const printsIn = (body) => {
    if (!prints.has(body)) {
      prints.set(body, []);
      body.traverse((o) => o.userData.print && prints.get(body).push(o));
    }
    return prints.get(body);
  };
  // ---- Arrows: from the skin of a part out, the way the lesson says, in the root's own space
  let arrows = [];
  let flows = [];
  const box = new THREE.Box3();
  let low = null; // the lowest point, and the part it is on
  const corners = [];
  for (const part of parts) {
    corners.push(part.link || part.p.shape === 'none' ? [] : cornersOf(part.body));
    await breathe();
  }
  // A board or a table that nothing is said of may run out of the picture: the camera goes by the rest.
  const said = new Set(frames.flatMap((f) => [...Object.keys(f.names), ...Object.keys(f.flow), ...f.arrows.map((a) => a.on)]));
  const moves = (p) => frames.some((f) => (f.joints[p.id] ?? 0) !== (frames[0].joints[p.id] ?? 0) || String(f.slide[p.id] ?? [0, 0, 0]) !== String(frames[0].slide[p.id] ?? [0, 0, 0]));
  const longest = Math.max(...parts.map(({ p }) => (p.size ? Math.max(...p.size) : 0)));
  const ground = new Set(said.size ? parts.filter(({ p }) => {
    if (!p.size || said.has(p.id) || moves(p)) return false;
    const [least, middle, most] = [...p.size].sort((x, y) => x - y);
    return p.shape === 'box' && least < 0.2 * middle && middle > 0.35 * most && most > 0.8 * longest;
  }) : []);
  if (ground.size === parts.length) ground.clear();
  const point = vector();
  // A long thin part that goes far past all the others is a wire that goes on: it runs out of the picture, and gets paler there.
  pose(frames[0].t);
  if (said.size) parts.forEach((part, n) => {
    const { p } = part;
    if (part.link || !['cylinder', 'tube'].includes(p.shape)) return;
    const thick = p.thick ?? Math.max(p.size[0], p.size[2]);
    const [first, last] = p.path ? [vector(p.path[0]), vector(p.path.at(-1))] : [vector([0, -p.size[1] / 2, 0]), vector([0, p.size[1] / 2, 0])];
    const own = last.clone().sub(first).normalize();
    if (first.distanceTo(last) < 6 * thick) return;
    // How far the others reach, along it.
    const inverse = part.body.matrixWorld.clone().invert();
    let [low1, high1] = [Infinity, -Infinity];
    parts.forEach((other, k) => {
      if (k === n) return;
      for (const corner of corners[k]) {
        const at = point.copy(corner).applyMatrix4(other.body.matrixWorld).applyMatrix4(inverse).dot(own);
        [low1, high1] = [Math.min(low1, at), Math.max(high1, at)];
      }
    });
    const far = Math.max(2 * thick, 0.12 * (high1 - low1));
    const past = [[first, low1 - first.dot(own)], [last, last.dot(own) - high1]].filter(([, over]) => over > far);
    if (!past.length || low1 === Infinity) return;
    part.goesOn = true;
    studio.runOut(part.body, past.map(([at, over]) => ({ at, long: 0.7 * over })));
    for (const corner of corners[n]) {
      const at = corner.dot(own);
      if (past.some(([end]) => end === last)) corner.addScaledVector(own, Math.min(0, high1 + thick - at));
      if (past.some(([end]) => end === first)) corner.addScaledVector(own, Math.max(0, low1 - thick - at));
    }
  });
  await through(() => true, () => parts.forEach((part, n) => {
    if (part.there < 0.02) return;
    for (const corner of corners[n]) {
      point.copy(corner).applyMatrix4(part.body.matrixWorld);
      if (!low || point.y < low.y) low = { y: point.y, part };
      box.expandByPoint(point);
      if (!ground.has(part)) furthest(point);
    }
  }));
  const reach = Math.max(1e-6, box.getSize(vector()).length() / 2); // half of the way across all of it
  // Where an arrow can start: at the place on a hand that its words mean; else in the middle of its part, or, along a long one, nearer
  // to its ends. Points in the part's own space, or for a part between two others how far on it is.
  function startsOf(part, says) {
    const { p } = part;
    if (part.link) return [0.5, 0.3, 0.7, 0.15, 0.85];
    if (p.shape === 'hand') {
      const which = /\bthumb/i.test(says) ? 'thumbTip' : /\bfinger/i.test(says) ? 'fingerTips' : /\bpalm/i.test(says) ? 'palm' : null;
      return [!which ? part.middle.clone() : vector(handSpots(p.kind)[which].map((share, k) => share * p.size[k]))];
    }
    if (p.shape === 'tube' && p.path) return [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92].map((u) => pathOf(p).getPointAt(u));
    const long = [0, 1, 2].reduce((best, k) => (p.size[k] > p.size[best] ? k : best), 0);
    if (ROUND.has(p.shape) || p.size.some((v, k) => k !== long && p.size[long] < 2 * v)) return [part.middle.clone()];
    return [0, 0.35, -0.35, 0.7, -0.7, 0.88, -0.88].map((share) => {
      const at = part.middle.clone();
      at.setComponent(long, at.getComponent(long) + (share * p.size[long]) / 2);
      return at;
    });
  }
  // How much of an arrow is free as the model is first seen: of some points along it and at its sides, from 0 to 1.
  const seenFrom = vector([Math.sin(kit.eye[0]) * Math.cos(kit.eye[1]), Math.sin(kit.eye[1]), Math.cos(kit.eye[0]) * Math.cos(kit.eye[1])]);
  function freeOf({ ends: [first, last], thick }) {
    const across = last.clone().sub(first).cross(seenFrom).normalize().multiplyScalar(thick);
    let [free, all] = [0, 0];
    for (const along of [0.15, 0.4, 0.65, 0.9]) for (const beside of [-1, 0, 1]) {
      ray.set(first.clone().lerp(last, along).addScaledVector(across, beside * (along > 0.6 ? 0.8 : 0.4)), seenFrom);
      all += 1;
      free += Number(!parts.some((part) => part.there > 0.5 && !glass(part.p) && ray.intersectObjects(solidsIn(part.body), false).length));
    }
    return free / all;
  }
  const ray = new THREE.Raycaster();
  function aim(entry) {
    const { part, link, long, push, thick, sight } = entry;
    if (entry.kind === 'turn') {
      // It stays round the part as that is pushed along and as all of it turns.
      link.group.updateWorldMatrix(true, false);
      entry.ends = link.ends.map((end) => link.group.localToWorld(end.clone()));
      entry.round = link.along.map((spot) => link.group.localToWorld(spot.clone()));
      return;
    }
    way.copy(push).applyQuaternion(root.hinge.getWorldQuaternion(new THREE.Quaternion()));
    const own = way.clone().applyQuaternion(part.body.getWorldQuaternion(new THREE.Quaternion()).invert());
    const start = entry.starts[entry.start];
    if (part.link) from.copy(part.from).lerp(part.to, start).applyMatrix4(part.hinge.matrixWorld);
    else part.body.localToWorld(from.copy(start));
    // From its real skin, that way: for as long as it stands the same way, that is so far from there.
    if (!entry.own || entry.own.distanceTo(own) > 1e-3 || entry.of !== start) {
      ray.set(from.clone().addScaledVector(way, 3 * reach), way.clone().negate());
      const [skin] = ray.intersectObjects(solidsIn(part.body), false);
      Object.assign(entry, { own: own.clone(), of: start, out: skin ? 3 * reach - skin.distance : entry.told ? 0 : side(part, own) });
    }
    from.addScaledVector(way, entry.out + 0.012 * reach);
    to.copy(from).addScaledVector(way, long);
    entry.ends = [from.clone(), to.clone()];
    root.hinge.worldToLocal(from);
    root.hinge.worldToLocal(to);
    link.set(from, to, true);
    sight.node.position.copy(from).add(to).multiplyScalar(0.5);
    sight.node.quaternion.setFromUnitVectors(AXIS.y, push);
    entry.thick = thick;
  }
  // One that shows a turn: round the axis the part turns with, its own or that of what it is fixed to, the way that turns next (or
  // did last), or round the axis the lesson gives, by the
  // right hand. It goes round a little outside the part, or round the near end of a long shaft.
  function turning(a, index, number) {
    const part = partOf(a.on);
    const { p } = part;
    pose(frames[index].t);
    const turner = a.way ? undefined : turnsWith(b.parts, a.on);
    const own = turner && partOf(turner.id);
    const root3 = root.hinge.matrixWorld.clone().invert();
    const axis = own ? AXIS[turner.axis].clone().transformDirection(own.up.hinge.matrixWorld).transformDirection(root3) : vector(a.way ?? [0, 0, 1]).normalize();
    if (own) {
      const angle = (k) => frames[k]?.joints[turner.id] ?? 0;
      const by = (index + 1 < frames.length && angle(index + 1) - angle(index)) || (index > 0 && angle(index) - angle(index - 1)) || 1;
      axis.multiplyScalar(Math.sign(by));
    }
    // How far the part reaches from that axis, and along it.
    const middle = (own ? vector().setFromMatrixPosition(own.hinge.matrixWorld) : part.link ? part.from.clone().add(part.to).multiplyScalar(0.5) : world(part, vector())).applyMatrix4(root3);
    let [wide, least, most] = [0, Infinity, -Infinity];
    const spots = part.link ? [part.from, part.to] : corners[parts.indexOf(part)];
    for (const corner of spots) {
      point.copy(corner);
      if (!part.link) point.applyMatrix4(part.body.matrixWorld);
      point.applyMatrix4(root3).sub(middle);
      const on = point.dot(axis);
      [least, most] = [Math.min(least, on), Math.max(most, on)];
      wide = Math.max(wide, point.addScaledVector(axis, -on).length());
    }
    if (part.link) wide = Math.max(wide, p.thick / 2);
    const shaft = most - least > 3 * wide;
    const r = Math.max(0.13 * reach, wide + (shaft ? 0.07 : 0.06) * reach);
    const thick = Math.min(0.045 * reach, 0.16 * r);
    const near = seenFrom.clone().transformDirection(root3);
    middle.addScaledVector(axis, shaft ? (axis.dot(near) > 0 ? most - 0.1 * (most - least) : least + 0.1 * (most - least)) : (least + most) / 2);
    // Its opening is below.
    const up = vector([0, 1, 0]).transformDirection(root3);
    if (Math.abs(up.dot(axis)) > 0.95) up.copy(near).negate();
    up.addScaledVector(axis, -up.dot(axis)).normalize();
    const link = buildTurn({ r, thick }, kit);
    link.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(axis), up, axis));
    link.group.position.copy(middle);
    root.hinge.add(link.group);
    const [first, ...others] = link.along.slice(1).map((to, i) => {
      const from = link.along[i];
      const way = to.clone().sub(from);
      return see(number, link.group, { shape: 'cylinder', size: [2 * thick, way.length(), 2 * thick], at: from.clone().add(to).multiplyScalar(0.5).toArray(), way: way.normalize() });
    });
    for (const sight of others) sight.index = index;
    return { part, link, kind: 'turn', thick, axis, sight: first };
  }
  arrows = frames.flatMap((f, index) => f.arrows.map((a, k) => {
    if (a.kind === 'turn') {
      const entry = turning(a, index, parts.length + k);
      studio.through(entry.link.group);
      return { index, number: parts.length + k, says: a.says ?? '', link: entry.link, entry };
    }
    const push = vector(a.way);
    const long = push.length();
    const thick = Math.min(0.055 * reach, 0.24 * long);
    const link = buildLink({ shape: 'arrow', kind: a.kind ?? 'push', thick }, kit);
    root.hinge.add(link.group);
    studio.whole(link.group);
    const number = parts.length + k;
    const sight = see(number, root.hinge, { shape: 'cylinder', size: [2 * thick, long, 2 * thick] });
    const entry = { part: partOf(a.on), link, long, push: push.normalize(), kind: a.kind ?? 'push', thick, sight, starts: startsOf(partOf(a.on), a.says ?? ''), start: 0, told: partOf(a.on).p.shape === 'hand' && /\b(?:thumb|finger|palm)/i.test(a.says ?? '') };
    return { index, number, says: a.says ?? '', link, entry };
  }));
  for (const { index, entry } of arrows) entry.sight.index = index;
  // Each starts at the first place where most of it is free, or at the best there is.
  for (const { index, entry } of arrows) {
    if (!(entry.starts?.length > 1)) continue;
    pose(frames[index].t);
    let best = [-1, 0];
    for (let k = 0; k < entry.starts.length && best[0] < FREE; k++) {
      entry.start = k;
      aim(entry);
      const free = freeOf(entry);
      if (free > best[0] + 0.01) best = [free, k];
      await breathe();
    }
    [, entry.start] = best;
  }

  // ---- What flows: small arrowheads on the path of a part, as far from one another as they are along all of it
  // They are twice as wide as the wire they run along, and never large.
  const GAP = 0.45 * reach;
  const headOf = (thick) => {
    const wide = Math.max(0.016 * reach, Math.min(0.03 * reach, thick));
    return { wide, long: 4 * wide };
  };
  const conesFor = (cone, count, space) => {
    const { wide, long } = cone;
    const head = lathe([[0, -long / 2], [wide, -long / 2], [0, long / 2]], { around: 20, crease: 0.5 });
    const foot = lathe([[0, -0.62 * long], [1.12 * wide, -0.62 * long], [1.12 * wide, -long / 2], [0, -long / 2]], { around: 20, crease: 0.5 });
    // Seen from its tip or its tail it would be a ball: there it is a coin with a dot on it, or a cross.
    const coin = lathe([[0, -0.2 * wide], [1.5 * wide, -0.2 * wide], [1.5 * wide, 0.2 * wide], [0, 0.2 * wide]], { around: 28, crease: 0.5 });
    const dot = lathe([[0, 0], [0.55 * wide, 0], [0.55 * wide, 0.3 * wide], [0, 0.3 * wide]], { around: 16, crease: 0.5 });
    const bar = new THREE.BoxGeometry(2 * wide, 0.12 * wide, 0.42 * wide);
    const made = (geometry, tone, line) => {
      const mesh = kit.solid(geometry, kit.paint(tone), { line });
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.userData.flow = true;
      return mesh;
    };
    return Array.from({ length: count }, () => {
      const node = new THREE.Group();
      const dart = new THREE.Group().add(made(head, 'current', 'fine'), made(foot, 'ink', null));
      const [tip, tail] = [made(coin, 'current', 'fine'), made(coin, 'current', 'fine')];
      tip.add(made(dot, 'ink', null));
      for (const turn of [1, -1]) {
        const one = made(bar, 'ink', null);
        one.position.y = 0.26 * wide;
        one.rotation.y = (turn * Math.PI) / 4;
        tail.add(one);
      }
      node.add(dart, tip, tail);
      Object.assign(node.userData, { dart, tip, tail });
      space.add(node);
      return node;
    });
  };
  // What a part runs in, for a good piece of its way, and moves with: a sleeve on a wire, or a coloured side on a coil.
  const carrier = ({ p, up }) => (up && !moves(p) ? carrier(up) : p.id);
  const holds = ({ shape, size, node }, spot) => {
    const [x, y, z] = node.worldToLocal(point.copy(spot)).toArray().map((v, k) => (2 * v) / size[k]);
    return shape === 'sphere' ? Math.hypot(x, y, z) < 1 : shape === 'cylinder' ? Math.hypot(x, z) < 1 && Math.abs(y) < 1 : Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1;
  };
  function sleevesOf(part, path) {
    const spots = Array.from({ length: 40 }, (_, k) => part.body.localToWorld(path.getPointAt((k + 0.5) / 40)));
    return parts.filter((other, i) => other !== part && !other.link && !glass(other.p) && carrier(other) === carrier(part)
      && spots.filter((spot) => sights.some((sight) => sight.part === i && holds(sight, spot))).length >= 4);
  }
  // How far it is from a point inside a sleeve to the skin of that, towards the eye: 0 where the point is not in it.
  function toSkin(sleeve, spot, way) {
    const far = 3 * reach;
    const skin = (side) => {
      ray.set(point.copy(spot).addScaledVector(way, side * far), way.clone().multiplyScalar(-side));
      return far - (ray.intersectObjects(solidsIn(sleeve.body), false)[0]?.distance ?? Infinity);
    };
    const out = skin(1);
    return out > 0 && skin(-1) > 0 ? out : 0;
  }
  flows = parts.flatMap((part) => {
    const { p } = part;
    const ways = new Map(frames.flatMap((f, k) => (f.flow[p.id] ? [[k, f.flow[p.id]]] : [])));
    const path = p.between ? null : pathOf(p);
    if (!ways.size || !path) return []; // nothing runs in such a part
    const long = path.getLength();
    const cone = headOf(path.thick);
    const round = path.getPointAt(0).distanceTo(path.getPointAt(1)) < 1e-3 * long;
    const cones = conesFor(cone, round ? 3 : Math.max(1, Math.min(12, Math.round(long / GAP))), part.body);
    // How far the part's own skin can be from the path: so far towards the eye the arrowhead is, whole and on the same spot of the
    // picture.
    const off = (p.shape === 'ring' ? Math.max(path.thick, ((1 - (p.hole ?? 0.6)) / 2) * Math.max(p.size[0], p.size[1])) : path.thick) / 2;
    return [{ of: [part], turn: () => ways.get(now.index), cones, cone, off, sleeves: sleevesOf(part, path), round, long: () => long, at: (u) => [path.getPointAt(u), path.getTangentAt(u)] }];
  });
  // Rods and strings that go on from one another, as the links of a chain do, are one way: its arrowheads are as far apart as they
  // are along one long wire, however short the rods.
  for (const [index, f] of frames.entries()) {
    const rods = parts.filter(({ p }) => p.between && f.flow[p.id]).map((part) => {
      const [first, last] = f.flow[part.p.id] > 0 ? part.p.between : [...part.p.between].reverse();
      return { part, back: f.flow[part.p.id] < 0, first, last };
    });
    pose(f.t);
    while (rods.length) {
      // From a rod that no other comes before. Where they go round, any.
      const start = rods.findIndex((rod) => rods.filter(({ last }) => last === rod.first).length !== 1);
      const chain = rods.splice(Math.max(0, start), 1);
      for (let k; (k = rods.findIndex(({ first }) => first === chain.at(-1).last)) >= 0 && rods.filter(({ first }) => first === chain.at(-1).last).length === 1; ) chain.push(...rods.splice(k, 1));
      const long = () => chain.reduce((sum, { part }) => sum + part.from.distanceTo(part.to), 0);
      const thick = Math.max(...chain.map(({ part }) => part.p.thick));
      const cone = headOf(thick);
      const at = (u) => {
        let rest = u * long();
        for (const { part, back } of chain) {
          const [one, other] = back ? [part.to, part.from] : [part.from, part.to];
          const far = one.distanceTo(other);
          if (rest <= far || part === chain.at(-1).part) return [one.clone().lerp(other, Math.min(1, rest / Math.max(far, 1e-9))), other.clone().sub(one).normalize()];
          rest -= far;
        }
      };
      flows.push({ of: chain.map(({ part }) => part), turn: () => Number(index === now.index), cones: conesFor(cone, Math.max(1, Math.min(12, Math.round(long() / GAP))), spin), cone, off: thick / 2, round: chain.length > 1 && chain.at(-1).last === chain[0].first, long, at });
    }
  }
  // Puts them where they are after so much time, for one who looks from there at a picture so many pixels tall. time: in seconds.
  const [eye, seat, sight] = [vector(), vector(), vector()];
  function glide(time, camera, tall) {
    const pixel = (2 * Math.tan(rad(camera.fov) / 2)) / tall; // how large a pixel is, at one from the eye
    const least = LEAST * (tall < 300 ? 0.82 : 1) * pixel;
    for (const { turn: way, cones, cone, off, sleeves = [], long, round, at: whereAt } of flows) {
      const turn = way();
      if (!turn) continue;
      const n = cones.length;
      const gone = (time * 0.17 * reach * n) / long();
      const space = cones[0].parent;
      cones.forEach((mesh, k) => {
        const u = ((k + (((0.5 + turn * gone) % 1) + 1)) % n) / n;
        const [spot, along] = whereAt(u);
        mesh.position.copy(spot);
        mesh.quaternion.setFromUnitVectors(AXIS.y, along.multiplyScalar(turn));
        // It grows as it comes in at the one end and shrinks as it goes out at the other, where the path has ends.
        space.worldToLocal(eye.copy(camera.position)).sub(mesh.position);
        const size = Math.max(1, (least * eye.length()) / cone.long); // one that would be too small to tell its way is larger
        mesh.scale.setScalar(size * Math.max(0.01, round ? 1 : Math.min(1, (Math.min(u, 1 - u) * n) / 0.3)));
        // From how far off its side one looks: 1 on its tip, -1 on its tail.
        const facing = along.dot(eye.normalize());
        const { dart, tip, tail } = mesh.userData;
        [dart.visible, tip.visible, tail.visible] = [Math.abs(facing) < END_ON, facing >= END_ON, facing <= -END_ON];
        // Inside a sleeve nobody would see it: it is on the skin of that.
        const over = sleeves.length ? Math.max(...sleeves.map((sleeve) => (sleeve.there > 0.5 ? toSkin(sleeve, space.localToWorld(seat.copy(spot)), sight.copy(eye).transformDirection(space.matrixWorld)) : 0))) : 0;
        let near = Math.max(off, over) + 1.2 * size * cone.wide;
        if (!dart.visible) {
          // The wire comes on towards the eye there, or goes off behind the coin's edge: the coin is before all of that.
          mesh.quaternion.setFromUnitVectors(AXIS.y, eye);
          near = Math.max((off + 1.6 * size * cone.wide) / Math.max(0.2, Math.sqrt(1 - facing * facing)), over + 1.6 * size * cone.wide);
        }
        mesh.position.addScaledVector(eye, near);
      });
    }
    if (flows.length) spin.updateMatrixWorld(true);
  }

  // Its arrows have to be in the picture too.
  await through((f) => f.arrows.length > 0, () => {
    for (const { index, entry } of arrows) if (index === now.index) for (const end of entry.round ?? entry.ends) for (const by of CUBE) furthest(point.copy(end).addScaledVector(by, entry.thick * 0.7));
  });
  const points = [...new Map(best.map(({ at: p }) => [p.toArray().join(' '), p])).values()];

  // The paper is right under what stands on it. What has a round foot, or moves up and down, hangs in the air over it.
  const still = frames.every((f) => f.move[1] === 0 && f.turn[0] === 0 && f.turn[2] === 0) && low && !low.part.p.parent && !ROUND.has(low.part.p.shape);
  const floor = box.min.y - (still ? 0.002 : 0.09) * reach;
  studio.stand({ middle: box.getCenter(vector()), reach: 1.05 * reach, floor });

  // Whether the box of a part is on a ray's way, nearer than so far: only then are its triangles worth a look.
  const [ownRay, back, spot] = [new THREE.Ray(), new THREE.Matrix4(), vector()];
  const before = ({ ray }, body, far) => solidsIn(body).some((mesh) => {
    ownRay.copy(ray).applyMatrix4(back.copy(mesh.matrixWorld).invert());
    return ownRay.intersectBox(mesh.geometry.boundingBox, spot) && spot.applyMatrix4(mesh.matrixWorld).distanceTo(ray.origin) < far;
  });
  // How well one sees this part, or arrow, along a ray: 0 not at all, 1 through something, 2 with nothing before it.
  function meets(ray, who) {
    const arrow = who >= parts.length ? arrows.find(({ index, number }) => index === now.index && number === who) : null;
    const [found] = ray.intersectObjects(solidsIn(arrow ? arrow.link.group : parts[who].body), false);
    if (!found || arrow) return found ? 2 : 0;
    let how = 2;
    for (const [i, part] of parts.entries()) {
      if (i === who || part.there <= 0.5 || !before(ray, part.body, found.distance) || !(ray.intersectObjects(solidsIn(part.body), false)[0]?.distance < found.distance - 0.01 * reach)) continue;
      if (part.pale === 1 && !glass(part.p) && !(lit.size && !lit.has(part.p.id))) return 0;
      how = 1;
    }
    return how;
  }
  // Which part is under a ray, or -1.
  function hit(ray) {
    let [first, who] = [Infinity, -1];
    for (const [i, part] of parts.entries()) {
      if (part.there < 0.5) continue;
      const [found] = ray.intersectObjects(solidsIn(part.body), false);
      if (found && found.distance < first) [first, who] = [found.distance, i];
    }
    return who;
  }

  return {
    pose,
    glide,
    hit,
    meets,
    // Where the middle of a part is, or of an arrow of the pose, in the world.
    middleOf: (i) => (i < parts.length ? (parts[i].link ? parts[i].body.getWorldPosition(vector()) : world(parts[i], vector())) : arrows.find(({ index, number }) => index === now.index && number === i).entry.sight.node.getWorldPosition(vector())),
    points,
    flowing: () => flows.some(({ turn }) => turn()),
    // The arrows of the pose that say something: { part: its number among the sights, on: the part it is on, says, kind, ends: where it is from and to, axis: what a turn goes round }.
    saying: () => arrows.filter(({ index, says }) => says && index === now.index).map(({ number, says, entry }) => ({ part: number, on: at.get(entry.part.p.id), says, kind: entry.kind, ends: entry.ends, axis: entry.axis?.clone().transformDirection(root.hinge.matrixWorld) })),
    // Where the line of a name should end, in the world, the best first: on the place that some words about a hand mean, or out on
    // the rim of what is round and flat, as other things sit at its middle. from: where one looks from. Empty for any other part.
    spotsOf(i, text, eyeAt) {
      const { p, body } = parts[i] ?? { p: {} };
      if (p.shape === 'hand') {
        const which = /\bthumb/i.test(text) ? 'thumb' : /\bfingers?\b/i.test(text) ? 'fingers' : /\bpalm/i.test(text) ? 'palm' : null;
        if (!which) return [];
        const spot = body.localToWorld(vector(handSpots(p.kind)[which].map((share, k) => share * p.size[k])));
        // From behind one sees the back of the hand.
        return which === 'palm' && AXIS.y.clone().transformDirection(body.matrixWorld).dot(eyeAt.clone().sub(spot)) <= 0 ? [] : [spot];
      }
      const share = p.arc ? 0 : { gear: 0.72, wheel: 0.93, pulley: 0.85, ring: (1 + (p.hole ?? 0.6)) / 2 }[p.shape];
      if (!share) return [];
      // At the same places of the picture as it turns: to the upper right, the upper left, and so on round.
      const middle = body.getWorldPosition(vector());
      const axis = AXIS.z.clone().transformDirection(body.matrixWorld);
      const right = AXIS.y.clone().cross(axis);
      if (right.length() < 0.1) right.copy(AXIS.x);
      right.addScaledVector(axis, -right.dot(axis)).normalize();
      const up = axis.clone().cross(right);
      const [near, front] = [Math.sign(axis.dot(eyeAt.clone().sub(middle))) || 1, p.shape === 'ring' ? 0 : p.size[2] / 2];
      return [45, 135, 15, 165, 75, 105, -20, 200, -45, 225, 270].map((degrees) => middle.clone()
        .addScaledVector(right, near * Math.cos(rad(degrees)) * share * (p.size[0] / 2)).addScaledVector(up, Math.sin(rad(degrees)) * share * (p.size[1] / 2)).addScaledVector(axis, near * front));
    },
    // The numbers of all its arrows.
    pointing: () => arrows.filter(({ index }) => index === now.index).map(({ number }) => number),
    // What is never seen through: what an arrow of the pose is on, and what that hangs from, as it is them that it pushes; and a board.
    // And what goes on out of the picture, of which enough shows anyway.
    solid: () => [...ground].map((part) => parts.indexOf(part)).concat(arrows.filter(({ index }) => index === now.index).flatMap(({ entry: { part } }) => [part, part.up]).map((part) => parts.indexOf(part))),
    goesOn: (i) => Boolean(parts[i]?.goesOn),
    // What stands in for each part that is there now, for the names. clear: a pale one.
    sights: () => sights
      .filter(({ part, index }) => (part < parts.length ? parts[part].there > 0.5 : index === now.index))
      .map(({ part, shape, size, node }) => ({ part, shape, size, inverse: node.matrixWorld.clone().invert().elements, through: part >= parts.length, clear: part < parts.length && (glass(parts[part].p) || aside.has(part) || (lit.size > 0 && !lit.has(parts[part].p.id))) })),
    there: (i) => parts[i].there > 0.5,
    // What is printed on the parts that are there: { part, corners: where its four corners are in the world, the lower left first }.
    letters: () => parts.flatMap(({ body, there }, part) => (there > 0.5 ? printsIn(body) : []).flatMap((mesh) => mesh.userData.corners.map((corners) => ({ part, corners: corners.map((at) => mesh.localToWorld(vector(at))) })))),
    lettered: (i) => i < parts.length && Boolean(parts[i].p.print || parts[i].p.shape === 'atom'),
    // What stands before the parts a pose is about, and is seen through (a set of their numbers). They go pale a little at a time, by
    // so much each time this is asked; says whether they are there yet.
    part(before, by = 1) {
      aside = before;
      let done = true;
      parts.forEach((part, i) => {
        const to = before.has(i) && !glass(part.p) ? PALE : 1;
        part.pale = Math.abs(to - part.pale) <= by ? to : part.pale + Math.sign(to - part.pale) * by;
        done &&= part.pale === to;
      });
      shade();
      return done;
    },
    highlight(ids) {
      lit = new Set(ids);
      shade();
    },
  };
}
