// The plan of an SN2 reaction, the one with which the course books begin: hydroxide and (S)-2-bromobutane give (R)-2-butanol and bromide. Where every atom is, in three moments: before, halfway and after; and the hill of energy that they stand on.
// x to the right, z down the page and towards the reader, y up; the page is y = 0. How far the atoms are from each other is drawn to scale, how large they are is not: what a ball stands for is written on it, and CH3 and C2H5 are one ball each.
import { letters, long } from '../letters.js';
import { T, V, mix, reader } from '../sheets.js';

const PM = 1 / 125;                      // one unit is 125 picometres
// From the carbon halfway to what comes and to what goes, both longer than a whole bond, which is 143 to oxygen and 197 to bromine; to the three that stay; and from the oxygen to its hydrogen
const HALF = { O: 230, Br: 225 }, WHOLE = { O: 143, Br: 197 }, STAYS = { H: 109, Me: 153, Et: 153 }, OWN = 96, BENT = 108.5;
const LEAN = 1 / 3;                      // how far the three lean away from the bromine, and afterwards from the oxygen: with that all angles are those of a tetrahedron, and halfway, without it, the three stand flat, 120 degrees from each other
const PLACES = { Et: 173, Me: 293, H: 53 };                                    // around the way from the oxygen to the bromine, as the reader sees it: C2H5 down the page, CH3 away from him, H towards him. In this order it is S before and R after

// Places that end in [right, down] are counted from the middle of the picture, as the reader sees them.
const WIDE = {
  eye: { at: [0, .9, .22], rise: 60 }, bounds: [-7, -4.6, 7, 3.4], heights: [0, 3.9],
  turn: 33,                              // the bromine is nearer to the reader by so many degrees, so that he sees all three beside the carbon and not one behind the other
  moments: [[-3.12, 1.95, 1.60], [.02, 1.85, -.92], [2.76, 1.7, 1.50]],         // where the carbon is, before, halfway and after
  far: { O: 330, Br: 290 }, own: 35,     // how far the hydroxide still is before, and the bromide already is afterwards; and to which side the oxygen has its hydrogen, counted as in PLACES
  hill: { from: -5.7, to: 5.8, foot: 2.82, start: 1.42, end: 1.86, top: .02, mid: 0, wide: 1.55 }, thick: .12,   // the hill: from where to where it goes, where it ends towards the reader, how high it is before, after and at the top, where its top is and how wide; how thick its sheets are
  energy: { at: [.6, 2.44], size: .5, up: 1.69 },                              // the word on it, right of the handle when the line has come to rest, and the arrow after it that points up
  bracket: { left: -2.42, right: 2.72, top: -2.6, foot: .03, dagger: [3.1, -2.42] },   // what stands halfway has square brackets around it, and a double dagger, as in the books: [right, down]
};
// On a phone the hill is steep, and the three stand over each other, each a little further to the right or to the left. In print the line of the hill goes between their letters.
const PHONE = {
  ...WIDE, eye: { at: [0, .9, .74], rise: 62 }, bounds: [-4.9, -6.3, 4.9, 4.9],
  moments: [[-1.17, 1.95, 1.29], [.34, 1.9, -2.26], [.76, 1.7, 2.97]], far: { O: 300, Br: 255 }, own: 145,
  hill: { from: -3.6, to: 3.6, foot: 4.36, start: 1.47, end: 3.42, top: -1.21, mid: .48, wide: 1 }, energy: { at: [-1.9, 3.1], size: .53, up: -3.06 },
  bracket: { left: -2.11, right: 2.87, top: -4.24, foot: -1.66, dagger: [3.11, -4.06] },
};
export const plan = (phone) => (phone ? PHONE : WIDE);

