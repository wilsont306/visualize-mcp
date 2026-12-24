// The plan of the cell: where each part lies, and its outline seen from above. The scene raises the parts from these lines, and the page of the book prints them flat.
import { T, V, clamp, mix } from '../desk.js';

export const TAU = Math.PI * 2;

// Where things are: [x, z, …] from the middle of the cell. Turns are seen from the nucleus, or for the exit from the middle of the cell.
const WIDE = {
  at: V(-.25, .86, 4.42), size: .79, cell: [6.1, 3.05], nucleus: [-1.5, .02, 1.25], hub: [.26, .3],
  sheets: [[1.62, 4.4, 1.86, 1.55, .15], [2.08, 4.55, 2.28, 1.85, .1], [2.92, 4.56, 2.66, 2.11, .095], [3.05, 4.46, 3.03, 2.35, .09]],   // rough ER: first and last turn, half axes, half width
  neck: 3.62, change: [-2.2, -1.1],                                                                                                       // where the ER leaves the nucleus; from where to where the rough ER becomes the smooth one
  net: [                                                                                                                                  // smooth ER: each tube goes on from the end of a sheet, or from place to place
    [3, [-1.72, -2.28], [-1.3, -2.27], [-.88, -2.14], [-.48, -2.28], [-.06, -2.14], [.38, -2.27], [.82, -2.09], [1.22, -2.14], [1.6, -1.92], [1.98, -1.9]], [2, [-1.3, -2.07], [-.88, -2.15]],
    [1, [-1.25, -1.78], [-.86, -1.86], [-.5, -1.68], [-.06, -1.82], [.4, -1.7], [.82, -1.77], [1.2, -1.54], [1.6, -1.6], [1.86, -1.36]], [0, [-1.55, -1.5], [-1.25, -1.78]],
    [[-.06, -2.14], [-.06, -1.82]], [[.82, -2.09], [.82, -1.77]], [[1.6, -1.92], [1.6, -1.6]], [[-.48, -2.28], [-.5, -2.02], [-.86, -1.86]], [[-.5, -1.68], [-.42, -1.38], [-.02, -1.3], [.3, -1.42], [.4, -1.7]], [[1.2, -1.54], [1.1, -1.24], [.72, -1.16], [.3, -1.42]],
  ],
  golgi: [1.42, .55, .98, .3, .1],                                                                                                        // … half length, step from sac to sac, half width
  mitochondria: [[3.85, -1.2, .3, .95], [4.05, 1.17, .36, .92], [-4.4, 1.02, -.5, .88], [-.28, 2.08, -.1, .85]],
  lysosomes: [[4.86, -.42, .29], [2.52, -1.92, .21], [-4.95, -.3, .25], [2.72, 1.93, .26], [-3.05, 1.9, .21]], peroxisomes: [[1.02, -.72, .19]],
  tracks: [[[1.2, -.35], [2.2, -.95], [2.6, -1.4]], [[1.3, -.15], [2.9, -.5], [4.2, -.3]], [[1.6, .8], [2.6, 1.3], [3.2, 1.72], [3.75, 1.86]], [[.9, .95], [1.5, 1.75], [2.2, 2.2]], [[.5, 1.1], [.75, 1.8], [1, 2.4]], [[-.3, .98], [-.75, 1.5], [-1.4, 1.95], [-1.9, 2.3]]],
  rides: [[[-1.55, 1.57], [-.85, 1.42], [-.05, 1.12], [.65, .8], [1.12, .6]], [[2.95, .52], [3.5, .33], [4.2, .2], [4.9, .1], [5.44, 0]]],   // the two tracks the protein is carried along
  traffic: [[0, .1, .96, 34, .55], [1, .04, .97, 38, .42], [2, .1, 1, 30, .7], [3, .66, 1, 30, .35], [4, .64, 1, 34, .5], [5, .12, 1, 36, .62], [6, .1, .9, 32, .25], [7, 1, .12, 40, .45]],   // vesicles at rest: which track, from where to where, seconds, head start
  gates: [223, 20, 116, 141],                                                                                                             // where channels stand in the membrane, counted in lipids from the exit
  labels: { nucleus: [[-2.05, .5, -.78], [-240, -5]], rough: [[-3.86, .4, -.84], [-410, 28]], membrane: [[-4.6, .06, -1.8], [-476, 60]], golgi: [[2.66, .44, -.33], [265, -5]], mito: [[4.16, .46, -1.42], [390, 28]], lyso: [[4.9, .3, -.5], [510, 60]] }, leave: [6, -42],
  gene: [3.85, 2.75], pore: 6, seat: 3, exit: 0, out: [[.62, 0], [.46, .72], [.52, -.72], [1.06, .34], [.2, 1.36]],                         // the gene's turns, which pore, where the ribosome sits, where the protein leaves and how far out it floats
};
// On a phone a rounder cell with only what the way of the protein needs, so that each of it is large.
const PHONE = {
  at: V(-.253, .86, 4.1), size: .667, cell: [3.2, 3.5], nucleus: [-.2, -1.15, 1.12], sheets: [[1.5, 3.75, 1.5, 1.42, .13], [1.6, 3.55, 1.82, 1.74, .095], [1.9, 3.35, 2.1, 2.04, .085]], neck: 3.1, change: [8, 9], net: [[0, 1], [1, 2]],
  golgi: [1.02, .45, .95, .185, .082], mitochondria: [[.05, 2.12, -.12, 1]], lysosomes: [[-1.42, 1.9, .29], [1.15, -1.8, .27]], peroxisomes: [], tracks: [],
  rides: [[[.06, .34], [.48, .5], [.9, .45]], [[1.9, .45], [2.15, .42], [2.42, .36]]], traffic: [[0, .1, .96, 26, .5], [1, .04, .97, 30, .2]], gates: [27, 66, 156],
  labels: { nucleus: [[-.55, .5, -1.95], [-106, -13]], golgi: [[1.565, .44, -.42], [95, 11], [116, -13]], membrane: [[2.67, .06, 1.55], [192, 380], [262, 345]] }, gene: [3.1, 2], pore: 5, seat: 2.45, exit: .1, out: [[.5, 0], [.4, .6], [.42, -.6], [.22, 1.2], [.24, -1.2]],
};

