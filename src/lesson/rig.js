// The rules of a 3D model (a rig block): its parts, and the poses its keyframes set. Every wrong use is named with how to
// mend it (checkRig, called from check.js). What the page can't show of a model from a newer server it leaves out, and shows
// the rest (mendRig, for readLesson). What a model that holds to the rules could still do better is remarked on in
// rignotes.js. The format is in docs/lesson-format.md, and the maths of a pose in engines/rig.js.
import { goneWith, isRoot, turnsWith } from '../engines/rig.js';

export const PART_SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'ring', 'tube', 'coil', 'spring', 'gear', 'wheel', 'bolt', 'battery', 'magnet', 'atom', 'arrow', 'hand', 'lens', 'pulley', 'bulb', 'beaker'];
export const TONES = ['ink', 'metal', 'wood', 'skin', 'accent', 'paper', 'blue', 'green', 'red', 'yellow', 'violet', 'copper', 'brass', 'glass'];
export const AXES = ['x', 'y', 'z'];
export const ARROWS = ['push', 'move', 'current'];
export const POSE_ARROWS = [...ARROWS, 'turn']; // an arrow of a pose can also go round its part
const ELEMENTS = new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '));
const HAND = /^(?:left|right) (?:open|flat|fist|point|grip|thumb)$/;

// Which one of its shape a part can be (kind): whether a word is one, and what to say when it is not. An atom and a hand
// need theirs.
const KINDS = {
  atom: { fits: (v) => ELEMENTS.has(v), needed: true, say: 'must be the sign of an element, such as "C", "H" or "Br"' },
  hand: { fits: (v) => typeof v === 'string' && HAND.test(v), needed: true, say: 'must be "left" or "right" and one of open, flat, fist, point, grip, thumb, such as "right flat"' },
  magnet: { fits: (v) => v === 'N' || v === 'S', say: 'must be "N" or "S", for one pole. Leave it out for a whole magnet with both' },
  arrow: { fits: (v) => ARROWS.includes(v), say: `must be one of ${ARROWS.join(', ')}` },
  coil: { fits: (v) => v === 'square' || v === 'round', say: 'must be "square" or "round"' },
};
// What there can be several of in a shape (n), from how few to how many.
const COUNTS = { gear: ['teeth', 6, 80], coil: ['turns', 1, 60], spring: ['turns', 2, 40], wheel: ['spokes', 3, 36] };
const BENT = ['ring', 'magnet']; // may be only a piece of a ring (arc)
const PRINTED = ['box', 'cylinder', 'sphere', 'ring', 'gear', 'wheel', 'magnet', 'battery'];
const BETWEEN = ['cylinder', 'tube', 'spring', 'arrow'];
const FLOWS = ['tube', 'coil', 'ring', 'cylinder'];
const PART = ['id', 'parent', 'shape', 'size', 'at', 'offset', 'tilt', 'axis', 'tone', 'kind', 'n', 'arc', 'hole', 'path', 'thick', 'between', 'print'];
const FRAME = ['t', 'caption', 'joints', 'slide', 'turn', 'move', 'names', 'arrows', 'flow', 'half', 'hide'];
// The holder that stands for a part the page can't draw, where others hang from it. Nothing is drawn of it.
const HOLDER = 'none';

const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isTriple = (v) => Array.isArray(v) && v.length === 3 && v.every(isNum);
// How large a number of a model may be, and how small a size: past these the sums of a pose come out as no number.
const [LARGE, SMALL] = [1e6, 1e-6];
const isSpot = (v) => isTriple(v) && v.every((x) => Math.abs(x) <= LARGE);
const isLength = (v) => isNum(v) && v >= SMALL && v <= LARGE;
const XYZ = 'must be [x, y, z]';
const NO_SIZE = `must be from ${SMALL} to ${LARGE}: give the model in another unit`;
const wrongSpot = (v, what = XYZ) => (isTriple(v) ? `must have no number past ${LARGE} either way: give the model in a larger unit` : what);
const or = (words) => `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`;