/* ---- The balls ---- */
export const RADIUS = { C: .37, O: .44, Ho: .25, Br: .57, H: .25, Me: .44, Et: .52 }, ATOMS = Object.keys(RADIUS);   // `Ho`: the hydrogen on the oxygen
// A ball is a pile of discs: between which heights they lie, counted from its middle. FLAT: how high it is, for its width; TILT: how far it leans to the reader.
export const FLAT = .7, TILT = .2; const DISCS = { flat: [-.86, -.60, -.34, -.08, .18, .40, .58], big: [-.86, -.62, -.36, -.10, .16, .40, .60, .76], small: [-.80, -.46, -.12, .20, .48, .72] };
export const discs = (what) => DISCS[RADIUS[what] < .35 ? 'small' : what === 'C' ? 'flat' : 'big'].map((h) => h * RADIUS[what] * FLAT);
// The line around it, where one sees it end whose eye is there: two radii of an ellipse, square to each other
export function rim(eye, what, { x, y, z }) {
  const r = RADIUS[what], high = r * FLAT, m = V((eye.x - x) / r, (eye.y - y) / high, (eye.z - z - TILT * (eye.y - y)) / r).normalize(), u = V(0, 1).cross(m).normalize(), [a, b] = [u, u.clone().cross(m)].map((q) => V(q.x * r, q.y * high, q.z * r + TILT * q.y * high).multiplyScalar(1.01));
  const t = Math.atan2(2 * a.dot(b), a.lengthSq() - b.lengthSq()) / 2; return [a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)), b.multiplyScalar(Math.cos(t)).addScaledVector(a, -Math.sin(t))];
}
// Where on it stands what is written on a top so high above its middle: up close half as far aside as would have it in the middle for that eye
export const aside = (eye, { x, y, z }, top, by = .5) => V(eye.x - x, 0, eye.z - z).multiplyScalar(by * top / (eye.y - y));
// Where the disc for the shadow of a ball lies, `r` being how wide it is: behind it for that eye, close over the page or over the hill, and there not beyond its edge, or it would throw a cloud on the page before it.
export function under(L, eye, at, r) {
  const down = () => eye.clone().lerp(at, (eye.y - h - .2) / (eye.y - at.y)); let h = 0, q = at; for (let i = 0; i < 2; i++) { q = down(); h = height(L, q.x, Math.min(q.z, L.hill.foot)); } q = down(); if (h) q.z = Math.min(q.z, L.hill.foot - r - .1); return q;
}

