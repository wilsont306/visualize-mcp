// What a 3D model that holds to the rules (rig.js) could still do better, for teach's reply: a part that hangs in the air,
// one that turns into another, gears that don't mesh, a named part behind others, a colour no part has, a part nobody can
// see, a pose that points at nothing, an arrow that goes round against its part. A remark can cost the student a lesson written
// again, so each is made only where it is sure: the shapes are taken as larger than they are to say that two are apart, and as smaller to say that one is in the other.
// Server only: the page does not load it.
import { kinds } from '../page/rignames.js';
import { boxesAt, filled, framesAt, HOLE, isRoot, linkEnds, outOf, partBox, poseAt, turnsWith, VIEW } from '../engines/rig.js';

const MOST = 3; // remarks on one model
const POSES = 12; // looked at, of a move with more

const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const quoted = (ids) => list(ids.map((id) => `"${id}"`));
const at = (t) => `${Number(t.toFixed(2))} s`;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => a.map((v, i) => v - b[i]);
const far = (a, b) => Math.hypot(...minus(a, b));
const rad = (d) => (d * Math.PI) / 180;

// Looking at a model takes work, and a lesson can hold many large ones. So there is so much of it for all the models of a lesson,
// counted in looks at one box (enters), and not in time, which other programs change. Once it is spent nothing more is said.
export const WORK = 300000;
const SPENT = Symbol('spent');
let work = { left: WORK }; // of the lesson looked at now
const takes = (looks) => {
  if ((work.left -= looks) < 0) throw SPENT;
};

/** The remarks on every 3D model of a lesson that checkLesson passed. A part is called as on the drawing of the steps that play the model. */
export function modelNotes(lesson, budget = { left: WORK }) {
  return lesson.blocks.filter((b) => b.type === 'rig').flatMap((b) => {
    const drawn = new Set(lesson.blocks.filter((s) => s.type === 'steps' && s.items.some((i) => i.rig === b.id)).map((s) => s.diagram));
    const labels = lesson.blocks.filter((d) => d.type === 'diagram' && drawn.has(d.id)).flatMap((d) => d.labels ?? []);
    return rigNotes(b, Object.fromEntries(labels.map((l) => [l.on, l.text])), budget);
  });
}

/** The remarks on a rig block that checkLesson passed, the worst first. names: what a part is called elsewhere in the lesson, by its id. budget: the work left for it (WORK). */
export function rigNotes(b, names = {}, budget = { left: WORK }) {
  work = budget;
  const notes = [];
  try {
    const frames = filled(b);
    const step = Math.max(1, (frames.length - 1) / (POSES - 1));
    const times = [...new Set(Array.from({ length: Math.min(POSES, frames.length) }, (_, i) => frames[Math.round(i * step)].t))];
    const stands = standing(b);
    const others = (all) => [...new Map(all.map((s) => [s.parts, s]).reverse()).values()].reverse(); // the first of those that stand the same
    const poses = others(times.map(stands));
    const between = others(times.slice(1).map((t, i) => stands((times[i] + t) / 2)));
    const looks = [() => into(b, poses, between), () => gears(b), () => behind(b, stands), () => against(b), () => afloat(b, poses), () => hands(b), () => colours(b), () => unseen(b, poses), () => pointless(b, names), () => alike(b, stands), () => unturned(b), () => idle(b)];
    for (const look of looks) if (notes.length < MOST) notes.push(...look());
  } catch (err) {
    if (err !== SPENT) throw err;
  }
  return notes.slice(0, MOST).map((note) => `In the 3D model "${b.id}" ${note}`);
}

// ---- Where the parts stand ----------------------------------------------------------------------------------------

