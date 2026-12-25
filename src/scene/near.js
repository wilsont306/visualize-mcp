// Going near a part: whose name each piece goes by, where to stand to see a part well, and the names there. The eye never
// moves, so near is a piece of the same picture, larger. The page and the check both use this.
import { BEND, CELL, cells, cross, spots } from './names.js';
import { inked, present } from './model.js';
import { bounds, clamp, mix, pointAlong } from './shape.js';
import { close } from './view.js';

const TIMES = [2, 6]; // how much larger things get
const LESS = 1.7; // a thing that can be seen whole at this size is not cut off to be seen at twice its size
const MOST = [6, 90]; // names near, besides that of the part itself: at most, and one for each so many pixels of width
const ENOUGH = [3, 14]; // in how many places a thing must show for its name: a small one, and another part
const GAP = 6; // between two names, and to the edge
const LINES = [26, 44, 70, 104]; // how far beside its part a name can stand,
const STEPS = [0, -28, 28, -56, 56]; // and how much higher or lower

/** Whether one part looks just like another, wherever they are. A fill never does: it looks like what it is in. */
const like = (p, q) =>
  ['shape', 'tone', 'size', 'wide', 'deep', 'round', 'sides'].every((f) => String(p[f]) === String(q[f])) &&
  [p, q].map(({ back }) => String(Array.isArray(back) && back)).every((bent, _, [first]) => bent === first) && // one number is only where it is
  Boolean(p.size || p.wide || (p.points?.length === q.points?.length && p.points?.every((a, i) => a.every((v, k) => Math.abs(v - p.points[0][k] - q.points[i][k] + q.points[0][k]) < 1e-6))));
/** Of each piece the part whose name it goes by, { p: that part, g: the piece itself }, or null. The name is its own, or that
 *  of a part just like it, or that of what it is a piece of. A room with something in it that has a name, and what stands there
 *  beside it, are no pieces of what the room is in. small: small names count too. */
function known(m, n, small = false) {
  const { parts } = m.scene;
  const by = new Map(parts.map((p) => [p.id, p]));
  const has = (p) => p.name || (small && p.small);
  const named = (p) => (has(p) ? p : !p.empty && parts.find((q) => has(q) && like(p, q)));
  const pieces = m.at(n);
  const room = (g) => g.empty && pieces.some((o) => o.home === g && o.shape !== 'fill' && named(by.get(o.id)));
  return pieces.map((piece) => {
    if (!present(piece)) return null;
    for (let g = piece; g; g = g.home) {
      const p = named(by.get(g.id));
      if (p) return { p, g };
      if (room(g) || (g.home && room(g.home) && g.shape !== 'fill')) return null;
    }
    return null;
  });
}

/** Whether a piece is the thing g itself, or something in it. */
const within = (o, g) => o === g || Boolean(o.home && within(o.home, g));
/** Which pieces are seen as the thing g itself: it and what goes by its name, and of a space the liquid in it. whose: from known(). */
export const itself = (pieces, whose, g) => pieces.map((o, i) => whose[i]?.g === g || Boolean(g.empty && o.home === g && o.shape === 'fill'));
/** Where some of the pieces show (is: by their place in the list): mine, whose dots these are, and out, places well inside, rather on
 *  the thing itself than on something in it. An arrow or a mere line is no dots: it shows along its run. */
function showing(pieces, s, v, is) {
  const mine = new Uint8Array(256);
  pieces.forEach((_, i) => (mine[i + 1] = is(i) ? 1 : 0));
  const deep = (g) => (g.home && is(pieces.indexOf(g.home)) ? 1 + deep(g.home) : 0);
  const { out } = spots(mine, s.solid, s.W, s.H, 0.4);
  for (const q of out) q[2] -= 5 * deep(pieces[s.solid[Math.floor(q[1] / CELL) * s.W + Math.floor(q[0] / CELL)] - 1]);
  const run = pieces.find((g, i) => is(i) && inked(g))?.run.map(([x, y]) => v.px(x, y));
  return { mine, out: run ? Array.from({ length: 39 }, (_, i) => [...pointAlong(run, (i + 1) / 40), 1]) : out };
}
/** What going near needs to know of the whole picture after n stages, so that a press doesn't wait for it: s, the picture in cells; whose
 *  and small, from known() without and with small names; and of each piece how many cells show it and the box round them. */
