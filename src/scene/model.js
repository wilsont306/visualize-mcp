// From what the author wrote to outlines on the page, at every moment of the picture. The flat page comes first: each part is
// an outline on it. How the outline becomes solid (spun, or pushed back) follows from one word, or from what holds it.
import { bagAt, bounds, box, clamp, curve, deepest, evened, inside, mix, oval, pointAlong, reach, ribbon, soft, under, wind } from './shape.js';

export const list = (v) => (v === undefined ? [] : [v].flat());
/** The part's id in the name of one of its copies: "pin.2" is the second pin. */
export const bare = (id) => String(id).split('.')[0];
export const copies = (p) => (p.row?.n ?? 1) * (p.row?.rows ?? 1);
/** A size of its own for each copy: [[width, height], [width, height], ...]. */
export const pairs = (p) => Boolean(p.row) && Array.isArray(p.size) && p.size.length === copies(p) && p.size.every((v) => Array.isArray(v) && v.length === 2);
export const placed = (p) => p.at !== undefined || p.x !== undefined || p.points !== undefined;
/** Ink on the page and not a thing: it hides nothing and holds nothing. */
export const inked = (p) => p.shape === 'arrow' || p.shape === 'line';
/** Whether there is anything of it at this moment. A liquid at level 0 has no place, so no name points at it. */
export const present = (g) => !g.hidden && !(g.shape === 'fill' && g.level <= 0);

/** Whether a part is in another: in the one it goes with, or in one more that it names. Of two rows each copy is in its own. */
export const isIn = (q, g) => q.home === g || list(q.in).slice(1).some((id) => id === g.key || (id === g.id && (!g.copy || !q.copy || g.i === q.i)));

/** What is in a row of spaces, and has no place of its own, is there once in each of them. So is a row that stands on or hangs from one. */
export function repeated(parts) {
  const by = new Map();
  return parts.map((p) => {
    const host = by.get(list(p.in ?? (p.row && (p.on ?? p.under)))[0]);
    const q = host?.row && !placed(p) && (!p.row || copies(p) === copies(host)) ? { ...p, row: host.row, each: true } : p;
    by.set(p.id, q);
    return q;
  });
}
const pick = (v, i) => (Array.isArray(v) ? v[i] ?? v.at(-1) : v);

const middle = (points) => {
  const b = bounds([points]);
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
};
const shifted = (points, dx, dy) => points.map(([x, y, ...z]) => [x + dx, y + dy, ...z]);
/** What is drawn with points can say with at or x where its middle is, too. Its points are moved there once, and new points of a stage as far. */
function settled({ parts, stages = [], ...rest }) {
  const off = new Map();
  const put = (o, dx, dy) => ({ ...o, points: shifted(o.points, dx, dy), at: undefined, x: undefined });
  const way = ({ points, at, x }) => {
    const [mx, my] = middle(points);
    return [at ? at[0] - mx : x === undefined ? 0 : x - mx, at ? at[1] - my : 0];
  };
  const moved = parts.map((p) => {
    if (!p.points) return p;
    off.set(p.id, way(p));
    return put(p, ...off.get(p.id));
  });
  const change = (all) => Object.fromEntries(Object.entries(all).map(([id, v]) => [id, v.points ? put(v, ...(v.at ? way(v) : off.get(bare(id)))) : v]));
  return { ...rest, parts: moved, stages: stages.map((s) => (s.change ? { ...s, change: change(s.change) } : s)) };
}

