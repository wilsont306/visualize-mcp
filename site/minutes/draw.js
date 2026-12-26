// The cell of the minutes, drawn with the pen of the first screen's side drawings: thin blue ink, pale fills, and yellow for the proteins alone.
// Its five stops stand at even distances (`x0`, then one `step` each), so that what lies under the drawing can stand under them.
const INK = '#4f649d', FINE = '#8093c4', TONE = { rim: '#d2def6', floor: '#f9fbff', nucleus: '#fae3dd', dna: '#e2a79c', er: '#d2def6', golgi: '#fcedd6', bag: '#eae8f7', bare: '#fff', protein: '#ffd84d' };
const n = (v) => Math.round(v * 10) / 10, TURN = Math.PI * 2;
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// A soft closed line through points
function smooth(points) {
  const at = (i) => points[(i + points.length) % points.length]; let d = `M${n(at(0)[0])} ${n(at(0)[1])}`;
  for (let i = 0; i < points.length; i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
  return `${d}Z`;
}
const shape = (d, fill, width = 1.3, ink = INK) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${width}"/>`;
const ball = (x, y, r, fill, width = 1.2, ink = INK) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" stroke="${ink}" stroke-width="${width}"/>`;

// A flat sack seen from its edge: a band of the thickness `t` along an arc, a little thicker at both ends
function sack({ cx, cy, r, mid, half, t, seed = 0 }) {
  const steps = Math.max(8, Math.round(r * half / 11) ), side = (sign) => Array.from({ length: steps + 1 }, (_, i) => { const u = i / steps * 2 - 1, a = mid + u * half, thick = t / 2 * (1 + (t > 14 ? .06 : .34) * u ** 6), way = r + sign * thick + 1.1 * Math.sin(u * 7 + seed); return [cx + way * Math.cos(a), cy + way * Math.sin(a)]; });
  const end = (u) => { const a = mid + u * (half + t * .62 / r); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  return smooth([...side(1), end(1), ...side(-1).reverse(), end(-1)]);
}

// How large everything is for a drawing so wide and high
export function plan(w, h, size) {
  const small = size === 'phone', row = size === 'row', tight = small || row, low = small && h < 140;
  const x0 = small ? w * .325 : row ? w * .28 : w * .295, step = small ? w * .152 : row ? w * .195 : w * .159;
  const slab = row ? 7 : small ? 9 : 15, top = 5, cy = top + (h - slab - top * 2) / 2, hh = cy - top, rim = tight ? 6 : 9;
  const nx = small ? w * .148 : row ? w * .115 : w * .152, rn = Math.min(hh * .54, (x0 - nx) * (small ? .54 : .56), nx - rim - 8);
  return {
    w, h, x0, step, cy, hh, rim, slab, nx, rn, tight, small, row, stop: (k) => x0 + k * step, left: rim / 2 + 1, right: x0 + step * 3.52, inner: hh - rim - (tight ? 6 : 16),
    er: tight ? { n: 3, gap: low ? 10 : row ? 15 : 13, t: low ? 6 : 8 } : { n: 5, gap: 21, t: 12 }, golgi: tight ? { n: 4, gap: low ? 6 : 9, t: low ? 4.4 : 6.2 } : { n: 5, gap: 14.5, t: 9.5 },
    small_: tight ? (low ? 4.6 : 6.4) : 10.5, full: tight ? (low ? 7 : 10) : 17.5, dot: tight ? (low ? 1.9 : 2.6) : 4, pen: tight ? 1.05 : 1.35,
  };
}
const layers = (g, fat = 0) => { const { n: many, gap, t } = g.er, count = fat ? Math.max(2, many - (g.tight ? 1 : 2)) : many, wide = fat ? many * gap / count : gap; return Array.from({ length: count }, (_, i) => { const r = g.stop(0) - g.nx + (i - (count - 1) / 2) * wide, high = Math.min(r * (fat ? .84 : .95), g.inner * (1 - .045 * i) - (fat ? 4 : 0)); return { cx: g.nx, cy: g.cy, r, mid: 0, half: Math.asin(high / r), t: fat ? wide - (g.tight ? 5 : 8) : t, seed: i * 1.7 }; }); };
const stack = (g, fat = 0) => { const { n: many, gap, t } = g.golgi, count = fat ? many - 1 : many, wide = fat ? gap * (g.tight ? 1.9 : 1.85) : gap; return Array.from({ length: count }, (_, i) => { const r = g.inner * 1.3 - i * 6, high = g.inner * (.76 - .06 * i); return { cx: g.stop(2) + (i - (count - 1) / 2) * wide + r, cy: g.cy, r, mid: Math.PI, half: Math.asin(high / r), t: fat ? wide - (g.tight ? 3 : 5) : t, seed: i * 2.3 }; }); };

// The outline. `open`: at the exit one vesicle has just joined it, and it goes in there.
function outline(g, open) {
  const cx = (g.left + g.right) / 2, a = (g.right - g.left) / 2, b = g.hh - g.rim / 2, power = 2 / 3.1, points = [];
  for (let i = 0; i < 160; i++) { const t = i / 160 * TURN, c = Math.cos(t), s = Math.sin(t), y = b * Math.sign(s) * Math.abs(s) ** power * (1 + .012 * Math.sin(t * 3 + 1)); if (open && c > 0 && Math.abs(y) < g.full * 1.05) continue; points.push([cx + a * Math.sign(c) * Math.abs(c) ** power * (1 + .006 * Math.sin(t * 5)), g.cy + y]); }
  if (open) { const r = g.full * 1.12, x = g.right - r * .95; points.unshift(...[-.62, -1.15, -1.8, -2.5, Math.PI, 2.5, 1.8, 1.15, .62].map((t) => [x + r * Math.cos(t), g.cy + r * Math.sin(t)]).reverse()); }
  return smooth(points);
}

const within = (g, x, y, off) => { const cx = (g.left + g.right) / 2; return Math.abs((x - cx) / ((g.right - g.left) / 2 - off)) ** 3.1 + Math.abs((y - g.cy) / (g.hh - off)) ** 3.1 < 1; };
const thread = (x, y, length, turn, wide) => { const c = Math.cos(turn) * length / 2, s = Math.sin(turn) * length / 2, line = `M${n(x - c)} ${n(y - s)}L${n(x + c)} ${n(y + s)}`; return `<path d="${line}" stroke="${INK}" stroke-width="${wide + 2}" stroke-linecap="round"/><path d="${line}" stroke="${TONE.protein}" stroke-width="${wide}" stroke-linecap="round"/>`; };
const grain = (g, x, y, k = 1) => ball(x, y, g.dot * k, TONE.protein, g.tight ? .9 : 1.15, '#3f5288');
// What a sack is stuffed with, in rows along it
function stuffed(g, sacks, seed, { rods = false, share = 1 } = {}) {
  const rnd = random(seed), size = g.dot, apart = rods ? (g.tight ? 11 : 20) : size * 2.7; let out = '';
  for (const { cx, cy, r, mid, half, t } of sacks) {
    const rows = Math.max(1, Math.floor((t - (rods ? 2 : 1)) / (rods ? (g.tight ? 5 : 8.6) : size * 2.5)));
    for (let row = 0; row < rows; row++) { const way = r + (row - (rows - 1) / 2) * (t / rows) * .95, many = Math.floor(way * half * 2 / apart); for (let i = 0; i < many; i++) { if (rnd() > share) continue; const a = mid - half + (i + .5 + (row % 2) * .4 + (rnd() - .5) * .35) / many * half * 2, x = cx + way * Math.cos(a), y = cy + way * Math.sin(a); out += rods ? thread(x, y, g.tight ? 7 : 13, a + Math.PI / 2 + (rnd() - .5) * .5, g.tight ? 2.3 : 3.8) : grain(g, x, y); } }
  }
  return out;
}
// Places for vesicles in the room around a stop, none on another
function places(g, k, many, r, { seed, dx, dy, shift = 0 }) {
  const rnd = random(seed), taken = [];
  for (let i = 0; i < 4000 && taken.length < many; i++) { const u = rnd() * 2 - 1, v = rnd() * 2 - 1; if (u * u + v * v > 1) continue; const x = g.stop(k) + shift + u * dx, y = g.cy + v * dy; if (within(g, x, y, r + g.rim * 1.3) && taken.every(([p, q]) => Math.hypot(p - x, q - y) > r * 2.18)) taken.push([x, y]); }
  return taken.sort((a, b) => a[1] - b[1]);
}
export function vesicles(g, k, state, open) {
  if (k === 1) return places(g, 1, { well: g.tight ? 5 : 10, er: 1, small: g.small ? 11 : g.row ? 19 : 26, golgi: 3, full: 4 }[state], g.small_, { seed: { well: 6, er: 22 }[state] ?? 4, dx: state === 'small' ? Math.min(g.step * .3, g.small ? 99 : g.step / 2 - 29) : g.step * .27, dy: g.inner * (state === 'small' ? .95 : .74) });
  const pile = state === 'full', many = { well: g.small ? 4 : 6, er: 0, small: 1, golgi: g.small ? 1 : 2, full: g.small ? 7 : g.row ? 13 : 15 }[state];
  return places(g, 3, many, g.full, { seed: pile ? 7 : 31, dx: pile ? Math.min(g.step * .32, g.small ? 99 : g.step / 2 - 33) : g.step * .36, dy: g.inner * (pile ? .98 : .72), shift: g.step * (pile ? .02 : -.06) }).filter(([x, y]) => !open || Math.hypot(x - g.right + g.full, y - g.cy) > g.full * 2.6);
}
const bag = (g, x, y, r, load, tone = TONE.bare) => {
  let out = ball(x, y, r, tone, g.pen); const many = load ? (r > g.small_ * 1.2 ? 7 : 3) : 0;
  for (let i = 0; i < many; i++) { const ring = many === 7 && i ? r * .56 : many === 7 ? 0 : r * .42, a = i * TURN / (many === 7 ? 6 : 3) + x; out += load === 'yellow' ? grain(g, x + ring * Math.cos(a), y + ring * Math.sin(a), r > g.small_ * 1.2 ? .95 : .82) : ball(x + ring * Math.cos(a), y + ring * Math.sin(a), g.dot * .72, '#c9c4ea', .8, FINE); }
  return out;
};

// `clear`: places where no vesicle may be, since something else comes there. `state`: well, or where the proteins pile up: er, small, golgi, full. `rods`: collagen, whose molecules are long.
export function cell(g, state = 'well', { rods = false, open = state === 'well', clear = [] } = {}) {
  const line = outline(g, open), whole = open ? outline(g, false) : line, fine = g.pen * .7, at = (x, y, inner) => `<g transform="translate(${n(x)} ${n(y)})">${inner}</g>`; let out = '';
  // The slab it is cut from, then its skin and floor
  for (let k = 4; k >= 1; k--) out += at(0, g.slab * k / 4, shape(whole, TONE.rim, k === 4 ? g.pen + .2 : fine, k === 4 ? INK : FINE));
  out += `<path d="${line}" fill="${TONE.floor}" stroke="${INK}" stroke-width="${g.rim}"/><path d="${line}" fill="none" stroke="${TONE.rim}" stroke-width="${g.rim - g.pen * 1.9}"/><path d="${line}" fill="none" stroke="#fff" stroke-width="${g.rim * .16}"/>`;
  // The nucleus: two skins with pores through them, and threads
  const { nx, cy, rn } = g, wide = g.tight ? 5 : 8, pores = g.tight ? 11 : 17, rnd = random(11);
  out += `<circle cx="${n(nx)}" cy="${n(cy)}" r="${n(rn)}" fill="${TONE.nucleus}" stroke="${INK}" stroke-width="${wide}"/><circle cx="${n(nx)}" cy="${n(cy)}" r="${n(rn)}" fill="none" stroke="#fdf3f0" stroke-width="${n(wide - g.pen * 1.9)}"/>`;
  for (let i = 0; i < pores; i++) { const a = i / pores * TURN + .2; out += ball(nx + rn * Math.cos(a), cy + rn * Math.sin(a), wide * .34, '#fff', fine); }
  for (let i = 0; i < (g.tight ? 4 : 7); i++) { const a = i * TURN / (g.tight ? 4 : 7) + .4, r = rn * (i % 2 ? .62 : .5), x = nx + r * Math.cos(a), y = cy + r * Math.sin(a), s = rn * .15, q = a + 1.2 + rnd(), wave = Array.from({ length: 13 }, (_, k) => { const u = (k / 6 - 1) * s * 1.7, v = Math.sin(k / 12 * TURN * 1.5) * s * .62; return `${n(x + u * Math.cos(q) - v * Math.sin(q))} ${n(y + u * Math.sin(q) + v * Math.cos(q))}`; }); out += `<path d="M${wave.join('L')}" fill="none" stroke="${TONE.dna}" stroke-width="${g.tight ? 1.7 : 3}" stroke-linecap="round"/>`; }
  out += ball(nx - rn * .08, cy + rn * .05, rn * .2, TONE.dna, g.pen, '#b0695c');
  // The rough ER, with ribosomes on it
  const swollen = state === 'er', er = layers(g, swollen); for (const one of er) { out += shape(sack(one), TONE.er, g.pen); if (swollen) out += shape(sack({ ...one, t: one.t - (g.tight ? 2.6 : 4), half: one.half * .985 }), '#e9f0fd', fine * .8, FINE); }
  for (const { cx, cy: y, r, half, t } of er) { const many = Math.floor(r * half * 2 / (g.tight ? 9 : 15)); for (let i = 0; i <= many; i++) { const a = -half + i / many * half * 2, way = r + t / 2 + (g.tight ? 1.6 : 2.6); out += ball(cx + way * Math.cos(a), y + way * Math.sin(a), g.tight ? 1.4 : 2.5, '#fff', fine); } }
  if (swollen) out += stuffed(g, er, 5, { rods }); else if (state !== 'well') out += stuffed(g, er, 5, { share: .13 });
  // Small vesicles on the way to the Golgi
  const load = state === 'well' ? 'pale' : 'yellow';
  const free = (r) => ([x, y]) => clear.every(([p, q]) => Math.hypot(p - x, q - y) > r * 2.2);
  for (const [x, y] of vesicles(g, 1, state).filter(free(g.small_))) out += bag(g, x, y, g.small_, state === 'er' ? null : load);
  // The Golgi
  const fat = state === 'golgi', golgi = stack(g, fat); for (const one of golgi) out += shape(sack(one), TONE.golgi, g.pen); if (fat) out += stuffed(g, golgi, 9); else if (state === 'full') out += stuffed(g, golgi, 9, { share: .16 });
  // Full vesicles near the exit
  for (const [x, y] of vesicles(g, 3, state, open).filter(free(g.full))) out += bag(g, x, y, g.full, load, state === 'full' ? '#fffbea' : TONE.bag);
  return out;
}

// Who draws a cell gets it as an svg as large as it is on the page, so that its lines and letters are never made larger or smaller
export const sheet = (g, inside, head = 0) => `<svg viewBox="0 ${-head} ${n(g.w)} ${n(g.h + head)}" width="${n(g.w)}" height="${n(g.h + head)}" fill="none" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;
// A name, and the line from it to its part
export const name = (text, x, y, to, anchor = 'middle') => `<g class="names-it">${to ? `<path class="halo" d="M${n(to[0])} ${n(to[1])}L${n(to[2])} ${n(to[3])}"/><path d="M${n(to[0])} ${n(to[1])}L${n(to[2])} ${n(to[3])}"/><circle cx="${n(to[2])}" cy="${n(to[3])}" r="2.6"/>` : ''}<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}">${text}</text></g>`;
export { grain, layers, stack };