export function survey(m, n, s) {
  const size = new Uint32Array(256);
  const boxes = m.at(n).map(() => [Infinity, Infinity, -1, -1]);
  for (let y = 0, o = 0; y < s.H; y++)
    for (let x = 0; x < s.W; x++, o++) {
      const k = s.solid[o];
      if (!k) continue;
      size[k]++;
      const b = boxes[k - 1];
      if (x < b[0]) b[0] = x;
      if (y < b[1]) b[1] = y;
      if (x > b[2]) b[2] = x;
      b[3] = y;
    }
  return { s, whose: known(m, n), small: known(m, n, true), size, boxes };
}
/** The box round what is seen of a thing and of what is in it, in pixels: [left, top, right, bottom]. */
function extent(pieces, g, boxes, v) {
  const seen = pieces.flatMap((o, i) => (boxes[i][2] >= 0 && within(o, g) ? [boxes[i]] : []));
  if (!seen.length) return bounds((g.run ? [g.run] : g.loops).map((l) => l.map(([x, y]) => v.px(x, y))));
  return [0, 1, 2, 3].map((k) => (k < 2 ? Math.min(...seen.map((b) => b[k])) : Math.max(...seen.map((b) => b[k])) + 1) * CELL);
}
/** Adds up what the cells are worth, once, so that the sum of any box, in pixels, takes four looks. worth(k, o): that of the cell o, with the number k in it. */
function adding(s, worth) {
  const row = s.W + 1;
  const sum = new Float32Array(row * (s.H + 1));
  for (let y = 0, o = 0; y < s.H; y++) for (let x = 0, line = 0; x < s.W; x++, o++) sum[(y + 1) * row + x + 1] = sum[y * row + x + 1] + (line += worth(s.solid[o], o));
  return (box) => {
    const [a, b, c, d] = box.map((q, i) => clamp(Math.round(q / CELL), 0, i % 2 ? s.H : s.W));
    return sum[d * row + c] - sum[b * row + c] - sum[d * row + a] + sum[b * row + a];
  };
}
/** Where to stand to see a thing: as near as it fits into the room for it in the box. it: from known(); far: from survey().
 *  rooms: some of [left, top, right, bottom]; the one where the thing gets largest is taken. Of what is too large to be seen whole one sees as
 *  much as can be, and most where there is most to see: rather an end of it than a plain piece from its middle.
 *  at: a place that has to stay in view, if a place was pressed and not a name. whole: it fits. */
export function stand(m, n, it, far, v, rooms, at) {
  const pieces = m.at(n);
  const b = extent(pieces, it.g, far.boxes, v);
  const wide = (r, k) => r[k + 2] - r[k];
  const fit = (r) => Math.min(...[0, 1].map((k) => wide(r, k) / Math.max(1, wide(b, k))));
  const room = rooms.reduce((a, r) => (fit(r) > fit(a) ? r : a));
  const whole = fit(room) >= LESS;
  const times = whole ? Math.min(fit(room), TIMES[1]) : TIMES[0];
  const half = [0, 1].map((k) => wide(room, k) / 2 / times);
  const mid = [0, 1].map((k) => (b[k] + b[k + 2]) / 2);
  let best = mid; // where the middle of the room comes
  if (!whole) {
    const { solid, W } = far.s;
    const own = itself(pieces, far.small, it.g);
    const all = own.reduce((sum, is, i) => sum + (is ? far.size[i + 1] : 0), 0);
    // Most of the thing counts first, with a little for what else there is round it; and then its edges, where one piece of it ends.
    const much = adding(far.s, (k) => k && (own[k - 1] ? 1 / all : (0.05 * CELL * CELL) / half[0] / half[1]));
    const ends = (o, q) => q < solid.length && solid[q] !== solid[o] && (own[solid[q] - 1] || own[solid[o] - 1]);
    const edges = adding(far.s, (k, o) => (ends(o, o + 1) || ends(o, o + W) ? 1 : 0));
    /** What is too long is tried up to its ends, what fits not far from its middle; and always so that the pressed place is in view. */
    const middles = (k) => {
      const over = Math.max(mid[k] - b[k] - half[k] * 0.9, (half[k] - mid[k] + b[k]) * 0.4);
      const tries = Array.from({ length: 9 }, (_, i) => mid[k] + over * (i / 4 - 1)).filter((c) => !at || Math.abs(c - at[k]) < half[k] * 0.8);
      return tries.length ? tries : [clamp(at[k], mid[k] - over, mid[k] + over)];
    };
    const rim = (v.W - room[2]) / times; // one sees a little more than the room, on every side
    const seen = middles(1).flatMap((y) => middles(0).map((x) => ({ x, y, box: [x - half[0] - rim, y - half[1] - rim, x + half[0] + rim, y + half[1] + rim] })));
    const most = Math.max(1, ...seen.map((q) => edges(q.box)));
    // Not far from the middle of the thing, above all where it fits.
    const off = (c, k) => ((wide(b, k) > 2 * half[k] ? 0.02 : 0.05) * Math.abs(c - mid[k])) / half[k];
    const worth = seen.map(({ x, y, box }) => much(box) + (0.5 * edges(box)) / most - off(x, 0) - off(y, 1));
    const place = seen[worth.indexOf(Math.max(...worth))];
    best = [place.x, place.y];
  }
  return { x: best[0] - half[0] - room[0] / times, y: best[1] - half[1] - room[1] / times, times, whole };
}

