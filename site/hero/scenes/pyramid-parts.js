// Cuts Khufu's pyramid, opened from top to bottom, out of sheets of stone. Runs in the worker; the plan says where everything lies, in metres.
import { Pile, V, clamp, crowd, disc, hyp, lift, mix, random, rgb, steps, tint } from '../sheets.js';
import { letters, shapes as printed } from '../letters.js';
import { AROUND, BACK, BEAMS, BEDS, BEHIND, COFFIN, CRACK, DEEP, DUG, EDGES, GALLERY, HALF, HEART, HIDDEN, HOLLOWS, LIMB, LINED, METRE, NICHE, PLUG, REACH, ROOFS, SHAFTS, SINK, SLABS, TOP, TOWER, UNSEEN, WALLS, WAY, WELL, above, apart, at, below, box, cased, courses, dug, eye, lean, lined, nearestOf, over, rock, stone, way, wide } from '../plans/pyramid.js';

// One box of pigments: [low, high] of each family, and the colour its lines are drawn in.
const INK = 0x1f2f57, P = {
  stone: [0xb67c59, 0xfaefdf], stoneInk: 0x80543a, white: 0xfffdf8, whiteSide: 0xd9d6d2, whiteInk: 0x8b7a6c,
  room: [0xd1604c, 0xf9bda8], roomInk: 0x7a2323, granite: [0x9e2f31, 0xd9695a], graniteInk: 0x7a2323, dark: 0x7c2526,
  rock: [0x8791b4, 0xe3e6f0], rockInk: 0x4a5478,
};
const DUGOUT = { top: P.room[0], print: 0xd46a58, ink: .7 };   // what is only dug and not lined
const WALL = .055 * 255, EDGE = [P.rockInk, 1.1, 1.6], bed = (i) => .045 + i * .013;   // the line of the ground, and how black the beds of the rock are on the page

/* ---- A pile that lies on the reader's lines of sight, so that he sees everything just where the figure on the page has it, however high it stands. A height is one for all of a thing, or goes with the height above the pavement, and with how far north that is: y(h, n). ---- */
const high = (y, h, n) => (typeof y === 'function' ? y(h, n) : y);
class Relief extends Pile {
  constructor(lifted) { super(); this.lifted = lifted; this.top = null; }
  // a place of the plan at a height, and a line drawn along such places
  spot([n, h], y) { return this.lifted(...at([n, h]), high(y, h, n)); }
  line(list, y) { return list.map((p) => this.spot(p, y)); }
  // … and along the edge of a sheet at that height, where it bends down
  edge(list, y, bevel) { return this.line(list, y).map(([x, top, z]) => [x, top - bevel, z]); }
  // what lies between two lines of the plan that have as many points, at that height
  laid(one, other, y, { top, print, ink }) {
    const tone = rgb(top), flat = [...rgb(print), ink * 255], put = (p) => this.put(...this.spot(p, y), 0, 1, 0, tone, flat);
    one.forEach((b, i) => { if (!i) return; const a = one[i - 1], n = metres(a, b); for (let k = 0; k <= n; k++) { put(between(a, b, k / n)); const q = put(between(other[i - 1], other[i], k / n)); if (k) this.index.push(q - 3, q - 1, q - 2, q - 2, q - 1, q); } }); return this;
  }
  // a strip along a line of the plan, so many metres broad
  way(list, y, broad, use) { return this.strip(this.line(list, y), broad * METRE, use); }
  // Every corner of a sheet is lifted by itself, so that a sheet can also slope.
  sheet(shapes, { y, ...use }) {
    const from = this.print.length; this.top = y; super.sheet(shapes, { ...use, y: 0 }); this.top = null;
    for (let i = from; i < this.print.length; i += 4) if (this.normal[i + 1] < .1) this.print[i + 3] = WALL; return this;   // The figure has no walls: on the page they are as grey as the stone they stand before.
  }
  raised([x, y, z]) { const top = high(this.top, above(z)), [u, , v] = this.lifted(x, z, top); return [u, top + y, v]; }
  put(x, y, z, ...more) { return this.top === null ? super.put(x, y, z, ...more) : super.put(...this.raised([x, y, z]), ...more); }
  pen(line, ...more) { return super.pen(this.top === null ? line : line.map((p) => this.raised(p)), ...more); }
  // The front of what stands on the ground, from one place to another, from the edge of its sheet down to the rock. The figure is flat, so on the page this is part of the rock.
  front(n0, n1, y, side, bevel = 0) {
    const down = (n, h, to) => to.map((low) => { const [x, , z] = this.spot([n, h], y); return [x, low, z]; }), edge = y - bevel, flat = [...rgb(side), bed(0) * 255], v = [...down(n0, -.1, [edge, -.12]), ...down(n1, -.1, [edge, -.12])].map((p) => this.put(...p, 0, .1, 1, rgb(side), flat));
    this.index.push(v[0], v[2], v[3], v[0], v[3], v[1]); return this.pen(this.edge([[n0, 0], [n1, 0]], y, bevel), [P.stoneInk, .6, 0]).pen(down(n1, -.15, [edge, -.03]), [P.stoneInk, .5, 0]);
  }
}

