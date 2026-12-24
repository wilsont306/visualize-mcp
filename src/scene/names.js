// Where each name stands, and what its line points at. Names stand in two columns, left and right of the drawing, each near
// its part, and their lines don't cross. Before the answer a letter stands there, so a letter becomes a name on the spot.
import { drawing, whole } from './draw.js';
import { clamp } from './shape.js';
import { scaled, view } from './view.js';

export const CELL = 3; // who is where is looked up in cells of 3 by 3 pixels
const APART = 14; // two dots of name lines are at least this far from each other, in pixels
const LETTERS = 'ABCDEFGH';
const ROW = 28; // two letters above each other don't touch
const STEP = 7; // how finely the places for names lie, from top to bottom
const HEEL = 44; // the strip at the foot, for the grip of the line and its two tags
const FOOT = HEEL - 8; // names may reach this far into it
const HIGH = 340; // a picture with names beside it is no higher than this

/** The letter of each named part: the same at every width, in the chat and on the author's small picture. In the order of the list, what is there from the start first. A ninth has none, and is never placed. */
export function letters(m) {
  const there = new Set(m.at(0).filter((g) => !g.hidden).map((g) => g.id));
  const named = m.scene.parts.filter((p) => p.name);
  const order = [...named.filter((p) => there.has(p.id)), ...named.filter((p) => !there.has(p.id))];
  return new Map(order.slice(0, LETTERS.length).map((p, i) => [p.id, LETTERS[i]]));
}
/** A moment as cells: whose part is where, on the page and in 3D (flat: only on faces that lie in the page). */
function cells(pieces, v) {
  const small = scaled(v, 1 / CELL);
  const { who, page, flat } = whole(drawing(pieces, small, { seen: true, turns: () => 6 }));
  return { pieces, W: small.W, H: small.H, page, solid: who, flat, arrows: pieces.filter((g) => g.shape === 'arrow' && !g.hidden).map((g) => g.run.map(([x, y]) => v.px(x, y))) };
}
/** Well inside a part: the places its line can point at, [x, y, how far inside], and how thick the part is there. */
export function spots(mine, who, W, H) {
  const d = new Uint8Array(W * H);
  let most = 0;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) if (mine[who[o]]) d[o] = Math.min(255, 1 + Math.min(x ? d[o - 1] : 0, y ? d[o - W] : 0));
  for (let o = W * H - 1; o >= 0; o--) if (d[o]) most = Math.max(most, (d[o] = Math.min(d[o], 1 + Math.min((o + 1) % W ? d[o + 1] : 0, o + W < d.length ? d[o + W] : 0))));
  const out = [];
  const least = Math.max(1, Math.min(6, Math.ceil(most * 0.7)));
  if (most) for (let o = 0; o < d.length; o++) if (d[o] >= least) out.push([((o % W) + 0.5) * CELL, (Math.floor(o / W) + 0.5) * CELL, d[o]]);
  const step = Math.ceil(out.length / 60);
  return { most, out: step > 1 ? out.filter((_, i) => i % step === 0) : out };
}
const whose = (pieces, ok) => {
  const mine = new Uint8Array(256);
  pieces.forEach((g, i) => (mine[i + 1] = !g.hidden && ok(g) ? 1 : 0));
  return mine;
};
/** Where a part's name can point: at the part, and in a space at the liquid in it. A liquid with a name of its own only counts when nothing else of the space shows. */
export function own(pieces, id, who, W, H) {
  for (const ok of [(g) => !g.name, () => true]) {
    const mine = whose(pieces, (g) => g.id === id || (g.shape === 'fill' && g.home?.id === id && ok(g)));
    const got = { ...spots(mine, who, W, H), mine };
    if (got.most || ok({ name: true })) return got;
  }
}
/** The point a share t of the way along a line. */
export function onLine(run, t) {
  const far = run.slice(1).map((p, i) => Math.hypot(p[0] - run[i][0], p[1] - run[i][1]));
  let left = t * far.reduce((a, b) => a + b, 0);
  for (let i = 0; i < far.length; i++) {
    if (left > far[i] && i < far.length - 1) {
      left -= far[i];
      continue;
    }
    const k = left / (far[i] || 1);
    return [run[i][0] + (run[i + 1][0] - run[i][0]) * k, run[i][1] + (run[i + 1][1] - run[i][1]) * k];
  }
}
const cross = (a, b, c, d) => {
  const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return s(a, b, c) !== s(a, b, d) && s(c, d, a) !== s(c, d, b);
};
/** Of some places the best for a line that ends at `end`: near it, well inside, and not beside another line's dot. */
function nearest(places, end, taken = []) {
  let best = null;
  let least = Infinity;
  for (const p of places) {
    const close = taken.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < APART);
    const d = Math.hypot(p[0] - end[0], p[1] - end[1]) - p[2] * 3 + (close ? 1e4 : 0);
    if (d < least) [least, best] = [d, p];
  }
  return best;
}