/* ---- Lines seen from above: places [x, z] with the way out of the line at each ---- */
export const ring = (x, z, r, n = 48) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); return [x + c * r, z + s * r, c, s]; });
// A path f(u) fattened by half(u) on either side, round at both ends.
export function strip(f, half, steps = 48, turns = 7) {
  const line = [], at = (u, a) => { const [x, z] = f(u), [p, q] = f(u - .004), [s, t] = f(u + .004), l = Math.hypot(s - p, t - q), dx = (s - p) / l, dz = (t - q) / l, nx = dz * Math.cos(a) + dx * Math.sin(a), nz = -dx * Math.cos(a) + dz * Math.sin(a), h = half(u); line.push([x + nx * h, z + nz * h, nx, nz]); };
  for (let i = 0; i <= steps; i++) at(i / steps, 0); for (let i = 1; i < turns; i++) at(1, i / turns * Math.PI);
  for (let i = steps; i >= 0; i--) at(i / steps, Math.PI); for (let i = 1; i < turns; i++) at(0, Math.PI + i / turns * Math.PI); return line;
}
// A smooth line through these places, in n even steps.
export const walk = (places, n, closed = false) => new T.CatmullRomCurve3(places.map(([x, z]) => V(x, 0, z)), closed, 'centripetal').getSpacedPoints(n).slice(0, closed ? n : n + 1).map((p) => [p.x, p.z]);
export const outward = (line, closed = true) => line.map(([x, z], i) => { const n = line.length, a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x, z, (b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
// Channels that run into each other, each [places, half its width at either end, how softly it joins the ones before it]: the outline of them all, then of the holes in it.
function channels(strands, step = .05) {
  const all = strands.flatMap(([line]) => line), low = [0, 1].map((k) => Math.min(...all.map((p) => p[k])) - .4), [w, h] = [0, 1].map((k) => Math.ceil((Math.max(...all.map((p) => p[k])) + .4 - low[k]) / step)), field = new Float32Array(w * h).fill(1);
  for (const [line, [wide, end], soft] of strands) {   // how far each point of a fine grid is from the edge of the channels
    const own = new Map();
    for (let s = 1; s < line.length; s++) {
      const [ax, az] = line[s - 1], ex = line[s][0] - ax, ez = line[s][1] - az, range = (k) => [Math.min(line[s - 1][k], line[s][k]) - .35, Math.max(line[s - 1][k], line[s][k]) + .35].map((v) => Math.round((v - low[k]) / step)), [i0, i1] = range(0), [j0, j1] = range(1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = low[0] + i * step - ax, z = low[1] + j * step - az, u = clamp((x * ex + z * ez) / (ex * ex + ez * ez)), q = Math.hypot(x - ex * u, z - ez * u) - mix(wide, end, Math.min(1, (s - 1 + u) / 12)), n = j * w + i; if (!(own.get(n) <= q)) own.set(n, q); }
    }
    for (const [n, q] of own) { const near = Math.max(0, 1 - Math.abs(field[n] - q) / soft); field[n] = Math.min(field[n], q) - near * near * soft / 4; }
  }
  const next = new Map(), side = (i, j, k) => 2 * ((j + (k === 2)) * w + i + (k === 1)) + k % 2;   // where the edge crosses the grid, square by square
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const n = j * w + i, inside = [n, n + 1, n + w + 1, n + w].map((q) => field[q] < 0);
    for (let k = 0; k < 4; k++) if (inside[k] && !inside[(k + 1) % 4]) { let m = k + 1; while (inside[m % 4] || !inside[(m + 1) % 4]) m++; next.set(side(i, j, k), side(i, j, m % 4)); }
  }
  const at = (id) => { const n = id >> 1, down = id % 2, m = n + (down ? w : 1), u = field[n] / (field[n] - field[m]); return [low[0] + (n % w + (down ? 0 : u)) * step, low[1] + (Math.floor(n / w) + (down ? u : 0)) * step]; };
  const loops = [];
  while (next.size) {
    const loop = []; let id = next.keys().next().value;
    while (next.has(id)) { const p = at(id), to = next.get(id), last = loop.at(-1); if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > step * .6) loop.push(p); next.delete(id); id = to; }
    if (Math.hypot(loop[0][0] - loop.at(-1)[0], loop[0][1] - loop.at(-1)[1]) < step * .6) loop.pop(); loops.push(outward(loop));
  }
  return loops.sort((a, b) => b.length - a.length);
}

/* ---- The parts ---- */
const MITO = (() => {
  const half = .46, r = .4, folds = [], w = .034, n = 9, gap = .148, edge = (p) => Math.sqrt(Math.max(0, (r - .085) ** 2 - Math.max(0, Math.abs(p) - half) ** 2));
  const fold = (p, side, way) => { const e = edge(p) * side; for (const [a, b] of [[-w, 1], [-w, -.2], [-w * .6, -.5], [w * .6, -.5], [w, -.2], [w, 1]]) folds.push([p + a * way, e * b]); };
  for (let i = 0; i < n; i += 2) fold((i - (n - 1) / 2) * gap, -1, 1); folds.push([half + r - .1, -.06], [half + r - .1, .06]); for (let i = n - 2; i > 0; i -= 2) fold((i - (n - 1) / 2) * gap, 1, -1); folds.push([-half - r + .1, .06], [-half - r + .1, -.06]);
  return { outer: strip((u) => [mix(-half, half, u), 0], () => r, 12, 12), inner: outward(walk(folds, 260, true)) };
})();
// The floor of the cell, which everything in it stands up from: as high in the one layout as in the other.
export const FLOOR = WIDE.at.y - .02 * WIDE.size;
// The plan of the one layout or the other, drawn when it is first asked for. `on` lays the cell on the desk, and its belly reaches down to it.
export const plan = (phone) => { const L = phone ? PHONE : WIDE; return (L.plan ??= draw(L)); };
function draw(L) {
  const [A, B] = L.cell, [nx, nz, nr] = L.nucleus, [gx, gz, long, step, half] = L.golgi, flat = ({ x, z }) => [x, z];
  const face = (t) => { const x = Math.cos(t) * B, z = Math.sin(t) * A, l = Math.hypot(x, z); return [x / l, z / l]; }, rim = Array.from({ length: 160 }, (_, i) => { const t = i / 160 * TAU; return [Math.cos(t) * A, Math.sin(t) * B, ...face(t)]; });   // which way is out of the cell, and its edge
  const polar = (a, r, y = 0) => V(nx + Math.cos(a) * r, y, nz + Math.sin(a) * r), sheet = (k, a, y = 0, off = 0) => V(nx + Math.cos(a) * (L.sheets[k][2] - off), y, nz + Math.sin(a) * (L.sheets[k][3] - off));
  // The sheets of the rough ER, the neck that joins them to the nucleus, and the tubes of the smooth ER, which go on from the ends of the sheets: all of it is one inside.
  const sheets = L.sheets.map(([from, to,,, wide], k) => [Array.from({ length: 41 }, (_, i) => flat(sheet(k, mix(from, to, i / 40)))), [wide, wide], .001]), neck = [[polar(L.neck, nr - .04), sheet(0, L.neck)].map(flat), [.07, .07], .16];
  const net = L.net.map((p) => [walk(p.map((q) => (Array.isArray(q) ? q : flat(sheet(q, L.sheets[q][1])))), (p.length - 1) * 8), [L.sheets[p[0]]?.[4] ?? .085, .085], .14]);
  // The stack of the Golgi: wider at the rims, bowed towards the nucleus.
  const golgi = Array.from({ length: 5 }, (_, k) => strip((u) => { const t = u * 2 - 1; return [gx + k * step + t * t * .36, gz + t * (long - Math.abs(k - 1.8) * .07)]; }, (u) => half + .035 * Math.abs(u * 2 - 1) ** 4, 40, 9));
  return { L, belly: (L.at.y - .02) / L.size, on: new T.Matrix4().compose(L.at, new T.Quaternion(), V(L.size, L.size, L.size)), face, rim, polar, sheet, strands: [...sheets, ...net], er: channels([...sheets, neck, ...net]), golgi, mito: MITO };
}
