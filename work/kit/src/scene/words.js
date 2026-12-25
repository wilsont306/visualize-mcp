// What is wrong with the words and numbers of a picture, each thing with where it is and how to put it right. Nothing is laid
// out or drawn for it, so the lesson page takes in this file alone. What only a look at the drawing can tell is in check.js.
import { TONES } from './look.js';
import { bare, copies, list, pairs, repeated } from './model.js';

/** How much of everything there can be: letters of a text, or how many things. */
export const LIMITS = {
  id: 24,
  caption: 120,
  simplified: 160,
  q: 160,
  options: [2, 4],
  option: 60,
  because: 200,
  parts: 24,
  named: [2, 8],
  name: 24,
  small: 4,
  about: 80,
  print: 12,
  points: 40,
  things: 60,
  number: 1e5,
  // What has a name is at least 1/20 as long as the picture's longer side, and 1/50 thick: less is lost on a phone.
  long: 20,
  thick: 50,
  stages: 6,
  bags: 16, // things that are round on every side, with their rooms and linings: each takes the page as long as ten others
  do: 40,
  then: 60,
  say: 200,
};
/** What a ready-made picture may have more of: it was made and looked at before anyone uses it. The page draws it in time all the same, in short
 *  stretches, and builds it in such stretches too while the student is on a card before it; what is still to build when its card
 *  opens is built in one go. A step whose frames take too long is there at once, without moving. */
export const STOCK = { ...LIMITS, small: 8, parts: 90, points: 320, things: 140 };
/** Nobody counts letters exactly. A text so many times as long as it may be is still taken, and the author hears of it: the page has room for that. */
const MORE = 1.2;
/** What each shape has of its own, besides what any part can have. */
const SHAPES = {
  box: ['size', 'corner', 'round', 'sides', 'deep', 'cut', 'along', 'go'],
  oval: ['size', 'round', 'deep', 'cut', 'along', 'go'],
  path: ['points', 'smooth', 'round', 'sides', 'deep', 'cut'],
  pipe: ['points', 'wide', 'smooth', 'deep', 'cut'],
  fill: ['level'],
  spring: ['size', 'along', 'go'],
  arrow: ['points', 'smooth'],
  line: ['points', 'smooth'],
};
const ANY = ['id', 'name', 'small', 'about', 'shape', 'tone', 'print', 'in', 'on', 'under', 'with', 'at', 'x', 'back', 'empty', 'row', 'hide'];
const EVERY = [...ANY, ...new Set(Object.values(SHAPES).flat())];
/** What these can't use of the fields that all others have. Said, because it would change nothing. */
const LACKS = {
  fill: ['at', 'x', 'on', 'under', 'with', 'back', 'empty'],
  arrow: ['on', 'under', 'back', 'empty', 'print'],
  line: ['on', 'under', 'back', 'empty', 'print'],
};
const CHANGE = ['at', 'x', 'go', 'size', 'points', 'level', 'deep', 'tone', 'print']; // what a stage can change of a part
const LISTS = ['size', 'level', 'tone', 'print', 'deep']; // these can have one value for each copy of a row
const SIDES = ['left', 'right', 'above', 'below'];
const TINTS = Object.keys(TONES);
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,23}$/;
const NAME = `must be a short name of letters, digits, - and _, starting with a letter, at most ${LIMITS.id} long.`;
/** What an author may have meant by a field there is not. */
const MEANT = {
  colour: 'tone',
  color: 'tone',
  width: 'size',
  height: 'size',
  radius: 'size',
  r: 'size',
  label: 'name',
  info: 'about',
  description: 'about',
  position: 'at',
  depth: 'deep',
  hidden: 'hide',
  children: 'in',
  parent: 'in',
  move: 'change',
  set: 'change',
  text: 'print',
  from: 'points',
  to: 'points',
};
const NO_VIEW = 'The student always looks straight at the cut. For a plan, a map or a chart use a diagram.';
const NO_TURN = 'Nothing turns in a picture. For what turns on a pivot use a rig.';
/** And what to say of a field that nothing here stands for. */
const NOT = {
  view: NO_VIEW,
  tall: 'size already says how high it is.',
  z: 'What lies behind the cut has back: how far. Several one behind the other: row with rows.',
  rotation: NO_TURN,
  rotate: NO_TURN,
  angle: NO_TURN,
  turn: NO_TURN,
};