/* ---- The molecules ---- */
// Three directions: along the way from the oxygen to the bromine, up the page as the reader sees it, and towards him.
export const ways = ({ eye: { rise }, turn }) => {
  const a = rise * Math.PI / 180, t = turn * Math.PI / 180, to = V(0, Math.sin(a), Math.cos(a));
  return { way: V(Math.cos(t)).addScaledVector(to, Math.sin(t)), up: V(0, Math.cos(a), -Math.sin(a)), front: V(-Math.sin(t)).addScaledVector(to, Math.cos(t)) };
};
// a smooth course through three values
export const course = ([a, b, c], u) => a * (1 - u) * (1 - 2 * u) + 4 * b * u * (1 - u) + c * u * (2 * u - 1);
// Where all atoms are, counted from the carbon, when the reaction has gone so far: `u` is 0 before, .5 halfway, 1 after. In the story the hydroxide comes from farther away, and the bromide goes farther: by so many picometres.
export function molecule(L, u, { from = 0, to = 0 } = {}) {
  const { way, up, front } = ways(L), lean = mix(-LEAN, LEAN, u), flat = Math.sqrt(1 - lean * lean), around = (deg) => up.clone().multiplyScalar(Math.cos(deg * Math.PI / 180)).addScaledVector(front, Math.sin(deg * Math.PI / 180));
  const O = way.clone().multiplyScalar(-(course([L.far.O, HALF.O, WHOLE.O], u) + from) * PM), bent = (180 - BENT) * Math.PI / 180;
  return {
    C: V(), O, Br: way.clone().multiplyScalar((course([WHOLE.Br, HALF.Br, L.far.Br], u) + to) * PM), Ho: O.clone().addScaledVector(way, -Math.cos(bent) * OWN * PM).addScaledVector(around(L.own), Math.sin(bent) * OWN * PM),
    ...Object.fromEntries(Object.entries(PLACES).map(([what, deg]) => [what, around(deg).multiplyScalar(flat).addScaledVector(way, lean).multiplyScalar(STAYS[what] * PM)])),
  };
}
// Each atom where it is in the picture. `over`: how far over the hill the carbon is by then. And the three moments that the picture shows
export function reaction(L, u, over = u, more) { const all = molecule(L, u, more), at = V(...[0, 1, 2].map((k) => course(L.moments.map((one) => one[k]), over))); for (const p of Object.values(all)) p.add(at); return all; }
export const moments = (L) => [0, .5, 1].map((u) => reaction(L, u));
// A bond reaches from ball to ball, a little into both. One that is there only in part is in three pieces with gaps between them. Where each piece begins and ends; `share`: how much of it is there, and HALFWAY: of one that is half made or half broken
export const HALFWAY = .56;
export function bond(m, a, b, share = 1) {
  const way = m[b].clone().sub(m[a]).normalize(), from = m[a].clone().addScaledVector(way, RADIUS[a] * .9), to = m[b].clone().addScaledVector(way, -RADIUS[b] * .82), n = share < 1 ? 3 : 1; return Array.from({ length: n }, (_, i) => [1 - share, 1 + share].map((v) => from.clone().lerp(to, (i + v / 2) / n)));
}
// Square to a bond, and to the way there from an eye: there one sees its side
export const flank = (eye, from, to) => eye.clone().sub(from).cross(to.clone().sub(from)).normalize();
// Two electrons beside an atom, `out` from its middle along the way: those that the hydroxide brings, on the side of the carbon; and those that the bromide has taken along, on the side where it was bound
export const two = (L, at, out) => { const { way, up } = ways(L), on = at.clone().addScaledVector(way, out); return [-.15, .15].map((v) => on.clone().addScaledVector(up, v)); };
export const pair = (L) => two(L, moments(L)[0].O, RADIUS.O + .4), kept = (L) => two(L, moments(L)[2].Br, -RADIUS.Br - .22);
// The free side of the carbon, to which the electrons go
export const free = (L) => { const [{ C }] = moments(L), { way } = ways(L); return C.clone().addScaledVector(way, -RADIUS.C - .04); };
// The place that the reader sees so far to the right of another and above it
export const beside = (L, { x, y, z }, right, over) => ways(L).up.multiplyScalar(over).add(V(x + right, y, z));
// A hoop on the bonds to the three that stay, like the rim of an umbrella: before it is on one side of the carbon, halfway around it, afterwards on the other. How far along the way it is by then, how wide, and its point at an angle around the way, counted as in PLACES
const HOOP = .60; export const hooped = (L, u) => { const lean = mix(-LEAN, LEAN, u); return { p: ways(L).way.multiplyScalar(HOOP * lean), size: Math.sqrt(1 - lean * lean) }; };
export const hoop = (L, u, deg) => { const { up, front } = ways(L), { p, size } = hooped(L, u), t = deg * Math.PI / 180, r = HOOP * size; return reaction(L, u).C.add(p).addScaledVector(up, Math.cos(t) * r).addScaledVector(front, Math.sin(t) * r); };

