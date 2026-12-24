// Draws a picture into plain dots: no graphics card, no library. The lesson page, the author's small picture and the tests
// all use this. For every dot it knows whose part is there, how near it is and which way it faces; ink runs where that changes.
import { CORNERS, INK, LAMP, LOOKS, NOW, TONES, WIDTHS } from './look.js';
import { mix } from './shape.js';
import { flatWho, spans } from './raster.js';
import { solids } from './solid.js';

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const OUT = new Uint8ClampedArray(2049).map((_, i) => Math.round(255 * (i / 2048 <= 0.0031308 ? (i / 2048) * 12.92 : 1.055 * (i / 2048) ** (1 / 2.4) - 0.055)));
const out = (c) => OUT[c >= 1 ? 2048 : (c * 2048) | 0];
const unit = (v) => v.map((q) => q / Math.hypot(...v));
const LIGHT = Object.fromEntries(Object.entries(TONES).map(([k, [c]]) => [k, rgb(c).map((q) => linear(q / 255))]));
const PENS = Object.fromEntries(Object.entries(TONES).map(([k, [, c]]) => [k, rgb(c)]));
const SUN = unit(LAMP);
const EDGE = rgb(INK);
const SHEET = 0.8; // how thick one sheet of the layered paper is: the thing is 10 large
const AROUND = [[-2.4, -2.4], [0, -2.6], [2.4, -2.4], [2.6, 0], [2.4, 2.4], [0, 2.6], [-2.4, 2.4], [-2.6, 0]];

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
  const { W, H, near, front = -1 } = t;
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
  const eu = -0.02 * (Math.abs(ub) + Math.abs(uc)), ev = -0.02 * (Math.abs(vb) + Math.abs(vc)), et = 1 - eu - ev;
  const whoT = t.who, face = t.face, paintT = t.paint, ia = a * 3, ib = b * 3, ic = c * 3;
  for (let y = top; y <= low; y++) {
    const py = y + 0.5 - ay;
    let u = (lo + 0.5 - ax) * ub + py * uc, v = (lo + 0.5 - ax) * vb + py * vc;
    for (let o = y * W + lo, end = y * W + hi; o <= end; o++, u += ub, v += vb) {
      if (u < eu || v < ev || u + v > et) continue;
      const q = q0 + qu * u + qv * v, had = near[o];
      if (q <= (had === front ? had * 1.0008 : had + 2e-7)) continue;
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
 *  face 1 / distance runs in a straight line over the picture; a dot deeper than the middle of two dots on either side is in a corner. */
function* corners({ W, H, near, who }, { s, eye: [, ey, D], y1, floor }, clean) {
  const w = W >> 1, h = H >> 1, one = 1 / D, reach = [0.065 * s, 0.17 * s], full = 0.03 * one, far = 0.2 * one;
  const deep = clean('deep', Float32Array, w * h), dark = clean('dark', Float32Array, w * h), soft = clean('soft', Float32Array, w * h);
  for (let y = 0; y < h; y++) {
    const Y = y1 - (2 * y + 1) / s, desk = Y < ey ? (one * (ey - Y)) / (ey - floor) : 0;
    for (let x = 0, o = y * w; x < w; x++, o++) {
      const p = 2 * (y * W + x);
      deep[o] = who[p] ? near[p] : desk;
    }
  }
  yield;
  for (let y = 0; y < h; y++) {
    if (y % 40 === 39) yield;
    for (let x = 0, o = y * w; x < w; x++, o++) {
      const here = deep[o];
      if (!here || (!who[2 * (y * W + x)] && here > one * 1.35)) continue;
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
  for (let y = 2; y < h - 2; y++) {
    if (y % 40 === 39) yield;
    for (let x = 2, o = y * w + 2; x < w - 2; x++, o++) {
      const own = who[2 * (y * W + x)];
      let sum = 0, n = 0;
      for (let b = -2; b < 2; b++)
        for (let a = -2; a < 2; a++) {
          if (who[2 * ((y + b) * W + x + a)] !== own) continue;
          sum += dark[o + b * w + a];
          n++;
        }
      soft[o] = sum / n;
    }
  }
  return (x, y) => soft[Math.min(h - 1, y >> 1) * w + Math.min(w - 1, x >> 1)];
}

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
export function* drawing(pieces, view, { look = LOOKS.light, lit = false, quick = false, seen = false, turns, mesh = solids(pieces, turns ?? ((r) => Math.max(5, Math.min(26, Math.round(2.2 * Math.sqrt(r * view.s)))))) } = {}) {
  const { W, H, s, x0, y1, eye: [ex, ey, D], floor } = view, N = W * H, one = 1 / D;
  const { clean, leave } = desk();
  try {
    const t = { W, H, near: clean('near', Float32Array, N), who: clean('who', Uint8Array, N), paint: clean('paint', Uint8Array, N), face: clean('face', Int8Array, N * 3), front: Math.fround(one) };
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
        for (let c = 0; c < 3; c++) M[i * 3 + c] = nor[p + c];
        if (nor[p] * (ex - x) + nor[p + 1] * (ey - y) + nor[p + 2] * (D - z) <= 0) away++;
        X[i] = (ex + (x - ex) * m - x0) * s;
        Y[i] = (y1 - ey - (y - ey) * m) * s;
        Q[i] = d;
      }
      if (away === 4) continue;
      fill(t, X, Y, Q, M, 0, 1, 2, mesh.who[k], mesh.paint[k]);
      fill(t, X, Y, Q, M, 0, 2, 3, mesh.who[k], mesh.paint[k]);
    }
    // A dot alone among four of one part is a crack between two facets: it is closed.
    for (let y = 1; y + 1 < H; y++) {
      if (y % 128 === 127) yield;
      for (let o = y * W + 1, end = o + W - 2; o < end; o++) {
        const a = who[o - 1];
        if (a === who[o] || a !== who[o + 1] || a !== who[o - W] || a !== who[o + W]) continue;
        who[o] = a;
        paint[o] = paint[o - 1];
        near[o] = near[o - 1];
        for (let c = 0; c < 3; c++) face[o * 3 + c] = face[o * 3 - 3 + c];
      }
    }
    if (seen) return { W, H, who: who.slice(), page: page.slice(), flat: who.map((w, o) => (face[o * 3 + 2] > 125 ? w : 0)) };
    yield;

    // What the lamp sees, for the shadows.
    const [SX, SY, SZ] = SUN, side = unit([SZ, 0, -SX]), high = [SY * side[2], SZ * side[0] - SX * side[2], -SY * side[0]];
    const S = quick ? 256 : 640, n = count * 4, U = new Float32Array(n), V = new Float32Array(n), K = new Float32Array(n);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      U[i] = x * side[0] + z * side[2];
      V[i] = x * high[0] + y * high[1] + z * high[2];
      K[i] = x * SX + y * SY + z * SZ + 100;
      if (U[i] < a0) a0 = U[i];
      if (U[i] > a1) a1 = U[i];
      if (V[i] < b0) b0 = V[i];
      if (V[i] > b1) b1 = V[i];
    }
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
      for (const [i, j] of AROUND) sum += tap(a + i * soft, b + j * soft, k);
      if (sum === 9 || sum === 0) return sum / 9;
      sum = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) sum += tap(a + (i + j * 0.2) * soft, b + (j - i * 0.2) * soft, k);
      return sum / 25;
    };

    const rgba = new Uint8ClampedArray(N * 4), tone = pieces.map((g) => LIGHT[g.tone] ?? LIGHT.white), pale = tone.map((c) => c.map((q) => mix(q, 1, 0.4))), hollow = pieces.map((g) => Boolean(g.empty)), shade = rgb(look.shade);
    const dim = look.dim;
    for (let y = 0, o = 0; y < H; y++) {
      if (y % 24 === 23) yield;
      const Yp = y1 - (y + 0.5) / s;
      for (let x = 0; x < W; x++, o++) {
        const Xp = x0 + (x + 0.5) / s, p = o * 4;
        if (!who[o]) {
          if (Yp >= ey - 0.02) continue;
          const k = (ey - floor) / (ey - Yp);
          const lit_ = k < 6 ? bright(ex + (Xp - ex) * k, floor, D - D * k, 0.02) : 1;
          if (lit_ === 1) continue;
          rgba[p] = shade[0];
          rgba[p + 1] = shade[1];
          rgba[p + 2] = shade[2];
          rgba[p + 3] = 255 * look.shadow * (1 - lit_);
          continue;
        }
        const f = o * 3, T = (hollow[who[o] - 1] ? pale : tone)[paint[o] - 1], nx = face[f] / 127, ny = face[f + 1] / 127, nz = face[f + 2] / 127, dot = nx * SX + ny * SY + nz * SZ;
        const cut = near[o] === t.front, wz = cut ? 1 : one / near[o];
        let k = 0.56 + 0.12 * ny + 0.12 * nz - (hollow[who[o] - 1] ? 0.06 : 0);
        if (cut) k += 0.42 * dot + 0.08;
        else if (dot > 0.02) k += 0.42 * dot * bright(ex + (Xp - ex) * wz + nx * 0.06, ey + (Yp - ey) * wz + ny * 0.06, D - 1 / near[o] + nz * 0.06, 0.06);
        if (!cut && !quick) {
          // The thing is a stack of paper sheets: where the next sheet begins, its edge throws a small shadow, away from the lamp.
          const up_ = (D - 1 / near[o]) / SHEET + 0.5, part = up_ - Math.floor(up_);
          k -= part * part * (0.05 + 0.34 * Math.max(0, -(nx * SX + ny * SY)));
        }
        if (k < 1) k = 1 - (1 - k) * 0.72;
        rgba[p] = out(T[0] * k ** 1.04 * dim);
        rgba[p + 1] = out(T[1] * k * dim);
        rgba[p + 2] = out(T[2] * k ** 0.86 * dim);
        rgba[p + 3] = 255;
      }
    }
    if (!quick) {
      const deep = yield* corners(t, view, clean);
      for (let y = 0, o = 0; y < H; y++) {
        if (y % 64 === 63) yield;
        for (let x = 0; x < W; x++, o++) {
          const d = deep(x, y);
          if (!d) continue;
          const p = o * 4;
          if (who[o]) {
            const k = 1 - CORNERS * d;
            rgba[p] *= k;
            rgba[p + 1] *= k;
            rgba[p + 2] *= k * 0.94 + 0.06;
          } else if (0.3 * d * 255 > rgba[p + 3] * 0.2) {
            for (let c = 0; c < 3; c++) rgba[p + c] = shade[c];
            rgba[p + 3] = Math.min(255, rgba[p + 3] + 0.3 * d * 255);
          }
        }
      }
    }

    const own = pieces.map((g) => PENS[g.tone] ?? PENS.white), on = [false, ...pieces.map((g) => g.lit)];
    const sheet = (o) => Math.floor((D - 1 / near[o]) / SHEET + 0.5);
    yield* lines(t, rgba, {
      dots: (px) => Math.max(1, Math.round(px * (quick ? 1 : view.dots ?? 2))),
      turn(o, p) {
        if (who[o] !== who[p]) return who[o] && who[p] ? 2 : 3;
        if (!who[o]) return 0;
        const a = o * 3, b = p * 3;
        if (face[a] * face[b] + face[a + 1] * face[b + 1] + face[a + 2] * face[b + 2] < 11000) return 1;
        const r = near[o] / near[p];
        if (r > 1.05 || r < 0.952) return 1;
        return !quick && SHEET && near[o] !== near[p] && sheet(o) !== sheet(p) ? 1 : 0;
      },
      pen(o) {
        let q = o;
        for (const i of [o - 1, o + 1, o - W, o + W]) if (!who[q] || (who[i] && near[i] > near[q])) q = i;
        return own[paint[q] - 1] ?? EDGE;
      },
      edge: (o) => !who[o] || !who[o - 1] || !who[o + 1] || !who[o - W] || !who[o + W],
      lit: lit && on.some(Boolean) && ((o, p) => who[o] !== who[p] && (on[who[o]] || on[who[p]])),
    }, clean);
    return { W, H, who: who.slice(), rgba };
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
    const solid = [false, ...pieces.map((g) => !g.empty && g.shape !== 'spring')], on = [false, ...pieces.map((g) => g.lit)];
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
      turn: (o, p) => (who[o] === who[p] || !(solid[who[o]] || solid[who[p]]) ? 0 : who[o] && who[p] ? 2 : 3),
      pen: () => ink,
      edge: () => false,
      lit: lit && on.some(Boolean) && ((o, p) => who[o] !== who[p] && (on[who[o]] || on[who[p]])),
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
