// The 3D rig: an object made of solid parts, posed by keyframes. A part hangs from another: it turns on a hinge, is pushed
// along (slide) or is fixed to it; it can also be a rod, spring or string between two others, which follows both, or a
// tube along a path. The model writes the parts and the poses; this works out the pose at any time, easing between
// keyframes, so the page can play a move slowly, scrub it and step from one keyframe to the next, and where each part
// stands in it (framesAt, boxesAt). Numbers only, no drawing. Lengths are in the model's own units, angles in degrees, and
// a matrix is 16 numbers by columns, as three.js has them. The format is in docs/lesson-format.md.

const ease = (x) => x * x * (3 - 2 * x); // smoothstep: each move starts and ends gently
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a = [0, 0, 0], b = [0, 0, 0], k) => [0, 1, 2].map((i) => lerp(a[i], b[i], k));
// A table of parts by their ids. It has nothing but these, as a part may be called "constructor", which every other table has.
const byId = (entries) => Object.assign(Object.create(null), Object.fromEntries(entries));
// The entries of a table that two keyframes have, each between the two.
const blend = (a, b, mix, f) => byId(Object.keys(a).map((id) => [id, mix(a[id], b[id], f)]));

// The one part all others hang from. A part between two others may leave out its parent, which is then the root.
export const isRoot = (p) => p.parent === undefined && p.between === undefined;

// Where a model that does not say is first seen from, in degrees: round to the right from the front, and up.
export const VIEW = [29, 23];

// The pose at time t:
//   joints: each hinge's angle, by part id; slide: how far each part that is ever pushed is from its place; turn and move:
//     the root's. One a keyframe leaves out keeps its value from the keyframe before (or 0 at the start).
//   caption, names, arrows, flow: those of the keyframe last passed (at a keyframe's time, that keyframe), whose number is
//     index. They are of their own pose only.
//   hidden: by part id, how far a part is gone, from 0 to 1 (not there). It has only parts that are gone or fading: those a
//     keyframe hides, what hangs from them, and what is between them and others.
//   half: by part id, how far a part between two others is only half there (a bond half made), from 0 to 1, in the same way.
export function poseAt(rig, t) {
  const frames = filled(rig);
  const last = frames.length - 1;
  if (t <= frames[0].t) return { ...frames[0], index: 0 };
  if (t >= frames[last].t) return { ...frames[last], index: last };
  let k = 0;
  while (frames[k + 1].t <= t) k++;
  const [a, b] = [frames[k], frames[k + 1]];
  const f = ease((t - a.t) / (b.t - a.t));
  const faded = (one, other) => byId(Object.keys({ ...one, ...other }).map((id) => [id, lerp(one[id] ?? 0, other[id] ?? 0, f)]).filter(([, far]) => far > 0));
  return {
    t,
    joints: blend(a.joints, b.joints, lerp, f),
    slide: blend(a.slide, b.slide, lerp3, f),
    turn: lerp3(a.turn, b.turn, f),
    move: lerp3(a.move, b.move, f),
    hidden: faded(a.hidden, b.hidden),
    half: faded(a.half, b.half),
    caption: a.caption,
    names: a.names,
    arrows: a.arrows,
    flow: a.flow,
    index: k,
  };
}

// Keyframes with every joint, slide, turn and move written out, carried forward from the frame before, and with what is of
// one pose only as it is there.
const cache = new WeakMap();
export function filled(rig) {
  if (cache.has(rig)) return cache.get(rig);
  const hinged = rig.parts.filter((p) => p.parent !== undefined && p.axis !== undefined).map((p) => p.id);
  const pushed = new Set(rig.keyframes.flatMap((k) => Object.keys(k.slide ?? {})));
  let prev = {
    joints: byId(hinged.map((id) => [id, 0])),
    slide: byId([...pushed].map((id) => [id, [0, 0, 0]])),
    turn: [0, 0, 0],
    move: [0, 0, 0],
  };
  const over = (one, other) => Object.assign(byId([]), one, other);
  const whole = (ids) => byId([...ids].map((id) => [id, 1]));
  const out = rig.keyframes.map((k) => {
    prev = { joints: over(prev.joints, k.joints), slide: over(prev.slide, k.slide), turn: k.turn ?? prev.turn, move: k.move ?? prev.move };
    return { t: k.t, caption: k.caption ?? '', ...prev, names: over(k.names), arrows: k.arrows ?? [], flow: over(k.flow), hidden: whole(goneWith(rig, k.hide)), half: whole(k.half ?? []) };
  });
  cache.set(rig, out);
  return out;
}

