// Draws what stands in the margins of the first screen: node site/tools/margins.mjs [biology cs …]      without names: all of them
// For each subject three files in hero/margins: <subject>-left.svg, <subject>-right.svg, and <subject>-foot.svg, a strip for windows without margins (hero.css, “The margins”).
// Everything is worked out, not drawn by eye: the turns of the DNA, the order in the tree, the field of the coil. Places are in pixels from the upper corner of the box with the picture: at the left side x goes from -760 to 140, at the right one from -140 to 760, and y from 0, the foot of the top bar, to 940.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { letters } from '../hero/letters.js';

const OUT = join(dirname(dirname(fileURLToPath(import.meta.url))), 'hero/margins'), TALL = 940, WIDE = 900, IN = 140;
const { PI, cos, sin, hypot, sqrt, abs, max, min, atan2 } = Math, rad = (d) => d * PI / 180, mix = (a, b, k) => a + (b - a) * k, range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

/* ---- One pen for all of it: three inks and a few tints ---- */
const INK = '#4f649d', LINE = '#8093c4', FINE = '#aebbdd', PAPER = '#fcfdff';
const TINT = { sky: '#f3f7fe', blue: '#e4ecfb', deep: '#d2def6', green: '#e0f0ec', coral: '#fae3dd', ochre: '#fcedd6', violet: '#eae8f7', yellow: '#ffe98a' }, COPPER = ['#fcedd6', '#f1d8b3'];
const r1 = (v) => { const s = String(Math.round(v * 10) / 10); return s.replace(/^(-?)0\./, '$1.'); };
function way(points, closed = false) {   // a line through points, each said from the one before it
  let [x, y] = points[0].map((v) => Math.round(v * 10) / 10), d = `M${r1(x)} ${r1(y)}l`;
  for (const p of points.slice(1)) { const a = Math.round(p[0] * 10) / 10, b = Math.round(p[1] * 10) / 10, dx = r1(a - x), dy = r1(b - y); d += `${/l$/.test(d) || dx[0] === '-' ? '' : ' '}${dx}${dy[0] === '-' ? '' : ' '}${dy}`; x = a; y = b; }
  return d + (closed ? 'z' : '');
}
function softly(points, closed = false) {   // the same with its corners rounded: the points pull, and the line goes through the middles between them
  const r = (v) => Math.round(v * 10) / 10, n = points.length, m = (i) => { const [a, b] = [points[i % n], points[(i + 1) % n]]; return [r((a[0] + b[0]) / 2), r((a[1] + b[1]) / 2)]; }; let [x, y] = closed ? m(0) : points[0].map(r), d = `M${r1(x)} ${r1(y)}`;
  const to = ([a, b], [u, v]) => { const l = [a - x, b - y, u - x, v - y].map(r1); d += `q${l.map((w, i) => (i && w[0] !== '-' ? ' ' : '') + w).join('')}`; x = u; y = v; };
  if (closed) for (let i = 1; i <= n; i++) to(points[i % n].map(r), m(i)); else for (let i = 1; i < n - 1; i++) to(points[i].map(r), i === n - 2 ? points[n - 1].map(r) : m(i));
  return d + (closed ? 'z' : '');
}
function pen() {
  const out = [], defs = [], said = new Set(), p = {
    d(d, { fill = 'none', ink = INK, wide = 1.4, dash, cap } = {}) { out.push(`<path d="${d}"${fill === 'none' ? '' : ` fill="${fill}"`}${ink === 'none' ? '' : ` stroke="${ink}" stroke-width="${wide}"`}${dash ? ` stroke-dasharray="${dash}"` : ''}${cap ? ` stroke-linecap="${cap}"` : ''}/>`); return p; },
    line: (points, use) => p.d(way(points), use),
    open(tag) { out.push(tag); return p; },
    lines: (all, use) => (all.length ? p.d(all.map((l) => way(l)).join(''), use) : p),
    shape: (points, use) => p.d(way(points, true), { fill: PAPER, ...use }),
    shapes: (all, use) => p.d(all.map((l) => way(l, true)).join(''), { fill: PAPER, ...use }),
    // many round things at once: dots of ink, and smaller ones of their tint on them
    dots(at, r, { fill = PAPER, ink = INK, wide = 1.3 } = {}) { const d = at.map(([x, y]) => `M${r1(x)} ${r1(y)}h0`).join(''); p.d(d, { ink, wide: r1(2 * r), cap: 'round' }); if (fill !== ink) p.d(d, { ink: fill, wide: r1(2 * (r - wide)), cap: 'round' }); return p; },
    // a membrane: two thin lines, side by side
    double(points, { closed = false, soft = false, ink = INK, wide = 1.2, apart = 3.4, fill = PAPER } = {}) { const d = (soft ? softly : way)(points, closed); return p.d(d, { ink, wide: r1(apart + 2 * wide) }).d(d, { ink: fill, wide: apart }); },
    // Letters and figures as outlines, each drawn once and then used again
    say(words, x, y, size) { const id = `t${size}-${words}`; if (!said.has(id)) { said.add(id); defs.push(`<path id="${id}" d="${letters(words, 0, size * .335, size, .5).map((l) => way(l, true)).join('')}" fill="${INK}"/>`); } return p.use(id, x, y); },
    use(id, x, y) { out.push(`<use href="#${id}" x="${r1(x)}" y="${r1(y)}"/>`); return p; },
    defs: (tags) => { defs.push(tags); return p; },
    // What lies on the page has an edge: its outline moved down a few times, closer and closer
    solid(points, deep, { fill = TINT.deep, ink = LINE, steps = 4 } = {}) { p.shape(points.map(([x, y]) => [x, y + deep]), { fill, wide: 1.4 }); for (let i = steps; i > 0; i--) p.line([...points, points[0]].map(([x, y]) => [x, y + deep * (1 - (1 - i / (steps + 1)) ** 1.5)]), { ink, wide: .9 }); return p; },
    head([x, y], a, size = 10, use = {}) { return p.shape([[x, y], [x - size * cos(a - .36), y - size * sin(a - .36)], [x - size * .74 * cos(a), y - size * .74 * sin(a)], [x - size * cos(a + .36), y - size * sin(a + .36)]], { fill: INK, ink: 'none', ...use }); },
    get out() { return (defs.length ? `<defs>${defs.join('')}</defs>` : '') + out.join(''); },
  };
  return p;
}
const round = (cx, cy, r, b = r, turn = 0, from = 0, to = 2 * PI, n = max(14, Math.ceil(abs(to - from) * sqrt(max(r, b)) * 1.5))) => range(n + (to - from < 2 * PI - 1e-6 ? 1 : 0), (i) => { const t = from + (to - from) * i / n, x = r * cos(t), y = b * sin(t); return [cx + x * cos(turn) - y * sin(turn), cy + x * sin(turn) + y * cos(turn)]; });
// A curve through a few points, as places along it: `at(s)` gives the place, `along` its direction, `off(s, q)` a place `q` beside it
function curve(points, n = 60) {
  const q = [points[0].map((v, i) => 2 * v - points[1][i]), ...points, points.at(-1).map((v, i) => 2 * v - points.at(-2)[i])], all = [];
  for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < n; k++) { const t = k / n; all.push([0, 1].map((a) => .5 * (2 * q[i][a] + (q[i + 1][a] - q[i - 1][a]) * t + (2 * q[i - 1][a] - 5 * q[i][a] + 4 * q[i + 1][a] - q[i + 2][a]) * t * t + (3 * q[i][a] - q[i - 1][a] - 3 * q[i + 1][a] + q[i + 2][a]) * t ** 3))); }
  all.push(points.at(-1)); const far = [0]; for (let i = 1; i < all.length; i++) far.push(far[i - 1] + hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
  const find = (s) => { let lo = 0, hi = far.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= s) lo = m; else hi = m; } return lo; };
  const at = (s) => { const i = find(s), k = (s - far[i]) / (far[i + 1] - far[i]); return [mix(all[i][0], all[i + 1][0], k), mix(all[i][1], all[i + 1][1], k)]; };
  const along = (s) => { const a = at(s - 3), b = at(s + 3), l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  return { all, long: far.at(-1), at, along, off(s, v) { const [x, y] = at(s), [a, b] = along(s); return [x - b * v, y + a * v]; } };
}