/* ---- The hill: how much energy it takes ---- */
export const SHEETS = 6;
// How far down the page its edge is; `k`: which sheet of the pile, from 0 at the back.
export const edge = ({ hill: { start, end, top, mid, wide } }, x, k = 0) => { const v = 1 / (1 + Math.exp(-(x - mid - .9 * wide) * 2.6)), base = mix(start, end, v), up = (start - top) * Math.exp(-(((x - mid) / wide) ** 2)); return base - up * (1 - .13 * k) + .115 * k; };
// The piece of the page that it takes, [x0, z0, x1, z1]; and how high it is at a place
export const block = ({ hill: { from, to, foot, top } }) => [from, top - .1, to, foot];
export const height = (L, x, z) => { const [a, , c, d] = block(L); return x < a || x > c || z > d ? 0 : L.thick * Array.from({ length: SHEETS }, (_, k) => +(z > edge(L, x, k))).reduce((a, b) => a + b); };

/* ---- What is written ---- */
export const WRITTEN = { C: .48, O: .62, Ho: .40, H: .40, Br: .66, Me: .37, Et: .37 }, LOWER = { C: .06, Me: -.09 };   // how large a ball has its formula on its top; and how much lower than its middle two of them have it, to make room for a bond that passes before them
// A formula as outlines around x, its figures lower and smaller; or, `first`, so that its first letter stands there, which is the carbon that a bond goes to.
export function formula(text, x, z, size, first = false) {
  const out = []; let at = 0; for (const c of text) { const low = /\d/.test(c), s = low ? size * .64 : size; out.push(...letters(c, at, low ? size * .13 : 0, s)); at += long(c, s); }
  const half = (first ? long(text[0], size) : at) / 2; return out.map((l) => l.map(([a, b]) => [x + a - half, z + b]));
}
// The charge, on a small round sheet at the edge of its ball, up at the right as the reader sees it: one minus on what comes, half of it each on what comes and what goes, and one minus on what has gone. [on which atom, in which moment, what it says]
export const CHARGES = [['O', 0, '−'], ['O', 1, 'δ−'], ['Br', 1, 'δ−'], ['Br', 2, '−']], BADGE = .2;
export const charge = (L, [what, i], m = moments(L)[i]) => { const { up, front } = ways(L), r = RADIUS[what], out = .72 * r + .11; return m[what].clone().addScaledVector(V(1), out).addScaledVector(up, out).addScaledVector(front, .3 * r); };
// Where in the scene that lies which the reader sees so far to the right and down, at a height
export const seen = ({ eye }, x, down, y = 0) => { const from = V(...reader(eye)), a = eye.rise * Math.PI / 180, to = V(...eye.at).add(V(x, -down * Math.cos(a), down * Math.sin(a))).sub(from); return from.addScaledVector(to, (y - from.y) / to.y); };
// The arrow after the word "Energy": its outline around its middle, for a letter of the size 1
export const ARROW = [[-.055, .40], [-.055, -.12], [-.2, -.12], [0, -.46], [.2, -.12], [.055, -.12], [.055, .40]];

/* ---- The curved arrows of the books, in the story: each shows where two electrons go ---- */
// From the pair of the hydroxide to the carbon, and from the old bond to the bromine, under the atoms as the reader sees them. Each is a line that bends towards two points on its way, as so many points, all equally far apart, from the tail to the tip.
export const POINTS = 40;
export const arrows = (L) => {
  const [m] = moments(L), [a, b] = pair(L), two = a.lerp(b, .5), middle = m.C.clone().lerp(m.Br, .42), at = (...place) => beside(L, ...place), bent = (...q) => (t) => q.reduce((p, v, i) => p.addScaledVector(v, [1, 3, 3, 1][i] * (1 - t) ** (3 - i) * t ** i), V());
  return [bent(at(two, .04, -.28), at(two, .2, -.98), at(m.C, -.86, -.9), at(m.C, -.35, -.19)), bent(at(middle, 0, -.3), at(middle, .04, -1.12), at(m.Br, -.18, -1.42), at(m.Br, -.07, -.57))].map((on) => new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => on(i / 12))).getSpacedPoints(POINTS - 1));
};
// The head: its outline around the place where the line ends in it, the tip to the right
export const HEAD = [[.21, 0], [-.075, .115], [0, 0], [-.075, -.115]];
