// Draws a picture into plain dots: no graphics card, no library. The lesson page, the author's small picture and the tests
// all use this. For every dot it knows whose part is there, how near it is and which way it faces; ink runs where that changes.
import { CORNERS, INK, LAMP, LOOKS, NOW, TONES, WIDTHS } from './look.js';
import { mix } from './shape.js';
import { flatWho, isIn, spans } from './raster.js';
import { solids } from './solid.js';
import { wider } from './view.js';

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const OUT = new Uint8ClampedArray(2049).map((_, i) => Math.round(255 * (i / 2048 <= 0.0031308 ? (i / 2048) * 12.92 : 1.055 * (i / 2048) ** (1 / 2.4) - 0.055)));
const out = (c) => OUT[c >= 1 ? 2048 : (c * 2048) | 0];
// Shade is a little cooler than light. As tables, for every dot asks: of a brightness from 0 to 2, in steps of 1 / 1024.
const [WARM, COOL] = [1.04, 0.86].map((e) => Float32Array.from({ length: 2048 }, (_, i) => (i / 1024) ** e));
const unit = (v) => v.map((q) => q / Math.hypot(...v));
const LIGHT = Object.fromEntries(Object.entries(TONES).map(([k, [c]]) => [k, rgb(c).map((q) => linear(q / 255))]));
const PENS = Object.fromEntries(Object.entries(TONES).map(([k, [, c]]) => [k, rgb(c)]));
const SUN = unit(LAMP);
const EDGE = rgb(INK);
const SHEET = 0.8; // how thick one sheet of the layered paper is: the thing is 10 large. From near each is seen to be several, with edges where they were
const RIM = 5; // how wide the rim of a cut face is from near, in pixels
const AROUND = [-2.4, -2.4, 0, -2.6, 2.4, -2.4, 2.6, 0, 2.4, 2.4, 0, 2.6, -2.4, 2.4, -2.6, 0];
const UNIT = Float64Array.from({ length: 256 }, (_, i) => (i - 128) / 127); // what a byte of a dot's facing means

// The pictures behind a picture are used again. A drawing that waits for its next turn keeps its own.
const free = [];
function desk() {
  const kept = free.pop() ?? new Map();
  return {
    clean(name, Type, n) {
      const had = kept.get(name);
      if (had?.length === n) return had.fill(0);
      kept.set(name, new Type(n));
      return kept.get(name);
    },
    leave: () => free.length < 2 && free.push(kept),
  };
}
/** Runs a drawing to its end at once. */
export function whole(drawing) {
  for (;;) {
    const { done, value } = drawing.next();
    if (done) return value;
  }
}
export const draw = (pieces, view, how) => whole(drawing(pieces, view, how));
export const print = (pieces, view, how) => whole(printing(pieces, view, how));

/** One flat three-sided piece into a depth picture. X, Y, Q: place and nearness of its corners; N: which way each faces. */
function fill(t, X, Y, Q, N, a, b, c, who, paint) {
  const { W, H, near, front = -1, close } = t;
  const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c];
  const den = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (den > -1e-7 && den < 1e-7) return;
  let lo = Math.min(ax, bx, cx), hi = Math.max(ax, bx, cx), top = Math.min(ay, by, cy), low = Math.max(ay, by, cy);
  lo = lo < 0 ? 0 : Math.ceil(lo - 0.52);
  hi = hi > W ? W - 1 : Math.floor(hi - 0.48);
  top = top < 0 ? 0 : Math.ceil(top - 0.52);
  low = low > H ? H - 1 : Math.floor(low - 0.48);
  if (lo > hi || top > low) return;
  const ub = (cy - ay) / den, uc = -(cx - ax) / den, vb = -(by - ay) / den, vc = (bx - ax) / den;
  const q0 = Q[a], qu = Q[b] - q0, qv = Q[c] - q0;
  // Each side reaches a hair further, so that no crack shows. From near the third side is measured by itself: at the end of a long thin facet it would be two dots.
  const eu = -0.02 * (Math.abs(ub) + Math.abs(uc)), ev = -0.02 * (Math.abs(vb) + Math.abs(vc)), et = close ? 1 + 0.02 * (Math.abs(ub + vb) + Math.abs(uc + vc)) : 1 - eu - ev;
  const whoT = t.who, face = t.face, paintT = t.paint, ia = a * 3, ib = b * 3, ic = c * 3;
  for (let y = top; y <= low; y++) {
    const py = y + 0.5 - ay;
    let u = (lo + 0.5 - ax) * ub + py * uc, v = (lo + 0.5 - ax) * vb + py * vc;
    for (let o = y * W + lo, end = y * W + hi; o <= end; o++, u += ub, v += vb) {
      if (u < eu || v < ev || u + v > et) continue;
      const q = q0 + qu * u + qv * v, had = near[o];
      // Where the surfaces of two parts are the same the later one counts: what is in something else has taken its place there.
      if (had === front ? q <= had * 1.0008 : q <= had + 2e-7 && (q < had - 2e-7 || !whoT || (whoT[o] === who && paintT[o] === paint))) continue;
      near[o] = q;
      if (!whoT) continue;
      whoT[o] = who;
      paintT[o] = paint;
      const p = o * 3, s = 1 - u - v;
      face[p] = 127 * (N[ia] * s + N[ib] * u + N[ic] * v);
      face[p + 1] = 127 * (N[ia + 1] * s + N[ib + 1] * u + N[ic + 1] * v);
      face[p + 2] = 127 * (N[ia + 2] * s + N[ib + 2] * u + N[ic + 2] * v);
    }
  }
}