const isNum = (value) => typeof value === 'number' && Number.isFinite(value);
const isPair = (value) => Array.isArray(value) && value.length === 2 && value.every(isNum);
export const isTable = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
/** A list in words: "a, b and c". */
export const and = (words, last = 'and') => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`);
const article = (word) => `${/^[aeio]/.test(word) ? 'an' : 'a'} ${word}`;

/** What to say of a field that a shape hasn't, or '' if it has it, or no shape does. */
function none(shape, field) {
  if (!Object.hasOwn(SHAPES, shape) || !EVERY.includes(field)) return '';
  const lacks = LACKS[shape]?.includes(field);
  if (SHAPES[shape].includes(field) || (ANY.includes(field) && !lacks)) return '';
  if (shape === 'fill') return 'a fill has none: it fills the space it is in, from its foot up to level.';
  if (lacks) return `${article(shape)} has none: it is ink and not a thing. Its points say where it is, and its name what it is.`;
  return `${article(shape)} has none. It has ${and(SHAPES[shape])}.`;
}

/** Whether a part is not there yet when the student guesses: then it has no letter either. */
export function late(parts, part, deep = 0) {
  if (!part || deep > 8) return false;
  const nothing = part.shape === 'fill' && part.level !== undefined && list(part.level).every((level) => level === 0);
  return Boolean(part.hide) || nothing || [list(part.in)[0], part.with].some((id) => id !== undefined && late(parts, parts.find((other) => other.id === bare(id)), deep + 1));
}

/** problems: what is wrong. notes: what could be better. sound: the drawing can be looked at all the same. L: how much of everything there may be: LIMITS, or STOCK for a ready-made one. */
export function checkWords(picture, L = LIMITS) {
  const problems = [];
  const notes = [];
  const stop = { problems, notes, sound: false }; // the rest would make no sense
  let light = 0; // problems with what the student reads: the drawing doesn't need that
  const say = (where, what) => problems.push(`${where}: ${what}`);
  const read = (where, what) => {
    light += 1;
    say(where, what);
  };
  if (!isTable(picture)) {
    problems.push('The picture must be an object with id, caption, guess and parts.');
    return stop;
  }
  // First what would be too much to look at, or too large to reckon with.
  for (const key of ['parts', 'stages']) {
    if (!Array.isArray(picture[key]) || picture[key].length <= 2 * L[key]) continue;
    say(key, `${picture[key].length} is far too many. At most ${L[key]}.`);
    return stop;
  }
  const huge = (value, where, deep) => {
    if (problems.length > 7) return;
    if (deep > 8) say(where, 'lists inside lists go too deep here.');
    else if (typeof value === 'number' && !(Math.abs(value) <= L.number)) say(where, `must be a number of at most ${L.number}. Use a larger unit.`);
    else if (value && typeof value === 'object') for (const [key, inside] of Object.entries(value).slice(0, 1000)) huge(inside, Array.isArray(value) ? `${where}[${key}]` : where ? `${where}.${key}` : key, deep + 1);
  };
  huge(picture, '', 0);
  if (problems.length) return stop;

  const long = []; // texts a little over their length
  const tooLong = (where, value, most) => {
    if (value.length > most * MORE) read(where, `is ${value.length} letters long. At most ${most}.`);
    else if (value.length > most) long.push(`${where} (${value.length} letters, at most ${most})`);
    return value.length > most * MORE;
  };
  const text = (of, key, where, most, must = true) => {
    const value = of[key];
    if (value === undefined) {
      if (must) read(where + key, 'is missing.');
    } else if (typeof value !== 'string' || !value.trim()) read(where + key, 'must be a few words.');
    else if (tooLong(where + key, value, most)) return;
    else if (where !== 'guess.' && /\{.*\}/.test(value)) read(where + key, `has ${value.match(/\{.*?\}/)[0]} in it, and only the guess has letters. Write the name itself.`);
  };
  const known = (of, fields, where, can = and(fields), tell = say) => {
    for (const key of Object.keys(of)) {
      if (fields.includes(key)) continue;
      const hint = Object.hasOwn(NOT, key) ? NOT[key] : Object.hasOwn(MEANT, key) && fields.includes(MEANT[key]) ? `Use ${MEANT[key]}.` : '';
      tell(where + key, `there is no such field. ${hint || `Here you can use ${can}.`}`);
    }
  };
  const written = ['id', 'caption', 'simplified', 'guess', 'parts', 'stages'];
  known(picture, [...written, 'type', 'v', 'checked'], '', and(written)); // the last three come from the lesson and the server
  if (typeof picture.id !== 'string' || !ID.test(picture.id)) say('id', NAME);
  text(picture, 'caption', '', L.caption);
  text(picture, 'simplified', '', L.simplified, false);

  // ---- Parts
  if (!Array.isArray(picture.parts) || !picture.parts.length) {
    say('parts', 'is missing: a list of the things in the picture, back to front.');
    return stop;
  }
  picture.parts.forEach((part, i) => isTable(part) || say(`parts[${i}]`, 'must be an object with an id and a shape.'));
  if (!picture.parts.every(isTable)) return stop;
  const parts = repeated(picture.parts);
  if (parts.length > L.parts) say('parts', `has ${parts.length} parts. At most ${L.parts}: use row for things that repeat, and leave out what the lesson does not speak of.`);
  const ids = new Map();
  parts.forEach(({ id }, i) => {
    if (typeof id !== 'string' || !ID.test(id)) say(`parts[${i}].id`, NAME);
    else if (ids.has(id)) say(`parts[${i}].id`, `"${id}" is used twice.`);
    else ids.set(id, i);
  });
  const placeOf = (id) => (typeof id === 'string' ? ids.get(bare(id)) : undefined);
  const get = (id) => parts[placeOf(id)];
  const cut = (id) => id.slice(0, 2 * L.id);
  /** "pin.2" is the second pin: what is wrong with such a name, or ''. */
  const noCopy = (id) => {
    if (!String(id).includes('.')) return '';
    const part = get(id);
    const copy = String(id).slice(part.id.length + 1);
    if (!part.row) return `there is no "${cut(id)}": ${part.id} is one thing, not a row.`;
    if (/^\d+$/.test(copy) && Number(copy) >= 1 && Number(copy) <= copies(part)) return '';
    return `there is no "${cut(id)}". ${part.id} has ${copies(part)} copies: "${part.id}.1" is the first.`;
  };
  const missing = (id) => {
    if (typeof id !== 'string') return 'must be the id of a part, or a list of ids.';
    const low = id.toLowerCase();
    const near = [...ids.keys()].find((other) => other.toLowerCase() === low || String(get(other).name).toLowerCase() === low);
    return `there is no part "${cut(id)}". ${near ? `Did you mean "${near}"?` : `The parts are ${and([...ids.keys()])}.`}`;
  };
  /** The points of a part, in the list of parts and in a stage's change. There they can be more or fewer: one outline becomes the other. */
  const drawn = (points, shape, me) => {
    const least = shape === 'path' ? 3 : 2;
    if (!Array.isArray(points) || points.length < least || !points.every(isPair)) say(`${me}points`, `must be a list of at least ${least} points [x, y] ${shape === 'path' ? 'round the outline' : 'along the line'}.`);
    else if (points.length > L.points) say(`${me}points`, `has ${points.length} points. At most ${L.points}: smooth: true rounds a line through few points.`);
  };
  /** What a part's place, size and look may be, in the list of parts and in a stage's change. part: the one it is about. */
  const values = (given, part, me) => {
    const { size, at, x, go, level, tone, print } = given;
    const count = copies(part);
    const forEach = pairs({ row: part.row, size }); // a [width, height] for each copy; else each of the two can be a list for the copies
    const both = !forEach && Array.isArray(size) && size.every(Array.isArray);
    const sized = Array.isArray(size) && (forEach || size.length === 2) && size.flat().every((value) => isNum(value) && value > 0);
    if (size !== undefined && !sized)
      say(`${me}size`, !part.row ? 'must be [width, height], both more than 0.' : `must be [width, height] for all ${count}, or with a list for what differs, like [1.4, [1, 2, 4]], or a [width, height] for each of the ${count}. All more than 0.`);
    if (at !== undefined && !isPair(at)) say(`${me}at`, 'must be [x, y], the middle of the part.');
    if (x !== undefined && !isNum(x)) say(`${me}x`, 'must be a number: where its middle is, from left to right.');
    if (go !== undefined && !(isNum(go) && Math.abs(go) <= 10)) say(`${me}go`, 'must be a number: how far along its line it is, 0 at the start, 0.5 half-way and 1 at the end. What goes past the end comes in again at the start.');
    else if (go !== undefined && part.along === undefined) say(`${me}go`, 'is how far along a line it is. Say along which, with along.');
    for (const [key, least, what] of [['deep', 1e-9, 'more than 0'], ['corner', 0, '0 or more']]) if (given[key] !== undefined && !list(given[key]).every((value) => isNum(value) && value >= least)) say(me + key, `must be a number, ${what}.`);
    if (level !== undefined && !list(level).every((value) => isNum(value) && value >= 0 && value <= 1)) say(`${me}level`, 'must be from 0 (nothing) to 1 (full).');
    if (tone !== undefined && !list(tone).every((value) => TINTS.includes(value))) say(`${me}tone`, `must be one of ${and(TINTS, 'or')}.`);
    if (print !== undefined && !list(print).every((value) => typeof value === 'string' && value && value.length <= L.print)) say(`${me}print`, `must be a word or a number in quotes, at most ${L.print} letters.`);
    for (const key of LISTS) {
      const lists = key === 'size' ? (sized && !forEach ? size.filter(Array.isArray) : []) : Array.isArray(given[key]) ? [given[key]] : [];
      if (!lists.length && !(key === 'size' && !part.row && size?.some?.(Array.isArray))) continue;
      if (!part.row) say(me + key, 'a list is for the copies of a row. This part has none.');
      else if (lists.some((all) => all.length !== count)) say(me + key, key === 'size' && both ? `must be a [width, height] for each of the ${count} copies, or [widths, heights] with ${count} of each.` : `the list needs ${count} values, one for each copy: the front row first, from left to right.`);
    }
  };
  parts.forEach((part, i) => {
    const { id, name, small, shape, points, wide, cut: open, hide, empty, round, sides, back, along, row } = part;
    const me = `parts[${i}]${ID.test(id) ? ` (${id})` : ''}.`;
    if (!Object.hasOwn(SHAPES, shape)) return say(`${me}shape`, `must be one of ${and(Object.keys(SHAPES), 'or')}.`);
    const own = SHAPES[shape];
    const { each, ...given } = part; // each comes from repeated(), not from the author
    for (const key of Object.keys(given)) if (none(shape, key)) say(me + key, none(shape, key));
    known(given, EVERY, me, and([...own, ...ANY.filter((key) => key !== 'shape' && !none(shape, key))]));
    for (const key of ['name', 'small']) text(part, key, me, L.name, false);
    text(part, 'about', me, L.about, false);
    if (name && small) read(`${me}small`, 'is for a part without a name. This one has a name.');
    else if (part.about && !name && !small) read(`${me}about`, 'is read near a part that has a name. Give it a name; or small, a name that shows only near.');
    const circle = isTable(row) && row.round !== undefined;
    for (const [key, others] of [...['in', 'on', 'under', 'with', 'along'].map((key) => [key, list(part[key])]), ['row.round', circle ? [row.round] : []]])
      for (const other of key === 'along' && others.length !== 1 && part.along !== undefined ? [] : others) {
        const j = placeOf(other);
        if (j === undefined) say(me + key, missing(other));
        else if (noCopy(other)) say(me + key, noCopy(other));
        else if (j === i) say(me + key, 'is the part itself.');
        else if (j > i) say(me + key, `"${bare(other)}" comes later in the list. Put ${bare(other)} before ${id}.`);
      }
    values(part, part, me);
    if (own.includes('size')) {
      if (part.size === undefined) say(`${me}size`, 'is missing: [width, height].');
      if (part.at === undefined && along === undefined && ![part.in, part.on, part.under].some((others) => list(others).length)) say(`${me}at`, 'is missing: [x, y], the middle of the part. Or say what it stands on, with on and x.');
    }
    if (own.includes('points')) drawn(points, shape, me);
    const line = typeof along === 'string' && get(along);
    if (Array.isArray(along)) say(`${me}along`, 'must be the id of one part: it can go along one line only.');
    else if (line && !['pipe', 'arrow', 'line'].includes(line.shape)) say(`${me}along`, `must be a pipe, an arrow or a line: ${line.id} is ${article(String(line.shape))}.`);
    if (along !== undefined && ['at', 'x', 'on', 'under'].some((key) => part[key] !== undefined)) say(`${me}along`, 'already says where it is, with go. Leave out at, x, on and under.');
    if (shape === 'pipe' && !(isNum(wide) && wide > 0)) say(`${me}wide`, 'is missing: how wide the pipe or wall is.');
    for (const key of ['empty', 'smooth']) if (part[key] !== undefined && typeof part[key] !== 'boolean') say(me + key, 'must be true, or left out.');
    if (open !== undefined && (typeof open !== 'boolean' || empty)) say(`${me}cut`, empty ? 'is for what is solid: a space is always open.' : 'must be true (cut open along the page) or false (whole), or left out.');
    if (hide !== undefined && typeof hide !== 'boolean' && !SIDES.includes(hide)) say(`${me}hide`, `must be true, or the side it comes in from: ${and(SIDES, 'or')}.`);
    const [home] = list(part.in);
    if (back !== undefined) {
      const far = Array.isArray(back) && shape === 'pipe' ? back : [back];
      if (!far.every((value) => isNum(value) && value >= 0) || (Array.isArray(back) && far.length !== points?.length)) say(`${me}back`, `must be a number, 0 or more: how far behind the cut it begins${shape === 'pipe' ? '. Or a list with one for each point' : ''}.`);
      else if (isTable(row) && row.round !== undefined) say(`${me}back`, 'is for what stands behind the cut by itself. In a circle each has its place round the middle line. Leave out one of the two.');
      else if (Array.isArray(back) && (part.deep !== undefined || open || parts.some((other) => list(other.in).some((value) => bare(value) === id)))) say(`${me}back`, 'a pipe that goes back on its way stays whole: it can\'t be cut open or have something in it. Give one number for all of it, or leave out deep, cut and what is in it.');
      else if (home !== undefined) say(`${me}back`, 'is for what stands behind the cut by itself. What is in something lies in the cut with it. Leave out one of the two.');
      else if (Array.isArray(back) && points.some((p, i) => i && Math.hypot(...[0, 1].map((k) => p[k] - points[i - 1][k])) < 1e-6)) say(`${me}points`, 'two points one after the other are in the same place on the page. Let the pipe go a little to the side while it goes back.');
    }
    if (empty && home === undefined) say(`${me}in`, 'is missing: an empty part is a space in another part. Say in which.');
    if (shape === 'fill' && (home === undefined || get(home)) && !get(home)?.empty) say(`${me}in`, 'a fill must be in an empty part: it fills that space up to level.');
    if (round !== undefined && !['standing', 'lying', 'all'].includes(round)) say(`${me}round`, 'must be "standing" (round like a bottle), "lying" (round like a barrel on its side) or "all" (round on every side, like a bag).');
    else if (round && round !== 'all' && part.deep !== undefined) say(`${me}deep`, 'a round part has none: it is as deep as it is wide. Leave out deep, or round.');
    if (sides !== undefined && own.includes('sides') && !(['standing', 'lying'].includes(round) && [4, 6, 8, 10, 12].includes(sides))) say(`${me}sides`, 'must be 4, 6, 8, 10 or 12, and goes with round "standing" or "lying": so many flat sides instead of a true circle.');
    const whole = (value) => Number.isInteger(value) && value > 0;
    if (each) {
      // Its row is that of what it is in, on or under, and has been looked at there.
    } else if (circle) {
      if (!whole(row.n) || row.step !== undefined || row.rows !== undefined) say(`${me}row`, 'in a circle it is { n: how many all round, round: the part they stand round }, and nothing else.');
      if (empty || ['fill', 'arrow', 'line'].includes(shape)) say(`${me}row`, 'only solid things can stand in a circle.');
      if (parts.some((other) => ['in', 'on', 'under', 'with', 'along'].some((key) => list(other[key]).some((value) => bare(value) === id)))) say(`${me}row`, `nothing can be in ${id}, stand on it or go with it: it stands in a circle.`);
    } else if (along !== undefined && isTable(row)) {
      if (!whole(row.n) || row.step !== undefined || row.rows !== undefined) say(`${me}row`, 'along a line it is { n: how many }, and nothing else: they lie evenly along it.');
    } else if (row !== undefined && !(isTable(row) && whole(row.n) && (isNum(row.step) || isPair(row.step)) && (row.rows === undefined || whole(row.rows)))) say(`${me}row`, 'must be { n: how many, step: how far from one to the next, rows?: how many such rows, one behind the other }.');
  });
  const things = parts.reduce((sum, part) => sum + copies(part), 0);
  if (things > L.things) say('parts', `make ${things} things with all their copies. At most ${L.things}: show fewer, and say so in simplified.`);
  const bags = new Set(); // round on every side, or in something that is
  for (const part of parts) if (part.round === 'all' || (part.round === undefined && ['box', 'path'].includes(part.shape) && bags.has(get(list(part.in)[0])))) bags.add(part);
  const many = [...bags].reduce((sum, part) => sum + copies(part), 0);
  if (many > L.bags) say('parts', `${many} things are round on every side, with what is in them. At most ${L.bags}: draw the small ones as ovals, and a cloud as one outline.`);
  const named = parts.filter((part) => part.name);
  if (named.length < L.named[0] && !parts.some((part) => part.print)) read('parts', 'need names: give at least two of them a name.');
  if (named.length > L.named[1]) read('parts', `${named.length} have a name. At most ${L.named[1]}: keep the names the lesson asks about.`);
  const small = parts.filter((part) => part.small && !part.name);
  if (small.length > L.small) read('parts', `${small.length} have a small name. At most ${L.small}.`);
  const called = [...named, ...small];
  const nameOf = (part) => part.name ?? part.small;
  called.forEach((part, i) => {
    if (called.findIndex((other) => nameOf(other) === nameOf(part)) < i) read(`parts (${part.id}).${part.name ? 'name' : 'small'}`, `"${nameOf(part)}" is used twice. One of them can do without.`);
  });

  // ---- Stages
  const stages = picture.stages ?? [];
  if (!Array.isArray(stages) || !stages.every(isTable) || stages.length > L.stages) {
    say('stages', `must be a list of at most ${L.stages} steps.`);
    return stop;
  }
  const proof = isTable(picture.guess) ? picture.guess.after : undefined;
  const mute = [];
  stages.forEach((stage, i) => {
    const me = `stages[${i}].`;
    known(stage, ['do', 'then', 'say', 'show', 'hide', 'lit', 'change', 'first'], me);
    text(stage, 'do', me, L.do);
    text(stage, 'then', me, L.then);
    text(stage, 'say', me, L.say, false);
    if (stage.say === undefined && proof !== i + 1) mute.push(`"${stage.do}"`);
    /** The part that is meant, or null once what is wrong with its name has been said. */
    const real = (id, key) => {
      const part = get(id);
      const fault = part ? noCopy(id) : missing(id);
      if (fault) say(me + key, fault);
      return fault ? null : part;
    };
    for (const key of ['show', 'hide', 'lit', 'first']) for (const id of list(stage[key])) real(id, key);
    if (stage.change !== undefined && !(isTable(stage.change) && Object.values(stage.change).every(isTable))) say(`${me}change`, 'must be { part: { what is new } }, like { "water": { "level": 0.7 } }.');
    else
      for (const [id, change] of Object.entries(stage.change ?? {})) {
        const part = real(id, 'change');
        if (!part) continue;
        const its = `${me}change.${id}.`;
        for (const key of Object.keys(change)) {
          if (!CHANGE.includes(key)) say(its + key, Object.hasOwn(NOT, key) ? NOT[key] : `can't change. What can: ${and(CHANGE)}.`);
          else if (none(part.shape, key)) say(its + key, none(part.shape, key));
        }
        values(change, id.includes('.') ? { ...part, row: undefined } : part, its);
        if (change.points !== undefined && SHAPES[part.shape]?.includes('points')) drawn(change.points, part.shape, its);
      }
    // What moves first has to be new in this stage, and something has to be left for the second half.
    if (stage.first !== undefined && (stage.change === undefined || isTable(stage.change))) {
      const moves = [...list(stage.show), ...list(stage.hide), ...Object.keys(stage.change ?? {})].map(String);
      const first = list(stage.first).map(String);
      const still = first.filter((id) => get(id) && !moves.some((other) => other === id || bare(other) === id));
      if (still.length) say(`${me}first`, `${and(still.map(cut))} ${still.length > 1 ? 'do' : 'does'} not change, come or go in this stage. What can move first: ${and(moves.map(cut)) || 'nothing'}.`);
      else if (moves.length && moves.every((id) => first.includes(id) || first.includes(bare(id)))) say(`${me}first`, 'names everything that is new in this stage, so nothing is left to come after it. Leave first out, or name only what comes before the rest.');
    }
    if (!stage.show && !stage.hide && !stage.lit && !stage.change) say(`stages[${i}]`, 'nothing happens. Give it show, hide, change or lit.');
  });
  if (mute.length) notes.push(`${and(mute)} ${mute.length > 1 ? 'have' : 'has'} no say: the student sees what happens there, but doesn't read why. One line each, if the picture doesn't tell it.`);

  // ---- The guess
  const { guess } = picture;
  if (!isTable(guess)) read('guess', 'is missing: { q, options, answer, because, after }. The student guesses on the flat page, then the picture shows the answer.');
  else {
    const { q, options, answer, because } = guess;
    known(guess, ['q', 'options', 'answer', 'because', 'after'], 'guess.', undefined, read);
    text(guess, 'q', 'guess.', L.q);
    text(guess, 'because', 'guess.', L.because);
    const [least, most] = L.options;
    const said = Array.isArray(options) ? options.map((option) => String(option).trim().toLowerCase()) : [];
    if (said.length < least || said.length > most || !options.every((option) => typeof option === 'string' && option.trim())) read('guess.options', `must be ${least} to ${most} short answers.`);
    else if (new Set(said).size < said.length) read('guess.options', 'two answers are the same.');
    else {
      options.forEach((option, i) => tooLong(`guess.options[${i}]`, option, L.option));
      const right = options[answer];
      if (!Number.isInteger(answer) || !right) read('guess.answer', `must be the number of the right option, from 0 to ${options.length - 1}.`);
      else {
        if (right.length > 5 && String(picture.caption).toLowerCase().includes(said[answer])) read('caption', 'gives the answer away: the student reads it before the guess.');
        if (options.every((option, i) => i === answer || Math.max(option.length * 1.35, option.length + 5) < right.length)) notes.push('The right answer is much longer than the others, and students pick the longest. Make them alike.');
      }
    }
    const last = stages.length;
    if (proof !== undefined && !(Number.isInteger(proof) && proof >= 0 && proof <= last)) read('guess.after', last ? `must be the number of the stage that shows the answer, from 1 to ${last}, or 0: the 3D itself shows it.` : 'there are no stages: leave it out. The 3D itself must show the answer.');
    else if (proof === undefined && last) read('guess.after', `is missing: which stage shows the answer, from 1 to ${last}? 0: the 3D itself shows it, before any stage.`);
    // Before the answer a part is its letter alone, so what the texts name has to have one.
    const before = [q, ...list(options)].join(' ');
    for (const id of new Set(`${before} ${because}`.match(/(?<=\{)[^}]*(?=\})/g))) {
      const part = parts[ids.get(id)];
      if (!part && get(id)) read('guess', noCopy(id) || `{${id}}: a row has one letter for all of it, {${bare(id)}}. Say in words which one you mean.`);
      else if (!part?.name) read('guess', part ? `{${id}} has no name: only a part with a name has a letter.` : missing(id));
      else if (late(parts, part) && before.includes(`{${id}}`)) read('guess', `{${id}} is not there yet when the student guesses (hide, or level 0), so its letter isn't either. Say it in words: ${part.name}.`);
    }
  }
  if (long.length) notes.push(`A little too long, and taken all the same: ${long.join(', ')}.`);
  return { problems, notes, sound: problems.length === light };
}