// Checks a rig block. tools are check.js's own: bad(where, what) puts a problem down; text, list, table and oneOf look at one
// value; limits are LIMITS; lenient is set for a lesson the page reads; and leaving(path, check) puts what check finds down
// to one thing in the block, which the page leaves out for it (mendRig): ['parts', 2, 'tone'].
export function checkRig(b, at, { bad, text, list, table, oneOf, leaving, isName, NAME, limits, lenient }) {
  // Every part by its name, whatever else is wrong with it: what another may hang from and a keyframe turn. Of two with
  // one name the first has it: the second is told to take another, and the rest is checked as if it had.
  const all = (Array.isArray(b.parts) ? b.parts : []).filter(isTable);
  const parts = new Map();
  for (const p of all) if (typeof p.id === 'string' && !parts.has(p.id)) parts.set(p.id, p);
  const given = list(`${at}.parts`, b.parts, 1, limits.parts);
  const roots = all.filter(isRoot);

  // Where the model is first seen from.
  if (b.view !== undefined) leaving(['view'], () => {
    const [round, up] = Array.isArray(b.view) && b.view.length === 2 && b.view.every(isNum) ? b.view : [];
    if (!(Math.abs(round) <= 180 && up >= 0 && up <= 80)) bad(`${at}.view`, 'must be [round, up] in degrees: round to the right from the front, -180 to 180, and up, 0 to 80');
  });

  const seen = new Set();
  given.forEach((p, k) => leaving(['parts', k], () => checkPart(p, k)));
  function checkPart(p, k) {
    const where = `${at}.parts[${k}]`;
    if (!table(where, p, PART)) return;
    // A field that the page can do without.
    const field = (name, check) => p[name] !== undefined && leaving(['parts', k, name], () => check(`${where}.${name}`, p[name]));
    const takes = (name, shapes, what) => shapes.includes(p.shape) || bad(`${where}.${name}`, `is ${what}, for a ${or(shapes)}: leave it out`);
    if (!isName(p.id)) bad(`${where}.id`, NAME);
    else if (seen.has(p.id)) bad(`${where}.id`, `"${p.id}" is used by another part`);
    else seen.add(p.id);
    const known = (lenient && p.shape === HOLDER) || oneOf(`${where}.shape`, p.shape, PART_SHAPES);
    if (p.parent !== undefined) {
      if (!parts.has(p.parent)) bad(`${where}.parent`, `"${p.parent}" is not a part`);
      else if (parts.get(p.parent).between !== undefined) bad(`${where}.parent`, `"${p.parent}" is between two others, so nothing can hang from it: hang this from one of the two`);
    }

    // Where it is and how big: from one part to another, along a path, or a box at a place.
    const own = ['size', 'at', 'offset', 'tilt'];
    const none = (names, why) => names.forEach((name) => field(name, (w) => bad(w, why)));
    if (p.between !== undefined) {
      if (known && !BETWEEN.includes(p.shape)) bad(`${where}.between`, `is for a ${or(BETWEEN)}`);
      none([...own, 'axis', 'path'], 'is not for a part with "between": it goes from the one part to the other and follows both. Leave it out, and give its "thick"');
      const ends = p.between;
      if (!Array.isArray(ends) || ends.length !== 2 || ends[0] === ends[1]) bad(`${where}.between`, 'must be the ids of the two parts it joins, [one, other]');
      else ends.forEach((id, i) => {
        if (!parts.has(id)) bad(`${where}.between[${i}]`, `"${id}" is not a part`);
        else if (parts.get(id).between !== undefined) bad(`${where}.between[${i}]`, `"${id}" is between two others itself: join the parts at its ends`);
      });
    } else if (p.path !== undefined) {
      if (known && p.shape !== 'tube') bad(`${where}.path`, 'is only for a tube. A straight rod is a cylinder with a size');
      none(own, 'is not for a part with a "path": its points say where it is, in its parent\'s frame');
      const points = list(`${where}.path`, p.path, ...limits.path);
      points.forEach((q, i) => isSpot(q) || bad(`${where}.path[${i}]`, wrongSpot(q, 'must be a point [x, y, z], in the parent\'s frame')));
      if (points.every(isSpot) && points.some((q, i) => i > 0 && q.every((v, j) => v === points[i - 1][j]))) bad(`${where}.path`, 'has the same point twice in a row: leave one out');
    } else if (known && p.shape === 'tube') {
      bad(`${where}.path`, 'is needed for a tube: the 2 to 12 points it goes through (or "between", for one from part to part). A straight rod is a cylinder with a size');
    } else if (!(isTriple(p.size) && p.size.every(isLength))) {
      bad(`${where}.size`, isTriple(p.size) && p.size.every((v) => v > 0) ? NO_SIZE : 'must be [x, y, z], each above 0 (a cylinder: [diameter, length, diameter] along y; a sphere: its diameter three times)');
    }
    if (p.between !== undefined || p.path !== undefined) {
      if (!isLength(p.thick)) bad(`${where}.thick`, isNum(p.thick) && p.thick > 0 ? NO_SIZE : `must be a number above 0: how thick a part with ${p.path === undefined ? '"between"' : 'a "path"'} is`);
    } else {
      for (const name of ['at', 'offset', 'tilt']) field(name, (w, v) => isSpot(v) || bad(w, wrongSpot(v, name === 'tilt' ? `${XYZ}, in degrees` : XYZ)));
      field('thick', (w) => bad(w, 'is only for a part with a "path" or "between": how big others are is their size'));
    }
    if (p.between === undefined) field('axis', (w, v) => (isRoot(p) ? bad(w, 'is for a part with a parent: the hinge it turns on') : oneOf(w, v, AXES)));

    // What it looks like.
    field('tone', (w, v) => oneOf(w, v, TONES));
    const kind = known && Object.hasOwn(KINDS, p.shape) ? KINDS[p.shape] : undefined;
    if (kind?.needed) kind.fits(p.kind) || bad(`${where}.kind`, kind.say);
    else field('kind', (w, v) => (kind ? kind.fits(v) || bad(w, kind.say) : takes('kind', Object.keys(KINDS), 'which one of its shape it is')));
    field('n', (w, v) => {
      if (!takes('n', Object.keys(COUNTS), 'how many teeth, turns or spokes')) return;
      const [what, few, many] = COUNTS[p.shape];
      if (!(Number.isInteger(v) && v >= few && v <= many)) bad(w, `must be a whole number of ${what}, ${few} to ${many}`);
    });
    field('arc', (w, v) => {
      if (!takes('arc', BENT, 'the piece of a ring to show')) return;
      if (!(Array.isArray(v) && v.length === 2 && v.every((a) => isNum(a) && Math.abs(a) <= 720) && v[1] > v[0] && v[1] - v[0] <= 360)) bad(w, 'must be [from, to] in degrees, to above from by 360 at most: anticlockwise from +x, seen from +z. The right half is [-90, 90]');
    });
    field('hole', (w, v) => takes('hole', BENT, 'how wide the opening of a ring or a bent magnet is') && ((isNum(v) && v >= limits.hole[0] && v <= limits.hole[1]) || bad(w, `must be a share of its whole width, ${limits.hole.join(' to ')}`)));
    field('print', (w, v) => takes('print', PRINTED, 'letters printed on a part') && text(w, v, limits.print));
  }

  if (given.length && roots.length !== 1) bad(`${at}.parts`, `must have exactly one part with no parent (the root), not ${roots.length}`);
  let loops = false;
  given.forEach((p, k) => {
    if (!isTable(p) || !parts.has(p.parent)) return;
    const passed = new Set([p]);
    for (let q = parts.get(p.parent); q; q = parts.get(q.parent)) {
      if (passed.has(q)) return (loops = true), bad(`${at}.parts[${k}].parent`, 'the parents go round in a loop');
      passed.add(q);
    }
  });
  if (lenient && given.length && all.every((p) => p.shape === HOLDER)) bad(`${at}.parts`, 'has nothing left to show');

  // What is gone in a pose, with all that hangs from it. Of parts that don't hold together it is only what is named.
  const whole = !loops && all.length === parts.size && all.every((p) => (p.parent === undefined || (parts.has(p.parent) && parts.get(p.parent).between === undefined)) && (p.between === undefined || (Array.isArray(p.between) && p.between.every((id) => parts.has(id) && parts.get(id).between === undefined))));
  const gone = (hide) => (whole ? goneWith({ parts: all }, hide) : new Set(hide));

  let last = -1;
  list(`${at}.keyframes`, b.keyframes, 2, limits.keyframes).forEach((f, k) => {
    const where = `${at}.keyframes[${k}]`;
    if (!table(where, f, FRAME)) return;
    if (!(isNum(f.t) && f.t > last && f.t <= limits.seconds)) bad(`${where}.t`, k === 0 ? 'must be 0 or more, in seconds' : `must be after the keyframe before (${last} s) and at most ${limits.seconds} s`);
    if (k === 0 && f.t !== 0) bad(`${where}.t`, 'must be 0: the first keyframe is the start');
    if (isNum(f.t)) last = f.t;
    const field = (name, check) => f[name] !== undefined && leaving(['keyframes', k, name], () => check(`${where}.${name}`, f[name]));
    // A table of parts by their ids: check looks at one, and gives what is wrong with it.
    const each = (name, what, most, check) => field(name, (w, v) => {
      if (!isTable(v)) return bad(w, what);
      const entries = Object.entries(v);
      if (entries.length > most) bad(w, `must name ${most} parts at most, not ${entries.length}`);
      for (const [id, value] of entries.slice(0, 2 * most)) {
        const wrong = parts.has(id) || name === 'joints' ? check(parts.get(id), value, id) : 'is not a part';
        if (wrong) leaving(['keyframes', k, name, id], () => bad(`${w}.${id}`, wrong));
      }
    });
    field('caption', (w, v) => text(w, v, limits.line));
    for (const name of ['turn', 'move']) field(name, (w, v) => isSpot(v) || bad(w, wrongSpot(v)));
    each('joints', 'must map part ids to hinge angles in degrees', limits.parts, (p, v) => {
      if (!p || isRoot(p)) return 'is not a part with a hinge (a part with a parent)';
      if (p.between !== undefined) return 'is between two others and follows them: turn one of these';
      if (p.axis === undefined) return 'has no axis, so it is fixed: give the part the "axis" it turns about, or push it along with "slide"';
      return isNum(v) && Math.abs(v) <= limits.angle ? '' : `must be an angle in degrees, -${limits.angle} to ${limits.angle}`;
    });
    each('slide', 'must map part ids to how far each is pushed from its place, [x, y, z]', limits.parts, (p, v) => {
      if (isRoot(p)) return 'is the root: push it, and all with it, with "move"';
      if (p.between !== undefined) return 'is between two others and follows them: push one of these';
      return isSpot(v) ? '' : wrongSpot(v, `${XYZ}: how far it is pushed from its place, in its parent's frame`);
    });
    const hidden = new Set();
    field('hide', (w, v) => list(w, v, 1, limits.parts - 1).forEach((id, n) => leaving(['keyframes', k, 'hide', n], () => {
      if (!parts.has(id)) bad(`${w}[${n}]`, `"${id}" is not a part`);
      else if (isRoot(parts.get(id))) bad(`${w}[${n}]`, `"${id}" is the root, and all the others hang from it: hide the parts themselves`);
      else hidden.add(id);
    })));
    const away = gone([...hidden]);
    const unseen = (id) => (away.has(id) ? 'is hidden in this pose: take it out of "hide", or leave this out' : '');
    each('names', 'must map part ids to what each is called in this pose ("" for its own name)', limits.names, (p, v, id) => {
      if (typeof v !== 'string') return 'must be some words, or "" for the part\'s own name';
      return unseen(id) || (v.length > limits.says ? `must be at most ${limits.says} characters, not ${v.length}` : '');
    });
    each('flow', 'must map part ids to 1 or -1, the way it runs in each', limits.parts, (p, v, id) => {
      if (p.between === undefined && !FLOWS.includes(p.shape)) return `is a ${p.shape}: something runs only in a ${or(FLOWS)}, or a part with "between"`;
      return unseen(id) || (v === 1 || v === -1 ? '' : 'must be 1 or -1: the way it runs');
    });
    field('half', (w, v) => list(w, v, 1, limits.half).forEach((id, n) => leaving(['keyframes', k, 'half', n], () => {
      if (!parts.has(id)) bad(`${w}[${n}]`, `"${id}" is not a part`);
      else if (parts.get(id).between === undefined) bad(`${w}[${n}]`, `"${id}" is whole or not there: only a part with "between" can be half made. Leave it out, or hide it`);
      else if (unseen(id)) bad(`${w}[${n}]`, `"${id}" ${unseen(id)}`);
    })));
    field('arrows', (w, v) => list(w, v, 1, limits.arrows).forEach((a, n) => leaving(['keyframes', k, 'arrows', n], () => {
      const spot = `${w}[${n}]`;
      if (!table(spot, a, ['on', 'way', 'kind', 'says'])) return;
      const hiddenOn = parts.has(a.on) ? unseen(a.on) : 'must be the id of a part';
      if (hiddenOn) bad(`${spot}.on`, hiddenOn);
      const way = isSpot(a.way) && Math.hypot(...a.way) >= SMALL;
      if (a.kind !== 'turn') way || bad(`${spot}.way`, 'must be [x, y, z], not all 0: the way it points, as long as the arrow is');
      else if (a.way !== undefined) way || bad(`${spot}.way`, 'must be [x, y, z], not all 0: the axis it turns about');
      else if (!hiddenOn && !turnsWith([...parts.values()], a.on)) bad(`${spot}.way`, `is needed, as "${a.on}" has no "axis", nor has a part it hangs from: [x, y, z], the axis it turns about`);
      leaving(['keyframes', k, 'arrows', n, 'kind'], () => oneOf(`${spot}.kind`, a.kind, POSE_ARROWS, { optional: true }));
      leaving(['keyframes', k, 'arrows', n, 'says'], () => text(`${spot}.says`, a.says, limits.says, { optional: true }));
    })));
  });
}