// ---- What has happened so far
/** What a part is after a change. New points say where it is, so an older at is gone; a new x leaves its height as it was. */
function changed(p, v) {
  const o = { ...p, ...v };
  if (v.x !== undefined && !v.at && p.at) Object.assign(o, { at: [v.x, p.at[1]], x: undefined });
  return o;
}
/** After n stages: the new values of each part or copy, who is hidden, who is lit, and at which stage a part last got a place of its own. */
function after(scene, n) {
  const more = new Map();
  const own = new Map();
  const hidden = new Map(scene.parts.filter((p) => p.hide).map((p) => [p.id, true]));
  let lit = [];
  const forget = (map, id) => [...map.keys()].filter((k) => k.startsWith(`${id}.`)).forEach((k) => map.delete(k));
  const set = (id, v) => {
    forget(hidden, id);
    hidden.set(id, v);
  };
  (scene.stages ?? []).slice(0, n).forEach((s, i) => {
    list(s.hide).forEach((id) => set(id, true));
    list(s.show).forEach((id) => set(id, false));
    for (const [id, v] of Object.entries(s.change ?? {})) {
      if (!id.includes('.')) for (const [k, had] of more) if (bare(k) === id) more.set(k, Object.fromEntries(Object.entries(had).filter(([f]) => !(f in v))));
      more.set(id, changed(more.get(id) ?? {}, v));
      if (placed(v)) {
        forget(own, id);
        own.set(id, i + 1);
      }
    }
    lit = s.lit ? list(s.lit) : [...list(s.show), ...Object.keys(s.change ?? {})];
  });
  return { more, own, hidden, lit: new Set(lit) };
}
/** The parts after n stages; a row's copies are parts of their own: "pin.1", "pin.2". */
function partsAt(scene, n) {
  const now = after(scene, n);
  return scene.parts.flatMap((p) => {
    const { n: wide = 1, step = 0, rows = 1 } = p.row ?? {};
    const [sx, sz] = Array.isArray(step) ? step : [step, step];
    const all = changed(p, now.more.get(p.id) ?? {});
    const goes = all.along && !all.at ? all.go ?? 0.5 / wide : undefined; // of a row along a line each copy is as far on as the next one is from it
    return Array.from({ length: wide * rows }, (_, i) => {
      const key = p.row ? `${p.id}.${i + 1}` : p.id;
      const mine = (p.row && now.more.get(key)) || {};
      const left = Boolean(now.more.get(p.id)?.at || mine.at); // a stage has put it elsewhere: it no longer stands or hangs where it did
      const q = { ...all, size: all.size && (pairs(all) ? all.size[i] : [pick(all.size[0], i), pick(all.size[1], i)]) };
      for (const f of ['deep', 'tone', 'print', 'level']) q[f] = pick(all[f], i);
      Object.assign(q, mine);
      const dx = (i % wide) * sx;
      const free = !placed(q) && !p.each;
      return {
        ...q,
        ...(left && { on: undefined, under: undefined }),
        key,
        id: p.id,
        i,
        copy: Boolean(p.row),
        at: mine.at ?? (q.at && [mine.x ?? q.at[0] + dx, q.at[1]]),
        x: mine.x ?? (q.x === undefined ? undefined : q.x + dx),
        points: mine.points ?? q.points?.map(([x, y]) => [x + dx, y]),
        slide: free ? dx - ((wide - 1) * sx) / 2 : 0,
        back: Math.floor(i / wide) * sz + (Array.isArray(p.back) ? 0 : p.back ?? 0), // a row behind the first, or all of it behind the cut
        rear: Boolean(p.back) && i < wide, // it lies behind the cut, and the page shows it there all the same
        sink: Array.isArray(p.back) ? p.back : undefined,
        go: goes === undefined ? undefined : (mine.go ?? goes) + i / wide,
        behind: rows > 1 ? sz : 0,
        own: Math.max(now.own.get(key) ?? 0, now.own.get(p.id) ?? 0),
        hidden: now.hidden.get(key) ?? now.hidden.get(p.id) ?? false,
        lit: now.lit.has(p.id) || now.lit.has(key),
      };
    });
  });
}

// ---- Outlines
/** What an outline needs to know about itself. */
function measured(g) {
  g.b = bounds(g.loops);
  g.cx = (g.b[0] + g.b[2]) / 2;
  g.cy = (g.b[1] + g.b[3]) / 2;
  g.w = g.b[2] - g.b[0];
  g.h = g.b[3] - g.b[1];
  return g;
}
/** A space may stick out of what it is in (g.walls), to be open there. The liquid can't: nothing holds it. */
function filled(g) {
  const { b, loops } = g.home;
  const [x0, y0, x1, y1] = bounds(g.walls.flatMap((w) => w.loops));
  g.loops = loops.map((l) => under(l, Math.min(y1, mix(b[1], b[3], clamp(g.level ?? 1)))));
  // The other sides: turned, so that each lies on top once.
  if (b[0] < x0) g.loops = g.loops.map((l) => under(l.map(([x, y]) => [y, -x]), -x0).map(([x, y]) => [-y, x]));
  if (b[2] > x1) g.loops = g.loops.map((l) => under(l.map(([x, y]) => [-y, x]), x1).map(([x, y]) => [y, -x]));
  if (b[1] < y0) g.loops = g.loops.map((l) => under(l.map(([x, y]) => [-x, -y]), -y0).map(([x, y]) => [-x, -y]));
  g.loops = g.loops.filter((l) => l.length > 2);
  if (!g.loops.length) g.loops = [box(b[0], b[1], b[2], b[1] + 1e-6)];
}
/** Whether a part floats: it sticks out of the liquid that it is in. A pipe, what stands on the ground and what reaches over the edge are held. */
export function floats(g) {
  const f = g.home;
  if (f?.shape !== 'fill' || g.shape === 'pipe') return false;
  const little = 0.01 * f.w;
  return g.b[3] > f.b[3] + 1e-6 && g.b[1] > f.b[1] + little && g.b[0] > f.b[0] - little && g.b[2] < f.b[2] + little;
}
/** How far a part has gone: as far as both its sides have. What only grows or shrinks at one end, like water that sinks, doesn't take along what is in it. */
const gone = (g, was) => [0, 1].map((i) => {
  const [a, b] = [g.b[i] - was.b[i], g.b[i + 2] - was.b[i + 2]];
  return a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b;
});
/** How high (end 1) or how low (end 0) outlines reach between two places. */
const across = (loops, x0, x1, end) => [0.04, 0.27, 0.5, 0.73, 0.96].flatMap((t) => loops.map((l) => reach(l, mix(x0, x1, t))[end])).filter(Number.isFinite);

/** A hole is cut square at its end. One that slants up to the surface would be shut on one side by a sliver: it goes on until both its
 *  sides are out. run: its middle line; solid(x, y): whether there is matter. */
