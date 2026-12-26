// What the author of a picture hears about it: what the tool has put right by itself, how each part was understood, where each
// space opens, and from what to what each arrow runs. What is wrong with a picture is said in check.js alone. The lesson page needs nothing of this.
import { LIMITS, PHONE, checkScene, short } from './check.js';
import { bare, copies, floats, inked, list, roomIn } from './model.js';
import { frame, letters } from './names.js';
import { openings, opensInto } from './open.js';
import { flatWho } from './raster.js';
import { bounds, inside } from './shape.js';
import { scaled } from './view.js';
import { STOCK, and, isTable, late } from './words.js';

const L = LIMITS;

// ---- What the tool puts right
/** A part without its name, and without what is said of it: that is read under the name. */
const plain = ({ name, about, ...p }) => p;
/** Each part after those it names. */
function sorted(parts) {
  const out = [];
  const put = (p, way) => {
    if (out.includes(p) || way.includes(p)) return;
    for (const id of [...['in', 'on', 'under', 'with', 'along'].flatMap((k) => list(p[k])), ...list(p.row?.round)]) for (const q of parts) if (q.id === bare(id)) put(q, [...way, p]);
    out.push(p);
  };
  parts.forEach((p) => put(p, []));
  return out;
}
/** What was given a place in a room of what it stands on or hangs from, and doesn't say that it is in there: id -> [the room, the thing]. */
function indoors(m) {
  const at = new Map();
  const pieces = m.at(0);
  for (const p of m.scene.parts) {
    const holds = [...list(p.on), ...list(p.under)].map(bare);
    if (!holds.length || !(p.at || p.points) || list(p.in).some((id) => !holds.includes(bare(id)))) continue;
    const [x0, y0, x1, y1] = p.points ? bounds([p.points]) : [...p.at, ...p.at];
    const g = pieces.find((q) => q.id === p.id);
    const fits = (s) => g.b[0] >= s.b[0] && g.b[2] <= s.b[2] && s.loops.some((l) => inside(l, (x0 + x1) / 2, (y0 + y1) / 2));
    const room = pieces.find((s) => s.empty && list(s.in).some((id) => holds.includes(bare(id))) && fits(s));
    if (room) at.set(p.id, [room.key, holds.find((id) => list(room.in).some((k) => bare(k) === id))]);
  }
  return at;
}
/**
 * Checked, and first put right where there is only one way to do it: a refusal would cost the author a try, only to tell him just that.
 * scene: the picture as it is then. did: what was done, in words for the author. The rest as from checkScene, and how as it is there.
 */