// A rig block as it is meant, where that is plain: a part's id with spaces takes hyphens for them ("guide wheel" is guide-wheel),
// everywhere in the block, and a part has no name beside an arrow that speaks for it. The block given is not changed.
export function tidyRig(b) {
  const parts = Array.isArray(b.parts) ? b.parts : [];
  const ids = parts.filter(isTable).map((p) => p.id).filter((id) => typeof id === 'string');
  const joined = (id) => id.trim().replace(/\s+/g, '-');
  const taken = new Map();
  for (const id of new Set(ids)) taken.set(joined(id), (taken.get(joined(id)) ?? 0) + 1);
  // Two that would have one name stay as they are, and are told so.
  const to = (id) => (typeof id === 'string' && taken.get(joined(id)) === 1 ? joined(id) : id);
  const all = (list) => (Array.isArray(list) ? list.map(to) : list);
  const keys = (table) => (isTable(table) ? Object.fromEntries(Object.entries(table).map(([id, v]) => [to(id), v])) : table);
  const mended = (thing, how) => (isTable(thing) ? { ...thing, ...Object.fromEntries(Object.keys(how).filter((name) => name in thing).map((name) => [name, how[name](thing[name])])) } : thing);
  const pose = (given) => {
    const k = mended(given, { joints: keys, slide: keys, names: keys, flow: keys, half: all, hide: all, arrows: (list) => (Array.isArray(list) ? list.map((a) => mended(a, { on: to })) : list) });
    if (!isTable(k?.names) || !Array.isArray(k.arrows)) return k;
    const spoken = new Set(k.arrows.filter((a) => isTable(a) && typeof a.says === 'string').map((a) => a.on));
    const names = Object.entries(k.names).filter(([id]) => !spoken.has(id));
    const { names: _, ...rest } = k;
    return names.length ? { ...rest, names: Object.fromEntries(names) } : rest;
  };
  return mended(b, {
    parts: (list) => (Array.isArray(list) ? list.map((p) => mended(p, { id: to, parent: to, between: all })) : list),
    keyframes: (list) => (Array.isArray(list) ? list.map(pose) : list),
  });
}

