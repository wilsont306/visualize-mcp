// Where each name stands, and what its line points at. Names stand in two columns, left and right of the drawing, each near
// its part, and their lines don't cross. Before the answer a letter stands there, so a letter becomes a name on the spot.
import { drawing } from './draw.js';
import { inked, present, whole } from './model.js';
import { flatWho } from './raster.js';
import { area, clamp, pointAlong } from './shape.js';
import { scaled, view } from './view.js';

export const CELL = 3; // who is where is looked up in cells of 3 by 3 pixels
const APART = 14; // two dots of name lines are at least this far from each other, in pixels
const OVER = 7; // a line that runs nearer than that to the dot of another seems to end there
const SMALL = 10; // a part of fewer cells than that each way is small
const END = 4; // a dot stands at least so many cells from the end of something thin
const FINE = 13; // a thing less than so many pixels wide and high is lost under a dot
const FEW = 6; // what is not so many cells thick from its edge to its middle has hardly a place beside a word on it
const SLIM = 0.4; // a thing that fills less than this share of the square round it is narrow
const SPOIL = 36; // what it costs a line to run over such a thing, in pixels of its own length
const UNREAD = 90; // and what to run over a letter or a sign on another part
const ASTRAY = 1.5; // what each pixel costs that a line runs over another part that has a name
const TURNED = 90; // what it costs that of two names the left one is for the part further right
const THIN = 3; // of a part that it leaves after so many cells it only crosses the edge
const LAST = 12000; // what a place costs that is only taken when another dot lies on the better one
const COVERED = 0.65; // a copy behind the cut with less room for its word than this share of what another has is half covered
const WHOLE = 0.8; // of a thing that shows less than this share of what another like it shows, something covers a good part
const DOT = 3; // half as wide as a dot
const IN = 2; // a line without a dot ends so many pixels inside its part
const RING = Array.from({ length: 8 }, (_, i) => [5 * Math.cos((i * Math.PI) / 4), 5 * Math.sin((i * Math.PI) / 4)]); // and so far from another part, as a dot does
const TURN = Math.PI / 15; // else it looks for a place so much further round
const NEAR = 14; // a dot that would lie on a word goes no further than so many pixels
const BESIDE = 4; // the middle of a dot is so many pixels clear of a word printed on its part
const LETTERS = 'ABCDEFGH';
export const BEND = 9; // a line runs straight on from its name for so long, then to its part
const ROW = 28; // two letters above each other don't touch
const STEP = 7; // how finely the places for names lie, from top to bottom
const HEEL = 44; // the strip at the foot, for the switch between the page and 3D
const FOOT = HEEL - 8; // names may reach this far into it
const HIGH = 340; // a picture with names beside it is no higher than this, nor than it is told