/** Of every part the cells it has: how many, their middle, and the box round them. */
function extents(who, W, n) {
  const out = Array.from({ length: n + 1 }, () => ({ n: 0, x: 0, y: 0, x0: Infinity, x1: -1, y0: Infinity, y1: -1 }));
  for (let o = 0; o < who.length; o++) {
    if (!who[o]) continue;
    const e = out[who[o]];
    const x = o % W;
    const y = (o - x) / W;
    e.n++;
    e.x += x + 0.5;
    e.y += y + 0.5;
    if (x < e.x0) e.x0 = x;
    if (x > e.x1) e.x1 = x;
    if (y < e.y0) e.y0 = y;
    e.y1 = y;
  }
  return out;
}
/** The largest a word fits on a part, and where: [x, y, size of its letters], nearest to the part's middle. clear(x, y): no arrow runs there. */
function fits(text, mine, who, W, { n, x, y, x0, x1, y0, y1 }, clear) {
  if (!n) return null;
  const [w1, h1, mx, my] = [x1 - x0 + 1, y1 - y0 + 1, x / n - x0, y / n - y0];
  const sum = new Uint32Array((w1 + 1) * (h1 + 1)); // how many cells of the part lie above and left of here
  for (let r = 0; r < h1; r++) for (let c = 0, row = 0; c < w1; c++) sum[(r + 1) * (w1 + 1) + c + 1] = sum[r * (w1 + 1) + c + 1] + (row += who[(r + y0) * W + c + x0] === mine ? 1 : 0);
  for (const size of [20, 17, 15, 13, 12, 11, 10, 9]) {
    const w = Math.ceil((size * (text.length * 0.62 + 0.4)) / CELL);
    const h = Math.ceil((size * 0.95) / CELL);
    let best = null;
    let least = Infinity;
    for (let r = 0; r + h <= h1; r++)
      for (let c = 0; c + w <= w1; c++) {
        const d = Math.hypot(c + w / 2 - mx, r + h / 2 - my);
        if (d >= least || sum[(r + h) * (w1 + 1) + c + w] - sum[r * (w1 + 1) + c + w] - sum[(r + h) * (w1 + 1) + c] + sum[r * (w1 + 1) + c] < w * h) continue;
        const at = [(x0 + c + w / 2) * CELL, (y0 + r + h / 2) * CELL];
        if (clear(...at)) [least, best] = [d, at];
      }
    if (best) return [...best, size];
  }
  return null;
}
/** Words printed on the parts themselves, at every moment: a row's all in one size. small: the parts whose word doesn't fit. */
export function prints(seen) {
  const small = new Set();
  const at = seen.map((s) => {
    const far = (run) => Array.from({ length: 41 }, (_, k) => onLine(run, k / 40));
    const along = s.arrows.flatMap(far);
    const sizes = {};
    const clear = (x, y) => along.every((p) => Math.abs(p[0] - x) > 26 || Math.abs(p[1] - y) > 14);
    const out = s.pieces.flatMap((g, i) => {
      if (!g.print || g.hidden) return [];
      const place = (side) => {
        const room = (sizes[side] ??= extents(s[side], s.W, s.pieces.length))[i + 1];
        return fits(g.print, i + 1, s[side], s.W, room, clear) ?? fits(g.print, i + 1, s[side], s.W, room, () => true);
      };
      return [{ id: g.id, text: g.print, page: place('page'), solid: place('flat') ?? place('solid') }];
    });
    for (const id of new Set(out.map((w) => w.id))) {
      const row = out.filter((w) => w.id === id);
      if (row.some((w) => !w.page || !w.solid)) small.add(id);
      const size = Math.min(...row.flatMap((w) => [w.page, w.solid].filter(Boolean).map((p) => p[2])));
      for (const w of row) for (const p of [w.page, w.solid]) if (p) p[2] = size;
    }
    return out;
  });
  return { at: at.map((l) => l.filter((w) => !small.has(w.id))), small };
}

