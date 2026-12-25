// Things cut from thin sheets, one above the other. Every part is a distance field in the plane, and a sheet is that field cut at one level.
// x to the right, z towards the reader, y up; the page is y = 0. Nothing here draws: it only makes the arrays that studio.js draws from.
import * as T from '../vendor/three.js';
export { T };
export const FAR = 14.6;                // how far off the reader stands from the whole picture
// Where he stands who looks at the place `at`, `rise` degrees steep (`eye` in the layout of a scene).
export const reader = ({ at: [x, y, z], rise }) => { const a = rise * Math.PI / 180; return [x, y + Math.sin(a) * FAR, z + Math.cos(a) * FAR]; };
// A place of the page as it is at a height, on his line of sight, so that what stands there covers the very place where it is printed (`to`); and how much smaller things are there (`small`).
export const lift = (eye) => { const [ex, ey, ez] = reader(eye), small = (h) => (ey - h) / ey; return { small, to: (x, z, h) => { const s = small(h); return [ex + (x - ex) * s, h, ez + (z - ez) * s]; } }; };
export const TAU = Math.PI * 2, hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const random = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0) ^ (s >>> 14)) / 4294967296 + .5;

/* ---- Colour: [r, g, b] from 0 to 255, and steps between two of them that are even to the eye (OKLab) ---- */
const light = (c) => (c /= 255, c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), shown = (c) => Math.round(255 * (c = clamp(c), c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055));
export const rgb = (c) => (Array.isArray(c) ? c : [c >> 16 & 255, c >> 8 & 255, c & 255]);
const lab = (c) => { const [r, g, b] = rgb(c).map(light), l = Math.cbrt(.4122 * r + .5363 * g + .0514 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const unlab = ([L, a, b]) => { const l = (L + .3963 * a + .2158 * b) ** 3, m = (L - .1056 * a - .0639 * b) ** 3, s = (L - .0895 * a - 1.2915 * b) ** 3; return [4.0767 * l - 3.3077 * m + .2310 * s, -1.2684 * l + 2.6098 * m - .3413 * s, -.0042 * l - .7034 * m + 1.7076 * s].map(shown); };
export const tint = (from, to, t) => { const a = lab(from), b = lab(to); return unlab(a.map((v, i) => mix(v, b[i], t))); };
export const steps = (from, to, n) => Array.from({ length: n }, (_, i) => tint(from, to, n > 1 ? i / (n - 1) : 0));
const paler = (c, t) => c.map((v) => shown(mix(light(v), 1, t)));
// How much black ink stands for a colour on a page without colours, from 0 to 1: light ones become a few light greys, dark ones stay ink. White has a trace of it, as 0 is no print at all.
const inked = (c) => { const [l] = lab(c); return l > .72 ? Math.max(.004, (1 - l) * .75) : l > .62 ? .42 : .82; };

/* ---- Cutting: a field on a grid, and the outlines where it passes a level (inside is below it, and on the left hand) ---- */
export function field(f, [x0, z0, x1, z1], step) {
  const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, at = new Float32Array(nx * nz), OUT = 1e3;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) at[j * nx + i] = i && j && i < nx - 1 && j < nz - 1 ? f(x0 + i * step, z0 + j * step) : OUT;
  return { nx, nz, x0, z0, step, at, map(g) { const o = new Float32Array(at.length); for (let j = 0, q = 0; j < nz; j++) for (let i = 0; i < nx; i++, q++) o[q] = at[q] === OUT ? OUT : g(at[q], x0 + i * step, z0 + j * step); return { ...this, at: o }; } };
}
const area = (l) => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += l[j][0] * l[i][1] - l[i][0] * l[j][1]; return s / 2; };
const within = ([x, z], l) => { let odd = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > z) !== (l[j][1] > z) && x < (l[j][0] - l[i][0]) * (z - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd; return odd; };
// the same line with its points this far apart
export function even(line, gap, closed = true) {
  const n = line.length, m = closed ? n : n - 1, run = [0]; for (let i = 0; i < m; i++) { const a = line[i], b = line[(i + 1) % n]; run.push(run[i] + hyp(b[0] - a[0], b[1] - a[1])); }
  const k = Math.max(closed ? 6 : 2, Math.round(run[m] / gap)), out = []; let i = 0;
  for (let q = 0; q < k + !closed; q++) { const d = Math.min(run[m], q / k * run[m]); while (i < m - 1 && run[i + 1] < d) i++; const a = line[i], b = line[(i + 1) % n], t = (d - run[i]) / (run[i + 1] - run[i] || 1); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
  return out;
}
// Shapes, each an outline with the holes in it.
export function cut(fd, level = 0, { gap = fd.step * 1.15, soft = 2, least = 0 } = {}) {
  const { nx, nz, x0, z0, step, at } = fd, next = new Map(), place = new Map(), outer = [], holes = [];
  const cross = (i, j, k, l) => { const a = at[j * nx + i], b = at[l * nx + k], id = 2 * (Math.min(j, l) * nx + Math.min(i, k)) + (j === l ? 0 : 1); if (!place.has(id)) { const t = clamp((level - a) / (b - a), .02, .98); place.set(id, [x0 + mix(i, k, t) * step, z0 + mix(j, l, t) * step]); } return id; };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = j * nx + i, n = (at[q] < level) + (at[q + 1] < level) + (at[q + nx + 1] < level) + (at[q + nx] < level); if (!n || n === 4) continue;
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(([p, r]) => at[r * nx + p] < level);
    for (let k = 0; k < 4; k++) if (v[k] && !v[(k + 1) % 4]) { let e = (k + 1) % 4; while (v[e] || !v[(e + 1) % 4]) e = (e + 1) % 4; next.set(cross(...c[k], ...c[(k + 1) % 4]), cross(...c[e], ...c[(e + 1) % 4])); }
  }
  while (next.size) {
    const [start] = next.keys(), loop = []; let id = start; while (next.has(id)) { loop.push(place.get(id)); const to = next.get(id); next.delete(id); id = to; }
    if (loop.length < 6) continue; let l = even(loop, gap); for (let s = 0; s < soft; s++) l = l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return [p[0] / 2 + (a[0] + b[0]) / 4, p[1] / 2 + (a[1] + b[1]) / 4]; });
    const s = area(l); if (Math.abs(s) >= least) (s > 0 ? outer : holes).push(l);
  }
  return outer.map((o) => ({ outer: o, holes: holes.filter((h) => within(h[0], o) && !outer.some((q) => q !== o && within(h[0], q) && within(q[0], o))) }));
}
export const disc = (x, z, r, n = 14, wave = null) => ({ outer: Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = wave ? wave(a) * r : r; return [x + Math.cos(a) * k, z + Math.sin(a) * k]; }), holes: [] });
export const ringed = (x, z, r, inner, n = 14, wave, wave2 = wave) => ({ outer: disc(x, z, r, n, wave).outer, holes: [disc(x, z, inner, n, wave2).outer.reverse()] });
// distance to a closed outline, below 0 inside
export const toLine = (l) => (x, z) => { let d = 1e9, odd = false; for (let i = 0, n = l.length, j = n - 1; i < n; j = i++) { const ax = l[j][0], az = l[j][1], ex = l[i][0] - ax, ez = l[i][1] - az, wx = x - ax, wz = z - az, t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)), bx = wx - ex * t, bz = wz - ez * t; d = Math.min(d, bx * bx + bz * bz); if ((l[i][1] > z) !== (az > z) && x < ex * (z - az) / ez + ax) odd = !odd; } return Math.sqrt(d) * (odd ? -1 : 1); };

