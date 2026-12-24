// What is wrong with a picture, each thing with where it is and how to put it right. First the words and numbers, then the
// drawing itself: it is laid out as the lesson will lay it out, on the narrowest phone, and looked at.
import { area, inside } from './shape.js';
import { TONES } from './look.js';
import { bare, copies, list, model, pairs, placed, repeated } from './model.js';
import { whole } from './draw.js';
import { frame, letters, placing } from './names.js';
import { spans } from './raster.js';
import { spacesIn } from './solid.js';
import { scaled } from './view.js';

export const LIMITS = {
  id: 24, caption: 120, simplified: 160, q: 160, options: [2, 4], option: 60, because: 200, // letters, and how many options
  parts: 24, named: [2, 8], name: 24, print: 12, points: 40, things: 60, number: 1e5,
  stages: 6, do: 40, then: 60, say: 200,
};
const L = LIMITS;
const SHAPES = {
  box: ['size', 'corner', 'round', 'deep'],
  oval: ['size', 'round', 'deep'],
  path: ['points', 'smooth', 'round', 'deep'],
  pipe: ['points', 'wide', 'smooth', 'deep'],
  fill: ['level'],
  spring: ['size'],
  arrow: ['points', 'smooth'],
};
const has = (shape, field) => Object.hasOwn(SHAPES, shape) && SHAPES[shape].includes(field);
const ANY = ['id', 'name', 'shape', 'tone', 'print', 'in', 'on', 'under', 'with', 'at', 'x', 'empty', 'row', 'hide'];
const EVERY = [...ANY, ...new Set(Object.values(SHAPES).flat())];
const CHANGE = ['at', 'x', 'size', 'points', 'level', 'deep', 'tone', 'print'];
const LISTS = ['size', 'level', 'tone', 'print', 'deep']; // one value for each copy of a row
const SIDES = ['left', 'right', 'above', 'below'];
const TINTS = Object.keys(TONES);
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,23}$/;
const NAME = `must be a short name of letters, digits, - and _, starting with a letter, at most ${L.id} long.`;
// What an author may have meant by a field there is not.
const MEANT = { colour: 'tone', color: 'tone', width: 'size', height: 'size', radius: 'size', r: 'size', label: 'name', position: 'at', depth: 'deep', hidden: 'hide', children: 'in', parent: 'in', move: 'change', set: 'change', text: 'print', from: 'points', to: 'points' };
const NO_VIEW = 'The student always looks straight at the cut. For a plan, a map or a chart use a diagram.';
const NO_TURN = 'Nothing turns in a picture. For what turns on a pivot use a rig.';
const NOT = { view: NO_VIEW, tall: 'size already says how high it is.', z: 'Only rows go back: row with rows.', rotation: NO_TURN, rotate: NO_TURN, angle: NO_TURN, turn: NO_TURN };

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isPair = (v) => Array.isArray(v) && v.length === 2 && v.every(isNum);
const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const and = (l, word = 'and') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${word} ${l.at(-1)}`);
const short = (v) => +v.toPrecision(3);
const article = (w) => `${/^[aeio]/.test(w) ? 'an' : 'a'} ${w}`;

/** The words and numbers: what is wrong with them goes into out, what could be better into notes. True when the drawing can be looked at all the same. */
function words(s, out, notes) {
  let light = 0; // faults in what the student reads: the drawing doesn't need them
  const say = (where, what) => out.push(`${where}: ${what}`);
  const read = (where, what) => (light++, say(where, what));
  if (!isTable(s)) return out.push('The picture must be an object with id, caption, guess and parts.'), false;
  // First what would be too much to look at, or too large to reckon with.
  for (const k of ['parts', 'stages']) if (Array.isArray(s[k]) && s[k].length > 2 * L[k]) return say(k, `${s[k].length} is far too many. At most ${L[k]}.`), false;
  (function huge(v, where, deep) {
    if (out.length > 7) return;
    if (deep > 8) say(where, 'lists inside lists go too deep here.');
    else if (typeof v === 'number' && !(Math.abs(v) <= L.number)) say(where, `must be a number of at most ${L.number}. Use a larger unit.`);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v).slice(0, 200)) huge(x, Array.isArray(v) ? `${where}[${k}]` : where ? `${where}.${k}` : k, deep + 1);
  })(s, '', 0);
  if (out.length) return false;

  const text = (o, key, where, most, must = true) => {
    const v = o[key];
    if (v === undefined) must && read(where + key, 'is missing.');
    else if (typeof v !== 'string' || !v.trim()) read(where + key, 'must be a few words.');
    else if (v.length > most) read(where + key, `is ${v.length} letters long. At most ${most}.`);
  };
  const known = (o, fields, where, can = and(fields), tell = say) => {
    for (const k of Object.keys(o)) {
      if (fields.includes(k)) continue;
      const hint = Object.hasOwn(NOT, k) ? NOT[k] : Object.hasOwn(MEANT, k) && fields.includes(MEANT[k]) ? `Use ${MEANT[k]}.` : '';
      tell(where + k, `there is no such field. ${hint || `Here you can use ${can}.`}`);
    }
  };
  const written = ['id', 'caption', 'simplified', 'guess', 'parts', 'stages'];
  known(s, [...written, 'type', 'v', 'checked'], '', and(written)); // the last three come from the lesson and the server
  if (typeof s.id !== 'string' || !ID.test(s.id)) say('id', NAME);
  text(s, 'caption', '', L.caption);
  text(s, 'simplified', '', L.simplified, false);

  // ---- Parts
  if (!Array.isArray(s.parts) || !s.parts.length) return say('parts', 'is missing: a list of the things in the picture, back to front.'), false;
  s.parts.forEach((p, i) => isTable(p) || say(`parts[${i}]`, 'must be an object with an id and a shape.'));
  if (!s.parts.every(isTable)) return false;
  const parts = repeated(s.parts);
  if (parts.length > L.parts) say('parts', `has ${parts.length} parts. At most ${L.parts}: use row for things that repeat, and leave out what the lesson does not speak of.`);
  const ids = new Map();
  parts.forEach((p, i) => {
    if (typeof p.id !== 'string' || !ID.test(p.id)) say(`parts[${i}].id`, NAME);
    else if (ids.has(p.id)) say(`parts[${i}].id`, `"${p.id}" is used twice.`);
    else ids.set(p.id, i);
  });
  const at = (id) => (typeof id === 'string' ? ids.get(bare(id)) : undefined);
  const get = (id) => parts[at(id)];
  // "pin.2" is the second pin: what is wrong with such a name, or ''.
  const noCopy = (id) => {
    if (!String(id).includes('.')) return '';
    const p = get(id);
    const n = String(id).slice(p.id.length + 1);
    if (!p.row) return `there is no "${id.slice(0, 2 * L.id)}": ${p.id} is one thing, not a row.`;
    return /^\d+$/.test(n) && +n >= 1 && +n <= copies(p) ? '' : `there is no "${id.slice(0, 2 * L.id)}". ${p.id} has ${copies(p)} copies: "${p.id}.1" is the first.`;
  };
  const missing = (id) => {
    if (typeof id !== 'string') return 'must be the id of a part, or a list of ids.';
    const low = id.toLowerCase();
    const near = [...ids.keys()].find((k) => k.toLowerCase() === low || String(get(k).name).toLowerCase() === low);
    return `there is no part "${id.slice(0, 2 * L.id)}". ${near ? `Did you mean "${near}"?` : `The parts are ${and([...ids.keys()])}.`}`;
  };
  // What a part's place, size and look may be, in the list of parts and in a stage's change. p: the part it is about.
  const values = (o, p, me) => {
    const n = copies(p);
    const sized = pairs({ row: p.row, size: o.size });
    const wh = Array.isArray(o.size) && (sized || (o.size.length === 2 && !o.size.every(Array.isArray))) && o.size.flat().every((v) => isNum(v) && v > 0);
    if (o.size !== undefined && !wh)
      say(`${me}size`, !p.row ? 'must be [width, height], both more than 0.' : `must be [width, height] for all ${n}, or with a list for what differs, like [1.4, [1, 2, 4]], or a [width, height] for each of the ${n}. All more than 0.`);
    if (o.at !== undefined && !isPair(o.at)) say(`${me}at`, 'must be [x, y], the middle of the part.');
    if (o.x !== undefined && !isNum(o.x)) say(`${me}x`, 'must be a number: where its middle is, from left to right.');
    for (const k of ['deep', 'corner']) if (o[k] !== undefined && !list(o[k]).every((v) => isNum(v) && v >= 0)) say(me + k, 'must be a number, 0 or more.');
    if (o.level !== undefined && !list(o.level).every((v) => isNum(v) && v >= 0 && v <= 1)) say(`${me}level`, 'must be from 0 (nothing) to 1 (full).');
    if (o.tone !== undefined && !list(o.tone).every((v) => TINTS.includes(v))) say(`${me}tone`, `must be one of ${and(TINTS, 'or')}.`);
    if (o.print !== undefined && !list(o.print).every((v) => typeof v === 'string' && v && v.length <= L.print)) say(`${me}print`, `must be a word or a number in quotes, at most ${L.print} letters.`);
    for (const k of LISTS) {
      const lists = k === 'size' ? (wh && !sized ? o.size.filter(Array.isArray) : []) : Array.isArray(o[k]) ? [o[k]] : [];
      if (!lists.length && !(k === 'size' && !p.row && o.size?.some?.(Array.isArray))) continue;
      if (!p.row) say(me + k, 'a list is for the copies of a row. This part has none.');
      else if (lists.some((l) => l.length !== n)) say(me + k, `the list needs ${n} values, one for each copy: the front row first, from left to right.`);
    }
  };
  parts.forEach((p, i) => {
    const me = `parts[${i}]${ID.test(p.id) ? ` (${p.id})` : ''}.`;
    if (!Object.hasOwn(SHAPES, p.shape)) return say(`${me}shape`, `must be one of ${and(Object.keys(SHAPES), 'or')}.`);
    const own = SHAPES[p.shape];
    const { each, ...given } = p;
    for (const k of Object.keys(given)) if (!ANY.includes(k) && !own.includes(k) && EVERY.includes(k)) say(me + k, p.shape === 'fill' ? 'a fill has none: it takes its outline from the space it is in.' : `${article(p.shape)} has none. It has ${and(own)}.`);
    known(given, EVERY, me, and([...own, ...ANY.filter((k) => k !== 'shape')]));
    text(p, 'name', me, L.name, false);
    for (const k of ['in', 'on', 'under', 'with'])
      for (const id of list(p[k])) {
        const j = at(id);
        if (j === undefined) say(me + k, missing(id));
        else if (noCopy(id)) say(me + k, noCopy(id));
        else if (j === i) say(me + k, 'is the part itself.');
        else if (j > i) say(me + k, `"${bare(id)}" comes later in the list. Put ${bare(id)} before ${p.id}.`);
      }
    values(p, p, me);
    if (own.includes('size')) {
      if (p.size === undefined) say(`${me}size`, 'is missing: [width, height].');
      if (p.at === undefined && ![p.in, p.on, p.under].some((v) => list(v).length)) say(`${me}at`, 'is missing: [x, y], the middle of the part. Or say what it stands on, with on and x.');
    }
    if (own.includes('points')) {
      const need = p.shape === 'path' ? 3 : 2;
      if (!Array.isArray(p.points) || p.points.length < need || !p.points.every(isPair)) say(`${me}points`, `must be a list of at least ${need} points [x, y] ${p.shape === 'path' ? 'round the outline' : 'along the line'}.`);
      else if (p.points.length > L.points) say(`${me}points`, `has ${p.points.length} points. At most ${L.points}: smooth: true rounds a line through few points.`);
    }
    if (p.shape === 'pipe' && !(isNum(p.wide) && p.wide > 0)) say(`${me}wide`, 'is missing: how wide the pipe or wall is.');
    for (const k of ['empty', 'smooth']) if (p[k] !== undefined && typeof p[k] !== 'boolean') say(me + k, 'must be true, or left out.');
    if (p.hide !== undefined && typeof p.hide !== 'boolean' && !SIDES.includes(p.hide)) say(`${me}hide`, `must be true, or the side it comes in from: ${and(SIDES, 'or')}.`);
    const [home] = list(p.in);
    if (p.empty && home === undefined) say(`${me}in`, 'is missing: an empty part is a space in another part. Say in which.');
    if (p.shape === 'fill' && (home === undefined || get(home)) && !get(home)?.empty) say(`${me}in`, 'a fill must be in an empty part: it fills that space up to level.');
    if (p.round !== undefined && !['standing', 'lying'].includes(p.round)) say(`${me}round`, 'must be "standing" (round like a bottle) or "lying" (round like a barrel on its side).');
    else if (p.round && p.deep !== undefined) say(`${me}deep`, 'a round part has none: it is as deep as it is wide. Leave out deep, or round.');
    const r = p.row;
    if (r !== undefined && !(isTable(r) && Number.isInteger(r.n) && r.n > 0 && (isNum(r.step) || isPair(r.step)) && (r.rows === undefined || (Number.isInteger(r.rows) && r.rows > 0)))) say(`${me}row`, 'must be { n: how many, step: how far from one to the next, rows?: how many such rows, one behind the other }.');
  });
  const things = parts.reduce((n, p) => n + copies(p), 0);
  if (things > L.things) say('parts', `make ${things} things with all their copies. At most ${L.things}: show fewer, and say so in simplified.`);
  const named = parts.filter((p) => p.name);
  if (named.length < L.named[0] && !parts.some((p) => p.print)) read('parts', 'need names: give at least two of them a name.');
  if (named.length > L.named[1]) read('parts', `${named.length} have a name. At most ${L.named[1]}: keep the names the lesson asks about.`);
  named.forEach((p, i) => named.findIndex((q) => q.name === p.name) < i && read(`parts (${p.id}).name`, `"${p.name}" is used twice. One of them can do without.`));

  // ---- Stages
  const stages = s.stages ?? [];
  if (!Array.isArray(stages) || !stages.every(isTable) || stages.length > L.stages) return say('stages', `must be a list of at most ${L.stages} steps.`), false;
  const proof = isTable(s.guess) ? s.guess.after : undefined;
  stages.forEach((t, i) => {
    const me = `stages[${i}].`;
    known(t, ['do', 'then', 'say', 'show', 'hide', 'lit', 'change'], me);
    text(t, 'do', me, L.do);
    text(t, 'then', me, L.then);
    text(t, 'say', me, L.say, proof !== i + 1);
    const real = (id, k) => {
      const p = get(id);
      const fault = p ? noCopy(id) : missing(id);
      if (fault) say(me + k, fault);
      return fault ? null : p;
    };
    for (const k of ['show', 'hide', 'lit']) for (const id of list(t[k])) real(id, k);
    if (t.change !== undefined && !(isTable(t.change) && Object.values(t.change).every(isTable))) say(`${me}change`, 'must be { part: { what is new } }, like { "water": { "level": 0.7 } }.');
    else
      for (const [id, v] of Object.entries(t.change ?? {})) {
        const p = real(id, 'change');
        if (!p) continue;
        const its = `${me}change.${id}.`;
        for (const k of Object.keys(v)) {
          if (!CHANGE.includes(k)) say(its + k, Object.hasOwn(NOT, k) ? NOT[k] : `can't change. What can: ${and(CHANGE)}.`);
          else if (['size', 'points', 'level'].includes(k) && Object.hasOwn(SHAPES, p.shape) && !has(p.shape, k)) say(its + k, `${article(p.shape)} has none.`);
        }
        values(v, id.includes('.') ? { ...p, row: undefined } : p, its);
        if (v.points !== undefined && Array.isArray(p.points) && !(Array.isArray(v.points) && v.points.length === p.points.length && v.points.every(isPair))) say(`${its}points`, `must be ${p.points.length} points, as many as the part has.`);
      }
    if (!t.show && !t.hide && !t.lit && !t.change) say(`stages[${i}]`, 'nothing happens. Give it show, hide, change or lit.');
  });

  // ---- The guess
  const g = s.guess;
  if (!isTable(g)) read('guess', 'is missing: { q, options, answer, because, after }. The student guesses on the flat page, then the picture shows the answer.');
  else {
    known(g, ['q', 'options', 'answer', 'because', 'after'], 'guess.', undefined, read);
    text(g, 'q', 'guess.', L.q);
    text(g, 'because', 'guess.', L.because);
    const [least, most] = L.options;
    const said = Array.isArray(g.options) ? g.options.map((o) => String(o).trim().toLowerCase()) : [];
    if (said.length < least || said.length > most || !g.options.every((o) => typeof o === 'string' && o.trim())) read('guess.options', `must be ${least} to ${most} short answers.`);
    else if (new Set(said).size < said.length) read('guess.options', 'two answers are the same.');
    else if (g.options.some((o) => o.length > L.option)) g.options.forEach((o, i) => o.length > L.option && read(`guess.options[${i}]`, `is ${o.length} letters long. At most ${L.option}.`));
    else if (!Number.isInteger(g.answer) || !g.options[g.answer]) read('guess.answer', `must be the number of the right option, from 0 to ${g.options.length - 1}.`);
    else {
      const right = g.options[g.answer];
      if (right.length > 5 && String(s.caption).toLowerCase().includes(said[g.answer])) read('caption', 'gives the answer away: the student reads it before the guess.');
      if (g.options.every((o, i) => i === g.answer || o.length * 1.35 < right.length)) notes.push('The right answer is much longer than the others, and students pick the longest. Make them alike.');
    }
    if (proof !== undefined && !(Number.isInteger(proof) && proof >= 0 && proof <= stages.length)) read('guess.after', stages.length ? `must be the number of the stage that shows the answer, from 1 to ${stages.length}, or 0: the 3D itself shows it.` : 'there are no stages: leave it out. The 3D itself must show the answer.');
    else if (proof === undefined && stages.length) read('guess.after', `is missing: which stage shows the answer, from 1 to ${stages.length}? 0: the 3D itself shows it, before any stage.`);
    for (const [, id] of [g.q, g.because, ...list(g.options)].join(' ').matchAll(/\{([^}]*)\}/g)) {
      const p = parts[ids.get(id)];
      if (!p?.name) read('guess', p ? `{${id}} has no name: only a part with a name has a letter.` : missing(id));
    }
  }
  return out.length === light;
}