/* ---- Outlines put together and taken from one another. A region is a list of loops, with the inside on the left hand. ---- */
const sides = (l) => l.map((a, i) => [a, l[(i + 1) % l.length]]), has = (loops, [x, y]) => { let odd = false; for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd; return odd; };
const broken = (loops, by) => { const walls = by.flatMap(sides); return loops.flatMap(sides).flatMap(([a, b]) => { const u = b[0] - a[0], v = b[1] - a[1], ts = [0, 1]; for (const [c, d] of walls) { const s = d[0] - c[0], t = d[1] - c[1], k = u * t - v * s; if (!k) continue; const p = ((c[0] - a[0]) * t - (c[1] - a[1]) * s) / k, q = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k; if (p > 0 && p < 1 && q >= 0 && q <= 1) ts.push(p); } ts.sort((p, q) => p - q); return ts.slice(1).map((t, i) => [ts[i], t]).filter(([p, q]) => q - p > 1e-9).map((e) => e.map((t) => [a[0] + u * t, a[1] + v * t])); }); };
const linked = (list) => { const key = ([x, y]) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`, next = new Map(list.map(([a, b]) => [key(a), [a, b]])), loops = []; while (next.size) { let [k] = next.keys(); const l = []; while (next.has(k)) { const [a, b] = next.get(k); next.delete(k); l.push(a); k = key(b); } if (l.length > 2) loops.push(l); } return loops; };
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], middle = ([a, b]) => between(a, b, .5), ALL = box(-300, 300, -99, 99), joined = (a, b) => linked([...broken(a, b).filter((e) => !has(b, middle(e))), ...broken(b, a).filter((e) => !has(a, middle(e)))]), less = (a, b) => linked([...broken(a, b).filter((e) => !has(b, middle(e))), ...broken(b, a).filter((e) => has(a, middle(e))).map(([p, q]) => [q, p])]);
const all = (list) => list.map((l) => [l]).reduce(joined), within = (a, l) => less(a, less([ALL], [l]));   // `within`: what of a region lies in an outline
// … without the corners that are nearer to the one before than `least`: those two become one, halfway
const tidy = (l, least = .36) => { const i = l.findIndex((a, i) => { const b = l[(i + 1) % l.length]; return hyp(a[0] - b[0], a[1] - b[1]) < least; }); if (i < 0) return l; const j = (i + 1) % l.length, one = middle([l[i], l[j]]); return tidy(l.map((p, k) => (k === i ? one : p)).filter((_, k) => k !== j), least); };
const GLASS = .8;   // Over all that stands: from there a line of the page is seen whole, as if nothing stood before it
// The white stone around the ways, as thick as this. That of the way up ends where the way down passes it.
const thick = (k) => (k === 'gallery' ? 1.9 : 1.6), lining = (k, more = 0) => { const l = wider(HOLLOWS[k], thick(k) + more); return k === 'up' ? less([l], [box(76.55, 200, -99, 99)])[0] : l; };
// From how many pixels to a unit the stones are drawn in their real size: between these two they take the place of the large ones bit by bit. The whole picture never has more than the first, a near view and the story never less than the second (at the story's end, on the smallest phone), so one only sees that on the way from one to the other.
const NEAR = [76, 94], FULL = 360;   // … and `FULL`: from how many their lines are as thick as they are meant. As low as the courses are there, half of the wall would be ink otherwise.
// how large an outline is, and less than nothing for a hole
const size = (l) => sides(l).reduce((s, [a, b]) => s + a[0] * b[1] - b[0] * a[1], 0) / 2;
// an outline moved outwards
const wider = (l, by) => { const e = sides(l).map(([a, b]) => { const x = b[1] - a[1], y = a[0] - b[0], d = hyp(x, y); return [x / d, y / d]; }); return l.map(([x, y], i) => { const a = e[(i + l.length - 1) % l.length], b = e[i], k = by / Math.max(.4, 1 + a[0] * b[0] + a[1] * b[1]); return [x + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k]; }); };
// … and as the shapes that sheets are cut to
const LEAST = .02, shapes = (loops) => { const holes = loops.filter((l) => size(l) < -LEAST); return loops.filter((l) => size(l) > LEAST).map((outer) => ({ outer: outer.map(at), holes: holes.filter((h) => has([outer], h[0])).map((h) => h.map(at)) })); }, plain = (l) => ({ outer: l.map(at), holes: [] }), turned = (l) => (size(l) > 0 ? l : [...l].reverse());

// how many pieces of a metre there are from one place to another; and a line with a point at each
const metres = (a, b) => Math.ceil(hyp(b[0] - a[0], b[1] - a[1])), along = (line) => line.flatMap((b, i) => { if (!i) return [b]; const a = line[i - 1], n = metres(a, b); return Array.from({ length: n }, (_, k) => between(a, b, (k + 1) / n)); });

export function* parts(phone) {
  const { to: lifted } = lift(eye(phone)), under = below(phone), pile = () => new Relief(lifted), thing = (part, p, use) => ({ part, ...p.arrays, ...use }), rnd = random(5);

  const foot = [box(-200, 200, -60, 0)], low = box(-200, 200, -60, SINK), beyond = [[[HALF - .4, 0], [200, 0], [200, TOP], [-.4, TOP]]];   // what lies in the rock; what lies so low that the way down sinks there; and what lies outside in the north

  const cracks = [];   // those in the first bed of the rock, for all that stands over it to draw on the page

  /* The rock, in beds that go down step by step, with the ways cut into it. */
  {
    const p = pile(), tone = steps(P.rock[1], P.rock[0], BEDS.length + 1), hollow = [HOLLOWS.down, HOLLOWS.low, HOLLOWS.unfinished, HOLLOWS.blind];
    BEDS.forEach((b, i) => {
      const line = ({ h, wave }) => Array.from({ length: 81 }, (_, k) => { const n = 160 - k * 4; return [n, h + wave(n)]; }), under = BEDS[i + 1] ?? { h: -60, wave: () => 0 };
      p.sheet(shapes(less([[...line(b), ...line(under).reverse()]], [HOLLOWS.unfinished])), { y: b.y, t: .1, top: tone[i], side: tint(tone[i], 0xffffff, .55), print: tint(tone[i], 0xffffff, .4), ink: bed(i), pen: [P.rockInk, .6], bevel: .008 });
    });
    for (const n of REACH) p.pen(p.line([[n, 0], [Math.sign(n) * (HALF - 14), 0]], .003), EDGE);
    // … with cracks in it. Those of the first bed run on under the pyramid, where on the page its front stands over them.
    BEDS.forEach((b, i) => { const under = BEDS[i + 1]; if (under) for (let n = 142 - rnd() * 12; n > -130; n -= 9 + rnd() * 16) { const top = b.h + b.wave(n), low = under.h + under.wave(n) + .1, on = Array.from({ length: 4 }, (_, k) => [n + (k ? (rnd() - .5) * 1.6 : 0) + k * .4, mix(top, low, k / 3)]); if (Math.min(...hollow.map((l) => apart(on[1], l))) < 3) continue; p.pen(p.line(on, b.y + .001), [P.rockInk, .45, i ? .4 : 0]); if (!i) cracks.push(on); } });
    yield thing('rock', p);
  }

  /* The core: rough blocks in courses. Towards the rooms they are taken away, step by step, and they end where the walls of those stand on them. From near one sees them in their real size. */
  {
    const tone = steps(P.stone[1], P.stone[0], 9), rooms = all([...['down', 'up', 'level', 'queen', 'gallery', 'ante'].map((k) => lining(k)), TOWER]), corners = rooms.map((l) => broken([l], [low, ...foot]).map(([p]) => p)), corridor = joined([wider(BEHIND, -.1)], [HIDDEN]), ring = Math.max(...UNSEEN.map(over));
    // … `covered`: what the rooms are on the page; `walls`: where they stand on stone that is so high
    const covered = [...rooms, BEHIND], walls = (y) => [...corners.map((l) => l.map((p) => under(p, lined(p[1]), y))), ...corridor], near = nearestOf([...covered, ...walls(.02)]);
    for (const [fine, use, full] of [[1, { upto: NEAR }], [4, { from: NEAR }, FULL]]) {
      const p = pile().sheet(plain([[6 - HALF, .4], [HALF - 6, .4], [0, TOP - 8]]), { y: .01, t: .03, top: tone[7], print: tint(tone[7], 0xffffff, .35), bevel: 0 }), hid = pile(), lines = courses(1), rows = courses(fine), clear = use.upto ? GLASS : .02; for (const l of cracks) p.pen(p.line(l, clear), [P.rockInk, 0, .4]); p.pen(p.line([[HALF, 0], [-HALF, 0]], clear), [INK, 0, EDGE[2]]);
      // First where each block lies, course by course from the ground up: from n to m, how high, and how many steps down …
      const blocks = rows.slice(1).map((hi, k) => {
        const lo = rows[k], tall = hi - lo, from = k / fine | 0, reach = wide(lines[from + 1]) - 3.5, course = []; if (from > lines.length - 3) return course;
        for (let n = -reach, m; n < reach - .1; n = m) { m = n + tall * (1.25 + rnd() * 1.1); if (reach - m < tall) m = reach; const q = [(n + m) / 2, (lo + hi) / 2], [y, down] = stone(q); course.push({ k, n, m, lo, hi, q, down, corner: fine > 1 ? 0 : .08 + rnd() * .16, shade: rnd(), y: y + (rnd() - .5) * (fine > 1 ? .009 : .014), ink: .03 + rnd() * .06 }); } return course;
      });
      // … then what stands over others, course by course: the casing, and stretches of blocks that are equally high; and what of a block lies behind the walls of those further up
      const coat = lines.slice(1, -1).flatMap((hi, i) => [-1, 1].map((s) => { const lo = lines[i], [n, m] = [s * (wide(hi) - 3.4), s * wide(lo)].sort((a, b) => a - b); return { n, m, lo: lo + .04, y: cased(lo, s > 0), down: -1 }; }));
      const stretches = [...blocks.flatMap((course) => course.reduce((list, one) => { const last = list.at(-1); if (last?.down === one.down) last.m = one.m; else list.push({ ...one }); return list; }, [])), ...coat];
      const higher = rows.map((lo) => stretches.filter((o) => o.lo > lo && o.lo < lo + 18)), behind = ({ k, n, m, hi, y, down }) => higher[k].filter((o) => o.down < down && o.m > n - 2 && o.n < m + 2).map((o) => [...[o.n, o.m].map((n) => under([n, o.lo], o.y, y - .012)), [o.m, o.lo], [o.n, o.lo]]).filter(([[, foot]]) => foot < hi);
      for (const block of blocks.flat()) {
        const { k, n, m, lo, hi, q, down, corner: c, shade, y, ink } = block, tall = hi - lo, half = hyp(m - n, tall) / 2, touched = near(q, half) < half, over = use.upto ? [] : behind(block), g = fine > 1 ? .02 : .05;
        const raw = c ? [[n + g + c, lo + g], [m - g - c, lo + g], [m - g, lo + g + c], [m - g, hi - g - c], [m - g - c, hi - g], [n + g + c, hi - g], [n + g, hi - g - c], [n + g, lo + g + c]] : box(n + g, m - g, lo + g, hi - g);
        const t = tint(tone[Math.min(6, down * 2)], tone[Math.min(8, down * 2 + 2)], shade * (fine > 1 ? .6 : .35)), side = tint(t, P.stone[0], .55), whole = !touched && !over.length, flat = use.upto ? 0 : .34, bevel = c ? .007 : 0, thin = [P.stoneInk, .38, flat, full], to = has([UNSEEN], q) ? hid : p;
        // A block reaches a hand's breadth into the walls of the rooms. Its lines end before a wall, as otherwise they would show through.
        const kept = touched ? less([raw], walls(y + .006)) : [raw]; to.sheet(shapes(kept), { y, t: k < fine ? y + .02 : .21, top: t, side, print: tint(t, 0xffffff, .35), ink, pen: whole ? thin : null, bevel });
        if (!whole) { const by = touched ? walls(y - .008) : []; for (const e of broken([raw], [...by, ...over])) if (!has(by, middle(e)) && !over.some((l) => has([l], middle(e)))) to.pen(to.edge(e, y, bevel), thin); }
        if (!flat) for (const l of touched ? less([raw], covered) : [raw]) to.pen(p.line(l, GLASS), [P.stoneInk, 0, .34], true);
        if (tall > 1.2) for (const [a, b, over] of [[[n + g, lo + g], [m - g, lo + g], [q[0], lo - .5]], [[n + g, lo + g], [n + g, hi - g], [n - .5, q[1]]], [[m - g, lo + g], [m - g, hi - g], [m + .5, q[1]]]]) if (over[1] > 0 && stone(over)[1] > down) to.pen(p.line([a, b], y), [P.stoneInk, 1.1, 0]);
        // … and those on the ground have a front, which goes on into the white stone where that stands in its way
        const ends = (v, end, on) => (Math.abs(v - end) < .3 ? end : v + on); if (!k) for (const [a, b] of kept.flatMap(sides)) if (Math.max(a[1], b[1]) < lo + g + .01) p.front(ends(a[0], n, -1.6), ends(b[0], m, 1.6), y, side);
      }
      // The space that nobody has reached: what is known is about where it is, so it is a ring over the stones there
      for (let i = 0; i < UNSEEN.length; i += 2) hid.pen(hid.line([UNSEEN[i], UNSEEN[i + 1]], ring), [P.roomInk, 1.1, .9]);
      yield thing('stone', p, use); yield thing('unseen', hid, use);
    }
  }

  /* The casing: smooth white limestone. All of it is gone today but a few blocks at the foot. The outline of the pyramid runs along it, so its sheets have a line only at their other sides. */
  {
    const p = pile(), COURSES = courses(1), [south, north] = [false, true].map((side) => (h) => cased(h, side)), two = [[-1, south], [1, north]], bevel = .012;
    for (let k = 0; k < COURSES.length - 1; k++) for (const [s, y] of two) {
      const lo = COURSES[k], hi = COURSES[k + 1], inner = Math.max(0, wide(hi) - 3.4), l = k === COURSES.length - 2 ? [[-wide(lo), lo + .04], [wide(lo), lo + .04], [0, TOP]] : [[inner, lo + .04], [wide(lo), lo + .04], [wide(hi), hi - .04], [inner, hi - .04]].map(([n, h]) => [n * s, h]);
      if (k === COURSES.length - 2 && s > 0) continue; const loops = less([turned(l)], [lining('down', .1)]).filter((l) => size(l) > 2); p.sheet(shapes(loops), { y, t: .5, top: P.white, side: P.whiteSide, print: 0xffffff, bevel });
      for (const e of loops.flatMap(sides)) { const [n, h] = middle(e); if (Math.abs(n) < wide(h) - .3) p.pen(p.edge(e, y, bevel), [P.whiteInk, .5, .5]); } if (!k) p.front(...[HALF, inner].map((n) => n * s).sort((a, b) => b - a), y(0), P.whiteSide, bevel);
    }
    for (const [s, y] of two) p.pen(p.line(COURSES.map((h) => [s * wide(h), h]), y), [INK, 1.5, 1.7]);
    // … each of them four courses high, as one sees from near
    courses(4).slice(0, -8).forEach((h, i) => { if (i % 4) for (const [s, y] of two) if (apart([s * (wide(h) - 1.7), h], HOLLOWS.down) > 3.4) p.pen(p.line([[s * (wide(COURSES[(i >> 2) + 1]) - 3.05), h], [s * wide(h), h]], y(h) + .001), [P.whiteInk, .45, .4, FULL]); });
    yield thing('casing', p);
  }

  /* The ways in: white stone around them, as high as a wall, and in it what they are: low passages, a tall gallery, rooms. */
  {
    const ways = ['down', 'up', 'level', 'queen', 'gallery', 'door', 'ante', 'sill'], { floor, tall, foot: n0, head: n1 } = GALLERY, DOOR = 91, p = pile(), e = pile(), g = pile(), q = pile(), a = pile();
    const out = [foot, beyond, all(ways.map((k) => HOLLOWS[k])), [box(-16, -5.95, 41, 61)]].reduce(less, all(ways.map((k) => lining(k)))).map((l) => tidy(l));   // … but not where the granite stands
    // … cut into pieces for the names, each with the room it is around. The passages between them reach half a metre into those, a hair lower, so that no joint shows. The antechamber has its own from the end wall of the gallery on.
    const front = box(-7, -3.4, 40, 48.42), apiece = (by) => [box(DOOR + by, 300, -99, 99), all([wider(HOLLOWS.gallery, 2.9 - by), front])[0], box(-7, 6.9 - by, 15, 35)], [mouth, upper, queen] = apiece(0);
    const rooms = [[e, mouth], [a, front], [g, less([upper], [front])[0]], [q, queen]], edges = rooms.map(([, l]) => l), whose = (at) => rooms.find(([, l]) => has([l], at))?.[0] ?? p, owner = { queen: q, door: a, ante: a, sill: a };
    const halves = (loops) => [less(loops, [low]), within(loops, low)];   // above and below the height from which they go down
    for (const [to, shape] of [...rooms.map(([to, l]) => [to, within(out, l)]), [p, apiece(.5).reduce((rest, l) => less(rest, [l]), out)]].flatMap(([to, all]) => halves(all).map((shape) => [to, shape]))) {
      to.sheet(shapes(shape), { y: to === p ? (h) => lined(h) - .0003 : lined, t: .26, top: P.white, side: P.whiteSide, print: 0xffffff, bevel: 0 }); for (const [a, b] of shape.flatMap(sides)) if (Math.max(a[1], b[1]) < 1e-6) to.front(Math.max(a[0], b[0]), Math.min(a[0], b[0]), lined(0), P.whiteSide);
    }
    const eaves = ROOFS.slice(2).map((l) => l.map((at) => under(at, LINED + .035, LINED - .008)));   // what the roof of the Queen's Chamber hides of it
    for (const l of broken(out, [...edges, low, ...eaves])) if (!has(eaves, middle(l))) whose(middle(l)).pen(p.line(l, lined), [P.roomInk, .9, 1]);
    for (const k of ways) if (k !== 'gallery') { const l = [foot, beyond].reduce(less, [HOLLOWS[k]]); for (const [to, all] of k === 'down' ? [[e, within(l, mouth)], [p, less(l, [mouth])]] : [[owner[k] ?? p, l]]) for (const shape of halves(all)) to.sheet(shapes(shape), { y: way, t: .24, top: P.room[0], side: P.room[0], print: 0xd46a58, ink: .8, bevel: 0 }); }
    // … laid in long blocks
    for (const k of ['down', 'up', 'level', 'gallery']) {
      const deep = thick(k) - .1, l = HOLLOWS[k], [a, b] = k === 'gallery' ? [[0, floor(0)], [n0, floor(n0)]] : [l[0], l[1]], roof = k === 'gallery' ? tall : l[2][1] - l[1][1], turn = [a[1] - b[1], b[0] - a[0]].map((v) => v / hyp(b[0] - a[0], b[1] - a[1]));
      for (let n = a[0] + 1.5; n < b[0] - 1; n += 2.3 + rnd() * 1.6) for (const s of [-1, 1]) {
        const h = mix(a[1], b[1], (n - a[0]) / (b[0] - a[0])) + (s > 0 ? roof : 0), [from, to] = [.05, deep].map((d) => [n + turn[0] * s * d, h + turn[1] * s * d]);
        if (Math.min(from[1], to[1]) > .3 && Math.max(from[0], to[0]) < wide(to[1]) - 1 && ways.every((o) => o === k || Math.min(apart(from, HOLLOWS[o]), apart(to, HOLLOWS[o])) > 1.7)) whose(middle([from, to])).pen(p.line([from, to], (h) => lined(h) + .001), [P.whiteInk, .5, .4]);
      }
    }
    for (const [low, high] of [[41.25, 43], [46.8, 48.4]]) a.pen(a.line([[-3.4, low], [-3.4, high]], LINED + .001), [P.whiteInk, .5, 0]);   // … and in the light with a joint where the antechamber's begins
    yield thing('mouth', e); yield thing('ante', a);
    yield thing('way', p);
    // Where they are cut into the rock, and in the rough shaft, nothing lines them: they are red from side to side, and darker along the one from which the light comes. The shaft opens into the way down, so no line runs between those two.
    // The way down sinks onto the rock where the chamber is cut into that, so that no gap opens there when one looks from the side.
    const w = pile(), b = pile(), u = pile(), [north, south] = WELL, [bottom, roof] = DUG.down, line = [P.roomInk, .8, .9], sunk = (h, n) => mix(rock([0, -29]) + .003, dug(h), clamp((n + 1.2) / 6));
    for (const [to, lit, shade, y] of [[w, bottom, roof, sunk], [b, ...DUG.blind, dug], [u, south, north, dug]]) to.laid(lit, shade, y, DUGOUT).laid(lit.map((p, i) => between(shade[i], p, .38)), shade, (h, n) => y(h, n) + .002, { ...DUGOUT, top: P.dark });
    for (const l of [bottom, [roof[0], north.at(-1)], [south.at(-1), ...roof.slice(1)]]) w.pen(w.line(along(l), sunk), line); b.pen(b.line(along([...DUG.blind[0], ...[...DUG.blind[1]].reverse()]), dug), line); for (const l of WELL) u.pen(u.line(along(l), dug), line); yield thing('way', w, { bare: true }); yield thing('blind', b, { bare: true }); yield thing('well', u, { bare: true });
    // Its floor goes on under the rock; that has a line along its edge, so in the light the chamber needs none of its own.
    const pit = pile(); pit.sheet(plain(wider(HOLLOWS.unfinished, .6)), { y: rock([-5, -30]) - .05, t: .02, top: P.room[1], print: 0xd46a58, bevel: 0 }).pen(pit.line(HOLLOWS.unfinished, rock([-5, -30]) + .004), [P.roomInk, 0, 1], true); yield thing('pit', pit);
    // The gallery: a bench along the wall, a tall course, and over it seven that each stand a hand further in
    const tone = steps(P.room[0], P.room[1], 9), { steps: up, high } = GALLERY, course = (a, b, from = n1, to = n0) => [[from, floor(from) + a], [to, floor(to) + a], [to, floor(to) + b], [from, floor(from) + b]].map(([n, h]) => [n, Math.max(h, n < 0 ? 43 : 0)]).reverse();
    const seven = pile(); for (let i = 1; i < up.length; i++) (i < 3 ? g : seven).sheet(plain(turned(course(up[i - 1], up[i]))), { y: high(i - 1), t: .03, top: tone[i === 1 ? 3 : i - 1], side: tint(tone[Math.min(8, i)], 0xffffff, .2), print: 0xd46a58, pen: [P.roomInk, .45, i > 1 ? .35 : 0], bevel: .003 });
    for (let i = 0; i < 26; i++) { const n = 40 - i * 1.53; g.sheet(plain(turned(course(.2, .62, n - .25, n + .25))), { y: .157, t: .004, top: P.dark, print: 0x7c2526, bevel: 0 }); }
    yield thing('gallery', g); yield thing('steps', seven);
    // The Queen's Chamber, with the stepped niche in its far wall
    q.sheet(plain(HOLLOWS.queen), { y: WAY + .004, t: .02, top: P.room[1], print: 0xd46a58, pen: [P.roomInk, .5, 0], bevel: .003 });
    const niche = pile().sheet(plain(NICHE), { y: WAY + .006, t: .002, top: P.dark, print: 0x9c4038, pen: [P.roomInk, .4, .4], bevel: 0 });
    for (const l of ROOFS.slice(2)) q.sheet(plain(turned(l)), { y: LINED + .035, t: .2, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .8, .9], bevel: .008 });
    yield thing('queen', q); yield thing('niche', niche);
    // Three blocks of granite that were let down to close the way up
    const c = pile(); for (const one of PLUG) c.sheet(plain(turned(one)), { y: (h) => lined(h) - .01, t: .08, top: P.granite[1], side: P.granite[0], print: 0xc4503f, pen: [P.graniteInk, .5, .6], bevel: .005 });
    yield thing('plug', c);
    // Over the way in, behind the casing: two pairs of slabs that lean together, seen from the side, and the corridor behind them, which nothing lines but the stone it lies in
    const l = pile(), d = pile(); for (const one of SLABS) { const [[, foot], , [, head]] = one; l.sheet(plain(one), { y: (h) => mix(DEEP + .012, DEEP + .11, (h - foot) / (head - foot)), t: .2, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .8, .9], bevel: .006 }); } yield thing('slabs', l);
    d.sheet(plain(HIDDEN.map(([n, h], i) => [n, h + (i > 1 ? -.7 : .4)])), { y: DEEP - .046, t: .02, top: P.room[0], print: 0xd46a58, ink: .8, bevel: 0 }).pen(d.line(HIDDEN, DEEP), [P.roomInk, 0, 1], true); yield thing('hidden', d, { bare: true });
  }

  /* The King's Chamber, all of red granite, the five low spaces over it, and the roof that leads the weight to both sides. */
  {
    const p = pile(), r = pile(), s = pile(), c = pile(), [low, highest] = P.granite, [[from, ground], , [to, ceiling]] = HOLLOWS.king;
    s.sheet(plain(box(-14.4, -7.6, 48.9, 62.6)), { y: HEART - .03, t: .12, top: P.room[0], print: 0xd46a58, bevel: 0 });
    p.sheet(plain(HOLLOWS.king), { y: HEART - .055, t: .02, top: P.room[1], print: 0xe58a78, bevel: 0 });
    for (const [i, l] of WALLS.granite.entries()) p.sheet(plain(l), { y: HEART - (i ? 0 : .035), t: .25, top: tint(low, highest, .35 + rnd() * .3), side: low, print: 0xc4503f, pen: [P.graniteInk, .7, .8], bevel: .008 });
    for (const l of WALLS.lime) s.sheet(plain(l), { y: HEART, t: .25, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.graniteInk, .6, .7], bevel: .008 });
    for (const [i, [a, b, h0, h1]] of BEAMS.entries()) { const n = 12, top = Array.from({ length: n + 1 }, (_, i) => [mix(b, a, i / n), h1 - (i % n ? .1 + rnd() * .35 : .3)]); (i ? p : c).sheet(plain([[a, h0], [b, h0], ...top]), { y: HEART + .015, t: .2, top: tint(low, highest, .55 + rnd() * .35), side: tint(low, highest, .2), print: 0xc4503f, pen: [P.graniteInk, .9, 1], bevel: .01 }); }
    for (const l of ROOFS.slice(0, 2)) r.sheet(plain(turned(l)), { y: HEART + .05, t: .25, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .9, 1], bevel: .01 });
    // in the room: the courses of its walls, the edges of the nine beams of its ceiling, the crack near the south wall, and the coffin
    const across = (h, y, weight) => p.pen(p.line([[from, h], [to, h]], y), [P.graniteInk, ...weight]); for (let i = 1; i < 5; i++) across(mix(ground, ceiling, i / 5), HEART - .054, [.35, .3]); for (let i = 1; i < 9; i++) across(ceiling, mix(HEART - .055, HEART + .008, i / 9), [.7, 0]);
    c.pen([[-12.6, -.054], [-12.7, -.03], [-12.5, -.01], [-12.65, .008]].map(([n, y]) => [n, ceiling, y]).concat(CRACK.slice(1).map((p) => [...p, .016])).map(([n, h, y]) => c.spot([n, h], HEART + y)), [0x4a1416, 1.5, .9]);
    const t = pile().sheet(plain(COFFIN), { y: HEART - .02, t: .034, top: 0x7e3a3a, side: 0x6d2f2e, print: 0x7c2526, pen: [P.graniteInk, .7, .8], bevel: .005 });
    yield thing('king', p); yield thing('crack', c); yield thing('spaces', s); yield thing('roof', r); yield thing('coffin', t);
  }

  /* What goes through the stone unseen: the four narrow shafts, from far as thin lines and from near as wide as they are; and there only up to the casing, as they lie a little over that. */
  {
    const p = pile(), real = pile(), use = { top: P.room[0], ink: 0 };
    for (const { line, y } of SHAFTS) { const run = along(line); p.way(run, y, .56, { ...use, t: .02 }).pen(p.line(run, y), [P.roomInk, 0, 1]); real.way(run.filter(([n, h]) => wide(h) - Math.abs(n) > 3.4), y, .2, { ...use, t: .007, pen: [P.roomInk, .3] }); }
    yield thing('shaft', p, { bare: true, upto: NEAR }); yield thing('shaft', real, { bare: true, from: NEAR });
  }

  /* What moves when somebody walks in, cut in metres around the joint or the place it is put down by: he himself, the way he has gone, and what is lit for a moment. */
  {
    const play = (player, p, many) => ({ part: 'story', player, bare: true, ...(many ? crowd(p, Array(many).fill({ p: V(), size: 0 })) : p.arrays) }), [ink, gold, amber, line] = [INK, 0xffd23f, 0xe5a51e, 0x5a3d08], flat = (outer) => ({ outer, holes: [] }), lit = { top: gold, side: amber, bevel: 0 };
    const round = (x, z, r, a, b) => Array.from({ length: 7 }, (_, i) => { const w = mix(a, b, i / 6) * Math.PI; return [x + Math.cos(w) * r, z + Math.sin(w) * r]; });   // an arc, from a to b half turns
    // He is one pile: a thigh, a shin and an arm, those of his other side, his coat and his head.
    const him = new Pile(), dark = { top: ink, side: ink, ink: 1, bevel: 0 }, bright = { ...lit, pen: [line, .8, .9] }, limbs = [[[...round(0, 0, .09, 1, 2), ...round(0, LIMB, .065, 0, 1)], dark], [[...round(0, 0, .068, 1, 2), [.055, LIMB - .05], [.2, LIMB], [.21, LIMB + .07], [-.07, LIMB + .07]], dark], [[...round(0, 0, .065, 1, 2), ...round(0, .5, .055, 0, 1)], bright]];
    [...limbs, ...limbs, [[...round(-.02, .1, .19, 0, 1), ...round(0, -BACK, .13, 1, 2)], bright], [disc(0, 0, .125, 16).outer, dark]].forEach(([outer, use], i) => him.one(i).sheet(flat(outer), { y: .1, t: .2, ...use })); yield play('walker', him);
    yield play('dash', new Pile().sheet(flat([...round(-.34, 0, .2, .5, 1.5), ...round(.34, 0, .2, -.5, .5)]), { y: .03, t: .03, ...lit, pen: [line, .5, .7] }), 90);
    const tile = (long, tall) => new Pile().sheet(flat([[-long, -tall], [long, -tall], [long, tall], [-long, tall]].map((p) => p.map((v) => v / 2))), { y: .03, t: .03, ...lit });
    yield play('ledge', tile(EDGES.long, .3), 7 * EDGES.many); yield play('lamp', tile(1.04, .86), 5 * 5);
    // … the way that was cut around the granite, piece by piece, each at its own place
    const cut = pile(), y = (h) => lined(h) + .012, side = [P.roomInk, .8, .9]; AROUND.forEach((b, i) => {
      if (!i) return; const a = AROUND[i - 1], half = [a, b].map(({ low, high }) => between(low, high, .62)); cut.one(i - 1).laid([a.low, b.low], [a.high, b.high], y, DUGOUT).laid(half, [a.high, b.high], (h) => y(h) + .002, { ...DUGOUT, top: P.dark }).pen(cut.line([a.high, b.high], y), side); if (a.shut && b.shut) cut.pen(cut.line([a.low, b.low], y), side);
    });
    yield play('cut', cut);
    const crack = CRACK.map(([n, h]) => [CRACK[0][0] - n, CRACK[0][1] - h]); yield play('mark', new Pile().sheet(flat([...crack.map(([x, z]) => [x + .3, z]), ...crack.map(([x, z]) => [x - .3, z]).reverse()]), { y: .012, t: .01, ...lit }));
  }

  /* Somebody 1.7 m tall, outside and in the gallery; and printed on the page how long 50 m are, and where north is. */
  {
    const half = [[0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72]], one = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    for (const [part, them] of [['person', [[22, GALLERY.floor(22) + .15, LINED], [-9.02, 43.1, HEART - .03]]], ['visitor', [[126, .1, .012]]]]) { const p = pile(); for (const [n, h, y] of them) p.sheet(plain(turned(one.map(([x, z]) => [n + x, h + z]))), { y, t: .008, top: INK, side: INK, ink: 1, bevel: 0 }); yield thing(part, p, { player: 'folk', bare: true }); }
    if (phone) return;
    const q = pile(), [n, h] = [-130, 5], ruled = (l, w = 1.2) => q.pen(q.line(l, .002), [INK, w, w]), print = (text, place, middle) => { const [x, z] = at(place); q.sheet(printed(letters(text, x, z, .28, middle)), { y: .02, t: .008, top: INK, ink: 1, bevel: 0 }); };
    ruled([[n, h], [n - 50, h]]); for (let i = 0; i < 6; i++) ruled([[n - i * 10, h], [n - i * 10, h + (i % 5 ? 1.6 : 3)]]); print('50 m', [n - 25, h + 4], .5);
    print('N', [n, h + 17], 0); ruled([[n - 28, h + 19.6], [n - 8, h + 19.6]]); ruled([[n - 11, h + 21], [n - 8, h + 19.6], [n - 11, h + 18.2]]); yield thing('scale', q);
  }
}