/** The letter of each named part: the same at every width, in the chat and on the author's small picture. In the order of the list, what is there from the start first. A ninth has none, and is never placed. */
export function letters(m) {
  const there = new Set(m.at(0).filter(present).map((g) => g.id));
  const named = m.scene.parts.filter((p) => p.name);
  const order = [...named.filter((p) => there.has(p.id)), ...named.filter((p) => !there.has(p.id))];
  return new Map(order.slice(0, LETTERS.length).map((p, i) => [p.id, LETTERS[i]]));
}
/** A moment as cells: whose part is where, on the page and in 3D (flat: only on faces that lie in the page). */
export function* cells(pieces, v) {
  const small = scaled(v, 1 / CELL);
  const { who, page, flat } = yield* drawing(pieces, small, { seen: true, turns: () => 6 });
  return { pieces, W: small.W, H: small.H, page, solid: who, flat, arrows: pieces.filter((g) => inked(g) && !g.hidden).map((g) => ({ id: g.id, run: g.run.map(([x, y]) => v.px(x, y)) })) };
}
/** How much of a part belongs to its places that are at least k thick: all that is less than k steps from one of them. d: how far inside each cell is. */
function share(d, W, k) {
  const far = new Uint8Array(d.length).fill(255);
  const step = (o, from) => from >= 0 && from < d.length && far[from] + 1 < far[o] && (far[o] = far[from] + 1);
  for (let o = 0; o < d.length; o++) {
    if (d[o] >= k) far[o] = 0;
    else if (d[o]) o % W && step(o, o - 1), step(o, o - W);
  }
  let all = 0;
  let near = 0;
  for (let o = d.length - 1; o >= 0; o--) {
    if (!d[o]) continue;
    if (far[o]) (o + 1) % W && step(o, o + 1), step(o, o + W);
    all++;
    if (far[o] < k) near++;
  }
  return near / all;
}
/** Well inside a part: the places its line can point at, [x, y, how far inside, what it costs to take it], and how thick the part is there. thick: how thick it must be there, of the thickest. */
export function spots(mine, who, W, H, thick = 0.7) {
  const d = new Uint8Array(W * H);
  let most = 0;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) if (mine[who[o]]) d[o] = Math.min(255, 1 + Math.min(x ? d[o - 1] : 0, y ? d[o - W] : 0));
  for (let o = W * H - 1; o >= 0; o--) if (d[o]) most = Math.max(most, (d[o] = Math.min(d[o], 1 + Math.min((o + 1) % W ? d[o + 1] : 0, o + W < d.length ? d[o + W] : 0))));
  const out = [];
  // Where it is thick, but not only in a lump at the end of something thin: that is not what the part looks like.
  let least = Math.max(1, Math.min(6, Math.ceil(most * thick)));
  while (least > 1 && share(d, W, least) < 0.5) least--;
  const b = [W, H, 0, 0]; // the box round all of it
  if (most)
    for (let o = 0; o < d.length; o++) {
      if (!d[o]) continue;
      const x = o % W;
      const y = (o - x) / W;
      if (d[o] >= least) out.push([(x + 0.5) * CELL, (y + 0.5) * CELL, d[o]]);
      if (x < b[0]) b[0] = x;
      if (y < b[1]) b[1] = y;
      if (x > b[2]) b[2] = x;
      if (y > b[3]) b[3] = y;
    }
  // Of something small the middle: a dot at its edge seems to point at what is beside it. The rest only when another dot is there.
  if (out.length > 1 && b[2] - b[0] < SMALL && b[3] - b[1] < SMALL) {
    const mid = [0, 1].map((i) => ((b[i] + b[i + 2] + 1) / 2) * CELL);
    const off = out.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]));
    const near = Math.min(...off) + CELL;
    return { most, out: out.map((p, i) => (off[i] <= near ? p : [...p, LAST])) };
  }
  // And not at the end of something thin: there it seems to point past it.
  const free = (o, p, n) => {
    let k = 0;
    for (let q = o + p; k < n && d[q]; q += p) k++;
    return k;
  };
  const amid = ([x, y]) => {
    const [c, r] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    const [o, far] = [r * W + c, 4 * END];
    const across = [free(o, -1, Math.min(far, c)), free(o, 1, Math.min(far, W - 1 - c))];
    const up = [free(o, -W, Math.min(far, r)), free(o, W, Math.min(far, H - 1 - r))];
    const [a, b] = across[0] + across[1] > up[0] + up[1] ? across : up;
    return Math.min(a, b) >= Math.min(END, (a + b + 1) / 4);
  };
  const few = (l, n) => (l.length > n ? l.filter((_, i) => i % Math.ceil(l.length / n) === 0) : l);
  const good = least > END ? [] : few(out, 240).filter(amid);
  return { most, out: few(good.length ? good : out, 60) };
}
const whose = (pieces, ok) => {
  const mine = new Uint8Array(256);
  pieces.forEach((g, i) => (mine[i + 1] = present(g) && ok(g) ? 1 : 0));
  return mine;
};
/** Where a part's name can point: at the part. In a space best at the air in it; where that is thinner than a dot, at the liquid too, and
 *  at a liquid with a name of its own only when nothing else of the space shows. */
