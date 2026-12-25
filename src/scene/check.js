// What is wrong with a picture, each thing with where it is and how to put it right. First its words and numbers (words.js), then
// the drawing itself: it is laid out as the lesson will lay it out, on the narrowest phone, and looked at.
import { area, clamp, inside } from './shape.js';
import { apart, bare, inked, isIn, list, lopsided, modelling, present, whole } from './model.js';
import { cells, frame, placing } from './names.js';
import { stand, survey } from './near.js';
import { spans } from './raster.js';
import { reachBack, spacesIn } from './solid.js';
import { close, scaled } from './view.js';
import { LIMITS as L, STOCK, and, checkWords, late } from './words.js';

export const LIMITS = L;
export const PHONE = 230; // the narrowest a picture gets, in pixels
/** A number as an author writes it. */
export const short = (value) => +value.toPrecision(3);
const ENOUGH = 1.4; // how much of a part must show, in cells of 3 by 3 pixels, for a line to point at it
/** Whether something that the page shows is as good as gone in 3D: there a last corner of it that looks out from behind a ball is nothing to point at. */
const isGone = (page, solid) => solid < ENOUGH && (!solid || page > 3 * solid);
const SOME = 0.12; // so much of a thing can lie in another before anyone sees it
const NARROW = 8; // a picture so many times as wide as it is high is a thin strip,
const TALL = 6; // and so many times as high as it is wide

const add = (map, key, value = 1) => map.set(key, (map.get(key) ?? 0) + value);
/** The keys of what counts most first. */
const ranked = (map) => [...map].sort((a, b) => b[1] - a[1]);
const isOf = (piece, id) => id === piece.key || bare(id) === piece.id;
const size = (piece) => Math.abs(piece.loops.reduce((sum, loop) => sum + area(loop), 0));

/** How far a part goes from front to back. */
const depthOf = (piece) => ({ back: piece.far, pipe: piece.wide, lie: piece.h, all: Math.min(piece.w, piece.h) })[piece.way] ?? piece.w;
/** Whether something round is still wide enough for what is in it in a row behind the page, or for the middle of what stands on it: there it is narrower than in the cut. */
function roomBehind(piece, holder) {
  if (!holder.about) return true; // a straight one is as deep as its rows need
  const lie = holder.about === 'lie' ? 1 : 0;
  const [from, to] = [0, 2].map((i) => piece.b[i + lie] - holder.axis);
  const [back, half] = [piece.back - holder.back + (piece.way === 'back' ? piece.far / 2 : 0), depthOf(piece) / 2];
  const middle = Math.hypot((from + to) / 2, back);
  // Where along its line to ask: in the middle of what the two share, or where it stands.
  const shared = (Math.max(piece.b[1 - lie], holder.b[1 - lie]) + Math.min(piece.b[3 - lie], holder.b[3 - lie])) / 2;
  const along = piece.home || lie ? shared : holder.b[3] - 0.01;
  const fits = (far) => holder.loops.some((l) => (lie ? inside(l, along, holder.axis + far * 0.98) : inside(l, holder.axis + far * 0.98, along)));
  if (!piece.home) return fits(middle);
  const ends = [from, to].map(Math.abs).filter(fits); // what sticks out of it on the page, like a shaft that is open at the top, may do so behind it
  return fits(piece.about === holder.about ? middle + (ends.length > 1 ? half : 0) : Math.hypot(Math.max(0, ...ends), back + half));
}

/** Of a thing in a circle: how much of it is in the one beside it, if there are n. */
function meeting(piece, host, axis, n) {
  const { u, begins, to } = apart({ ...piece, row: { ...piece.row, n } }, host, host.about, axis);
  let all = 0;
  let met = 0;
  for (let i = 0; i < 144; i++) {
    const at = [piece.b[0] + (piece.w * ((i % 12) + 0.5)) / 12, piece.b[1] + (piece.h * (Math.floor(i / 12) + 0.5)) / 12];
    const far = Math.abs(at[u] - axis);
    if (far < begins || !piece.loops.some((loop) => inside(loop, ...at))) continue;
    all++;
    const [from, end] = reachBack({ ...piece, cut: false }, ...at);
    if ((end - from) / 2 > 1.02 * to(far)) met++;
  }
  return all && met / all;
}
/** Whether a pipe ends in another thing: it is joined to it there. */
const joins = (pipe, other) =>
  pipe.shape === 'pipe' &&
  [pipe.run[0], pipe.run.at(-1)].some(([x, y, z = 0]) => {
    if (!other.loops.some((loop) => inside(loop, x, y))) return false;
    const [from, to] = reachBack(other, x, y);
    return pipe.back + z > from - pipe.wide / 2 && pipe.back + z < to + pipe.wide / 2;
  });

