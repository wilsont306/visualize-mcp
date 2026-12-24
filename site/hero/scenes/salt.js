// A salt crystal that comes apart in a glass of water: what its parts are called and do, where their names stand, and how near one can go.
import { cut, field } from '../sheets.js';
import { alone, corner, inside, ion, plan, shells, spare, surface } from '../plans/salt.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  crystal: ['Salt crystal', 'Plus and minus ions, stacked by turns'], sodium: ['Sodium ion', 'Na⁺: it gave an electron away, so it is plus'], chloride: ['Chloride ion', 'Cl⁻: it took an electron, so it is minus'],
  corner: ['Corner ion', 'Held by only three neighbours, so it goes first'], hold: ['Its neighbours', 'Three sodium ions still pull it back'],
  shell: ['Water shell', 'About six waters wrap round each ion'], water: ['Water molecule', 'H₂O: one minus end, two plus ends'],
  oxygen: ['Oxygen end', 'A little minus, so it turns to sodium'], hydrogen: ['Hydrogen end', 'A little plus, so it turns to chloride'],
};
// From far, an ion of the crystal counts as the crystal.
const OWN = { sodium: 'crystal', chloride: 'crystal', hold: 'corner' };

const TURN = -.36;                      // from this side one sees all three neighbours of the corner ion
// Near: the middle of what is seen, how much around it, how steeply and from which side, and the smaller parts with a name there. Places are counted from the thing itself, as both plans have it.
const near = (L, phone) => {
  const off = ({ x, y, z }, a = 0, b = 0, c = 0) => [x + a, y + b, z + c], na = ion(L, L.seen.Na), cl = ion(L, L.seen.Cl), out = corner(L), all = shells(L), [plus, minus] = ['Na', 'Cl'].map((what) => all.find((o) => o.what === what)), lone = alone(L), middle = L.corner[0] + (phone ? 1.5 : 1.52);
  return {
    crystal: { at: [middle, .3, L.corner[1] - 1], r: 1.5, rise: 52, inner: [['sodium', off(na, .11, .08, -.10), phone ? [.95, -1.3] : [-.5, -1.55]], ['chloride', off(cl, .25, .02, .07), phone ? [.8, 1.3] : [1.3, 1.25]]] }, sodium: { at: off(na), r: .5, rise: 50 }, chloride: { at: off(cl), r: .62, rise: 50 },
    corner: { at: off(out, .02, -.16, .06), r: 1, rise: 54, turn: TURN, inner: [['hold', off(out.home, -.46, .07, .06), phone ? [-.6, 1] : [-.95, .98]], ['hydrogen', off(out, .39, 0, -.03), phone ? [.6, -1.1] : [1.3, -.72]]] }, hold: { at: off(out, -.16, -.2, .2), r: .62, rise: 52, turn: TURN },
    shell: { at: off(plus, -.1, -.12), r: phone ? .95 : 1.05, rise: 54, inner: [['oxygen', off(plus, -.1, -.04, .52), phone ? [-.3, .85] : [-.9, 1.02]], ['hydrogen', off(plus, .71, -.25, .29), phone ? [.72, .85] : [1.2, .9]]] },
    oxygen: { at: off(plus, 0, -.12, .27), r: .5, rise: 52 }, hydrogen: { at: off(minus, .07, -.08, .42), r: .5, rise: 52 },
    water: { at: off(lone, -.03, 0, .06), r: .5, rise: 56, inner: [['oxygen', off(lone, .15, .15, -.02), [.5, -.45]], ['hydrogen', off(lone, -.32, 0, .13), phone ? [-.3, -.55] : [-.4, .5]]] },
  };
};

// `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture.
const WIDE = {
  eye: { at: [0, -.12, .10], rise: 60 }, fit: { tall: 5.67, wide: 10.06, words: 234 }, rest: -1.38, parts: PARTS, own: OWN, near: near(plan(false), false),
  names: [['sodium', [-3.80, .5, .30], [-4.75, -.85]], ['chloride', [-3.9, .5, .82], [-4.95, .55]], ['crystal', [-3.62, -.35, 2.1], [-5.05, 1.9]], ['corner', [.05, .53, .28], [.62, -2.6]], ['shell', [3.86, .1, -1.32], [4.75, -2.05]], ['water', [2.25, .05, .34], [4.95, -.12]]],
};
const PHONE = {
  ...WIDE, eye: { at: [0, -.12, .06], rise: 62 }, fit: { tall: 6.9, wide: 6.4, words: 8 }, rest: -.5, near: near(plan(true), true),
  names: [['corner', [.18, .58, 1.1], [-.6, -3.4]], ['shell', [1.8, .12, -1.7], [1.7, -3.4]], ['crystal', [.70, -.1, 2.28], [1.36, 3.36]]],
};

export default {
  name: 'salt', action: 'Drop it in water', layout: (phone) => (phone ? PHONE : WIDE),
  // the page is open where the water is
  ground(phone) { const L = plan(phone), wall = inside(L), top = surface(L), { half, foot } = L.glass, wet = cut(field((x, z) => Math.max(wall(x, z), top(x) - z), [-half - .3, L.water - .3, half + .3, foot + .3], .05)); return { bounds: L.bounds, hole: wet.map(({ outer }) => spare(outer).reverse()) }; },
};
