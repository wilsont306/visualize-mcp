// The plain parts of a 3D model: box, cylinder, sphere, cone, ring, tube and arrow. And what every family of parts uses:
// letters printed on a part, and glass.
import { PRINT } from '../palette.js';
import { ball, band, bar, fewer, fit, rounded, turned, wire } from './shapes.js';

const { PI, cos, hypot, max, min, sin } = Math;
const rad = (d) => (d * PI) / 180;

// ---------- print ----------

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// The same letters printed on several places of a part, as one mesh. high and wide: the room there is for them. Each spot
// tells where on the part a point of the print lies: (u, v) → [x, y, z], from the middle of the print, u to its right, v up.
export function printed(kit, text, { high, wide = Infinity, color, spots, fine = 1 }) {
  const mesh = kit.print(text, 1, { color });
  const [w, h] = [mesh.scale.x, mesh.scale.y];
  const k = min(high, wide / w);
  const pos = [];
  const uv = [];
  const index = [];
  const across = max(1, Math.round(8 * fine * min(2, w)));
  const up = max(1, Math.round(4 * fine));
  for (const spot of spots) {
    const first = pos.length / 3;
    for (let j = 0; j <= up; j++) {
      for (let i = 0; i <= across; i++) {
        pos.push(...spot((i / across - 0.5) * w * k, (j / up - 0.5) * h * k));
        uv.push(i / across, j / up);
        if (i === across || j === up) continue;
        const at = first + j * (across + 1) + i;
        index.push(at, at + 1, at + across + 1, at + 1, at + across + 2, at + across + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  mesh.geometry = geo;
  mesh.scale.set(1, 1, 1);
  mesh.userData.corners = spots.map((spot) => CORNERS.map(([x, y]) => spot((x * w * k) / 2, (y * h * k) / 2))); // of each, the lower left first
  return mesh;
}

// Places for a print: the front and the back of what faces z, and one on what is round about y.
export const front = (z, x = 0, y = 0) => (u, v) => [x + u, y + v, z];
export const back = (z, x = 0, y = 0) => (u, v) => [x - u, y + v, -z];
export const roundY = (rx, rz, y = 0, turn = 0) => (u, v) => {
  const a = turn + u / ((rx + rz) / 2);
  return [rx * sin(a), y + v, rz * cos(a)];
};

// The side a model is seen from as it opens (kit.eye): how far round, how far from above. A print on a round body
// stands there whole, and again further round it, so that one meets it from most sides: a narrow one three times, else twice.
const NARROW = 1.1; // radians a print may take of a round body to stand there three times
export function around({ eye }, rx, rz, letters) {
  if (max(rx, rz) > 1.4 * min(rx, rz)) return { turns: [0, PI], wide: 1.5 }; // pressed flat: it has a front and a back
  const count = letters < 3 ? 3 : 2;
  return { turns: Array.from({ length: count }, (_, i) => eye[0] + (i * 2 * PI) / count), wide: count === 3 ? NARROW : 1.5 };
}
// Whether a print facing these ways (normals at its corners) is whole or not to be seen at all from that side.
export function wholeOrHidden({ eye: [yaw, pitch] }, normals) {
  const way = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)];
  const seen = normals.map((n) => (n[0] * way[0] + n[1] * way[1] + n[2] * way[2]) / hypot(...n));
  return seen.every((v) => v > 0.35) || seen.every((v) => v < -0.1);
}

// How far a print lies over the surface: a hair, so that it never sinks in.
export const HAIR = 0.004;

// ---------- glass ----------

// A solid one sees through. Its ink line is the far side of a skin round it, which must not show through the glass: so the
// line is drawn last, after a sheet without colour in the solid's own form that hides all but the edge.
const lines = new WeakMap(); // the kit's line -> the same line, drawn among what is clear
let mask = null;
export function clearSolid(kit, geometry, material, options) {
  const mesh = kit.solid(geometry, material, options);
  const edge = mesh.children[0];
  if (!edge) return mesh;
  mask ??= new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false });
  if (!lines.has(edge.material)) {
    const line = edge.material.clone();
    line.uniforms = edge.material.uniforms; // its width and colour go on following the kit's
    line.transparent = true;
    lines.set(edge.material, line);
  }
  edge.material = lines.get(edge.material);
  edge.renderOrder = 4;
  const hides = new THREE.Mesh(mesh.geometry, mask);
  hides.renderOrder = 3;
  mesh.add(hides);
  return mesh;
}

