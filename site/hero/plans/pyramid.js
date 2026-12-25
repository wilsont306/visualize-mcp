// The plan of Khufu's pyramid: its section from north to south, laid into the page. Measured in metres, n north of the middle and h above the pavement; after Petrie's survey of 1883, and where he could not look, after Perring, Dormion and the study of 2023 (Procureur and others).
// One looks east, so north is at the left. The rooms do not lie in one plane: each is shown opened from the west.
import { clamp, even, hyp, mix, reader, smooth } from '../sheets.js';

export const HALF = 115.17, TOP = 146.6; const ROCK = 38.6;   // half a side, the height when it was new, how much of the rock is shown
export const wide = (h) => HALF * (1 - h / TOP);       // half its width at a height
export const box = (n0, n1, h0, h1) => [[n0, h0], [n1, h0], [n1, h1], [n0, h1]];

/* ---- Where a place lies in the picture: a metre is this long, and the pavement runs here. How the reader looks at the whole of it (picture.js) ---- */
export const METRE = .034; const FOOT = 1.9;
export const at = ([n, h]) => [-n * METRE, FOOT - h * METRE], above = (z) => (FOOT - z) / METRE;   // … and back: how high above the pavement a place of the page is
export const eye = (phone) => (phone ? { at: [0, .05, .9], rise: 68 } : { at: [.06, .05, .33], rise: 62 });
// Where he sees the foot of a wall that has its upper edge at a place, so high as `top`, and stands on something as high as `foot`. What of that lies between the two is hidden behind the wall.
export const below = (phone) => { const [x, y, z] = reader(eye(phone)); return ([n, h], top, foot) => { const t = (top - foot) / (y - foot); return [mix(n, -x / METRE, t), mix(h, above(z), t)]; }; };
// … and which place of the plan he sees at a place of the relief
export const seen = (phone) => { const under = below(phone); return ([x, y, z]) => under([-x / METRE, above(z)], 0, y); };