const PHONE = 230; // the narrowest a picture gets, in pixels
const ENOUGH = 1.4; // how much of a part must show, in cells of 3 by 3 pixels, for a line to point at it

/** The drawing itself, on the flat page and in 3D. Goes on in short stretches. */
function* looks(s) {
  const out = new Set();
  const told = new Set();
  const once = (key, what) => told.has(key) || (told.add(key), out.add(what));
  const m = model(s);
  const { scene } = m;
  const l = yield* placing(m, frame(m, PHONE, (name) => ({ wide: name.length * 7, lines: 1 })));
  const { W, H } = l.seen[0];
  const small = scaled(l.v, 1 / 3);
  const u = (n) => short(n / scene.unit); // back in the author's own unit
  const [bx, by, bX, bY] = l.v.box;
  const w = bX - bx;
  const h = bY - by;
  const name = (g) => (g.copy ? g.key : g.id);
  const from = (g) => `x ${u(g.b[0])} to ${u(g.b[2])}, y ${u(g.b[1])} to ${u(g.b[3])}`;
  if (w / h > 8) out.add(`The picture is ${Math.round(w / h)} times as wide as it is high, so everything in it is thin. Draw a shorter piece, or make the thin things higher and say so in simplified.`);
  if (h / w > 6) out.add(`The picture is ${Math.round(h / w)} times as high as it is wide, so everything in it is thin. Draw a shorter piece, or make it wider and say so in simplified.`);
  // Whether a belongs with b: it is in it, on it, hangs from it or moves with it.
  const kin = (a, b) => {
    const todo = [a];
    for (let i = 0; todo.length && i < 60; i++) {
      const g = todo.pop();
      if (g.id === b.id) return true;
      todo.push(...[g.home, ...g.on, ...g.hang, g.lead].filter(Boolean), ...list(g.in).slice(1).flatMap((id) => pieces.filter((q) => q.key === id || q.id === bare(id))));
    }
    return false;
  };
  let pieces;
  const page = new Map(); // id -> the most of it that ever shows on the page, in cells
  const solid = new Map(); // and in 3D
  const covers = new Map(); // id -> what lies over it on the page
  const before = new Map(); // id -> what stands before it in 3D
  const add = (map, id, n) => map.set(id, (map.get(id) ?? 0) + n);
  for (let n = 0; n <= m.count; n++) {
    pieces = m.at(n);
    const when = n ? ` after stages[${n - 1}]` : '';
    const dots = pieces.map((g) => g.loops.map((l) => l.map(([x, y]) => small.px(x, y))));
    const rows = (i, f) => dots[i].forEach((l) => spans([l], W, H, (r, a, b) => f(r * W + a, r * W + b)));
    const on = new Uint8Array(W * H); // whose cell it is so far, back to front
    const mask = new Uint8Array(W * H);
    const all = pieces.map(() => 0);
    const mark = (g, bit) => rows(pieces.indexOf(g), (a, b) => { for (let o = a; o <= b; o++) mask[o] |= bit; });
    pieces.forEach((g, i) => {
      if (g.hidden || g.shape === 'arrow') return;
      const home = g.home && !g.hang.length ? g.home : null;
      const homes = !home ? [] : pieces.filter((q) => !q.hidden && (q === home || list(g.in).slice(1).some((id) => id === q.key || bare(id) === q.id)));
      const meets = new Map(); // the pieces whose cells it takes
      let outside = 0; // how much of it is not in what it is in
      let across = 0; // and lies over another solid part
      mask.fill(0);
      for (const q of homes) mark(q, 1);
      if (!g.empty) for (const q of spacesIn(pieces, g)) mark(q, 2);
      rows(i, (a, b) => {
        all[i] += b - a + 1;
        for (let o = a; o <= b; o++) {
          const j = on[o] - 1;
          const wall = j >= 0 && !pieces[j].empty;
          if (home && !(mask[o] & 1)) {
            outside++;
            if (wall) across++;
          }
          if (wall && !g.empty && !(mask[o] & 2)) meets.set(j, (meets.get(j) ?? 0) + 1);
          if (!g.back) on[o] = i + 1;
        }
      });
      if (home && g.shape !== 'fill' && (!n || home.empty)) {
        const where = `${name(g)} is at ${from(g)}, ${name(home)} at ${from(home)}`;
        const apart = homes.every((q) => g.b[0] >= q.b[2] || g.b[2] <= q.b[0] || g.b[1] >= q.b[3] || g.b[3] <= q.b[1]); // a space beside it takes no cells: nobody sees it
        if (home.empty && across > 4 && across > all[i] * 0.06) once(`out ${g.id}`, `${name(g)} goes through the wall of ${name(home)}${when}: ${where}. Make it fit.`);
        else if (!home.empty && (apart || outside > all[i] * 0.92)) once(`out ${g.id}`, `${name(g)} is not in ${name(home)}: ${where}. Move it${g.empty ? '' : ', or leave out in'}.`);
        else if (!home.empty && g.empty && across > 4 && across > all[i] * 0.06) once(`out ${g.id}`, `The space ${name(g)} goes on into another part. Name every part it goes through, in: ["${home.id}", ...], or make it smaller: ${where}.`);
      }
      for (const [j, cells] of meets) {
        const b = pieces[j];
        if (g.back || b.back || g.shape === 'fill' || b.shape === 'fill' || told.has(`out ${g.id}`)) continue;
        if (g.id === b.id ? g.home !== b.home : kin(g, b)) continue;
        const [little, big] = all[i] <= all[j] ? [g, b] : [b, g];
        // Of the smaller one. Cells round up what only just touches, so it is never more than the boxes round them share.
        const both = [0, 1].map((k) => Math.min(g.b[k + 2], b.b[k + 2]) - Math.max(g.b[k], b.b[k]));
        const share = Math.min(cells / Math.min(all[i], all[j]), (both[0] * both[1]) / Math.min(large(g), large(b)));
        if (cells <= 5 || share <= 0.12) continue;
        if (g.id === b.id) once(`both ${g.id} ${b.id}`, `The copies of ${g.id} overlap${when}: its step must be at least ${u(g.w)}.`);
        else {
          const ins = [...list(little.in), big.id].map((id) => `"${id}"`);
          const into = `give ${little.id} in: ${ins.length > 1 ? `[${ins.join(', ')}]` : ins[0]}${little === g ? '' : ` and put it after ${big.id} in the list`}`;
          const where = `${name(g)} is at ${from(g)}, ${name(b)} at ${from(b)}`;
          once(`both ${g.id} ${b.id}`, share > 0.9 ? `${name(little)} lies inside ${name(big)}${when}: ${into}.` : `${name(g)} and ${name(b)} overlap${when}: ${where}. In a cut nothing lies in front of anything else. Move one; or, if ${little.id} is sunk into ${big.id}, ${into}.`);
        }
      }
      const base = g.on[0];
      if (base && Math.min(g.b[2], base.b[2]) - Math.max(g.b[0], base.b[0]) < 0.2 * Math.min(g.w, base.w)) once(`on ${g.id}`, `${name(g)} does not stand on ${name(base)}${when}: it is at x ${u(g.b[0])} to ${u(g.b[2])}, and ${name(base)} at x ${u(base.b[0])} to ${u(base.b[2])}. Give it another x.`);
      if (g.on.length && g.hang.length && g.h < 1e-3) once(`room ${g.id}`, `${name(g)} has no room between ${name(g.on[0])} and ${name(g.hang[0])}${when}.`);
      if (n === 0 && (g.way === 'stand' || g.way === 'lie') && g.shape === 'path' && !g.empty && lopsided(g))
        out.add(`${name(g)} is round, but its outline is not the same ${g.way === 'lie' ? 'above and below' : 'left and right of'} its middle line (${g.way === 'lie' ? 'y' : 'x'} = ${u(g.axis)}). Draw both sides of the cut in one outline; what is hollow is an empty part in it.`);
    });

    // How much of each part shows, and what is in its way.
    const { page: flat, solid: deep } = l.seen[n];
    const [shows, stands] = [flat, deep].map((who) => {
      const c = new Uint32Array(pieces.length + 1);
      for (const k of who) c[k]++;
      return c;
    });
    const sum = [new Map(), new Map()];
    pieces.forEach((g, i) => {
      if (g.hidden || g.shape === 'arrow') return;
      const size = Math.abs(dots[i].reduce((t, l) => t + area(l), 0));
      const seen = size * (all[i] ? shows[i + 1] / all[i] : 1); // a thin line can lie between the cells
      for (const id of g.shape === 'fill' ? [g.id, g.home.id] : [g.id]) { // a space shows by the liquid in it
        add(sum[0], id, seen);
        add(sum[1], id, stands[i + 1]);
      }
      const hiders = (who) => {
        const over = new Map();
        rows(i, (a, b) => { for (let o = a; o <= b; o++) if (who[o] && who[o] !== i + 1) add(over, who[o], 1); });
        return [...new Set([...over].filter(([, c]) => c > all[i] * 0.15).sort((a, b) => b[1] - a[1]).map(([j]) => pieces[j - 1].id))].filter((id) => id !== g.id).slice(0, 3);
      };
      if (all[i] && !shows[i + 1] && !covers.has(g.id)) covers.set(g.id, hiders(flat));
      if (all[i] && !stands[i + 1] && !before.has(g.id)) before.set(g.id, hiders(deep));
    });
    [page, solid].forEach((map, k) => { for (const [id, c] of sum[k]) map.set(id, Math.max(c, map.get(id) ?? 0)); });
    if (n && !scene.stages[n - 1].lit && !differs(l.seen[n - 1], l.seen[n])) out.add(`stages[${n - 1}] changes nothing you can see. Change it more, or light up a part with lit.`);
    yield;
  }
  // A named part has to be seen, and thick enough to point at.
  for (const p of scene.parts) {
    if (!p.name || [...told].some((k) => k.startsWith('both ') && k.split(' ').includes(p.id))) continue; // it has its advice
    if (p.shape === 'arrow' ? !l.seen.some((_, n) => m.at(n).some((g) => g.id === p.id && !g.hidden)) : !page.has(p.id)) out.add(`${p.id} is never shown. Show it in a stage, or leave out hide.`);
    else if (p.shape === 'arrow') continue;
    else if (page.get(p.id) < ENOUGH) {
      const over = page.get(p.id) ? [] : covers.get(p.id) ?? [];
      out.add(over.length ? `${p.id} can't be seen on the flat page: ${and(over)} ${over.length > 1 ? 'cover' : 'covers'} all of it. Give the name to ${over.length > 1 ? 'one of them' : over[0]}, or make ${over.length > 1 ? 'them' : over[0]} smaller.` : `${p.id} is too small to see on a phone. Make it at least ${u(w * 0.025)} wide and high${scene.simplified ? '' : ', and say in simplified that it is drawn larger'}, or take its name away.`);
    } else if (!solid.get(p.id)) {
      const over = before.get(p.id) ?? [];
      out.add(`${p.id} can't be seen in 3D${over.length ? `: ${and(over)} ${over.length > 1 ? 'stand' : 'stands'} before it` : ''}. A round thing bulges out of the page. Give ${p.id} more room, or make it larger.`);
    }
  }
  for (const id of l.cramped) out.add(`The word on ${id} doesn't fit on a phone. Make ${id} larger or the word shorter, or give ${id} a name instead.`);
  return { problems: [...out], m };
}
const large = (g) => Math.abs(g.loops.reduce((sum, l) => sum + area(l), 0));
/** Round, but not the same on both sides of its middle line. */
function lopsided(g) {
  const lie = g.way === 'lie';
  const has = (x, y) => g.loops.some((l) => inside(l, x, y));
  let odd = 0;
  let sum = 0;
  for (let a = 0; a < 12; a++)
    for (let b = 0; b < 12; b++) {
      const x = g.b[0] + (g.w * (a + 0.37)) / 12;
      const y = g.b[1] + (g.h * (b + 0.41)) / 12;
      const here = has(x, y);
      const there = lie ? has(x, 2 * g.axis - y) : has(2 * g.axis - x, y);
      if (here || there) sum++;
      if (here !== there) odd++;
    }
  return odd > sum * 0.12;
}
/** Whether a stage shows: something moved, on the page or in 3D, or took another tone, word or arrow. */
function differs(a, b) {
  let dots = 0;
  for (const side of ['page', 'solid']) for (let o = 0; o < a[side].length; o++) if (a[side][o] !== b[side][o] && ++dots > 3) return true;
  const far = (p, q) => Math.abs(p - q) > 0.15;
  return b.pieces.some((g, i) => {
    const q = a.pieces[i];
    return g.tone !== q.tone || g.print !== q.print || g.hidden !== q.hidden || (g.shape === 'arrow' && g.run.some((p, j) => far(p[0], q.run[j][0]) || far(p[1], q.run[j][1])));
  });
}

