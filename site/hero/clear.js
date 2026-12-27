// Names keep clear of each other and of what else stands in the box, and go no further for it than they have to.
import { clamp, mix, smooth } from './sheets.js';

const HIGH = 24, ASIDE = 8, OVER = 2, EDGE = 16, NONE = .1;   // how high a name is, how far apart two of them stand side by side and one over the other, how near to the upper and lower edge the middle of one may come; and less than so many pixels is nothing
const BESIDE = 10, STEP = 22;           // how far from the slider's line a name stays, and how high it steps over its own part

// Names in a line, from the left to the right, between two places: each as near as it goes to where it would like to stand; or nothing, if there is no room for all.
function line(names, from, upto) {
  const at = names.map(({ x }) => x); at.forEach((x, i) => { at[i] = Math.max(x, i ? at[i - 1] + names[i - 1].wide + ASIDE : from); });
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], (i < at.length - 1 ? at[i + 1] - ASIDE : upto) - names[i].wide);
  return at.length && at[0] < from ? null : { at, far: at.reduce((s, x, i) => s + Math.abs(x - names[i].x), 0) };
}
// The names over a picture stand in one row. If there is no room for that, some of them stand in a second one above it, as few as it takes.
function rows(names, W) {
  const all = [...names].sort((a, b) => a.x + a.wide / 2 - b.x - b.wide / 2); let best = null;
  for (let up = 0; up < 2 ** all.length; up++) {
    const two = [0, 1].map((k) => all.filter((_, i) => (up >> i & 1) === k)), [low, high] = two.map((l) => line(l, ASIDE, W - ASIDE)), far = low && high && two[1].length * 1e4 + low.far + high.far; if (far !== null && (!best || far < best.far)) best = { far, two, at: [low.at, high.at] };
  }
  if (!best) return; const y = Math.max(all[0].y, best.two[1].length ? EDGE + HIGH + OVER : EDGE); best.two.forEach((l, k) => l.forEach((n, i) => { n.x = best.at[k][i]; n.y = y - k * (HIGH + OVER); }));
}

// `names`: { x, y, wide } each: its left end and its middle, where it would like to stand, and how wide it is; `px`: where across the box its part is; `left`: how far to the left it may go; `row`: it is one of those over the picture.
// `blocks`: [x0, y0, x1, y1] of what stands there already. In the end the names say where they stand.
export function clear(names, blocks, W, H) {
  const free = names.filter((n) => !n.row), over = names.filter((n) => n.row); if (over.length) rows(over, W);
  const box = ({ x, y, wide }) => [x, y - HIGH / 2, x + wide, y + HIGH / 2], lap = (a, b) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])], hold = (n) => { n.x = clamp(n.x, n.left, Math.max(n.left, W - ASIDE - n.wide)); n.y = clamp(n.y, EDGE, H - EDGE); };
  free.forEach(hold);
  for (let turn = 0, busy = true; busy && turn < 40; turn++) {
    busy = false;
    for (const [i, a] of free.entries()) for (const b of [...free.slice(i + 1), ...over]) { const [x, y] = lap(box(a), box(b)), far = (y + OVER) * (a.y <= b.y ? 1 : -1); if (x + ASIDE < NONE || y + OVER < NONE) continue; busy = true; if (b.row) a.y -= far; else { a.y -= far / 2; b.y += far / 2; } }
    for (const n of free) {
      for (const b of blocks) {
        const [x, y] = lap(box(n), b); if (x < NONE || y < NONE) continue; busy = true;   // the shortest way out that does not lead out of the box
        const ways = [[b[0] - n.wide - n.x, 0], [b[2] - n.x, 0], [0, b[1] - HIGH / 2 - n.y], [0, b[3] + HIGH / 2 - n.y]].filter(([u, v]) => n.x + u >= n.left && n.x + u + n.wide <= W - ASIDE && n.y + v >= EDGE && n.y + v <= H - EDGE), [u, v] = ways.sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]))[0] ?? [0, 0]; n.x += u; n.y += v;
      }
      hold(n);
    }
  }
}
// The names of the whole picture and the slider's line. At its left there is the book, so no name stands there. When the line has passed the part of a name (`px`), and there is room for the name beside the others, it comes (`turn`: where the line stands then),
// and goes along with the line until it is at `home`. Those over the picture get their rows here, in the order in which they come: the lower one, if they need not wait longer for that.
export function turns(names, W) {
  const there = [], fits = (x) => { along(there, x); return there.every((n) => n.x + n.wide <= W - ASIDE); }, wait = ({ px }) => { let x = Math.ceil(Math.min(px, W)); while (x > 0 && !fits(x)) x--; return x; }, low = EDGE + HIGH + OVER;
  for (const n of [...names].sort((a, b) => b.px - a.px)) { n.on = true; there.push(n); if (n.row) n.y = low; n.turn = wait(n); if (!n.row) continue; n.y = EDGE; const turn = wait(n); if (turn > n.turn + 1) n.turn = turn; else n.y = low; }
}
// Where they stand while the line is at `x`. They push each other along, and one that is about to come gets its room bit by bit, so that no other one has to jump out of its way.
// One that is at home at the left of its part steps over it, or under it if it stands lower: so it never covers the place that its line goes to.
export function along(names, x) {
  const all = [...names].sort((a, b) => a.home - b.home);
  all.forEach((n, i) => { n.x = Math.max(n.home, x + BESIDE); step(n); for (const m of all.slice(0, i)) if (HIGH + OVER - Math.abs(m.y - n.y) >= NONE) n.x = Math.max(n.x, m.x + (m.wide + ASIDE) * (m.on ? 1 : clamp(1 - (x - m.turn) / (m.wide + ASIDE), 0, 1))); step(n); });
}
function step(n) { if (n.row || n.home > n.px) return; const over = n.py - STEP, to = n.level < n.py + OVER && over >= EDGE ? Math.min(n.level, over) : Math.max(n.level, n.py + STEP); n.y = mix(n.level, to, smooth(n.px - 44, n.px - 4, n.x + n.wide)); }
// Where the line of a name over the picture begins: under its middle, or where no other name stands under it; and how far down it has to go straight on.
export function under(name, names) {
  const low = names.filter((n) => n !== name && n.y > name.y && n.x < name.x + name.wide && n.x + n.wide > name.x), from = name.x + 6, upto = name.x + name.wide - 6, middle = (from + upto) / 2;
  const free = low.reduce((all, n) => all.flatMap(([a, b]) => [[a, Math.min(b, n.x - 4)], [Math.max(a, n.x + n.wide + 4), b]].filter(([a, b]) => b > a)), [[from, upto]]).map(([a, b]) => clamp(middle, a, b)).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  return [free[0] ?? middle, Math.max(name.y + 20, ...low.map((n) => n.y + 14))];
}