/* ---- Biology: a stretch of DNA; the edge of a cell, and in it a mitochondrion cut open ---- */
function dna(p, way, { r = 84, turn = r * 3.4, groove = rad(142), tall = 31, tilt = .2, bases = 'GATTACAGGCTAACGTTCAGCATGCCATTGACGGATCAACGT' } = {}) {
  // Right-handed, 10.5 pairs to a turn, a turn 1.7 times as long as the helix is wide, and the two grooves of different width, as in B-DNA
  const k = 2 * PI / turn, put = (s, q, deep) => way.off(s + deep * tilt, -q), pair = turn / 10.5, last = Math.floor(way.long / pair), end = last * pair, strand = (from, s) => k * s + from;
  const ribbon = (from, front) => {
    const first = Math.floor((from / PI) - 1); for (let h = first; h * PI < strand(from, end) ; h++) {
      if ((h % 2 === 0) !== front) continue; const a = max(0, (h * PI - from) / k), b = min(end, ((h + 1) * PI - from) / k); if (b - a < 4) continue;
      const n = Math.ceil((b - a) / 5), side = (v) => range(n + 1, (i) => { const s = mix(a, b, i / n), t = strand(from, s); return put(s + v * tall / 2, r * cos(t), r * sin(t)); });
      p.shape([...side(-1), ...side(1).reverse()], { fill: front ? TINT.sky : TINT.deep, wide: 1.5 });
      // shading where the ribbon turns away
      const marks = []; for (let t = h * PI; t < (h + 1) * PI; t += rad(4.5)) { const edge = min(t - h * PI, (h + 1) * PI - t); if (edge > rad(front ? 40 : 58) || edge < rad(6)) continue; const s = (t - from) / k; if (s < a || s > b) continue; const l = .5 * (1 - edge / rad(front ? 52 : 80)); marks.push([put(s - tall * .5, r * cos(t), r * sin(t)), put(s - tall * (.5 - l * 1.6), r * cos(t), r * sin(t))]); }
      if (marks.length) p.lines(marks, { ink: front ? FINE : LINE, wide: .9 });
    }
  };
  const TO = { A: 'T', T: 'A', G: 'C', C: 'G' }, OF = { A: TINT.coral, T: TINT.ochre, G: TINT.green, C: TINT.violet };
  ribbon(0, false); ribbon(groove, false);
  for (let i = 0; i <= last; i++) {
    const s = i * pair, a = strand(0, s), b = strand(groove, s), one = bases[i % bases.length], from = [r * .97 * cos(a), r * .97 * sin(a)], to = [r * .97 * cos(b), r * .97 * sin(b)], big = 'AG'.includes(one), cut = big ? .55 : .45, gap = .05;
    const bar = (u, v, fill) => { const c = [u, v].map((k) => [mix(from[0], to[0], k), mix(from[1], to[1], k)]); p.shape([put(s - 5.5, ...c[0]), put(s - 5.5, ...c[1]), put(s + 5.5, ...c[1]), put(s + 5.5, ...c[0])], { fill, wide: 1.15 }); };
    const short = hypot(...[0, 1].map((k) => put(s, ...from)[k] - put(s, ...to)[k])) < 44; if (short) { bar(0, cut, OF[one]); bar(cut, 1, OF[TO[one]]); continue; }
    const bonds = 'AT'.includes(one) ? [-2.6, 2.6] : [-3.8, 0, 3.8]; p.lines(bonds.map((q) => [cut - gap, cut + gap].map((k) => put(s + q, mix(from[0], to[0], k), mix(from[1], to[1], k)))), { ink: INK, wide: 1 });
    bar(0, cut - gap, OF[one]); bar(cut + gap, 1, OF[TO[one]]);
  }
  ribbon(0, true); ribbon(groove, true);
}
function membrane(p, way, { from = 0, to = way.long, proteins = [], sugar = [], scale = 1 } = {}) {
  // Two layers of lipids, heads out and two tails in, one of them bent where it has a double bond
  const flat = way; way = { ...flat, off: (s, v) => flat.off(s, v * scale) }; const step = 14.6 * scale, r = 7 * scale, half = 37, n = Math.floor((to - from) / step), taken = (s) => proteins.some(({ s: c, half: h }) => abs(s - c) < h + 6), heads = [], tails = [], pale = [];
  p.shape([...range(n + 1, (i) => way.off(from + i * step, -half)), ...range(n + 1, (i) => way.off(from + (n - i) * step, half))], { fill: TINT.sky, ink: 'none' });
  for (let i = 0; i <= n; i++) { const s = from + (i + .5) * step; if (s > to || taken(s)) continue; for (const side of [-1, 1]) { heads.push(way.off(s, side * half)); tails.push([way.off(s - 2.8, side * (half - r)), way.off(s - 2.8, side * 3)]); pale.push([way.off(s + 2.6, side * (half - r)), way.off(s + 2.6, side * 18), way.off(s + 5.4, side * 11), way.off(s + 5.4, side * 4.5)]); } }
  p.lines(tails, { ink: LINE, wide: 1.1 }).lines(pale, { ink: LINE, wide: 1.1 }).dots(heads, r, { fill: TINT.deep });
  for (const { s, half: h, kind } of proteins) {
    const lobe = (c, w, up, down, waist = 0) => { const n = 44; return range(n, (i) => { const t = i / n * 2 * PI, x = Math.sign(cos(t)) * abs(cos(t)) ** .62, y = Math.sign(sin(t)) * abs(sin(t)) ** .62; return way.off(s + c + x * w * (1 - waist * (1 - y * y)), y < 0 ? y * up : y * down); }); };
    if (kind === 'channel') {   // cut through its pore, which is narrow in the middle
      const pore = (v) => 4.6 + 9 * (abs(v) / 50) ** 1.8, soft = (v) => Math.sign(v) * abs(v) ** .5;
      for (const side of [-1, 1]) p.shape(range(56, (i) => { const t = i / 56 * 2 * PI, y = soft(sin(t)) * 50, k = (soft(cos(t)) + 1) / 2; return way.off(s + side * mix(pore(y), h, k), y); }), { fill: TINT.ochre, wide: 1.4 });
      p.dots([-74, -58, -30, -4, 24, 58, 76].filter((v) => scale === 1 || abs(v) < 55).map((v) => way.off(s + { [-74]: 5, [-58]: -4, [-30]: 1, [-4]: 0, 24: -1, 58: 5, 76: -6 }[v], v)), 4, { fill: TINT.coral, wide: 1.1 }); }
    else { p.shape(lobe(0, h, 47, 44, .1), { fill: kind === 'green' ? TINT.green : TINT.violet, wide: 1.4 }); p.lines([-.45, .05, .5].map((c) => range(15, (i) => way.off(s + h * c + sin(i * 1.35) * 2.6, -34 + i * 5))), { ink: LINE, wide: 1 }); }
  }
  // Sugars on the outside only
  for (const { s, chain } of sugar) for (const [i, [a, b]] of chain.entries()) { const at = (j) => way.off(s + chain[j][0], -47 - chain[j][1]), on = chain[i][2]; p.line([on === undefined ? way.off(s, -47) : at(on), at(i)], { wide: 1.2 }); }
  for (const { s, chain } of sugar) p.shapes(chain.map(([a, b]) => { const [x, y] = way.off(s + a, -47 - b); return range(6, (k) => [x + 7.5 * cos(k * PI / 3), y + 7.5 * sin(k * PI / 3)]); }), { fill: TINT.ochre, wide: 1.2 });
}
function mitochondrion(p, { x, y, long = 500, wide = 226, turn = -26, bend = 1150 }) {
  const a = rad(turn), put = ([u, v]) => { const t = u / bend, X = (bend + v) * sin(t), Y = v * cos(t) + bend * (cos(t) - 1); return [x + X * cos(a) - Y * sin(a), y + X * sin(a) + Y * cos(a)]; };
  const pod = (inset) => { const r = wide / 2 - inset, l = long / 2 - wide / 2, n = 40; const top = range(41, (i) => [mix(-l, l, i / 40), -r]), right = range(n - 1, (i) => { const t = -PI / 2 + PI * (i + 1) / n; return [l + r * 1.04 * cos(t), r * sin(t)]; }); return [...top, ...right, ...top.map(([u, v]) => [-u, -v]), ...right.map(([u, v]) => [-u, -v])]; };
  p.solid(pod(0).map(put), 30, { steps: 5 }); p.shape(pod(0).map(put), { fill: TINT.deep, wide: 1.8 }); p.double(pod(5).map(put), { closed: true, fill: PAPER });
  // The inner membrane goes round, and at each crista into the middle and back
  const edge = 19, r = wide / 2 - edge, l = long / 2 - wide / 2, pitch = 76, w = 7.5, folds = []; let side = 1;
  for (let u = -l - r * .36; u <= l + r * .45; u += pitch / 2, side = -side) folds.push({ u, side });
  const high = (u) => { const o = abs(u) - l; return o <= 0 ? r : r * sqrt(max(0, 1 - (o / (r * 1.04)) ** 2)); };
  const tip = l + r * 1.04, far = (u) => (abs(u) <= l ? u : Math.sign(u) * (l + r * Math.asin(min(1, (abs(u) - l) / (r * 1.04))))), near = (s) => (abs(s) <= l ? s : Math.sign(s) * (l + r * 1.04 * sin((abs(s) - l) / r)));   // how far along the wall a place is, and back: round the ends in even steps too
  const wall = (side) => {   // along one side, from its left to its right
    const all = []; let u = -tip; const run = (to) => { const [a, b] = [far(u), far(to)], n = max(2, Math.ceil((b - a) / 8)); for (let i = 0; i < n; i++) { const v = near(mix(a, b, i / n)); all.push({ q: [v, side * high(v)] }); } u = to; };
    for (const [i, f] of folds.filter((f) => f.side === side).entries()) {
      const deep = min(high(f.u) * 1.5, high(f.u) + 56) * (i % 2 ? .9 : 1), lean = 4 * sin(i * 2.1); run(f.u - w - 5); const top = high(f.u), [before, after] = [high(f.u - w - 5), high(f.u + w + 5)], reach = side * (top - deep), n = 9, fold = (k) => f.u + lean * sin(k * PI) + 2.2 * sin(k * 7 + i);
      for (let j = 0; j <= 3; j++) { const t = j / 3 * PI / 2; all.push({ q: [f.u - w - 5 + 5 * sin(t), side * (before - 6 * (1 - cos(t)))] }); }
      for (let j = 1; j <= n; j++) { const k = j / n; all.push({ q: [fold(k) - w * (.62 + .38 * min(1, k * 2.4)), mix(side * top, reach, .06 + k * .86)], knob: j > 1 }); }
      for (let j = 1; j < 8; j++) { const t = j / 8 * PI; all.push({ q: [fold(1) - w * cos(t), mix(side * top, reach, .92) - side * w * 1.15 * sin(t)], knob: j === 2 || j === 6 }); }
      for (let j = n; j >= 1; j--) { const k = j / n; all.push({ q: [fold(k) + w * (.62 + .38 * min(1, k * 2.4)), mix(side * top, reach, .06 + k * .86)], knob: j > 1 }); }
      for (let j = 3; j >= 0; j--) { const t = j / 3 * PI / 2; all.push({ q: [f.u + w + 5 - 5 * sin(t), side * (after - 6 * (1 - cos(t)))] }); }
      u = f.u + w + 5;
    }
    run(tip); return all;
  };
  const upper = wall(-1), lower = wall(1).slice(1).reverse(), all = [...upper, { q: [tip, 0] }, ...lower], line = all.map(({ q }) => put(q));
  p.d(softly(line, true), { fill: TINT.green, ink: 'none' }).double(line, { closed: true, soft: true, fill: PAPER, apart: 3 });
  // ATP synthase, on the side of the matrix
  const stalks = [], knobs = []; all.forEach(({ knob }, i) => { if (!knob) return; const [a, b] = [line[i - 1], line[i + 1]], s = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / s, (b[0] - a[0]) / s]; stalks.push([line[i], [line[i][0] + n[0] * 5.4, line[i][1] + n[1] * 5.4]]); knobs.push([line[i][0] + n[0] * 6.6, line[i][1] + n[1] * 6.6]); });
  p.lines(stalks, { ink: LINE, wide: 1 }).dots(knobs, 2.3, { fill: TINT.coral, ink: INK, wide: .9 });
}
const biology = {
  left(p) { dna(p, curve([[64, -120], [-10, 60], [-124, 300], [-222, 520], [-284, 740], [-336, 1010]])); },
  right(p) {
    const edge = curve([[-150, -120], [-40, -10], [110, 92], [300, 158], [520, 178], [760, 150]]);
    membrane(p, edge, { proteins: [{ s: 330, half: 31, kind: 'channel' }, { s: 486, half: 19, kind: 'violet' }, { s: 668, half: 21, kind: 'green' }], sugar: [{ s: 486, chain: [[0, 14], [0, 31, 0], [-13, 43, 1], [13, 43, 1], [-15, 60, 2], [15, 60, 3]] }] });
    mitochondrion(p, { x: 292, y: 520 });
  },
};

