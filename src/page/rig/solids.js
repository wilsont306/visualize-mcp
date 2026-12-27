// The shapes the 3D models are made of: geometry only, with no colour and no light (rig/studio.js has those). A box with rounded
// edges, a thing turned on a lathe, a ball, a wire swept along a path, a piece of a ring; and what they need: several put
// together as one, corners that are sharp or smooth by their angle, and the skin that the ink line is drawn with.
//
// Each is centred on 0 and has normals of its own, smooth where the surface is round. Those that do are marked (userData.smooth),
// so that nothing works them out again. THREE is the page's inlined three.js.

const TAU = 2 * Math.PI;
const clamp = (v, low, high) => Math.min(Math.max(v, low), high);

// A geometry from plain lists of numbers. Three points to a triangle, or fewer points and an index.
function geometryOf({ position, normal, index }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (index) g.setIndex(index);
  g.userData.smooth = Boolean(normal);
  return g;
}

// Several geometries as one: a part made of many pieces of one paint is then one thing to draw.
export function merged(pieces) {
  const position = [];
  const normal = [];
  for (const piece of pieces) {
    const g = piece.index ? piece.toNonIndexed() : piece;
    if (!g.attributes.normal) g.computeVertexNormals();
    // One by one: a call with a hundred thousand numbers in it is too much for some browsers.
    for (const v of g.attributes.position.array) position.push(v);
    for (const v of g.attributes.normal.array) normal.push(v);
  }
  const out = geometryOf({ position, normal });
  out.userData.smooth = pieces.every((g) => g.userData.smooth);
  return out;
}

// A geometry moved, turned (degrees) and stretched, as one line. It changes the one it is given.
export function placed(geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const how = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn.map((d) => (d * Math.PI) / 180)));
  return geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), how, new THREE.Vector3(...scale)));
}