/** The drawing itself, on the flat page and in 3D. Goes on in short stretches. */
function* looks(picture, notes) {
  const out = new Set();
  const told = new Set();
  const once = (key, what) => {
    if (!told.has(key)) out.add(what);
    told.add(key);
  };
  const m = yield* modelling(picture);
  const { scene } = m;
  const laid = yield* placing(m, frame(m, PHONE, (text) => ({ wide: text.length * 7, lines: 1 })));
  const { W, H } = laid.seen[0];
  const view = scaled(laid.v, 1 / 3); // a cell is a dot here
  const own = (value) => short(value / scene.unit); // back in the author's own unit
  const [left, foot, right, top] = laid.v.box;
  const wide = right - left;
  const high = top - foot;
  const name = (piece) => (piece.copy ? piece.key : piece.id);
  const place = ({ b }) => `x ${own(b[0])} to ${own(b[2])}, y ${own(b[1])} to ${own(b[3])}`;
  const strip = (times, long, thin, how) => `The picture is ${Math.round(times)} times as ${long} as it is ${thin}, so everything in it is thin. Draw a shorter piece, or make ${how} and say so in simplified.`;
  if (wide / high > NARROW) out.add(strip(wide / high, 'wide', 'high', 'the thin things higher'));
  if (high / wide > TALL) out.add(strip(high / wide, 'high', 'wide', 'it wider'));

  /** What to say of copies that lie in each other on the page. */
  const crowded = ({ id, row, w }, when) => {
    if (row.round) return `The copies of ${id} meet in the middle of their circle${when}. Draw it further out from the middle line of ${bare(row.round)}, or make it smaller.`;
    if (row.step === undefined) return `The copies of ${id} overlap on their line${when}. Take fewer of them, or make them smaller.`;
    return `The copies of ${id} overlap${when}: its step must be at least ${own(w)}.`;
  };
  let pieces;
  /** What something stands round in a circle; and whether that has no middle line. */
  const hostOf = (piece) => piece.row?.round && pieces.find((other) => other.id === bare(piece.row.round));
  const askew = (piece) => {
    const host = hostOf(piece);
    return Boolean(host) && !host.about && !['all', 'coil'].includes(host.way);
  };
  /** Whether a piece belongs with another: it is in it, on it, hangs from it or moves with it. */
  const belongs = (piece, other) => {
    const todo = [piece];
    const seen = new Set();
    while (todo.length) {
      const next = todo.pop();
      if (next.id === other.id) return true;
      if (seen.has(next)) continue;
      seen.add(next);
      todo.push(...[next.home, ...next.on, ...next.hang, next.lead, next.path].filter(Boolean));
      for (const id of list(next.in).slice(1)) todo.push(...pieces.filter((held) => isOf(held, id)));
    }
    return false;
  };
  const page = new Map(); // id -> the most of it that ever shows on the page, in cells
  const solid = new Map(); // and in 3D
  const covers = new Map(); // id -> what lies over it on the page
  const before = new Map(); // id -> what stands before it in 3D where it is first gone there: { over, when, there: whether the page shows it }
  const outs = new Map(); // key -> what to say of what is not where its in says, unless a later moment shows it there
  const sunk = new Map(); // what lies in something, or a space that goes on into it, and doesn't say so: id -> { in, when, on }
  const tiny = new Map(); // what a name can't point at: id -> { why, help }
  const hides = new Map(); // what is gone behind something whole and round in 3D: id -> { over, when }

  for (let stage = 0; stage <= m.count; stage++) {
    pieces = m.at(stage);
    const when = stage ? ` after stages[${stage - 1}]` : '';
    const dots = pieces.map((piece) => piece.loops.map((loop) => loop.map(([x, y]) => view.px(x, y))));
    /** Goes through the cells of a piece. */
    const over = (i, each) =>
      dots[i].forEach((loop) =>
        spans([loop], W, H, (y, from, to) => {
          for (let o = y * W + from; o <= y * W + to; o++) each(o);
        }),
      );
    const on = new Uint8Array(W * H); // whose cell it is so far, back to front
    const all = pieces.map(() => 0); // how many cells each has
    const [HOME, SPACE] = [1, 2]; // of a cell: it is in what the piece is in; it is in a space in the piece
    const mask = new Uint8Array(W * H);
    const mark = (piece, bit) => over(pieces.indexOf(piece), (o) => (mask[o] |= bit));
    /** What share of a piece lies between the sides of another, left and right or above and below: an egg in its cup, a screw in
     *  the slit of its plug. */
    const between = (i, other) => {
      const ends = new Map(); // of each row, and from H on of each column: where the other begins and ends in it
      const reach = (line, at) => {
        const [first, last] = ends.get(line) ?? [at, at];
        ends.set(line, [Math.min(first, at), Math.max(last, at)]);
      };
      const amid = (line, at) => ends.has(line) && at >= ends.get(line)[0] && at <= ends.get(line)[1];
      over(pieces.indexOf(other), (o) => {
        const [x, y] = [o % W, Math.floor(o / W)];
        reach(y, x);
        reach(H + x, y);
      });
      let count = 0;
      over(i, (o) => {
        const [x, y] = [o % W, Math.floor(o / W)];
        if (amid(y, x) || amid(H + x, y)) count++;
      });
      return count / all[i];
    };

    // Whether each is where it should be: in what it is in, on what it stands on, and not over anything else.
    const tight = new Map(); // something round -> what has no room in it, or on it, behind the page
    pieces.forEach((piece, i) => {
      if (!present(piece) || inked(piece)) return;
      const home = piece.home && !piece.hang.length ? piece.home : null;
      const homes = home ? pieces.filter((other) => !other.hidden && (other === home || list(piece.in).slice(1).some((id) => isOf(other, id)))) : [];
      const meets = new Map(); // the solid pieces whose cells it takes, and how many
      const across = new Map(); // and those it lies over where it sticks out of what it is in
      let outside = 0; // how much of it is not in what it is in
      mask.fill(0);
      for (const other of homes) mark(other, HOME);
      if (!piece.empty) for (const space of spacesIn(pieces, piece)) mark(space, SPACE);
      over(i, (o) => {
        all[i]++;
        const j = on[o] - 1;
        const wall = j >= 0 && !pieces[j].empty;
        if (home && !(mask[o] & HOME)) {
          outside++;
          if (wall && !piece.back) add(across, j); // what stands behind has the front row before it on the page, and not a wall
        }
        if (wall && !piece.empty && !(mask[o] & SPACE)) add(meets, j);
        if (!piece.back) on[o] = i + 1;
      });

      let off = false; // whether it is somewhere else now than where its in says
      if (home && piece.shape !== 'fill') {
        const where = `${name(piece)} is at ${place(piece)}, ${name(home)} at ${place(home)}`;
        // A space beside its home takes no cells, and nobody would see it.
        const apart = homes.every(({ b }) => piece.b[0] >= b[2] || piece.b[2] <= b[0] || piece.b[1] >= b[3] || piece.b[3] <= b[1]);
        off = !home.empty && (apart || (outside > all[i] * 0.92 && homes.every((other) => between(i, other) < 0.08)));
        // What is solid can leave what it is in, as a cork does. A space can't, when there is something in it: that would hang in the air.
        const holds = piece.empty && (piece.name || pieces.some((other) => other.home === piece && present(other)));
        const wasIn = outs.get(piece.key) === null;
        if (off && wasIn && holds) once(`out ${piece.id}`, `${name(piece)} is no longer in ${name(home)}${when}: ${where}. Let that stage change ${piece.id} too, or hide it.`);
        if (!off) outs.set(piece.key, null);
        else if (!outs.has(piece.key)) outs.set(piece.key, [`out ${piece.id}`, `${name(piece)} is not in ${name(home)}: ${where}. Move it${piece.empty ? '' : ', or leave out in'}.`]);
        const much = [...across.values()].reduce((sum, count) => sum + count, 0);
        const through = (much > 4 && much > all[i] * 0.06) || (much > 1 && much > all[i] * 0.2);
        const room = piece.empty || home.shape !== 'fill' ? home : home.home; // a fish may jump out of the water, but not into the ground
        if (room.empty && through && !off) {
          if (!sunk.has(piece.id)) sunk.set(piece.id, { in: pieces[ranked(across)[0][0]].id, when, on: true });
          once(`out ${piece.id}`, `${name(piece)} goes through the wall of ${name(room)}${when}: ${name(piece)} is at ${place(piece)}, ${name(room)} at ${place(room)}. Make it fit.`);
        } else if (!stage && !off && !home.empty && piece.empty && through) {
          const next = pieces[ranked(across)[0][0]].id;
          sunk.set(piece.id, { in: next, when, on: true });
          const into = [...list(piece.in).map(bare), next].map((id) => `"${id}"`).join(', ');
          once(`out ${piece.id}`, `The space ${name(piece)} goes on into ${next}. Give it in: [${into}], or make it smaller: ${where}.`);
        }
      }

      for (const [j, count] of meets) {
        const other = pieces[j];
        if (off || piece.back || other.back || askew(piece) || askew(other) || piece.shape === 'fill' || other.shape === 'fill' || told.has(`out ${piece.id}`)) continue;
        if (piece.id === other.id ? piece.home !== other.home : belongs(piece, other)) continue;
        const [little, big] = all[i] <= all[j] ? [piece, other] : [other, piece];
        // Of the smaller one. Cells round up what only just touches, so it is never more than the boxes round them share.
        const both = [0, 1].map((k) => Math.min(piece.b[k + 2], other.b[k + 2]) - Math.max(piece.b[k], other.b[k]));
        const share = Math.min(count / Math.min(all[i], all[j]), (both[0] * both[1]) / Math.min(size(piece), size(other)));
        if (share <= SOME || (count <= 5 && (count < 2 || share < 0.6))) continue; // of a few cells one or two say nothing
        if (piece.id === other.id) {
          once(`both ${piece.id} ${other.id}`, crowded(piece, when));
          continue;
        }
        if (!sunk.has(little.id)) sunk.set(little.id, { in: big.id, when });
        const ins = [...list(little.in), big.id].map((id) => `"${id}"`);
        const into = `give ${little.id} in: ${ins.length > 1 ? `[${ins.join(', ')}]` : ins[0]}${little === piece ? '' : ` and put it after ${big.id} in the list`}`;
        const where = `${name(piece)} is at ${place(piece)}, ${name(other)} at ${place(other)}`;
        const inside = `${name(little)} lies inside ${name(big)}${when}: ${into}.`;
        const beside = `${name(piece)} and ${name(other)} overlap${when}: ${where}. In a cut nothing lies in front of anything else. Move one; or, if ${little.id} is sunk into ${big.id}, ${into}.`;
        once(`both ${piece.id} ${other.id}`, share > 0.9 ? inside : beside);
      }

      const [base] = piece.on;
      const shared = base && Math.min(piece.b[2], base.b[2]) - Math.max(piece.b[0], base.b[0]);
      if (base && shared < 0.2 * Math.min(piece.w, base.w))
        once(`on ${piece.id}`, `${name(piece)} does not stand on ${name(base)}${when}: it is at x ${own(piece.b[0])} to ${own(piece.b[2])}, and ${name(base)} at x ${own(base.b[0])} to ${own(base.b[2])}. Give it another x.`);
      if (base && piece.hang.length && piece.h < 1e-3) once(`room ${piece.id}`, `${name(piece)} has no room between ${name(base)} and ${name(piece.hang[0])}${when}.`);
      // In a row behind something can be amiss that the page doesn't show: it stands in the row before it (two spaces that meet just become one), or beside a round thing, which is narrower there.
      const next = !piece.empty && piece.behind && pieces.find((q) => q.id === piece.id && q.i === piece.i + piece.row.n);
      const apart = next && (piece.way === 'back' ? piece.far : (depthOf(piece) + depthOf(next)) / 2);
      if (apart > piece.behind * 1.02) once(`rows ${piece.id}`, `The rows of ${piece.id} overlap behind the page: they are ${own(piece.behind)} apart and need ${own(apart)}. Give it step: [${own(list(piece.row.step)[0])}, ${own(apart)}].`);
      const holder = piece.home ?? base;
      if (holder && !piece.turn && piece.back > holder.back && !off && !roomBehind(piece, holder)) tight.set(holder, [...(tight.get(holder) ?? []), piece]);
      if (!stage && ['stand', 'lie'].includes(piece.way) && piece.shape === 'path' && lopsided(piece)) {
        const [sides, line] = piece.way === 'lie' ? ['above and below', 'y'] : ['left and right of', 'x'];
        out.add(`${name(piece)} is round, but its outline is not the same ${sides} its middle line (${line} = ${own(piece.axis)}). Draw both sides of the cut in one outline; what is hollow is an empty part in it.`);
      }
    });
    // In a circle the page shows two of them at most, so it can't tell whether each has room beside the next.
    for (const piece of pieces.filter((other) => other.row?.round && !other.i)) {
      const host = hostOf(piece);
      if (askew(piece)) {
        once(`round ${piece.id}`, `${piece.id} stands in a circle round ${host.id}, and ${host.id} ${host.shape === 'pipe' ? 'bends, so it' : 'is straight and'} has no middle line. ${host.shape === 'pipe' ? 'Take a straight piece of it as a part of its own' : `Give ${host.id} round: "standing" or "lying"`}, or put the circle round something round.`);
        continue;
      }
      const at = host.axis ?? host.cx;
      const met = (n) => meeting(piece, host, at, n);
      const { n } = piece.row;
      if (pieces.every((other) => other.id !== piece.id || other.hidden) || met(n) <= SOME) continue;
      let most = n - 1;
      while (most > 2 && met(most) > SOME) most--;
      const wide = piece.way === 'back' && own(2 * apart(piece, host, host.about, at).from);
      once(`both ${piece.id} ${piece.id}`, `The ${n} copies of ${piece.id} run into each other in their circle${when}. Take at most ${most}${wide > 0 ? `, give ${piece.id} deep: ${wide} or less` : ', make them smaller'}, or put them further out.`);
    }

    // Behind the cut things can lie in each other, or stand in the air, and the page doesn't show it.
    const firm = pieces.map((piece, i) => i).filter((i) => all[i] && !pieces[i].empty && pieces[i].shape !== 'fill' && !pieces[i].turn);
    for (const i of firm.filter((k) => pieces[k].rear)) {
      yield;
      const piece = pieces[i];
      for (const j of firm) {
        const other = pieces[j];
        if (other === piece || (other.rear && j > i) || told.has(`both ${piece.id} ${other.id}`) || told.has(`both ${other.id} ${piece.id}`)) continue;
        if (piece.id === other.id ? piece.behind : belongs(piece, other) || belongs(other, piece) || joins(piece, other) || joins(other, piece)) continue;
        if (piece.path && told.has(`both ${piece.path.id} ${other.id}`)) continue; // it goes along with its line
        if (piece.b[0] >= other.b[2] || piece.b[2] <= other.b[0] || piece.b[1] >= other.b[3] || piece.b[3] <= other.b[1]) continue;
        const rooms = [...spacesIn(pieces, piece), ...spacesIn(pieces, other)];
        mask.fill(0);
        over(i, (o) => (mask[o] = 1));
        let count = 0;
        let deep = 0; // how much further back it would have to be
        over(j, (o) => {
          if (!mask[o]) return;
          const at = view.page((o % W) + 0.5, Math.floor(o / W) + 0.5);
          const [mine, its] = [reachBack(piece, ...at), reachBack(other, ...at)];
          const [from, to] = [Math.max(mine[0], its[0]), Math.min(mine[1], its[1])];
          if (to - from < 0.05 || rooms.some((room) => room.loops.some((loop) => inside(loop, ...at)) && reachBack(room, ...at)[0] < from + 0.05 && reachBack(room, ...at)[1] > to - 0.05)) return;
          count++;
          deep = Math.max(deep, its[1] - mine[0]);
        });
        const share = count / Math.min(all[i], all[j]);
        if (share <= SOME || (count <= 5 && (count < 2 || share < 0.6))) continue;
        const further = piece.sink ? `Let ${piece.id} go ${own(deep)} further back there` : `Give ${piece.id} back: ${own(piece.back + deep)}`;
        once(`both ${piece.id} ${other.id}`, piece.id === other.id ? crowded(piece, when) : `${name(piece)} and ${name(other)} run into each other behind the cut${when}: ${name(other)} goes back to where ${name(piece)} is. ${further}, move one, or make ${other.id} less deep.`);
      }
      const under = piece.on.length ? [] : firm.map((j) => pieces[j]).filter((other) => other !== piece && Math.abs(other.b[3] - piece.b[1]) < 0.05 && Math.min(piece.b[2], other.b[2]) - Math.max(piece.b[0], other.b[0]) > 0.5 * piece.w);
      const ends = under.map((other) => reachBack(other, clamp(piece.cx, other.b[0] + 0.01, other.b[2] - 0.01), other.b[3] - 0.01)[1]);
      if (under.length && ends.every((end) => piece.back > end - 0.05)) once(`on ${piece.id}`, `${name(piece)} stands in the air behind ${name(under[0])}${when}: ${name(under[0])} goes back only ${own(ends[0])}, and ${name(piece)} begins ${own(piece.back)} behind the cut. Give ${piece.id} on: "${under[0].id}" and x instead of at, and ${under[0].id} goes back as far as that needs.`);
    }

    for (const [{ id }, all] of tight) {
      const key = `tight ${all[0].id}`;
      if (told.has(key)) continue;
      const who = all.length > 3 ? `${name(all[0])} and ${all.length - 1} more of them` : and(all.map(name));
      const many = all.length > 1;
      const why = `${id} is round, and behind the page narrower than in the cut. Take fewer in a row or fewer rows, a smaller step, or make ${id} larger.`;
      if (all[0].home) once(key, `${who} ${many ? 'have' : 'has'} no room in ${id}${when}: ${why}`);
      else {
        told.add(key);
        notes.push(`${who} ${many ? 'stand' : 'stands'} beside ${id}${when}, in the air: ${why}`);
      }
    }

    // How much of each shows, and what is in its way.
    const flat = laid.seen[stage].page;
    const deep = laid.seen[stage].solid;
    const [shows, stands] = [flat, deep].map((who) => {
      const count = new Uint32Array(pieces.length + 1);
      for (const k of who) count[k]++;
      return count;
    });
    const now = [new Map(), new Map()]; // of each part, on the page and in 3D
    pieces.forEach((piece, i) => {
      if (!present(piece) || inked(piece)) return;
      const exact = Math.abs(dots[i].reduce((sum, loop) => sum + area(loop), 0));
      const seen = exact * (all[i] ? shows[i + 1] / all[i] : 1); // a thin line can lie between the cells
      // A space shows by the liquid in it.
      for (const id of piece.shape === 'fill' ? [piece.id, piece.home.id] : [piece.id]) {
        add(now[0], id, seen);
        add(now[1], id, stands[i + 1]);
      }
      const hiders = (who) => {
        const count = new Map();
        over(i, (o) => who[o] && who[o] !== i + 1 && add(count, who[o]));
        const ids = ranked(count).filter(([, cover]) => cover > all[i] * 0.15).map(([k]) => pieces[k - 1].id);
        return [...new Set(ids)].filter((id) => id !== piece.id).slice(0, 3);
      };
      if (all[i] && !shows[i + 1] && !covers.has(piece.id)) covers.set(piece.id, hiders(flat));
      // Of a circle some are always behind what they stand round: it is gone when none of them can be seen.
      const some = (count) => (piece.row?.round ? pieces.reduce((sum, other, j) => sum + (other.id === piece.id ? count[j + 1] : 0), 0) : count[i + 1]);
      if (all[i] && isGone(some(shows), some(stands)) && !before.has(piece.id)) before.set(piece.id, { over: hiders(deep), when, there: shows[i + 1] > 0 });
    });
    [page, solid].forEach((most, k) => {
      for (const [id, count] of now[k]) most.set(id, Math.max(count, most.get(id) ?? 0));
    });

    if (stage) {
      for (const [piece, other] of shut(laid.seen[stage - 1], laid.seen[stage])) {
        if (told.has(`shut ${piece.id}`)) continue;
        told.add(`shut ${piece.id}`);
        notes.push(`${name(piece)} leaves its place in ${name(other)}${when}, and ${name(other)} closes behind it, as water does. If a hole stays there, draw it: an empty part in ${other.id}, and ${piece.id} in that.`);
      }
      if (!scene.stages[stage - 1].lit && !differs(laid.seen[stage - 1], laid.seen[stage])) out.add(`stages[${stage - 1}] changes nothing you can see. Change it more, or light up a part with lit.`);
    }
    yield;
  }
  for (const never of outs.values()) if (never) once(...never);

  // A named part has to be seen, and thick enough to point at.
  const every = laid.seen.flatMap((_, stage) => m.at(stage)).filter(present);
  const larger = scene.simplified ? '' : ', and say in simplified that it is drawn larger';
  const [least, thick] = [L.long, L.thick].map((share) => own(Math.max(wide, high) / share));
  /** What stands before a part and is whole and round: it bulges out of the page, before what is beside it or in it. */
  const bulging = (id) => (before.get(id)?.over ?? []).filter((other) => every.some((piece) => piece.id === other && !piece.cut && !piece.empty && !piece.back && piece.way !== 'back'));
  const lost = (id, over, when) => {
    hides.set(id, { over, when });
    const [are, bulge] = over.length > 1 ? ['are', 'bulge'] : ['is', 'bulges'];
    return `${id} can't be seen in 3D${when}: ${and(over)} ${are} whole and round, and ${bulge} out of the page before it. Give ${over[0]} cut: true, or ${id} more room.`;
  };
  for (const part of scene.parts) {
    const advised = [...told].some((key) => key.startsWith('both ') && key.split(' ').includes(part.id));
    if (!part.name || advised) continue;
    const { id } = part;
    const mine = every.filter((piece) => piece.id === id);
    const faint = (why, enough, hint, instead = '') => {
      tiny.set(id, { why, help: `make it ${enough}${hint}` });
      out.add(`${id} ${why}. Make it ${enough}${instead}${hint}`);
    };
    if (!mine.length) out.add(part.shape === 'fill' && !part.hide ? `${id} is never there: its level is 0 at every stage. Let it rise in one, or leave it out.` : `${id} is never shown. Show it in a stage, or leave out hide.`);
    else if (inked(part)) continue;
    else if (page.get(id) < ENOUGH) {
      const over = page.get(id) ? [] : covers.get(id) ?? [];
      const [cover, one, them] = over.length > 1 ? ['cover', 'one of them', 'them'] : ['covers', over[0], over[0]];
      const why = `can't be seen on the flat page: ${and(over)} ${cover} all of it`;
      if (over.length) {
        tiny.set(id, { why, help: `make ${them} smaller.` });
        out.add(`${id} ${why}. Give the name to ${one}, or make ${them} smaller.`);
      } else faint('is too small to see on a phone', `at least ${least} long and ${thick} thick${larger}`, '.', ', or take its name away');
    } else if (isGone(page.get(id), solid.get(id))) {
      const over = bulging(id);
      if (over.length) out.add(lost(id, over, ''));
      else faint('is too thin to see in 3D', `at least ${thick} thick${larger}`, '. If it only marks a place, like a level or an axis, use shape "line".');
    } else if (!part.empty && Math.max(...mine.map((piece) => Math.max(piece.w, piece.h))) < Math.max(wide, high) / L.long)
      notes.push(`On a phone ${part.row ? 'each ' : ''}${id} is hardly larger than a dot. Better at least ${least} wide or high${larger}.`);
    // It is there at some stage, but gone at another where the page shows it.
    const gone = before.get(id);
    if (!isGone(page.get(id), solid.get(id)) && gone?.there && bulging(id).length) notes.push(lost(id, bulging(id), gone.when || ' at first'));
  }
  for (const part of scene.parts)
    if (part.small && !(yield* near(m, laid, part))) out.add(`${part.id}: its small name never shows. ${part.id} can't be seen near any part that has a name. Make it larger, move it next to one, or leave out small.`);

  // A word that has no room is left out there. Only when nothing else says what is what, that is too much.
  const mute = scene.parts.filter((part) => part.name).length < L.named[0] && scene.parts.every((part) => !part.print || laid.cramped.has(part.id));
  for (const id of laid.cramped) {
    const rear = m.at(0).some((piece) => piece.id === id && piece.rear); // then all of it can be covered
    const help = `Make ${id} larger or the word shorter,${rear ? ' move it out from behind what stands before it,' : ''} or give ${id} a name instead.`;
    if (mute) out.add(`The word on ${id} doesn't fit on a phone, and hardly anything has a name. ${help}`);
    else notes.push(`On a phone the word on ${id} has no room and is left out. ${help}`);
  }

  // What shows the answer.
  const after = scene.guess?.after ?? 0;
  const proof = Number.isInteger(after) && after > 0 && after <= m.count ? after : 0; // else it has been told already
  const first = m.at(0);
  const straight = first.every((piece) => piece.hidden || !['stand', 'lie', 'all', 'pipe', 'coil'].includes(piece.way)) && !scene.parts.some((part) => part.row?.rows > 1 || part.row?.round || part.back);
  if (!proof && straight) notes.push('Everything goes straight back, so the 3D itself shows nothing new. If a stage shows the answer, name it in guess.after; if not, a diagram does it better.');
  if (proof && !m.at(proof).some((piece, i) => moved(first[i], piece)))
    notes.push('Up to the stage that shows the answer nothing moves, comes or goes: only colours or marks change. Show the answer by a place, a shape or a way; if a colour has to say it, name what it stands for on the part, with print.');
  // Ink that is there at once and has no name: an arrow for the sun, a line for its shade. It means something to its author alone.
  const mutely = scene.parts.filter((part) => inked(part) && !part.name && !part.small && first.some((piece) => piece.id === part.id && !piece.hidden)).map((part) => part.id);
  if (mutely.length) notes.push(`${and(mutely)} ${mutely.length > 1 ? 'are' : 'is'} there from the first page on without a name, and nobody can tell what ${mutely.length > 1 ? 'they mean. Give each' : 'it means. Give it'} one, or hide: true until a stage speaks of it.`);
  // The question names by its letter what a phone shows nothing of yet: a hair that is to grow, or what lies under something else.
  const asked = [scene.guess?.q, ...list(scene.guess?.options)].join(' ');
  const unseen = new Set();
  for (const { id, name: called, tips } of laid.names) {
    if (tips[0]?.page || !asked.includes(`{${id}}`) || late(scene.parts, scene.parts.find((part) => part.id === id))) continue;
    unseen.add(id);
    out.add(`guess: {${id}} can't be seen on the page when the student guesses, so its letter isn't there. Say it in words: ${called}.`);
  }
  return { problems: [...out], m, sunk, tiny, hides, unseen };
}

