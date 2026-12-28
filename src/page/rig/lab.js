// What stands in a laboratory: atom, lens and beaker.
import { ball, fewer, fit, loft, merged, rounded, turned } from './shapes.js';
import { clearSolid, shine } from './plain.js';

const { PI, abs, cos, max, min, sin, sqrt } = Math;
const TAU = 2 * PI;

// ---------- the atom ----------

// A ball in its element's colour with its sign on it, which always stands on the side one looks from (kit.print's facing).
export function atom(p, kit) {
  const role = `atom:${p.kind}`;
  const d = min(...p.size);
  const g = new THREE.Group();
  g.add(kit.solid(ball(p.size), kit.paint(role), { crease: 3 }));
  const letters = p.kind.length;
  g.add(kit.print(p.kind, d * (letters > 1 ? 0.44 : 0.52), { color: kit.inkOn(role), facing: 0.54 * max(...p.size) }));
  return g;
}

// ---------- the lens ----------

export function lens(p, kit) {
  const [x, y, z] = p.size;
  const rim = 0.14; // how thick its edge is, as a share of the middle
  const deep = 0.5 * (1 - rim);
  const R = (0.25 + deep * deep) / (2 * deep); // the ball that a face 1 wide and so deep is cut from
  const rings = fewer(12, 6);
  const face = Array.from({ length: rings + 1 }, (_, i) => {
    const r = 0.5 * (1 - i / rings);
    return [r, rim / 2 + sqrt(R * R - r * r) - (R - deep)];
  });
  const outline = [...face.map(([r, h]) => [r, -h]).reverse(), ...face];
  const solid = turned(outline, { segs: 72 }).rotateX(PI / 2).scale(x, y, z);
  const g = new THREE.Group();
  // its edge is ground dull: a pale ring that shows how thick it is there
  const edge = turned(rounded([[0.482, -rim / 2 - 0.012], [0.5, -rim / 2, 0.004], [0.5, rim / 2, 0.004], [0.482, rim / 2 + 0.012]], { closed: true }), { segs: 72, ring: true }).rotateX(PI / 2).scale(x, y, z);
  g.add(kit.solid(edge, kit.paint(p.tone ?? 'glass', { rough: 0.8, coat: 0, clear: 1 }), { line: null, crease: 0.5 }));
  g.add(clearSolid(kit, solid, kit.paint(p.tone ?? 'glass', { rough: 0.05, coat: 1, clear: 0.36 }), { crease: 0.5 }));
  // a window shines in it, once in front and once behind
  const streak = (side, far, wide) => (u, v) => {
    const a = PI * (0.72 + 0.34 * v);
    const r = far - wide * u;
    return [side * r * cos(a) * x, r * sin(a) * y, side * (rim / 2 + sqrt(R * R - r * r) - (R - deep) + 0.004) * z];
  };
  g.add(shine(streak(1, 0.42, 0.045), streak(1, 0.35, 0.02), streak(-1, 0.42, 0.045), streak(-1, 0.35, 0.02)));
  return g;
}

// ---------- the beaker ----------

const WALL = 0.022; // of its width

export function beaker(p, kit) {
  const [x, y, z] = p.size;
  const d = min(x, z);
  const R = 0.455 * d;
  const wall = WALL * d;
  const floor = 1.6 * wall;
  const low = -y / 2;
  const top = y / 2;
  const round = min(0.1 * d, 0.2 * y);
  const lip = min(0.05 * d, 0.1 * y);
  // the wall from its foot up, out over the lip, and down again inside. At the spout, on the left, the lip is drawn out.
  const outline = rounded([[0, low], [R, low, round], [R, top - lip, 0.7 * lip], [0.5 * d, top - 0.5 * wall, 0.4 * wall], [0.5 * d - 0.6 * wall, top + 0.2 * wall, 0.4 * wall], [R - wall, top - 1.2 * lip, 0.7 * lip], [R - wall, low + floor, round * 0.8], [0, low + floor]], { steps: 5 });
  const segs = fewer(72, 24);
  const spout = (a, h) => {
    const off = Math.atan2(sin(a - PI), cos(a - PI)) / 0.42;
    const near = max(0, min(1, (h - (top - 3.2 * lip)) / (3.2 * lip)));
    return abs(off) < 1 ? (0.5 + 0.5 * cos(off * PI)) * near * near : 0;
  };
  const glass = loft(outline.map(([r, h]) => (r < 1e-6 ? [[0, h, 0]] : Array.from({ length: segs }, (_, i) => {
    const a = (i / segs) * TAU;
    const s = spout(a, h);
    const far = r + s * 0.09 * d;
    return [far * cos(a), h - s * 0.25 * lip, far * sin(a)];
  }))));
  // what is in it: filled to three fifths, in the part's tone
  const filled = p.tone && p.tone !== 'glass';
  const level = low + floor + 0.6 * (y - floor);
  const inR = R - wall * 1.15;
  const liquid = filled && turned(rounded([[0, low + floor * 1.1], [inR, low + floor * 1.1, round * 0.8], [inR, level], [0, level]], { steps: 5 }), { segs: 64 });
  // the marks: short lines on the front, every second one longer
  const marks = merged(Array.from({ length: 6 }, (_, i) => {
    const h = low + (0.2 + 0.11 * i) * y;
    const long = (i % 2 ? 0.42 : 0.24) / 2;
    const thick = 0.003 * min(y, 1.6 * d);
    const n = 8;
    const rows = Array.from({ length: n + 1 }, (_, k) => {
      const a = PI / 2 - 0.5 + long * 2 * (k / n);
      return [[R, -thick], [R + 0.35 * wall, -thick], [R + 0.35 * wall, thick], [R, thick]].map(([r, v]) => [r * cos(a), h + v, r * sin(a)]);
    });
    return loft(rows);
  }));
  fit([glass, marks, liquid].filter(Boolean), p.size);
  const g = new THREE.Group();
  if (filled) g.add(clearSolid(kit, liquid, kit.paint(p.tone, { rough: 0.15, coat: 0.6, clear: 0.6 }), { line: 'fine', crease: 0.6 }));
  // They are drawn in the line's own ink, which is dark on a light sheet and light on a dark one: so only their line is kept.
  g.add(kit.solid(marks, kit.paint('ink'), { line: 'fine', crease: 0.5 }).children[0]);
  g.add(clearSolid(kit, glass, kit.paint('glass', { rough: 0.05, coat: 1, clear: 0.3 }), { crease: 0.6 }));
  return g;
}
