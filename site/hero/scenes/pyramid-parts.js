// Cuts Khufu's pyramid, opened from top to bottom, out of sheets of stone. Runs in the worker; the plan says where everything lies, in metres.
import { Pile, hyp, mix, random, rgb, steps, tint } from '../sheets.js';
import { BEAMS, BEDS, GALLERY, HALF, HEART, HOLLOWS, LINED, ROOFS, SHAFTS, TOP, UNSEEN, WALLS, WAY, WELL, apart, at, box, courses, lean, nearest, rock, stone, wide } from '../plans/pyramid.js';

// One box of pigments: [low, high] of each family, and the colour its lines are drawn in.
const INK = 0x1f2f57, P = {
  stone: [0xb67c59, 0xfaefdf], stoneInk: 0x80543a, white: 0xfffdf8, whiteSide: 0xd9d6d2, whiteInk: 0x8b7a6c,
  room: [0xd1604c, 0xf9bda8], roomInk: 0x7a2323, granite: [0x9e2f31, 0xd9695a], graniteInk: 0x7a2323, dark: 0x7c2526,
  rock: [0x8791b4, 0xe3e6f0], rockInk: 0x4a5478,
};

/* ---- Outlines put together and taken from one another. A region is a list of loops, with the inside on the left hand. ---- */
const sides = (l) => l.map((a, i) => [a, l[(i + 1) % l.length]]), has = (loops, [x, y]) => { let odd = false; for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd; return odd; };
const broken = (loops, by) => { const walls = by.flatMap(sides); return loops.flatMap(sides).flatMap(([a, b]) => { const u = b[0] - a[0], v = b[1] - a[1], ts = [0, 1]; for (const [c, d] of walls) { const s = d[0] - c[0], t = d[1] - c[1], k = u * t - v * s; if (!k) continue; const p = ((c[0] - a[0]) * t - (c[1] - a[1]) * s) / k, q = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k; if (p > 0 && p < 1 && q >= 0 && q <= 1) ts.push(p); } ts.sort((p, q) => p - q); return ts.slice(1).map((t, i) => [ts[i], t]).filter(([p, q]) => q - p > 1e-9).map((e) => e.map((t) => [a[0] + u * t, a[1] + v * t])); }); };
const linked = (list) => { const key = ([x, y]) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`, next = new Map(list.map(([a, b]) => [key(a), [a, b]])), loops = []; while (next.size) { let [k] = next.keys(); const l = []; while (next.has(k)) { const [a, b] = next.get(k); next.delete(k); l.push(a); k = key(b); } if (l.length > 2) loops.push(l); } return loops; };
const middle = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], joined = (a, b) => linked([...broken(a, b).filter((e) => !has(b, middle(e))), ...broken(b, a).filter((e) => !has(a, middle(e)))]), less = (a, b) => linked([...broken(a, b).filter((e) => !has(b, middle(e))), ...broken(b, a).filter((e) => has(a, middle(e))).map(([p, q]) => [q, p])]);
const all = (list) => list.map((l) => [l]).reduce(joined);
const NEAR = 140, HIGH = courses(1)[34];   // from how many pixels to a unit the stones are drawn in their real size, and up to what height
const size = (l) => sides(l).reduce((s, [a, b]) => s + a[0] * b[1] - b[0] * a[1], 0) / 2;
// an outline moved outwards
const wider = (l, by) => { const e = sides(l).map(([a, b]) => { const x = b[1] - a[1], y = a[0] - b[0], d = hyp(x, y); return [x / d, y / d]; }); return l.map(([x, y], i) => { const a = e[(i + l.length - 1) % l.length], b = e[i], k = by / Math.max(.4, 1 + a[0] * b[0] + a[1] * b[1]); return [x + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k]; }); };
// … and as the shapes that sheets are cut to
const shapes = (loops) => { const inn = loops.filter((l) => size(l) < -.02); return loops.filter((l) => size(l) > .02).map((outer) => ({ outer: outer.map(at), holes: inn.filter((h) => has([outer], h[0])).map((h) => h.map(at)) })); }, plain = (l) => ({ outer: l.map(at), holes: [] }), turned = (l) => (size(l) > 0 ? l : [...l].reverse());

// A strip along points [n, h, y], `half` metres to each side, that goes up and down with them, and a pen line along both its edges.
function strip(p, line, half, { top, side = tint(top, 0x000000, .25), print = top, ink, pen, deep = .04 }) {
  const edge = line.map(([n, h, y], i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], d = hyp(b[0] - a[0], b[1] - a[1]), u = (b[1] - a[1]) / d * half, v = (b[0] - a[0]) / d * half; return [[n - u, h + v], [n + u, h - v]].map((q) => { const [x, z] = at(q); return [x, y, z]; }); }), flat = [...rgb(print), (ink ?? .5) * 255];
  const wall = (a, b) => [a, b, ...[b, a].map(([x, y, z]) => [x, y - deep, z]), side, .1], last = edge.at(-1);
  for (const [a, b, c, d, colour, up] of [wall(...edge[0]), wall(...last), ...edge.slice(1).flatMap((e, i) => [[edge[i][0], e[0], e[1], edge[i][1], top, 1], wall(edge[i][0], e[0]), wall(edge[i][1], e[1])])]) { const v = [a, b, c, d].map(([x, y, z]) => p.put(x, y, z, 0, up, up < 1 ? 1 : 0, rgb(colour), flat)); p.index.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
  for (const k of [0, 1]) p.pen(edge.map((e) => e[k]), pen); return p;
}
const along = (line, long = 1) => line.flatMap((b, i) => { if (!i) return [b]; const a = line[i - 1], n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / long); return Array.from({ length: n }, (_, k) => [mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n)]); });

export function* parts(phone) {
  const pile = () => new Pile(), thing = (part, p, use) => ({ part, ...p.arrays, ...use }), rnd = random(5);
  const high = (line, y) => line.map((p) => { const [x, z] = at(p); return [x, typeof y === 'function' ? y(p) : y, z]; });

  const foot = [box(-200, 200, -60, 0)], beyond = [[[HALF - .4, 0], [200, 0], [200, TOP], [-.4, TOP]]];   // what lies in the rock, and what lies outside in the north

  /* The rock, in beds that go down step by step, with the ways cut into it. */
  {
    const p = pile(), tone = steps(P.rock[1], P.rock[0], BEDS.length + 1), dug = [HOLLOWS.down, HOLLOWS.low, HOLLOWS.unfinished, HOLLOWS.blind];
    BEDS.forEach((b, i) => {
      const line = ({ h, wave }) => Array.from({ length: 81 }, (_, k) => { const n = 160 - k * 4; return [n, h + wave(n)]; }), under = BEDS[i + 1] ?? { h: -60, wave: () => 0 };
      p.sheet(shapes(less([[...line(b), ...line(under).reverse()]], [HOLLOWS.unfinished])), { y: b.y, t: .1, top: tone[i], side: tint(tone[i], 0xffffff, .55), print: tint(tone[i], 0xffffff, .4), pen: [P.rockInk, i ? .6 : 1.1, i ? .6 : 1.2], bevel: .008 });
    });
    // … with cracks in it
    BEDS.forEach((b, i) => { const under = BEDS[i + 1]; if (under) for (let n = 142 - rnd() * 12; n > -130; n -= 9 + rnd() * 16) { const top = b.h + b.wave(n), low = under.h + under.wave(n) + .1, on = Array.from({ length: 4 }, (_, k) => [n + (k ? (rnd() - .5) * 1.6 : 0) + k * .4, mix(top, low, k / 3)]); if (Math.min(...dug.map((l) => apart(on[1], l))) > 3) p.pen(high(on, b.y + .001), [P.rockInk, .45, .4]); } });
    yield thing('rock', p);
  }

  /* The core: rough blocks in courses. Towards the rooms they are taken away, step by step. From near one sees them in their real size. */
  {
    const tone = steps(P.stone[1], P.stone[0], 9), rim = all([...['down', 'up', 'level', 'queen', 'gallery', 'ante'].map((k) => wider(HOLLOWS[k], k === 'gallery' ? 1.8 : 1.5)), box(-16.1, -6, 41.7, 61.3)]);
    const under = pile().sheet(plain([[6 - HALF, .4], [HALF - 6, .4], [0, TOP - 8]]), { y: .01, t: .03, top: 0x8d6248, print: 0xd9bda0, bevel: 0 }); yield thing('stone', under);
    for (const [fine, low, highest, use] of [[1, 0, HIGH, { upto: NEAR }], [1, HIGH, TOP], [4, 0, HIGH, { from: NEAR }]]) {
      const p = pile(), lines = courses(1), all = courses(fine);
      for (let k = 0; k < all.length - 1; k++) {
        const lo = all[k], hi = all[k + 1], from = k / fine | 0; if (lines[from] < low - 1e-6 || lines[from] >= highest - 1e-6 || from > lines.length - 3) continue;
        const reach = wide(lines[from + 1]) - 3.5, tall = hi - lo; let n = -reach;
        while (n < reach - .1) {
          let m = n + tall * (1.25 + rnd() * 1.1); if (reach - m < tall) m = reach; const q = [(n + m) / 2, (lo + hi) / 2], [y, down] = stone(q), close = nearest(q) < tall + 3, c = fine > 1 ? 0 : .08 + rnd() * .16, g = fine > 1 ? .02 : .05;
          const raw = c ? [[n + g + c, lo + g], [m - g - c, lo + g], [m - g, lo + g + c], [m - g, hi - g - c], [m - g - c, hi - g], [n + g + c, hi - g], [n + g, hi - g - c], [n + g, lo + g + c]] : box(n + g, m - g, lo + g, hi - g);
          const t = tint(tone[Math.min(7, down)], tone[Math.min(8, down + 2)], rnd() * .6), up = y + (rnd() - .5) * (fine > 1 ? .009 : .014);
          p.sheet(shapes(close ? less([raw], rim) : [raw]), { y: up, t: k < fine ? y + .02 : .1, top: t, side: tint(t, P.stone[0], .25), print: tint(t, 0xffffff, .35), ink: .03 + rnd() * .06, pen: [P.stoneInk, .38, .34], bevel: c ? .007 : 0 });
          if (tall > 1.2) for (const [a, b, over] of [[[n + g, lo + g], [m - g, lo + g], [q[0], lo - .5]], [[n + g, lo + g], [n + g, hi - g], [n - .5, q[1]]], [[m - g, lo + g], [m - g, hi - g], [m + .5, q[1]]]]) if (over[1] > 0 && stone(over)[1] > down) p.pen(high([a, b], up), [P.stoneInk, 1.1, 0]);
          n = m;
        }
      }
      yield thing('stone', p, use);
    }
  }

  /* The casing: smooth white limestone, all of it gone but a few blocks at the foot. */
  {
    // … lower where the way goes in, so that one sees into it
    const p = pile(), COURSES = courses(1), door = COURSES.slice(3, 6), out = (h, s) => (s > 0 && h > door[0] && h < door[2] ? LINED + .04 : lean(h) + .045);
    for (let k = 0; k < COURSES.length - 1; k++) for (const s of [-1, 1]) {
      const lo = COURSES[k], hi = COURSES[k + 1], inner = Math.max(0, wide(hi) - 3.4), l = k === COURSES.length - 2 ? [[-wide(lo), lo], [wide(lo), lo], [0, TOP]] : [[inner, lo + .04], [wide(lo), lo + .04], [wide(hi), hi - .04], [inner, hi - .04]].map(([n, h]) => [n * s, h]);
      if (k === COURSES.length - 2 && s > 0) continue; const loops = less([size(l) > 0 ? l : l.reverse()], [wider(HOLLOWS.down, 1.7)]).filter((l) => size(l) > 4); p.sheet(shapes(loops), { y: out((lo + hi) / 2, s), t: .5, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.whiteInk, .5, .5], bevel: .012 });
    }
    for (const s of [-1, 1]) p.pen(high(Array.from({ length: 120 }, (_, i) => { const h = TOP * i / 119; return [s * wide(h), h]; }), (q) => out(q[1], s)), [INK, 1.5, 1.7]);
    for (const [far, y] of [[4.4, .11], [2.2, .22]]) p.sheet(shapes(less(less([[[-HALF - far * 1.6, 0], [HALF + far * 1.6, 0], [0, TOP + far * 1.27]]], [[[5 - HALF, -2], [HALF - 5, -2], [0, TOP - 9]]]), less([wider(HOLLOWS.down, 1.65)], beyond))), { y, t: .1, top: 0xf6f8fd, side: 0xd3def2, print: 0xfbfcfe, ink: 0, pen: [0x5d77a8, .5, 0] });
    yield thing('casing', p);
  }

  /* The ways in: white stone around them, as high as a wall, and in it what they are: low passages, a tall gallery, rooms. */
  {
    const ways = ['down', 'up', 'level', 'queen', 'gallery', 'door', 'ante', 'sill'], { floor, tall, foot: n0, head: n1 } = GALLERY, p = pile(), e = pile(), DOOR = 91;
    const out = less(less(less(less(all(ways.map((k) => wider(HOLLOWS[k], k === 'gallery' ? 1.9 : 1.6))), foot), beyond), all(ways.map((k) => HOLLOWS[k]))), [box(-16, -5.95, 41, 61)]);
    for (const [to, rest] of [[p, box(DOOR, 300, -99, 99)], [e, box(-300, DOOR, -99, 99)]]) {
      to.sheet(shapes(less(out, [rest])), { y: LINED, t: .26, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .9, 1], bevel: .008 });
      for (const k of ways) if (k !== 'gallery') { const l = less(less(less([HOLLOWS[k]], foot), beyond), [rest]); if (l.length) to.sheet(shapes(l), { y: WAY, t: .24, top: P.room[0], side: P.room[0], print: 0xd46a58, ink: .8, bevel: 0 }); }
    }
    // … laid in long blocks
    for (const [k, out] of [['down', 1.6], ['up', 1.6], ['level', 1.6], ['gallery', 1.9]]) { const l = HOLLOWS[k], [a, b] = k === 'gallery' ? [[0, 42.08], [41.31, 21.67]] : [l[0], l[1]], roof = k === 'gallery' ? tall : l[2][1] - l[1][1], turn = [a[1] - b[1], b[0] - a[0]].map((v) => v / hyp(b[0] - a[0], b[1] - a[1])), cos = turn[1]; for (let i = 1, n = a[0] + 1.5; n < b[0] - 1; n += 2.3 + rnd() * 1.6, i++) for (const [h, s] of [[mix(a[1], b[1], (n - a[0]) / (b[0] - a[0])), -1], [mix(a[1], b[1], (n - a[0]) / (b[0] - a[0])) + roof, 1]]) {
      const from = [n + turn[0] * s * .05, h + turn[1] * s * .05], to = [n + turn[0] * s * (out - .1), h + turn[1] * s * (out - .1)]; if (Math.min(from[1], to[1]) > .3 && Math.max(from[0], to[0]) < wide(to[1]) - 1 && ways.every((o) => o === k || Math.min(apart(from, HOLLOWS[o]), apart(to, HOLLOWS[o])) > 1.7)) (n > DOOR ? e : p).pen(high([from, to], LINED + .001), [P.whiteInk, .5, .4]); } }
    yield thing('mouth', e);
    yield thing('way', p);
    // Where they are cut into the rock, and in the rough shaft, nothing lines them.
    const lies = (line) => { const y = line.map(([n, h]) => (h > .4 ? stone([n, h])[0] + .012 : rock([n, h]))), top = y.map((_, i) => Math.max(...y.slice(Math.max(0, i - 2), i + 3))); return line.map(([n, h], i) => { const l = h < .4 ? top.slice(Math.max(0, i - 2), i + 3) : [top[i]]; return [n, h, l.reduce((a, b) => a + b) / l.length + .006]; }); }, way = { top: P.room[0], print: 0xd46a58, ink: .7, pen: [P.roomInk, .8, .9] }, w = pile(), u = pile();
    strip(w, lies(along([[66.55, 0], [7.4, -29.4], [-1.2, -29.4]])), .65, way); strip(w, lies(along([[-9.3, -30], [-24, -30]])), .4, way); yield thing('way', w); strip(u, lies(along(WELL)), .4, way); yield thing('well', u);
    const c0 = pile(); c0.sheet(plain(HOLLOWS.unfinished), { y: rock([-5, -30]) - .05, t: .02, top: P.room[1], print: 0xd46a58, bevel: 0 }).pen(high(HOLLOWS.unfinished, rock([-5, -30]) + .004), [P.roomInk, .8, 1], true); yield thing('pit', c0);
    // The gallery: a bench along the wall, a tall course, and over it seven that each stand a hand further in
    const g = pile(), tone = steps(P.room[0], P.room[1], 9), up = [0, .62, 2.45, ...Array.from({ length: 7 }, (_, i) => 2.45 + (i + 1) * (tall - 2.45) / 7)], course = (a, b, from = n1, to = n0) => [[from, floor(from) + a], [to, floor(to) + a], [to, floor(to) + b], [from, floor(from) + b]].map(([n, h]) => [n, Math.max(h, n < 0 ? 43 : 0)]).reverse();
    for (let i = 1; i < up.length; i++) g.sheet(plain(turned(course(up[i - 1], up[i]))), { y: .125 + (i === 1 ? .03 : (i - 2) * .0115), t: .03, top: tone[i === 1 ? 3 : i - 1], side: tint(tone[Math.min(8, i)], 0xffffff, .2), print: 0xd46a58, pen: [P.roomInk, .45, i > 1 ? .35 : 0], bevel: .003 });
    for (let i = 0; i < 26; i++) { const n = 40 - i * 1.53; g.sheet(plain(turned(course(.2, .62, n - .25, n + .25))), { y: .157, t: .004, top: P.dark, print: 0x7c2526, bevel: 0 }); }
    yield thing('gallery', g);
    // The Queen's Chamber, with the stepped niche in its far wall
    const q = pile(); q.sheet(plain(HOLLOWS.queen), { y: WAY + .004, t: .02, top: P.room[1], print: 0xd46a58, pen: [P.roomInk, .5, 0], bevel: .003 });
    q.sheet(plain([[-1.4, 21.19], [.2, 21.19], [.2, 22.9], [.06, 22.9], [.06, 23.6], [-.07, 23.6], [-.07, 24.3], [-.2, 24.3], [-.2, 25], [-.33, 25], [-.33, 25.86], [-.87, 25.86], [-.87, 25], [-1, 25], [-1, 24.3], [-1.13, 24.3], [-1.13, 23.6], [-1.26, 23.6], [-1.26, 22.9], [-1.4, 22.9]].map(([n, h]) => [n - .03, h])), { y: WAY + .006, t: .002, top: P.dark, print: 0x9c4038, pen: [P.roomInk, .4, .4], bevel: 0 });
    for (const l of ROOFS.slice(2)) q.sheet(plain(turned(l)), { y: LINED + .035, t: .2, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .8, .9], bevel: .008 });
    yield thing('queen', q);
    // Three blocks of granite that were let down to close the way up
    const c = pile(); for (let i = 0; i < 3; i++) { const n = 74.6 - i * 1.6, [a, b] = [n - 1.45, n], f = (n) => mix(4.4, 21.67, (76.62 - n) / 35.31); c.sheet(plain(turned([[a, f(a)], [b, f(b)], [b, f(b) + 1.3], [a, f(a) + 1.3]])), { y: LINED - .01, t: .08, top: P.granite[1], side: P.granite[0], print: 0xc4503f, pen: [P.graniteInk, .5, .6], bevel: .005 }); }
    yield thing('plug', c);
  }

  /* The King's Chamber, all of red granite, the five low spaces over it, and the roof that leads the weight to both sides. */
  {
    const p = pile(), r = pile(), s = pile(), [low, highest] = P.granite;
    s.sheet(plain(box(-14.4, -7.6, 48.9, 62.6)), { y: HEART - .03, t: .12, top: P.room[0], print: 0xd46a58, bevel: 0 });
    p.sheet(plain(HOLLOWS.king), { y: HEART - .055, t: .02, top: P.room[1], print: 0xe58a78, bevel: 0 });
    for (const [i, l] of WALLS.granite.entries()) p.sheet(plain(l), { y: HEART - (i ? 0 : .035), t: .25, top: tint(low, highest, .35 + rnd() * .3), side: low, print: 0xc4503f, pen: [P.graniteInk, .7, .8], bevel: .008 });
    for (const l of WALLS.lime) s.sheet(plain(l), { y: HEART, t: .25, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.graniteInk, .6, .7], bevel: .008 });
    for (const [a, b, h0, h1] of BEAMS) { const n = 12, top = Array.from({ length: n + 1 }, (_, i) => [mix(b, a, i / n), h1 - (i % n ? .1 + rnd() * .35 : .3)]); p.sheet(plain([[a, h0], [b, h0], ...top]), { y: HEART + .015, t: .2, top: tint(low, highest, .55 + rnd() * .35), side: tint(low, highest, .2), print: 0xc4503f, pen: [P.graniteInk, .9, 1], bevel: .01 }); }
    for (const l of ROOFS.slice(0, 2)) r.sheet(plain(turned(l)), { y: HEART + .05, t: .25, top: P.white, side: P.whiteSide, print: 0xffffff, pen: [P.roomInk, .9, 1], bevel: .01 });
    // in the room: the courses of its walls, the edges of the nine beams of its ceiling, the crack near the south wall, and the coffin
    for (let i = 1; i < 5; i++) p.pen(high([[-13.63, 43 + i * 1.168], [-8.4, 43 + i * 1.168]], HEART - .054), [P.graniteInk, .35, .3]); for (let i = 1; i < 9; i++) p.pen(high([[-13.63, 48.84], [-8.4, 48.84]], mix(HEART - .055, HEART + .008, i / 9)), [P.graniteInk, .7, 0]);
    p.pen([[-12.6, 48.84, -.054], [-12.7, 48.84, -.03], [-12.5, 48.84, -.01], [-12.65, 48.84, .008], [-12.5, 49.4, .016], [-12.7, 49.9, .016], [-12.55, 50.35, .016]].map(([n, h, y]) => high([[n, h]], HEART + y)[0]), [0x4a1416, 1.5, .9]);
    const t = pile().sheet(plain([[-13.1, 43], [-10.82, 43], [-10.82, 43.95], [-11.1, 44.05], [-13.1, 44.05]]), { y: HEART - .02, t: .034, top: 0x7e3a3a, side: 0x6d2f2e, print: 0x7c2526, pen: [P.graniteInk, .7, .8], bevel: .005 });
    yield thing('king', p); yield thing('spaces', s); yield thing('roof', r); yield thing('coffin', t);
  }

  /* What goes through the stone unseen: the four narrow shafts, and the space that nobody has entered. */
  {
    const p = pile(), over = (q) => Math.max(...[[0, 0], [-3, 0], [3, 0], [0, 2.4], [0, -2.4]].map(([n, h]) => stone([q[0] + n, q[1] + h])[0])) + .012;
    // … each as straight as it is, over the steps in the stone; where it goes past the gallery it is left out
    for (const [room, two] of Object.entries(SHAFTS)) for (const l of two) {
      const line = along(l).filter((q) => nearest(q) > (room === 'king' ? .1 : 1.6) || q[1] > 62), n = line.length - 1, low = LINED + .01, up = lean(line[n][1]) - low, lift = Math.max(0, ...line.map((q, i) => over(q) - low - up * i / n)), runs = [[]];
      line.forEach((q, i) => { if (apart(q, HOLLOWS.gallery) > 2.6) runs.at(-1).push([...q, low + up * i / n + lift * Math.min(1, i / 9)]); else if (runs.at(-1).length) runs.push([]); });
      for (const run of runs) if (run.length > 1) strip(p, run, .42, { top: P.white, side: P.whiteSide, print: 0xffffff, ink: 0, pen: [P.roomInk, .55, .6] });
    }
    yield thing('shaft', p);
    const o = pile(), { middle: [n, h], long, tall } = UNSEEN, ring = Array.from({ length: 57 }, (_, i) => { const t = i / 56 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** .7 * long, y = Math.sign(s) * Math.abs(s) ** .7 * tall; return [n + x * .9 + y * .4, h + y - x * .42]; });
    const y = Math.max(...ring.map(over)); for (let i = 0; i < 56; i += 2) o.pen(high([ring[i], ring[i + 1]], y), [P.roomInk, 1.1, .9]); yield thing('unseen', o);
  }

  /* Somebody 1.7 m tall, outside and in the gallery; and printed on the page how long 50 m are, and where north is. */
  {
    const p = pile(), half = [[0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72]], one = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    for (const [n, h, y] of [[126, .1, .012], [22, GALLERY.floor(22) + .15, .165], [-9.35, 43.1, HEART - .03]]) p.sheet(plain(turned(one.map(([x, z]) => [n + x, h + z]))), { y, t: .008, top: INK, side: INK, print: INK, bevel: 0 }); yield thing('person', p);
    const q = pile(), [n, h] = [-130, 5], put = (list, w = 1) => { for (const l of list) q.pen(high(l, .002), [INK, w, w]); };
    const letter = (l, x, y, size) => l.map((line) => line.map(([a, b]) => [x - a * size, y + b * size])), FIVE = [[[.9, 1.5], [.1, 1.5], [0, .85], [.5, .95], [.9, .75], [1, .45], [.85, .12], [.45, 0], [0, .15]]], NULL = [[[.5, 0], [.12, .25], [0, .75], [.12, 1.25], [.5, 1.5], [.88, 1.25], [1, .75], [.88, .25], [.5, 0]]], EM = [[[0, 0], [0, 1]], [[0, .7], [.3, 1], [.55, .95], [.62, .7], [.62, 0]], [[.62, .7], [.95, 1], [1.2, .95], [1.27, .7], [1.27, 0]]], EN = [[[0, 0], [0, 1.5], [1, 0], [1, 1.5]]];
    put([FIVE, NULL, EM].flatMap((l, i) => letter(l, n - 25 + 7.5 - [0, 5, 11][i], h + 3.4, 3.6)), 1.3);
    put(letter(EN, n - 2, h + 17.4, 3.6), 1.3); put([[[n - 22, h + 16], [n + 0, h + 16]], [[n - 3, h + 17.4], [n, h + 16], [n - 3, h + 14.6]]]);
    put([[[n, h], [n - 50, h]], ...Array.from({ length: 6 }, (_, i) => [[n - i * 10, h], [n - i * 10, h + (i % 5 ? 1.6 : 3)]])]); yield thing('scale', q);
  }
}