// How much of a shape's box is surely full of it, to each side of its middle. What is not here (a hand, a spring, a beaker)
// is open, or bent, and nothing is said of what stands in it.
const FULL = {
  box: [1, 1, 1],
  battery: [0.7, 0.9, 0.7],
  cylinder: [0.7, 1, 0.7],
  magnet: [1, 1, 1],
  sphere: [0.57, 0.57, 0.57],
  atom: [0.57, 0.57, 0.57],
  gear: [0.55, 0.55, 0.8],
};
// A piece of a part, as a box: its middle and half its size, in the space it is given in.
const block = (matrix, middle, half) => ({
  middle: outOf(matrix, middle),
  axes: [0, 4, 8].map((k) => [matrix[k], matrix[k + 1], matrix[k + 2]]),
  half,
});
// A ring, or the piece of one that is there, as boxes along it: full, the largest ones in it; or the smallest ones round it.
function sectors(p, matrix, { middle }, full) {
  const [from, to] = p.arc ?? [0, 360];
  const pieces = Math.ceil((to - from) / 45);
  const hole = p.shape === 'coil' ? 0.7 : (p.hole ?? HOLE);
  const turn = rad(to - from) / pieces / 2;
  const [x, y, z] = p.size.map((v) => v / 2);
  const low = full ? hole : hole * Math.cos(turn);
  const high = full ? Math.cos(turn) : 1;
  if (low >= high) return [];
  return Array.from({ length: pieces }, (_, i) => {
    const a = rad(from) + (2 * i + 1) * turn;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // Of an oval ring the box is as wide as the wider way for what is round it, and as the narrower for what is in it.
    const r = full ? Math.min(x, y) : Math.max(x, y);
    const own = [matrix.slice(0, 3), matrix.slice(4, 7), matrix.slice(8, 11)];
    const mix = (u, v) => own[0].map((q, k) => q * u + own[1][k] * v);
    return {
      middle: outOf(matrix, [middle[0] + (c * x * (low + high)) / 2, middle[1] + (s * y * (low + high)) / 2, middle[2]]),
      axes: [mix(c, s), mix(-s, c), own[2]],
      half: [(r * (high - low)) / 2, r * (full ? hole : 1) * Math.sin(turn), z],
    };
  });
}
const NONE = [];
// The boxes a part is made of: round it, or (full) in it.
function pieces(b, p, frames, full) {
  const matrix = frames.get(p.id);
  if (p.between || p.path) {
    if (full) return NONE;
    if (p.path) return p.path.slice(1).map((to, i) => rod(outOf(matrix, p.path[i]), outOf(matrix, to), p.thick));
    return [rod(...linkEnds(b, p, frames), p.thick)];
  }
  const box = partBox(p);
  if (p.shape === 'coil' && p.kind !== 'round') {
    if (full) return NONE;
    const [x, y, z] = p.size.map((v) => v / 2);
    const w = p.size[2] < 0.6 * Math.min(p.size[0], p.size[1]) ? 0.13 : 0.08; // a flat one is wound in more layers
    const bars = [[(1 - w) * x, 0, w * x, y], [(w - 1) * x, 0, w * x, y], [0, (1 - w) * y, x, w * y], [0, (w - 1) * y, x, w * y]]; // its four sides
    return bars.map(([u, v, wide, high]) => block(matrix, [box.centre[0] + u, box.centre[1] + v, box.centre[2]], [wide, high, z]));
  }
  if (p.shape === 'ring' || p.shape === 'coil' || p.arc) return sectors(p, matrix, box, full);
  const share = full ? FULL[p.shape] : [1, 1, 1];
  return share ? [block(matrix, box.centre, box.half.map((v, i) => v * share[i]))] : NONE;
}
function rod(a, b, thick) {
  const long = far(a, b);
  const way = long > 0 ? minus(b, a).map((v) => v / long) : [0, 1, 0];
  const beside = Math.abs(way[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const side = cross(way, beside);
  const unit = side.map((v) => v / Math.hypot(...side));
  return { middle: a.map((v, i) => (v + b[i]) / 2), axes: [unit, way, cross(unit, way)], half: [thick / 2, long / 2 + thick / 2, thick / 2] };
}
// The model in one pose: each part's boxes round it and in it, the ball round these, and whether it is there. Poses in which all
// stands the same are one and the same, so that nothing is looked at twice.
function standing(b) {
  const known = new Map();
  return (t) => {
    takes(b.parts.length);
    const pose = poseAt(b, t);
    const key = JSON.stringify([pose.joints, pose.slide, pose.turn, pose.move, Object.keys(pose.hidden).sort()]);
    if (!known.has(key)) known.set(key, stand(b, pose));
    return { t, ...known.get(key) };
  };
}
function stand(b, pose) {
  takes(10 * b.parts.length);
  const frames = framesAt(b, pose);
  const parts = b.parts.map((p) => {
    const outer = pieces(b, p, frames, false);
    const middle = [0, 1, 2].map((i) => outer.reduce((sum, q) => sum + q.middle[i], 0) / outer.length);
    return { p, outer, inner: pieces(b, p, frames, true), middle, reach: Math.max(...outer.map((q) => far(q.middle, middle) + Math.hypot(...q.half))), gone: pose.hidden[p.id] > 0 };
  });
  return { parts };
}
const cornersOf = ({ middle, axes, half }, by = 1) =>
  Array.from({ length: 8 }, (_, k) => middle.map((v, i) => v + axes.reduce((sum, axis, j) => sum + (k & (1 << j) ? by : -by) * half[j] * axis[i], 0)));
const holds = ({ middle, axes, half }, point) => axes.every((axis, j) => Math.abs(dot(minus(point, middle), axis)) <= half[j] * 1.001);

// How far two boxes are apart along the way that shows it best; below 0, how deep they are in each other.
function gap(a, b) {
  takes(5);
  const apart = minus(b.middle, a.middle);
  const across = a.axes.flatMap((u) => b.axes.map((v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]));
  let most = -Infinity;
  for (const way of [...a.axes, ...b.axes, ...across]) {
    const long = Math.hypot(...way);
    if (long < 1e-6) continue;
    const reach = ({ axes, half }) => axes.reduce((sum, axis, j) => sum + half[j] * Math.abs(dot(axis, way)), 0);
    most = Math.max(most, (Math.abs(dot(apart, way)) - reach(a) - reach(b)) / long);
  }
  return most;
}
// Whether two parts are surely further apart than so much.
const apart = (a, b, room) => far(a.middle, b.middle) - a.reach - b.reach > room || a.outer.every((x) => b.outer.every((y) => gap(x, y) > room));
// How wide the model is, over all its poses.
const span = (poses) => {
  const points = poses.flatMap(({ parts }) => parts.flatMap((q) => [0, 1, 2].map((i) => [i, q.middle[i] - q.reach, q.middle[i] + q.reach])));
  return Math.max(...[0, 1, 2].map((i) => Math.max(...points.filter((q) => q[0] === i).map((q) => q[2])) - Math.min(...points.filter((q) => q[0] === i).map((q) => q[1]))));
};

// ---- What is before what ------------------------------------------------------------------------------------------

const toViewer = ([round, up]) => [Math.sin(rad(round)) * Math.cos(rad(up)), Math.sin(rad(up)), Math.cos(rad(round)) * Math.cos(rad(up))];
const isClear = (p) => p.tone === 'glass' || ['beaker', 'bulb', 'lens'].includes(p.shape); // seen through

// How far from a point, the way given, a box (or the ball or the rod in it) begins that lies further on: 0 from inside it,
// Infinity where it is missed.
function enters({ middle, axes, half, round }, point, way) {
  takes(1);
  const own = minus(point, middle);
  const o = axes.map((axis, j) => dot(own, axis) / half[j]);
  const d = axes.map((axis, j) => dot(way, axis) / half[j]);
  let [from, to] = [0, Infinity];
  const flat = round === undefined ? [0, 1, 2] : round === 'ball' ? [] : [round];
  for (const j of flat) {
    if (Math.abs(d[j]) < 1e-9) {
      if (Math.abs(o[j]) > 1) return Infinity;
      continue;
    }
    const [a, c] = [(-1 - o[j]) / d[j], (1 - o[j]) / d[j]];
    from = Math.max(from, Math.min(a, c));
    to = Math.min(to, Math.max(a, c));
  }
  const curved = [0, 1, 2].filter((j) => !flat.includes(j));
  if (curved.length) {
    const sum = (u, v) => curved.reduce((all, j) => all + u[j] * v[j], 0);
    const [a, h, c] = [sum(d, d), sum(o, d), sum(o, o) - 1];
    if (a < 1e-12) {
      if (c > 0) return Infinity;
    } else {
      const k = h * h - a * c;
      if (k < 0) return Infinity;
      from = Math.max(from, (-h - Math.sqrt(k)) / a);
      to = Math.min(to, (-h + Math.sqrt(k)) / a);
    }
  }
  return to > from + 1e-9 ? from : Infinity;
}
// A part as it is seen: round where it is round. A shape one sees past (a wheel's spokes, a spring) hides nothing.
const ROUND = { sphere: 'ball', atom: 'ball', cylinder: 1, battery: 1, bolt: 1, cone: 1, gear: 2, pulley: 2, wheel: 2, lens: 2 };
const SLIM = { cone: 0.6, bolt: 0.7, hand: 0.5, arrow: 0.6 }; // what of the box is there, about
const OPEN = ['wheel', 'spring'];
const looks = ({ p, outer }) => outer.map((q) => {
  const by = SLIM[p.shape] && !p.between ? SLIM[p.shape] : 1;
  return { ...q, half: q.half.map((v) => v * by), round: p.between || p.path ? 1 : ROUND[p.shape] };
});
// How much of a part others hide from there (share, 0 to 1), and by which part how many of the places looked at
// are (by, by its number; only where who is asked). counts: whether a part can hide it, by its number.
const DOTS = 11; // looked at, across the part
const FEW = 5; // for a first look, where many sides are gone through
function hidden(parts, target, view, { counts = () => true, who = false, dots = DOTS } = {}) {
  const [mine, ahead] = [looks(target), toViewer(view)];
  const right = toViewer([view[0] + 90, 0]);
  const up = [ahead[1] * right[2] - ahead[2] * right[1], ahead[2] * right[0] - ahead[0] * right[2], ahead[0] * right[1] - ahead[1] * right[0]];
  const { middle, reach } = target;
  const beside = ({ middle: m, reach: r }) => Math.hypot(dot(minus(m, middle), right), dot(minus(m, middle), up)) < r + reach;
  const walls = parts.flatMap((q, j) => (q !== target && !q.gone && counts(j) && !isClear(q.p) && !OPEN.includes(q.p.shape) && beside(q) ? [{ j, solids: looks(q) }] : []));
  const corners = mine.flatMap((q) => cornersOf(q)).map((c) => [dot(minus(c, middle), right), dot(minus(c, middle), up)]);
  const [x, y] = [0, 1].map((k) => [Math.min(...corners.map((c) => c[k])), Math.max(...corners.map((c) => c[k]))]);
  const away = 2 * Math.max(...parts.map((q) => far(q.middle, middle) + q.reach)); // from further off than all of it
  const back = ahead.map((v) => -v);
  const by = new Map();
  let [all, gone] = [0, 0];
  for (let k = 0; k < dots * dots; k++) {
    const [u, v] = [x[0] + ((x[1] - x[0]) * ((k % dots) + 0.5)) / dots, y[0] + ((y[1] - y[0]) * (Math.floor(k / dots) + 0.5)) / dots];
    const eye = middle.map((m, n) => m + u * right[n] + v * up[n] + away * ahead[n]);
    const at = Math.min(...mine.map((q) => enters(q, eye, back)));
    if (at === Infinity) continue;
    all++;
    const before = ({ solids }) => solids.some((q) => enters(q, eye, back) < at - 1e-6);
    if (!who) gone += walls.some(before);
    else {
      const them = walls.filter(before);
      if (them.length) gone++;
      for (const { j } of them) by.set(j, (by.get(j) ?? 0) + 1);
    }
  }
  return { share: all ? gone / all : 0, by };
}
// Whether at least half of the letters on a part is behind others from there. Only an atom's sign, which turns to who looks, and
// what is printed on a box are looked at: on what is round the letters stand more than once. The sizes are the page's
// (page/rig/lab.js and plain.js), and its font's capitals are about so high and wide.
const [HIGH, WIDE] = [0.7, 0.65];
const [AWAY, WIDER] = [2.2, 1.7]; // how far off the camera is, in heights of the picture, as it sees 26 degrees (page/rigview.js), and how wide the picture is to its height
const ACROSS = 7; // places looked at, along the letters
const isLettered = (p) => p.shape === 'atom' || (p.shape === 'box' && Boolean(p.print));
function lettersHidden(parts, i, view) {
  const { p, outer: [{ middle, axes, half }] } = parts[i];
  // As near as the camera stands, what is before the letters looks larger than they.
  const there = parts.filter((q) => !q.gone);
  const ends = [0, 1, 2].map((k) => [Math.min(...there.map((q) => q.middle[k] - q.reach)), Math.max(...there.map((q) => q.middle[k] + q.reach))]);
  const [long, tall, deep] = ends.map(([a, c]) => c - a);
  const away = AWAY * Math.max(tall, long / WIDER, deep / WIDER);
  const eye = toViewer(view).map((v, k) => (ends[k][0] + ends[k][1]) / 2 + v * away);
  const to = (point) => minus(eye, point).map((v) => v / far(eye, point));
  const ahead = to(middle);
  let [centre, right, up, high] = [];
  let count = 1;
  if (p.shape === 'atom') {
    count = p.kind.length;
    high = Math.min(...p.size) * (count > 1 ? 0.44 : 0.52);
    right = toViewer([view[0] + 90, 0]);
    up = [ahead[1] * right[2] - ahead[2] * right[1], ahead[2] * right[0] - ahead[0] * right[2], ahead[0] * right[1] - ahead[1] * right[0]];
    centre = middle.map((v, k) => v + ahead[k] * 0.54 * Math.max(...p.size));
  } else {
    const side = dot(axes[2], ahead);
    if (Math.abs(side) < 0.25) return false; // seen from the edge: nobody expects to read it there
    count = p.print.length;
    high = Math.min(0.62 * p.size[1], (0.8 * p.size[0]) / (WIDE * count));
    [right, up] = axes;
    centre = middle.map((v, k) => v + axes[2][k] * Math.sign(side) * half[2] * 1.02);
  }
  const [x, y] = [(high * WIDE * count) / 2, (high * HIGH) / 2];
  const walls = there.filter((q) => q !== parts[i] && !isClear(q.p) && !OPEN.includes(q.p.shape)).flatMap(looks);
  let gone = 0;
  for (let k = 0; k < ACROSS * ACROSS; k++) {
    const [u, v] = [k % ACROSS, Math.floor(k / ACROSS)].map((n) => (2 * n + 1) / ACROSS - 1);
    const spot = centre.map((c, n) => c + u * x * right[n] + v * y * up[n]);
    const way = to(spot);
    if (walls.some((q) => enters(q, spot, way) !== Infinity)) gone++;
  }
  return gone >= (ACROSS * ACROSS) / 2;
}
// The atom that holds the most others, if these are three or more and no other holds as many: what the picture is about.
function heart(b) {
  const atoms = new Map(b.parts.filter((p) => p.shape === 'atom').map((p) => [p.id, new Set()]));
  const bond = (one, other) => atoms.has(one) && atoms.has(other) && (atoms.get(one).add(other), atoms.get(other).add(one));
  const links = b.parts.filter((p) => p.between);
  for (const p of links) bond(...p.between);
  if (!links.length) for (const p of b.parts) bond(p.id, p.parent); // a parent only holds a part where there are bonds
  const [first, second] = [...atoms].sort((x, y) => y[1].size - x[1].size);
  return first && first[1].size >= 3 && first[1].size > (second?.[1].size ?? 0) ? first[0] : undefined;
}

// ---- The remarks --------------------------------------------------------------------------------------------------

// Each part with those it hangs from, by its id.
function chains(b) {
  const byId = new Map(b.parts.map((p) => [p.id, p]));
  const chain = (p) => (p ? [p, ...chain(byId.get(p.parent))] : []);
  return new Map(b.parts.map((p) => [p.id, chain(p)]));
}

// Two solid parts that are clear of each other in one pose and deep in each other in another, as one of them has turned. What
// is slid into another is meant to be there, as is what goes in as a whole (a pin in a slot), what hangs from it and what goes into
// something of glass.
function into(b, poses, halfway) {
  const all = [...poses, ...halfway];
  const slid = new Set(b.keyframes.flatMap((k) => Object.keys(k.slide ?? {})));
  const ways = chains(b);
  const found = [];
  b.parts.forEach((p, i) => b.parts.slice(i + 1).forEach((q, n) => {
    const j = i + 1 + n;
    if (found.length || p.parent === q.id || q.parent === p.id || isClear(p) || isClear(q)) return;
    const both = [...ways.get(p.id), ...ways.get(q.id)];
    if (both.some((x) => slid.has(x.id)) || !both.some((x) => x.axis)) return;
    const seen = all.filter(({ parts }) => !parts[i].gone && !parts[j].gone);
    if (!seen.some(({ parts }) => apart(parts[i], parts[j], 0))) return;
    const hit = seen.find(({ parts }) => parts[i].inner.some((x) => parts[j].inner.some((y) => {
      const small = Math.min(...x.half, ...y.half);
      return gap(x, y) < -0.6 * small && !cornersOf(x).every((c) => holds(y, c)) && !cornersOf(y).every((c) => holds(x, c));
    })));
    if (hit) found.push(`"${p.id}" and "${q.id}" go through each other as the model turns, at about ${at(hit.t)}. Next time leave room for the turn. Move them apart, or make one smaller.`);
  }));
  return found;
}

// Two gears side by side, in one plane, that are to mesh, and don't, where neither is pushed to or from the other: teeth of two sizes, too near or too far, tooth on tooth, or
// a turn that does not go with the teeth. A gear's size goes to the tips of its teeth. Where it meets another it is
// size * n / (n + 2) wide, and at rest it has a tooth at +x (page/rig/machine.js).
const TEETH = 16; // of a gear that does not say
function gears(b) {
  const frames = framesAt(b, 0);
  const slid = new Set(b.keyframes.flatMap((k) => Object.keys(k.slide ?? {})));
  const ways = chains(b);
  const wheels = b.parts.filter((p) => p.shape === 'gear').map((p) => ({ ...p, n: p.n ?? TEETH }));
  const [first, last] = [filled(b)[0], filled(b).at(-1)];
  const notes = [];
  wheels.forEach((p, i) => wheels.slice(i + 1).forEach((q) => {
    if (notes.length) return;
    const [mine, its] = [ways.get(p.id), ways.get(q.id)];
    if ([...mine, ...its].some((x) => slid.has(x.id) && !(mine.includes(x) && its.includes(x)))) return;
    const [m, n] = [frames.get(p.id), frames.get(q.id)];
    const [x, y, z] = [m.slice(0, 3), m.slice(4, 7), m.slice(8, 11)];
    if (dot(z, n.slice(8, 11)) < 0.999) return;
    const way = minus(outOf(n, partBox(q).centre), outOf(m, partBox(p).centre));
    if (Math.abs(dot(way, z)) > (p.size[2] + q.size[2]) / 2) return; // one behind the other
    const dist = Math.hypot(dot(way, x), dot(way, y));
    const [one, two] = [p.size[0] / (p.n + 2), q.size[0] / (q.n + 2)]; // how big a tooth of each is
    const tooth = Math.max(one, two);
    const due = (one * p.n + two * q.n) / 2;
    if (dist > due + 3 * tooth || dist < Math.max(one * p.n, two * q.n) / 2) return; // each by itself, or on one shaft
    if (tooth > 1.12 * Math.min(one, two)) return void notes.push(`the teeth of "${p.id}" and "${q.id}" are not of one size, so they can't mesh. Next time make "${q.id}" with its ${q.n} teeth ${round(one * (q.n + 2))} wide.`);
    if (Math.abs(dist - due) > 0.4 * tooth) return void notes.push(`"${p.id}" and "${q.id}" are ${dist > due ? 'too far apart' : 'too near each other'} to mesh. Next time put their middles ${round(due)} apart, not ${round(dist)}.`);
    // Where the second has a tooth, and where it has to have one, as shares of the way from tooth to tooth.
    const angle = (v) => (Math.atan2(dot(v, y), dot(v, x)) * 180) / Math.PI;
    const off = (angle(n.slice(0, 3)) - angle(way) * (1 + p.n / q.n) - 180 - 180 / q.n) / (360 / q.n);
    if (Math.abs(off - Math.round(off)) > 0.3) return void notes.push(`the teeth of "${p.id}" and "${q.id}" stand on each other, not in the gaps. Next time turn "${q.id}" by half a tooth more. Add ${round(180 / q.n)} to the z of its "tilt".`);
    const turns = [p, q].map((w) => (w.axis === 'z' && w.parent !== undefined ? last.joints[w.id] - first.joints[w.id] : null));
    if (p.parent !== q.parent || turns.includes(null) || turns.every((v) => v === 0)) return;
    const right = (-turns[0] * p.n) / q.n;
    if (Math.abs(turns[1] - right) > 2 + 0.02 * Math.abs(right)) notes.push(`"${p.id}" and "${q.id}" mesh but don't turn together. As "${p.id}" turns ${round(turns[0])}°, "${q.id}" with its ${q.n} teeth has to turn ${round(right)}°, not ${round(turns[1])}°.`);
  }));
  return notes;
}
const round = (v) => Number(v.toFixed(2));

// Parts that touch nothing in any pose, on no floor, and stay where they are: they hang in the air. Not atoms, a hand or an
// arrow, a ring in which something runs (the field round a wire), nor a model that is all apart (planets).
const MAY_HANG = ['atom', 'hand', 'arrow'];
function afloat(b, poses) {
  const room = 0.03 * span(poses);
  const groups = b.parts.map((_, i) => i); // each part's group: those it touches in some pose, and those these touch
  const root = (i) => (groups[i] === i ? i : (groups[i] = root(groups[i])));
  const index = new Map(b.parts.map((p, i) => [p.id, i]));
  for (const p of b.parts) for (const id of p.between ?? []) groups[root(index.get(p.id))] = root(index.get(id));
  for (const { parts } of poses) {
    const floor = Math.min(...parts.flatMap((q) => q.outer.flatMap((x) => cornersOf(x).map((c) => c[1]))));
    const low = parts.map((q) => Math.min(...q.outer.flatMap((x) => cornersOf(x).map((c) => c[1]))) < floor + 2 * room);
    const ground = low.indexOf(true);
    parts.forEach((q, i) => {
      if (low[i]) groups[root(i)] = root(ground);
      for (let j = i + 1; j < parts.length; j++) if (root(i) !== root(j) && !apart(q, parts[j], room)) groups[root(i)] = root(j);
    });
  }
  const sizes = new Map();
  b.parts.forEach((_, i) => sizes.set(root(i), (sizes.get(root(i)) ?? 0) + 1));
  const [main, most] = [...sizes].sort((x, y) => y[1] - x[1])[0];
  if (most < 3 || most <= b.parts.length / 2) return [];
  const loose = b.parts.map((_, i) => i).filter((i) => root(i) !== main);
  const hanging = loose.filter((i) => !loose.some((j) => root(j) === root(i) && (MAY_HANG.includes(b.parts[j].shape) || filled(b).some((k) => k.flow[b.parts[j].id]) || poses.every((pose) => pose.parts[j].gone) || moves(b, b.parts[j]))));
  const ids = hanging.map((i) => b.parts[i].id);
  return ids.length ? [`${quoted(ids)} ${ids.length === 1 ? 'hangs' : 'hang'} in the air and ${ids.length === 1 ? 'touches' : 'touch'} no other part. Next time give ${ids.length === 1 ? 'it' : 'them'} a stand, or a board under the whole model.`] : [];
}
// Whether a keyframe turns or slides a part, or one it hangs from.
function moves(b, p) {
  const set = new Set(b.keyframes.flatMap((k) => [...Object.keys(k.joints ?? {}), ...Object.keys(k.slide ?? {})]));
  for (let q = p; q; q = b.parts.find((x) => x.id === q.parent)) if (set.has(q.id)) return true;
  return false;
}

// A colour that a caption names and no part has. What has its own colour without a tone, and which it may be called.
const SAID = { red: ['red'], blue: ['blue', 'ink'], green: ['green'], yellow: ['yellow', 'brass'], violet: ['violet'], purple: ['violet'], orange: ['accent', 'copper'], brown: ['wood', 'copper', 'skin'] };
const OWN = { magnet: ['red', 'blue'], battery: ['blue', 'orange', 'brown'], bulb: ['yellow', 'orange'], hand: ['brown', 'blue'], atom: Object.keys(SAID), arrow: ['green', 'yellow'], beaker: ['blue'], lens: ['blue'] };
const UNTOLD = { cone: 'accent', ring: 'brass', tube: 'copper', coil: 'copper', gear: 'brass', wheel: 'accent', pulley: 'blue' }; // the tone of a shape that is given none
function colours(b) {
  const has = new Set(b.parts.flatMap((p) => [
    ...Object.keys(SAID).filter((colour) => SAID[colour].includes(p.tone ?? UNTOLD[p.shape])),
    ...(OWN[p.shape] ?? []),
  ]));
  for (const k of b.keyframes) for (const a of k.arrows ?? []) has.add(a.kind === 'move' || a.kind === 'turn' ? 'yellow' : 'green');
  const missing = new Map();
  for (const k of b.keyframes) for (const [, colour] of (k.caption ?? '').toLowerCase().matchAll(/\b(red|blue|green|yellow|violet|purple|orange|brown)\b/g)) if (!has.has(colour) && !missing.has(colour)) missing.set(colour, k.t);
  return [...missing].slice(0, 1).map(([colour, t]) => `the caption at ${at(t)} speaks of something ${colour}, and no part is ${colour}. Next time give the part it means that "tone".`);
}

// What each pose speaks of: the parts it names. Its arrows need no look, as the page draws them, and what they say, over all that is
// before them. lettered: those whose letters are to be read, and the middle atom of a molecule.
const HIDDEN = 0.4;
const WELL = 0.75 * HIDDEN; // of no more than this others may hide in a view that is advised
function spokenOf(b, stands) {
  const middle = heart(b);
  const [spoken, lettered] = [[], []];
  const number = (id) => b.parts.findIndex((p) => p.id === id);
  for (const k of b.keyframes) {
    const arrows = k.arrows ?? [];
    const ids = Object.keys(k.names ?? {});
    if (!ids.length && !middle) continue;
    const { parts } = stands(k.t);
    // What the page does not show pale when it is before these: they themselves, and what an arrow is on, with what that hangs from.
    const solid = new Set([...ids, ...arrows.flatMap((a) => [a.on, b.parts[number(a.on)].parent])].map(number));
    if (ids.length) spoken.push({ t: k.t, parts, solid, all: ids.map((id) => ({ id, target: parts[number(id)] })) });
    for (const id of new Set([...ids, ...(middle ? [middle] : [])])) if (isLettered(b.parts[number(id)]) && !parts[number(id)].gone && !lettered.some((l) => l.parts === parts && l.id === id)) lettered.push({ id, t: k.t, parts, i: number(id) });
  }
  return { spoken, lettered };
}
const reads = (lettered, view) => lettered.every(({ parts, i }) => !lettersHidden(parts, i, view));
// The poses that speak of something mostly behind others as seen from there, the worst first; of each, all it so speaks of.
const worst = ({ all }) => Math.max(...all.map(({ share }) => share));
const badFrom = (spoken, look) => spoken
  .map((pose) => ({ ...pose, all: pose.all.map((one) => ({ ...one, share: look(pose.parts, one.target).share })).filter(({ share }) => share > HIDDEN) }))
  .filter(({ all }) => all.length)
  .sort((one, other) => worst(other) - worst(one));
// hidden from one side, which looks once at what stands the same in several poses. solid: only these can hide it, by their numbers.
function looker(view) {
  const known = new Map();
  return (parts, target, solid) => {
    const by = known.get(target) ?? known.set(target, new Map()).get(target);
    const key = solid ? [...solid].join() : '';
    if (!by.has(key)) by.set(key, hidden(parts, target, view, solid ? { counts: (j) => solid.has(j) } : { who: true }));
    return by.get(key);
  };
}
// All that is spoken of, those in bad first, as they most often say no to another side.
const targets = (bad, spoken) => [...new Map([...bad, ...spoken].flatMap(({ parts, all }) => all.map(({ target }) => [target, { parts, target }]))).values()];
// How much is hidden of the one of these that is hidden most, or more than limit, if that is passed. The first look is quick. One that says
// no comes to the front of the list, as it will most likely say no to the next side too.
function most(named, view, limit) {
  const no = named.findIndex(({ parts, target }) => hidden(parts, target, view, { dots: FEW }).share > limit + 0.15);
  if (no >= 0) return named.unshift(...named.splice(no, 1)), 1;
  let share = 0;
  for (const { parts, target } of named) if ((share = Math.max(share, hidden(parts, target, view).share)) > limit) break;
  return share;
}

// What a pose speaks of and others hide where the model is first seen from, or, if there is none, a named part whose letters are;
// and the middle atom of a molecule whose sign is. It tells pose by pose what is hidden and what is in the way, the worst first,
// and the nearest side from which all that any pose speaks of can be seen well, if there is one.
const TOLD = 3; // poses told in full
function behind(b, stands) {
  const { spoken, lettered } = spokenOf(b, stands);
  if (!spoken.length && !lettered.length) return [];
  const view = b.view ?? VIEW;
  const [here, sides] = [toViewer(view), [15, 30, 45, 60].flatMap((up) => [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180].map((round) => [round, up]))];
  sides.sort((one, other) => dot(toViewer(other), here) - dot(toViewer(one), here));
  const look = looker(view);
  const bad = badFrom(spoken, look);
  const named = targets(bad, spoken);
  const seen = (from) => most(named, from, WELL) <= WELL;
  if (bad.length) {
    const told = new Map(); // the same said of two poses is said once
    for (const { t, parts, all, solid } of bad) {
      if (told.size > TOLD) break;
      const by = new Map();
      for (const { target } of all) for (const [j, n] of look(parts, target).by) by.set(j, (by.get(j) ?? 0) + n);
      const top = Math.max(...by.values());
      const walls = [...by].filter(([, n]) => n > 0.3 * top).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([j]) => b.parts[j].id);
      const pale = all.every(({ target }) => look(parts, target, solid).share <= HIDDEN);
      const what = `${quoted(all.map(({ id }) => id))} ${all.length === 1 ? 'is' : 'are'} mostly behind ${quoted(walls)}`;
      told.set(what, { times: [...(told.get(what)?.times ?? []), t], pale: pale && (told.get(what)?.pale ?? true) });
    }
    const lines = [...told].slice(0, TOLD).map(([what, { times, pale }]) => `${what} at ${list(times.sort((x, y) => x - y).map(at))}${pale ? ' (the page makes that pale then)' : ''}.`);
    const better = sides.find((from) => seen(from) && reads(lettered, from)) ?? sides.find(seen);
    return [`${lines.join(' ')}${told.size > TOLD ? ' Other poses have the same trouble.' : ''} Next time ${better ? `try "view": [${better.join(', ')}], from which all of it can be seen.` : 'move them apart, or give what is before them the tone "glass", as no other view shows all of it.'}`];
  }
  const covered = lettered.filter(({ parts, i }) => lettersHidden(parts, i, view));
  if (!covered.length) return [];
  const better = sides.find((from) => reads(lettered, from) && seen(from));
  return [`the letters on ${quoted([...new Set(covered.map(({ id }) => id))].slice(0, 3))} can't be read at ${at(covered[0].t)}, as other parts are before them. Next time ${better ? `try "view": [${better.join(', ')}]` : 'spread the parts so that air is between them'}.`];
}

// Poses in a row between which nothing is seen to change: no part moves, comes or goes, and arrows, current and half bonds are the
// same. The student presses Next and sees the same picture. Two are told only where they name the same too, as other names on one
// picture make a good second pose. Three are, whatever they name.
function alike(b, stands) {
  const poses = b.keyframes.map((k) => stands(k.t));
  const wide = span(poses);
  const spun = ({ p }) => p.between || ROUND[p.shape] === 'ball' || (ROUND[p.shape] === 1 && !p.arc);
  const spots = (q) => q.outer.flatMap((x) => (!spun(q) ? cornersOf(x) : ROUND[q.p.shape] === 'ball' ? [x.middle] : [-1, 1].map((way) => x.middle.map((v, k) => v + way * x.half[1] * x.axes[1][k]))));
  const stays = (one, other) => one.parts.every((q, i) => {
    const next = other.parts[i];
    if (q.gone !== next.gone) return false;
    const to = spots(next);
    return q.gone || spots(q).every((spot, k) => far(spot, to[k]) < 0.01 * wide);
  });
  const signs = (k) => JSON.stringify([(k.arrows ?? []).map((a) => [a.on, a.way, a.kind ?? 'push']), Object.entries(k.flow ?? {}).sort(), [...(k.half ?? [])].sort()]);
  const words = (k) => JSON.stringify([Object.entries(k.names ?? {}).sort(), (k.arrows ?? []).map((a) => a.says ?? '')]);
  let run = [b.keyframes[0]]; // poses in a row that show the same picture
  for (let k = 1; k < poses.length; k++) {
    const [one, other] = [b.keyframes[k - 1], b.keyframes[k]];
    // A whole turn ends where it began, and is seen all the same.
    const same = signs(one) === signs(other) && stays(poses[k - 1], poses[k]) && stays(poses[k - 1], stands(one.t + (other.t - one.t) * 0.4));
    run = same ? [...run, other] : [other];
    const like = same && words(one) === words(other) ? [one, other] : run.length > 2 ? run : null;
    if (like) return [`the poses at ${list(like.map(({ t }) => at(t)))} look alike, as nothing moves, comes, goes or gets an arrow between them. Next time show there what the captions tell, or make fewer poses of them.`];
  }
  return [];
}

// An arrow of kind "turn" whose way goes round against its part. Said only where it can't be meant so: from its pose on the part
// turns just the other way, and it did not turn with the arrow on its way there. (Without a way the page takes the right one.)
// It may also mean how the part turns on what carries it, or what carries it itself, as a pedal that stays level goes round with
// its crank, also where the crank is the root: so it has to be against each of these. And it may be a push that slows the part down:
// so nothing is said where the words speak of one, or where another arrow already shows how the part turns.
const SLOWS = /frict|brak|against|back|slow|resist|load|drag|oppos|counter|stop|hold|spring|revers|tries|would|weight|gravity|\b(?:other|opposite) way/i;
function against(b) {
  const k = b.keyframes;
  if (!k.some((f) => f.arrows?.some((a) => a.kind === 'turn' && a.way))) return [];
  const known = new Map(b.parts.map((p) => [p.id, p]));
  const root = b.parts.find(isRoot).id;
  const frames = new Map();
  const framesOf = (t) => {
    if (!frames.has(t)) {
      takes(b.parts.length);
      frames.set(t, framesAt(b, t));
    }
    return frames.get(t);
  };
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const axes = (m) => [0, 4, 8].map((c) => m.slice(c, c + 3));
  // How a part turns from one moment to the next in the space of what it hangs from: the axis by the right hand, in the root's space (base null: in the still world), as long as the turn.
  const spin = (id, base, one, two) => {
    const space = (fs) => (base ? axes(fs.get(base)) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    const inside = (fs) => axes(fs.get(id)).map((u) => space(fs).map((v) => dot(u, v)));
    const [was, is] = [inside(one), inside(two)];
    const own = [0, 1, 2].map((i) => was.reduce((sum, u, j) => sum + cross(u, is[j])[i], 0) / 2);
    const [carrier, ground] = [space(one), axes(one.get(root))];
    const world = [0, 1, 2].map((i) => carrier.reduce((sum, v, j) => sum + v[i] * own[j], 0));
    return ground.map((v) => dot(world, v));
  };
  // Between two poses: 1 where it turns with the arrow in some way, -1 where only against it, 0 where it does not turn or not clearly.
  const goes = (a, n) => {
    if (n < 0 || n + 1 >= k.length) return 0;
    const way = a.way.map((v) => v / Math.hypot(...a.way));
    const span = k[n + 1].t - k[n].t;
    const chain = [];
    for (let p = known.get(a.on); p; p = known.get(p.parent)) if (isRoot(p) || p.id === a.on || p.axis !== undefined) chain.push(p.id); // what is fixed to another turns as that does
    chain.push(null);
    let found = 0;
    for (const share of [0.3, 0.7]) {
      const [one, two] = [0, 1e-6].map((more) => framesOf(k[n].t + span * (share + more))); // so near that no wheel gets round in between
      for (const [i, id] of chain.entries()) {
        for (const base of chain.slice(i + 1)) {
          takes(1);
          const turn = spin(id, base, one, two);
          const fast = Math.hypot(...turn);
          if (fast < 1e-10) continue;
          if (dot(turn, way) > -0.9 * fast) return 1; // with it, or about another axis: that is not judged
          found = -1;
        }
      }
    }
    return found;
  };
  const steps = filled(b);
  for (const [n, f] of k.entries()) {
    for (const a of f.arrows ?? []) {
      if (a.kind !== 'turn' || !a.way || SLOWS.test(`${a.says ?? ''} ${f.caption ?? ''}`) || f.arrows.some((o) => o !== a && o.kind === 'turn' && o.on === a.on) || known.get(a.on).between || goes(a, n) !== -1 || goes(a, n - 1) === 1) continue;
      // Without a way the page takes the hinge that is nearest, which has to be one that turns then.
      const hinge = turnsWith(b.parts, a.on)?.id;
      const less = hinge !== undefined && steps[n].joints[hinge] !== steps[n + 1].joints[hinge];
      return [`the turn arrow on "${a.on}" at ${at(f.t)} goes the other way round than the part turns then. Next time ${less ? 'leave out its "way", or ' : ''}turn it round: [${a.way.map((v) => (v ? -v : 0)).join(', ')}].`];
    }
  }
  return [];
}

// A round part that turns about its own middle by a quarter or more, with nothing on it that is off the middle, no arrow round it
// and nothing running in it: it looks the same all the time.
const LATHED = { cylinder: 1, cone: 1, beaker: 1, bulb: 1, ring: 2, gear: 2, wheel: 2, pulley: 2, lens: 2, coil: 2 }; // which way its middle line goes
function unturned(b) {
  const steps = filled(b);
  const frames = framesAt(b, 0);
  const above = (p) => (p === undefined ? [] : [p.id, ...above(b.parts.find((q) => q.id === p.parent))]);
  for (const p of b.parts) {
    if (p.axis === undefined || isRoot(p)) continue;
    const turn = steps.slice(1).reduce((sum, k, i) => sum + Math.abs(k.joints[p.id] - steps[i].joints[p.id]), 0);
    if (turn < 90) continue;
    const k = 4 * ['x', 'y', 'z'].indexOf(p.axis);
    const way = frames.get(p.parent).slice(k, k + 3);
    const centre = outOf(frames.get(p.id), [0, 0, 0]);
    const plain = (q) => {
      if (q.arc || q.print || q.path || q.between || (q.shape === 'coil' && q.kind !== 'round')) return false;
      const own = frames.get(q.id);
      const line = LATHED[q.shape];
      if (line === undefined ? q.shape !== 'sphere' : Math.abs(dot(own.slice(4 * line, 4 * line + 3), way)) < 0.999) return false;
      const off = minus(outOf(own, partBox(q).middle), centre);
      return Math.hypot(...minus(off, way.map((v) => v * dot(off, way)))) < 0.03 * Math.max(...p.size);
    };
    const on = b.parts.filter((q) => above(q).includes(p.id)); // it, and all that hangs from it
    if (!p.size || !on.every(plain)) continue;
    const ids = new Set([...on.map((q) => q.id), ...above(p)]);
    if (steps.some((f) => f.arrows.some((a) => a.kind === 'turn' && ids.has(a.on)) || on.some((q) => f.flow[q.id]))) continue;
    return [`it is hard to see that "${p.id}" turns, as it looks the same all round. Next time put an arrow of kind "turn" on it, or a mark off its middle, such as a bolt in another tone.`];
  }
  return [];
}

// Parts that stand behind others, or in them, from all the ways one may see the model as it opens, in every pose.
function unseen(b, poses) {
  const [round, up] = b.view ?? VIEW;
  const views = [-20, 0, 20].flatMap((x) => [-12, 0, 12].map((y) => toViewer([round + x, Math.max(0, up + y)])));
  const ids = b.parts.flatMap((p, i) => {
    if (p.between || p.path) return [];
    const there = poses.filter(({ parts }) => !parts[i].gone);
    const covered = ({ parts }) => {
      const walls = parts.filter((q, j) => j !== i && !q.gone && !isClear(q.p)).flatMap((q) => q.inner);
      const spots = parts[i].outer.flatMap((x) => [...cornersOf(x, 0.98), x.middle, ...[0, 1, 2].flatMap((j) => [1, -1].map((way) => x.middle.map((v, k) => v + way * x.half[j] * x.axes[j][k])))]);
      return spots.every((spot) => views.every((view) => walls.some((wall) => enters(wall, spot, view) !== Infinity)));
    };
    return there.length && there.every(covered) ? [p.id] : [];
  });
  return ids.length ? [`${quoted(ids.slice(0, 3))} can't be seen in any pose, as other parts are in the way. Next time leave ${ids.length === 1 ? 'it' : 'them'} out, or give what is before ${ids.length === 1 ? 'it' : 'them'} the tone "glass".`] : [];
}
// A hand drawn out of its form: its box has to have the proportions of its pose (page/rig/hand.js), which are these.
export const HANDS = { open: [4.5, 1.25, 2.6], flat: [4.55, 1.1, 2.55], fist: [3.05, 1.7, 1.55], point: [4.3, 1.7, 1.55], grip: [3.4, 1.95, 2.7], thumb: [3.05, 1.65, 2.7] };
function hands(b) {
  for (const p of b.parts) {
    if (p.shape !== 'hand') continue;
    const form = HANDS[p.kind.split(' ')[1]];
    const shares = p.size.map((v, i) => v / form[i]);
    if (Math.max(...shares) < 1.25 * Math.min(...shares)) continue;
    const by = Math.cbrt(shares[0] * shares[1] * shares[2]);
    return [`"${p.id}" is pulled out of the form of a hand. Next time give it a size like [${form.map((v) => round(v * by)).join(', ')}].`];
  }
  return [];
}

// What is asked of a part whose shape does nothing with it.
function idle(b) {
  for (const { id, shape, tone, print } of b.parts) {
    if (tone !== undefined && shape === 'magnet') return [`the "tone" of "${id}" does nothing, as a magnet is red and blue.`];
    if (tone !== undefined && shape === 'atom') return [`the "tone" of "${id}" does nothing, as an atom has the colour of its element.`];
    if (tone !== undefined && tone !== 'yellow' && shape === 'bulb') return [`the "tone" of "${id}" does nothing, as a bulb is clear, or lit with "yellow".`];
    if (print !== undefined && shape === 'magnet') return [`the "print" of "${id}" does nothing, as a magnet has its own N and S.`];
  }
  return [];
}

// Poses that point at nothing: a caption, which one put in only to keep a move true does without, but no name, no arrow with words, no flow, and a caption that speaks of no part by its name. A model of no
// more than so many kinds of part has them all named by the page (page/rigview.js).
const NAMED = 3;
function pointless(b, names) {
  // By its id in words, or its label without what stands in brackets; and by the last word of either.
  const words = (id) => id.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  const label = (id) => (Object.hasOwn(names, id) ? names[id] : undefined);
  if (kinds(b.parts, (p) => label(p.id) ?? words(p.id)).filter((l) => !l.many).length <= NAMED) return [];
  const called = b.parts.flatMap((p) => [words(p.id).replace(/ \d+$/, ''), label(p.id)?.replace(/\(.*/, '').trim() ?? '']).map((name) => name.toLowerCase());
  const said = called.flatMap((name) => [name, name.split(/\s+/).at(-1)]).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const speaks = said.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...new Set(said)].join('|')})(?:e?s)?(?![\\p{L}\\p{N}])`, 'iu') : /(?!)/;
  const none = b.keyframes.filter((k) => k.caption && !Object.keys(k.names ?? {}).length && !(k.arrows ?? []).length && !Object.keys(k.flow ?? {}).length && !speaks.test(k.caption ?? ''));
  if (!none.length) return [];
  const some = none.slice(0, 3).map((k) => at(k.t));
  return [`the ${none.length === 1 ? 'pose' : 'poses'} at ${list(some)}${none.length > 3 ? ` and ${none.length - 3} more` : ''} ${none.length === 1 ? 'names' : 'name'} no part, in the picture or in the caption. Next time say with "names" what to look at.`];
}
