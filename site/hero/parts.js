// Shapes the scenes share.
import { RoundedBoxGeometry } from '../vendor/three.js';
import { T, V, rising } from './desk.js';

// A block cut from board: the edge only catches the light. It stands up out of the book in one piece.
export const cut = (w, h, d, r = .014) => { const g = new RoundedBoxGeometry(w, h, d, 2, r); g.userData.whole = true; return g; };
export const dot = (r, detail = 16) => new T.SphereGeometry(r, detail, Math.round(detail * .75));
export const ngon = (n, r, x = 0, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2; return [x + Math.cos(a) * r, Math.sin(a) * r]; });
// A flat shape of some thickness, standing upright and facing the reader.
export function plate(points, depth, bevel = .014, holes = []) {
  const path = (list, Kind) => { const s = new Kind(); list.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }, shape = path(points, T.Shape); shape.holes = holes.map((hole) => path(hole, T.Path));
  const g = new T.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, bevelOffset: -bevel }); g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
}
// A round tube along points; radius(t) runs from 0 to 1. Closed ends unless it is a ring.
export function tube(points, radius, { sides = 14, steps = 80, closed = false } = {}) {
  const curve = new T.CatmullRomCurve3(points, closed), frame = curve.computeFrenetFrames(steps, closed), place = [], normal = [], index = [], n = V();
  const ring = (p, r, i, lean, along) => { for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2; n.copy(frame.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[i], Math.sin(a)); place.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); n.multiplyScalar(Math.cos(lean)).addScaledVector(along, Math.sin(lean)); normal.push(n.x, n.y, n.z); } };
  const cap = (i, side) => { const p = curve.getPointAt(i / steps), r = radius(i / steps), along = frame.tangents[i]; for (let k = 0; k <= 4; k++) { const a = (side < 0 ? 4 - k : k) / 4 * Math.PI / 2; ring(p.clone().addScaledVector(along, side * r * Math.sin(a)), Math.max(1e-5, r * Math.cos(a)), i, side * a, along); } };
  if (!closed) cap(0, -1); for (let i = 0; i <= steps; i++) ring(curve.getPointAt(i / steps), radius(i / steps), i, 0, frame.tangents[i]); if (!closed) cap(steps, 1);
  const rings = place.length / 3 / (sides + 1); for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const k = i * (sides + 1) + j; index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g;
}
// Many copies of one part, each with its own place p, turn q, size s and colour c (or a matrix m).
const matrix = new T.Matrix4(), plain = new T.Quaternion(), even = V(), tint = new T.Color();
export function many(geometry, material, list) {
  const o = new T.InstancedMesh(geometry, material, list.length); o.frustumCulled = false;
  o.set = (all) => { all.forEach((e, i) => { o.setMatrixAt(i, e.m ?? matrix.compose(e.p, e.q ?? plain, typeof e.s === 'object' ? e.s : even.setScalar(e.s ?? 1))); if (e.c !== undefined) o.setColorAt(i, tint.set(e.c)); }); o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; };
  o.set(list); return o;
}
// Several shapes in one, each [shape, colour, matrix], so that they are drawn in one go. A shape that brings colours of its own keeps them.
export function glue(list) {
  const place = [], normal = [], color = [], index = [], p = V(), n = V(), turn = new T.Matrix3();
  for (const [shape, tone, m] of list) {
    const from = place.length / 3, { position, normal: way, color: own } = shape.attributes, count = position.count; if (m) turn.getNormalMatrix(m); tint.set(tone ?? 0xffffff);
    for (let i = 0; i < count; i++) { p.fromBufferAttribute(position, i); n.fromBufferAttribute(way, i); if (m) { p.applyMatrix4(m); n.applyMatrix3(turn).normalize(); } place.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); if (own) color.push(own.getX(i), own.getY(i), own.getZ(i)); else color.push(tint.r, tint.g, tint.b); }
    if (shape.index) for (const i of shape.index.array) index.push(from + i); else for (let i = 0; i < count; i++) index.push(from + i); shape.dispose();
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.setIndex(index); return g;
}
// A small ball as the reader sees it: its front half, and a disc of ink a hair larger behind it. For crowds: about 60 triangles, outline and all.
export const grain = (r, { sides = 10, rings = 3, line = .011, x = 0, y = 0, z = 0, tone = 0xffffff } = {}) => {
  const lean = .56; return glue([[new T.SphereGeometry(r, sides, rings, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2 - lean).translate(x, y, z), tone], [new T.CircleGeometry(r + line, sides).translate(0, 0, -r * .05).rotateX(-lean).translate(x, y, z), 0x243f7a]]);
};
const up = V(0, 1, 0);
// Place, turn and size for a rod one unit long that should reach from a to b.
export const between = (a, b, r = 1) => { const way = b.clone().sub(a), long = way.length(); return { p: a.clone().add(b).multiplyScalar(.5), q: new T.Quaternion().setFromUnitVectors(up, way.normalize()), s: V(r, long, r) }; };
// Words printed on something, `size` units high, from their left edge.
export function print(text, size = .15, { color = '#1d2433', font = '600 {}px Geist, sans-serif' } = {}) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), px = 72, set = font.replace('{}', px); pen.font = set; canvas.width = Math.ceil(pen.measureText(text).width) + 8; canvas.height = Math.round(px * 1.3); pen.font = set; pen.fillStyle = color; pen.textBaseline = 'middle'; pen.fillText(text, 4, canvas.height / 2);
  const map = new T.CanvasTexture(canvas); map.anisotropy = 8; map.colorSpace = T.SRGBColorSpace; const w = canvas.width / px * size, m = new T.Mesh(new T.PlaneGeometry(w, canvas.height / px * size), rising(new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }))); m.geometry.translate(w / 2, 0, 0); m.userData.quiet = true; return m;
}