export function mended(given, how) {
  if (!isTable(given) || ![given.parts, given.stages ?? []].every((l) => Array.isArray(l) && l.length <= 2 * (how?.stock ? STOCK : L).parts && l.every(isTable))) return { scene: given, did: [], ...checkScene(given, how) };
  const did = [];
  /** Its texts with the names themselves: only the guess has letters. */
  const spelled = (o, keys) => Object.fromEntries(Object.entries(o).map(([k, text]) => [k, !keys.includes(k) || typeof text !== 'string' ? text : text.replace(/\{([^{}]*)\}/g, (all, id) => {
    const name = given.parts.find((p) => p.id === bare(id))?.name;
    if (typeof name !== 'string') return all;
    did.push(`{${id}} is a letter only in the guess. In the other texts the name stands now: ${name}.`);
    return name;
  })]));
  let scene = { ...spelled(given, ['caption', 'simplified']), parts: sorted(given.parts) };
  if (given.stages) scene.stages = given.stages.map((t) => spelled(t, ['do', 'then', 'say']));
  /** The question and its answers with the names of what has no letter on the page yet. */
  const inWords = (guess, isGone, why) => {
    const word = (t) => (typeof t !== 'string' ? t : t.replace(/\{([^}]*)\}/g, (all, id) => {
      const p = given.parts.find((q) => q.id === id);
      if (typeof p?.name !== 'string' || !isGone(p)) return all;
      did.push(`${id} ${why} when the student guesses, and has no letter: the text says "${p.name}" instead of {${id}}.`);
      return p.name;
    }));
    return { ...guess, q: word(guess.q), options: Array.isArray(guess.options) ? guess.options.map(word) : guess.options };
  };
  if (isTable(given.guess)) scene.guess = inWords(given.guess, (p) => late(given.parts, p), 'is not there yet');
  // One name too many: those that no text speaks of are not needed, the last in the list first.
  const named = scene.parts.filter((p) => typeof p.name === 'string');
  const texts = JSON.stringify([given.caption, given.simplified, given.guess, list(given.stages).map((t) => [t.do, t.then, t.say])]).toLowerCase();
  const quiet = named.filter((p) => !texts.includes(`{${p.id}}`.toLowerCase()) && !texts.includes(p.name.toLowerCase())).slice(L.named[1] - named.length);
  if (named.length > L.named[1] && named.length - quiet.length <= L.named[1]) {
    scene.parts = scene.parts.map((p) => (quiet.includes(p) ? plain(p) : p));
    did.push(`${named.length} parts have a name, and at most ${L.named[1]} can. No text speaks of ${and(quiet.map((p) => p.name))}, so ${quiet.length > 1 ? 'they have' : 'it has'} none now.`);
  }
  let now = checkScene(scene, how);
  const inner = now.m ? indoors(now.m) : new Map();
  if (inner.size) {
    scene = { ...scene, parts: sorted(scene.parts.map((p) => (inner.has(p.id) ? { ...p, in: [inner.get(p.id)[0], ...list(p.in)] } : p))) };
    for (const [id, [room, thing]] of inner) {
      const under = scene.parts.find((p) => p.id === id).under !== undefined;
      did.push(`${id} has its place in ${room}, so it was given in: "${room}" and ${under ? 'hangs there, not below' : 'stands there, not on top of'} ${thing}.`);
    }
    now = checkScene(scene, how);
  }
  for (let tries = 0; now.sunk?.size && tries < 4; tries++) {
    // The smaller one is in the larger one; if that doesn't do it, the other way round: a long tube ends in its small valve.
    const turned = new Map([...now.sunk].map(([id, how]) => (how.on ? [id, how] : [how.in, { ...how, in: id }])));
    const tried = (sunk) => {
      const next = { ...scene, parts: sorted(scene.parts.map((p) => (sunk.has(p.id) ? { ...p, in: [...list(p.in), sunk.get(p.id).in] } : p))) };
      const then = checkScene(next, how);
      return then.problems.length < now.problems.length && { sunk, next, then };
    };
    const done = tried(now.sunk) || tried(turned);
    if (!done) break;
    for (const [id, how] of done.sunk) {
      const all = list(done.next.parts.find((p) => p.id === id).in).map((k) => `"${k}"`);
      if (how.on) did.push(`${id} goes on into ${how.in}, so it was given in: [${all.join(', ')}]. If it should end there, make it smaller or move it.`);
      else did.push(`${id} lies in ${how.in}${how.when}, so it was given in: "${how.in}". If you want them side by side, move one.`);
    }
    [scene, now] = [done.next, done.then];
  }
  // What is whole and round bulges out of the page. When something that the page shows would be gone behind it, it is cut open too.
  const whole = new Map([...(now.hides ?? [])].flatMap(([id, { over, when }]) => over.map((k) => [k, { id, when }])));
  for (const p of scene.parts) if (p.cut !== undefined) whole.delete(p.id);
  if (whole.size) {
    const next = { ...scene, parts: scene.parts.map((p) => (whole.has(p.id) ? { ...p, cut: true } : p)) };
    const then = checkScene(next, how);
    if (then.problems.length <= now.problems.length && then.hides.size < now.hides.size) {
      for (const [k, { id, when }] of whole) did.push(`${k} is round, and whole it would hide ${id} in 3D${when}. So it has cut: true now. If it should stay whole, give ${id} more room.`);
      [scene, now] = [next, then];
    }
  }
  // A name on something too small for a letter on a phone: it is read from near instead, or it goes. Not when a text needs the letter.
  const told = JSON.stringify([scene.guess, list(scene.stages)]);
  const lost = new Map([...(now.tiny ?? [])].filter(([id]) => !told.includes(`{${id}}`)));
  for (const [way, done] of lost.size ? [[({ name, ...p }) => ({ ...p, small: name }), 'its name shows only from near'], [plain, 'its name was taken away']] : []) {
    const next = { ...scene, parts: scene.parts.map((p) => (lost.has(p.id) ? way(p) : p)) };
    const then = checkScene(next, how);
    if (then.problems.length >= now.problems.length) continue;
    for (const [id, { why, help }] of lost) did.push(`${id} ${why}, so ${done}. If the student needs it, ${help}`);
    [scene, now] = [next, then];
    break;
  }
  if (now.unseen?.size) {
    const { unseen } = now;
    scene = { ...scene, guess: inWords(scene.guess, (p) => unseen.has(p.id), "can't be seen on the page") };
    now = checkScene(scene, how);
  }
  return { ...now, scene, did: [...new Set(did)] };
}
/** The page as wide as in a lesson. */
const page = (m) => scaled(frame(m, 2 * PHONE, (name) => ({ wide: name.length * 7, lines: 1 })).v, 1);
/** Where the spaces are open at each moment: id -> in words, '' when closed all round. */
function open(m) {
  const v = page(m);
  const spaces = m.scene.parts.filter((p) => p.empty).map((p) => p.id);
  return Array.from({ length: m.count + 1 }, (_, n) => {
    const pieces = m.at(n);
    const all = openings(pieces, v);
    return new Map(spaces.filter((id) => pieces.some((g) => g.id === id && all.has(g.key))).map((id) => [id, opensInto(pieces, all, id)]));
  });
}
/** What is open on the page, and what each stage opens or shuts: a list for each. */
export function opened(m) {
  const [first, ...later] = open(m);
  const now = new Map(first);
  return [
    [...first].filter(([, to]) => to).map(([id, to]) => `${id} ${to}`),
    ...later.map((then) => {
      const said = [...then].filter(([id, to]) => now.has(id) && now.get(id) !== to).map(([id, to]) => (to ? `${id} now opens ${to}` : `${id} is now closed all round`));
      for (const [id, to] of then) now.set(id, to);
      return said;
    }),
  ];
}
const NEXT = 12; // so near to a thing, in pixels, an arrow that ends in the air still means it
/** From what to what the arrows run that are there at each moment, seen on the page: a list for each. An author means a thing, and the
 *  arrow stops short of it, or runs on to what nobody spoke of. */