/** How dark each dot is because light is weaker in corners: where things touch, stand on the desk or go down inside. Along a flat
 *  face 1 / distance runs in a straight line over the picture; a dot deeper than the middle of two dots on either side is in a corner.
 *  It is worked out in cells of two dots. From near they are larger, and hold also how much of the lamp is seen there: from
 *  sun(x, y, dot), or -1 where a face is turned away from it. Both go softly from one cell to the next.
 *  Gives look(x, y, whose the dot is), which puts them in `dark` and `glow`. */
function* corners({ W, H, near, who }, { s, eye: [, ey, D], y1, floor, times = 1 }, clean, sun) {
  const c = 2 * Math.round(times), w = Math.floor(W / c), h = Math.floor(H / c), one = 1 / D, full = 0.03 * one, far = 0.2 * one;
  const reach = [0.065, 0.17].map((r) => (r * s) / (c / 2) / (sun ? 1.6 : 1));
  const cells = (name, Type = Float32Array) => clean(name, Type, w * h);
  const deep = cells('deep'), dark = cells('dark'), soft = cells('soft'), of = cells('of', Uint8Array), lit = sun && cells('lit'), glow = sun && cells('glow');
  for (let y = 0; y < h; y++) {
    if (sun && y % 8 === 7) yield;
    const Y = y1 - (c * (y + 0.5)) / s, desk = Y < ey ? (one * (ey - Y)) / (ey - floor) : 0;
    for (let x = 0, o = y * w; x < w; x++, o++) {
      const p = c * (y * W + x);
      of[o] = who[p];
      deep[o] = who[p] ? near[p] : desk;
      if (sun) lit[o] = sun(c * x, c * y, p);
    }
  }
  yield;
  for (let y = 0; y < h; y++) {
    if (y % 40 === 39) yield;
    for (let x = 0, o = y * w; x < w; x++, o++) {
      const here = deep[o];
      if (!here || (!of[o] && here > one * 1.35)) continue;
      const turn = (((x & 3) * 4 + (y & 3)) * Math.PI) / 64;
      let sum = 0;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          const a = turn + (i * Math.PI) / 4, dx = Math.round(Math.cos(a) * reach[j]), dy = Math.round(Math.sin(a) * reach[j]);
          const x0 = x - dx, x2 = x + dx, y0 = y - dy, y2 = y + dy;
          if (x0 < 0 || x2 < 0 || x0 >= w || x2 >= w || y0 < 0 || y2 < 0 || y0 >= h || y2 >= h) continue;
          const a0 = deep[y0 * w + x0] - here, a2 = deep[y2 * w + x2] - here, d = ((a0 > far ? 0 : a0) + (a2 > far ? 0 : a2)) / 2;
          if (d > 0) sum += Math.min(1, d / full);
        }
      dark[o] = sum / 8;
    }
  }
  yield;
  for (const [from, to] of sun ? [[dark, soft], [lit, glow]] : [[dark, soft]])
    for (let y = 2; y < h - 2; y++) {
      if (y % 40 === 39) yield;
      for (let x = 2, o = y * w + 2; x < w - 2; x++, o++) {
        let sum = 0, n = 0;
        for (let b = -2; b < 2; b++)
          for (let a = -2; a < 2; a++) {
            const q = o + b * w + a;
            if (of[q] !== of[o] || from[q] < 0) continue;
            sum += from[q];
            n++;
          }
        to[o] = n ? sum / n : -1;
      }
    }
  const got = { dark: 0, glow: 0 };
  got.look = !sun ? (x, y) => (got.dark = soft[Math.min(h - 1, y >> 1) * w + Math.min(w - 1, x >> 1)]) : (x, y, own) => {
    const X = Math.min(w - 3.001, Math.max(2, x / c)), Y = Math.min(h - 3.001, Math.max(2, y / c)), i = X | 0, j = Y | 0, u = X - i, v = Y - j;
    // Of the four cells round a dot those of its own part count. At an edge there may be none: then the nearest of the next ones.
    let all = 0, some = 0;
    got.dark = got.glow = 0;
    for (let q = 0; q < 4; q++) {
      const o = (j + (q >> 1)) * w + i + (q & 1), k = (q & 1 ? u : 1 - u) * (q > 1 ? v : 1 - v);
      if (of[o] !== own) continue;
      all += k;
      got.dark += k * soft[o];
      if (glow[o] < 0) continue;
      some += k;
      got.glow += k * glow[o];
    }
    if (some) got.glow /= some;
    if (all) return void (got.dark /= all);
    let least = Infinity;
    for (let b = Math.max(2, j - 2); b < Math.min(h - 2, j + 4); b++)
      for (let a = Math.max(2, i - 2); a < Math.min(w - 2, i + 4); a++) {
        const o = b * w + a, d = (a - X) ** 2 + (b - Y) ** 2;
        if (of[o] !== own || d >= least) continue;
        least = d;
        got.dark = soft[o];
        got.glow = Math.max(0, glow[o]);
      }
  };
  return got;
}