/* ---- Computer science: a tree to search in, over the row it puts in order; a network that sorts ---- */
const VALUES = [2, 5, 8, 11, 13, 17, 19, 23, 26, 31, 34, 38, 42, 47, 51, 58, 63, 69, 74, 80];
const TREE = [12, [7, [3, [1, [0], [2]], [5, [4], [6]]], [9, [8], [11, [10]]]], [19, [15, [13, null, [14]], [17, [16], [18]]]]];   // places in the row: what is smaller goes left, what is larger right
function tree(p) {
  const step = 30.5, x = (i) => -44 - step * (19 - i), y = (d) => 74 + 122 * d, r = 21.5, row = 700, nodes = [], edges = [], path = new Set(), want = 14;
  const walk = ([i, left, right], d, from) => { nodes.push({ i, d }); if (from) edges.push({ from, to: { i, d } }); const child = [left, right]; for (const c of child) if (c) walk(c, d + 1, { i, d }); };
  walk(TREE, 0); const parent = new Map(edges.map(({ from, to }) => [to.i, from.i])); for (let i = want; i !== undefined; i = parent.get(i)) path.add(i);
  p.lines(nodes.map(({ i, d }) => [[x(i), y(d) + r], [x(i), row]]), { ink: FINE, wide: 1.1, dash: '3 5' });
  const on = (all, use) => p.lines(all.map(({ from, to }) => [[x(from.i), y(from.d)], [x(to.i), y(to.d)]]), use);
  on(edges.filter(({ to }) => !path.has(to.i)), { wide: 1.5 }); on(edges.filter(({ to }) => path.has(to.i)), { wide: 4.4 }); 
  const kinds = { plain: [PAPER, 1.5], way: [TINT.blue, 2], found: [TINT.yellow, 2] }; for (const [kind, [fill, wide]] of Object.entries(kinds)) { const q = pen(), c = round(0, 0, r); q.solid(c, 8, { steps: 2 }).shape(c, { fill, wide }); p.defs(`<g id="${kind}">${q.out}</g>`); }
  for (const { i, d } of nodes) p.use(i === want ? 'found' : path.has(i) ? 'way' : 'plain', x(i), y(d)).say(String(VALUES[i]), x(i), y(d), 22);
  const cell = step / 2, box = (i) => [[x(i) - cell, row], [x(i) + cell, row], [x(i) + cell, row + 38], [x(i) - cell, row + 38]];
  p.solid([[x(0) - cell, row], [x(19) + cell, row], [x(19) + cell, row + 38], [x(0) - cell, row + 38]], 9, { steps: 2 }); for (let i = 0; i < 20; i++) { p.shape(box(i), { fill: i === want ? TINT.yellow : PAPER }); p.say(String(VALUES[i]), x(i), row + 19, 18); }
}
function network(p) {
  // Batcher's: 19 comparators in 6 steps, for any eight numbers. A line is as thick as the number it carries: after each comparator the smaller one is on the left
  const steps = [[[0, 1], [2, 3], [4, 5], [6, 7]], [[0, 2], [4, 6]], [[1, 3], [5, 7]], [[1, 2], [5, 6]], [[0, 4]], [[1, 5]], [[2, 6]], [[3, 7]], [[2, 4]], [[3, 5]], [[1, 2], [3, 4], [5, 6]]], gaps = [0, 74, 30, 60, 66, 30, 30, 30, 62, 30, 60];
  const x = (i) => 62 + i * 45.5, top = 66, foot = 704, now = [6, 3, 8, 1, 5, 7, 2, 4], thick = (v) => 2 + v * 2.7, tone = (v) => [PAPER, TINT.sky, TINT.sky, TINT.blue, TINT.blue, TINT.deep, TINT.deep, '#cad7f4', '#c1d0f1'][v]; const first = [...now]; let y = top + 60, at = now.map(() => top + 17); const bars = [], links = [];
  const go = (i, to) => { bars.push({ i, v: now[i], from: at[i], to }); at[i] = to; };
  steps.forEach((all, k) => { y += gaps[k]; for (const [a, b] of all) { go(a, y); go(b, y); if (now[a] > now[b]) [now[a], now[b]] = [now[b], now[a]]; links.push([a, b, y]); } }); now.forEach((_, i) => go(i, foot));
  for (const { i, v, from, to } of bars) { const w = thick(v) / 2; p.d(`M${r1(x(i) - w)} ${r1(from)}h${r1(2 * w)}V${r1(to)}h${r1(-2 * w)}z`, { fill: tone(v), ink: 'none' }); p.lines([[[x(i) - w, from], [x(i) - w, to]], [[x(i) + w, from], [x(i) + w, to]]], { ink: LINE, wide: 1.1 }); }
  for (const [a, b, y] of links) p.line([[x(a), y], [x(b), y]], { wide: 2.4 }).dots([[x(a), y], [x(b), y]], 6.2, { fill: PAPER, wide: 1.8 });
  const tag = (v, i, y, fill) => { const c = [[-17, -17], [17, -17], [17, 17], [-17, 17]].map(([a, b]) => [x(i) + a, y + b]); p.solid(c, 7, { steps: 2 }); p.shape(c, { fill, wide: 1.6 }); p.say(String(v), x(i), y, 23); };
  first.forEach((v, i) => tag(v, i, top, PAPER)); now.forEach((v, i) => tag(v, i, foot + 17, TINT.blue));
}
const cs = { left: tree, right: network };