/** How far a place is from a line with corners. */
const apart = ([x, y], run) =>
  Math.min(
    ...run.slice(1).map(([c, d], i) => {
      const [a, b] = run[i];
      const t = clamp(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), 0, 1);
      return Math.hypot(mix(a, c, t) - x, mix(b, d, t) - y);
    }),
  );
/** Whether a place lies on a line, or so close to it that it looks like it. */
const beside = (q, ...run) => apart(q, run) < 2.5 * GAP;
/** What a press at a place in the box means: { p, g } from known(), or null. s: the picture in cells; who: whose they are, on the page or in 3D;
 *  reach: how many cells beside a part still count. names: where their lines end, { tip, it }: a press on the very spot means what the name
 *  stands for, whatever else is there. An arrow or a line is thin and lies on top: it counts beside it too, but there what lies right under the place comes first. */
export function pressed(s, who, whose, at, reach, names = []) {
  const off = ({ tip }) => (tip ? Math.hypot(tip[0] - at[0], tip[1] - at[1]) : Infinity);
  const [name] = names.filter((q) => off(q) <= 2 * reach).sort((a, b) => off(a) - off(b));
  if (name) return name.it;
  let best = null;
  let least = Infinity;
  const [c, r] = at.map((q) => Math.floor(q / CELL));
  for (let j = Math.max(0, r - reach); j <= Math.min(s.H - 1, r + reach); j++)
    for (let i = Math.max(0, c - reach); i <= Math.min(s.W - 1, c + reach); i++) {
      const it = whose[who[j * s.W + i] - 1];
      const d = (i - c) ** 2 + (j - r) ** 2;
      if (it && d < least) [least, best] = [d, it];
    }
  const runs = s.pieces.flatMap((g, i) => (inked(g) && !g.hidden ? [whose[i]] : []));
  s.arrows.forEach(({ run }, i) => {
    if (runs[i] && apart(at, run) < CELL * (least ? reach + 1 : 3)) best = runs[i];
  });
  return best;
}
/** The line from the slip to the thing: from its side when the thing is beside it, else straight up. slip: [left, top, right, bottom]. */
const told = ([a, b, c, d], [x, y]) => (x > c + 2 * GAP ? [c, clamp(y, b + 16, d - 16)] : [clamp(x, a + 16, c - 16), b]);
/** The names near a thing: the small ones in it, then what else is in view. Each stands beside its part, where it hides little.
 *  it: from known(). to: from stand(). slip, back: what covers the picture, as [left, top, right, bottom]. sizes(p): how wide and high
 *  a name is. far: from survey(). Goes on in short stretches.
 *  Gives the names (it: what each stands for, as from known()), the line from the slip to the thing (from, tip), and what lies where (v, s, whose). */
