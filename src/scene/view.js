import { bounds, chord, deepest } from './shape.js';
import { inked } from './model.js';

// The eye. It never moves: before the middle and a little above it, looking straight ahead, so that the page keeps its true
// shape and the drawing lies exactly on the cut.
const RISE = 0.543; // how high the eye is for how far it is: the website's 12.5 up and 23 back
const TIMES = 2.1; // how far it is, for how large the thing is

/** From which z to which z a piece reaches. */
function depth(g) {
  if (g.way === 'back') return [-g.far - g.back, -g.back];
  if (g.turn) return g.turn.deep.map((d) => -d);
  const r = g.way === 'all' ? deepest(g.loops) * g.squash : g.way === 'pipe' ? g.wide / 2 : g.way === 'coil' ? g.w / 2 : g.way === 'lie' ? Math.max(g.b[3] - g.axis, g.axis - g.b[1]) : g.way === 'stand' ? Math.max(g.b[2] - g.axis, g.axis - g.b[0]) : 0;
  const far = g.sides ? chord(g.sides, r, 0, true) : r;
  return [-far - g.back, (g.cut || g.empty ? 0 : far) - g.back];
}
/** The corners of the box that a piece stands in, [x, y, z]: of a copy in a circle where its turn has put them, and of a pipe that goes back on its way round each of its bends. */
function corners(g) {
  const box = ([x0, y0, x1, y1], zs) => zs.flatMap((z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);
  if (g.turn) {
    const { u, axis, cos, sin, back, flat } = g.turn;
    const half = flat.way === 'back' ? flat.far / 2 : depth({ ...flat, back: 0, cut: false })[1];
    return box(flat.b, [-half, half]).map((p) => {
      const a = p[u] - axis;
      return [...[0, 1].map((i) => (i === u ? axis + a * cos + p[2] * sin : p[i])), p[2] * cos - a * sin - back];
    });
  }
  if (g.run?.[0].length > 2) {
    const r = g.wide / 2;
    return g.run.flatMap(([x, y, z]) => box([x - r, y - r, x + r, y + r], [-r - g.back - z, r - g.back - z]));
  }
  return box(g.b, depth(g));
}
/** What a view has to know of every piece, found out in short stretches: it is kept, so that the first view is there at once. */
export function* measured(m) {
  for (let n = 0; n <= m.count; n++)
    for (const g of m.at(n)) {
      if (g.hidden || g.empty || inked(g)) continue;
      corners(g);
      yield;
    }
}
/** m: the model. room: what is kept free at each side for names, in pixels. One view serves every stage, so nothing jumps. */
export function view(m, W, H, room) {
  const all = Array.from({ length: m.count + 1 }, (_, n) => m.at(n)).flat().filter((g) => !g.hidden && !g.empty);
  const solid = all.filter((g) => !inked(g));
  const b = bounds(all.flatMap((g) => g.loops));
  const mx = (b[0] + b[2]) / 2;
  const D = TIMES * Math.max(b[2] - b[0], (b[3] - b[1]) * 1.3);
  // A round plate or a thin wall seen from its edge is a strip in 3D too. Then the eye stands to one side, and it shows its face.
  const edgeOn = (g) => !g.cut && !g.turn && (g.way === 'lie' || (g.way === 'back' && g.far > 3 * g.w)) && g.w < 0.3 * g.h && Math.abs(g.cx - mx) < 0.14 * D;
  const plates = solid.filter(edgeOn);
  const side = plates.length ? (plates.reduce((t, g) => t + g.cx - mx, 0) > 0.01 * D ? -0.3 : 0.3) * D : 0;
  const eye = [mx + side, b[1] + RISE * D, D];
  const put = (x, y, z = 0) => {
    const k = D / (D - z);
    return [eye[0] + (x - eye[0]) * k, eye[1] + (y - eye[1]) * k];
  };
  const edge = bounds([solid.flatMap((g) => corners(g).map((p) => put(...p))), [[b[0], b[1]], [b[2], b[3]]]]);
  const s = Math.min((W - room.left - room.right) / (edge[2] - edge[0]), (H - room.top - room.bottom) / (edge[3] - edge[1]));
  const x0 = (edge[0] + edge[2]) / 2 - (room.left + (W - room.left - room.right) / 2) / s;
  const y1 = (edge[1] + edge[3]) / 2 + (room.top + (H - room.top - room.bottom) / 2) / s;
  const px = (x, y, z = 0) => {
    const [a, c] = put(x, y, z);
    return [(a - x0) * s, (y1 - c) * s];
  };
  return { W, H, s, x0, y1, eye, floor: b[1], box: b, edge, px, page: (X, Y) => [X / s + x0, y1 - Y / s] };
}
/** A piece of the view, so many times larger: what one sees from near. x, y: its top left corner in the whole picture. The eye stays where it is, so page and 3D go on fitting. */
export const close = (v, { x, y, times }) => ({
  ...v,
  s: v.s * times,
  x0: v.x0 + x / v.s,
  y1: v.y1 - y / v.s,
  times,
  px: (...at) => {
    const [a, b] = v.px(...at);
    return [(a - x) * times, (b - y) * times];
  },
  page: (X, Y) => v.page(X / times + x, Y / times + y),
});
/** The same view for a moment on the way from one stage to another: where something is outside of the thing's box then, all of the picture is looked at. */
export const wholly = (v, pieces) => {
  const out = pieces.some((g) => !g.hidden && !inked(g) && [0, 1].some((i) => g.b[i] < v.box[i] - 1e-6 || g.b[i + 2] > v.box[i + 2] + 1e-6));
  return out ? { ...v, edge: [-Infinity, -Infinity, Infinity, Infinity] } : v;
};
/** The same view with k dots for each pixel. */
export const scaled = (v, k) => ({
  ...v,
  W: Math.round(v.W * k),
  H: Math.round(v.H * k),
  s: v.s * k,
  dots: k,
  px: (x, y, z) => v.px(x, y, z).map((q) => q * k),
  page: (X, Y) => v.page(X / k, Y / k),
});
/** The same view with so many dots more on each side. */
export const wider = (v, by) => ({ ...v, W: v.W + 2 * by, H: v.H + 2 * by, x0: v.x0 - by / v.s, y1: v.y1 + by / v.s, px: (...at) => v.px(...at).map((q) => q + by) });
