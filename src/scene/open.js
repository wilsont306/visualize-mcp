// Where each space is open, seen on the page: into another space, or to the air on a side. An author can miss that in a small
// picture: a thin wall left standing between a pipe and its tank, a shaft that ends below the ground.
import { flatWho } from './raster.js';

const ENOUGH = 4; // so many dots side by side are an opening, or a third of what is narrower than that
const SIDES = [['to the right', 1, 0], ['to the left', -1, 0], ['above', 0, -1], ['below', 0, 1]];
const ALL = 'on all sides';
const [AIR, WALL] = [0, -1];

/** For each space, by its key: a set of what it opens into, ids of other spaces and sides. pieces: one moment. v: a view of it. */
export function openings(pieces, v) {
  const { W, H } = v;
  const who = flatWho(pieces, v);
  // A liquid is its space. Everything else that is there is a wall.
  const owner = [AIR, ...pieces.map((g) => (g.shape === 'fill' ? pieces.indexOf(g.home) + 1 : g.empty ? pieces.indexOf(g) + 1 : WALL))];
  const narrow = (k) => Math.min(pieces[k - 1].w, pieces[k - 1].h) * v.s;
  const out = new Map(pieces.filter((g) => g.empty && !g.hidden && !g.back).map((g) => [g.key, new Set()]));
  const meets = new Map(); // space -> of each space next to it, how many dots
  const mouths = new Map(); // a dot at the air -> its space, and at which of its sides the air is
  for (let y = 1; y + 1 < H; y++)
    for (let x = 1, o = y * W + 1; x + 1 < W; x++, o++) {
      const k = who[o];
      const me = owner[k];
      if (me <= 0 || (who[o - 1] === k && who[o + 1] === k && who[o - W] === k && who[o + W] === k)) continue;
      SIDES.forEach(([, dx, dy], side) => {
        const next = owner[who[o + dy * W + dx]];
        if (next === me || next === WALL) return;
        if (next === AIR) {
          if (!mouths.has(o)) mouths.set(o, { me, at: [0, 0, 0, 0] });
          mouths.get(o).at[side]++;
        } else {
          if (!meets.has(me)) meets.set(me, new Map());
          meets.get(me).set(next, (meets.get(me).get(next) ?? 0) + 1);
        }
      });
    }
  const add = (me, to) => out.get(pieces[me - 1].key)?.add(to);
  for (const [me, nexts] of meets) for (const [next, dots] of nexts) if (dots >= Math.min(ENOUGH, narrow(me) / 3, narrow(next) / 3) && pieces[next - 1].id !== pieces[me - 1].id) add(me, pieces[next - 1].id);
  // Dots side by side are one mouth. It looks where most of them do.
  while (mouths.size) {
    const [[from, { me }]] = mouths;
    const sum = [0, 0, 0, 0];
    for (const todo = [from]; todo.length; ) {
      const o = todo.pop();
      const dot = mouths.get(o);
      if (dot?.me !== me) continue;
      mouths.delete(o);
      dot.at.forEach((n, side) => (sum[side] += n));
      for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) todo.push(o + dy * W + dx);
    }
    const most = Math.max(...sum);
    if (most >= Math.min(ENOUGH, narrow(me) / 3)) add(me, sum.filter((n) => n > most / 3).length > 2 ? ALL : SIDES[sum.indexOf(most)][0]);
  }
  return out;
}

/** The same for a part with all its copies, in words: "into tunnel, 1 of 4 above". '' when it is closed all round. */
export function opensInto(pieces, all, id) {
  const mine = pieces.filter((g) => g.id === id && all.has(g.key)).map((g) => all.get(g.key));
  const count = new Map();
  for (const to of mine.flatMap((set) => [...set])) count.set(to, (count.get(to) ?? 0) + 1);
  const side = (to) => to === ALL || SIDES.some(([s]) => s === to);
  return [...count]
    .sort(([a, m], [b, n]) => n - m || side(a) - side(b))
    .map(([to, n]) => `${n < mine.length ? `${n} of ${mine.length} ` : ''}${side(to) ? to : `into ${to}`}`)
    .join(', ');
}
