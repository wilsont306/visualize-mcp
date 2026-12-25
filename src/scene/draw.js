// Draws a picture into plain dots: no graphics card, no library. The lesson page, the author's small picture and the tests
// all use this. For every dot it knows whose part is there, how near it is and which way it faces; ink runs where that changes.
import { CORNERS, INK, LAMP, LOOKS, NOW, TONES, WIDTHS } from './look.js';
import { clamp, mix } from './shape.js';
import { isIn, whole } from './model.js';
import { flatWho, spans } from './raster.js';
import { solids, wire, WINDINGS } from './solid.js';
import { wholly, wider } from './view.js';

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Colours are mixed as light adds up, not as a screen counts it. The way back is a table, for every dot asks it.
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const counted = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const OUT = Uint8ClampedArray.from({ length: 2049 }, (_, i) => Math.round(255 * counted(i / 2048)));
const out = (c) => OUT[c >= 1 ? 2048 : (c * 2048) | 0];
// Shade is a little cooler than light. As tables, for every dot asks: of a brightness from 0 to 2, in steps of 1 / 1024.
const [WARM, COOL] = [1.04, 0.86].map((e) => Float32Array.from({ length: 2048 }, (_, i) => (i / 1024) ** e));
const unit = (v) => v.map((q) => q / Math.hypot(...v));
const LIGHT = Object.fromEntries(Object.entries(TONES).map(([k, [c]]) => [k, rgb(c).map((q) => linear(q / 255))]));
const PENS = Object.fromEntries(Object.entries(TONES).map(([k, [, c]]) => [k, rgb(c)]));
const SUN = unit(LAMP);
const [SX, SY, SZ] = SUN;
// The lamp's own picture of the thing, for the shadows: across it, and up it.
const SIDE = unit([SZ, 0, -SX]);
const HIGH = [SY * SIDE[2], SZ * SIDE[0] - SX * SIDE[2], -SY * SIDE[0]];
const EDGE = rgb(INK);
const SHEET = 0.8; // how thick one sheet of the layered paper is: the thing is 10 large. From near each is seen to be several, with edges where they were
const RIM = 5; // how wide the rim of a cut face is from near, in pixels
const SURFACE = 0.6; // how much paler the surface of a liquid is than its cut face: the eye looks down on it, and its far edge stands higher in the picture than the level it has
const DARKER = [0.3, 0.6]; // of a line on the page, light in the dark look: with so much of its depth the thing gets the dark lines of 3D. On the way they are as pale as what lies beside them
const AROUND = [-2.4, -2.4, 0, -2.6, 2.4, -2.4, 2.6, 0, 2.4, 2.4, 0, 2.6, -2.4, 2.4, -2.6, 0]; // eight places round one, for a soft shadow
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
export const draw = (pieces, view, how) => whole(drawing(pieces, view, how));
export const print = (pieces, view, how) => whole(printing(pieces, view, how));