/** From near a cut face has a rim: a fine line along its edge, a little inside, and what lies between is paler. A liquid has small waves instead.
 *  page: whose outline each dot is in; k: dots for each pixel. */
function* rims({ W, H, near, who, front }, page, rgba, { wet, own, k }, clean) {
  const d = clean('rim', Uint8Array, W * H), wide = RIM * k, most = 3 * (wide + 2);
  const less = (o, p, by) => page[p] !== page[o] ? 0 : d[p] + by;
  // How far each dot is from the edge, in thirds of a dot: once from above, once from below.
  for (let y = 0, o = 0; y < H; y++) {
    if (y % 64 === 63) yield;
    for (let x = 0; x < W; x++, o++) d[o] = !who[o] || near[o] !== front ? 0 : Math.min(most, x ? less(o, o - 1, 3) : most, y ? less(o, o - W, 3) : most, x && y ? less(o, o - W - 1, 4) : most, y && x + 1 < W ? less(o, o - W + 1, 4) : most);
  }
  for (let y = H - 1, o = W * H - 1; y >= 0; y--) {
    if (y % 64 === 63) yield;
    for (let x = W - 1; x >= 0; x--, o--) {
      if (!d[o] && !(who[o] && near[o] === front)) continue;
      const m = (d[o] = Math.min(d[o], x + 1 < W ? less(o, o + 1, 3) : most, y + 1 < H ? less(o, o + W, 3) : most, x + 1 < W && y + 1 < H ? less(o, o + W + 1, 4) : most, x && y + 1 < H ? less(o, o + W - 1, 4) : most)) / 3;
      const i = who[o] - 1, p = o * 4;
      if (m > wide + 1.5 && !wet[i]) continue;
      let ink = 0, pale = 0;
      if (wet[i]) {
        const Y = y / k, row = Math.floor(Y / 15), X = (x / k + (row % 2) * 29) % 58;
        if (X < 24) ink = 0.3 * Math.max(0, 1 - Math.abs(Y - row * 15 - 7 - 1.5 * Math.sin(X * 0.52)) / 0.8);
      } else {
        ink = 0.42 * Math.max(0, 1 - Math.abs(m - wide) / (0.6 * k));
        pale = m < wide ? 0.28 : 0;
      }
      for (let c = 0; c < 3; c++) rgba[p + c] += (255 - rgba[p + c]) * pale * (1 - ink) + (own[i][c] - rgba[p + c]) * ink;
    }
  }
}

/** For each part which one it counts as where two meet, for no line runs through one liquid. Liquids of one tone are one, however
 *  many spaces it is drawn in. So are a liquid and a solid of its tone that its vessel is sunk into: the water in a diving bell and the sea. */
const kin = (pieces) => {
  const one = pieces.map((_, i) => i);
  const above = (g) => pieces.filter((q) => isIn(g, q));
  pieces.forEach((g, i) => {
    if (g.shape !== 'fill') return;
    one[i] = pieces.findIndex((q) => q.shape === 'fill' && q.tone === g.tone);
    const vessel = above(g.home), round = vessel.flatMap(above);
    for (const q of round) round.push(...above(q).filter((o) => !round.includes(o)));
    for (const q of round) if (!q.empty && q.tone === g.tone && !vessel.includes(q)) one[pieces.indexOf(q)] = one[i];
  });
  return [0, ...one.map((i) => i + 1)];
};
/** Where the marker runs: round what is lit, but not through one liquid, and not round a single dot. */
const marker = (who, one, pieces) => {
  const on = [false, ...pieces.map((g) => Boolean(g.lit))];
  const ends = (o, p) => on[who[o]] && who[2 * o - p] === who[o]; // more than a dot of it ends between o and p
  return on.some(Boolean) && ((o, p) => one[who[o]] !== one[who[p]] && (ends(o, p) || ends(p, o)));
};
/** Ink where the parts end. turn(o, p): between two dots next to each other, 0 none, 1 a corner, 2 a part ends, 3 the thing ends.
 *  pen(o): its colour there. The edges are softened, so the picture needs no more dots than the screen has. */