/* ---- A pile of sheets, and the pen lines on it ---- */
export class Pile {
  constructor() { Object.assign(this, { place: [], normal: [], paper: [], print: [], index: [], pens: { a: [], b: [], before: [], after: [], ink: [], weight: [] }, i: 0 }); this.at(); }
  // What follows is thing number `i` of this pile, from 0 to 255: in a story each thing goes its own way, and is still drawn together with the others.
  one(i) { this.i = i; return this; }
  // Sets what follows down at a place, turned and sized.
  at(x = 0, y = 0, z = 0, turn = 0, size = 1) { this.m = { x, y, z, c: Math.cos(turn), s: Math.sin(turn), size }; return this; }
  put(x, y, z, nx, ny, nz, paper, print) {
    const { m, place } = this; place.push(m.x + (x * m.c - z * m.s) * m.size, m.y + y * m.size, m.z + (x * m.s + z * m.c) * m.size); this.normal.push((nx * m.c - nz * m.s) * 127, ny * 127, (nx * m.s + nz * m.c) * 127, 0);
    this.paper.push(paper[0], paper[1], paper[2], this.i); this.print.push(print[0], print[1], print[2], print[3]); return place.length / 3 - 1;
  }
  // Shapes at height y, t thick. `top`: its colour, `side`: that of the cut edge, `lip`: of the bevel between them; on the flat page `print`, its colour, and `ink`, how black it is there without colours, or 0: nothing is printed there, and the squares of the page go on through it;
  // `pen`: [colour, weight in 3D, on the page] of the line along the edge. With a fourth number it is only that thick where a unit has so many pixels: seen smaller it is thinner, and gone at a sixth of that.
  sheet(shapes, { y, t = .04, top, side, lip, print = top, ink = inked(print), pen, bevel = Math.min(.009, t * .3), inside = true }) {
    top = rgb(top); print = [...rgb(print), ink * 255]; side = side ? rgb(side) : paler(top, .28); lip = lip ? rgb(lip) : paler(side, .35);
    const rows = bevel ? [[bevel, 0, .75, .66, lip], [0, bevel, .75, .66, lip], [0, bevel, 1, .02, side], [0, t, 1, .02, side]] : [[0, 0, 1, .02, side], [0, t, 1, .02, side]], m = rows.length;
    for (const { outer, holes } of [shapes].flat()) {
      const loops = [outer, ...holes], start = [], lean = loops.map((l) => l.map((_, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], x = b[1] - a[1], z = a[0] - b[0], d = hyp(x, z) || 1; return [x / d, z / d]; }));
      loops.forEach((l, k) => l.forEach(([x, z], i) => { const id = this.put(x - lean[k][i][0] * bevel, y, z - lean[k][i][1] * bevel, 0, 1, 0, top, print); start[k] ??= id; }));
      const flat = loops.map((l) => l.map(([x, z]) => new T.Vector2(x, z))), all = loops.flat(); for (const [a, b, c] of T.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) { const A = all[a], B = all[b], D = all[c], up = (B[1] - A[1]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[1] - A[1]) > 0; this.index.push(start[0] + a, start[0] + (up ? b : c), start[0] + (up ? c : b)); }
      loops.forEach((l, k) => {
        const from = this.place.length / 3, n = l.length; l.forEach(([x, z], i) => { const [nx, nz] = lean[k][i]; for (const [inn, down, h, u, c] of rows) this.put(x - nx * inn, y - down, z - nz * inn, nx * h, u, nz * h, c, print); });
        for (let i = 0; i < n; i++) for (let r = 0; r < m; r += 2) { const a = from + i * m + r, b = from + (i + 1) % n * m + r; this.index.push(a, b, a + 1, b, b + 1, a + 1); }
        if (pen && (!k || inside)) this.pen(l.map(([x, z]) => [x, y - bevel, z]), pen, true);
      });
    }
    return this;
  }
  // A strip along points [x, y, z], `broad` wide, that goes up and down with them, with a pen line along both its edges. `first`: each of its points is a thing of its own, from this number on, so that a story can roll it out.
  strip(line, broad, { t = .03, top, side, print = top, ink = inked(print), pen, first = null }) {
    top = rgb(top); side = side ? rgb(side) : paler(top, .28); print = [...rgb(print), ink * 255]; const from = this.place.length / 3, end = line.length - 1, rims = [[], []];
    line.forEach(([x, y, z], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(end, i + 1)], d = hyp(b[0] - a[0], b[2] - a[2]) || 1, u = (b[0] - a[0]) / d, v = (b[2] - a[2]) / d, edges = [1, -1].map((s) => [x + s * v * broad / 2, y, z - s * u * broad / 2]); if (first !== null) this.one(first + i);
      edges.forEach(([p, , q], k) => { const s = k ? -1 : 1; this.put(p, y, q, 0, 1, 0, top, print); for (const h of [y, y - t]) this.put(p, h, q, s * v, .1, -s * u, side, print); rims[k].push([p, y, q]); });
      if (i) { const q = from + i * 6, o = q - 6; this.index.push(o, o + 3, q, o + 3, q + 3, q); for (const k of [1, 4]) this.index.push(o + k, q + k, o + k + 1, q + k, q + k + 1, o + k + 1); } else this.index.push(from + 1, from + 2, from + 4, from + 4, from + 2, from + 5);
      if (i === end) { const q = from + i * 6; this.index.push(q + 1, q + 4, q + 2, q + 4, q + 5, q + 2); }
    });
    if (pen) for (const rim of rims) this.pen(rim, pen, false, first); return this;
  }
  // A line drawn along points [x, y, z]. `first`: each of its points is a thing of its own, from this number on, and what lies between two of them goes with the second.
  pen(line, [colour, weight, flat = weight, full = 0], closed = false, first = null) {
    const L = this.pens, { m } = this, tone = rgb(colour), q = line.map(([x, y, z]) => [m.x + (x * m.c - z * m.s) * m.size, m.y + y * m.size + .002, m.z + (x * m.s + z * m.c) * m.size]), n = q.length;
    // Each piece also knows the points before and after it, so that two that meet share their corner. Where the line ends it goes straight on.
    const at = (i) => q[closed ? (i + n) % n : i], on = (a, b) => b.map((v, i) => 2 * v - a[i]);
    for (let i = 0; i < n - !closed; i++) { const a = q[i], b = at(i + 1); L.a.push(...a); L.b.push(...b); L.before.push(...at(i - 1) ?? on(b, a)); L.after.push(...at(i + 2) ?? on(a, b)); L.ink.push(...tone, first === null ? this.i : first + i + 1); L.weight.push(weight, flat, full); } return this;
  }
  // a round rod along points [x, y, z], r thick, or r(t) from 0 to 1
  rod(line, r, { top, print = top, ink = inked(print), sides = 6, pen = null }) {
    top = rgb(top); print = [...rgb(print), ink * 255]; const from = this.place.length / 3, n = line.length, thick = typeof r === 'function' ? r : () => r, up = V(0, 1), along = V(), s = V(), u = V();
    line.forEach((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], R = thick(i / (n - 1)); along.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); s.crossVectors(along, Math.abs(along.y) > .9 ? V(1) : up).normalize(); u.crossVectors(s, along); for (let k = 0; k < sides; k++) { const w = k / sides * TAU, c = Math.cos(w), d = Math.sin(w), [x, y, z] = ['x', 'y', 'z'].map((q) => s[q] * c + u[q] * d); this.put(p[0] + x * R, p[1] + y * R, p[2] + z * R, x, y, z, top, print); } });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = from + i * sides + k, b = from + i * sides + (k + 1) % sides; this.index.push(a, a + sides, b, b, a + sides, b + sides); }
    if (pen) this.pen(line.map(([x, y, z], i) => [x, y + thick(i / (n - 1)), z]), pen); return this;
  }
  // The arrays, as small as they go: whole numbers for colours and ways, in fours, as graphics cards like them.
  get arrays() {
    const { ink, ...at } = this.pens, sheets = this.index.length ? { position: new Float32Array(this.place), normal: new Int8Array(this.normal), paper: new Uint8Array(this.paper), print: new Uint8Array(this.print), index: new Uint32Array(this.index) } : null;
    return { sheets, pens: ink.length ? { ink: new Uint8Array(ink), ...Object.fromEntries(Object.entries(at).map(([k, v]) => [k, new Float32Array(v)])) } : null };
  }
}
// Where many of one small thing stand: [{ p, turn or q, size, c: its tone }], written into the arrays the graphics card reads. `size` is one number, or three: across, up and deep. Nothing in the list: not there.
const M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), up = V(0, 1), O = V();
export const stand = (list, place, tone) => list.forEach((one, i) => { if (!one) return; const { p = O, turn = 0, q, size = 1, c = 0xffffff } = one; M.compose(p, q ?? Q.setFromAxisAngle(up, -turn), Array.isArray(size) ? S.fromArray(size) : S.setScalar(size)).toArray(place, i * 16); tone?.set(rgb(c), i * 4); });
// The place of something cut along x, from 0 to 1, that shall reach from one point to another.
export const between = (from, to, size = 1) => { const way = to.clone().sub(from), long = way.length(); return { p: from, q: new T.Quaternion().setFromUnitVectors(V(1), long ? way.divideScalar(long) : V(1)), size: [long, size, size] }; };
export function crowd(pile, list) { const place = new Float32Array(list.length * 16), tone = new Uint8Array(list.length * 4); stand(list, place, tone); return { ...pile.arrays, place, tone, count: list.length }; }
