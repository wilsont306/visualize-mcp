// A salt crystal that comes apart in a beaker of water: what its parts are called and do, where their names stand, and how near one can go.
import { cut, field, hyp } from '../sheets.js';
import page from '../book/salt.js';
import { FLOOR, alone, corner, crystal, hydrogens, inside, ion, leaving, plan, shells, spare, surface } from '../plans/salt.js';
import { story } from './salt-story.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  crystal: ['Salt crystal', 'Plus and minus ions by turns, drawn many million times too large'], sodium: ['Sodium ion', 'Na⁺: it gave an electron away, so it is plus'], chloride: ['Chloride ion', 'Cl⁻: it took an electron, so it is minus'],
  corner: ['Corner ion', 'Held by only three neighbours, so it goes first'], hold: ['Its neighbours', 'Three sodium ions still pull it back'],
  shell: ['Water shell', 'About six waters round each ion, on all sides'], water: ['Water molecule', 'H₂O: one minus end, two plus ends'],
  oxygen: ['Oxygen end', 'A little minus, so it holds sodium'], hydrogen: ['Hydrogen end', 'A little plus, so it holds chloride'],
};
// From far, an ion of the crystal counts as the crystal.
const OWN = { sodium: 'crystal', chloride: 'crystal', hold: 'corner' };

/* ---- Up close ---- */
// What one sees when one goes up to a part: the middle of it, how many units around it, how steeply, and the smaller parts with a name there: the place its line goes to, and where the name stands, from the middle to the right and down, 1 being as far as one sees.
// `place` is where one has clicked, or where the line of its name ends: of a thing that is there many times one goes to the next one. All places are counted from things in the plan, so they fit both.
const off = ({ x, y, z }, a = 0, b = 0, c = 0) => [x + a, y + b, z + c], between = (a, b, up = 0) => [(a.x + b.x) / 2, (a.y + b.y) / 2 + up, (a.z + b.z) / 2];
const near = (L, phone) => {
  const next = (all, [x, , z]) => all.reduce((a, b) => (hyp(b.x - x, b.z - z) < hyp(a.x - x, a.z - z) ? b : a)), [[l, j]] = leaving(L), out = corner(L), floating = shells(L), lone = alone(L), one = (what, place) => next(crystal(L).filter((o) => o.open && o.what === what), place);
  const ends = [out, ...floating].flatMap((ion) => ion.waters.map((o) => ({ ...o, ion }))), [holds] = hydrogens(L, out.waters.at(-1)), [tip] = hydrogens(L, lone);   // `ends`: each water, and the ion that it holds; `holds`: the hydrogen with which the lowest one holds the corner ion
  const views = {
    crystal: () => ({ at: off(ion(L, [l, 2, phone ? 1.5 : 2]), 0, -.35, .1), r: 1.5, inner: phone ? [['chloride', off(ion(L, [l, j, 1]), -.2, 0, .3), [-.8, .8]], ['sodium', off(ion(L, [l, j, 2]), .08, 0, .17), [.4, .8]]] : [['chloride', off(ion(L, [l, j, 0]), .02, 0, .3), [-.72, .97]], ['sodium', off(out.home, .04, .04 - L.step, .16), [.95, .97]]] }),
    sodium: (place) => ({ at: off(one('Na', place)), r: .5 }), chloride: (place) => ({ at: off(one('Cl', place)), r: .62 }),
    corner: () => ({ at: off(out, phone ? -.2 : -.3, -.2, .02), r: phone ? 1.15 : 1.05, inner: [['hold', off(out.home, -.5, .07, .16), phone ? [-1.13, .95] : [-.9, .93]], ['hydrogen', off(holds, -.07, .04, .15), phone ? [.86, .69] : [.74, .65]]] }), hold: () => ({ at: off(out, -.6, -.25, -.05), r: .72 }),
    shell: (place) => {
      const o = next(floating, place), [right, held] = o.waters, end = o.what === 'Na' ? hydrogens(L, held)[1] : hydrogens(L, right)[0];
      return { at: off(o, 0, -.12), r: .97, inner: [['oxygen', off(held, -.16, .1, .1), phone ? [-.31, .88] : [-.2, 1.05]], ['hydrogen', off(end, .1, .05, .06), phone ? [.74, .88] : [1.29, .93]]] };
    },
    oxygen: (place) => { const o = next([...ends, lone], place); return { at: o.ion ? between(o, o.ion) : off(o), r: .5 }; }, hydrogen: (place) => { const h = next([...ends, lone].flatMap((o) => hydrogens(L, o).map((h) => ({ ...h, ion: o.ion ?? o }))), place); return { at: between(h, h.ion), r: .5 }; },
    water: () => ({ at: off(lone, -.03, 0, .06), r: .5, inner: [['oxygen', off(lone, .15, .15, -.02), [1, -.9]], ['hydrogen', off(tip, -.07, .05, .1), phone ? [-.6, -1.1] : [-.8, 1]]] }),
  };
  return (part, place) => { const view = views[part]?.(place); return view && { rise: 55, turn: 0, inner: [], ...view }; };
};

/* ---- The whole picture ---- */
// `eye`: what one looks at and how steeply; `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest: between two columns of ions.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture; `over`: they stand in a row above it, with their lines going down.
const sodium = (L) => shells(L).find(({ what }) => what === 'Na');
const LAYOUTS = {
  wide: (L) => ({ fit: { tall: 5.42, wide: 10, words: 234 }, rest: -1.44,
    names: [['chloride', off(ion(L, [2, 2, 0]), -.3, .1), [-4.5, -.65]], ['sodium', off(ion(L, [2, 3, 0]), -.12, .04, .17), [-4.5, .55]], ['crystal', off(ion(L, [2, 4, 0]), .36, 0, .16), [-4.5, 1.75]], ['corner', off(corner(L), -.06, 0, .35), [4.3, 1.74]], ['shell', off(sodium(L), .5, .1, -.3), [4.4, .05]], ['water', off(alone(L), .15, .1), [4.4, -1.8]]] }),
  phone: (L) => ({ fit: { tall: 6.9, wide: 6.4, words: 8 }, rest: -.53, over: true,
    names: [['crystal', off(ion(L, [2, 0, 0]), -.2, .1, -.15), [-2.35, -3.4]], ['corner', off(corner(L), -.14, .1, -.12), [.5, -3.4]], ['shell', off(sodium(L), .1, .1, -.7), [2.3, -3.4]]] }),
};

export default {
  name: 'salt', page, parts: PARTS, own: OWN, story, action: 'Drop it in water', layout(phone) { const L = plan(phone); return { eye: L.eye, ...LAYOUTS[phone ? 'phone' : 'wide'](L), near: near(L, phone) }; },
  // the page is open where the water is
  ground(phone) { const L = plan(phone), wall = inside(L), top = surface(L), { half, foot, flare } = L.glass, x = half + flare + .3, wet = cut(field((x, z) => Math.max(wall(x, z), top(x) - z), [-x, L.water - .3, x, foot + .3], .05)); return { bounds: L.bounds, heights: [FLOOR, 1.2], hole: wet.map(({ outer }) => spare(outer).reverse()) }; },
};