/* ---- Chemistry: caffeine, and the electrons of a benzene ring; a distillation ---- */
function caffeine(p, cx, cy, l) {
  const at = (a, r = l) => [cx + r * cos(rad(a)), cy + r * sin(rad(a))], [C6, C5, C4, N3, C2, N1] = [-90, -30, 30, 90, 150, 210].map((a) => at(a)), h = l / 2 / Math.tan(PI / 5), R = l / 2 / sin(PI / 5), px = C5[0] + h, five = (k) => [px + R * cos(rad(k)), cy + R * sin(rad(k))], C8 = five(0), N7 = five(-72), N9 = five(72);
  const out = (a, b, k = l) => { const d = hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / d * k, a[1] + (a[1] - b[1]) / d * k]; }, mid = [cx, cy], pm = [px, cy];
  const bond = (a, b, cutA = 0, cutB = 0) => { const d = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; return [[a[0] + u[0] * cutA, a[1] + u[1] * cutA], [b[0] - u[0] * cutB, b[1] - u[1] * cutB]]; }, g = 15;
  const inner = (a, b, c, cutA, cutB) => { const s = (q) => { const d = hypot(c[0] - q[0], c[1] - q[1]); return [q[0] + (c[0] - q[0]) / d * 10, q[1] + (c[1] - q[1]) / d * 10]; }; return bond(s(a), s(b), cutA, cutB); };
  p.shape([C6, C5, C4, N3, C2, N1], { fill: TINT.sky, ink: 'none' }).shape([C5, N7, C8, N9, C4], { fill: TINT.sky, ink: 'none' });
  const O6 = out(C6, mid), O2 = out(C2, mid), m1 = out(N1, mid), m3 = out(N3, mid), m7 = out(N7, pm), two = (a, b) => { const d = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / d * 4.2, (b[0] - a[0]) / d * 4.2]; return [-1, 1].map((s) => bond([a[0] + n[0] * s, a[1] + n[1] * s], [b[0] + n[0] * s, b[1] + n[1] * s], 0, g)); };
  p.d([bond(C6, C5), bond(C5, C4), bond(C4, N3, 0, g), bond(N3, C2, g), bond(C2, N1, 0, g), bond(N1, C6, g), bond(C5, N7, 0, g), bond(N7, C8, g), bond(C8, N9, 0, g), bond(N9, C4, g), inner(C5, C4, mid, 5, 5), inner(C8, N9, pm, 5, g - 3), ...two(C6, O6), ...two(C2, O2), bond(N1, m1, g), bond(N3, m3, g), bond(N7, m7, g)].map((b) => way(b)).join(''), { wide: 2.8, cap: 'round' });
  for (const n of [N1, N3, N7, N9]) p.say('N', ...n, 29); for (const o of [O2, O6]) p.say('O', ...o, 29);
}
function benzene(p, cx, cy, R = 122) {
  // Each carbon has a p orbital, upright on the ring. In the lowest state all six have the same sign above it, and the other one below
  const flat = .4, turn = rad(12), on = (k, r) => { const a = turn + k * PI / 3; return [cx + r * cos(a), cy + r * sin(a) * flat]; }, order = range(6).sort((a, b) => on(a, R)[1] - on(b, R)[1]), high = 98, wide = 23;
  const lobe = ([x, y], s) => range(46, (i) => { const t = i / 45 * PI * 2 - PI / 2, k = (1 + sin(t)) / 2; return [x + wide * cos(t) * k ** .72 * 1.12, y - s * high * k]; }), tip = (k, s, h = .74) => { const [x, y] = on(k, R); return [x, y - s * high * h]; };
  const joins = (s, ks) => p.lines(ks.map((k) => [tip(k, s), tip((k + 1) % 6, s)]), { ink: LINE, wide: 1.2, dash: '3 5' }), back = range(6).filter((k) => sin(turn + (k + .5) * PI / 3) < 0), front = range(6).filter((k) => !back.includes(k));
  for (const s of [-1, 1]) joins(s, back);
  const bonds = (ks) => { const l = ks.map((k) => way([on(k, R), on((k + 1) % 6, R)])).join(''); p.d(l, { wide: 9 }).d(l, { ink: TINT.blue, wide: 6 }); };
  bonds(back);
  for (const k of order) {
    if (k === order[2]) bonds(front);
    const c = on(k, R), h = on(k, R + 74), behind = sin(turn + k * PI / 3) < 0, stick = () => { const l = way([c, h]); p.d(l, { wide: 7 }).d(l, { ink: PAPER, wide: 4.2 }); p.shape(round(...h, 11), { wide: 1.5 }); p.line(round(...h, 7.4, 7.4, 0, rad(20), rad(100)), { ink: LINE, wide: 1 }); };
    if (behind) stick(); for (const [s, fill] of [[-1, TINT.coral], [1, TINT.blue]]) { p.shape(lobe(c, s), { fill, wide: 1.5 }); p.lines([.62, .78, .9].map((q) => lobe(c, s).slice(6, 19).map(([x, y]) => [c[0] + (x - c[0]) * q, y])), { ink: LINE, wide: .9 }); }
    if (!behind) stick(); p.shape(round(...c, 15), { fill: TINT.deep, wide: 1.7 }); p.lines([11.5, 8].map((q) => round(...c, q, q, 0, rad(15), rad(110))), { ink: LINE, wide: 1 });
  }
  for (const s of [-1, 1]) joins(s, front);
}
function distillation(p) {
  const fx = 132, fy = 590, R = 82, neck = 19, side = 404, a = rad(21), ax = [cos(a), sin(a)], along = (from, d, q = 0) => [from[0] + ax[0] * d - ax[1] * q, from[1] + ax[1] * d + ax[0] * q];
  // stand, with its clamp, and the mantle that heats
  const plate = [[18, 742], [226, 742], [226, 756], [18, 756]]; p.solid(plate, 6, { steps: 1 }).shape(plate, { fill: TINT.blue }); p.shape([[34, 96], [43, 96], [43, 742], [34, 742]], { fill: PAPER }); p.line([[40, 98], [40, 740]], { ink: FINE, wide: 1 });
  p.shape([[43, 455], [106, 455], [106, 466], [43, 466]], { fill: PAPER }); p.shape([[27, 448], [50, 448], [50, 473], [27, 473]], { fill: TINT.blue }); 
  p.shape([[fx - 76, 698], [fx + 76, 698], [fx + 76, 742], [fx - 76, 742]], { fill: PAPER }); p.lines(range(8, (i) => [[fx - 63 + i * 18, 706], [fx - 63 + i * 18, 734]]), { ink: FINE, wide: 1.2 });
  // flask: a round one, its neck, and the head with an arm to the side
  const g = 3.6, t = Math.asin(neck / R), wall = (r, n) => [...range(61, (i) => { const b = -PI / 2 + t + (2 * PI - 2 * t) * i / 60; return [fx + r * cos(b), fy + r * sin(b)]; }), [fx - n, 330], [fx + n, 330]];
  p.shape(wall(R, neck), { fill: PAPER, wide: 1.8 }); const level = fy + 12, lq = R - g - 1.5, b = Math.asin((level - fy) / lq); p.shape(range(41, (i) => { const c = b + (PI - 2 * b) * i / 40; return [fx + lq * cos(c), fy + lq * sin(c)]; }), { fill: TINT.deep, ink: 'none' }); p.shape(round(fx, level, lq * cos(b), 11), { fill: TINT.blue, wide: 1.3 });
  p.line(wall(R - g - 1.5, neck - g).slice(0, 61), { ink: LINE, wide: 1 }); p.dots([[-34, 34], [-18, 46], [4, 40], [22, 50], [38, 30], [-6, 26], [16, 22], [-30, 20], [-46, 22], [30, 14]].map(([x, y]) => [fx + x, level + y]), 3.6, { fill: PAPER, ink: LINE, wide: 1 }); p.dots([[-10, 62], [2, 64], [13, 61]].map(([x, y]) => [fx + x, level + y]), 3, { fill: TINT.ochre, wide: 1 }); p.lines([[-1, 24], [-1, 36]].map(([s, d]) => round(fx, fy, R - d + 8, R - d + 8, 0, rad(198), rad(236))), { ink: LINE, wide: 1.1 });
  const rim = range(41, (i) => { const c = rad(8) + rad(164) * i / 40; return [fx + (R + 9) * cos(c), fy + (R + 9) * sin(c)]; }); p.shape([[fx + 108, rim[0][1]], ...rim, [fx - 108, rim[0][1]], [fx - 100, 700], [fx + 100, 700]], { fill: TINT.ochre, wide: 1.6 }); p.lines(range(17, (i) => { const c = rad(16 + i * 9.25), q = [fx + (R + 9) * cos(c), fy + (R + 9) * sin(c)]; return [[q[0], q[1] + 5], [q[0], min(694, q[1] + 26)]]; }), { ink: LINE, wide: 1 });
  // joint, thermometer
  const joint = (x0, x1, y0, y1) => { p.shape([[fx - x0, y0], [fx + x0, y0], [fx + x1, y1], [fx - x1, y1]], { fill: TINT.sky, wide: 1.5 }); p.lines(range(5, (i) => { const y = mix(y0, y1, (i + 1) / 6), w = mix(x0, x1, (i + 1) / 6); return [[fx - w, y], [fx + w, y]]; }), { ink: FINE, wide: .9 }); };
  // condenser: the vapour's tube, and round it the jacket, with water in below and out above
  const start = [fx + neck - 2, side], tube = (d0, d1, q, use) => p.shape([along(start, d0, -q), along(start, d1, -q), along(start, d1, q), along(start, d0, q)], use);
  tube(-6, 470, 9.5, { wide: 1.6 }); p.shape([[fx - neck + .9, side - 26], [fx + neck - .9, side - 26], [fx + neck - .9, side + 34], [fx - neck + .9, side + 34]], { ink: 'none' });
  const hose = (d, s) => { p.shape([along(start, d - 7, 26 * s), along(start, d - 7, 56 * s), along(start, d + 7, 56 * s), along(start, d + 7, 26 * s)], { fill: PAPER, wide: 1.5 }); p.lines([36, 43, 50].map((v) => [along(start, d - 8.5, v * s), along(start, d + 8.5, v * s)]), { ink: INK, wide: 1.6 }); };
  hose(118, -1); hose(372, 1); p.shape([along(start, 78, -9.5), along(start, 96, -27), along(start, 394, -27), along(start, 412, -9.5), along(start, 412, 9.5), along(start, 394, 27), along(start, 96, 27), along(start, 78, 9.5)], { fill: TINT.deep, wide: 1.7 }); tube(78, 412, 9.5, { fill: PAPER, wide: 1.4 }); p.lines([[100, 390, -22], [100, 200, 21], [230, 300, 21]].map(([u, v, q]) => [along(start, u, q), along(start, v, q)]), { ink: LINE, wide: 1.1 }); p.lines([[[60, -5.6], [440, -5.6]]].map((l) => l.map(([d, q]) => along(start, d, q))), { ink: FINE, wide: 1 });
  p.dots([[130, 5], [171, 5.5], [214, 5], [262, 5.5], [306, 5], [353, 5.5], [396, 5]].map(([d, q]) => along(start, d, q)), 3, { fill: TINT.blue, ink: LINE, wide: 1 });
  // what comes over drops into an open flask
  const drop = along(start, 470, 9.5), bx = drop[0] + 4, by = 748, glass = [[bx - 17, 612], [bx - 17, 652], [bx - 66, by - 12], [bx - 58, by], [bx + 58, by], [bx + 66, by - 12], [bx + 17, 652], [bx + 17, 612]], low = by - 34, out = (y) => mix(17, 66, (y - 652) / (by - 12 - 652)) - 3;
  p.shape(glass, { wide: 1.7 }); p.shape([[bx - out(low), low], [bx - 62, by - 13], [bx - 56, by - 3], [bx + 56, by - 3], [bx + 62, by - 13], [bx + out(low), low]], { fill: TINT.deep, ink: 'none' }); p.shape(round(bx, low, out(low), 6), { fill: TINT.blue, wide: 1.2 }); p.shape(round(bx, 612, 20, 5), { wide: 1.6 }); p.dots([[drop[0] + 1, 593], [bx, 668]], 3.4, { fill: TINT.blue, ink: LINE, wide: 1 });
  tube(30, 62, 14, { fill: TINT.sky, wide: 1.5 }); p.lines(range(4, (i) => [along(start, 36 + i * 6.6, -14), along(start, 36 + i * 6.6, 14)]), { ink: FINE, wide: .9 });
  joint(24, 22, 474, 510); joint(24, 21, 300, 334); for (const s of [-1, 1]) p.shape([[fx + s * 19, 446], [fx + s * 28, 446], [fx + s * 28, 472], [fx + s * 19, 472]], { fill: TINT.blue, wide: 1.4 }); p.shape([[fx - 28, 456], [fx + 28, 456], [fx + 28, 463], [fx - 28, 463]], { fill: TINT.blue, wide: 1.4 });
  p.shape([[fx - 5, 150], [fx + 5, 150], [fx + 5, side - 8], [fx - 5, side - 8]], { wide: 1.4 }); p.shape([[fx - 1.5, 268], [fx + 1.5, 268], [fx + 1.5, side], [fx - 1.5, side]], { fill: '#e79486', ink: 'none' }); p.lines(range(14, (i) => [[fx + 5, 164 + i * 9], [fx + (i % 5 === 2 ? -3 : 0), 164 + i * 9]]), { ink: INK, wide: 1 }); p.shape(round(fx, 150, 5, 3), { wide: 1.4 }); p.shape(round(fx, side + 2, 6.4, 12), { fill: '#e79486', wide: 1.4 }); p.shape([[fx - 17, 288], [fx + 17, 288], [fx + 14, 304], [fx - 14, 304]], { fill: TINT.ochre, wide: 1.5 });
}
const chemistry = { left(p) { caffeine(p, -148, 168, 62); benzene(p, -222, 596); }, right: distillation };