function* lines({ W, H }, rgba, { turn, pen, edge, lit, dots }, clean) {
  const ink = clean('ink', Uint8Array, W * H), wide = [0, 1, dots(WIDTHS.part), dots(WIDTHS.whole)];
  const blend = (p, C, a) => {
    const base = rgba[p + 3] / 255, all = a + (1 - a) * base;
    if (!all) return;
    for (let c = 0; c < 3; c++) rgba[p + c] = (C[c] * a + rgba[p + c] * (1 - a) * base) / all;
    rgba[p + 3] = 255 * all;
  };
  for (let y = 0; y + 1 < H; y++) {
    if (y % 64 === 63) yield;
    for (let x = 0, o = y * W; x + 1 < W; x++, o++) {
      const a = turn(o, o + 1), b = turn(o, o + W);
      if (!a && !b) continue;
      const v = Math.min(2, Math.max(a, b));
      if (ink[o] < v) ink[o] = v;
      for (let i = 1; a > 1 && i < wide[a]; i++) if (x + i < W) ink[o + i] = 2;
      for (let i = 1; b > 1 && i < wide[b]; i++) if (y + i < H) ink[o + i * W] = 2;
    }
  }
  if (lit) {
    // What is lit gets a marker line under its ink.
    const R = Math.max(2, dots(WIDTHS.mark)), done = clean('done', Uint8Array, W * H), near = [], C = rgb(NOW);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R + 1) near.push([x, y]);
    for (let y = 0; y + 1 < H; y++) {
      if (y % 64 === 63) yield;
      for (let x = 0, o = y * W; x + 1 < W; x++, o++)
        if (lit(o, o + 1) || lit(o, o + W)) for (const [a, b] of near) if (x + a >= 0 && y + b >= 0 && x + a < W && y + b < H) done[(y + b) * W + x + a] = 1;
    }
    for (let o = 0; o < W * H; o++) if (done[o]) blend(o * 4, C, 1);
  }
  for (let y = 1; y + 1 < H; y++) {
    if (y % 64 === 63) yield;
    for (let x = 1, o = y * W + 1; x + 1 < W; x++, o++) {
      const c = ink[o], l = ink[o - 1], r = ink[o + 1], u = ink[o - W], d = ink[o + W];
      if (!(c | l | r | u | d)) continue;
      const bold = (c === 2 ? 4 : 0) + (l === 2) + (r === 2) + (u === 2) + (d === 2), fine = (c === 1 ? 4 : 0) + (l === 1) + (r === 1) + (u === 1) + (d === 1);
      if (fine) blend(o * 4, pen(o), WIDTHS.edge * Math.min(1, fine / 5));
      if (bold) blend(o * 4, edge(o) ? EDGE : pen(o), Math.min(1, bold / 5));
    }
  }
}

/** A moment in 3D. view: from view.js, in the picture's own dots. quick: a frame of a movement, or the author's small picture.
 *  seen: only who is where, for the names. */