export function own(pieces, id, who, W, H) {
  const wet = pieces.some((g) => g.shape === 'fill' && g.home?.id === id);
  for (const [least, ok] of wet ? [[2, () => false], [1, (g) => !g.name], [0, () => true]] : [[0, () => false]]) {
    const mine = whose(pieces, (g) => g.id === id || (g.shape === 'fill' && g.home?.id === id && ok(g)));
    const got = { ...spots(mine, who, W, H), mine };
    if (got.most >= least) return got;
  }
}
export const cross = (a, b, c, d) => {
  const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return s(a, b, c) !== s(a, b, d) && s(c, d, a) !== s(c, d, b);
};
/** How far a point is from the stretch between two others. */
const away = (p, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};
const isFine = (g, v) => !inked(g) && !g.back && Math.max(g.w, g.h) * v.s < FINE;
/** Whether a dot would hide a fine thing: not one that is long and narrow, both ends of it still show. */
const isLost = (g, v) => isFine(g, v) && (!g.loops?.length || Math.abs(area(g.loops[0])) > SLIM * Math.max(g.w, g.h) ** 2);
/** Everything fine that is there at a moment, [x, y, how far it reaches]: a line that ran over a bubble would hide it. */
const fineThings = (s, v) => s.pieces.flatMap((g) => (present(g) && isFine(g, v) ? [[...v.px(g.cx, g.cy), (Math.max(g.w, g.h) / 2) * v.s]] : []));
/** How many of them a line runs over on its way to b, where it may end at one. */
const spoils = ([a, b], things) => things.reduce((n, [x, y, r]) => n + (Math.hypot(x - b[0], y - b[1]) > 1 && away([x, y], a, b) < r + 2 ? 1 : 0), 0);
/** Whose part with a name each cell shows, by the place of the part's id in `ids`, from 1 on. What lies or stands in a space and has no name of its own is the space's. */
function whoseCells({ pieces, W, page }, ids) {
  const named = (g) => (g ? ids.indexOf(g.id) + 1 || named(g.home) : 0);
  const of = pieces.map(named);
  return { W, whose: page.map((w) => (w ? of[w - 1] : 0)) };
}
/** How far the line of a name runs over other parts that have one, on its way to b. mine: its own part. Of a skin or a wall that is thin there it only crosses the edge. */
function strays([a, b], { whose, W }, mine) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / CELL);
  const met = new Uint8Array(LETTERS.length + 1);
  for (let i = 0; i < n; i++) {
    const w = whose[Math.floor((a[1] + ((b[1] - a[1]) * i) / n) / CELL) * W + Math.floor((a[0] + ((b[0] - a[0]) * i) / n) / CELL)];
    if (w !== mine) met[w]++;
  }
  return met.reduce((sum, k, w) => sum + (w && k > THIN ? 40 + k * CELL : 0), 0);
}
/** How badly two lines, each from a name to its dot, get in each other's way: they cross, one runs over the other's dot. Of an arrow only that a dot is on it. */
const clash = ([a, p], [b, q, arrow]) => (!arrow && cross(a, p, b, q) ? 1 : 0) + (away(p, b, q) < OVER || (!arrow && away(q, a, p) < OVER) ? 0.5 : 0);
const beside = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < APART;
const nearer = (p, was, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(was[0] - q[0], was[1] - q[1]);
const onto = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < OVER;
/** Of some places the best for a line that ends at `end`: near it, well inside, not beside another line's dot, and not across another line. toll(line): what it costs for what it runs over. */
function nearest(places, end, lines = [], toll = () => 0) {
  const dots = lines.filter(([, , arrow]) => !arrow);
  let [least, best] = [Infinity, null];
  for (const p of places) {
    let d = Math.hypot(p[0] - end[0], p[1] - end[1]) - p[2] * 3 + (p[3] ?? 0);
    if (d < least && dots.some(([, q]) => beside(p, q))) d += dots.some(([, q]) => onto(p, q)) ? 3e4 : 1e4;
    if (d < least) for (const l of lines) d += 300 * clash([end, p], l);
    if (d < least) d += toll([end, p]);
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
/** The largest a word fits on a part, and where: [x, y, size of its letters], nearest to the part's middle. clear(x, y, size): no arrow runs
 *  through it there. whole: how the word's room is made whole cells. */
function fits(text, mine, who, W, { n, x, y, x0, x1, y0, y1 }, clear, whole = Math.ceil) {
  if (!n) return null;
  const [w1, h1, mx, my] = [x1 - x0 + 1, y1 - y0 + 1, x / n - x0, y / n - y0];
  const sum = new Uint32Array((w1 + 1) * (h1 + 1)); // how many cells of the part lie above and left of here
  for (let r = 0; r < h1; r++) for (let c = 0, row = 0; c < w1; c++) sum[(r + 1) * (w1 + 1) + c + 1] = sum[r * (w1 + 1) + c + 1] + (row += who[(r + y0) * W + c + x0] === mine ? 1 : 0);
  const inside = (r, c, h, w) => r >= 0 && c >= 0 && r + h <= h1 && c + w <= w1 && sum[(r + h) * (w1 + 1) + c + w] - sum[r * (w1 + 1) + c + w] - sum[(r + h) * (w1 + 1) + c] + sum[r * (w1 + 1) + c] === w * h;
  for (const size of [20, 17, 15, 13, 12, 11, 10, 9]) {
    const w = whole((size * (text.length * 0.62 + 0.4)) / CELL);
    const h = whole((size * 0.95) / CELL);
    let best = null;
    let least = Infinity;
    const px = (r, c) => [(x0 + c + w / 2) * CELL, (y0 + r + h / 2) * CELL, size];
    for (let r = 0; r + h <= h1; r++)
      for (let c = 0; c + w <= w1; c++) {
        const d = Math.hypot(c + w / 2 - mx, r + h / 2 - my);
        if (d < least && inside(r, c, h, w) && clear(...px(r, c))) [least, best] = [d, [r, c]];
      }
    if (!best) continue;
    // On something as small as a sign less than a cell shows: from there on to the very middle, as far as the part goes.
    let [r, c] = best;
    const down = Math.sign(my - h / 2 - r);
    const right = Math.sign(mx - w / 2 - c);
    if (inside(r + down, c, h, w)) r = my - h / 2;
    if (inside(Math.floor(r), c + right, h, w) && inside(Math.ceil(r), c + right, h, w)) c = mx - w / 2;
    return clear(...px(r, c)) ? px(r, c) : px(...best);
  }
  return null;
}
const kindOf = (g) => `${g.print} ${g.shape} ${g.w.toFixed(2)} ${g.h.toFixed(2)}`;
/** The same word has one size on all things of one size, at every moment: the smallest it has on the page on one that nothing covers a good
 *  part of. A picture of twenty atoms would else have an H in five sizes. Only where there is less room it is smaller. */
function alike(seen, at) {
  const kinds = new Map();
  at.forEach((words, s) => {
    const { page, W, pieces } = seen[s];
    if (!words.length) return;
    const room = extents(page, W, pieces.length);
    pieces.forEach((g, i) => {
      const its = g.print && !g.hidden ? words.filter((w) => w.id === g.id) : [];
      if (its.length !== 1 || !its[0].page) return; // a row or a circle has its own rule
      if (!kinds.has(kindOf(g))) kinds.set(kindOf(g), []);
      kinds.get(kindOf(g)).push({ word: its[0], n: room[i + 1].n });
    });
  });
  for (const kind of kinds.values()) {
    if (kind.every((k) => k.word.id === kind[0].word.id)) continue;
    const most = Math.max(...kind.map((k) => k.n));
    const size = Math.min(...kind.filter((k) => k.n >= WHOLE * most).map((k) => k.word.page[2]));
    for (const { word } of kind) for (const at of [word.page, word.solid]) if (at) at[2] = Math.min(at[2], size);
  }
}
/** Words printed on the parts themselves, at every moment: a row's all in one size, that of the copies in front. The others show theirs
 *  where there is room for it, so it doesn't matter that some stand behind. Nor does it when something covers a copy behind the cut.
 *  small: the parts whose word doesn't fit. */
export function prints(seen) {
  const small = new Set();
  const at = seen.map((s) => {
    const far = (run) => Array.from({ length: 41 }, (_, k) => pointAlong(run, k / 40));
    const along = s.arrows.flatMap(({ run }) => far(run));
    const sizes = {};
    const clear = (text) => (x, y, size) => along.every((p) => Math.abs(p[0] - x) > size * text.length * 0.31 + 3 || Math.abs(p[1] - y) > size * 0.5 + 3);
    /** Of a row that goes back the copies behind the first ones, and of a circle all that are not in the cut. What lies all behind the cut has none before it. */
    const further = (g) => !g.rear && s.pieces.some((q) => q.id === g.id && q.print && !q.hidden && (q.back < g.back ? q.back >= 0 : g.back < 0 && !q.back));
    const twins = new Map();
    for (const g of s.pieces) if (g.print && !g.hidden) twins.set(kindOf(g), (twins.get(kindOf(g)) ?? new Set()).add(g.id));
    const out = s.pieces.flatMap((g, i) => {
      if (!g.print || g.hidden) return [];
      const place = (side) => {
        const room = (sizes[side] ??= extents(s[side], s.W, s.pieces.length))[i + 1];
        return fits(g.print, i + 1, s[side], s.W, room, clear(g.print)) ?? fits(g.print, i + 1, s[side], s.W, room, () => true);
      };
      const word = { id: g.id, text: g.print, behind: further(g), rear: g.rear, page: place('page'), solid: place('flat') ?? place('solid') };
      word.one = twins.get(kindOf(g)).size > 1 && s.pieces.filter((q) => q.id === g.id).length === 1; // one of many like it, each a part of its own
      // What stands further back is smaller in 3D, and by chance less whole cells lie on one than on another like it. It would be the only
      // one of them without its word, for want of less than a cell: the space left round a word is wider than that.
      const least = (side) => WHOLE * Math.max(...s.pieces.map((q, k) => (q.print && !q.hidden && kindOf(q) === kindOf(g) ? sizes[side][k + 1].n : 0)));
      for (const side of word.one ? ['page', 'solid'] : [])
        if (!word[side] && ((side === 'solid' && word.page) || sizes[side][i + 1].n >= least(side))) {
          word[side] = fits(g.print, i + 1, s[side], s.W, sizes[side][i + 1], () => true, Math.floor);
          word.tight ||= !!word[side];
        }
      return [word];
    });
    for (const id of new Set(out.map((w) => w.id))) {
      const row = out.filter((w) => w.id === id);
      const front = row.filter((w) => !w.behind);
      if (front.some((w) => !w.rear && !w.one && (!w.page || !w.solid))) small.add(id); // one of many like it only goes without where something covers it
      const room = front.flatMap((w) => [w.page, !w.tight && w.solid].filter(Boolean).map((p) => ({ size: p[2], rear: w.rear })));
      const most = Math.max(...room.map((r) => r.size));
      const size = Math.min(...room.filter((r) => !r.rear || r.size > COVERED * most).map((r) => r.size));
      for (const w of row)
        for (const side of ['page', 'solid']) {
          if (w[side]?.[2] < size && !(w.one && side === 'solid')) w[side] = null;
          else if (w[side]) w[side][2] = Math.min(w[side][2], size);
        }
    }
    return out;
  });
  alike(seen, at);
  const fit = new Set(at.flat().flatMap((w) => (w.page || w.solid ? [w.id] : [])));
  for (const { id } of at.flat()) if (!fit.has(id)) small.add(id);
  return { at: at.map((l) => l.filter((w) => !small.has(w.id))), small };
}

/** Whether an eye finds something of a part round a place on the page: more than half a pixel. What is to grow out of nothing is a
 *  hair or a speck at first, and only by chance is the middle of a pixel on it. */
function isThere(pieces, v, mine, [x, y]) {
  const [wide, times] = [3, 8]; // three pixels each way, eight times as large
  const px = (a, b) => v.px(a, b).map((c, i) => (c - [x, y][i] + wide / 2) * times);
  const who = flatWho(pieces, { W: wide * times, H: wide * times, px });
  return who.reduce((sum, w) => sum + mine[w], 0) > who.length / 6;
}
/** Where the lines can point: for every named part, at every moment, on the page and in 3D. */
function* points(m, v, seen, words) {
  const free = (got, s, side) => {
    if (got.most < FEW) return got; // a ball with a letter: its dot goes beside the letter once all lines are drawn
    const out = got.out.filter((q) => words[s].every(({ text, [side]: w }) => !w || Math.abs(q[0] - w[0]) > w[2] * text.length * 0.3 + 5 || Math.abs(q[1] - w[1]) > w[2] * 0.5 + 4));
    return out.length ? { ...got, out } : got;
  };
  /** Of a fine thing its middle is the one place, with how far it reaches: the line ends at its edge, without a dot. */
  const middles = (got, s, side) => {
    const at = ([x, y]) => s[side][Math.floor(y / CELL) * s.W + Math.floor(x / CELL)];
    const out = new Map();
    for (const q of got.out) {
      const i = at(q);
      const g = s.pieces[i - 1];
      const mid = g && isLost(g, v) && v.px(g.cx, g.cy);
      if (!mid || at(mid) !== i) out.set(q, q);
      else if (!out.has(g)) out.set(g, [...mid, 1, 0, (Math.max(g.w, g.h) / 2) * v.s]);
    }
    return { ...got, out: [...out.values()] };
  };
  const by = letters(m);
  const fine = []; // the page dot by dot, at the moments where that is asked for
  const out = [];
  for (const p of m.scene.parts) {
    if (!by.has(p.id)) continue;
    yield;
    const when = seen.map((s, n) => {
      const there = s.pieces.filter((g) => g.id === p.id && present(g));
      if (!there.length) return null;
      if (inked(p)) {
        const both = { most: 4, out: there.flatMap((g) => [0.3, 0.4, 0.5, 0.6].map((t) => [...pointAlong(g.run.map(([x, y]) => v.px(x, y)), t), 3])) };
        return { page: both, solid: both, both: both.out };
      }
      const page = middles(free(own(s.pieces, p.id, s.page, s.W, s.H), n, 'page'), s, 'page');
      if (!page.most) {
        // Thinner than a cell, and perhaps still to be seen. If not, nothing points at it at this moment.
        fine[n] ??= flatWho(s.pieces, v);
        const dots = [];
        fine[n].forEach((w, o) => page.mine[w] && dots.push(o));
        if (dots.length) {
          const o = dots[dots.length >> 1];
          page.out = [[(o % v.W) + 0.5, Math.floor(o / v.W) + 0.5, 1]];
          page.most = 1;
        }
      }
      const solid = middles(free(own(s.pieces, p.id, s.solid, s.W, s.H), n, 'solid'), s, 'solid');
      // Best is a place that shows the part on the page and in 3D: then the dot stays where it is when the one turns into the other.
      const both = page.out.filter((q) => page.mine[s.solid[Math.floor(q[1] / CELL) * s.W + Math.floor(q[0] / CELL)]]);
      return { page, solid, both: both.some((q) => !q[3]) ? both : [], hair: page.most === 1 && !page.out.some((q) => isThere(s.pieces, v, page.mine, q)) };
    });
    // A hair of something that is larger at another moment: it is not there yet, or no longer, and has no name now.
    if (when.some((w) => w?.page.most && !w.hair)) for (const w of when) if (w?.hair) [w.page, w.both] = [{ ...w.page, most: 0, out: [] }, []];
    out.push({ p, when, first: when.findIndex((w) => w?.page.most) });
  }
  return out;
}
/** Takes the dots of a name off the words printed on its part, on the page and in 3D: to the nearest place on the part that is clear of them,
 *  as its line comes. tip: where they are, and it is changed. from: where the line comes from. free(side, p, was): no other line is in the
 *  way there, and no dot nearer than it was. Where there is no such place the line ends at the edge of the part, without a dot. */
function besideWords(tip, from, words, s, id, free) {
  const there = (side, x, y) => s.pieces[s[side][Math.floor(y / CELL) * s.W + Math.floor(x / CELL)] - 1];
  const its = (p) => p?.id === id || (p?.shape === 'fill' && p.home?.id === id);
  const at = (side, x, y) => its(there(side, x, y));
  const lies = (side, [x, y]) => words.some(({ text, [side]: w }) => w && Math.abs(x - w[0]) < w[2] * text.length * 0.31 + BESIDE && Math.abs(y - w[1]) < w[2] * 0.37 + BESIDE);
  const on = (side, [x, y]) => at(side, x - DOT, y) && at(side, x + DOT, y) && at(side, x, y - DOT) && at(side, x, y + DOT);
  const sides = ['page', 'solid'].filter((side) => tip[side] && tip[side][4] === undefined && lies(side, tip[side]));
  /** Something else begins there: a line that ended there would seem to mean the seam, or that. */
  const seam = (side, [x, y]) => RING.some(([a, b]) => ((p) => p && !its(p))(there(side, x + a, y + b)));
  const place = ([x, y], where, ok = () => true) => {
    const long = Math.hypot(x - from[0], y - from[1]) - DOT; // on the side that the line comes from: on another it could mean what lies there
    let [least, best] = [Infinity, null];
    for (let b = y - NEAR; b <= y + NEAR; b++)
      for (let a = x - NEAR; a <= x + NEAR; a++) {
        const p = [a, b, 1];
        const way = Math.hypot(a - from[0], b - from[1]);
        const d = way + Math.hypot(a - x, b - y);
        if (way < long && d < least && where.every((side) => on(side, p) && !lies(side, p) && ok(side, p) && free(side, p, [x, y]))) [least, best] = [d, p];
      }
    return best;
  };
  const edge = (was, side) => {
    // It runs at the middle of the word: so it ends clear of what covers a good part of the thing.
    const [x, y, size = 0, text = ''] = words.flatMap((w) => (w.id === id && w[side] ? [[...w[side], w.text]] : [])).reduce((a, b) => (!a || Math.hypot(b[0] - was[0], b[1] - was[1]) < Math.hypot(a[0] - was[0], a[1] - was[1]) ? b : a), null) ?? was.slice(0, 2);
    const long = Math.hypot(from[0] - x, from[1] - y);
    const came = Math.atan2(from[1] - y, from[0] - x);
    /** From the middle on that way: where the part ends, and from there a little way in, so that one sees on what the line ends. Not into the word. */
    const rim = (way) => {
      const [c, d] = [Math.cos(way), Math.sin(way)];
      let far = 0;
      while (far < long && at(side, x + c * far, y + d * far)) far++;
      const word = Math.min((size * text.length * 0.31) / Math.abs(c || 1e-9), (size * 0.37) / Math.abs(d || 1e-9)) + IN;
      return { out: [x + c * far, y + d * far], end: Math.max(Math.min(far, word), far - IN), c, d };
    };
    const first = rim(came);
    /** How far a line to there runs over the drawing on its way. */
    const over = ([a, b]) => {
      const n = Math.ceil(Math.hypot(a - from[0], b - from[1]));
      let k = 0;
      for (let i = 0; i < n - CELL; i++) if (there(side, from[0] + ((a - from[0]) * i) / n, from[1] + ((b - from[1]) * i) / n)) k++;
      return k;
    };
    const last = [x, y, 1, 0, first.end - 1];
    if (!seam(side, first.out)) return [last, last];
    const most = over(first.out);
    for (let turn = 1; turn <= 8; turn++)
      for (const way of [came - turn * TURN, came + turn * TURN]) {
        const { out, end, c, d } = rim(way);
        const p = [x + c * end, y + d * end, 1, 0, 0];
        if (!seam(side, out) && over(out) <= most && free(side, p, was)) return [p, last];
      }
    return [null, last];
  };
  // One place for both, if there is one: then the dot stays where it is when the page turns into 3D. Best is one that touches nothing else.
  const clear = (side, p) => !seam(side, p);
  const both = sides.length && tip.page === tip.solid && place(tip.page, ['page', 'solid'], clear);
  if (both) tip.page = tip.solid = both;
  else
    for (const side of sides) {
      const was = tip[side];
      const [good, last] = (tip[side] = place(was, [side], clear)) ? [] : edge(was, side);
      tip[side] ??= good ?? place(was, [side]) ?? last;
    }
}
/** The line of a name, straight on from its end and then to its part, and the dot there, if any. way: 1 to the left, -1 to the right, 0 not
 *  at all. to: a place from above. At something fine it ends at the edge and has no dot, which would hide it. */
export function lead([a, b], way, [x, y, , , far]) {
  const from = a - BEND * way;
  const long = Math.hypot(x - from, y - b) || 1;
  const k = far === undefined ? 1 : Math.max(0, 1 - (far + 1) / long);
  const f = (n) => Math.round(n * 10) / 10;
  return { d: `M${a} ${b}h${-BEND * way}L${f(from + (x - from) * k)} ${f(b + (y - b) * k)}`, dot: far === undefined ? [x, y] : null };
}
/** How high a name is with the room round it. tall: how many usual lines it takes. */
const rowOf = (tall) => Math.max(ROW, 7 + 17 * tall);
/** tall: how many lines each name takes. small: only letters stand here, the names are a list under the picture. */
function* put(m, v, seen, words, { small, rim, tall }) {
  const info = yield* points(m, v, seen, words);
  const shown = info.filter((i) => i.first >= 0);
  const n = shown.length;
  const high = shown.map((i) => (small ? ROW : rowOf(tall.get(i.p.id))));
  const X = [rim, v.W - rim];
  const slots = Math.floor((v.H - 15 - HEEL) / STEP) + 1;
  const at = (k) => 15 + k * STEP;
  // What each place would cost each name: how long its line is, how steep, and whether it runs through a printed word. Off the word on
  // its own small ball the dot is taken in the end.
  const print = shown.map((i) => words[i.first].filter((w) => w.page && !(w.id === i.p.id && i.when[i.first].page.most < FEW)).map(({ text, page: [x, y, s] }) => [x, y, s * text.length * 0.3 + 2, s * 0.45]));
  const through = (a, b, list) =>
    list.filter(([x, y, w, h]) => {
      for (let t = 0; t <= 1; t += 0.04) if (Math.abs(a[0] + (b[0] - a[0]) * t - x) < w && Math.abs(a[1] + (b[1] - a[1]) * t - y) < h) return true;
      return false;
    }).length;
  const places = shown.map((i) => (i.when[i.first].both.length ? i.when[i.first].both : i.when[i.first].page.out));
  const things = seen.map((s) => fineThings(s, v));
  const by = letters(m);
  const ids = [...by.keys()];
  const grounds = seen.map((s) => whoseCells(s, ids));
  /** The letters and signs on other parts that it runs over at a moment. */
  const signs = words.map((list) => list.filter((w) => w.page && w.text.trim().length === 1));
  const over = ([a, b], id, s) => signs[s].reduce((n, w) => n + (w.id !== id && away(w.page, a, b) < w.page[2] * 0.45 ? 1 : 0), 0);
  /** What the line of a name costs for what it runs over at a moment: what is fine, a letter, and other parts that have a name. */
  const toll = (l, i, s) => (things[s].length ? SPOIL * spoils(l, things[s]) : 0) + UNREAD * over(l, shown[i].p.id, s) + ASTRAY * strays(l, grounds[s], ids.indexOf(shown[i].p.id) + 1);
  /** The same for all the moments that it is there. */
  const tolls = (l, i) => seen.reduce((sum, _, s) => sum + (shown[i].when[s]?.page.most ? toll(l, i, s) : 0), 0) / seen.length;
  /** Pairs of parts that stand clear of each other: the first left of the second. */
  const reach = places.map((out) => [Math.min(...out.map((p) => p[0])), Math.max(...out.map((p) => p[0]))]);
  const pairs = reach.flatMap(([, to], a) => reach.flatMap(([from], b) => (to < from ? [[a, b]] : [])));
  /** How many of them have their names the other way round. right: which names stand on the right, a bit for each. */
  const turned = (right) => pairs.reduce((sum, [a, b]) => sum + ((right >> a) & 1 && !((right >> b) & 1) ? 1 : 0), 0);
  const dear = (p, x) => Math.abs(p[0] - x) - p[2] * 4 + (p[3] ?? 0);
  const spot = places.map((out) => X.map((x) => out.reduce((a, b) => (dear(b, x) < dear(a, x) ? b : a))));
  const price = shown.map((_, k) =>
    X.map((x, side) =>
      Float32Array.from({ length: slots }, (_, j) => {
        const end = [x, at(j)];
        const tip = print[k].length ? nearest(places[k], end) : spot[k][side];
        return Math.abs(tip[0] - x) + 1.6 * Math.abs(end[1] - tip[1]) + 150 * through(end, tip, print[k]) + tolls([end, tip], k) + (end[1] + high[k] / 2 > v.H - FOOT || end[1] - high[k] / 2 < -4 ? 1e5 : 0);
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
      put.push({ k: names[i], side, slot: end, end: [X[side], at(end)] });
      end = from[i][end];
    }
    return { cost, put };
  };
  const tries = [];
  const ink = seen.map((s) => s.arrows.flatMap(({ id, run }) => run.slice(1).map((p, i) => [run[i], p, id])));
  yield;
  for (let code = 0; code < 1 << n; code++) {
    if (code % 64 === 63) yield;
    let right = 0;
    for (let k = 0; k < n; k++) right += (code >> k) & 1;
    const odd = Math.abs(n - 2 * right);
    if (n > 2 && odd > Math.max(2, n - 4)) continue;
    const a = column(code, 0);
    const b = column(code, 1);
    if (a.cost + b.cost < Infinity) tries.push({ cost: a.cost + b.cost + 30 * odd + TURNED * turned(code), put: [...a.put, ...b.put] }); // else a column has no room for them
  }
  let best = null;
  let clear = null; // the best in which no line crosses another
  /** Where the lines end at every moment if the names stand like that; it is kept if it is the best so far. */
  const look = (t) => {
    const tips = t.put.map(() => []);
    let faults = 0;
    let over = 0; // what the lines run over
    seen.forEach((_, s) => {
      const there = t.put.flatMap(({ k, end }, i) => {
        const w = shown[k].when[s];
        tips[i][s] = null;
        return w?.page.out.length || w?.solid.out.length ? [{ i, w, end, arrows: ink[s].filter((l) => l[2] !== shown[k].p.id), toll: (l) => toll(l, k, s) }] : [];
      });
      const line = (a) => [a.end, a.page ?? a.solid];
      const choose = (a, lines) => {
        a.page = nearest(a.w.both.length ? a.w.both : a.w.page.out, a.end, lines, a.toll);
        a.solid = a.w.both.length ? a.page : nearest(a.w.solid.out, a.end, lines, a.toll);
      };
      /** They choose their places one after another. */
      const inTurn = (row) => {
        const others = (a) => [...row.filter((b) => b !== a).map(line), ...a.arrows];
        row.forEach((a, n) => choose(a, [...row.slice(0, n).map(line), ...a.arrows]));
        // The first had to choose without knowing where the others would point.
        for (const a of row) if (others(a).some((l) => clash(line(a), l))) choose(a, others(a));
        let wrong = 0;
        let long = 0;
        let bad = 0;
        row.forEach((a, n) => {
          const [end, tip] = line(a);
          long += Math.hypot(tip[0] - end[0], tip[1] - end[1]);
          bad += a.toll([end, tip]);
          for (const b of row.slice(0, n)) wrong += clash([end, tip], line(b)) + (beside(tip, line(b)[1]) ? 0.5 : 0);
          // In 3D a line can end elsewhere than on the page.
          for (const b of row.slice(0, n)) if ((a.solid !== a.page || b.solid !== b.page) && a.solid && b.solid && a.page && b.page && cross(end, a.solid, b.end, b.solid)) wrong++;
        });
        return { row, wrong, bad, cost: long + 300 * wrong + bad };
      };
      // Who chooses first gets the best place, and a later one may have to go far round its line: so once from the bottom up, and once from the top down.
      const [{ row, wrong, bad }] = [there, there.map((a) => ({ ...a })).reverse()].map(inTurn).sort((a, b) => a.cost - b.cost);
      for (const a of row) tips[a.i][s] = { page: a.page, solid: a.solid };
      faults += wrong;
      over += bad;
    });
    const cost = t.cost + (1000 * faults + 2 * over) / seen.length; // lines that are long are so at every moment
    const found = { cost, faults, of: t, put: t.put.map(({ k, side, end }, i) => ({ id: shown[k].p.id, name: shown[k].p.name, side, end, tips: tips[i] })) };
    if (!best || cost < best.cost) best = found;
    if (!faults && !(clear && cost >= clear.cost)) clear = found;
  };
  for (const t of tries.sort((a, b) => a.cost - b.cost).slice(0, 16)) {
    yield;
    look(t);
  }
  // Where lines still cross, two names change places: whichever two help most, and again, as long as it helps.
  const total = (put) => put.reduce((sum, { k, side, slot }) => sum + price[k][side][slot], TURNED * turned(put.reduce((right, { k, side }) => right | (side << k), 0)));
  for (let was = null; best?.faults && best !== was; ) {
    was = best;
    const { put, cost } = was.of;
    for (const [i, a] of put.entries())
      for (const b of put.slice(i + 1)) {
        if (high[a.k] !== high[b.k]) continue;
        const [c, d] = [{ ...b, k: a.k }, { ...a, k: b.k }];
        yield;
        const then = put.map((one) => (one === a ? c : one === b ? d : one));
        look({ cost: cost - total(put) + total(then), put: then });
      }
  }
  if (best?.faults) best = clear ?? best;
  for (const { id, side, end, tips } of best?.put ?? [])
    tips.forEach((tip, s) => {
      if (!tip) return;
      const others = best.put.filter((l) => l.id !== id && l.tips[s]);
      const free = (to, p, was) => others.every(({ end: from, tips: { [s]: { [to]: q } } }) => !q || !(clash([end, p], [from, q]) || (beside(p, q) && nearer(p, was, q))));
      besideWords(tip, [end[0] + (side ? -BEND : BEND), end[1]], words[s], seen[s], id, free);
    });
  const names = (best?.put ?? []).map((l) => ({ ...l, letter: by.get(l.id) })).sort((a, b) => (a.letter < b.letter ? -1 : 1));
  return { names, faults: best?.faults ?? 0, hidden: info.filter((i) => i.first < 0).map((i) => i.p.id) };
}

/** How high the names are in two columns. */
function columns(rows) {
  const high = [0, 0];
  for (const r of [...rows].sort((a, b) => b - a)) high[high[0] <= high[1] ? 0 : 1] += (Math.ceil(r / STEP) + 0.5) * STEP;
  return Math.max(...high);
}
/** The size of the picture at a width, and where the eye stands. measure(name): how many pixels wide it is and how many lines it takes. text: how much larger than usual the student has set all text. high: how high it may be. */
export function frame(m, W, measure, text = 1, high = HIGH) {
  const by = letters(m);
  const named = m.scene.parts.filter((p) => by.has(p.id)).map((p) => [p.id, measure(p.name)]);
  const tall = new Map(named.map(([id, s]) => [id, s.lines * text]));
  const column = Math.max(56, ...named.map(([, s]) => s.wide)) + 28;
  const names = columns([...tall.values()].map(rowOf)) + FOOT;
  // Names stand beside the drawing where there is room for both; else letters do, and the names are a list under it.
  const small = W < 480 || W - 2 * column < 0.42 * W || names > high;
  const side = small ? (W < 300 ? 38 : 46) : column;
  const room = { left: side, right: side, top: 18, bottom: 40 };
  const { edge } = view(m, W, 1000, room);
  const need = ((edge[3] - edge[1]) * (W - 2 * side)) / (edge[2] - edge[0]) + 58;
  const H = Math.round(small ? clamp(need, 190, Math.min(300, high)) : clamp(Math.max(need, names), Math.min(250, high), high));
  return { v: view(m, W, H, room), W, H, small, tall, rim: small ? Math.min(30, side - 12) : column - 18 };
}
/** What stands where in it: the names with their lines, and the words printed on parts. Goes on in short stretches. */
export function* placing(m, f) {
  const seen = [];
  for (let n = 0; n <= m.count; n++) {
    seen.push(yield* cells(m.at(n), f.v));
    yield;
  }
  const { at: words, small: cramped } = prints(seen);
  yield;
  return { ...f, seen, words, cramped, ...(yield* put(m, f.v, seen, words, f)) };
}
export const layout = (m, W, measure, text) => whole(placing(m, frame(m, W, measure, text)));