const GONE = Symbol('gone');
// A rig block without some of the things in it, each by its path (checkRig's leaving). A part that others hang from stays as
// their holder, with its place and its hinge, so that they stand where they did.
export function mendRig(b, paths) {
  const next = structuredClone(b);
  for (const path of paths) {
    const place = path.slice(0, -1).reduce((v, key) => (v === GONE ? GONE : v?.[key]), next);
    if (place === GONE || place === undefined || place === null) continue; // what it is in goes too
    if (Array.isArray(place)) place[path.at(-1)] = GONE;
    else delete place[path.at(-1)];
  }
  const kept = (list) => list.filter((v) => v !== GONE);
  if (Array.isArray(next.parts)) {
    const left = kept(next.parts);
    next.parts = kept(next.parts.map((p, k) => (p === GONE ? holder(b.parts[k], left) : p)));
  }
  if (Array.isArray(next.keyframes)) {
    for (const f of next.keyframes) for (const name of ['arrows', 'half', 'hide']) {
      if (!Array.isArray(f?.[name])) continue;
      f[name] = kept(f[name]);
      if (!f[name].length) delete f[name];
    }
  }
  return next;
}
function holder(p, left) {
  if (!isTable(p) || typeof p.id !== 'string' || p.shape === HOLDER || p.between !== undefined || left.some((q) => q.id === p.id) || !left.some((q) => q.parent === p.id)) return GONE;
  const { id, parent, at, offset, tilt, axis } = p;
  const given = Object.entries({ id, parent, at, offset, tilt, axis }).filter(([, v]) => v !== undefined);
  return { ...Object.fromEntries(given), shape: HOLDER, size: [1e-3, 1e-3, 1e-3] };
}