function mouths(run, wide, solid) {
  const end = (a, b) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const free = (side, on) => !solid(b[0] + (dx * on - dy * side) * wide, b[1] + (dy * on + dx * side) * wide);
    for (let on = 0; free(0, 0.1) && on <= 1.5; on += 0.05) if (free(0.49, on + 0.01) && free(-0.49, on + 0.01)) return [b[0] + dx * on * wide, b[1] + dy * on * wide];
    return b;
  };
  return [end(run[1], run[0]), ...run.slice(1, -1), end(run.at(-2), run.at(-1))];
}
/** The room in q that something is in, home being what it is in. A lamp under a house hangs from the ceiling of its room, not below the house. */
export function roomIn(q, home) {
  for (let h = home; h; h = h.home) if (h.empty && list(h.in).some((id) => id === q.key || bare(id) === q.id)) return h;
}
/** How much further something goes that would be left behind in the air when what holds it shrinks: with the end it was at. So the
 *  pool of wax stays on a candle that burns down. was, held: itself and its holder before; moved: how far it has gone as it is. */
function left(i, moved, was, held, home) {
  if (!was || !held || home.shape === 'fill' || was.b[i] >= held.b[i + 2] || was.b[i + 2] <= held.b[i]) return 0;
  if (was.b[i] + moved > home.b[i + 2] - 1e-6) return home.b[i + 2] - held.b[i + 2] - moved;
  if (was.b[i + 2] + moved < home.b[i] + 1e-6) return home.b[i] - held.b[i] - moved;
  return 0;
}
/** How far along a line something is that went on past its end: it comes in again at the start. */
const wrapped = (go) => (go >= 0 && go <= 1 ? go : go - Math.floor(go));
/** Where everything is at one moment. before: the moments up to here, for how far each part has gone since. fine: how many times more points a curve has than usual. */
function lay(parts, before, fine) {
  const out = [];
  const by = new Map();
  const get = (id, i) => by.get(`${id}.${i + 1}`) ?? by.get(id) ?? by.get(`${id}.1`);
  for (const p of parts) {
    const host = p.in && get(list(p.in)[0], p.i);
    const near = (a, b) => (Math.hypot(b.cx - p.at[0], b.cy - p.at[1]) < Math.hypot(a.cx - p.at[0], a.cy - p.at[1]) ? b : a);
    const home = host?.copy && p.at && !p.copy ? out.filter((g) => g.id === host.id).reduce(near) : host;
    const lead = p.with && get(p.with, p.i);
    const on = list(p.on).map((id) => get(id, p.i)).filter(Boolean);
    const hang = list(p.under).map((id) => get(id, p.i)).filter(Boolean);
    const base = home ?? on[0] ?? hang[0];
    // On a room is on its floor, and under it hangs from its ceiling. What is wider than a hole lies on its rim, as a lid does.
    const edge = (q, x0, x1, end) => {
      const fits = q.empty && !p.empty && (q === home || (x0 > q.b[0] - 1e-6 && x1 < q.b[2] + 1e-6));
      const room = fits ? q : roomIn(q, home);
      return across((room ?? q).loops, x0, x1, room ? 1 - end : end);
    };
    const start = before[0]?.by;
    // In a liquid only what floats goes up and down with it. The rest goes where the space goes.
    const afloat = start && floats(start.get(p.key));
    // It goes where the part goes that it moves with, is in or stands on: since it was given its own place.
    const guide = lead ?? (home?.shape === 'fill' && !afloat ? home.home : home) ?? on[0];
    const since = p.own ? (before[p.own] ?? { by }).by : start;
    const then = guide && p.own ? since.get(guide.key).moved : [0, 0];
    const [dx, dy] = guide ? [0, 1].map((i) => guide.moved[i] - then[i] + left(i, guide.moved[i] - then[i], since?.get(p.key), guide === home && since?.get(home.key), home)) : [0, 0];
    const path = p.go !== undefined && get(p.along, p.i);
    const spot = path && pointAlong(path.run, wrapped(p.go));
    const holder = path || (base ?? lead);
    const back = Math.max(p.back, holder?.back ?? 0); // the egg in a cup of the second row is as far behind as its cup
    const g = { ...p, home, on, hang, lead, path, back, rear: p.rear || Boolean(holder?.rear && !p.behind), hidden: p.hidden || Boolean(home?.hidden) || Boolean(lead?.hidden), rise: 1 };
    if (p.points) {
      const [mx, my] = middle(p.points);
      const deep = p.sink?.reduce((a, b) => a + b, 0) / p.sink?.length;
      let pts = shifted(p.sink ? p.points.map((q, i) => [...q, p.sink[i] - deep]) : p.points, dx + (p.at ? p.at[0] - mx : p.x === undefined ? 0 : p.x - mx), dy + (p.at ? p.at[1] - my : 0));
      if (p.smooth) pts = p.shape === 'path' ? soft(pts, 6 * fine) : curve(pts, false, 6 * fine);
      if (p.empty && p.shape === 'pipe') {
        const walls = list(p.in).map((id) => get(id, p.i)).filter(Boolean);
        const at = (x, y) => (g) => g.loops.some((l) => inside(l, x, y));
        const rooms = out.filter((g) => g.empty && walls.some((q) => roomIn(q, g)));
        pts = mouths(pts, p.wide, (x, y) => walls.some(at(x, y)) && !rooms.some(at(x, y)));
      }
      const outline = () => wind(p.shape === 'path' ? pts : ribbon(pts, p.wide ?? 0));
      if (!inked(p) && (on.length || hang.length)) {
        // Its foot comes to the highest place under it, or its top to the lowest over it.
        const [end, most] = on.length ? [1, Math.min] : [0, Math.max];
        const l = outline();
        const far = most(...l.map((q) => q[1]));
        const foot = l.filter((q) => Math.abs(q[1] - far) < 1e-6).map((q) => q[0]);
        const to = (on.length ? on : hang).flatMap((q) => edge(q, Math.min(...foot), Math.max(...foot), end));
        if (to.length) pts = shifted(pts, 0, (on.length ? Math.max : Math.min)(...to) - far);
      }
      if (p.shape !== 'path') g.run = pts;
      if (p.sink) g.back += deep; // its middle: each place of its line says how much further back or nearer it is
      g.loops = [outline()];
    } else if (p.shape === 'fill') {
      g.walls = list(home.in).map((id) => get(id, home.i)).filter(Boolean);
      filled(g);
    } else {
      let [w, h] = p.size;
      const cx = spot ? spot[0] : p.at ? p.at[0] + dx : p.x !== undefined ? p.x + dx : (base?.cx ?? 0) + p.slide;
      let cy = spot ? spot[1] : p.at ? p.at[1] + dy : base?.cy ?? 0;
      const [x0, x1] = [cx - w / 2, cx + w / 2];
      if (!spot && (on.length || hang.length || (home?.empty && !p.at))) {
        const feet = on.length ? on.flatMap((q) => edge(q, x0, x1, 1)) : hang.length ? [] : across(home.loops, x0, x1, 0);
        const foot = feet.length ? Math.max(...feet) : on.length ? on[0].b[3] : home?.b[1];
        const tops = hang.flatMap((q) => edge(q, x0, x1, 0));
        const top = tops.length ? Math.min(...tops) : hang[0]?.b[1];
        if (on.length && hang.length) h = Math.max(1e-6, top - foot);
        cy = hang.length ? top - h / 2 : foot + h / 2;
      }
      g.loops = [p.shape === 'oval' ? oval(cx, cy, w, h, 48 * fine) : box(x0, cy - h / 2, x1, cy + h / 2, p.corner, 6 * fine)];
    }
    measured(g);
    const was = start?.get(g.key);
    if (!was) g.moved = [0, 0];
    else if (p.shape === 'fill') g.moved = [home.moved[0], g.b[3] - was.b[3]]; // a liquid moves as its surface does
    else g.moved = gone(g, was);
    out.push(g);
    by.set(g.key, g);
  }
  return { out, by };
}