/** Whether a part with a small name shows near some part that has a name from far. */
function* near(m, laid, part) {
  const room = [12, 12, laid.W - 12, laid.H - 50]; // what the slip at the foot leaves free on a phone
  const count = (who, mine) => who.reduce((sum, k) => sum + (mine[k - 1] ? 1 : 0), 0);
  let best = null;
  for (let stage = 0; stage <= m.count; stage++) {
    const far = survey(m, stage, laid.seen[stage]);
    const mine = far.small.map((known) => known?.p === part);
    const piece = m.at(stage)[mine.indexOf(true)];
    if (!piece) continue;
    const at = laid.v.px(piece.cx, piece.cy);
    const seen = count(far.s.solid, mine);
    for (const by of new Map(far.whose.map((known) => [known?.g, known])).values()) {
      const to = by && stand(m, stage, by, far, laid.v, [room], at);
      if (!to || at[0] < to.x || at[1] < to.y || at[0] > to.x + laid.W / to.times || at[1] > to.y + laid.H / to.times) continue;
      if (seen > 2) return true;
      const rank = seen * 10 + to.times;
      if (!best || rank > best.rank) best = { stage, mine, to, rank };
    }
    yield;
  }
  if (!best) return false;
  // What is too fine for the picture from far to tell is looked at from near.
  const { solid } = yield* cells(m.at(best.stage), close(laid.v, best.to));
  return count(solid, best.mine) > 11;
}

