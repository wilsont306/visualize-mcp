// Cuts Khufu's pyramid, opened from top to bottom, out of sheets of stone. Runs in the worker; the plan says where everything lies, in metres.
import { Pile, V, crowd, disc, hyp, mix, random, rgb, steps, tint } from '../sheets.js';
import { letters } from '../letters.js';
import { BACK, BEAMS, BEDS, BEHIND, COFFIN, CRACK, DEEP, DUG, EDGES, GALLERY, HALF, HEART, HIDDEN, HOLLOWS, LIMB, LINED, PLUG, REACH, ROOFS, SHAFTS, SLABS, TOP, UNSEEN, WALLS, WAY, WELL, apart, at, box, courses, hides, lean, nearest, nearestOf, over, rock, sight, stone, wide } from '../plans/pyramid.js';

// One box of pigments: [low, high] of each family, and the colour its lines are drawn in.
const INK = 0x1f2f57, P = {
  stone: [0xb67c59, 0xfaefdf], stoneInk: 0x80543a, white: 0xfffdf8, whiteSide: 0xd9d6d2, whiteInk: 0x8b7a6c,
  room: [0xd1604c, 0xf9bda8], roomInk: 0x7a2323, granite: [0x9e2f31, 0xd9695a], graniteInk: 0x7a2323, dark: 0x7c2526,
  rock: [0x8791b4, 0xe3e6f0], rockInk: 0x4a5478,
};
const WALL = .055 * 255, EDGE = [P.rockInk, 1.1, 1.6], bed = (i) => .045 + i * .013;   // the line of the ground, and how black the beds of the rock are on the page

/* ---- A pile whose sheets lie where the reader sees them in the figure ---- */
class Relief extends Pile {
  constructor(sight) { super(); this.sight = sight; }
  // a place of the plan at a height, and a line drawn along such places
  spot([n, h], y) { const [x, z] = this.sight(at([n, h]), y); return [x, y, z]; }
  line(list, y) { return list.map((p) => this.spot(p, typeof y === 'function' ? y(p) : y)); }
  sheet(shapes, use) {
    const up = (l) => l.map((p) => this.sight(p, use.y)), from = this.print.length; super.sheet([shapes].flat().map(({ outer, holes }) => ({ outer: up(outer), holes: holes.map(up) })), use);
    for (let i = from; i < this.print.length; i += 4) if (this.normal[i + 1] < .1) this.print[i + 3] = WALL; return this;   // The figure has no walls: on the page they are as grey as the stone they stand before.
  }
  // The front of what stands on the ground, from one place to another, down to the rock. The figure is flat, so on the page this is part of the rock.
  front(n0, n1, y, side) { const flat = [...rgb(side), bed(0) * 255], v = [[n0, y], [n1, y], [n1, -.12], [n0, -.12]].map(([n, low]) => { const [x, , z] = this.spot([n, -.1], y); return this.put(x, low, z, 0, .1, 1, rgb(side), flat); }); this.index.push(v[0], v[1], v[2], v[0], v[2], v[3]); return this.pen(this.line([[n0, 0], [n1, 0]], y), [P.stoneInk, .6, 0]).pen([y, -.03].map((low) => { const [x, , z] = this.spot([n1, -.15], y); return [x, low, z]; }), [P.stoneInk, .5, 0]); }
}