// ---- From outline to solid: decided once, at the start, for the whole picture
const round = (way) => way === 'stand' || way === 'lie';
const BULGE = 1.2; // so far a round thing may stand out of the cut that it is in. The whole drawing is 10 units large
const ROUND = { standing: 'stand', lying: 'lie', all: 'all' };
/** way: stand and lie (round about a line), all (round on every side, like a bag), back (straight), pipe, coil, flat (ink). far: how far a
 *  straight one goes back. sides: how many flat ones a round one has, if any. squash: how deep a bag is, for how wide. */
function kinds(scene, { out }) {
  const holds = new Set(scene.parts.filter((p) => !inked(p)).flatMap((p) => list(p.in).map(bare)));
  const kind = new Map();
  const touch = (g, q) => [0, 1].every((i) => q.b[i] <= g.b[i + 2] + 0.05 && g.b[i] <= q.b[i + 2] + 0.05);
  // How far back the author said that something goes holds for what lies beside it and isn't larger, too: the sea beside the land.
  const beside = new Map(out.filter((g) => g.deep !== undefined && !g.home && !g.rear).map((g) => [g.key, g.deep]));
  for (let next = [...beside.keys()]; next.length; )
    next = next.flatMap((key) => {
      const q = out.find((g) => g.key === key);
      const more = out.filter((g) => !beside.has(g.key) && !g.home && !g.on.length && !g.lead && !g.round && !g.rear && ['box', 'path'].includes(g.shape) && g.w * g.h <= q.w * q.h && touch(g, q));
      for (const g of more) beside.set(g.key, q.deep ?? beside.get(key));
      return more.map((g) => g.key);
    });
  // What nobody said it of, and what nothing holds: as far as it is wide or high, with all that lies beside it. A house next to a hill
  // is no long hall.
  const alone = (g) => {
    const group = [g];
    for (const q of group) group.push(...out.filter((o) => !o.home && !o.round && !o.rear && !o.path && ['box', 'path'].includes(o.shape) && !group.includes(o) && touch(o, q)));
    const [x0, y0, x1, y1] = bounds(group.flatMap((q) => q.loops));
    return Math.min(4, Math.max(x1 - x0, y1 - y0));
  };
  // A small thing on or in something that goes far back is only as deep as it is wide, with all that lies beside it: a child on a
  // lawn is no wall. But a gate, which touches both sides of the space that it is in, is as deep as that, and so is what lies all in
  // the ground: a sewer goes on under the street.
  const small = (g, host, far) => {
    const on = [[g.cx, g.b[1] - 0.1], [g.cx, g.b[3] + 0.1], [g.b[0] - 0.1, g.cy], [g.b[2] + 0.1, g.cy]].map(([x, y]) => host.loops.some((l) => inside(l, x, y)));
    if (g.empty || (host.empty ? !(on[0] || on[1]) || !(on[2] || on[3]) : on.every(Boolean))) return far;
    const group = [g];
    for (const q of group) group.push(...out.filter((o) => o !== host && !o.empty && !inked(o) && o.shape !== 'fill' && !group.includes(o) && (o.home === host || o.on.includes(host) || o.on.some((k) => group.includes(k))) && touch(o, q)));
    const [x0, y0, x1, y1] = bounds(group.flatMap((q) => q.loops));
    return far > 1.5 * Math.max(x1 - x0, y1 - y0) && x1 - x0 <= 3 * (y1 - y0) ? x1 - x0 : far;
  };
  const outer = (g) => (g.home ? outer(g.home) : g);
  // Rows that go back have to have room: what holds them, or what they stand on, is as deep as they need, even where the author says less.
  const behind = out.some((q) => q.back);
  const holding = (g) => out.filter((q) => q !== g && (isIn(q, g) || q.on.includes(g) || q.hang.includes(g)));
  // From where a part begins to where the last row ends. wall: with as much behind that one as there is between two.
  const need = (g, wall) =>
    Math.max(0, ...holding(g).map((q) => {
      const own = wall && q.behind ? q.behind : q.round || q.shape === 'oval' ? q.w / 2 : q.deep ?? Math.min(q.w, 0.8 * (q.behind || q.w));
      return q.back - g.back + Math.max(q.back > g.back ? own : 0, need(q, wall) / (q.empty ? 0.9 : 1));
    }));
  const roomy = (g, far) => (behind && need(g, false) > far + 1e-6 ? need(g, true) : far);
  for (const g of out) {
    const host = g.home ?? g.on[0] ?? g.lead ?? g.hang[0];
    const h = host && kind.get(host.key);
    const own = ROUND[g.round];
    const boxy = g.shape === 'box' || g.shape === 'path';
    const mid = (way) => (way === 'lie' ? g.cy : g.cx);
    // What it is round with: what holds it, or another thing that it goes through, on the middle line of that. So the vent of a
    // volcano is round all the way down, though the ground that it begins in is straight.
    const fellow = [host, ...(g.home ? out.filter((q) => q !== host && kind.has(q.key) && isIn(g, q)) : [])].find((q) => {
      const { about, at } = (q && kind.get(q.key)) ?? {};
      return about && (!own || own === about) && Math.abs(mid(about) - at) <= 0.04 * (about === 'lie' ? q.h : q.w);
    });
    const same = fellow && kind.get(fellow.key);
    const k = { way: 'back', far: undefined, tied: null, sides: g.sides };
    if (inked(g)) k.way = 'flat';
    else if (g.shape === 'spring') k.way = 'coil';
    else if (g.shape === 'fill') Object.assign(k, { way: h.way === 'pipe' || h.way === 'all' ? 'back' : h.way, far: h.way === 'pipe' ? host.wide / 2 : h.far, tied: h.tied ?? host.key, sides: h.sides });
    else if (g.shape === 'pipe' && g.deep === undefined) k.way = 'pipe';
    else if (own) k.way = own;
    else if (h?.way === 'all' && boxy && (g.empty || holds.has(g.id))) k.way = 'all'; // a room in a bag is a bag, and so is its lining
    else if (g.deep !== undefined) k.way = 'back';
    else if (same) Object.assign(k, { way: same.about, sides: boxy ? k.sides ?? same.sides : undefined });
    else if (g.shape === 'oval') k.way = g.w > g.h * 1.02 ? 'lie' : 'stand';
    if (same && round(k.way) && g.shape !== 'fill') Object.assign(k, { tied: same.tied ?? fellow.key, by: fellow === host ? undefined : fellow.key });
    if (k.way === 'all') {
      const most = (h?.squash ?? Infinity) * (g.empty ? 0.94 : 1); // a room is a little less deep than the bag that it is in
      k.squash = Math.min(most, g.deep ? g.deep / deepest(g.loops) : h?.squash ?? 1);
      k.far = deepest(g.loops) * k.squash;
    }
    if (k.way === 'back')
      k.far ??= g.deep ?? (g.behind ? Math.min(g.w, 0.8 * g.behind) : g.path || (g.rear && !h) ? Math.min(g.w, g.h) : !h ? beside.get(g.key) ?? alone(g) : h.way === 'back' ? small(g, host, h.far * (g.empty ? 0.9 : 1)) : h.way === 'all' ? small(g, host, Math.max(0.85 * h.squash * bagAt(host.loops, g.cx, g.cy), Math.min(g.w, g.h) / 2)) : h.about ? room(g, host, h) : h.way === 'pipe' ? host.wide * 0.4 : 4);
    if (k.way === 'back' && g.shape !== 'fill') k.far = roomy(g, k.far);
    // What is in a hole that lies all behind the cut stands in the middle of it. A straight hole begins at its row, a round one has its middle there.
    if (host && host === g.home && g.back === host.back && outer(host).back !== host.back) {
      k.back = h.back ?? host.back;
      if (g.shape !== 'fill' && h.about && k.way === 'back') k.back -= (k.far = Math.min(g.w, 2 * k.far)) / 2;
      else if (g.shape !== 'fill' && h.way === 'back') k.back += Math.max(0, h.far - (k.way === 'back' ? k.far : 0)) / 2;
    }
    if (round(k.way)) k.at = k.tied ? kind.get(k.tied)?.at ?? mid(k.way) : mid(k.way);
    // An upright or a level pipe is round about its line, too: what is in the middle of it is round with it.
    const upright = k.way === 'pipe' && [0, 1].map((i) => g.run.every((p) => Math.abs(p[i] - g.run[0][i]) < 1e-6));
    k.about = round(k.way) ? k.way : upright && (upright[0] ? 'stand' : upright[1] && 'lie');
    if (upright && k.about) k.at = mid(k.about);
    kind.set(g.key, k);
  }
  // What holds something is cut open along the page, and so is what fills a space; the rest stays whole. A ring stays whole
  // too: a short round thing with nothing but a hole of its own right through it, unless the hole has a name: whole it would hide
  // it. (Rings with one room in them all are a wall: cut.)
  const ring = (g, k) =>
    round(k.way) &&
    (k.way === 'lie' ? g.w < 0.6 * g.h : g.h < 0.6 * g.w) &&
    out.filter((q) => list(q.in).some((id) => bare(id) === g.id)).every((q) => q.empty && !q.name && list(q.in).length < 2 && !holds.has(q.id) && (k.way === 'lie' ? q.w >= g.w * 0.98 : q.h >= g.h * 0.98));
  // Whether it is in the matter of a part. An egg in its cup is only in the hollow of it, a ball in a can in the space that the can has.
  const covers = (q, g) => q.loops.some((l) => inside(l, g.cx, g.cy));
  const deepIn = (g) => g.home && !g.home.empty && covers(g.home, g) && !out.some((q) => q.empty && list(q.in).some((id) => bare(id) === g.home.id) && covers(q, g));
  // Something large and round in a solid or a liquid is cut with it: whole it would stand far out of the cut, before what is under it.
  const large = (g, k) => deepIn(g) && (k.way === 'pipe' ? g.wide : k.way === 'all' ? 2 * k.far : k.way === 'lie' ? g.h : k.way === 'stand' ? g.w : 0) > 2 * BULGE;
  // So is a layer: round about the same line, and it ends where the solid thing that it is in ends (the heartwood of a trunk, the
  // lead of a pencil). What sticks out is a rod that was put in, and stays whole.
  const layer = (g, k) => {
    if (!deepIn(g) || g.home.shape === 'fill' || !k.tied || !round(k.way)) return false;
    const i = k.way === 'lie' ? 0 : 1;
    const [low, high] = [g.b[i] - g.home.b[i], g.home.b[i + 2] - g.b[i + 2]];
    return Math.min(low, high) > -0.05 && Math.min(low, high) < 0.05;
  };
  // An outline that leaves its own middle line free is a bowl: it is cut open too.
  const hollow = (g, k) =>
    round(k.way) && g.shape === 'path' && [0.15, 0.35, 0.5, 0.65, 0.85].filter((t) => g.loops.some((l) => (k.way === 'lie' ? inside(l, mix(g.b[0], g.b[2], t), k.at) : inside(l, k.at, mix(g.b[1], g.b[3], t))))).length < 4;
  // The cut goes along the page. What stands further back in something that begins at the page is whole; of two pots, one behind the other, both are cut.
  for (const g of out) {
    const k = kind.get(g.key);
    k.cut = !g.empty && outer(g).back === g.back && (g.shape === 'fill' || (g.cut ?? (hollow(g, k) || large(g, k) || layer(g, k) || (holds.has(g.id) && !ring(g, k)))));
  }
  // A lid, a floor, a sheet that closes something cut is cut with it: large, flat, on the same middle line, and touching it.
  const lid = (g, k) => {
    const [wide, thick] = k.way === 'lie' ? [g.h, g.w] : [g.w, g.h];
    if (k.cut || g.cut === false || g.empty || g.home || !round(k.way) || wide <= 2 * BULGE || thick > 0.35 * wide) return false;
    return out.some((q) => kind.get(q.key).cut && kind.get(q.key).way === k.way && q.shape !== 'fill' && Math.abs(kind.get(q.key).at - k.at) <= 0.04 * wide && touch(g, q));
  };
  for (let g; (g = out.find((q) => lid(q, kind.get(q.key)))); ) kind.get(g.key).cut = true;
  return kind;
}
/** How deep a straight thing is that goes with a round one: as deep as there is room for it where it is. What sticks out of the
 *  round one, or stands on it, needs no room in it (a nail in a trunk, the tower of a submarine): it is as deep as it is thick. */