export function* nearby(m, n, it, to, { view, slip, back, sizes, far = { whose: known(m, n), small: known(m, n, true) } }) {
  const v = close(view, to);
  const pieces = m.at(n);
  const s = yield* cells(pieces, v);
  yield;
  const whose = far.small;
  const outside = ([x, y]) => x < GAP * 2 || y < GAP * 2 || x > v.W - GAP * 2 || y > v.H - GAP * 2;
  const under = ([x, y], [a, b, c, d]) => x > a - GAP && x < c + GAP && y > b - GAP && y < d + GAP;
  const boxes = [slip, back.map((q, i) => (i < 2 ? q - GAP : q + GAP))]; // for a finger the button reaches a little beyond its edge
  const clear = (q) => !outside(q) && !boxes.some((t) => under(q, t));
  const by = (q) => s.arrows.some(({ run }) => beside(q, ...run));
  /** Where a thing shows, and out: where its name can point. Beside an arrow a dot would seem to be on that, and a press there is one on the arrow. */
  const places = (is) => {
    const all = showing(pieces, s, v, is).out.filter(clear);
    const free = pieces.some((g, i) => inked(g) && is(i)) ? [] : all.filter((q) => !by(q));
    return { all, out: free.length ? free : all };
  };
  const own = itself(pieces, whose, it.g);
  const self = showing(pieces, s, v, (i) => own[i]);
  // The line from the slip goes to a place that is near and well inside, and over as little else as possible. The liquid in a
  // space is a place too, but has mostly a name of its own: where enough of the space itself shows, that is better.
  const cell = ([x, y]) => Math.floor(y / CELL) * s.W + Math.floor(x / CELL);
  const at = (q) => whose[s.solid[cell(q)] - 1];
  // Of several alike that are all in view any will do, and of holes the one next to a slip that stands beside them.
  const any = !to.whole || (it.g.empty && slip[2] < v.W / 2);
  const same = (o) => o?.g === it.g || (any && o?.p === it.p);
  const other = (q) => at(q) && !same(at(q)) && !within(it.g, at(q).g);
  // What stands in a space leaves only strips of it: a place with much of the space round it shows it better than one at the corner of a pin.
  const around = it.g.empty ? adding(s, (k) => (own[k - 1] || same(whose[k - 1]) ? 1 : 0)) : () => 0;
  const long = (q) => {
    const [x, y] = told(slip, q);
    let over = 1;
    for (let t = 0.05; t < 1; t += 0.05) if (other([mix(x, q[0], t), mix(y, q[1], t)])) over += 0.1;
    return over * Math.hypot(q[0] - x, q[1] - y) - Math.min(q[2], 5) * 9 - q[2] * 3 + (other(q) ? 220 : 0) - 2.8 * around([q[0] - 18, q[1] - 18, q[0] + 18, q[1] + 18]);
  };
  const bare = it.g.empty ? places((i) => same(whose[i])).out.filter((q) => q[2] > 2) : [];
  const [tip] = [...bare, ...places((i) => own[i] || same(whose[i])).out].map((q) => [long(q), q]).sort((a, b) => a[0] - b[0]).map(([, q]) => q);
  const from = tip && told(slip, tip);
  const lines = tip ? [[from, tip]] : [];
  yield;

  const list = [];
  const folk = far.whose; // a small thing belongs to what it goes by from far
  for (const p of new Set(whose.map((q) => q?.p))) {
    if (!p || p === it.p) continue;
    let { all, out } = places((i) => whose[i]?.p === p && within(whose[i].g, it.g)); // of several alike the ones in the thing itself come first
    if (!all.length) ({ all, out } = places((i) => whose[i]?.p === p));
    // Small names in the thing itself come first, those in other things last.
    const rank = p.name ? 1e5 : whose.some((q, i) => q?.p === p && folk[i]?.g === it.g) ? 1e6 : 0;
    if (all.length >= ENOUGH[p.name ? 1 : 0]) list.push({ p, out, rank: rank + all.length });
  }
  yield;

  // How much a name hides: the smaller a part is, the more each cell of it counts, and those of the thing itself most. An arrow is all line.
  const size = new Uint32Array(256);
  for (const k of s.solid) size[k]++;
  const worth = Float32Array.from(size, (c, k) => k && 1 / (1 + c / (self.mine[k] ? 3000 : 500)));
  const ink = new Uint8Array(s.solid.length);
  for (const { run } of s.arrows)
    for (let t = 0; t <= 1; t += 0.005) {
      const q = pointAlong(run, t);
      if (!outside(q)) ink[cell(q)] = 12;
    }
  const hidden = adding(s, (k, o) => worth[k] + ink[o]);
  const names = [];
  for (const { p, out } of list.sort((a, b) => b.rank - a.rank).slice(0, Math.min(MOST[0], v.W / MOST[1]))) {
    const { wide, high } = sizes(p);
    let best = null;
    let least = 260; // a name that would hide more stays away
    for (const q of out) {
      if (boxes.some((t) => under(q, t))) continue;
      yield;
      for (const side of [0, 1])
        for (const dx of LINES)
          for (const dy of STEPS) {
            const end = [q[0] + (side ? dx : -dx), q[1] + dy];
            const bend = [end[0] + (side ? -BEND : BEND), end[1]];
            const box = [side ? end[0] : end[0] - wide, end[1] - high / 2, side ? end[0] + wide : end[0], end[1] + high / 2];
            if (box[0] < GAP || box[1] < GAP || box[2] > v.W - GAP || box[3] > v.H - GAP) continue;
            let cost = hidden(box) + dx * 0.4 + Math.abs(dy) * 0.5 - q[2] * 3;
            if (cost >= least || boxes.some((t) => box[0] < t[2] + GAP && box[2] > t[0] - GAP && box[1] < t[3] + GAP && box[3] > t[1] - GAP)) continue;
            for (const [a, b] of lines) if (under(b, box) || beside(q, a, b) || beside(b, bend, q) || cross(a, b, end, bend) || cross(a, b, bend, q)) cost += 300;
            for (let t = 0; t <= 1; t += 0.1) if (lines.some(([a, b]) => under([mix(a[0], b[0], t), mix(a[1], b[1], t)], box)) || boxes.some((k) => under([mix(bend[0], q[0], t), mix(bend[1], q[1], t)], k))) cost += 60;
            if (cost < least) [least, best] = [cost, { id: p.id, name: p.name ?? p.small, side, end, bend, tip: q, box }];
          }
    }
    if (!best) continue;
    names.push({ ...best, it: whose.find((o) => o?.p === p && inked(o.g)) ?? at(best.tip) });
    boxes.push(best.box);
    lines.push([best.bend, best.tip]);
  }
  return { v, s, whose, names, from, tip };
}