/* ---- The ways and rooms. Each reaches a hand into the next, so that together they are one hollow. ---- */
const lane = (n0, h0, n1, h1, tall = 1.34) => [[n1, h1], [n0, h0], [n0, h0 + tall], [n1, h1 + tall]];   // a sloping passage, down or up from north to south, 1.2 m high measured across
const slope = (from, to, n) => mix(from[1], to[1], (n - from[0]) / (to[0] - from[0]));
const DOWN = [[101.86, 16.97], [7.71, -30]], UP = [[76.62, 4.4], [41.31, 21.67]];
const down = (n) => slope(...DOWN, n), up = (n) => slope(...UP, n);
// … its steps run along with its floor: a bench, a tall course, and seven that each stand a hand further in; `high`: how high each lies in the picture
export const GALLERY = { foot: 41.31, head: -1.56, tall: 8.6, floor: (n) => 42.08 - .494 * n, steps: [0, .62, 2.45, ...Array.from({ length: 7 }, (_, i) => 2.45 + (i + 1) * 6.15 / 7)], high: (i) => .125 + (i ? (i - 1) * .0115 : .03) };
// … and the edges of those seven: along each lie so many pieces, this long
export const EDGES = { many: 28, long: 1.5 * hyp(1, .494), at: (k, i) => { const n = 39.7 - i * 1.5; return [n, GALLERY.floor(n) + GALLERY.steps[k + 2] + .17]; } };
export const HOLLOWS = {
  down: lane(112, down(112), 7.4, down(7.4)), low: box(-1.3, 8.2, -30, -28.85), up: lane(76.75, up(76.75), 41, up(41)), level: box(2.3, 41.6, 21.67, 22.9), queen: [[-2.61, 21.19], [2.61, 21.19], [2.61, 25.88], [0, 27.42], [-2.61, 25.88]],
  gallery: [[-1.56, 43], [0, 43], [0, 42.08], [41.31, 21.67], [41.31, 30.27], [-1.56, 51.45]], door: box(-3.1, -1.3, 43.01, 44.12), ante: box(-6, -2.88, 43, 46.8), sill: box(-8.7, -5.6, 43.02, 44.13), king: box(-13.63, -8.4, 43, 48.84),
  unfinished: [[-9.4, -30.6], [-6.6, -30.7], [-6.5, -32.7], [-4.1, -32.7], [-4, -30.4], [-1.1, -30.3], [-1.1, -26.8], [-9.4, -26.9]], blind: box(-25.7, -9.2, -30.9, -30.1),
};
// The two sides of what is only dug: the way down and the blind passage, where they are cut into the rock; and a rough shaft from the foot of the gallery, .8 m wide, that ends at the roof of the way down.
export const DUG = { down: [[[67.84, 0], [7.71, -30], [-1.2, -30]], [[65.16, 0], [7.33, -28.85], [-1.2, -28.85]]], blind: [[[-9.3, -30.9], [-25.7, -30.9]], [[-9.3, -30.1], [-25.7, -30.1]]] };
export const WELL = [.4, -.4].map((off) => [[41.9, 22.2], [42.2, 12.6], [39.6, 6.2], [39.4, 0], [30.6, -9.4], [21.9, -18.2], [19.4, -24.6]].map(([n, h], i, l) => { const [a, b] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]], d = hyp(b[0] - a[0], b[1] - a[1]); return [n - (b[1] - a[1]) / d * off, h + (b[0] - a[0]) / d * off]; }).map((q, i, l) => { if (i < l.length - 1) return q; const p = l[i - 1], over = ([n, h]) => h - down(n) - 1.34, t = over(p) / (over(p) - over(q)); return [mix(p[0], q[0], t), mix(p[1], q[1], t)]; }));
// The three blocks of granite that close the way up, one behind the other; the coffin; and the niche in the Queen's Chamber, whose sides step in
export const PLUG = [0, 1, 2].map((i) => { const b = 74.92 - i * 1.36, a = b - 1.28; return [[a, up(a)], [b, up(b)], [b, up(b) + 1.3], [a, up(a) + 1.3]]; });
export const COFFIN = [[-11.9, 43], [-9.63, 43], [-9.63, 43.95], [-9.91, 44.05], [-11.9, 44.05]];
const SIDE = [[.8, 21.19], [.8, 22.9], [.66, 22.9], [.66, 23.6], [.53, 23.6], [.53, 24.3], [.4, 24.3], [.4, 25], [.27, 25], [.27, 25.86]]; export const NICHE = [...SIDE.map(([d, h]) => [d - .63, h]), ...[...SIDE].reverse().map(([d, h]) => [-d - .63, h])];
// Over the way in, behind the casing: two pairs of slabs that lean together, seen from the side, and the corridor behind them; and the outline of both.
export const SLABS = [box(90.3, 91.15, 19.82, 22.44), box(90.3, 91.15, 22.44, 25.45)], HIDDEN = box(81.2, 90.3, 20.6, 22.7), BEHIND = [...HIDDEN.slice(0, 2), ...SLABS[0].slice(0, 2), ...SLABS[1].slice(2), ...HIDDEN.slice(2)];
// Over the King's Chamber: five rows of granite beams with low spaces between them, and a pointed roof of limestone.
const STACK = [48.84, 50.6, 51.6, 53.2, 54.1, 55.7, 56.9, 58.5, 59.6, 61.3];
export const BEAMS = [0, 2, 4, 6, 8].map((i) => [-15.7 - i % 3 * .35, -6.2 + i % 4 * .2, STACK[i], STACK[i + 1]]);
export const TOWER = box(-16.1, -6, 41.7, 61.3);       // where all this stands
export const SPACES = [1, 3, 5, 7, 9].map((i) => (STACK[i] + (STACK[i + 1] ?? STACK[i] + 1.5)) / 2);   // how high the middle of each space between them is
export const CRACK = [[-12.65, 48.84], [-12.5, 49.4], [-12.7, 49.9], [-12.55, 50.35]];                     // across the ceiling's beams, near the south wall
export const WALLS = { granite: [box(-16.2, -5.9, 41.6, 43), box(-15.9, -13.63, 43, 48.84), box(-8.4, -5.9, 44.12, 48.84), box(-15.7, -13.63, 50.6, 51.6), box(-8.4, -6.3, 50.6, 51.6), box(-15.4, -13.63, 53.2, 54.1), box(-8.4, -6.6, 53.2, 54.1)], lime: [box(-15.6, -13.63, 55.7, 56.9), box(-8.4, -6.4, 55.7, 56.9), box(-15.3, -13.63, 58.5, 59.6), box(-8.4, -6.5, 58.5, 59.6)] };
export const ROOFS = [[[-11.02, 64.05], [-11.02, 67], [-17.3, 63.05], [-16.4, 60.7]], [[-11.02, 67], [-11.02, 64.05], [-5.64, 60.7], [-4.74, 63.05]], [[0, 27.42], [0, 29.9], [-5, 27], [-4.2, 24.9]], [[0, 29.9], [0, 27.42], [4.2, 24.9], [5, 27]]];
// A space that cosmic rays have shown over the gallery: about here, and at least 30 m long. Nobody knows its shape, so it is only a ring.
const RING = Array.from({ length: 56 }, (_, i) => { const t = i / 28 * Math.PI, c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** .7 * 15, y = Math.sign(s) * Math.abs(s) ** .7 * 4; return [21 + x * .9 + y * .4, 60.5 + y - x * .42]; });
export const UNSEEN = even(RING, RING.reduce((sum, [n, h], i) => sum + hyp(n - RING.at(i - 1)[0], h - RING.at(i - 1)[1]), 0) / 56);

