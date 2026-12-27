// A 3D model as it stands in its studio: each part on its hinge, the parts that lie between two others, the arrows of each pose, and
// the small arrowheads that glide where something flows. It takes a pose from the engine (engines/rig.js) and says what the figure
// (rigview.js) needs to know of it: how much of each part is there, which one is under a point, how far the whole move reaches,
// and what stands in for each part when the names look for room (rignames.js).
import { poseAt, filled, partOrder } from '../../engines/rig.js';
import { buildPart, buildLink, pathOf } from './parts.js';
import { arcOf } from './plain.js';
import { handSpots } from './hand.js';
import { lathe } from './solids.js';

const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const rad = (d) => (d * Math.PI) / 180;
const glass = (p) => p.tone === 'glass' || GLASS.has(p.shape);
const vector = (at = [0, 0, 0]) => new THREE.Vector3(...at);
const turned = (degrees = [0, 0, 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...degrees.map(rad)));

const LEAST = 13; // how long an arrowhead that flows is at least, in pixels, seen from its side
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

  // ---- The parts. Each has a hinge, which holds the part itself (body) at its offset, and the hinges of what hangs from it.
  const parts = b.parts.map((p) => ({ p, hinge: new THREE.Group(), body: null, link: null, dashes: null, there: 1, half: 0, pale: 1, middle: vector(), set: turned(p.tilt) }));
  const partOf = (id) => parts[at.get(id)];
  let root = null;
  for (const p of partOrder(b)) {
    const part = partOf(p.id);
    const { hinge } = part;
    part.up = p.parent ? partOf(p.parent) : null;
    if (p.between && !p.parent) continue; // it goes with the root, below
    if (!p.parent) root = part;
    (part.up?.hinge ?? spin).add(hinge);
  }
  for (const [i, part] of parts.entries()) {
    const { p, hinge } = part;
    if (p.between) {
      part.up ??= root;
      if (!hinge.parent) root.hinge.add(hinge);
      part.link = buildLink(p, kit);
      part.body = part.link.group;
      if (frames.some((f) => f.half.includes(p.id))) {
        // Dashes, for the poses in which it is half there: they are inside it, and it fades from over them.
        part.dashes = new THREE.Group();
        const dash = lathe([[0, -0.5], [p.thick / 2, -0.5], [p.thick / 2, 0.5], [0, 0.5]], { around: 24, crease: 0.5 });
        for (let k = 0; k < DASHES; k++) part.dashes.add(kit.solid(dash, kit.paint(p.tone ?? 'metal'), { line: 'fine' }));
        hinge.add(part.dashes);
      }
      part.sight = see(i, hinge, { shape: 'cylinder', size: [p.thick, 1, p.thick] });
    } else {
      part.body = buildPart(p, kit);
      part.body.position.fromArray(p.offset ?? [0, 0, 0]);
      hinge.position.fromArray(p.at ?? [0, 0, 0]);
      if (p.shape === 'tube') part.middle.copy(pathOf(p).getPointAt(0.5)); // its box is not centred on it
      for (const sight of p.shape === 'hand' ? cellsOf(part.body, p.size) : sightsOf(p)) see(i, part.body, sight);
    }
    part.base = hinge.position.clone();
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

  // Lays a part between its two ends. Where an end is a ball it starts on it, a little inside, or for an arrow and a spring just off it.
  const [from, to, way] = [vector(), vector(), vector()];
  function lay(part) {
    const { p, hinge, link, sight } = part;
    const ends = p.between.map(partOf);
    world(ends[0], from);
    world(ends[1], to);
    way.copy(to).sub(from).normalize();
    const loose = p.shape === 'arrow' || p.shape === 'spring';
    ends.forEach(({ p: end }, k) => {
      if (ROUND.has(end.shape)) (k ? to : from).addScaledVector(way, (k ? -1 : 1) * (Math.min(...end.size) / 2) * (loose ? 1.02 : 0.9));
    });
    hinge.worldToLocal(from);
    hinge.worldToLocal(to);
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
    for (const { p, hinge, base, set, link } of parts) {
      if (link) continue;
      hinge.position.copy(base);
      const slid = now.slide?.[p.id];
      if (slid) hinge.position.add(vector(slid));
      if (p.parent) {
        if (p.axis) hinge.quaternion.setFromAxisAngle(AXIS[p.axis], rad(now.joints[p.id] ?? 0)).multiply(set);
        else hinge.quaternion.copy(set);
      } else {
        hinge.position.add(vector(now.move));
        hinge.quaternion.copy(turned(now.turn)).multiply(set);
      }
    }
    spin.updateMatrixWorld(true);
    for (const part of parts) if (part.link) lay(part);
    for (const { index, entry } of arrows) if (index === now.index) aim(entry);
    const next = frames[now.index + 1];
    const on = next ? THREE.MathUtils.smoothstep(t, frames[now.index].t, next.t) : 0;
    for (const part of parts) {
      part.half = THREE.MathUtils.lerp(Number(now.half.includes(part.p.id)), Number(next?.half.includes(part.p.id) ?? false), on);
      part.there = 1 - gone(part);
      if (part.link) part.there = Math.min(part.there, ...part.p.between.map((id) => 1 - gone(partOf(id))));
    }
    shade();
    spin.updateMatrixWorld(true);
    return now;
  }
  const gone = (part) => Math.max(now.hidden?.[part.p.id] ?? 0, part.up ? gone(part.up) : 0);
  // How much one sees of each: less of what is going, and of what the step in play is not about.
  function shade() {
    for (const part of parts) {
      const dim = part.there * (lit.size && !lit.has(part.p.id) ? DIM : 1);
      if (part.dashes) studio.fade(part.dashes, part.half ? dim * part.pale : 0, dim > 0.5);
      studio.fade(part.body, dim * part.pale * (1 - part.half), dim * (1 - part.half) > 0.5);
    }
    for (const { index, link } of arrows) link.group.visible = index === now.index;
    for (const { part, ways, cones } of flows) for (const cone of cones) cone.visible = ways.has(now.index) && part.there > 0.5;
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

  // ---- Arrows: from the side of a part out, the way the lesson says, in the root's own space
  let arrows = [];
  let flows = [];
  const box = new THREE.Box3();
  let low = null; // the lowest point, and the part it is on
  const corners = [];
  for (const part of parts) {
    corners.push(part.link ? [] : cornersOf(part.body));
    await breathe();
  }
  // A board or a table that nothing is said of may run out of the picture: the camera goes by the rest.
  const said = new Set(frames.flatMap((f) => [...Object.keys(f.names), ...Object.keys(f.flow), ...f.arrows.map((a) => a.on)]));
  const moves = (p) => frames.some((f) => (f.joints[p.id] ?? 0) !== (frames[0].joints[p.id] ?? 0) || String(f.slide?.[p.id] ?? [0, 0, 0]) !== String(frames[0].slide?.[p.id] ?? [0, 0, 0]));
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
  function aim(entry) {
    const { part, link, long, push, thick, sight } = entry;
    way.copy(push).applyQuaternion(root.hinge.getWorldQuaternion(new THREE.Quaternion()));
    const own = way.clone().applyQuaternion(part.body.getWorldQuaternion(new THREE.Quaternion()).invert());
    if (part.link) from.copy(part.from).add(part.to).multiplyScalar(0.5).applyMatrix4(part.hinge.matrixWorld);
    else world(part, from);
    from.addScaledVector(way, side(part, own) + 0.012 * reach);
    to.copy(from).addScaledVector(way, long);
    entry.ends = [from.clone(), to.clone()];
    root.hinge.worldToLocal(from);
    root.hinge.worldToLocal(to);
    link.set(from, to, true);
    sight.node.position.copy(from).add(to).multiplyScalar(0.5);
    sight.node.quaternion.setFromUnitVectors(AXIS.y, push);
    entry.thick = thick;
  }
  arrows = frames.flatMap((f, index) => f.arrows.map((a, k) => {
    const push = vector(a.way);
    const long = push.length();
    const thick = Math.min(0.055 * reach, 0.24 * long);
    const link = buildLink({ shape: 'arrow', kind: a.kind ?? 'push', thick }, kit);
    root.hinge.add(link.group);
    studio.through(link.group);
    const number = parts.length + k;
    const sight = see(number, root.hinge, { shape: 'cylinder', size: [2 * thick, long, 2 * thick] });
    const entry = { part: partOf(a.on), link, long, push: push.normalize(), kind: a.kind ?? 'push', thick, sight };
    return { index, number, says: a.says ?? '', link, entry };
  }));
  for (const { index, entry } of arrows) entry.sight.index = index;

  // ---- What flows: small arrowheads on the path of a part, as far from one another as they are along all of it
  // They are twice as wide as the wire they run along, and never large.
  const GAP = 0.6 * reach;
  flows = parts.flatMap((part) => {
    const { p } = part;
    const ways = new Map(frames.flatMap((f, k) => (f.flow[p.id] ? [[k, f.flow[p.id]]] : [])));
    if (!ways.size) return [];
    const path = p.between ? null : pathOf(p);
    if (!path && !p.between) return []; // nothing runs in such a part
    const long = path ? path.getLength() : 1.2 * reach;
    const thick = path?.thick ?? p.thick;
    const cone = { wide: Math.max(0.016 * reach, Math.min(0.03 * reach, thick)) };
    cone.long = 2.6 * cone.wide;
    const round = Boolean(path) && path.getPointAt(0).distanceTo(path.getPointAt(1)) < 1e-3 * long;
    const count = round ? 3 : Math.max(1, Math.min(12, Math.round(long / GAP)));
    const head = lathe([[0, -cone.long / 2], [cone.wide, -cone.long / 2], [0, cone.long / 2]], { around: 20, crease: 0.5 });
    const cones = Array.from({ length: count }, () => {
      const mesh = kit.solid(head, kit.paint('current'), { line: 'fine' });
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.userData.flow = true;
      part[p.between ? 'hinge' : 'body'].add(mesh);
      return mesh;
    });
    // How far the part's own skin can be from the path: so far towards the eye the arrowhead is, whole and on the same spot of the
    // picture.
    const off = (p.shape === 'ring' ? Math.max(thick, ((1 - (p.hole ?? 0.6)) / 2) * Math.max(p.size[0], p.size[1])) : thick) / 2;
    return [{ part, ways, cones, path, cone, off, long, round }];
  });
  // Puts them where they are after so much time, for one who looks from there at a picture so many pixels tall. time: in seconds.
  const eye = vector();
  function glide(time, camera, tall) {
    const pixel = (2 * Math.tan(rad(camera.fov) / 2)) / tall; // how large a pixel is, at one from the eye
    const least = LEAST * (tall < 300 ? 0.82 : 1) * pixel;
    for (const { part, ways, cones, path, cone, off, long, round } of flows) {
      const turn = ways.get(now.index);
      if (!turn) continue;
      const n = cones.length;
      const gone = (time * 0.17 * reach * n) / long;
      const space = cones[0].parent;
      const line = path ?? new THREE.LineCurve3(part.from, part.to);
      cones.forEach((mesh, k) => {
        const u = ((k + (((0.5 + turn * gone) % 1) + 1)) % n) / n;
        mesh.position.copy(line.getPointAt(u));
        mesh.quaternion.setFromUnitVectors(AXIS.y, line.getTangentAt(u).multiplyScalar(turn));
        // It grows as it comes in at the one end and shrinks as it goes out at the other, where the path has ends.
        space.worldToLocal(eye.copy(camera.position)).sub(mesh.position);
        const size = Math.max(1, (least * eye.length()) / cone.long); // one that would be too small to tell its way is larger
        mesh.scale.setScalar(size * Math.max(0.01, round ? 1 : Math.min(1, (Math.min(u, 1 - u) * n) / 0.3)));
        mesh.position.addScaledVector(eye.normalize(), off + 1.2 * size * cone.wide);
      });
    }
    if (flows.length) spin.updateMatrixWorld(true);
  }

  // Its arrows have to be in the picture too.
  await through((f) => f.arrows.length > 0, () => {
    for (const { index, entry } of arrows) if (index === now.index) for (const end of entry.ends) for (const by of CUBE) furthest(point.copy(end).addScaledVector(by, entry.thick * 0.7));
  });
  const points = [...new Map(best.map(({ at: p }) => [p.toArray().join(' '), p])).values()];

  // The paper is right under what stands on it. What has a round foot, or moves up and down, hangs in the air over it.
  const still = frames.every((f) => f.move[1] === 0 && f.turn[0] === 0 && f.turn[2] === 0) && low && !low.part.p.parent && !ROUND.has(low.part.p.shape);
  const floor = box.min.y - (still ? 0.002 : 0.09) * reach;
  studio.stand({ middle: box.getCenter(vector()), reach: 1.05 * reach, floor });

  const solidsIn = (body) => {
    const meshes = [];
    body.traverse((o) => o.isMesh && !o.userData.line && !o.userData.print && !o.userData.flow && !o.userData.through && meshes.push(o));
    return meshes;
  };
  // Whether a ray meets this part, or arrow, before any that hides it.
  function meets(ray, who) {
    const arrow = who >= parts.length ? arrows.find(({ index, number }) => index === now.index && number === who) : null;
    const [found] = ray.intersectObjects(solidsIn(arrow ? arrow.link.group : parts[who].body), false);
    if (!found || arrow) return Boolean(found);
    return !parts.some((part, i) => i !== who && part.there > 0.5 && part.pale === 1 && !glass(part.p) && !(lit.size && !lit.has(part.p.id)) && ray.intersectObjects(solidsIn(part.body), false)[0]?.distance < found.distance - 0.01 * reach);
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
    points,
    flowing: () => flows.some(({ ways }) => ways.has(now.index)),
    // The arrows of the pose that say something: { part: its number among the sights, says, kind, ends: where it is from and to }.
    saying: () => arrows.filter(({ index, says }) => says && index === now.index).map(({ number, says, entry }) => ({ part: number, says, kind: entry.kind, ends: entry.ends })),
    // The place that some words about a hand mean, in the world: its thumb or its fingers. Null for any other part or words.
    spotOf(i, text) {
      const { p, body } = parts[i] ?? { p: {} };
      const which = p.shape === 'hand' && (/\bthumb/i.test(text) ? 'thumb' : /\bfingers?\b/i.test(text) ? 'fingers' : null);
      return which ? body.localToWorld(vector(handSpots(p.kind)[which].map((share, k) => share * p.size[k]))) : null;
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