// A number for each point in space, the same for points that lie on each other: a ten thousandth of the thing's size apart at most.
function spots(position) {
  let far = 0;
  for (let i = 0; i < position.count; i++) far = Math.max(far, Math.abs(position.getX(i)), Math.abs(position.getY(i)), Math.abs(position.getZ(i)));
  const fine = 1e4 / (far || 1);
  const known = new Map();
  const of = new Uint32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * fine)} ${Math.round(position.getY(i) * fine)} ${Math.round(position.getZ(i) * fine)}`;
    let spot = known.get(key);
    if (spot === undefined) known.set(key, (spot = known.size));
    of[i] = spot;
  }
  return { of, count: known.size };
}

// Normals by angle: where two faces meet at less than this (in radians) the surface is smooth, else the corner is sharp.
export function creased(geometry, angle) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const { position } = g.attributes;
  const { of, count } = spots(position);
  const corners = Array.from({ length: count }, () => []);
  const faces = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const wide = new THREE.Vector3().crossVectors(b, c); // as long as the face is large, so that a large one counts for more
    const face = { wide, way: wide.clone().normalize() };
    faces.push(face);
    for (let k = 0; k < 3; k++) corners[of[i + k]].push(face);
  }
  const least = Math.cos(angle);
  const normal = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const { way } = faces[Math.floor(i / 3)];
    a.set(0, 0, 0);
    for (const other of corners[of[i]]) if (other.way.dot(way) >= least) a.add(other.wide);
    a.normalize().toArray(normal, i * 3);
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.userData.smooth = true;
  return g;
}

// The skin of a thing, for its ink line: its faces with each point there once, and at each one way out, so that the skin stays
// whole at a sharp corner when it is blown up a little.
export function skin(geometry) {
  const { position } = geometry.attributes;
  const { of, count } = spots(position);
  const points = new Float32Array(count * 3);
  for (let i = 0; i < position.count; i++) for (let k = 0; k < 3; k++) points[of[i] * 3 + k] = position.array[i * 3 + k];
  const given = geometry.index;
  const index = [];
  for (let i = 0; i < (given ?? position).count; i += 3) {
    const face = [i, i + 1, i + 2].map((k) => of[given ? given.getX(k) : k]);
    if (new Set(face).size === 3) index.push(...face); // two of its points on one spot: no face
  }
  const g = geometryOf({ position: points, index });
  g.computeVertexNormals();
  return g;
}

// A box with its edges rounded off by r. More steps make a rounder edge. A flat side stays one flat face.
export function roundedBox(w, h, d, r = 0.12 * Math.min(w, h, d), steps = 3) {
  const round = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = new THREE.BoxGeometry(1, 1, 1, 2 * steps + 1, 2 * steps + 1, 2 * steps + 1).toNonIndexed();
  const { position, normal } = g.attributes;
  const half = [w / 2 - round, h / 2 - round, d / 2 - round];
  const way = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    // How far each point is round its corner, from 0 at the flat side to 1 at the edge of the cube: by equal angles.
    const at = [position.getX(i), position.getY(i), position.getZ(i)];
    const turned = at.map((v) => Math.sign(v) * Math.tan((clamp((Math.abs(v) * (2 * steps + 1) - 0.5) / steps, 0, 1) * Math.PI) / 4));
    way.set(...turned).normalize();
    const p = way.toArray().map((n, k) => Math.sign(at[k]) * half[k] + n * round);
    position.setXYZ(i, ...p);
    normal.setXYZ(i, ...way);
  }
  g.deleteAttribute('uv');
  g.userData.smooth = true;
  return g;
}

// A thing turned on a lathe, round y. outline: [how far out, how high] from its foot to its top. Corners sharper than crease are sharp.
export function lathe(outline, { around = 40, crease = 0.9 } = {}) {
  const g = new THREE.LatheGeometry(outline.map(([out, up]) => new THREE.Vector2(Math.max(out, 0), up)), around);
  g.deleteAttribute('uv');
  // Where the outline touches the axis a ring of faces has no width: they go.
  const flat = g.toNonIndexed().attributes.position;
  const kept = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < flat.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(flat, i + k));
    if (a.distanceToSquared(b) && b.distanceToSquared(c) && c.distanceToSquared(a)) kept.push(...a, ...b, ...c);
  }
  return creased(geometryOf({ position: kept }), crease);
}

// A rod along y, r thick from its middle, with its two ends rounded off by bevel.
export function rod(r, length, bevel = 0.12 * Math.min(2 * r, length), around = 40) {
  const b = Math.min(bevel, r, length / 2);
  const steps = 4;
  const edge = Array.from({ length: steps + 1 }, (_, k) => ((k / steps) * Math.PI) / 2);
  const foot = edge.map((a) => [r - b + b * Math.sin(a), -length / 2 + b - b * Math.cos(a)]);
  const top = edge.map((a) => [r - b + b * Math.cos(a), length / 2 - b + b * Math.sin(a)]);
  return lathe([[0, -length / 2], ...foot, ...top, [0, length / 2]], { around });
}

// A ball. Fine enough that its edge is round at the size of a picture.
export function ball(r, around = 48) {
  const g = new THREE.SphereGeometry(r, around, Math.round(around / 2));
  g.deleteAttribute('uv');
  g.userData.smooth = true;
  return g;
}

// A smooth line through points, for sweep. straight: joined by straight lines instead.
export function line(points, { closed = false, straight = false } = {}) {
  const all = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  if (!straight) return new THREE.CatmullRomCurve3(all, closed, 'centripetal');
  const path = new THREE.CurvePath();
  all.slice(1).forEach((to, i) => path.add(new THREE.LineCurve3(all[i], to)));
  if (closed) path.add(new THREE.LineCurve3(all.at(-1), all[0]));
  return path;
}

// A wire r thick from its middle, along a curve, in so many steps, with a half ball on each end where it has ends.
export function sweep(curve, r, { steps = 80, around = 12, closed = false, caps = true } = {}) {
  const wire = new THREE.TubeGeometry(curve, steps, r, around, closed);
  wire.deleteAttribute('uv');
  wire.userData.smooth = true;
  if (closed || !caps) return wire;
  const end = (u, way) => {
    const cap = new THREE.SphereGeometry(r, around, 4, 0, TAU, 0, Math.PI / 2);
    cap.deleteAttribute('uv');
    cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(u).multiplyScalar(way).normalize()));
    return cap.translate(...curve.getPointAt(u));
  };
  const all = merged([wire, end(0, -1), end(1, 1)]);
  all.userData.smooth = true;
  return all;
}

// A flat shape in the x-y plane made thick along z, its edges rounded off by bevel. The outline is the thing's own: it is drawn in by
// as much as the bevel adds.
export function slab(shape, depth, { bevel = 0, crease = 0.5, curve = 32 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: curve });
  g.deleteAttribute('uv');
  g.translate(0, 0, bevel - depth / 2);
  return creased(g, crease);
}

// A piece of a ring in the x-y plane, facing z: between two radii and two angles (degrees, anticlockwise from +x). All the way round
// it is a ring with a hole.
export function sector(inner, outer, from, to, depth, { bevel = 0.06 * (outer - inner), crease = 0.5 } = {}) {
  const shape = new THREE.Shape();
  if (to - from >= 360) {
    shape.absarc(0, 0, outer, 0, TAU, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, inner, 0, TAU, true);
    shape.holes.push(hole);
  } else {
    const [a, b] = [from, to].map((d) => (d * Math.PI) / 180);
    shape.absarc(0, 0, outer, a, b, false);
    shape.absarc(0, 0, inner, b, a, true);
    shape.closePath();
  }
  return slab(shape, depth, { bevel, crease });
}