// The pale streak where a window shines in glass: a thin leaf on the glass, its long way v, its short way u, both 0 to 1.
// Pointed at both ends, as it would be drawn.
let white = null;
export function shine(...onto) {
  const n = 14;
  const pos = [];
  const index = [];
  for (const spot of onto) {
    const first = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      const wide = sin((PI * j) / n) ** 0.7;
      for (const u of [-1, 0, 1]) pos.push(...spot(0.5 + 0.5 * u * wide, j / n));
      if (j === n) continue;
      const at = first + 3 * j;
      for (const k of [0, 1]) index.push(at + k, at + k + 1, at + k + 3, at + k + 1, at + k + 4, at + k + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  white ??= new THREE.MeshBasicMaterial({ color: PRINT.pale, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geo, white);
  mesh.renderOrder = 2;
  return mesh;
}

// What is inside glass casts no shadow, as the glass casts none: it would lie there without what it is in. (With soft shadows
// three.js lets whatever takes a shadow cast one too.)
export function noShadow(mesh) {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// A plain part of a tone one sees through is made as glass is.
const whole = (kit, geometry, material, options) => (material.transparent ? clearSolid(kit, geometry, material, options) : kit.solid(geometry, material, options));

// ---------- the parts ----------

export function box(p, kit) {
  const [x, y, z] = p.size;
  const [least, middle] = [...p.size].sort((a, b) => a - b);
  const tone = p.tone ?? 'metal';
  const g = new THREE.Group();
  g.add(whole(kit, bar(x, y, z, min(0.3 * least, 0.075 * middle), { steps: 4 }), kit.paint(tone, { rough: 0.5, coat: 0.3 }), { crease: 0.7 }));
  if (p.print) g.add(printed(kit, p.print, { high: 0.62 * y, wide: 0.8 * x, color: kit.inkOn(tone), spots: [front(z / 2 + HAIR * z), back(z / 2 + HAIR * z)] }));
  return g;
}

export function cylinder(p, kit) {
  const [x, y, z] = p.size;
  const tone = p.tone ?? 'metal';
  const d = min(x, z);
  const b = min(0.055 * d, 0.3 * y);
  const g = new THREE.Group();
  const solid = turned(rounded([[0, -y / 2], [d / 2, -y / 2, b], [d / 2, y / 2, b], [0, y / 2]]), { segs: 56 });
  g.add(whole(kit, fit([solid], p.size)[0], kit.paint(tone, { rough: 0.45, coat: 0.3 }), { crease: 0.6 }));
  if (p.print) {
    const { turns, wide } = around(kit, x, z, p.print.length);
    const spots = turns.map((turn) => roundY((x / 2) * (1 + HAIR), (z / 2) * (1 + HAIR), 0, turn));
    g.add(printed(kit, p.print, { high: min(0.62 * y, 0.9 * d), wide: (wide * (x + z)) / 4, color: kit.inkOn(tone), fine: 2, spots }));
  }
  return g;
}

export function sphere(p, kit) {
  const [x, y, z] = p.size.map((v) => v / 2);
  const tone = p.tone ?? 'metal';
  const g = new THREE.Group();
  g.add(whole(kit, ball(p.size), kit.paint(tone, { rough: 0.35, coat: 0.6 }), { crease: 3 }));
  if (p.print) {
    const { turns, wide } = around(kit, x, z, p.print.length);
    const up = 0.75 * kit.eye[1]; // a little over the middle, as one looks from above
    const k = 1 + 1.5 * HAIR;
    const onto = (turn) => (u, v) => {
      // on a ball of 1: first about its front, then lifted, then turned round
      const [a, b] = [(2 * u) / (x + z), v / y];
      const [px, py, pz] = [sin(a) * cos(b), sin(b), cos(a) * cos(b)];
      const [ly, lz] = [py * cos(up) + pz * sin(up), pz * cos(up) - py * sin(up)];
      return [k * x * (px * cos(turn) + lz * sin(turn)), k * y * ly, k * z * (lz * cos(turn) - px * sin(turn))];
    };
    g.add(printed(kit, p.print, { high: 0.8 * y, wide: (wide * (x + z)) / 2, color: kit.inkOn(tone), fine: 2, spots: turns.map(onto) }));
  }
  return g;
}

export function cone(p, kit) {
  const [x, y, z] = p.size;
  const d = min(x, z);
  const solid = turned(rounded([[0, -y / 2], [d / 2, -y / 2, min(0.05 * d, 0.2 * y)], [0.02 * d, y / 2 - 0.01 * y], [0, y / 2]]), { segs: 56 });
  const g = new THREE.Group();
  g.add(whole(kit, fit([solid], p.size)[0], kit.paint(p.tone ?? 'accent', { rough: 0.45, coat: 0.35 }), { crease: 0.6 }));
  return g;
}

// What an arc of a ring or a magnet is in radians, from the smaller angle to the greater; the whole round without one.
export function arcOf(p) {
  if (!p.arc) return null;
  const from = rad(p.arc[0]);
  let to = rad(p.arc[1]);
  while (to <= from + 1e-6) to += 2 * PI;
  return { from, to: min(to, from + 2 * PI) };
}

export function ring(p, kit) {
  const [x, y, z] = p.size;
  const tone = p.tone ?? 'brass';
  const hole = p.hole ?? 0.6;
  const arc = arcOf(p);
  const solid = band(hole / 2, 0.5, z / min(x, y), 0.06 * min(1 - hole, (2 * z) / min(x, y)) + 0.012 * min(1, z / min(x, y)), { ...arc, segs: 96 }).scale(x, y, min(x, y));
  const g = new THREE.Group();
  g.add(whole(kit, solid, kit.paint(tone, { rough: 0.4, coat: 0.3 }), { crease: 0.6 }));
  if (p.print) {
    const at = arc ? (arc.from + arc.to) / 2 : PI / 2;
    const r = (1 + hole) / 4;
    const spot = [r * cos(at) * x, r * sin(at) * y];
    const wide = arc ? min(1, (arc.to - arc.from) * r) : 1;
    g.add(printed(kit, p.print, { high: 0.36 * (1 - hole) * min(x, y), wide: 0.8 * wide * min(x, y) * max(0.5 * (1 - hole), 0.3), color: kit.inkOn(tone), spots: [front(z / 2 + HAIR * z, ...spot), back(z / 2 + HAIR * z, ...spot)] }));
  }
  return g;
}

// The smooth line through a tube's points.
export const tubeLine = (p) => new THREE.CatmullRomCurve3(p.path.map((q) => new THREE.Vector3(...q)), false, 'centripetal');

export function tube(p, kit) {
  const line = tubeLine(p);
  const n = fewer(min(150, 14 * (p.path.length - 1) + 6), 16);
  const points = p.path.length === 2 ? [0, 1].map((u) => line.getPoint(u)) : line.getSpacedPoints(n);
  const g = new THREE.Group();
  g.add(whole(kit, wire(points.map((q) => q.toArray()), p.thick / 2, { sides: 14 }), kit.paint(p.tone ?? 'copper', { rough: 0.4, coat: 0.3 }), { line: 'fine', crease: 1 }));
  return g;
}

// ---------- arrows ----------

const ARROWS = ['push', 'move', 'current'];

// An arrow's outline [radius, y], its tip at y = 1/2 · long, with a shaft r and a head R wide and `head` long.
export function arrowOutline(long, r, R, head) {
  const neck = long / 2 - head;
  const e = min(0.12 * R, 0.2 * head);
  return rounded([[0, -long / 2], [r, -long / 2, 0.35 * r], [r, neck], [R, neck, e], [0.05 * R, long / 2 - 0.02 * head, 0.03 * R], [0, long / 2]]);
}

export function arrow(p, kit) {
  const [x, y, z] = p.size;
  const wide = min(x, z);
  const head = min(1.2 * wide, 0.5 * y);
  const solid = turned(arrowOutline(y, 0.21 * wide, wide / 2, head), { segs: 48 });
  const kind = ARROWS.includes(p.kind) ? p.kind : 'push';
  const g = new THREE.Group();
  g.add(whole(kit, fit([solid], p.size)[0], kit.paint(p.tone ?? kind, { rough: 0.45, coat: 0.4 }), { crease: 0.5 }));
  return g;
}