export function* drawing(pieces, given, { look = LOOKS.light, lit = false, quick = false, seen = false, turns } = {}) {
  // From near the edges just beside the picture count too: a rim runs along them.
  const pad = given.times > 1 && !seen && !quick ? (RIM + 1) * Math.ceil(given.dots ?? 1) : 0, view = pad ? wider(given, pad) : given;
  const { W, H, s, x0, y1, eye: [ex, ey, D], floor, times = 1 } = view, N = W * H, one = 1 / D, close = times > 1, thick = SHEET / (2 * Math.round((times - 1) / 2.6) + 1);
  const mesh = yield* solids(pieces, turns ?? ((r) => Math.max(5, Math.min(close ? 90 : 26, Math.round(2.2 * Math.sqrt(r * s))))), close);
  const { clean, leave } = desk();
  try {
    const t = { W, H, close, near: clean('near', Float32Array, N), who: clean('who', Uint8Array, N), paint: clean('paint', Uint8Array, N), face: clean('face', Int8Array, N * 3), front: Math.fround(one) };
    const { near, who, paint, face } = t, { pos, nor, faces, count } = mesh;

    // The cut faces lie in the page itself, so they come from the flat page.
    yield;
    const page = flatWho(pieces, view, clean('page', Uint8Array, N)), front = new Uint8Array(256);
    yield;
    for (const f of faces) if (f.page) front[f.who] = 1;
    for (let o = 0; o < N; o++)
      if (front[page[o]]) {
        near[o] = one;
        who[o] = paint[o] = page[o];
        face[o * 3 + 2] = 127;
      }
    yield;
    const mask = new Uint8Array(W);
    for (const f of faces) {
      if (f.page) continue;
      if (!seen) yield;
      const rows = (g) => {
        const m = new Map();
        const at = ([x, y]) => {
          const k = D / (D - f.z);
          return [(ex + (x - ex) * k - x0) * s, (y1 - ey - (y - ey) * k) * s];
        };
        for (const l of g.loops) spans([l.map(at)], W, H, (r, a, b) => (m.get(r) ?? m.set(r, []).get(r)).push(a, b));
        return m;
      };
      const q = 1 / (D - f.z), and = f.and && rows(f.and), less = f.less.map(rows);
      for (const [r, own] of rows(f.g)) {
        let from = W, to = -1;
        for (let i = 0; i < own.length; i += 2) {
          mask.fill(1, own[i], own[i + 1] + 1);
          from = Math.min(from, own[i]);
          to = Math.max(to, own[i + 1]);
        }
        if (and) {
          const keep = and.get(r) ?? [];
          let last = from;
          for (let i = 0; i < keep.length; i += 2) {
            if (keep[i] > last) mask.fill(0, last, keep[i]);
            last = Math.max(last, keep[i + 1] + 1);
          }
          if (last <= to) mask.fill(0, last, to + 1);
        }
        for (const m of less) for (let i = 0, cut = m.get(r) ?? []; i < cut.length; i += 2) mask.fill(0, cut[i], cut[i + 1] + 1);
        for (let x = from, o = r * W + from; x <= to; x++, o++) {
          if (!mask[x]) continue;
          mask[x] = 0;
          if (q < near[o]) continue;
          near[o] = q;
          who[o] = f.who;
          paint[o] = f.paint;
          face[o * 3] = face[o * 3 + 1] = 0;
          face[o * 3 + 2] = 127;
        }
      }
    }
    yield;
    const X = [0, 0, 0, 0], Y = [0, 0, 0, 0], Q = [0, 0, 0, 0], M = new Float32Array(12);
    for (let k = 0; k < count; k++) {
      if (k % 1500 === 1499) yield;
      const o = k * 12;
      let away = 0;
      for (let i = 0; i < 4; i++) {
        const p = o + i * 3, x = pos[p], y = pos[p + 1], z = pos[p + 2], d = 1 / (D - z), m = d * D;
        if (nor[p] * (ex - x) + nor[p + 1] * (ey - y) + nor[p + 2] * (D - z) <= 0) away++;
        X[i] = (ex + (x - ex) * m - x0) * s;
        Y[i] = (y1 - ey - (y - ey) * m) * s;
        Q[i] = d;
      }
      if (away === 4 || Math.max(...X) < 0 || Math.min(...X) > W || Math.max(...Y) < 0 || Math.min(...Y) > H) continue;
      for (let i = 0; i < 12; i++) M[i] = nor[o + i];
      fill(t, X, Y, Q, M, 0, 1, 2, mesh.who[k], mesh.paint[k]);
      fill(t, X, Y, Q, M, 0, 2, 3, mesh.who[k], mesh.paint[k]);
    }
    // Cracks are closed. Where the page shows a solid part, the eye meets it on the page or before it: what lies behind is seen
    // through a crack. A dot alone among four of one part is one between two facets, and so is an empty dot between two others.
    const patch = (o, from) => {
      who[o] = who[from];
      paint[o] = paint[from];
      near[o] = near[from];
      for (let c = 0; c < 3; c++) face[o * 3 + c] = face[from * 3 + c];
    };
    // One dot between two of another part, and not nearer than they are: the end of a wall, seen from the side, where two others meet.
    const seam = (o, p) => who[o] !== who[o - p] && who[o - p] === who[o + p] && near[o] < 1.01 * near[o - p];
    const one_ = kin(pieces), firm = [false, ...pieces.map((g) => !g.empty && g.shape !== 'spring')], behind = one * 0.9999;
    for (let y = 1; y + 1 < H; y++) {
      if (y % 128 === 127) yield;
      for (let o = y * W + 1, end = o + W - 2; o < end; o++) {
        if (firm[page[o]] && near[o] < behind) {
          const from = [o - 1, o + 1, o - W, o + W].find((q) => who[q] === page[o]);
          if (from !== undefined) patch(o, from);
          else {
            who[o] = paint[o] = page[o];
            near[o] = one;
            face[o * 3] = face[o * 3 + 1] = 0;
            face[o * 3 + 2] = 127;
          }
          continue;
        }
        const own = who[o];
        if (who[o - 1] === own && who[o + 1] === own && who[o - W] === own && who[o + W] === own) continue; // nearly all of them
        const a = one_[who[o - 1]];
        if (a !== one_[own] && a === one_[who[o + 1]] && a === one_[who[o - W]] && a === one_[who[o + W]]) patch(o, o - 1);
        else if (!seen && own && (seam(o, 1) || seam(o, W))) patch(o, seam(o, W) ? o - W : o - 1);
        else if (!seen && own && who[o - 1] && who[o - 1] !== own) {
          // One to three dots with nothing of their own above or below them are a sliver of a wall between two others.
          let n = 1;
          while (n < 4 && who[o + n] === own) n++;
          let alone = n < 4;
          for (let i = -1; i <= n && alone; i++) alone = who[o - W + i] !== own && who[o + W + i] !== own;
          if (alone) for (let i = 0; i < n; i++) patch(o + i, o - 1);
        } else if (!own && ((who[o - 1] && who[o + 1]) || (who[o - W] && who[o + W]))) {
          const near4 = [o - 1, o + 1, o - W, o + W].filter((q) => who[q]);
          patch(o, near4.find((q) => who[q] === page[o]) ?? near4[0]);
        }
      }
    }
    if (seen) return { W, H, who: who.slice(), page: page.slice(), flat: who.map((w, o) => (face[o * 3 + 2] > 125 ? w : 0)) };
    yield;

    let px = 0, py = 0, pz = 0;
    /** Which place a dot shows, on a thing or on the desk; false: none that is near enough. */
    const reach = (x, y, o) => {
      const Xp = x0 + (x + 0.5) / s, Yp = y1 - (y + 0.5) / s, k = who[o] ? one / near[o] : Yp < ey - 0.02 ? (ey - floor) / (ey - Yp) : 6;
      if (k >= 6) return false;
      px = ex + (Xp - ex) * k;
      py = who[o] ? ey + (Yp - ey) * k : floor;
      pz = who[o] ? D - 1 / near[o] : D - D * k;
      return true;
    };

    // What the lamp sees, for the shadows.
    const [SX, SY, SZ] = SUN, side = unit([SZ, 0, -SX]), high = [SY * side[2], SZ * side[0] - SX * side[2], -SY * side[0]];
    const S = quick ? 256 : 640, n = count * 4, U = new Float32Array(n), V = new Float32Array(n), K = new Float32Array(n);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    const widen = (a, b) => {
      if (a < a0) a0 = a;
      if (a > a1) a1 = a;
      if (b < b0) b0 = b;
      if (b > b1) b1 = b;
    };
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      U[i] = x * side[0] + z * side[2];
      V[i] = x * high[0] + y * high[1] + z * high[2];
      K[i] = x * SX + y * SY + z * SZ + 100;
      if (!close) widen(U[i], V[i]);
    }
    // From near only what one sees matters: so the shadows are as fine as the rest.
    if (close) for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) if (reach(x, y, y * W + x)) for (const d of [-0.4, 0.4]) widen(px * side[0] + pz * side[2] + d, px * high[0] + py * high[1] + pz * high[2] + d);
    const m = n ? (S - 8) / Math.max(a1 - a0, b1 - b0) : 1, sun = { W: S, H: S, near: clean('sun', Float32Array, S * S) }, map = sun.near;
    for (let k = 0; k < count; k++) {
      if (k % 1500 === 1499) yield;
      for (let i = 0, o = k * 4; i < 4; i++, o++) {
        X[i] = (U[o] - a0) * m + 4;
        Y[i] = (V[o] - b0) * m + 4;
        Q[i] = K[o];
      }
      fill(sun, X, Y, Q, null, 0, 1, 2);
      fill(sun, X, Y, Q, null, 0, 2, 3);
    }
    for (const f of faces) {
      if (f.less.length || f.and) continue;
      for (const l of f.g.loops)
        for (let i = 1; i + 1 < l.length; i++) {
          [l[0], l[i], l[i + 1]].forEach(([x, y], j) => {
            const { z } = f;
            X[j] = (x * side[0] + z * side[2] - a0) * m + 4;
            Y[j] = (x * high[0] + y * high[1] + z * high[2] - b0) * m + 4;
            Q[j] = x * SX + y * SY + z * SZ + 100;
          });
          fill(sun, X, Y, Q, null, 0, 1, 2);
        }
    }
    yield;
    const soft = 0.13 * m, tap = (c, r, k) => (c < 0 || r < 0 || c >= S || r >= S || map[(r | 0) * S + (c | 0)] < k ? 1 : 0);
    // Nine tries round a place tell whether it is all lit or all dark; else 25, on a grid turned a little, so that a straight edge fades in 25 steps and not in 5.
    const bright = (x, y, z, off) => {
      const a = (x * side[0] + z * side[2] - a0) * m + 4, b = (x * high[0] + y * high[1] + z * high[2] - b0) * m + 4, k = x * SX + y * SY + z * SZ + 100 + off;
      let sum = tap(a, b, k);
      if (quick) return sum;
      for (let i = 0; i < 16; i += 2) sum += tap(a + AROUND[i] * soft, b + AROUND[i + 1] * soft, k);
      if (sum === 9 || sum === 0) return sum / 9;
      sum = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) sum += tap(a + (i + j * 0.2) * soft, b + (j - i * 0.2) * soft, k);
      return sum / 25;
    };

    const rgba = new Uint8ClampedArray(N * 4), tone = pieces.map((g) => LIGHT[g.tone] ?? LIGHT.white), pale = tone.map((c) => c.map((q) => mix(q, 1, 0.4))), hollow = pieces.map((g) => Boolean(g.empty)), shade = rgb(look.shade), { dim } = look;
    const cuts = tone.map(() => 0); // the colour of each part's cut face, once it is known: it is the same all over
    /** How much of the lamp a dot sees, or -1 when it is turned away from it. */
    const sees = (x, y, o) => {
      if (!who[o]) return reach(x, y, o) ? bright(px, py, pz, 0.02) : 1;
      const f = o * 3, nx = UNIT[face[f] + 128], ny = UNIT[face[f + 1] + 128], nz = UNIT[face[f + 2] + 128];
      if (near[o] === t.front || nx * SX + ny * SY + nz * SZ <= 0.02) return -1;
      reach(x, y, o);
      return bright(px + nx * 0.06, py + ny * 0.06, pz + nz * 0.06, 0.06);
    };
    const deep = quick ? { dark: 0, look() {} } : yield* corners(t, view, clean, close && sees);
    /** One row of dots: how much light each gets. */
    const row = (y) => {
      const { near, who, paint, face, front } = t, dots = new Uint32Array(rgba.buffer);
      for (let x = 0, o = y * W; x < W; x++, o++) {
        const w = who[o], cut = near[o] === front, p = o * 4;
        deep.look(x, y, w);
        if (!w) {
          const sun = close ? deep.glow : sees(x, y, o);
          if (sun < 1) {
            rgba[p] = shade[0];
            rgba[p + 1] = shade[1];
            rgba[p + 2] = shade[2];
            rgba[p + 3] = 255 * look.shadow * (1 - sun);
          }
        } else if (cut && cuts[w - 1]) dots[o] = cuts[w - 1];
        else {
          const f = o * 3, T = (hollow[w - 1] ? pale : tone)[paint[o] - 1], nx = UNIT[face[f] + 128], ny = UNIT[face[f + 1] + 128], nz = UNIT[face[f + 2] + 128], dot = nx * SX + ny * SY + nz * SZ;
          let k = 0.56 + 0.12 * ny + 0.12 * nz - (hollow[w - 1] ? 0.06 : 0);
          if (cut) k += 0.42 * dot + 0.08;
          else {
            if (dot > 0.02) k += 0.42 * dot * (close ? deep.glow : sees(x, y, o));
            if (!quick) {
              // The thing is a stack of paper sheets: where the next sheet begins, its edge throws a small shadow, away from the lamp.
              const up_ = (D - 1 / near[o]) / thick + 0.5, part = up_ - Math.floor(up_);
              k -= part * part * (0.05 + 0.34 * Math.max(0, -(nx * SX + ny * SY)));
              if (close && part < 0.3) k += 0.5 * (0.3 - part); // the edge itself catches the light
            }
          }
          if (k < 1) k = 1 - (1 - k) * 0.72;
          const at = Math.min(2047, (k * 1024 + 0.5) | 0);
          rgba[p] = out(T[0] * WARM[at] * dim);
          rgba[p + 1] = out(T[1] * k * dim);
          rgba[p + 2] = out(T[2] * COOL[at] * dim);
          rgba[p + 3] = 255;
          if (cut) cuts[w - 1] = dots[o];
        }
        const d = deep.dark;
        if (!d) continue;
        if (w) {
          const k = 1 - (close ? 0.75 : 1) * CORNERS * d;
          rgba[p] *= k;
          rgba[p + 1] *= k;
          rgba[p + 2] *= k * 0.94 + 0.06;
        } else if (0.3 * d * 255 > rgba[p + 3] * 0.2) {
          for (let c = 0; c < 3; c++) rgba[p + c] = shade[c];
          rgba[p + 3] = Math.min(255, rgba[p + 3] + 0.3 * d * 255);
        }
      }
    };
    for (let y = 0; y < H; y++) {
      if (y % 24 === 23) yield;
      row(y);
    }

    const own = pieces.map((g) => PENS[g.tone] ?? PENS.white);
    if (close && !quick) yield* rims(t, page, rgba, { wet: pieces.map((g) => g.shape === 'fill'), own, k: view.dots ?? 2 }, clean);
    const sheet = (o) => Math.floor((D - 1 / near[o]) / thick + 0.5);
    yield* lines(t, rgba, {
      dots: (px) => Math.max(1, Math.round(px * (quick ? 1 : view.dots ?? 2))),
      turn(o, p) {
        const m = who[o], n = who[p];
        if (!m || !n) return m === n ? 0 : 3;
        // One liquid in two spaces, or one wall round two of them, goes on: then only a corner is a line. A wall of two materials has one.
        const goes = m === n || one_[m] === one_[n] || (hollow[m - 1] && hollow[n - 1]);
        if (!goes || (hollow[m - 1] && paint[o] !== paint[p])) return 2;
        const a = o * 3, b = p * 3, line = m === n ? 1 : 2;
        if (face[a] * face[b] + face[a + 1] * face[b + 1] + face[a + 2] * face[b + 2] < 11000) return line;
        const r = near[o] / near[p];
        if (r > 1.05 || r < 0.952) return line;
        return !quick && near[o] !== near[p] && sheet(o) !== sheet(p) ? 1 : 0;
      },
      pen(o) {
        let q = o;
        for (const i of [o - 1, o + 1, o - W, o + W]) if (!who[q] || (who[i] && near[i] > near[q])) q = i;
        return own[paint[q] - 1] ?? EDGE;
      },
      edge: (o) => !who[o] || !who[o - 1] || !who[o + 1] || !who[o - W] || !who[o + W],
      lit: lit && marker(who, one_, pieces),
    }, clean);
    // Without what was only there for the rims.
    const inner = (a, n) => {
      const cut = new a.constructor(given.W * given.H * n);
      for (let y = 0; y < given.H; y++) cut.set(a.subarray(((y + pad) * W + pad) * n, ((y + pad) * W + pad + given.W) * n), y * given.W * n);
      return cut;
    };
    return { W: given.W, H: given.H, who: inner(who, 1), rgba: pad ? inner(rgba, 4) : rgba };
  } finally {
    leave();
  }
}

