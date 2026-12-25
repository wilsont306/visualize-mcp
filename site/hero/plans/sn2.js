// The plan of an SN2 reaction, the one with which the course books begin: hydroxide and (S)-2-bromobutane give (R)-2-butanol and bromide. Where every atom is, in three moments: before, halfway and after; and the hill of energy that they stand on.
// x to the right, z down the page and towards the reader, y up; the page is y = 0. How far the atoms are from each other is drawn to scale, how large they are is not: what a ball stands for is written on it, and CH3 and C2H5 are one ball each.
import { letters, long } from '../letters.js';
import { V, mix, reader } from '../sheets.js';

const PM = 1 / 125;                      // one unit is 125 picometres
// From the carbon halfway to what comes and to what goes, both longer than a whole bond, which is 143 to oxygen and 197 to bromine; to the three that stay; and from the oxygen to its hydrogen
const HALF = { O: 230, Br: 225 }, WHOLE = { O: 143, Br: 197 }, STAYS = { H: 109, Me: 153, Et: 153 }, OWN = 96, BENT = 108.5;
const LEAN = 1 / 3;                      // how far the three lean away from the bromine, and afterwards from the oxygen: with that all angles are those of a tetrahedron, and halfway, without it, the three stand flat, 120 degrees from each other
const PLACES = { Et: 173, Me: 293, H: 53 };                                    // around the way from the oxygen to the bromine, as the reader sees it: C2H5 down the page, CH3 away from him, H towards him. In this order it is S before and R after

// Places that end in [right, down] are counted from the middle of the picture, as the reader sees them.
const WIDE = {
  eye: { at: [0, .9, .22], rise: 60 }, bounds: [-7, -4.2, 7, 3.4], heights: [0, 3.9],
  turn: 33,                              // the bromine is nearer to the reader by so many degrees, so that he sees all three beside the carbon and not one behind the other
  moments: [[-3.12, 1.95, 1.60], [.02, 1.85, -.92], [2.68, 1.7, 1.50]],         // where the carbon is, before, halfway and after
  far: { O: 330, Br: 290 }, own: 35,     // how far the hydroxide still is before, and the bromide already is afterwards; and to which side the oxygen has its hydrogen, counted as in PLACES
  hill: { from: -5.95, to: 5.95, foot: 2.82, start: 1.42, end: 1.86, top: .02, mid: 0, wide: 1.55 }, thick: .12,   // the hill: from where to where it goes, where it ends towards the reader, how high it is before, after and at the top, where its top is and how wide; how thick its sheets are
  energy: { at: [.40, 2.32], size: .57, up: 1.60 },                            // the word on it, right of where the line comes to rest, and the arrow after it that points up
  bracket: { left: -2.42, right: 2.6, top: -2.6, foot: .03, dagger: [2.9, -2.42] },   // what stands halfway has square brackets around it, and a double dagger, as in the books: [right, down]
};
// On a phone the hill is steep, and the three stand over each other, each a little further to the right or to the left. In print the line of the hill goes between their letters.
const PHONE = {
  ...WIDE, eye: { at: [0, .9, 0], rise: 62 }, bounds: [-4.9, -4.9, 4.9, 4.9],
  moments: [[-1.17, 1.95, 1.29], [.34, 1.9, -2.07], [.81, 1.7, 2.97]], far: { O: 300, Br: 245 }, own: 145,
  hill: { from: -3.75, to: 3.75, foot: 4.36, start: 1.47, end: 3.42, top: -1.02, mid: .48, wide: 1 }, energy: { at: [-2.05, 3.1], size: .56, up: -3.32 },
  bracket: { left: -2.11, right: 2.87, top: -3.42, foot: -.84, dagger: [3.11, -3.24] },
};
export const plan = (phone) => (phone ? PHONE : WIDE);
export const FLAT = .7;                  // how high a ball is, for its width
export const RADIUS = { C: .37, O: .44, Ho: .25, Br: .57, H: .25, Me: .44, Et: .52 };   // of the balls; `Ho`: the hydrogen on the oxygen