function room(g, host, h) {
  const [lo, hi, full] = h.about === 'stand' ? [g.b[0], g.b[2], host.w / 2] : [g.b[1], g.b[3], host.h / 2];
  const half = Math.max(Math.abs(lo - h.at), Math.abs(hi - h.at));
  return half < full * 0.98 ? Math.min(g.w, 0.85 * Math.sqrt(full ** 2 - half ** 2)) : Math.min(g.w, g.h);
}

/** Whether something round is far from the same on both sides of its middle line. */
export function lopsided(g) {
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
/** If they differ only a little, both halves are made the same: 3D turns one of them round, and the page has to fit it. */
function even(g) {
  if (g.shape !== 'path' || !round(g.way)) return;
  const lie = g.way === 'lie';
  const near = 1e-3 * Math.max(g.w, g.h);
  const twin = ([x, y]) => (lie ? [x, 2 * g.axis - y] : [2 * g.axis - x, y]);
  if (g.loops.every((l) => l.every((p) => l.some((q) => Math.hypot(q[0] - twin(p)[0], q[1] - twin(p)[1]) < near))) || lopsided(g)) return;
  g.loops = g.loops.map((l) => evened(l, g.axis, lie));
  measured(g);
  g.evened = true;
}

// ---- On the way from one moment to the next
/** What waits out of sight on a side: how far it is from its place. What is in it or moves with it goes along. */
function away(g, b) {
  const own = { left: [b[0] - g.b[2], 0], right: [b[2] - g.b[0], 0], above: [0, b[3] - g.b[1]], below: [0, b[1] - g.b[3]] }[g.hide];
  return own ?? g.home?.away ?? g.lead?.away ?? null;
}
/** Two outlines, or two lines, with as many points each, so that one can become the other. A corner that both have stays where it is.
 *  Between two of those each gets the other's points too, as far along its own way. */
function paired(a, b, closed) {
  const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const same = (p, q) => apart(p, q) < 1e-6;
  if (closed) {
    const i = Math.max(0, a.findIndex((p) => b.some((q) => same(p, q))));
    const j = b.reduce((best, q, n) => (apart(q, a[i]) < apart(b[best], a[i]) ? n : best), 0);
    [a, b] = [[a, i], [b, j]].map(([l, n]) => [...l.slice(n), ...l.slice(0, n + 1)]);
  }
  const out = [[a[0]], [b[0]]];
  for (let [i, j, m] = [0, 0, 1]; m < a.length; m++) {
    const k = m === a.length - 1 ? b.length - 1 : b.findIndex((q, n) => n > j && n < b.length - 1 && same(a[m], q));
    if (k < 0) continue;
    const ways = [a.slice(i, m + 1), b.slice(j, k + 1)].map((l) => {
      const far = l.map((_, n) => l.slice(0, n).reduce((sum, p, o) => sum + apart(p, l[o + 1]), 0));
      return { l, far: far.map((d, n) => (far.at(-1) ? d / far.at(-1) : n / (l.length - 1))) };
    });
    const stops = [...new Set(ways.flatMap((w) => w.far))].filter((d) => d > 0).sort((x, y) => x - y);
    ways.forEach(({ l, far }, side) => {
      for (const d of stops) {
        const n = far.findIndex((f) => f >= d);
        const t = (d - far[n - 1]) / (far[n] - far[n - 1]);
        out[side].push(l[n].map((c, d) => mix(l[n - 1][d], c, t)));
      }
    });
    [i, j] = [m, k];
  }
  return out;
}
/** first: the parts that move in the first half of the time; the others wait for them. */
function between(from, to, now, first) {
  const by = new Map();
  const blend = (a, b, closed) => {
    const [p, q] = a.length === b.length ? [a, b] : paired(a, b, closed);
    return (t) => p.map((a, i) => a.map((c, d) => mix(c, q[i][d], t)));
  };
  return to.out.map((b) => {
    const a = from.by.get(b.key);
    const t = !first.length ? now : clamp(2 * now - (first.includes(b.id) || first.includes(b.key) ? 0 : 1));
    const g = { ...(t < 0.5 ? a : b), lit: b.lit, rise: 1, hidden: t <= 0 ? a.hidden : t >= 1 ? b.hidden : a.hidden && b.hidden, home: b.home && by.get(b.home.key), walls: b.walls?.map((w) => by.get(w.key)), loops: a.loops.map((l, i) => blend(l, b.loops[i] ?? l, true)(t)), run: b.run && blend(a.run, b.run)(t) };
    for (const f of ['wide', 'far', 'axis', 'level', 'back', 'squash', 'go']) if (a[f] !== undefined && b[f] !== undefined) g[f] = mix(a[f], b[f], t);
    if (a.hidden !== b.hidden && !g.hidden) {
      const in_ = a.hidden ? t : 1 - t; // 0: out of sight, 1: in its place
      const move = b.away;
      if (move) {
        const [dx, dy] = move.map((d) => d * (1 - in_));
        g.loops = g.loops.map((l) => l.map(([x, y]) => [x + dx, y + dy]));
        if (g.run) g.run = g.run.map(([x, y]) => [x + dx, y + dy]);
        if (g.axis !== undefined) g.axis += g.way === 'lie' ? dy : dx;
      } else g.rise = in_;
    }
    if (a.path && b.path) {
      const [x, y] = pointAlong(by.get(b.path.key).run, wrapped(g.go));
      const [cx, cy] = middle(g.loops.flat());
      g.loops = g.loops.map((l) => shifted(l, x - cx, y - cy));
      if (g.axis !== undefined) g.axis = g.way === 'lie' ? y : x;
    }
    if (g.shape === 'fill') filled(g);
    measured(g);
    by.set(g.key, g);
    return g;
  });
}

// ---- In a circle
/** What stands in a circle round something (row: { n, round }) is there as often as the author says, all of it in the place where it is
 *  drawn. Here each copy goes to its own. Two can lie in the cut: the one that is drawn and the one across from it. What would stand before the
 *  cut is cut away with the rest. */
function ringed(pieces) {
  if (!pieces.some((g) => g.row?.round)) return pieces;
  return pieces.map((g) => {
    const host = g.row?.round && pieces.find((q) => q.id === bare(g.row.round));
    if (!host) return g;
    const u = host.about === 'lie' ? 1 : 0;
    const axis = host.axis ?? (u ? host.cy : host.cx);
    const angle = (2 * Math.PI * g.i) / g.row.n;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)].map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
    const put = (l) => l.map((p) => p.map((c, d) => (d === u ? axis + (c - axis) * cos : c)));
    const own = u ? g.cy : g.cx;
    const back = host.back + (own - axis) * sin;
    const far = [0, 2].map((i) => (g.b[i + u] - axis) * sin).sort((a, b) => a - b);
    const thick = g.way === 'back' ? g.far / 2 : Math.min(g.wide ?? g.w, g.wide ?? g.h) / 2;
    const at = measured({ ...g, loops: g.loops.map((l) => wind(put(l))), run: g.run && put(g.run), hidden: g.hidden || (back < host.back - 1e-9 && Boolean(host.empty || host.cut)) });
    if (!sin) return Object.assign(at, { axis: (g.way === 'lie') === Boolean(u) && g.axis !== undefined ? axis + (g.axis - axis) * cos : g.axis });
    // turn: how a solid drawn in the cut comes to stand there. deep: from where to where it reaches, behind the cut.
    return Object.assign(at, { back: back || 1e-6, rear: false, cut: false, turn: { u, axis, cos, sin, back: host.back, flat: g, deep: [host.back + far[0] - thick, host.back + far[1] + thick] } });
  });
}