/* ---- Maths: the circle that a wave comes from; a surface over the plane ---- */
function wave(p) {
  // What goes round the circle, seen from above, goes to and fro: x = r cos t, with t down the page
  const cx = -170, cy = 150, r = 118, top = cy + r + 48, turn = 470, n = 24, y = (t) => top + t / (2 * PI) * turn, x = (t) => cx + r * cos(t), end = 2 * PI * 1.42;
  p.shape([[cx, top], ...range(171, (i) => { const t = end * i / 170; return [x(t), y(t)]; }), [cx, y(end)]], { fill: TINT.blue, ink: 'none' });
  const bars = []; for (let i = 0; i * 2 * PI / n < end - .2; i++) { const t = i * 2 * PI / n; bars.push([[cx, y(t)], [x(t), y(t)]]); } p.lines(bars, { ink: LINE, wide: 1.2 });
  p.lines([[[cx - r, cy], [cx - r, y(end) + 20]], [[cx + r, cy], [cx + r, y(end) + 20]]], { ink: FINE, wide: 1.2, dash: '3 5' });
  p.shape(round(cx, cy, r), { fill: PAPER, wide: 2 }); p.lines([[[cx - r - 26, cy], [cx + r + 26, cy]], [[cx, cy - r - 24], [cx, cy + r + 24]]], { ink: LINE, wide: 1.2 });
  p.lines(range(n, (i) => { const a = i * 2 * PI / n; return [[cx + (r - (i % 6 ? 7 : 12)) * cos(a), cy + (r - (i % 6 ? 7 : 12)) * sin(a)], [cx + r * cos(a), cy + r * sin(a)]]; }), { wide: 1.2 });
  const t = 2 * PI * 41 / 360, q = [cx + r * cos(t), cy - r * sin(t)]; p.shape([[cx, cy], [q[0], cy], q], { fill: TINT.ochre, wide: 1.6 }); p.shape([[cx, cy], ...round(cx, cy, 34, 34, 0, 0, -t)], { fill: TINT.yellow, wide: 1.4 }); p.lines([[[q[0] - 11, cy], [q[0] - 11, cy - 11], [q[0], cy - 11]]], { wide: 1.2 }); p.line([[cx, cy], q], { wide: 2.4 });
  p.line([[q[0], q[1]], [q[0], y(t)]], { wide: 1.4, dash: '4 5' }); p.line([[cx, top - 14], [cx, y(end) + 34]], { ink: INK, wide: 1.4 }); p.line(range(171, (i) => { const t = end * i / 170; return [x(t), y(t)]; }), { wide: 2.6 }); p.dots([q, [q[0], y(t)]], 6.5, { fill: TINT.yellow, wide: 1.8 });
}
function mesh(p, { x: cx, y: cy, f, size, n, unit, high, turn, rise, up, down, level }) {
  const c = cos(turn), s = sin(turn), cr = cos(rise), sr = sin(rise), put = (a, b, z) => [cx + (a * c - b * s) * unit, cy + ((a * s + b * c) * sr) * unit - z * high * cr], q = (i) => (i / n * 2 - 1) * size, all = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [q(a), q(b), f(q(a), q(b))]), m = [0, 1, 2].map((k) => at.reduce((v, w) => v + w[k], 0) / 4), halves = i === j ? [[0, 1, 2], [0, 2, 3]] : i + j === n - 1 ? [[1, 2, 3], [1, 3, 0]] : [[0, 1, 2, 3]];
    all.push({ at: at.map((v) => put(...v)), deep: m[0] * s + m[1] * c, over: area(at.map((v) => put(...v))), sides: halves.map((h) => ({ at: h.map((k) => put(...at[k])), z: h.reduce((v, k) => v + at[k][2], 0) })) }); }   // where the middle height goes through a square, each half has its own side
  const base = -1.35; p.shape([[-size, -size], [size, -size], [size, size], [-size, size]].map(([a, b]) => put(a, b, base)), { fill: PAPER, wide: 1.3 }); p.lines(range(n - 1, (i) => [put(q(i + 1), -size, base), put(q(i + 1), size, base)]).concat(range(n - 1, (i) => [put(-size, q(i + 1), base), put(size, q(i + 1), base)])), { ink: FINE, wide: .9 });
  p.lines([[-size, -size], [size, -size], [size, size], [-size, size]].map(([a, b]) => [put(a, b, base), put(a, b, f(a, b))]), { ink: LINE, wide: 1.2, dash: '3 5' });
  for (const { at, over, sides } of all.sort((a, b) => a.deep - b.deep)) { if (over < 0) p.shape(at, { fill: TINT.deep, ink: 'none' }); else for (const { at, z } of sides) p.shape(at, { fill: z > 0 ? up(z) : down(z), ink: 'none' }); p.shape(at, { fill: 'none', wide: 1.05 }); }
  p.lines(level.map((l) => l.map(([a, b]) => put(a, b, f(a, b)))), { wide: 2 });   // where it is as high as its middle: two straight lines
  const rim = range(n + 1, q); for (const l of [rim.map((v) => put(v, size, f(v, size))), rim.map((v) => put(size, v, f(size, v))), rim.map((v) => put(-size, v, f(-size, v))), rim.filter((v) => v >= 0).map((v) => put(v, -size, f(v, -size)))]) p.line(l, { wide: 2 });   // of the edge at the back what stands out behind the fold
}
const area = (l) => l.reduce((s, [x, y], i) => { const [a, b] = l.at(i - 1); return s + a * y - x * b; }, 0);
function icosahedron(p, cx, cy, R) {
  const g = (1 + sqrt(5)) / 2, k = R / hypot(1, g), all = [-1, 1].flatMap((a) => [-g, g].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]])).map((v) => v.map((w) => w * k)), spin = ([x, y, z]) => { const a = .42, b = .36, X = x * cos(a) + z * sin(a), Z = -x * sin(a) + z * cos(a); return [X, y * cos(b) - Z * sin(b), y * sin(b) + Z * cos(b)]; }, v = all.map(spin), near = (a, b) => abs(hypot(...a.map((w, i) => w - b[i])) - 2 * k) < 1e-6 * R, faces = [];
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) if (near(v[a], v[b]) && near(v[b], v[c]) && near(v[a], v[c])) faces.push([a, b, c]);
  const on = (i) => [cx + v[i][0], cy - v[i][1]], front = faces.filter((f) => f.reduce((s, i) => s + v[i][2], 0) > 0), light = (f) => { const m = [0, 1, 2].map((k) => f.reduce((s, i) => s + v[i][k], 0)), l = hypot(...m); return (m[0] * -.4 + m[1] * .75 + m[2] * .53) / l; };
  for (const f of front) p.shape(f.map(on), { fill: light(f) > .72 ? PAPER : light(f) > .35 ? TINT.sky : light(f) > .05 ? TINT.blue : TINT.deep, wide: 1.8 });
  const hidden = []; for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) if (near(v[a], v[b]) && !front.some((f) => f.includes(a) && f.includes(b))) hidden.push([on(a), on(b)]); p.lines(hidden, { ink: LINE, wide: 1.1, dash: '3 5' });
}
const maths = {
  left: wave,
  right(p) {
    icosahedron(p, 92, 150, 104);
    mesh(p, { x: 300, y: 560, f: (x, y) => x * x - y * y, size: 1, n: 14, unit: 176, high: 128, turn: rad(33), rise: rad(33), up: () => TINT.blue, down: () => TINT.green, level: [[[-1, -1], [1, 1]], [[-1, 1], [.33, -.33]], [[.46, -.46], [1, -1]]] });   // between .33 and .46 the fold in front hides it
  },
};