/* ---- Somebody 1.7 m tall, who walks in: how long his pieces are, from joint to joint ---- */
export const LIMB = .42, BACK = .54;                   // a thigh, a shin, half an arm; and from the hip to the shoulders
// What he goes on: the passages, the gallery with the high step at its head, and the rooms behind it. Around the granite blocks he goes by a way that was cut later, up to 1.72 m over the floor of the passage (`aside`, from 0 to 1).
const floor = (n) => (n > UP[0][0] ? down(n) : n > UP[1][0] ? up(n) : n > .6 ? GALLERY.floor(n) : mix(43, GALLERY.floor(.6), clamp(n / .6)));
export const aside = (n) => smooth(78.2, 74.9, n) * smooth(66, 70, n), tread = (n) => floor(n) + 1.72 * aside(n);
// … and that way itself, every 25 cm: its two sides, and whether it has a wall below, or is still open to the passage
export const AROUND = Array.from({ length: 44 }, (_, i) => { const n = 77.6 - i / 4, up = 1.72 * aside(n) - .04; return { low: [n, floor(n) + Math.max(1.2, up)], high: [n, floor(n) + up + 1.1], shut: up > 1.34 }; });
// Where it is so low that he has to stoop: he begins to, he does, he still does, he is up again.
export const LOW = [[101.75, 101.55, 41.6, 40.7], [-.1, -.7, -3.2, -3.9], [-4.3, -5, -8.6, -9.1]];

/* ---- The stone: courses thick at the foot and thinner upwards. From far one here stands for four; from near there are 200, as many as one can count today. ---- */
const N = 50; export const courses = (fine) => Array.from({ length: N * fine + 1 }, (_, k) => { const u = k / N / fine; return TOP * u * (1.32 - .32 * u); });

// How far a place is from an outline, in metres: 0 within it
export const apart = ([n, h], line) => { let d = 1e9, odd = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[j], [c, e] = line[i], u = c - a, v = e - b, t = clamp(((n - a) * u + (h - b) * v) / (u * u + v * v)); d = Math.min(d, hyp(n - a - u * t, h - b - v * t)); if ((e > h) !== (b > h) && n < (a - c) * (h - e) / (b - e) + c) odd = !odd; } return odd ? 0 : d; };
const boxed = (line) => { const [n, h] = [0, 1].map((i) => line.map((p) => p[i])); return { line, n0: Math.min(...n), n1: Math.max(...n), h0: Math.min(...h), h1: Math.max(...h) }; }, off = ([n, h], { n0, n1, h0, h1 }) => Math.max(n0 - n, n - n1, h0 - h, h - h1);
// … and from the nearest of several, if one of them is nearer than `d`
export const nearestOf = (lines, all = lines.map(boxed)) => (p, d = 1e9) => { for (const one of all) if (off(p, one) < d) d = Math.min(d, apart(p, one.line)); return d; };
const nearest = nearestOf([HOLLOWS.gallery, HOLLOWS.up, HOLLOWS.level, HOLLOWS.queen, HOLLOWS.ante, TOWER, ...ROOFS, lane(97, down(97), 40, down(40)), [...WELL[0].slice(0, 4), ...WELL[1].slice(0, 4).reverse()]]);
const behind = nearestOf([BEHIND]);