/**
 * problems: everything wrong with it (an empty list: it can be shown). notes: what could be better. m: its model, when it could be drawn.
 * wordsOnly: only the words and numbers are read, and nothing is laid out: for a server that has no time to look at the drawing.
 */
export const checkScene = (s, how) => whole(checking(s, how));
/** The same in short stretches, for a page that must not stand still. */
export function* checking(s, { wordsOnly = false } = {}) {
  const problems = [];
  const notes = [];
  if (!words(s, problems, notes) || wordsOnly) return { problems, notes };
  yield;
  const { problems: more, m } = yield* looks(s);
  if (!s.guess?.after && m.at(0).every((g) => g.hidden || !['stand', 'lie', 'pipe', 'coil'].includes(g.way)) && !m.scene.parts.some((p) => p.row?.rows > 1)) notes.push('Everything goes straight back, so the 3D itself shows nothing new. If a stage shows the answer, name it in guess.after; if not, a diagram does it better.');
  return { problems: [...problems, ...more], notes, m };
}
/** How each part was understood, for the author, who has not seen it. */
export function understood(m) {
  const first = new Map(); // of each part, its first copy
  for (const g of m.at(0)) if (!first.has(g.id)) first.set(g.id, g);
  const letter = letters(m);
  const u = (n) => short(n / m.scene.unit);
  const what = (g) => {
    if (g.shape === 'arrow') return 'an arrow';
    if (g.way === 'stand' && g.shape === 'oval' && Math.abs(g.w - g.h) < 0.05 * g.w) return 'a ball';
    return { coil: 'a spring', pipe: 'a round pipe', stand: 'round, standing', lie: 'round, lying' }[g.way] ?? `straight, goes ${u(g.far)} back`;
  };
  return m.scene.parts
    .filter((p) => p.name || !p.empty)
    .map((p) => {
      const g = first.get(p.id);
      const more = [g.empty && `a space in ${and(list(p.in))}`, p.row && `${copies(p)} of them`, g.cut && 'cut open', p.hide && (p.hide === true ? 'not there at first' : `comes in from ${p.hide === 'left' || p.hide === 'right' ? `the ${p.hide}` : p.hide}`)];
      return `${letter.has(p.id) ? `${letter.get(p.id)} ${p.name} (${p.id})` : p.id}: ${[what(g), ...more].filter(Boolean).join(', ')}`;
    });
}