/* ---- Physics: the field of a coil; a pendulum, and a wave of light ---- */
const FADES = '<linearGradient id="g"><stop offset=".84" stop-color="#fff"/><stop offset=".935"/></linearGradient><mask id="fades" maskUnits="userSpaceOnUse" x="-760" y="0" width="900" height="940"><path fill="url(#g)" d="M-760 0h900v940h-900z"/></mask>';   // before the lines of the field come to the words
function agm(m) { let a = 1, g = sqrt(1 - m), s = m / 2, k = .5; while (abs(a - g) > 1e-12) { const an = (a + g) / 2, c = (a - g) / 2; g = sqrt(a * g); a = an; k *= 2; s += k * c * c; } const K = PI / (2 * a); return [K, K * (1 - s)]; }   // both complete elliptic integrals
function ring(R, r, z) {   // the field of one ring of wire with a current, beside its axis and along it
  const a2 = (R + r) ** 2 + z * z, b2 = (R - r) ** 2 + z * z, [K, E] = agm(4 * R * r / a2), q = 1 / sqrt(a2); return [r < 1e-6 ? 0 : z * q / r * (-K + (R * R + r * r + z * z) / b2 * E), q * (K + (R * R - r * r - z * z) / b2 * E)];
}
function coil(p) {
  const cx = -196, cy = 420, R = 74, turns = 12, gap = 27.5, half = (turns - 1) / 2 * gap, a = rad(9), put = (r, z) => [cx + r * cos(a) + z * sin(a), cy + r * sin(a) - z * cos(a)];
  const B = (r, z) => { const s = Math.sign(r) || 1; let br = 0, bz = 0; for (let i = 0; i < turns; i++) { const [x, y] = ring(R, abs(r) + 1e-5, z + half - i * gap); br += x; bz += y; } const l = hypot(br, bz); return [s * br / l, bz / l]; };
  const trace = (r0) => { let q = [r0, 0]; const l = [q], h = 5; for (let i = 0; i < 900; i++) { const k1 = B(...q), m = [q[0] + k1[0] * h / 2, q[1] + k1[1] * h / 2], k2 = B(...m); q = [q[0] + k2[0] * h, q[1] + k2[1] * h]; l.push(q); if (abs(q[0]) > 900 || abs(q[1]) > 900) break; if (i > 20 && abs(q[0]) > R && q[1] <= 0) { q[1] = 0; break; } } return l; };
  // where the lines begin, at the left and at the right: chosen so that each goes out between two turns or past the last one, not through the copper. At the left the wire is half a turn lower
  const lines = [-.16, -.38, -.61, -.84, .16, .36, .55, .72, .875, 0].map((k) => trace(R * k));
  const both = lines.map((l) => { const up = l, down = l.slice(1).map(([r, z]) => [r, -z]).reverse(); return [...down, ...up]; });   // the lower half is the upper one's mirror image
  // the wire, wound round it: its far halves, the lines inside, its near halves. Where the field goes up, the current goes to the right in front
  const wire = 7.6, z = (t) => -half - gap + t / (2 * PI) * gap, turnAt = (t) => { const [x, y] = put(R * cos(t), z(t)); return [x, y + 20 * sin(t)]; }, part = (from, to) => way(range(25, (i) => turnAt(mix(from, to, i / 24)))), tube = (d, fill) => p.d(d, { wide: 2 * wire }).d(d, { ink: fill, wide: 2 * wire - 3.2 });
  const [low, high] = [turnAt(PI), turnAt((2 * turns + 1) * PI)]; for (let i = 0; i < turns; i++) tube(part((2 * i + 1) * PI - (i && .3), (2 * i + 2) * PI + .3), COPPER[1]);
  p.defs(FADES).open('<g mask="url(#fades)">').d(both.map((l) => softly(l.filter((_, i) => i % 3 === 0 || i === l.length - 1).map(([r, z]) => put(r, z)).filter(([x, y]) => y > -60 && y < 1000 && x > -820 && x < 200 && !(x > 70 && y > 715)))).join(''), { ink: LINE, wide: 1.5 });
  for (const l of lines) { const mark = (i) => { const [x, y] = put(...l[i]), [u, v] = put(...l[i + 1]); p.head([x, y], atan2(v - y, u - x), 13); }; const i = l.findIndex(([, z]) => z > half + 62), j = l.findIndex(([r, z], i) => i > 40 && z < 60 && abs(r) > R); if (i > 0) mark(i); if (j > 0) mark(min(j, l.length - 2)); }
  p.open('</g>');
  for (const [[x, y], s] of [[low, 1], [high, -1]]) tube(`M${r1(x)} ${r1(y)}q0 ${20 * s} -34 ${22 * s}h-560`, COPPER[0]);
  for (let i = 1; i <= turns; i++) { tube(part(2 * i * PI + .1, (2 * i + 1) * PI), COPPER[0]); if (i % 2) continue; const t = (2 * i + .5) * PI, [x, y] = turnAt(t - .1), [u, v] = turnAt(t - .3); p.head([x + 4, y], atan2(y - turnAt(t + .1)[1], x - turnAt(t + .1)[0]), 11); }
}
function pendulum(p, x, long) {   // seen at equal times from one side to the other: slow at the ends, fast in the middle
  const wide = rad(31), n = 10, at = (i) => { const a = wide * cos(PI * i / n); return [x + long * sin(a), 7 + long * cos(a)]; }, all = range(n + 1, at);
  p.line(range(41, (i) => { const a = wide * (1 - i / 20); return [x + long * sin(a), 7 + long * cos(a)]; }), { ink: LINE, wide: 1.2, dash: '3 5' }).line([[x, 7], [x, 7 + long + 44]], { ink: LINE, wide: 1.2, dash: '3 5' });
  p.lines(all.slice(1).map((q) => [[x, 7], q]), { ink: FINE, wide: 1.1 }); for (const q of all.slice(1).reverse()) p.shape(round(...q, 17), { fill: PAPER, ink: LINE, wide: 1.3 });
  const [bx, by] = all[0]; p.line([[x, 7], all[0]], { wide: 1.8 }).shape(round(bx, by, 17), { fill: TINT.deep, wide: 1.8 }).lines([13, 9].map((q) => round(bx, by, q, q, 0, rad(10), rad(110))), { ink: INK, wide: 1 });
  p.shape([[x - 44, -4], [x + 44, -4], [x + 44, 7], [x - 44, 7]], { fill: TINT.blue, wide: 1.5 }).dots([[x, 7]], 4.4, { fill: PAPER, wide: 1.6 });
}
function light(p, [x, y], { length = 304, high = 118, from = 0, to = 2.2 } = {}) {
  // The electric field upright, the magnetic one level, both strong and weak at the same places; where the electric one points up, the magnetic one points to the reader, and so the wave goes to the right
  const k = [cos(rad(-20)), sin(rad(-20))], up = [0, -1], out = [.72, .353], on = (s, v = 0, d = up) => [x + k[0] * s * length + d[0] * v * high, y + k[1] * s * length + d[1] * v * high], lobe = (i, d) => { const a = max(from, i / 2), b = min(to, (i + 1) / 2); return range(31, (j) => { const s = mix(a, b, j / 30); return on(s, sin(2 * PI * s), d); }); }, all = range(Math.ceil(to * 2)).filter((i) => i / 2 < to);
  const draw = (i, d, fill) => { const l = lobe(i, d); p.shape([on(max(from, i / 2)), ...l, on(min(to, (i + 1) / 2))], { fill, ink: 'none' }); const s = range(9, (j) => i / 2 + (j + 1) / 20).filter((s) => s < to); p.lines(s.map((s) => [on(s), on(s, sin(2 * PI * s), d)]), { ink: LINE, wide: 1.2 }); for (const q of s) { const v = sin(2 * PI * q), [a, b] = [on(q), on(q, v, d)]; if (abs(v) > .5) p.head(b, atan2(b[1] - a[1], b[0] - a[0]), 9); } p.line(l, { wide: 2 }); };
  const near = (i) => i % 2 === 0; for (const i of all) if (!near(i)) draw(i, out, TINT.blue); for (const i of all) draw(i, up, TINT.coral); p.line([on(-.12), on(to + .16)], { wide: 1.8 }); for (const i of all) if (near(i)) draw(i, out, TINT.blue); p.head(on(to + .2), atan2(k[1], k[0]), 14);
}
const physics = { left: coil, right(p) { pendulum(p, 92, 222); light(p, [66, 700], { to: 2 }); } };