/** Whether a piece has another place or outline, or has come or gone. */
function moved(was, is) {
  if (was.hidden !== is.hidden) return true;
  if (inked(is)) return false;
  if (was.loops.length !== is.loops.length) return true;
  return was.loops.some((loop, i) => loop.length !== is.loops[i].length || loop.some(([x, y], j) => Math.hypot(x - is.loops[i][j][0], y - is.loops[i][j][1]) > 0.05));
}

/** Whether a stage shows: something moved, on the page or in 3D, or took another tone, word or arrow. */
function differs(was, is) {
  let dots = 0;
  for (const side of ['page', 'solid']) for (let o = 0; o < was[side].length; o++) if (was[side][o] !== is[side][o] && ++dots > 3) return true;
  const far = (a, b) => Math.abs(a - b) > 0.15;
  return is.pieces.some((piece, i) => {
    const old = was.pieces[i];
    if (piece.tone !== old.tone || piece.print !== old.print || piece.hidden !== old.hidden) return true;
    return inked(piece) && (piece.run.length !== old.run.length || piece.run.some(([x, y], j) => far(x, old.run[j][0]) || far(y, old.run[j][1])));
  });
}

/** What solid things leave behind them, from one moment to the next: [the thing, what closes where it was]. Water and air do so by right. */
function shut(was, is) {
  const closes = new Map(); // "the thing, what is there now" -> how many cells
  const had = new Map();
  was.page.forEach((k, o) => {
    if (!k) return;
    add(had, k);
    const now = is.page[o];
    if (now && now !== k) add(closes, `${k} ${now}`);
  });
  const solid = (piece) => !piece.empty && piece.shape !== 'fill' && !['blue', 'sky'].includes(piece.tone);
  return [...closes].flatMap(([key, count]) => {
    const [k, now] = key.split(' ').map(Number);
    const [piece, other] = [is.pieces[k - 1], is.pieces[now - 1]];
    const stays = other.moved.every((by, i) => by === was.pieces[now - 1].moved[i]);
    return solid(piece) && solid(other) && isIn(piece, other) && stays && count > 12 && count > 0.25 * had.get(k) ? [[piece, other]] : [];
  });
}

/**
 * problems: everything wrong with it (an empty list: it can be shown). notes: what could be better. m: its model, when it could be drawn.
 * sunk, tiny, hides, unseen: what of it author.js knows how to put right.
 * stock: a ready-made one, which may have more parts than one from a chat. wordsOnly: only the words and numbers are read, and nothing is laid out: for a server that has no time to look at the drawing.
 */
export const checkScene = (picture, how) => whole(checking(picture, how));
/** The same in short stretches, for a page that must not stand still. */
export function* checking(picture, { wordsOnly = false, stock = false } = {}) {
  const { problems, notes, sound } = checkWords(picture, stock ? STOCK : L);
  if (!sound || wordsOnly) return { problems, notes };
  yield;
  const { problems: more, ...rest } = yield* looks(picture, notes);
  return { problems: [...problems, ...more], notes, ...rest };
}
