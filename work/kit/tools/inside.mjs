// The parts as bodies, worked out a second time for the tests: how deep a place in the thing lies in a part, and what a look through a dot meets.
// It shares nothing with src/scene/solid.js, so that a mistake there shows.
import { inked, isIn, present } from '../src/scene/model.js';
import { order } from '../src/scene/raster.js';

/** How far a place on the page is within an outline; outside it is below 0. */
export function depth(loops, x, y) {
  let least = Infinity;
  let odd = false;
  for (const l of loops)
    l.forEach(([ax, ay], i) => {
      const [bx, by] = l[(i + 1) % l.length];
      least = Math.min(least, away(x, y, ax, ay, bx, by));
      if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) odd = !odd;
    });
  return odd ? least : -least;
}
/** How far a place is from the line between two others. */
function away(x, y, ax, ay, bx, by) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
/** The same in the thing itself, z behind the page; before the page it is below 0. */
export function within(g, x, y, z) {
  if (g.shape === 'fill') return Math.min(within(g.home, x, y, z), g.b[3] - y, x - g.b[0], g.b[2] - x); // what its room holds up to there
  const own = z - g.back;
  if (g.way === 'stand') return depth(g.loops, g.axis + Math.hypot(x - g.axis, own), y);
  if (g.way === 'lie') return depth(g.loops, x, g.axis + Math.hypot(y - g.axis, own));
  if (g.way === 'back') return Math.min(depth(g.loops, x, y), own, g.far - own);
  if (g.way !== 'pipe') return -Infinity;
  // As far round its line as it is wide. At its ends it stops flat, and its bends have an edge outside, as on the page.
  let off = Math.min(...g.run.slice(1).map((b, i) => away(x, y, ...g.run[i], ...b)));
  for (let i = 1; i + 1 < g.run.length; i++) {
    const [p, q, r] = [g.run[i - 1], g.run[i], g.run[i + 1]];
    const [a, b] = [[q, p, q], [q, q, r]].map(([o, s, e]) => {
      const [dx, dy, long] = [e[0] - s[0], e[1] - s[1], Math.hypot(e[0] - s[0], e[1] - s[1]) || 1];
      return { along: ((x - o[0]) * dx + (y - o[1]) * dy) / long, off: Math.abs((x - o[0]) * dy - (y - o[1]) * dx) / long };
    });
    if (a.along > 0 && b.along < 0) off = Math.min(off, Math.max(a.off, b.off));
  }
  return Math.min(g.wide / 2 - Math.hypot(off, own), depth(g.loops, x, y));
}
/** The eye before a moment of the picture: look(x, y, slack) follows the look through a place on the page and gives the part that it meets first, further in than `slack`. */
export function looker(pieces, [ex, ey, D]) {
  const turn = new Map(order(pieces).map((i, n) => [pieces[i], n]));
  const solid = pieces.filter((g) => present(g) && !g.empty && !inked(g) && g.shape !== 'spring' && g.rise === 1).sort((a, b) => turn.get(b) - turn.get(a)); // what comes later has taken the place of what was there
  // Of a part there is nothing where a space in it is, nor where one is that belongs to something which has taken its place.
  const air = new Map(solid.map((g) => [g, pieces.filter((q) => q.empty && !q.hidden && (isIn(q, g) || solid.some((h) => h.shape !== 'fill' && turn.get(h) > turn.get(g) && isIn(q, h))))]));
  const near = (g, x, y) => x > g.b[0] - 0.1 && x < g.b[2] + 0.1 && y > g.b[1] - 0.1 && y < g.b[3] + 0.1;
  const look = (x, y, slack = 0) => {
    for (let z = -9.99; z < 16; z += 0.05) {
      const k = (D + z) / D;
      const [a, b] = [ex + (x - ex) * k, ey + (y - ey) * k];
      for (const g of solid) if ((z > g.back || (!g.cut && g.way !== 'back')) && near(g, a, b) && within(g, a, b, z) > slack && !air.get(g).some((q) => near(q, a, b) && within(q, a, b, z) > -slack)) return g;
    }
    return undefined;
  };
  look.airOf = (g) => air.get(g);
  return look;
}