/* ---- Outlines put together and taken from one another. A region is a list of loops, with the inside on the left hand. ---- */
const sides = (l) => l.map((a, i) => [a, l[(i + 1) % l.length]]), has = (loops, [x, y]) => { let odd = false; for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd; return odd; };
const broken = (loops, by) => { const walls = by.flatMap(sides); return loops.flatMap(sides).flatMap(([a, b]) => { const u = b[0] - a[0], v = b[1] - a[1], ts = [0, 1]; for (const [c, d] of walls) { const s = d[0] - c[0], t = d[1] - c[1], k = u * t - v * s; if (!k) continue; const p = ((c[0] - a[0]) * t - (c[1] - a[1]) * s) / k, q = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k; if (p > 0 && p < 1 && q >= 0 && q <= 1) ts.push(p); } ts.sort((p, q) => p - q); return ts.slice(1).map((t, i) => [ts[i], t]).filter(([p, q]) => q - p > 1e-9).map((e) => e.map((t) => [a[0] + u * t, a[1] + v * t])); }); };
const linked = (list) => { const key = ([x, y]) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`, next = new Map(list.map(([a, b]) => [key(a), [a, b]])), loops = []; while (next.size) { let [k] = next.keys(); const l = []; while (next.has(k)) { const [a, b] = next.get(k); next.delete(k); l.push(a); k = key(b); } if (l.length > 2) loops.push(l); } return loops; };
const middle = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ALL = box(-300, 300, -99, 99), joined = (a, b) => linked([...broken(a, b).filter((e) => !has(b, middle(e))), ...broken(b, a).filter((e) => !has(a, middle(e)))]), less = (a, b) => linked([...broken(a, b).filter((e) => !has(b, middle(e))), ...broken(b, a).filter((e) => has(a, middle(e))).map(([p, q]) => [q, p])]);
const all = (list) => list.map((l) => [l]).reduce(joined), within = (a, l) => less(a, less([ALL], [l]));   // `within`: what of a region lies in an outline
// … without the corners that are nearer to the one before than `least`: those two become one, halfway
const tidy = (l, least = .31) => { const i = l.findIndex((a, i) => { const b = l[(i + 1) % l.length]; return hyp(a[0] - b[0], a[1] - b[1]) < least; }); if (i < 0) return l; const j = (i + 1) % l.length, one = middle([l[i], l[j]]); return tidy(l.map((p, k) => (k === i ? one : p)).filter((_, k) => k !== j), least); };
const GLASS = .8;   // Over all that stands: from there a line of the page is seen whole, as if nothing stood before it
// The white stone around the ways, as thick as this. That of the way up ends where the way down passes it.
const thick = (k) => (k === 'gallery' ? 1.9 : 1.6), lining = (k, thinner = 0) => { const l = wider(HOLLOWS[k], thick(k) - thinner); return k === 'up' ? less([l], [box(76.55, 200, -99, 99)])[0] : l; };
const NEAR = 140;   // from how many pixels to a unit the stones are drawn in their real size
const size = (l) => sides(l).reduce((s, [a, b]) => s + a[0] * b[1] - b[0] * a[1], 0) / 2;
// an outline moved outwards
const wider = (l, by) => { const e = sides(l).map(([a, b]) => { const x = b[1] - a[1], y = a[0] - b[0], d = hyp(x, y); return [x / d, y / d]; }); return l.map(([x, y], i) => { const a = e[(i + l.length - 1) % l.length], b = e[i], k = by / Math.max(.4, 1 + a[0] * b[0] + a[1] * b[1]); return [x + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k]; }); };
// … and as the shapes that sheets are cut to
const shapes = (loops, to = at, least = .02) => { const inn = loops.filter((l) => size(l) < -least); return loops.filter((l) => size(l) > least).map((outer) => ({ outer: outer.map(to), holes: inn.filter((h) => has([outer], h[0])).map((h) => h.map(to)) })); }, plain = (l) => ({ outer: l.map(at), holes: [] }), turned = (l) => (size(l) > 0 ? l : [...l].reverse());

// A strip along points [n, h, y], `half` metres to each side, that goes up and down with them, and a pen line along both its edges, or a `thin` one along its middle.
function strip(p, line, half, { top, side = tint(top, 0x000000, .25), print = top, ink, pen, deep = .04, thin }) {
  const edge = line.map(([n, h, y], i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], d = hyp(b[0] - a[0], b[1] - a[1]), u = (b[1] - a[1]) / d * half, v = (b[0] - a[0]) / d * half; return [[n - u, h + v], [n + u, h - v]].map((q) => p.spot(q, y)); }), flat = [...rgb(print), (ink ?? .5) * 255];
  const wall = (a, b) => [a, b, ...[b, a].map(([x, y, z]) => [x, y - deep, z]), side, .1], last = edge.at(-1);
  for (const [a, b, c, d, colour, up] of [wall(...edge[0]), wall(...last), ...edge.slice(1).flatMap((e, i) => [[edge[i][0], e[0], e[1], edge[i][1], top, 1], wall(edge[i][0], e[0]), wall(edge[i][1], e[1])])]) { const v = [a, b, c, d].map(([x, y, z]) => p.put(x, y, z, 0, up, up < 1 ? 1 : 0, rgb(colour), flat)); p.index.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
  if (thin) p.pen(line.map((q) => p.spot(q, q[2])), thin); else for (const k of [0, 1]) p.pen(edge.map((e) => e[k]), pen); return p;
}
const along = (line, long = 1) => line.flatMap((b, i) => { if (!i) return [b]; const a = line[i - 1], n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / long); return Array.from({ length: n }, (_, k) => [mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n)]); });

export function* parts(phone) {
  const eyed = sight(phone), pile = () => new Relief(eyed), thing = (part, p, use) => ({ part, ...p.arrays, ...use }), rnd = random(5);

  const foot = [box(-200, 200, -60, 0)], beyond = [[[HALF - .4, 0], [200, 0], [200, TOP], [-.4, TOP]]];   // what lies in the rock, and what lies outside in the north

  const cracks = [];   // those in the first bed of the rock, for all that stands over it to draw on the page

  /* The rock, in beds that go down step by step, with the ways cut into it. */
  {
    const p = pile(), tone = steps(P.rock[1], P.rock[0], BEDS.length + 1), dug = [HOLLOWS.down, HOLLOWS.low, HOLLOWS.unfinished, HOLLOWS.blind];
    BEDS.forEach((b, i) => {
      const line = ({ h, wave }) => Array.from({ length: 81 }, (_, k) => { const n = 160 - k * 4; return [n, h + wave(n)]; }), under = BEDS[i + 1] ?? { h: -60, wave: () => 0 };
      p.sheet(shapes(less([[...line(b), ...line(under).reverse()]], [HOLLOWS.unfinished])), { y: b.y, t: .1, top: tone[i], side: tint(tone[i], 0xffffff, .55), print: tint(tone[i], 0xffffff, .4), ink: bed(i), pen: [P.rockInk, .6], bevel: .008 });
    });
    for (const n of REACH) p.pen(p.line([[n, 0], [Math.sign(n) * (HALF - 14), 0]], .003), EDGE);
    // … with cracks in it. Those of the first bed run on under the pyramid, where on the page its front stands over them.
    BEDS.forEach((b, i) => { const under = BEDS[i + 1]; if (under) for (let n = 142 - rnd() * 12; n > -130; n -= 9 + rnd() * 16) { const top = b.h + b.wave(n), low = under.h + under.wave(n) + .1, on = Array.from({ length: 4 }, (_, k) => [n + (k ? (rnd() - .5) * 1.6 : 0) + k * .4, mix(top, low, k / 3)]); if (Math.min(...dug.map((l) => apart(on[1], l))) < 3) continue; p.pen(p.line(on, b.y + .001), [P.rockInk, .45, i ? .4 : 0]); if (!i) cracks.push(on); } });
    yield thing('rock', p);
  }

  /* The core: rough blocks in courses. Towards the rooms they are taken away, step by step. From near one sees them in their real size. */
  {
    const tone = steps(P.stone[1], P.stone[0], 9), rooms = all([...['down', 'up', 'level', 'queen', 'gallery', 'ante'].map((k) => lining(k, .1)), box(-16.1, -6, 41.7, 61.3)]), rim = [...rooms, wider(BEHIND, -.1)], under = [...rooms.map((l) => l.map(([n, h]) => [n, h - .8 * hides(phone, LINED - .02)])), HIDDEN], toRim = nearestOf(rim), toUnder = nearestOf(under);   // … and where the rooms stand before the stone, which ends behind them
    yield thing('stone', pile().sheet(plain([[6 - HALF, .4], [HALF - 6, .4], [0, TOP - 8]]), { y: .01, t: .03, top: 0x8d6248, print: 0xd9bda0, bevel: 0 }));
    for (const [fine, use] of [[1, { upto: NEAR }], [4, { from: NEAR }]]) {
      const p = pile(), hid = pile(), lines = courses(1), all = courses(fine), over = use.upto ? GLASS : .02; for (const l of cracks) p.pen(p.line(l, over), [P.rockInk, 0, .4]); p.pen(p.line([[HALF, 0], [-HALF, 0]], over), [INK, 0, EDGE[2]]);
      for (let k = 0; k < all.length - 1; k++) {
        const lo = all[k], hi = all[k + 1], from = k / fine | 0; if (from > lines.length - 3) continue;
        const reach = wide(lines[from + 1]) - 3.5, tall = hi - lo; let n = -reach;
        while (n < reach - .1) {
          let m = n + tall * (1.25 + rnd() * 1.1); if (reach - m < tall) m = reach; const q = [(n + m) / 2, (lo + hi) / 2], [y, down] = stone(q), half = hyp(m - n, tall) / 2, touched = toRim(q, half) < half, hidden = toUnder(q, half) < half, c = fine > 1 ? 0 : .08 + rnd() * .16, g = fine > 1 ? .02 : .05;
          const raw = c ? [[n + g + c, lo + g], [m - g - c, lo + g], [m - g, lo + g + c], [m - g, hi - g - c], [m - g - c, hi - g], [n + g + c, hi - g], [n + g, hi - g - c], [n + g, lo + g + c]] : box(n + g, m - g, lo + g, hi - g);
          const t = tint(tone[Math.min(6, down * 2)], tone[Math.min(8, down * 2 + 2)], rnd() * (fine > 1 ? .6 : .35)), up = y + (rnd() - .5) * (fine > 1 ? .009 : .014);
          const loops = touched ? less([raw], rim) : [raw], flat = use.upto ? 0 : .34;
          const kept = hidden ? less(loops, under) : loops, to = has([UNSEEN], q) ? hid : p; to.sheet(shapes(kept), { y: up, t: k < fine ? y + .02 : .1, top: t, side: tint(t, P.stone[0], .55), print: tint(t, 0xffffff, .35), ink: .03 + rnd() * .06, pen: [P.stoneInk, .38, flat], bevel: c ? .007 : 0 });
          if (!flat) for (const l of loops) to.pen(p.line(l, GLASS), [P.stoneInk, 0, .34], true);
          if (tall > 1.2) for (const [a, b, over] of [[[n + g, lo + g], [m - g, lo + g], [q[0], lo - .5]], [[n + g, lo + g], [n + g, hi - g], [n - .5, q[1]]], [[m - g, lo + g], [m - g, hi - g], [m + .5, q[1]]]]) if (over[1] > 0 && stone(over)[1] > down) to.pen(p.line([a, b], up), [P.stoneInk, 1.1, 0]);
          if (!k) for (const [a, b] of touched || hidden ? kept.flatMap(sides).filter(([a, b]) => a[1] < lo + g + .01 && b[1] < lo + g + .01) : [[[n], [m]]]) p.front(a[0], b[0], up, tint(t, P.stone[0], .55));
          n = m;
        }
      }
      yield thing('stone', p, use); yield thing('unseen', hid, use);   // the stones that one sees where the hidden space is: nobody knows its shape, so it is only a ring around them
    }
  }

  /* The casing: smooth white limestone, as high as the core beside it. All of it is gone today but a few blocks at the foot. */
  {
    const p = pile(), COURSES = courses(1), out = (h, s) => stone([s * (wide(h) - 2), h])[0] + .02;
    for (let k = 0; k < COURSES.length - 1; k++) for (const s of [-1, 1]) {
      const lo = COURSES[k], hi = COURSES[k + 1], inner = Math.max(0, wide(hi) - 3.4), l = k === COURSES.length - 2 ? [[-wide(lo), lo], [wide(lo), lo], [0, TOP]] : [[inner, lo + .04], [wide(lo), lo + .04], [wide(hi), hi - .04], [inner, hi - .04]].map(([n, h]) => [n * s, h]);
      if (k === COURSES.length - 2 && s > 0) continue; const loops = less([turned(l)], [lining('down', -.1)]).filter((l) => size(l) > 4); p.sheet(shapes(loops), { y: out((lo + hi) / 2, s), t: .5, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.whiteInk, .5, .5], bevel: .012 }); if (!k) p.front(...[HALF, inner].map((n) => n * s).sort((a, b) => b - a), out(0, s), P.whiteSide);
    }
    for (const s of [-1, 1]) p.pen(COURSES.slice(0, -1).flatMap((lo, i) => { const hi = i === COURSES.length - 2 ? TOP : COURSES[i + 1]; return p.line([[s * wide(lo), lo], [s * wide(hi), hi]], out((lo + hi) / 2, s)); }), [INK, 1.5, 1.7]);   // one line, up the steps too
    // … each of them four courses high, as one sees from near
    const near = pile(), fine = courses(4); fine.slice(0, -8).forEach((h, i) => { if (i % 4) for (const s of [-1, 1]) if (apart([s * (wide(h) - 1.7), h], HOLLOWS.down) > 3.4) near.pen(near.line([[s * (wide(COURSES[(i >> 2) + 1]) - 3.4), h], [s * wide(h), h]], out((COURSES[i >> 2] + COURSES[(i >> 2) + 1]) / 2, s) + .001), [P.whiteInk, .45, .4]); });
    yield thing('casing', p); yield thing('casing', near, { from: NEAR });
  }

  /* The ways in: white stone around them, as high as a wall, and in it what they are: low passages, a tall gallery, rooms. */
  {
    const ways = ['down', 'up', 'level', 'queen', 'gallery', 'door', 'ante', 'sill'], { floor, tall, foot: n0, head: n1 } = GALLERY, DOOR = 91, p = pile(), e = pile(), g = pile(), q = pile();
    const out = less(less(less(less(all(ways.map((k) => lining(k))), foot), beyond), all(ways.map((k) => HOLLOWS[k]))), [box(-16, -5.95, 41, 61)]).map((l) => tidy(l));
    // … cut into pieces for the names, each with the room it is around. The passages between them reach half a metre into those, so that no joint shows.
    const apiece = (by) => [box(DOOR + by, 300, -99, 99), wider(HOLLOWS.gallery, 2.9 - by), box(-7, 6.9 - by, 15, 35)], edges = apiece(0), rooms = [e, g, q].map((to, i) => [to, edges[i]]), whose = (at) => rooms.find(([, l]) => has([l], at))?.[0] ?? p;
    for (const [to, shape] of [...rooms.map(([to, l]) => [to, within(out, l)]), [p, apiece(.5).reduce((rest, l) => less(rest, [l]), out)]]) {
      to.sheet(shapes(shape), { y: LINED, t: .26, top: P.white, side: P.whiteSide, print: 0xffffff, bevel: .008 }); const low = shape.flat().filter(([, h]) => Math.abs(h) < 1e-6).map(([n]) => n); if (low.length) to.front(Math.max(...low), Math.min(...low), LINED, P.whiteSide);
    }
    for (const l of broken(out, edges)) whose(middle(l)).pen(p.line(l, LINED - .008), [P.roomInk, .9, 1]);
    for (const k of ways) if (k !== 'gallery') { const l = less(less([HOLLOWS[k]], foot), beyond); for (const [to, shape] of k === 'down' ? [[e, within(l, edges[0])], [p, less(l, [edges[0]])]] : [[k === 'queen' ? q : p, l]]) to.sheet(shapes(shape), { y: WAY, t: .24, top: P.room[0], side: P.room[0], print: 0xd46a58, ink: .8, bevel: 0 }); }
    // … laid in long blocks
    for (const k of ['down', 'up', 'level', 'gallery']) { const out = thick(k), l = HOLLOWS[k], [a, b] = k === 'gallery' ? [[0, 42.08], [41.31, 21.67]] : [l[0], l[1]], roof = k === 'gallery' ? tall : l[2][1] - l[1][1], turn = [a[1] - b[1], b[0] - a[0]].map((v) => v / hyp(b[0] - a[0], b[1] - a[1])), cos = turn[1]; for (let i = 1, n = a[0] + 1.5; n < b[0] - 1; n += 2.3 + rnd() * 1.6, i++) for (const [h, s] of [[mix(a[1], b[1], (n - a[0]) / (b[0] - a[0])), -1], [mix(a[1], b[1], (n - a[0]) / (b[0] - a[0])) + roof, 1]]) {
      const from = [n + turn[0] * s * .05, h + turn[1] * s * .05], to = [n + turn[0] * s * (out - .1), h + turn[1] * s * (out - .1)]; if (Math.min(from[1], to[1]) > .3 && Math.max(from[0], to[0]) < wide(to[1]) - 1 && ways.every((o) => o === k || Math.min(apart(from, HOLLOWS[o]), apart(to, HOLLOWS[o])) > 1.7)) whose(middle([from, to])).pen(p.line([from, to], LINED + .001), [P.whiteInk, .5, .4]); } }
    yield thing('mouth', e);
    yield thing('way', p);
    // Where they are cut into the rock, and in the rough shaft, nothing lines them.
    const front = (n) => Math.max(LINED, ...[-3, 0, 3].map((d) => stone([n + d, 1])[0])) + .012, lies = (line) => { const y = line.map(([n, h]) => (h > .4 ? Math.max(...[-1.5, 0, 1.5].map((d) => stone([n + d, h])[0])) + .012 : Math.max(rock([n, h]), rock([n, Math.min(0, h + 1.2)]), front(n) + .055 * Math.min(0, h)))), top = y.map((_, i) => Math.max(...y.slice(Math.max(0, i - 2), i + 3))); return line.map(([n, h], i) => { const l = h < .4 ? top.slice(Math.max(0, i - 2), i + 3) : [top[i]]; return [n, h, l.reduce((a, b) => a + b) / l.length + .006]; }); }, w = pile(), u = pile();
    // … cut into the rock, so that their upper edge throws a shadow into them
    const dug = (p, line, half) => { strip(p, line, half, { top: P.room[0], print: 0xd46a58, ink: .7, deep: .004, pen: [P.roomInk, .8, .9] }); strip(p, line.map(([n, h, y], i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], d = hyp(b[0] - a[0], b[1] - a[1]), s = half * .62; return [n - (b[1] - a[1]) / d * s, h + (b[0] - a[0]) / d * s, y + .002]; }), half * .38, { top: P.dark, print: 0xd46a58, ink: .7, deep: .002, pen: [P.roomInk, 0] }); };
    dug(w, lies(along(DUG.down)), .65); dug(w, DUG.blind.map(([n, h]) => [n, h, rock([-5, -28]) + .012]), .4); yield thing('way', w, { bare: true }); dug(u, lies(along(WELL)), .4); yield thing('well', u, { bare: true });
    const pit = pile(); pit.sheet(plain(HOLLOWS.unfinished), { y: rock([-5, -30]) - .05, t: .02, top: P.room[1], print: 0xd46a58, bevel: 0 }).pen(pit.line(HOLLOWS.unfinished, rock([-5, -30]) + .004), [P.roomInk, .8, 1], true); yield thing('pit', pit);
    // The gallery: a bench along the wall, a tall course, and over it seven that each stand a hand further in
    const tone = steps(P.room[0], P.room[1], 9), { steps: up, high } = GALLERY, course = (a, b, from = n1, to = n0) => [[from, floor(from) + a], [to, floor(to) + a], [to, floor(to) + b], [from, floor(from) + b]].map(([n, h]) => [n, Math.max(h, n < 0 ? 43 : 0)]).reverse();
    const seven = pile(); for (let i = 1; i < up.length; i++) (i < 3 ? g : seven).sheet(plain(turned(course(up[i - 1], up[i]))), { y: high(i - 1), t: .03, top: tone[i === 1 ? 3 : i - 1], side: tint(tone[Math.min(8, i)], 0xffffff, .2), print: 0xd46a58, pen: [P.roomInk, .45, i > 1 ? .35 : 0], bevel: .003 });
    for (let i = 0; i < 26; i++) { const n = 40 - i * 1.53; g.sheet(plain(turned(course(.2, .62, n - .25, n + .25))), { y: .157, t: .004, top: P.dark, print: 0x7c2526, bevel: 0 }); }
    yield thing('gallery', g); yield thing('steps', seven);
    // The Queen's Chamber, with the stepped niche in its far wall
    q.sheet(plain(HOLLOWS.queen), { y: WAY + .004, t: .02, top: P.room[1], print: 0xd46a58, pen: [P.roomInk, .5, 0], bevel: .003 });
    const niche = pile().sheet(plain([[-1.4, 21.19], [.2, 21.19], [.2, 22.9], [.06, 22.9], [.06, 23.6], [-.07, 23.6], [-.07, 24.3], [-.2, 24.3], [-.2, 25], [-.33, 25], [-.33, 25.86], [-.87, 25.86], [-.87, 25], [-1, 25], [-1, 24.3], [-1.13, 24.3], [-1.13, 23.6], [-1.26, 23.6], [-1.26, 22.9], [-1.4, 22.9]].map(([n, h]) => [n - .03, h])), { y: WAY + .006, t: .002, top: P.dark, print: 0x9c4038, pen: [P.roomInk, .4, .4], bevel: 0 });
    for (const l of ROOFS.slice(2)) q.sheet(plain(turned(l)), { y: LINED + .035, t: .2, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .8, .9], bevel: .008 });
    yield thing('queen', q); yield thing('niche', niche);
    // Three blocks of granite that were let down to close the way up
    const c = pile(), long = (PLUG[0] - PLUG[1]) / 3; for (let i = 0; i < 3; i++) { const b = PLUG[0] - i * long, a = b - long + .08, f = (n) => mix(4.4, 21.67, (76.62 - n) / 35.31); c.sheet(plain(turned([[a, f(a)], [b, f(b)], [b, f(b) + 1.3], [a, f(a) + 1.3]])), { y: LINED - .01, t: .08, top: P.granite[1], side: P.granite[0], print: 0xc4503f, pen: [P.graniteInk, .5, .6], bevel: .005 }); }
    yield thing('plug', c);
    // Over the way in, behind the casing: two pairs of slabs that lean together, seen from the side, and the corridor behind them, which nothing lines but the stone it lies in
    const l = pile(), d = pile(); for (const one of SLABS) l.sheet(plain(one), { y: DEEP + .03, t: .2, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .8, .9], bevel: .006 }); yield thing('slabs', l);
    d.sheet(plain(HIDDEN.map(([n, h], i) => [n, h - (i > 1 ? .7 : 0)])), { y: DEEP - .046, t: .02, top: P.room[0], print: 0xd46a58, ink: .8, bevel: 0 }).pen(d.line(HIDDEN, DEEP), [P.roomInk, 0, 1], true); yield thing('hidden', d, { bare: true });
  }

  /* The King's Chamber, all of red granite, the five low spaces over it, and the roof that leads the weight to both sides. */
  {
    const p = pile(), r = pile(), s = pile(), c = pile(), [low, highest] = P.granite;
    s.sheet(plain(box(-14.4, -7.6, 48.9, 62.6)), { y: HEART - .03, t: .12, top: P.room[0], print: 0xd46a58, bevel: 0 });
    p.sheet(plain(HOLLOWS.king), { y: HEART - .055, t: .02, top: P.room[1], print: 0xe58a78, bevel: 0 });
    for (const [i, l] of WALLS.granite.entries()) p.sheet(plain(l), { y: HEART - (i ? 0 : .035), t: .25, top: tint(low, highest, .35 + rnd() * .3), side: low, print: 0xc4503f, pen: [P.graniteInk, .7, .8], bevel: .008 });
    for (const l of WALLS.lime) s.sheet(plain(l), { y: HEART, t: .25, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.graniteInk, .6, .7], bevel: .008 });
    for (const [i, [a, b, h0, h1]] of BEAMS.entries()) { const n = 12, top = Array.from({ length: n + 1 }, (_, i) => [mix(b, a, i / n), h1 - (i % n ? .1 + rnd() * .35 : .3)]); (i ? p : c).sheet(plain([[a, h0], [b, h0], ...top]), { y: HEART + .015, t: .2, top: tint(low, highest, .55 + rnd() * .35), side: tint(low, highest, .2), print: 0xc4503f, pen: [P.graniteInk, .9, 1], bevel: .01 }); }
    for (const l of ROOFS.slice(0, 2)) r.sheet(plain(turned(l)), { y: HEART + .05, t: .25, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .9, 1], bevel: .01 });
    // in the room: the courses of its walls, the edges of the nine beams of its ceiling, the crack near the south wall, and the coffin
    for (let i = 1; i < 5; i++) p.pen(p.line([[-13.63, 43 + i * 1.168], [-8.4, 43 + i * 1.168]], HEART - .054), [P.graniteInk, .35, .3]); for (let i = 1; i < 9; i++) p.pen(p.line([[-13.63, 48.84], [-8.4, 48.84]], mix(HEART - .055, HEART + .008, i / 9)), [P.graniteInk, .7, 0]);
    c.pen([[-12.6, 48.84, -.054], [-12.7, 48.84, -.03], [-12.5, 48.84, -.01], [-12.65, 48.84, .008], ...CRACK.slice(1).map((p) => [...p, .016])].map(([n, h, y]) => c.spot([n, h], HEART + y)), [0x4a1416, 1.5, .9]);
    const [head, end] = COFFIN, t = pile().sheet(plain([[end, 43], [head, 43], [head, 43.95], [head - .28, 44.05], [end, 44.05]]), { y: HEART - .02, t: .034, top: 0x7e3a3a, side: 0x6d2f2e, print: 0x7c2526, pen: [P.graniteInk, .7, .8], bevel: .005 });
    yield thing('king', p); yield thing('crack', c); yield thing('spaces', s); yield thing('roof', r); yield thing('coffin', t);
  }

  /* What goes through the stone unseen: the four narrow shafts, and the space that nobody has reached. */
  {
    const p = pile(), real = pile();
    // … each as straight as it is, over the steps in the stone; where it goes past the gallery it is left out
    for (const [room, two] of Object.entries(SHAFTS)) for (const l of two) {
      const line = along(l).filter((q) => nearest(q) > (room === 'king' ? .1 : 1.6) || q[1] > 62), n = line.length - 1, low = LINED + .01, up = lean(line[n][1]) - low, lift = Math.max(0, ...line.map((q, i) => over(q) - low - up * i / n)), runs = [[]];
      line.forEach((q, i) => { if (apart(q, HOLLOWS.gallery) > 2.6) runs.at(-1).push([...q, low + up * i / n + lift * Math.min(1, i / 9)]); else if (runs.at(-1).length) runs.push([]); });
      for (const run of runs) if (run.length > 1) for (const [to, half, use] of [[p, .28, { thin: [P.roomInk, 0, 1] }], [real, .1, { pen: [P.roomInk, .3] }]]) strip(to, run, half, { top: P.room[0], ink: 0, deep: half * .068, ...use });
    }
    // … from near in their real width, from far as thin lines
    yield thing('shaft', p, { bare: true, upto: NEAR }); yield thing('shaft', real, { bare: true, from: NEAR });
    const o = pile(), y = Math.max(...UNSEEN.map(over)); for (let i = 0; i < 56; i += 2) o.pen(o.line([UNSEEN[i], UNSEEN[i + 1]], y), [P.roomInk, 1.1, .9]); yield thing('unseen', o);
  }

  /* What moves when somebody walks in, cut in metres around the joint or the place it is put down by: he himself, the way he has gone, and what is lit for a moment. */
  {
    const play = (player, p, many) => ({ part: 'story', player, bare: true, ...(many ? crowd(p, Array(many).fill({ p: V(), size: 0 })) : p.arrays) }), [ink, gold, amber, line] = [INK, 0xffd23f, 0xe5a51e, 0x5a3d08], flat = (outer) => ({ outer, holes: [] }), lit = { top: gold, side: amber, bevel: 0 };
    const round = (x, z, r, a, b) => Array.from({ length: 7 }, (_, i) => { const w = mix(a, b, i / 6) * Math.PI; return [x + Math.cos(w) * r, z + Math.sin(w) * r]; }), piece = (outer, use) => new Pile().sheet(flat(outer), { y: .1, t: .2, top: ink, side: ink, ink: 1, bevel: 0, ...use });   // `round`: an arc, from a to b half turns
    yield play('thigh', piece([...round(0, 0, .09, 1, 2), ...round(0, LIMB, .065, 0, 1)]), 2);
    yield play('shin', piece([...round(0, 0, .068, 1, 2), [.055, LIMB - .05], [.2, LIMB], [.21, LIMB + .07], [-.07, LIMB + .07]]), 2);
    yield play('head', piece(disc(0, 0, .125, 16).outer), 1);
    yield play('coat', piece([...round(-.02, .1, .19, 0, 1), ...round(0, -BACK, .13, 1, 2)], { ...lit, pen: [line, .8, .9] }), 1);
    yield play('arm', piece([...round(0, 0, .065, 1, 2), ...round(0, .5, .055, 0, 1)], { ...lit, pen: [line, .7, .8] }), 2);
    yield play('dash', new Pile().sheet(flat([...round(-.34, 0, .2, .5, 1.5), ...round(.34, 0, .2, -.5, .5)]), { y: .03, t: .03, ...lit, pen: [line, .5, .7] }), 90);
    const tile = (long, tall) => new Pile().sheet(flat([[-long, -tall], [long, -tall], [long, tall], [-long, tall]].map((p) => p.map((v) => v / 2))), { y: .03, t: .03, ...lit });
    yield play('ledge', tile(EDGES.long, .3), 7 * EDGES.many); yield play('lamp', tile(1.04, .86), 5 * 5);
    const crack = CRACK.map(([n, h]) => [CRACK[0][0] - n, CRACK[0][1] - h]); yield play('mark', new Pile().sheet(flat([...crack.map(([x, z]) => [x + .3, z]), ...crack.map(([x, z]) => [x - .3, z]).reverse()]), { y: .012, t: .01, ...lit }));
  }

  /* Somebody 1.7 m tall, outside and in the gallery; and printed on the page how long 50 m are, and where north is. */
  {
    const half = [[0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72]], one = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    for (const [part, all] of [['person', [[22, GALLERY.floor(22) + .15, LINED], [-9.02, 43.1, HEART - .03]]], ['visitor', [[126, .1, .012]]]]) { const p = pile(); for (const [n, h, y] of all) p.sheet(plain(turned(one.map(([x, z]) => [n + x, h + z]))), { y, t: .008, top: INK, side: INK, ink: 1, bevel: 0 }); yield thing(part, p, { player: 'folk', bare: true }); }
    if (phone) return;
    const q = pile(), [n, h] = [-130, 5], ruled = (l, w = 1.2) => q.pen(q.line(l, .002), [INK, w, w]), print = (text, place, middle) => { const [x, z] = at(place); q.sheet(shapes(letters(text, x, z, .28, middle), (p) => p, 1e-4), { y: .02, t: .008, top: INK, ink: 1, bevel: 0 }); };
    ruled([[n, h], [n - 50, h]]); for (let i = 0; i < 6; i++) ruled([[n - i * 10, h], [n - i * 10, h + (i % 5 ? 1.6 : 3)]]); print('50 m', [n - 25, h + 4], .5);
    print('N', [n, h + 17], 0); ruled([[n - 28, h + 19.6], [n - 8, h + 19.6]]); ruled([[n - 11, h + 21], [n - 8, h + 19.6], [n - 11, h + 18.2]]); yield thing('scale', q);
  }
}