const LENGTHS = ['at', 'x', 'size', 'corner', 'points', 'wide', 'deep', 'back'];
const times = (v, k) => (Array.isArray(v) ? v.map((q) => times(q, k)) : v * k);
function grown(p, k) {
  const o = { ...p };
  for (const f of LENGTHS) if (o[f] !== undefined) o[f] = times(o[f], k);
  if (o.row?.step !== undefined) o.row = { ...o.row, step: times(o.row.step, k) };
  return o;
}
/** Everything the rest needs. at(n, t): the pieces after n stages, or t of the way there. The drawing is 10 units large, whatever the author measured in. fine: for a picture from near, so many times more points on its curves. */
export function model(given, fine = 1) {
  const raw = settled({ ...given, parts: repeated(given.parts) });
  const count = raw.stages?.length ?? 0;
  const moments = (scene) => {
    const all = [];
    for (let n = 0; n <= count; n++) all.push(lay(partsAt(scene, n), all, fine));
    return all;
  };
  const box = (all) => bounds(all.flatMap((m) => m.out).filter((g) => !g.hidden && !inked(g)).flatMap((g) => g.loops));
  const b = box(moments(raw));
  const size = Math.max(b[2] - b[0], b[3] - b[1]);
  const unit = size > 0 ? 10 / size : 1;
  const stages = (raw.stages ?? []).map((s) => ({ ...s, change: s.change && Object.fromEntries(Object.entries(s.change).map(([id, v]) => [id, grown(v, unit)])) }));
  const scene = { ...raw, unit, parts: raw.parts.map((p) => grown(p, unit)), stages };
  const all = moments(scene);
  const kind = kinds(scene, all[0]);
  const edge = box(all);
  for (const { out, by } of all)
    for (const g of out) {
      const k = kind.get(g.key);
      const deep = g.deep !== all[0].by.get(g.key).deep && g.deep; // a stage can change it
      // What is round with what holds it shares its middle line, as long as it lies there. Taken out and set down beside it, it has its own.
      const own = k.about === 'lie' ? g.cy : k.about === 'stand' ? g.cx : undefined;
      const host = k.tied && (k.by ? by.get(k.by) : g.home ?? g.on[0] ?? g.lead ?? g.hang[0]);
      const along = host && (g.shape === 'fill' || Math.abs(own - host.axis) <= 0.04 * (k.about === 'lie' ? host.h : host.w));
      if (deep && k.way === 'all') k.squash = deep / deepest(g.loops);
      Object.assign(g, k, { far: deep || k.far, axis: along ? host.axis : own, away: away(g, edge) });
      even(g);
      if (g.shape === 'fill' && g.home.evened) measured((filled(g), g));
    }
  const still = all.map(({ out }) => ringed(out));
  return { scene, count, at: (n, t = 1) => (t < 1 && n ? ringed(between(all[n - 1], all[n], t, list(scene.stages[n - 1].first))) : still[n]) };
}