/** One flat three-sided piece into a depth picture. X, Y, Q: place and nearness of its corners; N: which way each faces. */
function fill(t, X, Y, Q, N, a, b, c, who, paint) {
  const { W, H, near, front = -1 } = t;
  const [ax, ay, bx, by, cx, cy] = [X[a], Y[a], X[b], Y[b], X[c], Y[c]];
  const den = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (den > -1e-7 && den < 1e-7) return;
  let lo = Math.min(ax, bx, cx);
  let hi = Math.max(ax, bx, cx);
  let top = Math.min(ay, by, cy);
  let low = Math.max(ay, by, cy);
  lo = lo < 0 ? 0 : Math.ceil(lo - 0.52);
  hi = hi > W ? W - 1 : Math.floor(hi - 0.48);
  top = top < 0 ? 0 : Math.ceil(top - 0.52);
  low = low > H ? H - 1 : Math.floor(low - 0.48);
  if (lo > hi || top > low) return;
  // u and v: how far a dot is on the way to the second and to the third corner.
  const [ub, uc] = [(cy - ay) / den, -(cx - ax) / den];
  const [vb, vc] = [-(by - ay) / den, (bx - ax) / den];
  const [q0, qu, qv] = [Q[a], Q[b] - Q[a], Q[c] - Q[a]];
  // Each side reaches a hair further, so that no crack shows. Each has its own measure: at the end of a long thin facet that of
  // the others would be two dots.
  const eu = -0.02 * (Math.abs(ub) + Math.abs(uc));
  const ev = -0.02 * (Math.abs(vb) + Math.abs(vc));
  const et = 1 + 0.02 * (Math.abs(ub + vb) + Math.abs(uc + vc));
  const { who: whose, face, paint: painted } = t;
  const [ia, ib, ic] = [a * 3, b * 3, c * 3];
  for (let y = top; y <= low; y++) {
    const py = y + 0.5 - ay;
    let u = (lo + 0.5 - ax) * ub + py * uc;
    let v = (lo + 0.5 - ax) * vb + py * vc;
    for (let o = y * W + lo, end = y * W + hi; o <= end; o++, u += ub, v += vb) {
      if (u < eu || v < ev || u + v > et) continue;
      const q = q0 + qu * u + qv * v;
      const had = near[o];
      // Where the surfaces of two parts are the same the later one counts: what is in something else has taken its place there.
      if (had === front ? q <= had * 1.0008 : q <= had + 2e-7 && (q < had - 2e-7 || !whose || (whose[o] === who && painted[o] === paint))) continue;
      near[o] = q;
      if (!whose) continue;
      whose[o] = who;
      painted[o] = paint;
      const p = o * 3;
      const s = 1 - u - v;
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
  const c = 2 * Math.round(times);
  const w = Math.floor(W / c);
  const h = Math.floor(H / c);
  const one = 1 / D;
  const full = 0.03 * one;
  const far = 0.2 * one;
  const reach = [0.065, 0.17].map((r) => (r * s) / (c / 2) / (sun ? 1.6 : 1));
  const cells = (name, Type = Float32Array) => clean(name, Type, w * h);
  const deep = cells('deep');
  const dark = cells('dark');
  const soft = cells('soft');
  const of = cells('of', Uint8Array);
  const lit = sun && cells('lit');
  const glow = sun && cells('glow');
  for (let y = 0; y < h; y++) {
    if (sun && y % 8 === 7) yield;
    const Y = y1 - (c * (y + 0.5)) / s;
    const desk = Y < ey ? (one * (ey - Y)) / (ey - floor) : 0;
    for (let x = 0, o = y * w; x < w; x++, o++) {
      const p = c * (y * W + x);
      of[o] = who[p];
      deep[o] = who[p] ? near[p] : desk;
      if (sun) lit[o] = sun(c * x, c * y, p);
    }
  }
  yield;
  for (let y = 0; y < h; y++) {
    if (y % 16 === 15) yield;
    for (let x = 0, o = y * w; x < w; x++, o++) {
      const here = deep[o];
      if (!here || (!of[o] && here > one * 1.35)) continue;
      const turn = (((x & 3) * 4 + (y & 3)) * Math.PI) / 64;
      let sum = 0;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          const a = turn + (i * Math.PI) / 4;
          const dx = Math.round(Math.cos(a) * reach[j]);
          const dy = Math.round(Math.sin(a) * reach[j]);
          const x0 = x - dx;
          const x2 = x + dx;
          const y0 = y - dy;
          const y2 = y + dy;
          if (x0 < 0 || x2 < 0 || x0 >= w || x2 >= w || y0 < 0 || y2 < 0 || y0 >= h || y2 >= h) continue;
          const a0 = deep[y0 * w + x0] - here;
          const a2 = deep[y2 * w + x2] - here;
          const d = ((a0 > far ? 0 : a0) + (a2 > far ? 0 : a2)) / 2;
          if (d > 0) sum += Math.min(1, d / full);
        }
      dark[o] = sum / 8;
    }
  }
  yield;
  for (const [from, to] of sun ? [[dark, soft], [lit, glow]] : [[dark, soft]])
    for (let y = 2; y < h - 2; y++) {
      if (y % 16 === 15) yield;
      for (let x = 2, o = y * w + 2; x < w - 2; x++, o++) {
        let sum = 0;
        let n = 0;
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
  const cell = (x, y) => (got.dark = soft[Math.min(h - 1, y >> 1) * w + Math.min(w - 1, x >> 1)]);
  const between = (x, y, own) => {
    const X = Math.min(w - 3.001, Math.max(2, x / c));
    const Y = Math.min(h - 3.001, Math.max(2, y / c));
    const i = X | 0;
    const j = Y | 0;
    const u = X - i;
    const v = Y - j;
    // Of the four cells round a dot those of its own part count. At an edge there may be none: then the nearest of the next ones.
    let all = 0;
    let some = 0;
    got.dark = got.glow = 0;
    for (let q = 0; q < 4; q++) {
      const o = (j + (q >> 1)) * w + i + (q & 1);
      const k = (q & 1 ? u : 1 - u) * (q > 1 ? v : 1 - v);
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
        const o = b * w + a;
        const d = (a - X) ** 2 + (b - Y) ** 2;
        if (of[o] !== own || d >= least) continue;
        least = d;
        got.dark = soft[o];
        got.glow = Math.max(0, glow[o]);
      }
  };
  got.look = sun ? between : cell;
  return got;
}

/** From near a cut face has a rim: a fine line along its edge, a little inside, and what lies between is paler. A liquid has small waves instead.
 *  page: whose outline each dot is in; k: dots for each pixel. */
function* rims({ W, H, near, who, front }, page, rgba, { wet, own, k }, clean) {
  const d = clean('rim', Uint8Array, W * H); // how far each dot is from the edge, in thirds of a dot: once from above, once from below
  const wide = RIM * k;
  const most = 3 * (wide + 2);
  const less = (o, p, by) => (page[p] !== page[o] ? 0 : d[p] + by);
  for (let y = 0, o = 0; y < H; y++) {
    if (y % 64 === 63) yield;
    for (let x = 0; x < W; x++, o++) {
      if (!who[o] || near[o] !== front) d[o] = 0;
      else {
        const beside = x ? less(o, o - 1, 3) : most;
        const over = y ? less(o, o - W, 3) : most;
        const left = x && y ? less(o, o - W - 1, 4) : most;
        const right = y && x + 1 < W ? less(o, o - W + 1, 4) : most;
        d[o] = Math.min(most, beside, over, left, right);
      }
    }
  }
  for (let y = H - 1, o = W * H - 1; y >= 0; y--) {
    if (y % 64 === 63) yield;
    for (let x = W - 1; x >= 0; x--, o--) {
      if (!d[o] && !(who[o] && near[o] === front)) continue;
      const beside = x + 1 < W ? less(o, o + 1, 3) : most;
      const under = y + 1 < H ? less(o, o + W, 3) : most;
      const right = x + 1 < W && y + 1 < H ? less(o, o + W + 1, 4) : most;
      const left = x && y + 1 < H ? less(o, o + W - 1, 4) : most;
      const least = Math.min(d[o], beside, under, right, left);
      d[o] = least;
      const m = least / 3;
      const i = who[o] - 1;
      if (m > wide + 1.5 && !wet[i]) continue;
      let ink = 0;
      let pale = 0;
      if (wet[i]) {
        const Y = y / k;
        const row = Math.floor(Y / 15);
        const X = (x / k + (row % 2) * 29) % 58;
        if (X < 24) ink = 0.3 * Math.max(0, 1 - Math.abs(Y - row * 15 - 7 - 1.5 * Math.sin(X * 0.52)) / 0.8);
      } else {
        ink = 0.42 * Math.max(0, 1 - Math.abs(m - wide) / (0.6 * k));
        pale = m < wide ? 0.28 : 0;
      }
      for (let p = o * 4, c = 0; c < 3; c++, p++) rgba[p] += (255 - rgba[p]) * pale * (1 - ink) + (own[i][c] - rgba[p]) * ink;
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
    const vessel = above(g.home);
    const round = vessel.flatMap(above);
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
/** Whose each dot is for the marker: of a liquid that is lit only its cut face, for there its level is read. */
function atCut({ W, H, near, who, front }, pieces, clean) {
  const level = [false, ...pieces.map((g) => g.lit && g.cut && g.shape === 'fill')];
  if (!level.some(Boolean)) return who;
  const out = clean('level', Uint8Array, W * H);
  for (let o = 0; o < W * H; o++) out[o] = level[who[o]] && near[o] !== front ? 0 : who[o];
  return out;
}
/** Lays a colour over the dot at p, as thick as a says, from 0 to 1. */
function over(rgba, p, colour, a) {
  const base = rgba[p + 3] / 255;
  const all = a + (1 - a) * base;
  if (!all) return;
  for (let c = 0; c < 3; c++) rgba[p + c] = (colour[c] * a + rgba[p + c] * (1 - a) * base) / all;
  rgba[p + 3] = 255 * all;
}
/** Where the thing is in a picture, with the lines round it: columns x0 to x1, rows y0 to y1, without the last ones. */
function around({ W, H, s, x0, y1, edge, dots = 2 }) {
  const by = Math.ceil(3 * dots);
  return {
    x0: Math.max(0, Math.floor((edge[0] - x0) * s) - by),
    x1: Math.min(W, Math.ceil((edge[2] - x0) * s) + by),
    y0: Math.max(0, Math.floor((y1 - edge[3]) * s) - by),
    y1: Math.min(H, Math.ceil((y1 - edge[1]) * s) + by),
  };
}
/** Ink where the parts end, in the box where the thing is. turn(o, p): between two dots next to each other, 0 none, 1 a corner, 2 a part
 *  ends, 3 the thing ends. pen(o): its colour there. The edges are softened, so the picture needs no more dots than the screen has. */
function* lines({ W, H }, { x0, x1, y0, y1 }, rgba, { turn, pen, edge, lit, dots }, clean) {
  const ink = clean('ink', Uint8Array, W * H);
  const wide = [0, 1, dots(WIDTHS.part), dots(WIDTHS.whole)];
  const [right, low] = [Math.min(x1, W - 1), Math.min(y1, H - 1)];
  for (let y = y0; y < low; y++) {
    if (y % 64 === 63) yield;
    for (let x = x0, o = y * W + x0; x < right; x++, o++) {
      const a = turn(o, o + 1);
      const b = turn(o, o + W);
      if (!a && !b) continue;
      const v = Math.min(2, Math.max(a, b));
      if (ink[o] < v) ink[o] = v;
      for (let i = 1; a > 1 && i < wide[a]; i++) if (x + i < W) ink[o + i] = 2;
      for (let i = 1; b > 1 && i < wide[b]; i++) if (y + i < H) ink[o + i * W] = 2;
    }
  }
  if (lit) {
    // What is lit gets a marker line under its ink.
    const R = Math.max(2, dots(WIDTHS.mark));
    const done = clean('done', Uint8Array, W * H);
    const near = [];
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R + 1) near.push([x, y]);
    const dab = (x, y) => {
      for (const [a, b] of near) if (x + a >= 0 && y + b >= 0 && x + a < W && y + b < H) done[(y + b) * W + x + a] = 1;
    };
    for (let y = y0; y < low; y++) {
      if (y % 64 === 63) yield;
      for (let x = x0, o = y * W + x0; x < right; x++, o++) if (lit(o, o + 1) || lit(o, o + W)) dab(x, y);
    }
    const colour = rgb(NOW);
    for (let o = 0; o < W * H; o++) if (done[o]) over(rgba, o * 4, colour, 1);
  }
  for (let y = Math.max(1, y0); y < low; y++) {
    if (y % 64 === 63) yield;
    for (let x = Math.max(1, x0), o = y * W + x; x < right; x++, o++) {
      const c = ink[o];
      const l = ink[o - 1];
      const r = ink[o + 1];
      const u = ink[o - W];
      const d = ink[o + W];
      if (!(c | l | r | u | d)) continue;
      const fine = (c === 1 ? 4 : 0) + (l === 1) + (r === 1) + (u === 1) + (d === 1);
      const bold = (c === 2 ? 4 : 0) + (l === 2) + (r === 2) + (u === 2) + (d === 2);
      if (fine) over(rgba, o * 4, pen(o), WIDTHS.edge * Math.min(1, fine / 5));
      if (bold) over(rgba, o * 4, edge(o) ? EDGE : pen(o), Math.min(1, bold / 5));
    }
  }
}

// ---- The depth picture t: for each dot how near it is (1 / its distance from the eye), whose it is, whose colour it has, and which
// way it faces. front: how near the page itself is.
/** The cut faces lie in the page itself, so they come from the flat page. */
function layCut({ W, H, near, who, paint, face, front }, faces, page) {
  const cut = new Uint8Array(256);
  for (const f of faces) if (f.page) cut[f.who] = 1;
  for (let o = 0; o < W * H; o++) {
    if (!cut[page[o]]) continue;
    near[o] = front;
    who[o] = paint[o] = page[o];
    face[o * 3 + 2] = 127;
  }
}
/** The other flat faces: each a piece of the plane at its z, without what is open in it. */
function* layFaces({ W, H, near, who, paint, face }, { s, x0, y1, eye: [ex, ey, D] }, faces, seen) {
  const mask = new Uint8Array(W); // which dots of a row a face has
  /** For each row of dots where the outlines of a part, at that z, begin and end. */
  const rowsOf = (g, z) => {
    const rows = new Map();
    const k = D / (D - z);
    const at = ([x, y]) => [(ex + (x - ex) * k - x0) * s, (y1 - ey - (y - ey) * k) * s];
    for (const l of g.loops) spans([l.map(at)], W, H, (r, a, b) => (rows.get(r) ?? rows.set(r, []).get(r)).push(a, b));
    return rows;
  };
  for (const f of faces) {
    if (f.page) continue;
    if (!seen) yield;
    const q = 1 / (D - f.z);
    const and = f.and && rowsOf(f.and, f.z);
    const less = f.less.map((g) => rowsOf(g, f.z));
    for (const [r, own] of rowsOf(f.g, f.z)) {
      if (!seen && r % 64 === 63) yield;
      let from = W;
      let to = -1;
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
      for (const rows of less) for (let i = 0, cut = rows.get(r) ?? []; i < cut.length; i += 2) mask.fill(0, cut[i], cut[i + 1] + 1);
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
}
/** The walls, with four corners each. */
function* layWalls(t, { s, x0, y1, eye: [ex, ey, D] }, { pos, nor, who, paint, count }, grown) {
  const { W, H } = t;
  const X = [0, 0, 0, 0];
  const Y = [0, 0, 0, 0];
  const Q = [0, 0, 0, 0];
  const M = new Float32Array(12);
  let work = 0; // since the last pause: a wall can cover the whole picture from near, and a dot of it from far
  for (let k = 0; k < count; k++) {
    if (work > PAUSE) {
      yield;
      work = 0;
    }
    work += 500;
    const o = k * 12;
    let away = 0;
    for (let i = 0; i < 4; i++) {
      const p = o + i * 3;
      const x = pos[p];
      const y = pos[p + 1];
      const z = pos[p + 2];
      const d = 1 / (D - z);
      const m = d * D;
      if ((nor[p] * (ex - x) + nor[p + 1] * (ey - y)) * grown + nor[p + 2] * (D - z) <= 0) away++;
      X[i] = (ex + (x - ex) * m - x0) * s;
      Y[i] = (y1 - ey - (y - ey) * m) * s;
      Q[i] = d;
    }
    const [l, r, top, low] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
    if (away === 4 || r < 0 || l > W || low < 0 || top > H) continue;
    work += (Math.min(r, W) - Math.max(l, 0)) * (Math.min(low, H) - Math.max(top, 0));
    for (let i = 0; i < 12; i++) M[i] = nor[o + i];
    fill(t, X, Y, Q, M, 0, 1, 2, who[k], paint[k]);
    fill(t, X, Y, Q, M, 0, 2, 3, who[k], paint[k]);
  }
  yield;
}
/** Closes the cracks between them. Where the page shows a solid part, the eye meets it on the page or before it: what lies behind is
 *  seen through a crack. A dot alone among four of one part is one between two facets, and so is an empty dot between two others. */
function* closeCracks({ W, H, near, who, paint, face, front }, view, pieces, page, one, seen) {
  const patch = (o, from) => {
    who[o] = who[from];
    paint[o] = paint[from];
    near[o] = near[from];
    for (let c = 0; c < 3; c++) face[o * 3 + c] = face[from * 3 + c];
  };
  // One dot between two of another part, and not nearer than they are: the end of a wall, seen from the side, where two others meet.
  const seam = (o, p) => who[o] !== who[o - p] && who[o - p] === who[o + p] && near[o] < 1.01 * near[o - p];
  const firm = [false, ...pieces.map((g) => !g.empty && g.shape !== 'spring')];
  const behind = front * 0.9999;
  const box = around({ W, H, ...view });
  for (let y = Math.max(1, box.y0); y < Math.min(H - 1, box.y1); y++) {
    if (y % 32 === 31) yield;
    for (let o = y * W + Math.max(1, box.x0), end = y * W + Math.min(W - 1, box.x1); o < end; o++) {
      if (firm[page[o]] && near[o] < behind) {
        const from = [o - 1, o + 1, o - W, o + W].find((q) => who[q] === page[o]);
        if (from !== undefined) patch(o, from);
        else {
          who[o] = paint[o] = page[o];
          near[o] = front;
          face[o * 3] = face[o * 3 + 1] = 0;
          face[o * 3 + 2] = 127;
        }
        continue;
      }
      const own = who[o];
      if (who[o - 1] === own && who[o + 1] === own && who[o - W] === own && who[o + W] === own) continue; // nearly all of them
      const a = one[who[o - 1]];
      if (a !== one[own] && a === one[who[o + 1]] && a === one[who[o - W]] && a === one[who[o + W]]) patch(o, o - 1);
      else if (!seen && own && (seam(o, 1) || seam(o, W))) patch(o, seam(o, W) ? o - W : o - 1);
      else if (!seen && own && who[o - 1] && who[o - 1] !== own) {
        // One to three dots with nothing of their own above or below them are a sliver of a wall between two others.
        let n = 1;
        while (n < 4 && who[o + n] === own) n++;
        let alone = n < 4;
        for (let i = -1; i <= n && alone; i++) alone = who[o - W + i] !== own && who[o + W + i] !== own;
        if (alone) for (let i = 0; i < n; i++) patch(o + i, o - 1);
      } else if (!own && ((who[o - 1] && who[o + 1]) || (who[o - W] && who[o + W]))) {
        const beside = [o - 1, o + 1, o - W, o + W].filter((q) => who[q]);
        patch(o, beside.find((q) => who[q] === page[o]) ?? beside[0]);
      }
    }
  }
}

/** What the lamp sees. Gives sees(x, y, o): how much of the lamp a dot gets, from 0 to 1, or -1 when it is turned away from it; and
 *  under(y): where the desk can be in shadow. */
function* lamp({ W, H, close, near, who, face, front }, { s, x0, y1, eye: [ex, ey, D], floor }, { pos, count, faces }, quick, clean) {
  let px = 0;
  let py = 0;
  let pz = 0;
  /** How many times as far away as the page the desk is, at a height in the picture. */
  const further = (Yp) => (Yp < ey - 0.02 ? (ey - floor) / (ey - Yp) : 6);
  /** Finds the place a dot shows, on a thing or on the desk; false: none that is near enough. */
  const reach = (x, y, o) => {
    const Xp = x0 + (x + 0.5) / s;
    const Yp = y1 - (y + 0.5) / s;
    const k = who[o] ? 1 / D / near[o] : further(Yp);
    if (k >= 6) return false;
    px = ex + (Xp - ex) * k;
    py = who[o] ? ey + (Yp - ey) * k : floor;
    pz = who[o] ? D - 1 / near[o] : D - D * k;
    return true;
  };
  // Where the lamp has each place in its own picture (across, and up), and how near it is.
  const across = (x, z) => x * SIDE[0] + z * SIDE[2];
  const up = (x, y, z) => x * HIGH[0] + y * HIGH[1] + z * HIGH[2];
  const nearness = (x, y, z) => x * SX + y * SY + z * SZ + 100;
  let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
  const widen = (a, b) => {
    if (a < a0) a0 = a;
    if (a > a1) a1 = a;
    if (b < b0) b0 = b;
    if (b > b1) b1 = b;
  };
  const n = count * 4;
  const U = new Float32Array(n);
  const V = new Float32Array(n);
  const K = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (i % 8000 === 7999) yield;
    const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    U[i] = across(x, z);
    V[i] = up(x, y, z);
    K[i] = nearness(x, y, z);
    if (!close) widen(U[i], V[i]);
  }
  // From near only what one sees matters: so the shadows are as fine as the rest.
  if (close)
    for (let y = 0; y < H; y += 8) {
      if (y % 128 === 120) yield;
      for (let x = 0; x < W; x += 8) {
        if (!reach(x, y, y * W + x)) continue;
        for (const d of [-0.4, 0.4]) widen(across(px, pz) + d, up(px, py, pz) + d);
      }
    }
  const S = quick ? 256 : 640; // how many dots wide and high its picture is
  const m = n ? (S - 8) / Math.max(a1 - a0, b1 - b0) : 1;
  const map = clean('sun', Float32Array, S * S);
  const sun = { W: S, H: S, near: map };
  const X = [0, 0, 0, 0];
  const Y = [0, 0, 0, 0];
  const Q = [0, 0, 0, 0];
  for (let k = 0; k < count; k++) {
    if (k % 100 === 99) yield;
    for (let i = 0, o = k * 4; i < 4; i++, o++) {
      X[i] = (U[o] - a0) * m + 4;
      Y[i] = (V[o] - b0) * m + 4;
      Q[i] = K[o];
    }
    fill(sun, X, Y, Q, null, 0, 1, 2);
    fill(sun, X, Y, Q, null, 0, 2, 3);
  }
  for (const { g, z, less, and } of faces) {
    if (less.length || and) continue;
    yield;
    for (const l of g.loops)
      for (let i = 1; i + 1 < l.length; i++) {
        if (i % 32 === 31) yield;
        [l[0], l[i], l[i + 1]].forEach(([x, y], j) => {
          X[j] = (across(x, z) - a0) * m + 4;
          Y[j] = (up(x, y, z) - b0) * m + 4;
          Q[j] = nearness(x, y, z);
        });
        fill(sun, X, Y, Q, null, 0, 1, 2);
      }
  }
  yield;
  const soft = 0.13 * m;
  const tap = (c, r, k) => (c < 0 || r < 0 || c >= S || r >= S || map[(r | 0) * S + (c | 0)] < k ? 1 : 0);
  /** How much of it reaches a place. Nine tries round it tell whether it is all lit or all dark; else 25, on a grid turned a little,
   *  so that a straight edge fades in 25 steps and not in 5. */
  const bright = (x, y, z, off) => {
    const a = (across(x, z) - a0) * m + 4;
    const b = (up(x, y, z) - b0) * m + 4;
    const k = nearness(x, y, z) + off;
    let sum = tap(a, b, k);
    if (quick) return sum;
    for (let i = 0; i < 16; i += 2) sum += tap(a + AROUND[i] * soft, b + AROUND[i + 1] * soft, k);
    if (sum === 9 || sum === 0) return sum / 9;
    sum = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) sum += tap(a + (i + j * 0.2) * soft, b + (j - i * 0.2) * soft, k);
    return sum / 25;
  };
  /** From which column of a row up to which the desk can lie in the thing's shadow: beside them the lamp's picture is empty. Along a
   *  row one crosses that picture at an even pace, so the first two columns tell where one comes into it and where one leaves it. */
  const under = (y) => {
    const k = further(y1 - (y + 0.5) / s);
    if (k >= 6) return [W, W];
    const [first, next] = [0.5, 1.5].map((c) => {
      const x = ex + (x0 + c / s - ex) * k;
      return [(across(x, D - D * k) - a0) * m + 4, (up(x, floor, D - D * k) - b0) * m + 4];
    });
    const [a, b] = first.map((q, i) => [-4 * soft, S + 4 * soft].map((end) => (end - q) / (next[i] - q)).sort((p, r) => p - r));
    return [Math.floor(Math.max(0, a[0], b[0])), Math.ceil(Math.min(W, a[1], b[1])) + 1];
  };
  const sees = (x, y, o) => {
    if (!who[o]) return reach(x, y, o) ? bright(px, py, pz, 0.02) : 1;
    const nx = UNIT[face[o * 3] + 128];
    const ny = UNIT[face[o * 3 + 1] + 128];
    const nz = UNIT[face[o * 3 + 2] + 128];
    if (near[o] === front || nx * SX + ny * SY + nz * SZ <= 0.02) return -1;
    reach(x, y, o);
    return bright(px + nx * 0.06, py + ny * 0.06, pz + nz * 0.06, 0.06);
  };
  return { sees, under };
}
/** The colour of every dot: how much light it gets, and what is taken from it in a corner. layered: which parts show the sheets of paper
 *  they are made of; sheet(o): which one a dot is on, and how far along that one's edge. */
function* light(t, pieces, { look, layered, sheet, sees, under, deep }) {
  const { W, H, close, near, who, paint, face, front } = t;
  const rgba = new Uint8ClampedArray(W * H * 4);
  const dots = new Uint32Array(rgba.buffer);
  const tone = pieces.map((g) => LIGHT[g.tone] ?? LIGHT.white);
  const pale = tone.map((c) => c.map((q) => mix(q, 1, 0.4)));
  const hollow = pieces.map((g) => Boolean(g.empty));
  const wet = pieces.map((g) => g.shape === 'fill');
  const airy = tone.map((c) => c.map((q) => mix(q, 1, SURFACE)));
  const shade = rgb(look.shade);
  const { dim, shadow } = look;
  const cuts = tone.map(() => 0); // the colour of each part's cut face, once it is known: it is the same all over
  const onDesk = (x, y, o) => {
    const sun = close ? deep.glow : sees(x, y, o);
    if (sun >= 1) return;
    for (let p = o * 4, c = 0; c < 3; c++, p++) rgba[p] = shade[c];
    rgba[o * 4 + 3] = 255 * shadow * (1 - sun);
  };
  const onThing = (x, y, o, i, cut) => {
    const nx = UNIT[face[o * 3] + 128];
    const ny = UNIT[face[o * 3 + 1] + 128];
    const nz = UNIT[face[o * 3 + 2] + 128];
    const dot = nx * SX + ny * SY + nz * SZ;
    let k = 0.56 + 0.12 * ny + 0.12 * nz - (hollow[i] ? 0.06 : 0);
    if (cut) k += 0.42 * dot + 0.08;
    else {
      if (dot > 0.02) k += 0.42 * dot * (close ? deep.glow : sees(x, y, o));
      if (layered[i]) {
        // The thing is a stack of paper sheets: where the next sheet begins, its edge throws a small shadow, away from the lamp.
        const at = sheet(o);
        const part = at - Math.floor(at);
        k -= part * part * (0.05 + 0.34 * Math.max(0, -(nx * SX + ny * SY)));
        if (close && part < 0.3) k += 0.5 * (0.3 - part); // the edge itself catches the light
      }
    }
    if (k < 1) k = 1 - (1 - k) * 0.72;
    const colour = (hollow[i] ? pale : wet[i] && !cut && ny > 0.9 ? airy : tone)[paint[o] - 1];
    const at = Math.min(2047, (k * 1024 + 0.5) | 0);
    const p = o * 4;
    rgba[p] = out(colour[0] * WARM[at] * dim);
    rgba[p + 1] = out(colour[1] * k * dim);
    rgba[p + 2] = out(colour[2] * COOL[at] * dim);
    rgba[p + 3] = 255;
  };
  const row = (y) => {
    const [from, to] = close ? [0, W] : under(y);
    for (let x = 0, o = y * W; x < W; x++, o++) {
      const w = who[o];
      const cut = near[o] === front;
      const p = o * 4;
      deep.look(x, y, w);
      if (!w) {
        if (x >= from && x < to) onDesk(x, y, o);
      } else if (cut && cuts[w - 1]) dots[o] = cuts[w - 1];
      else {
        onThing(x, y, o, w - 1, cut);
        if (cut) cuts[w - 1] = dots[o];
      }
      const { dark } = deep;
      if (!dark) continue;
      if (w) {
        const k = 1 - (close ? 0.75 : 1) * CORNERS * dark;
        rgba[p] *= k;
        rgba[p + 1] *= k;
        rgba[p + 2] *= k * 0.94 + 0.06;
      } else if (0.3 * dark * 255 > rgba[p + 3] * 0.2) {
        for (let c = 0; c < 3; c++) rgba[p + c] = shade[c];
        rgba[p + 3] = Math.min(255, rgba[p + 3] + 0.3 * dark * 255);
      }
    }
  };
  for (let y = 0; y < H; y++) {
    if (y % 8 === 7) yield;
    row(y);
  }
  return rgba;
}

const facets = (s, most) => (r) => Math.max(5, Math.min(most, Math.round(2.2 * Math.sqrt(r * s))));
/** The depth picture of a mesh. page: whose outline each dot is in; grown: how much of its depth the mesh has. */
function* depths(pieces, { W, H, ...view }, mesh, { page, one, close, seen, grown = 1 }, clean) {
  const N = W * H;
  const t = {
    W,
    H,
    close,
    near: clean('near', Float32Array, N),
    who: clean('who', Uint8Array, N),
    paint: clean('paint', Uint8Array, N),
    face: clean('face', Int8Array, N * 3),
    front: Math.fround(1 / view.eye[2]),
  };
  layCut(t, mesh.faces, page);
  yield;
  yield* layFaces(t, view, mesh.faces, seen);
  yield;
  yield* layWalls(t, view, mesh, grown);
  yield* closeCracks(t, view, pieces, page, one, seen);
  return t;
}
/** The same in colour, with its light, its shadows and its lines. */
function* coloured(t, pieces, view, mesh, { look, lit, quick, page, one, grown = 1 }, clean) {
  const { W, close, near, who, paint, face, front } = t;
  const { eye: [, , D], times = 1 } = view;
  const { sees, under } = yield* lamp(t, view, mesh, quick, clean);
  const deep = quick ? { dark: 0, look() {} } : yield* corners(t, view, clean, close && sees);
  const thick = SHEET / (2 * Math.round((times - 1) / 2.6) + 1);
  const sheet = (o) => (D - 1 / near[o]) / thick + 0.5;
  // A spring is wire, not paper: from near the edges of sheets would look like cracks in it.
  const layered = pieces.map((g) => !quick && !(close && g.shape === 'spring'));
  const rgba = yield* light(t, pieces, { look, layered, sheet, sees, under, deep });
  const own = pieces.map((g) => PENS[g.tone] ?? PENS.white);
  const hollow = pieces.map((g) => Boolean(g.empty));
  const wet = pieces.map((g) => g.shape === 'fill');
  if (close && !quick) yield* rims(t, page, rgba, { wet, own, k: view.dots ?? 2 }, clean);
  // How near a dot is once the thing has all its depth: so a line is where it will be, from the start.
  const full = grown === 1 ? (o) => near[o] : (o) => 1 / (D - (D - 1 / near[o]) / grown);
  yield* lines(t, around(view), rgba, {
    dots: (px) => Math.max(1, Math.round(px * (quick ? 1 : view.dots ?? 2))),
    turn(o, p) {
      const m = who[o];
      const n = who[p];
      if (!m || !n) return m === n ? 0 : 3;
      // One liquid in two spaces, or one wall round two of them, goes on: then only a corner is a line. A wall of two materials has one.
      const goes = m === n || one[m] === one[n] || (hollow[m - 1] && hollow[n - 1]);
      if (!goes || (hollow[m - 1] && paint[o] !== paint[p])) return 2;
      const a = o * 3;
      const b = p * 3;
      const line = m === n && !(wet[m - 1] && (near[o] === front) !== (near[p] === front)) ? 1 : 2; // how high a liquid stands is seen at the cut
      if (face[a] * face[b] + face[a + 1] * face[b + 1] + face[a + 2] * face[b + 2] < 11000) return line;
      if (near[o] === near[p]) return 0;
      const r = full(o) / full(p);
      if (r > 1.05 || r < 0.952) return line;
      return layered[m - 1] && Math.floor(sheet(o)) !== Math.floor(sheet(p)) ? 1 : 0;
    },
    pen(o) {
      let q = o;
      for (const i of [o - 1, o + 1, o - W, o + W]) if (!who[q] || (who[i] && near[i] > near[q])) q = i;
      return own[paint[q] - 1] ?? EDGE;
    },
    edge: (o) => !who[o] || !who[o - 1] || !who[o + 1] || !who[o - W] || !who[o + W],
    lit: lit && marker(atCut(t, pieces, clean), one, pieces),
  }, clean);
  return rgba;
}
/** The same as a textbook prints it: the outlines in one ink, the parts in greys, waves in what is liquid. who: whose each dot is.
 *  Of a thing that grows out of the page also page: whose it was there; body: whose it is in 3D, and start: whose it was at first; before(o):
 *  whether it lies before the page; grown. */
function* printed({ W, H, who, page, body, start, before, grown = 0 }, pieces, view, { look, lit, one }, clean) {
  const k = view.dots ?? 2;
  const rgba = new Uint8ClampedArray(W * H * 4);
  const [ink, paper] = [rgb(look.ink), rgb(look.paper)];
  const pen = ink.map((c, j) => mix(c, EDGE[j], clamp((grown - DARKER[0]) / (DARKER[1] - DARKER[0]), 0, 1)));
  const solid = [false, ...pieces.map((g) => !g.empty && g.shape !== 'spring')];
  const wet = [false, ...pieces.map((g) => g.shape === 'fill')];
  // Of a circle the page shows only what is in the cut: the others begin as bare paper, all of each.
  const grey = [paper, ...pieces.map((g, i) => (solid[i + 1] && !g.turn ? paper.map((c, j) => mix(c, ink[j], (TONES[g.tone] ?? TONES.white)[2])) : paper))];
  yield;
  const step = WIDTHS.wave * k;
  const wave = (x, y) => Math.max(0, 1 - Math.abs(((y + k * 1.1 * Math.sin((x / k) * 0.8)) % step) - step / 2) / (0.75 * k));
  const box = around(view);
  for (let y = box.y0; y < box.y1; y++) {
    if (y % 64 === 63) yield;
    for (let x = box.x0, o = y * W + x; x < box.x1; x++, o++) {
      const w = who[o];
      if (!solid[w] && !body?.[o]) continue; // the bare paper, unless there is something behind it now
      const dark = wet[w] ? 0.5 * wave(x, y) : 0;
      for (let c = 0; c < 3; c++) rgba[o * 4 + c] = mix(grey[w][c], ink[c], dark);
      rgba[o * 4 + 3] = 255;
    }
  }
  const ends = (m, n) => (one[m] === one[n] || !(solid[m] || solid[n]) ? 0 : m && n ? 2 : 3);
  // The outlines on the page stay there, but for what lies before them now; and one goes round what has come out of it. A spring has none.
  const coil = [false, ...pieces.map((g) => g.shape === 'spring')];
  const out = (o, p) => !body[o] !== !body[p] && !coil[body[o] || body[p]] && (body[o] !== start[o] || body[p] !== start[p]);
  const same = (o, p) => who[o] === who[p] && (!body || (body[o] === body[p] && page[o] === page[p])); // nearly everywhere
  yield* lines({ W, H }, box, rgba, {
    dots: (px) => Math.max(1, Math.round(px * k)),
    turn: (o, p) => (same(o, p) ? 0 : body && out(o, p) ? 3 : Math.max(ends(who[o], who[p]), page && !before(o) && !before(p) ? ends(page[o], page[p]) : 0)),
    pen: () => pen,
    edge: () => false,
    lit: lit && marker(who, one, pieces),
  }, clean);
  // Of a spring there is only its wire, as a line.
  for (const g of pieces) {
    if (g.shape !== 'spring' || g.hidden || g.turn) continue; // of a circle the page shows those in the cut, as of all else
    const { at } = wire(g);
    const run = Array.from({ length: 8 * WINDINGS + 1 }, (_, i) => at(i / 8)).map(([x, y, z]) => view.px(x, y, z * grown));
    stroke({ W, H, rgba }, run, 0.6 * k, pen);
  }
  return rgba;
}

/** A moment in 3D. view: from view.js, in the picture's own dots. quick: a frame of a movement, or the author's small picture.
 *  seen: only who is where, for the names. */
export function* drawing(pieces, given, { look = LOOKS.light, lit = false, quick = false, seen = false, turns } = {}) {
  // From near the edges just beside the picture count too: a rim runs along them.
  const pad = given.times > 1 && !seen && !quick ? (RIM + 1) * Math.ceil(given.dots ?? 1) : 0;
  const view = wholly(pad ? wider(given, pad) : given, pieces);
  const { W, H, times = 1 } = view;
  const close = times > 1;
  const mesh = yield* solids(pieces, turns ?? facets(view.s, close ? 90 : 26), close);
  const { clean, leave } = desk();
  try {
    yield;
    const page = flatWho(pieces, view, clean('page', Uint8Array, W * H), true);
    yield;
    const one = kin(pieces);
    const t = yield* depths(pieces, view, mesh, { page, one, close, seen }, clean);
    const { who, face } = t;
    if (seen) return { W, H, who: who.slice(), page: pieces.some((g) => g.rear) ? flatWho(pieces, view) : page.slice(), flat: who.map((w, o) => (face[o * 3 + 2] > 125 ? w : 0)) };
    yield;
    const rgba = yield* coloured(t, pieces, view, mesh, { look, lit, quick, page, one }, clean);
    // Without what was only there for the rims. n: how many numbers a dot has.
    const inner = (all, n) => {
      const kept = new all.constructor(given.W * given.H * n);
      for (let y = 0; y < given.H; y++) {
        const from = ((y + pad) * W + pad) * n;
        kept.set(all.subarray(from, from + given.W * n), y * given.W * n);
      }
      return kept;
    };
    return { W: given.W, H: given.H, who: inner(who, 1), rgba: pad ? inner(rgba, 4) : rgba };
  } finally {
    leave();
  }
}
/** The same moment on the page of a textbook. */
export function* printing(pieces, given, { look = LOOKS.light, lit = false } = {}) {
  const view = wholly(given, pieces);
  const { W, H } = view;
  const { clean, leave } = desk();
  try {
    const who = flatWho(pieces, view, clean('page', Uint8Array, W * H));
    const rgba = yield* printed({ W, H, who }, pieces, view, { look, lit, one: kin(pieces) }, clean);
    return { W, H, who: who.slice(), rgba };
  } finally {
    leave();
  }
}
const PAUSE = 2e5; // so many dots are filled without a pause
const HAIR = 5e-4; // so much of its depth moves nothing yet: with it one sees what of a thing would show with none
/** The change from the page to 3D: one thing, which grows out of the page. Gives at(grown), a frame of it: 0 is the page, 1 a quick
 *  drawing in 3D, and between them the thing has so much of its depth and so much of its colours. at.pieces(grown): the same in pieces. */
export function* growing(pieces, view, { look = LOOKS.light, lit = false } = {}) {
  const { W, H } = view;
  const how = { look, lit, one: kin(pieces) };
  // What is the same in every frame: the walls, and the page they grow from.
  const mesh = yield* solids(pieces, facets(view.s, 26), false);
  const flat = yield* printing(pieces, view, how);
  const page = flat.who;
  const cut = pieces.some((g) => g.rear) ? flatWho(pieces, view, undefined, true) : page;
  let start; // whose each dot is at first
  function* frame(grown) {
    const { clean, leave } = desk();
    try {
      const pos = mesh.pos.slice();
      for (let i = 2; i < pos.length; i += 3) pos[i] *= grown;
      const now = { ...mesh, pos, faces: mesh.faces.map((f) => ({ ...f, z: f.z * grown })) };
      const t = yield* depths(pieces, view, now, { ...how, page: cut, close: false, grown }, clean);
      const { near, front } = t;
      const body = t.who.slice();
      start ??= body;
      const rgba = yield* coloured(t, pieces, view, now, { ...how, quick: true, page, grown }, clean);
      if (grown === 1) return { W, H, who: body, rgba };
      // A section can show what the thing itself hides, or bare paper before a wall. While a dot shows what it would with no depth,
      // its share of the page is the page's own dot: so the change begins there, whatever is drawn.
      const who = body.slice();
      for (let o = 0; o < who.length; o++) if (who[o] === start[o]) who[o] = page[o];
      const print = yield* printed({ W, H, who, page, body, start, before: (o) => near[o] > front, grown }, pieces, view, how, clean);
      for (let p = 0; p < rgba.length; p += 4) {
        const a = print[p + 3] * (1 - grown);
        const b = rgba[p + 3] * grown;
        if (a) for (let c = p; c < p + 3; c++) rgba[c] = (print[c] * a + rgba[c] * b) / (a + b);
        if (a || b) rgba[p + 3] = a + b;
      }
      return { W, H, who: body, rgba };
    } finally {
      leave();
    }
  }
  yield;
  yield* frame(HAIR); // for start; and code that has run once runs faster, so the first frame one sees comes as soon as the next
  return Object.assign((grown) => (grown ? whole(frame(grown)) : flat), { pieces: frame });
}
/** A line through some points, `half` dots to each side. */
export function stroke({ W, H, rgba }, points, half, colour) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const [dx, dy] = [bx - ax, by - ay];
    const len = dx * dx + dy * dy || 1;
    const lo = Math.max(0, Math.floor(Math.min(ax, bx) - half - 1));
    const hi = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + half + 1));
    const top = Math.max(0, Math.floor(Math.min(ay, by) - half - 1));
    const low = Math.min(H - 1, Math.ceil(Math.max(ay, by) + half + 1));
    for (let y = top; y <= low; y++)
      for (let x = lo; x <= hi; x++) {
        const t = Math.min(1, Math.max(0, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / len));
        const a = Math.min(1, half + 0.5 - Math.hypot(ax + dx * t - x - 0.5, ay + dy * t - y - 0.5));
        if (a > 0) over(rgba, (y * W + x) * 4, colour, a);
      }
  }
}

const STEP = 700; // milliseconds from one stage to the next
const SLOW = 160; // where a frame of that takes longer than this, the next stage is there at once
const FRAMES = 14; // so many a movement has, or it gets more time, up to twice as much
/** How long a step moves where a frame of it takes so many milliseconds. 0: the next stage is there at once. */
export const stepTime = (took) => (took > SLOW ? 0 : Math.max(STEP, Math.min(2 * STEP, took * FRAMES)));