/** The same moment as a textbook prints it: the outlines in one ink, the parts in greys, waves in what is liquid. */
export function* printing(pieces, view, { look = LOOKS.light, lit = false } = {}) {
  const { W, H } = view, N = W * H, k = view.dots ?? 2;
  const { clean, leave } = desk();
  try {
    const who = flatWho(pieces, view, clean('page', Uint8Array, N)), rgba = new Uint8ClampedArray(N * 4), ink = rgb(look.ink), paper = rgb(look.paper);
    const solid = [false, ...pieces.map((g) => !g.empty && g.shape !== 'spring')], one = kin(pieces);
    const grey = [null, ...pieces.map((g) => paper.map((c, i) => mix(c, ink[i], (TONES[g.tone] ?? TONES.white)[2])))], wet = [false, ...pieces.map((g) => g.shape === 'fill')];
    yield;
    const step = WIDTHS.wave * k;
    for (let y = 0, o = 0; y < H; y++) {
      if (y % 64 === 63) yield;
      for (let x = 0; x < W; x++, o++) {
        const w = who[o];
        if (!solid[w]) continue;
        const wave = wet[w] ? Math.max(0, 1 - Math.abs(((y + k * 1.1 * Math.sin((x / k) * 0.8)) % step) - step / 2) / (0.75 * k)) : 0;
        for (let c = 0; c < 3; c++) rgba[o * 4 + c] = mix(grey[w][c], ink[c], 0.5 * wave);
        rgba[o * 4 + 3] = 255;
      }
    }
    yield* lines({ W, H }, rgba, {
      dots: (px) => Math.max(1, Math.round(px * k)),
      turn: (o, p) => (one[who[o]] === one[who[p]] || !(solid[who[o]] || solid[who[p]]) ? 0 : who[o] && who[p] ? 2 : 3),
      pen: () => ink,
      edge: () => false,
      lit: lit && marker(who, one, pieces),
    }, clean);
    // A spring is a line that goes to and fro.
    for (const g of pieces) {
      if (g.shape !== 'spring' || g.hidden) continue;
      const [ax, ay] = view.px(g.b[0], g.b[1]), [bx, by] = view.px(g.b[2], g.b[3]);
      stroke({ W, H, rgba }, Array.from({ length: 15 }, (_, i) => [i % 2 ? bx - k : ax + k, mix(ay, by, i / 14)]), 0.6 * k, ink);
    }
    return { W, H, who: who.slice(), rgba };
  } finally {
    leave();
  }
}
/** A line through some points, `half` dots to each side. */
export function stroke({ W, H, rgba }, points, half, C) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy || 1;
    const lo = Math.max(0, Math.floor(Math.min(ax, bx) - half - 1)), hi = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + half + 1));
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - half - 1)); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by) + half + 1)); y++)
      for (let x = lo; x <= hi; x++) {
        const t = Math.min(1, Math.max(0, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / len)), a = Math.min(1, half + 0.5 - Math.hypot(ax + dx * t - x - 0.5, ay + dy * t - y - 0.5));
        if (a <= 0) continue;
        const p = (y * W + x) * 4, base = rgba[p + 3] / 255, all = a + (1 - a) * base;
        for (let c = 0; c < 3; c++) rgba[p + c] = (C[c] * a + rgba[p + c] * (1 - a) * base) / all;
        rgba[p + 3] = 255 * all;
      }
  }
}