/* ---- How high it all stands. The pyramid leans out of the page, its tip most; around the rooms the stone is taken away, step by step; the rock goes down into the page. ---- */
const STEP = .19, FLOOR = .02;
export const LINED = .21, WAY = .175, HEART = .25;     // the white stone around the ways, the ways themselves, and the granite of the King's Chamber
export const lean = (h) => .59 + .10 * h / TOP;
// The white casing outside: as high as the pyramid is there. But in the north it begins as low as the way that goes in, and rises from there. Nowhere does it lie lower than below, so that its outline is one line from every side.
export const cased = (h, north) => mix(LINED - .01, lean(h) + .02, north ? smooth(0, 96, h) : 1);
const beside = ([n, h]) => cased(h, true) + .006 * (wide(h) - 3.5 - n);   // … and the stone next to it there lies no higher than it does
// … and how many steps down that is. Around the hidden corridor the stone stays, so that this lies in it.
export const stone = ([n, h]) => { const full = lean(h), t = clamp((nearest([n, h]) - 4) / 40), down = behind([n, h], 2.5) < 2.5 ? 2 : Math.round((1 - t) * (full - FLOOR) / STEP); return [Math.max(FLOOR, Math.min(full - down * STEP, beside([n, h]))), down]; };
export const over = ([n, h]) => Math.max(...[[0, 0], [-3, 0], [3, 0], [0, 2.4], [0, -2.4]].map(([a, b]) => stone([n + a, h + b])[0])) + .012;   // just over all stone around a place
export const DEEP = over([85, 21]);                    // the stone around the hidden corridor
// Shafts a hand wide: two from the King's Chamber to the outside, two from the Queen's that stop within the stone. Past the gallery they are left out. So each piece begins under the edge of a wall; and from there it rises evenly, as little as brings it over all that stands in its way (`y`).
const shaft = (from, ...line) => {
  const [a, b] = line.slice(-2), rise = Math.max(0, ...Array.from({ length: 60 }, (_, i) => { const [n, h] = [0, 1].map((k) => mix(a[k], b[k], (i + 1) / 60)); return ((wide(h) - Math.abs(n) < 3.5 ? cased(h, n > 0) + .01 : over([n, h])) - from) / (h - a[1]); }));
  return { line, y: (h) => from + rise * Math.max(0, h - a[1]) };
};
export const SHAFTS = [shaft(HEART - .03, [-15.2, 44.88], [-51.9, 80.6]), shaft(LINED - .03, [3.1, 50.45], [51.4, 81.2]), shaft(LINED - .03, [-3.4, 22.9], [-5, 23], [-50.4, 60.6]), shaft(LINED - .03, [3.4, 22.9], [5, 23], [15.76, 31.78]), shaft(LINED - .03, [25.2, 39.47], [53.8, 62.8])];
// The core beside a place of the casing: 12 m in from the outline, which is further than the casing reaches, and a little lower; at the tip below the white stone there. Where a way with its white stone, a shaft or the hidden corridor lies in its place, the nearest one above or below that is clear of them.
const others = nearestOf([BEHIND, ...SHAFTS.map(({ line }) => line)]);
export const core = ([n, h]) => {
  const low = clamp(h - 6, 1.5, TOP - 12), places = Array.from({ length: 80 }, (_, i) => low + (i % 2 ? -.5 : .5) * Math.ceil(i / 2)).map((h) => [Math.sign(n) * Math.max(0, wide(h) - 12), h]);
  return places.find((p) => nearest(p) > 4.5 && others(p) > 2);
};

// … Below the level passage the ways and the white stone go down evenly to the ground, so that the way down is as straight as it is from every side, and comes out level with the rock.
export const SINK = 19.5, lined = (h) => mix(.062, LINED, clamp(h / SINK)), way = (h) => mix(.034, WAY, clamp(h / SINK));
export const BEDS = [0, -10.6, -14.6, -18.6, -22.4, -26, -29.8, -34].map((h, i) => ({ h, y: -.03 - i * .046, wave: (n) => (i ? .35 * Math.sin(n * .031 + i * 1.7) + .22 * Math.sin(n * .21 + i * 2.3) + .16 * Math.sin(n * .53 + i) : 0) }));
export const rock = ([n, h]) => BEDS.findLast((b) => h <= b.h + b.wave(n))?.y ?? BEDS[0].y;
// What is only dug lies on the stone, and from the ground on over the edges of the beds, evenly from one to the next.
const EDGES_OF_BEDS = [[0, way(0)], ...BEDS.slice(1).map(({ h }, i) => [h - .75, BEDS[i].y + .014])];
export const dug = (h) => { if (h > 0) return Math.max(FLOOR, lean(h) - 3 * STEP) + .022; const i = EDGES_OF_BEDS.findIndex(([low]) => h >= low) || 1, [[h0, y0], [h1, y1]] = EDGES_OF_BEDS.slice(i - 1, i + 1); return mix(y0, y1, (h - h0) / (h1 - h0)); };

// The edge of the hole in the page through which one sees the rock
export const REACH = [146, -134];
const torn = (h, i) => 2.2 * Math.sin(h * .31 + i) + 1.3 * Math.sin(h * .83 + i * 2) + h * .12;
const earth = () => { const p = []; for (let n = REACH[1]; n <= REACH[0]; n += 4) p.push([n, 0]); for (let h = -2; h > -ROCK; h -= 2) p.push([REACH[0] + torn(h, 1), h]); for (let n = REACH[0] - 4; n >= REACH[1] + 4; n -= 4) p.push([n, -ROCK + .9 * Math.sin(n * .07) + .5 * Math.sin(n * .19)]); for (let h = 2 - ROCK; h < 0; h += 2) p.push([REACH[1] - torn(h, 4), h]); return p.reverse(); };
export const page = () => [...earth().filter(([, h]) => h < 0), [REACH[0], 0], [HALF, 0], [0, TOP], [-HALF, 0], [REACH[1], 0]];