/** Where the lines can point: for every named part, at every moment, on the page and in 3D. */
function points(m, v, seen, words) {
  const free = (got, s, side) => {
    const out = got.out.filter((q) => words[s].every(({ text, [side]: w }) => !w || Math.abs(q[0] - w[0]) > w[2] * text.length * 0.3 + 5 || Math.abs(q[1] - w[1]) > w[2] * 0.5 + 4));
    return out.length ? { ...got, out } : got;
  };
  const by = letters(m);
  return m.scene.parts
    .filter((p) => by.has(p.id))
    .map((p) => {
      const when = seen.map((s, n) => {
        const there = s.pieces.filter((g) => g.id === p.id && !g.hidden);
        if (!there.length) return null;
        if (p.shape === 'arrow') {
          const both = { most: 4, out: there.flatMap((g) => [0.3, 0.4, 0.5, 0.6].map((t) => [...onLine(g.run.map(([x, y]) => v.px(x, y)), t), 3])) };
          return { page: both, solid: both, both: both.out };
        }
        const page = free(own(s.pieces, p.id, s.page, s.W, s.H), n, 'page');
        if (!page.most) {
          // Thinner than a cell, and still to be seen: the middle of its first copy.
          const [x, y] = v.px(there[0].cx, there[0].cy);
          page.out = [[x, y, 1]];
          page.most = 1;
        }
        const solid = free(own(s.pieces, p.id, s.solid, s.W, s.H), n, 'solid');
        // Best is a place that shows the part on the page and in 3D: then the dot stays where it is when the line passes.
        const both = page.out.filter((q) => page.mine[s.solid[Math.floor(q[1] / CELL) * s.W + Math.floor(q[0] / CELL)]]);
        return { page, solid, both };
      });
      return { p, when, first: when.findIndex((w) => w?.page.most) };
    });
}
/** How high a name is with the room round it. tall: how many usual lines it takes. */
const rowOf = (tall) => Math.max(ROW, 7 + 17 * tall);
/** wide, tall: of each name, in pixels and in lines. small: only letters stand here, the names are a list under the picture. */
function* put(m, v, seen, words, { small, rim, wide, tall }) {
  const info = points(m, v, seen, words);
  const shown = info.filter((i) => i.first >= 0);
  const n = shown.length;
  const high = shown.map((i) => (small ? ROW : rowOf(tall.get(i.p.id))));
  const X = [rim, v.W - rim];
  const slots = Math.floor((v.H - 15 - HEEL) / STEP) + 1;
  const at = (k) => 15 + k * STEP;
  // What each place would cost each name: how long its line is, how steep, and whether it runs through a printed word.
  const print = shown.map((i) => words[i.first].filter((w) => w.page).map(({ text, page: [x, y, s] }) => [x, y, s * text.length * 0.3 + 2, s * 0.45]));
  const through = (a, b, list) =>
    list.filter(([x, y, w, h]) => {
      for (let t = 0; t <= 1; t += 0.04) if (Math.abs(a[0] + (b[0] - a[0]) * t - x) < w && Math.abs(a[1] + (b[1] - a[1]) * t - y) < h) return true;
      return false;
    }).length;
  const places = shown.map((i) => (i.when[i.first].both.length ? i.when[i.first].both : i.when[i.first].page.out));
  const spot = places.map((out) => X.map((x) => out.reduce((a, b) => (Math.abs(b[0] - x) - b[2] * 4 < Math.abs(a[0] - x) - a[2] * 4 ? b : a))));
  const price = shown.map((_, k) =>
    X.map((x, side) =>
      Float32Array.from({ length: slots }, (_, j) => {
        const end = [x, at(j)];
        const tip = print[k].length ? nearest(places[k], end) : spot[k][side];
        return Math.abs(tip[0] - x) + 1.6 * Math.abs(end[1] - tip[1]) + 150 * through(end, tip, print[k]) + (end[1] + high[k] / 2 > v.H - FOOT || end[1] - high[k] / 2 < -4 ? 1e5 : 0);
      }),
    ),
  );
  const order = [0, 1].map((side) => shown.map((_, k) => k).sort((a, b) => spot[a][side][1] - spot[b][side][1] || a - b));
  // One column from top to bottom, each name as near to its part as the others let it.
  const column = (code, side) => {
    const names = order[side].filter((k) => ((code >> k) & 1) === side);
    const from = [];
    let best = null;
    names.forEach((k, i) => {
      const need = i ? Math.ceil((high[k] + high[names[i - 1]]) / 2 / STEP) : 0;
      const next = new Float32Array(slots);
      const came = new Int16Array(slots);
      let least = i ? Infinity : 0;
      let where = -1;
      for (let j = 0; j < slots; j++) {
        if (i && j >= need && best[j - need] < least) [least, where] = [best[j - need], j - need];
        next[j] = least + price[k][side][j];
        came[j] = where;
      }
      best = next;
      from.push(came);
    });
    if (!names.length) return { cost: 0, put: [] };
    const cost = Math.min(...best);
    if (cost === Infinity) return { cost };
    let end = best.indexOf(cost);
    const put = [];
    for (let i = names.length - 1; i >= 0; i--) {
      put.push({ k: names[i], side, end: [X[side], at(end)] });
      end = from[i][end];
    }
    return { cost, put };
  };
  const tries = [];
  yield;
  for (let code = 0; code < 1 << n; code++) {
    if (code % 64 === 63) yield;
    let right = 0;
    for (let k = 0; k < n; k++) right += (code >> k) & 1;
    const odd = Math.abs(n - 2 * right);
    if (n > 2 && odd > Math.max(2, n - 4)) continue;
    const a = column(code, 0);
    const b = column(code, 1);
    if (a.cost + b.cost < Infinity) tries.push({ cost: a.cost + b.cost + 30 * odd, put: [...a.put, ...b.put] }); // else a column has no room for them
  }
  let best = null;
  for (const t of tries.sort((a, b) => a.cost - b.cost).slice(0, 16)) {
    yield;
    const tips = t.put.map(() => []);
    let faults = 0;
    seen.forEach((_, s) => {
      const taken = [];
      t.put.forEach(({ k, end }, i) => {
        const w = shown[k].when[s];
        if (!w?.page.out.length && !w?.solid.out.length) return (tips[i][s] = null);
        const page = w.both.length ? nearest(w.both, end, taken) : nearest(w.page.out, end, taken);
        const solid = w.both.length ? page : nearest(w.solid.out, end, taken);
        tips[i][s] = { page, solid };
        for (const q of [page ?? solid]) {
          if (taken.some((o) => Math.hypot(q[0] - o[0], q[1] - o[1]) < APART)) faults += 0.5;
          for (let j = 0; j < i; j++) if (tips[j][s] && cross(end, q, t.put[j].end, tips[j][s].page ?? tips[j][s].solid)) faults++;
          taken.push(q);
        }
      });
    });
    const cost = t.cost + 400 * faults;
    if (!best || cost < best.cost) best = { cost, faults, put: t.put.map(({ k, side, end }, i) => ({ id: shown[k].p.id, name: shown[k].p.name, side, end, tips: tips[i] })) };
  }
  const by = letters(m);
  const names = (best?.put ?? []).map((l) => ({ ...l, letter: by.get(l.id) })).sort((a, b) => (a.letter < b.letter ? -1 : 1));
  return { names, faults: best?.faults ?? 0, hidden: info.filter((i) => i.first < 0).map((i) => i.p.id) };
}