// The ids of the parts that are not there when those in hide are not: they, what hangs from them, and each part between two
// of which one is gone.
export function goneWith(rig, hide = []) {
  const gone = new Set(hide);
  if (gone.size) for (const p of partOrder(rig)) if (gone.has(p.parent) || p.between?.some((id) => gone.has(id))) gone.add(p.id);
  return gone;
}

export const duration = (rig) => rig.keyframes.at(-1).t;

// Parts in an order where each comes after its parent (the root first), and a part between two others after both, for
// building the scene.
const orders = new WeakMap();
export function partOrder(rig) {
  if (orders.has(rig)) return orders.get(rig);
  const out = [];
  const placed = new Set();
  while (out.length < rig.parts.length) {
    const before = out.length;
    for (const p of rig.parts) {
      if (!placed.has(p.id) && (!p.parent || placed.has(p.parent)) && (p.between ?? []).every((id) => placed.has(id))) {
        out.push(p);
        placed.add(p.id);
      }
    }
    if (out.length === before) throw new Error('the parts form a loop');
  }
  orders.set(rig, out);
  return out;
}

// ---- Where each part stands ---------------------------------------------------------------------------------------

const NOWHERE = [0, 0, 0];
const rad = (d) => (d * Math.PI) / 180;
const minus = (a, b) => a.map((v, i) => v - b[i]);
const along = (a, way, far) => a.map((v, i) => v + way[i] * far);
const sizeOf = (v) => Math.hypot(...v);

// Matrices. times(a, b) does b first.
function times(a, b) {
  const out = new Array(16);
  for (let i = 0; i < 16; i++) {
    const [row, col] = [i & 3, i & 12];
    out[i] = a[row] * b[col] + a[row + 4] * b[col + 1] + a[row + 8] * b[col + 2] + a[row + 12] * b[col + 3];
  }
  return out;
}
const from3 = (x, y, z, at = NOWHERE) => [...x, 0, ...y, 0, ...z, 0, ...at, 1];
const moved = (at) => from3([1, 0, 0], [0, 1, 0], [0, 0, 1], at);
const TURNED = {
  x: (c, s) => from3([1, 0, 0], [0, c, s], [0, -s, c]),
  y: (c, s) => from3([c, 0, -s], [0, 1, 0], [s, 0, c]),
  z: (c, s) => from3([c, s, 0], [-s, c, 0], [0, 0, 1]),
};
const turned = (axis, angle) => TURNED[axis](Math.cos(rad(angle)), Math.sin(rad(angle)));
// Three angles in one, as three.js has them (Euler XYZ): about z first, then y, then x.
const tilted = ([x, y, z]) => times(turned('x', x), times(turned('y', y), turned('z', z)));
const tilts = new WeakMap(); // how a part is set in, which is the same in every pose
const tiltOf = (p) => tilts.get(p) ?? tilts.set(p, tilted(p.tilt)).get(p);
// A point of a matrix's own space, outside it.
export const outOf = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]);

// Each part's own space at time t (or in a pose), in the model's: a Map from its id to a matrix. Its hinge is at 0 there,
// its middle at its offset, and its children hang in it. A part between two others has its middle at 0 there, and goes
// along y from the one to the other, as far as boxesAt says.
export function framesAt(rig, t) {
  const pose = typeof t === 'number' ? poseAt(rig, t) : t;
  const frames = new Map();
  for (const p of partOrder(rig)) {
    if (p.between) {
      const [a, b] = linkEnds(rig, p, frames);
      frames.set(p.id, lying(a, b));
      continue;
    }
    const root = isRoot(p);
    const at = along(p.at ?? NOWHERE, root ? pose.move : (pose.slide[p.id] ?? NOWHERE), 1);
    let own = root ? tilted(pose.turn) : p.axis === undefined ? null : turned(p.axis, pose.joints[p.id] ?? 0);
    if (p.tilt) own = own ? times(own, tiltOf(p)) : tiltOf(p).slice();
    own ??= moved(NOWHERE);
    [own[12], own[13], own[14]] = at;
    frames.set(p.id, root ? own : times(frames.get(p.parent), own));
  }
  return frames;
}

