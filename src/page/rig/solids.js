// What every shape of the 3D models needs: corners that are sharp or smooth by their angle, the skin that the ink line is drawn
// with, and a thing turned on a lathe. Geometry only, with no colour and no light (rig/studio.js has those).
//
// A geometry that has normals of its own, smooth where the surface is round, is marked (userData.smooth), so that nothing works them
// out again. THREE is the page's inlined three.js.

// A geometry from plain lists of numbers. Three points to a triangle, or fewer points and an index.
function geometryOf({ position, normal, index }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (index) g.setIndex(index);
  g.userData.smooth = Boolean(normal);
  return g;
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