/* ---- For windows without margins: one piece in a strip under the subjects, 900 wide and 84 high, its middle in the middle ---- */
const feet = {
  biology: (p) => membrane(p, curve([[-60, 46], [225, 40], [450, 46], [675, 52], [960, 46]]), { proteins: [{ s: 372, half: 28, kind: 'channel' }, { s: 610, half: 18, kind: 'violet' }, { s: 170, half: 20, kind: 'green' }, { s: 850, half: 20, kind: 'green' }], scale: .74 }),
  cs(p) {   // looking for 47 in the row: always the middle of what is left
    const step = 30.5, x = (i) => 450 + (i - 9.5) * step, row = 40, hops = []; let lo = 0, hi = 19, was = null; for (let i; lo <= hi;) { i = (lo + hi) >> 1; if (was !== null) hops.push([was, i]); was = i; if (VALUES[i] === 47) break; if (VALUES[i] < 47) lo = i + 1; else hi = i - 1; }
    const strip = [[x(0) - step / 2, row], [x(19) + step / 2, row], [x(19) + step / 2, row + 32], [x(0) - step / 2, row + 32]]; p.solid(strip, 8, { steps: 2 }); VALUES.forEach((v, i) => { p.shape([[x(i) - step / 2, row], [x(i) + step / 2, row], [x(i) + step / 2, row + 32], [x(i) - step / 2, row + 32]], { fill: v === 47 ? TINT.yellow : hops.some((h) => h.includes(i)) ? TINT.blue : PAPER }); p.say(String(v), x(i), row + 16, 18); });
    for (const [a, b] of hops) { const w = abs(x(b) - x(a)) / 2, h = 9 + abs(b - a) * 4.6; p.line(round((x(a) + x(b)) / 2, row - 3, w, h, 0, PI, 2 * PI), { wide: 1.6 }); p.head([x(b), row - 1], PI / 2, 8); }
  },
  chemistry(p) {   // beta-carotene, which makes carrots orange: eleven double bonds, one after the other
    const l = 22.5, w = l * cos(rad(30)), h = l / 2, n = 18, at = (i) => [450 + (i - (n - 1) / 2) * w, 42 + (i % 2 ? -h / 2 : h / 2)], bonds = [], two = [], mid = (a, b, s) => { const d = hypot(b[0] - a[0], b[1] - a[1]), q = [-(b[1] - a[1]) / d * 5 * s, (b[0] - a[0]) / d * 5 * s]; return [[mix(a[0], b[0], .12) + q[0], mix(a[1], b[1], .12) + q[1]], [mix(a[0], b[0], .88) + q[0], mix(a[1], b[1], .88) + q[1]]]; };
    for (let i = 0; i < n - 1; i++) { bonds.push([at(i), at(i + 1)]); if (i % 2 === 0) two.push(mid(at(i), at(i + 1), 1)); } for (const i of [2, 6, 11, 15]) { const [x, y] = at(i); bonds.push([[x, y], [x, y + (i % 2 ? -l : l)]]); }
    for (const s of [-1, 1]) { const turn = ([x, y]) => (s < 0 ? [x, y] : [900 - x, 84 - y]), c6 = [at(0)[0] - w, at(0)[1] - h], c = [c6[0] - w, c6[1] - h], v = [30, 90, 150, 210, 270, 330].map((a) => [c[0] + l * cos(rad(a)), c[1] + l * sin(rad(a))]); bonds.push([turn(at(0)), turn(v[0])], ...v.map((q, i) => [turn(q), turn(v[(i + 1) % 6])])); two.push(mid(turn(v[0]), turn(v[5]), -1)); const me = (q, a) => bonds.push([turn(q), turn([q[0] + l * .9 * cos(rad(a)), q[1] + l * .9 * sin(rad(a))])]); me(v[1], 60); me(v[1], 120); me(v[5], 330); }
    p.lines([...bonds, ...two], { wide: 2.4, cap: 'round' });
  },
  maths(p) { const y = (x) => 42 - 32 * sin((x - 450) / 224 * 2 * PI); p.shape([[0, 42], ...range(226, (i) => [i * 4, y(i * 4)]), [900, 42]], { fill: TINT.blue, ink: 'none' }).lines(range(95, (i) => [[2 + i * 224 / 24 + 1.33, 42], [2 + i * 224 / 24 + 1.33, y(2 + i * 224 / 24 + 1.33)]]), { ink: LINE, wide: 1.1 }).line([[0, 42], [900, 42]], { wide: 1.3 }).line(range(226, (i) => [i * 4, y(i * 4)]), { wide: 2.4 }); },
  physics(p) {
    const gap = 24, at = (t) => [t / (2 * PI) * gap + 9 * sin(t), 42 - 29 * cos(t)], tube = (id, a, b, fill) => { const d = way(range(25, (i) => at(mix(a, b, i / 24)))); p.defs(`<g id="${id}"><path d="${d}" stroke="${INK}" stroke-width="12"/><path d="${d}" stroke="${fill}" stroke-width="9"/></g>`); }, all = (id) => p.open(range(40, (i) => `<use href="#${id}" x="${(i - 1) * gap}"/>`).join(''));
    tube('far', PI - .3, 2 * PI + .3, COPPER[1]); tube('near', 0, PI, COPPER[0]); all('far'); p.lines([34, 42, 50].map((y) => [[0, y], [900, y]]), { ink: LINE, wide: 1.3 }); all('near');
  },
};

const SUBJECTS = { biology, cs, chemistry, maths, physics };
const file = (draw, [x, y, w, h]) => { const p = pen(); draw(p); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" fill="none" stroke-linejoin="round">${p.out}</svg>\n`; };
await mkdir(OUT, { recursive: true }); let sum = 0;
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SUBJECTS)) for (const [end, draw, paper] of [['left', SUBJECTS[name].left, [IN - WIDE, 0, WIDE, TALL]], ['right', SUBJECTS[name].right, [-IN, 0, WIDE, TALL]], ['foot', feet[name], [0, 0, 900, 84]]]) { const text = file(draw, paper); sum += text.length; await writeFile(join(OUT, `${name}-${end}.svg`), text); console.log(`${name}-${end}.svg`, `${Math.round(text.length / 100) / 10} kB`); }
console.log('all', `${Math.round(sum / 1000)} kB`);