// The two ends of a part between two others, in the model's space: their middles, or where the line between these comes out
// of one that is a ball. frames: where the others stand (framesAt).
export function linkEnds(rig, { between }, frames) {
  const ends = between.map((id) => rig.parts.find((p) => p.id === id));
  const middles = ends.map((p) => outOf(frames.get(p.id), partBox(p)?.middle ?? NOWHERE));
  const apart = minus(middles[1], middles[0]);
  const far = sizeOf(apart);
  const radius = ends.map((p) => (p.shape === 'atom' || p.shape === 'sphere' ? p.size[0] / 2 : 0));
  if (far <= radius[0] + radius[1]) return middles;
  const way = apart.map((v) => v / far);
  return [along(middles[0], way, radius[0]), along(middles[1], way, -radius[1])];
}
// The space of a rod from a to b: its middle at 0, its length along y.
function lying(a, b) {
  const far = sizeOf(minus(b, a));
  const y = far > 0 ? minus(b, a).map((v) => v / far) : [0, 1, 0];
  const beside = Math.abs(y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const z = cross(beside, y);
  const unit = z.map((v) => v / sizeOf(z));
  return from3(cross(y, unit), y, unit, along(a, minus(b, a), 0.5));
}

// The part whose axis an arrow of kind "turn" goes round when it does not say: the part it is on, or the nearest it hangs from
// that has an axis, as a flywheel fixed to a crank turns with that. undefined: there is none. A part between two others has none.
export function turnsWith(parts, id) {
  const known = new Map(parts.map((p) => [p.id, p]));
  const passed = new Set(); // parents may go round in a loop, in a model not yet checked
  for (let p = known.get(id); p && p.between === undefined && p.parent !== undefined && !passed.has(p); p = known.get(p.parent)) {
    if (p.axis !== undefined) return p;
    passed.add(p);
  }
  return undefined;
}

// How wide the opening of a ring is, and of a magnet that is bent, as a share of its width.
export const HOLE = 0.6;

// The box a part fills in its own space: { middle, centre, half }. middle is the part's own middle (its offset), where a
// part between two others ends. centre and half are the box of what is drawn: of a ring with an arc only that piece, and of a
// path all of it, with its thickness. Null for a part between two others, whose length is another in each pose.
export function partBox(p) {
  if (p.between) return null;
  if (p.path) {
    const low = [0, 1, 2].map((i) => Math.min(...p.path.map((q) => q[i])) - p.thick / 2);
    const high = [0, 1, 2].map((i) => Math.max(...p.path.map((q) => q[i])) + p.thick / 2);
    const centre = low.map((v, i) => (v + high[i]) / 2);
    return { middle: centre, centre, half: high.map((v, i) => (v - low[i]) / 2) };
  }
  const middle = p.offset ?? NOWHERE;
  const half = p.size.map((v) => v / 2);
  if (!p.arc) return { middle, centre: middle, half };
  // The ends of the arc, and each quarter it goes past, on the inner and the outer edge.
  const [from, to] = p.arc;
  const angles = [from, to];
  for (let q = Math.ceil(from / 90) * 90; q < to; q += 90) angles.push(q);
  const spots = angles.flatMap((d) => [1, p.hole ?? HOLE].map((r) => [Math.cos(rad(d)) * r * half[0], Math.sin(rad(d)) * r * half[1]]));
  const [x, y] = [0, 1].map((i) => [Math.min(...spots.map((s) => s[i])), Math.max(...spots.map((s) => s[i]))]);
  return { middle, centre: along(middle, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 0], 1), half: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, half[2]] };
}

// Every part's box at time t (or in a pose), in the model's space: { id, matrix, half, gone }. The box is centred on 0 in
// the matrix's space, with half its size to each side. gone: from 0 to 1, as in poseAt.
export function boxesAt(rig, t) {
  const pose = typeof t === 'number' ? poseAt(rig, t) : t;
  const frames = framesAt(rig, pose);
  return rig.parts.map((p) => {
    const gone = pose.hidden[p.id] ?? 0;
    if (p.between) {
      const [a, b] = linkEnds(rig, p, frames);
      return { id: p.id, matrix: frames.get(p.id), half: [p.thick / 2, sizeOf(minus(b, a)) / 2, p.thick / 2], gone };
    }
    const { centre, half } = partBox(p);
    return { id: p.id, matrix: times(frames.get(p.id), moved(centre)), half, gone };
  });
}