export function arrows(m) {
  const v = page(m);
  return Array.from({ length: m.count + 1 }, (_, n) => {
    const pieces = m.at(n);
    const mine = pieces.filter((g) => g.shape === 'arrow' && !g.hidden);
    if (!mine.length) return [];
    const who = flatWho(pieces, v);
    const at = ([x, y]) => {
      const [c, r] = v.px(x, y).map(Math.floor);
      let [least, what] = [NEXT + 1, 'the air'];
      for (let j = -NEXT; j <= NEXT; j++) for (let i = -NEXT; i <= NEXT; i++) {
        const far = Math.hypot(i, j);
        if (far >= least || c + i < 0 || c + i >= v.W || r + j < 0 || r + j >= v.H) continue;
        const g = pieces[who[(r + j) * v.W + c + i] - 1];
        if (g) [least, what] = [far, far < 2 ? g.id : `just before ${g.id}`];
      }
      return what;
    };
    const said = mine.map((g) => {
      const [from, to] = [at(g.run[0]).replace('just before', 'beside'), at(g.run.at(-1))];
      return `${g.id} ${from === to ? `stays in ${to}` : `runs from ${from} to ${to}`}`;
    });
    return [...new Set(said)]; // a row of them says it once
  });
}
/** How each part was understood. */
export function understood(m) {
  const ways = new Map(open(m).reverse().flatMap((now) => [...now])); // as each is when it is there for the first time
  const first = new Map(); // of each part, its first copy
  for (const g of m.at(0)) if (!first.has(g.id)) first.set(g.id, g);
  const letter = letters(m);
  const u = (n) => short(n / m.scene.unit);
  const what = (g) => {
    if (inked(g)) return g.shape === 'line' ? 'a dashed line' : 'an arrow';
    if (g.shape === 'fill') return `a liquid in ${g.home.id}, up to ${short(g.level ?? 1)} of its height`;
    if (g.way === 'stand' && g.shape === 'oval' && Math.abs(g.w - g.h) < 0.05 * g.w) return 'a ball';
    const sides = g.sides ? ` with ${g.sides} flat sides` : '';
    return { coil: 'a spring', pipe: 'a round pipe', stand: `round${sides}, standing${own(g)}`, lie: `round${sides}, lying${own(g)}`, all: `round on every side, like a bag, ${u(g.far)} deep` }[g.way] ?? `straight, goes ${u(g.far)} back${slot(g)}`;
  };
  // Drawn on one side only, a ring round the middle of something (the iris of an eye) becomes a roller of its own.
  const own = (g) =>
    g.round && !g.row && g.home?.way === g.way && Math.abs(g.axis - g.home.axis) > 0.04 * Math.max(g.home.w, g.home.h)
      ? ` about its own middle line (${g.way === 'lie' ? 'y' : 'x'} = ${u(g.axis)}) and not that of ${g.home.id}`
      : '';
  // In the cut a slot looks just like a shaft or a hole.
  const slot = (g) => {
    const [thin, long] = [Math.min(g.w, g.h), Math.max(g.w, g.h)];
    const way = ways.get(g.id) ?? '';
    if (!g.empty || g.deep !== undefined || g.far < 2.5 * thin || long < (g.h > g.w ? 2.5 : 5) * thin || (g.w > g.h && way.includes('above'))) return '';
    return ` like a slot (a round hole: round: "${g.w > g.h || /to the/.test(way) ? 'lying' : 'standing'}")`;
  };
  // Of what has a room in it, whether in there or outside.
  const rests = (g, q, inner, outer) => q && ways.size && m.scene.parts.some((s) => s.empty && list(s.in).some((id) => bare(id) === q.id)) && (roomIn(q, g.home) ? `${inner} in ${roomIn(q, g.home).id}` : `${outer} ${q.id}`);
  return m.scene.parts.map((p) => {
    const g = first.get(p.id);
    const bulges = !g.cut && !g.empty && ['stand', 'lie', 'all', 'pipe'].includes(g.way);
    const more = [
      g.empty && `a space in ${and(list(p.in))}`,
      p.row && `${copies(p)} of them${p.row.round ? ` in a circle round ${p.row.round}` : ''}`,
      p.along && `along ${p.along}`,
      p.back && 'behind the cut',
      ways.has(p.id) && (ways.get(p.id) ? `opens ${ways.get(p.id)}` : 'closed all round'),
      g.shape !== 'fill' && (g.cut ? 'cut open' : bulges && 'whole: it bulges out of the page'),
      floats(g) && `floats in ${g.home.id}`,
      rests(g, g.on[0], 'stands', 'stands on top of'),
      rests(g, g.hang[0], 'hangs', 'hangs below'),
      p.hide && (p.hide === true ? 'not there at first' : `comes in from ${p.hide === 'left' || p.hide === 'right' ? `the ${p.hide}` : p.hide}`),
    ];
    return `${letter.has(p.id) ? `${letter.get(p.id)} ${p.name} (${p.id})` : p.small ? `near only: ${p.small} (${p.id})` : p.id}: ${[what(g), ...more].filter(Boolean).join(', ')}`;
  });
}