/** How high the names are in two columns. */
function columns(rows) {
  const high = [0, 0];
  for (const r of [...rows].sort((a, b) => b - a)) high[high[0] <= high[1] ? 0 : 1] += (Math.ceil(r / STEP) + 0.5) * STEP;
  return Math.max(...high);
}
/** The size of the picture at a width, and where the eye stands. measure(name): how many pixels wide it is and how many lines it takes. text: how much larger than usual the student has set all text. */
export function frame(m, W, measure, text = 1) {
  const by = letters(m);
  const named = m.scene.parts.filter((p) => by.has(p.id)).map((p) => [p.id, measure(p.name)]);
  const wide = new Map(named.map(([id, s]) => [id, s.wide]));
  const tall = new Map(named.map(([id, s]) => [id, s.lines * text]));
  const column = Math.max(56, ...wide.values()) + 28;
  const names = columns([...tall.values()].map(rowOf)) + FOOT;
  // Names stand beside the drawing where there is room for both; else letters do, and the names are a list under it.
  const small = W < 480 || W - 2 * column < 0.42 * W || names > HIGH;
  const side = small ? (W < 300 ? 38 : 46) : column;
  const room = { left: side, right: side, top: 18, bottom: 40 };
  const { edge } = view(m, W, 1000, room);
  const need = ((edge[3] - edge[1]) * (W - 2 * side)) / (edge[2] - edge[0]) + 58;
  const H = Math.round(small ? clamp(need, 190, 300) : clamp(Math.max(need, names), 250, HIGH));
  return { v: view(m, W, H, room), W, H, small, wide, tall, rim: small ? Math.min(30, side - 12) : column - 18 };
}
/** What stands where in it: the names with their lines, and the words printed on parts. Goes on in short stretches. */
export function* placing(m, f) {
  const seen = [];
  for (let n = 0; n <= m.count; n++) {
    seen.push(cells(m.at(n), f.v));
    yield;
  }
  const { at: words, small: cramped } = prints(seen);
  yield;
  return { ...f, seen, words, cramped, ...(yield* put(m, f.v, seen, words, f)) };
}
export const layout = (m, W, measure, text) => whole(placing(m, frame(m, W, measure, text)));
