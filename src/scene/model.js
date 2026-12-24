// From what the author wrote to outlines on the page, at every moment of the picture. The flat page comes first: each part is
// an outline on it. How the outline becomes solid (spun, or pushed back) follows from one word, or from what holds it.
import { bounds, box, clamp, curve, inside, mix, oval, reach, ribbon, soft, under, wind } from './shape.js';

export const list = (v) => (v === undefined ? [] : [v].flat());
/** The part's id in the name of one of its copies: "pin.2" is the second pin. */
export const bare = (id) => String(id).split('.')[0];
export const copies = (p) => (p.row?.n ?? 1) * (p.row?.rows ?? 1);
/** A size of its own for each copy: [[width, height], [width, height], ...]. */
export const pairs = (p) => Boolean(p.row) && Array.isArray(p.size) && p.size.length === copies(p) && p.size.every((v) => Array.isArray(v) && v.length === 2);
export const placed = (p) => p.at !== undefined || p.x !== undefined || p.points !== undefined;

/** What is in a row of spaces, and has no place of its own, is there once in each of them. */
export function repeated(parts) {
  const by = new Map();
  return parts.map((p) => {
    const host = by.get(list(p.in)[0]);
    const q = host?.row && !placed(p) && (!p.row || copies(p) === copies(host)) ? { ...p, row: host.row, each: true } : p;
    by.set(p.id, q);
    return q;
  });
}
const pick = (v, i) => (Array.isArray(v) ? v[i] ?? v.at(-1) : v);