/* ---- The molecules ---- */
// Three directions: along the way from the oxygen to the bromine, up the page as the reader sees it, and towards him.
const ways = ({ eye: { rise }, turn }) => {
  const a = rise * Math.PI / 180, t = turn * Math.PI / 180, to = V(0, Math.sin(a), Math.cos(a));
  return { way: V(Math.cos(t)).addScaledVector(to, Math.sin(t)), up: V(0, Math.cos(a), -Math.sin(a)), front: V(-Math.sin(t)).addScaledVector(to, Math.cos(t)) };
};
// a smooth course through three values
const course = ([a, b, c], u) => a * (1 - u) * (1 - 2 * u) + 4 * b * u * (1 - u) + c * u * (2 * u - 1);
// Where all atoms are, counted from the carbon, when the reaction has gone so far: `u` is 0 before, .5 halfway, 1 after.
export function molecule(L, u) {
  const { way, up, front } = ways(L), lean = mix(-LEAN, LEAN, u), flat = Math.sqrt(1 - lean * lean), around = (deg) => up.clone().multiplyScalar(Math.cos(deg * Math.PI / 180)).addScaledVector(front, Math.sin(deg * Math.PI / 180));
  const O = way.clone().multiplyScalar(-course([L.far.O, HALF.O, WHOLE.O], u) * PM), bent = (180 - BENT) * Math.PI / 180;
  return {
    C: V(), O, Br: way.clone().multiplyScalar(course([WHOLE.Br, HALF.Br, L.far.Br], u) * PM), Ho: O.clone().addScaledVector(way, -Math.cos(bent) * OWN * PM).addScaledVector(around(L.own), Math.sin(bent) * OWN * PM),
    ...Object.fromEntries(Object.entries(PLACES).map(([what, deg]) => [what, around(deg).multiplyScalar(flat).addScaledVector(way, lean).multiplyScalar(STAYS[what] * PM)])),
  };
}
// The three moments, each atom where it is in the picture
export const moments = (L) => L.moments.map((at, i) => Object.fromEntries(Object.entries(molecule(L, i / 2)).map(([what, p]) => [what, p.add(V(...at))])));
// Which hand a carbon is, by the rules of priority: seen with the hydrogen behind, from the first over the second to the third to the right is R, to the left is S.
export const hand = ({ C, H, ...four }, ranks) => { const [a, b, c] = ranks.map((what) => four[what].clone().sub(C)); return a.dot(b.cross(c)) > 0 ? 'S' : 'R'; };
// Two electrons beside an atom, `out` from its middle along the way: those that the hydroxide brings, on the side of the carbon; and those that the bromide has taken along, on the side where it was bound
const two = (L, at, out) => { const { way, up } = ways(L), on = at.clone().addScaledVector(way, out); return [-.15, .15].map((v) => on.clone().addScaledVector(up, v)); };
export const pair = (L) => two(L, moments(L)[0].O, RADIUS.O + .4), kept = (L) => two(L, moments(L)[2].Br, -RADIUS.Br - .26);
// The free side of the carbon, to which the electrons go
export const free = (L) => { const [{ C }] = moments(L), { way } = ways(L); return C.clone().addScaledVector(way, -RADIUS.C - .04); };
// The place that the reader sees so far to the right of another and above it
export const beside = (L, { x, y, z }, right, over) => ways(L).up.multiplyScalar(over).add(V(x + right, y, z));
// A hoop on the bonds to the three that stay, like the rim of an umbrella: before it leans to one side, halfway it is flat, afterwards it leans to the other. Its point at an angle around the way, counted as in PLACES
export const HOOP = .60;
export const hoop = (L, i, deg) => { const { way, up, front } = ways(L), lean = mix(-LEAN, LEAN, i / 2), t = deg * Math.PI / 180, r = HOOP * Math.sqrt(1 - lean * lean); return moments(L)[i].C.clone().addScaledVector(way, HOOP * lean).addScaledVector(up, Math.cos(t) * r).addScaledVector(front, Math.sin(t) * r); };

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
export const charge = (L, [what, i]) => { const { up, front } = ways(L), r = RADIUS[what], out = .72 * r + .11; return moments(L)[i][what].clone().addScaledVector(V(1), out).addScaledVector(up, out).addScaledVector(front, .3 * r); };
// Where in the scene that lies which the reader sees so far to the right and down, at a height
export const seen = ({ eye }, x, down, y = 0) => { const from = V(...reader(eye)), a = eye.rise * Math.PI / 180, to = V(...eye.at).add(V(x, -down * Math.cos(a), down * Math.sin(a))).sub(from); return from.addScaledVector(to, (y - from.y) / to.y); };
// The arrow after the word "Energy": its outline around its middle, for a letter of the size 1
export const ARROW = [[-.055, .40], [-.055, -.12], [-.2, -.12], [0, -.46], [.2, -.12], [.055, -.12], [.055, .40]];