// ---- What has happened so far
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
      more.set(id, { ...more.get(id), ...v });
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
    const all = { ...p, ...now.more.get(p.id) };
    return Array.from({ length: wide * rows }, (_, i) => {
      const key = p.row ? `${p.id}.${i + 1}` : p.id;
      const mine = (p.row && now.more.get(key)) || {};
      const q = { ...all, size: all.size && (pairs(all) ? all.size[i] : [pick(all.size[0], i), pick(all.size[1], i)]) };
      for (const f of ['deep', 'tone', 'print', 'level']) q[f] = pick(all[f], i);
      Object.assign(q, mine);
      const dx = (i % wide) * sx;
      const free = !placed(q) && !p.each;
      return {
        ...q,
        key,
        id: p.id,
        i,
        copy: Boolean(p.row),
        at: q.at && (mine.at ?? [q.at[0] + dx, q.at[1]]),
        x: mine.x ?? (q.x === undefined ? undefined : q.x + dx),
        points: mine.points ?? q.points?.map(([x, y]) => [x + dx, y]),
        slide: free ? dx - ((wide - 1) * sx) / 2 : 0,
        back: Math.floor(i / wide) * sz, // a row behind the first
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
function filled(g) {
  const { b, loops } = g.home;
  const y = mix(b[1], b[3], clamp(g.level ?? 1));
  g.loops = loops.map((l) => under(l, y)).filter((l) => l.length > 2);
  if (!g.loops.length) g.loops = [box(b[0], b[1], b[2], b[1] + 1e-6)];
}
/** How high (end 1) or how low (end 0) outlines reach between two places. */
const across = (loops, x0, x1, end) => [0.04, 0.27, 0.5, 0.73, 0.96].flatMap((t) => loops.map((l) => reach(l, mix(x0, x1, t))[end])).filter(Number.isFinite);

/** Where everything is at one moment. before: the moments up to here, for how far each part has gone since. */
function lay(parts, before) {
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
    // It goes where the part goes that it moves with, is in or stands on: since it was given its own place.
    const guide = lead ?? home ?? on[0];
    const then = guide && p.own ? (before[p.own] ?? { by }).by.get(guide.key).moved : [0, 0];
    const [dx, dy] = guide ? [guide.moved[0] - then[0], guide.moved[1] - then[1]] : [0, 0];
    const g = { ...p, home, on, hang, lead, hidden: p.hidden || Boolean(home?.hidden) || Boolean(lead?.hidden), rise: 1 };
    if (p.points) {
      let pts = p.points.map(([x, y]) => [x + dx, y + dy]);
      if (p.smooth) pts = p.shape === 'path' ? soft(pts) : curve(pts, false);
      if (p.shape === 'path' && on.length) {
        const low = Math.min(...pts.map((q) => q[1]));
        const foot = pts.filter((q) => q[1] < low + 1e-6);
        const top = Math.max(...on.flatMap((q) => across(q.loops, foot[0][0], foot.at(-1)[0], 1)));
        if (Number.isFinite(top)) pts = pts.map(([x, y]) => [x, y + top - low]);
      }
      if (p.shape !== 'path') g.run = pts;
      g.loops = [wind(p.shape === 'path' ? pts : ribbon(pts, p.wide ?? 0))];
    } else if (p.shape === 'fill') filled(g);
    else {
      let [w, h] = p.size;
      const cx = p.at ? p.at[0] + dx : p.x !== undefined ? p.x + dx : (base?.cx ?? 0) + p.slide;
      let cy = p.at ? p.at[1] + dy : base?.cy ?? 0;
      const [x0, x1] = [cx - w / 2, cx + w / 2];
      if (on.length || hang.length || (home?.empty && !p.at)) {
        const feet = on.length ? on.flatMap((q) => across(q.loops, x0, x1, 1)) : hang.length ? [] : across(home.loops, x0, x1, 0);
        const foot = feet.length ? Math.max(...feet) : on.length ? on[0].b[3] : home?.b[1];
        const tops = hang.flatMap((q) => across(q.loops, x0, x1, 0));
        const top = tops.length ? Math.min(...tops) : hang[0]?.b[1];
        if (on.length && hang.length) h = Math.max(1e-6, top - foot);
        cy = hang.length ? top - h / 2 : foot + h / 2;
      }
      g.loops = [p.shape === 'oval' ? oval(cx, cy, w, h) : box(x0, cy - h / 2, x1, cy + h / 2, p.corner)];
    }
    measured(g);
    const was = before[0]?.by.get(g.key);
    g.moved = was ? [g.cx - was.cx, placed(p) || !on.length ? g.cy - was.cy : g.b[1] - was.b[1]] : [0, 0];
    out.push(g);
    by.set(g.key, g);
  }
  return { out, by };
}

// ---- From outline to solid: decided once, at the start, for the whole picture
const round = (way) => way === 'stand' || way === 'lie';
/** way: stand and lie (round about a line), back (straight), pipe, coil, flat (an arrow). far: how far a straight one goes back. */
function kinds(scene, { out }) {
  const holds = new Set(scene.parts.filter((p) => p.shape !== 'arrow').flatMap((p) => list(p.in).map(bare)));
  const kind = new Map();
  for (const g of out) {
    const host = g.home ?? g.on[0] ?? g.lead ?? g.hang[0];
    const h = host && kind.get(host.key);
    const own = g.round && (g.round === 'lying' ? 'lie' : 'stand');
    const mid = (way) => (way === 'lie' ? g.cy : g.cx);
    const same = h && round(h.way) && (!own || own === h.way) && Math.abs(mid(h.way) - h.at) <= 0.04 * (h.way === 'lie' ? host.h : host.w);
    const k = { way: 'back', far: undefined, tied: null };
    if (g.shape === 'arrow') k.way = 'flat';
    else if (g.shape === 'spring') k.way = 'coil';
    else if (g.shape === 'fill') Object.assign(k, { way: h.way === 'pipe' ? 'back' : h.way, far: h.way === 'pipe' ? host.wide / 2 : h.far, tied: h.tied ?? host.key });
    else if (g.shape === 'pipe' && g.deep === undefined) k.way = 'pipe';
    else if (own) k.way = own;
    else if (g.deep !== undefined) k.way = 'back';
    else if (same) k.way = h.way;
    else if (g.shape === 'oval') k.way = g.w > g.h * 1.02 ? 'lie' : 'stand';
    if (same && round(k.way) && g.shape !== 'fill') k.tied = h.tied ?? host.key;
    if (k.way === 'back')
      k.far ??= g.deep ?? (g.behind ? Math.min(g.w, 0.8 * g.behind) : !h ? 4 : h.way === 'back' ? h.far * (g.empty ? 0.9 : 1) : round(h.way) ? room(g, host, h) : h.way === 'pipe' ? host.wide * 0.8 : 4);
    if (round(k.way)) k.at = k.tied ? kind.get(k.tied)?.at ?? mid(k.way) : mid(k.way);
    kind.set(g.key, k);
  }
  // What holds something is cut open along the page, and so is what fills a space; the rest stays whole. A ring stays whole
  // too: a short round thing with nothing but a hole right through it.
  const ring = (g, k) =>
    round(k.way) &&
    (k.way === 'lie' ? g.w < 0.6 * g.h : g.h < 0.6 * g.w) &&
    out.filter((q) => list(q.in).some((id) => bare(id) === g.id)).every((q) => q.empty && !holds.has(q.id) && (k.way === 'lie' ? q.w >= g.w * 0.98 : q.h >= g.h * 0.98));
  // An outline that leaves its own middle line free is a bowl: it is cut open too.
  const hollow = (g, k) =>
    round(k.way) && g.shape === 'path' && [0.15, 0.35, 0.5, 0.65, 0.85].filter((t) => g.loops.some((l) => (k.way === 'lie' ? inside(l, mix(g.b[0], g.b[2], t), k.at) : inside(l, k.at, mix(g.b[1], g.b[3], t))))).length < 4;
  for (const g of out) {
    const k = kind.get(g.key);
    k.cut = !g.empty && (g.shape === 'fill' || hollow(g, k) || (holds.has(g.id) && !ring(g, k)));
  }
  return kind;
}
/** How deep a straight thing can be inside a round one, where it is. */
function room(g, host, h) {
  const [lo, hi, full] = h.way === 'stand' ? [g.b[0], g.b[2], host.w / 2] : [g.b[1], g.b[3], host.h / 2];
  const half = Math.max(Math.abs(lo - h.at), Math.abs(hi - h.at));
  return Math.max(0.02, Math.min(g.w, 0.85 * Math.sqrt(Math.max(0, full ** 2 - half ** 2))));
}

// ---- On the way from one moment to the next
/** What waits out of sight on a side: how far it is from its place. What is in it or moves with it goes along. */
function away(g, b) {
  const own = { left: [b[0] - g.b[2], 0], right: [b[2] - g.b[0], 0], above: [0, b[3] - g.b[1]], below: [0, b[1] - g.b[3]] }[g.hide];
  return own ?? g.home?.away ?? g.lead?.away ?? null;
}
function between(from, to, t) {
  const by = new Map();
  const blend = (a, b) => (a.length === b.length ? a.map((p, i) => [mix(p[0], b[i][0], t), mix(p[1], b[i][1], t)]) : t < 0.5 ? a : b);
  return to.out.map((b) => {
    const a = from.by.get(b.key);
    const g = { ...(t < 0.5 ? a : b), lit: b.lit, rise: 1, hidden: a.hidden && b.hidden, home: b.home && by.get(b.home.key), loops: a.loops.map((l, i) => blend(l, b.loops[i] ?? l)), run: b.run && blend(a.run, b.run) };
    for (const f of ['wide', 'far', 'axis', 'level']) if (a[f] !== undefined && b[f] !== undefined) g[f] = mix(a[f], b[f], t);
    if (a.hidden !== b.hidden) {
      const in_ = a.hidden ? t : 1 - t; // 0: out of sight, 1: in its place
      const move = b.away;
      if (move) {
        const [dx, dy] = move.map((d) => d * (1 - in_));
        g.loops = g.loops.map((l) => l.map(([x, y]) => [x + dx, y + dy]));
        if (g.run) g.run = g.run.map(([x, y]) => [x + dx, y + dy]);
        if (g.axis !== undefined) g.axis += g.way === 'lie' ? dy : dx;
      } else g.rise = in_;
    }
    if (g.shape === 'fill') filled(g);
    measured(g);
    by.set(g.key, g);
    return g;
  });
}

const LENGTHS = ['at', 'x', 'size', 'corner', 'points', 'wide', 'deep'];
const times = (v, k) => (Array.isArray(v) ? v.map((q) => times(q, k)) : v * k);
function grown(p, k) {
  const o = { ...p };
  for (const f of LENGTHS) if (o[f] !== undefined) o[f] = times(o[f], k);
  if (o.row) o.row = { ...o.row, step: times(o.row.step, k) };
  return o;
}
/** Everything the rest needs. at(n, t): the pieces after n stages, or t of the way there. The drawing is 10 units large, whatever the author measured in. */
export function model(given) {
  const raw = { ...given, parts: repeated(given.parts) };
  const count = raw.stages?.length ?? 0;
  const moments = (scene) => {
    const all = [];
    for (let n = 0; n <= count; n++) all.push(lay(partsAt(scene, n), all));
    return all;
  };
  const box = (all) => bounds(all.flatMap((m) => m.out).filter((g) => !g.hidden && g.shape !== 'arrow').flatMap((g) => g.loops));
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
      const tied = k.tied && by.get(k.tied);
      Object.assign(g, k, { far: deep || k.far, axis: tied && tied !== g ? tied.axis : k.way === 'lie' ? g.cy : k.way === 'stand' ? g.cx : undefined, away: away(g, edge) });
    }
  return { scene, count, at: (n, t = 1) => (t < 1 && n ? between(all[n - 1], all[n], t) : all[n].out) };
}
