// An electric motor, cut across its shaft: what its parts are called and do, where their names stand, and what one sees when one goes up to them.
import { FLOOR, UP, WALL, can, place, plan, rule } from '../plans/motor.js';
import { story } from './motor-story.js';

// What each part is called, and what it does in a few words.
const PARTS = {
  magnet: ['Magnet', 'Stays still, and its field pushes on the coil'], coil: ['Coil', 'One long wire, wound round the iron core'], commutator: ['Commutator', 'A split ring that swaps the current every half turn'],
  brush: ['Brush', 'Rubs on the ring and hands the current on'], core: ['Iron core', 'Leads the field right through the coil'], battery: ['Battery', 'Keeps the current going round'],
  current: ['Current', 'At a dot it comes towards you, at a cross it goes away'], field: ['Field', 'It runs from the north pole to the south pole'], push: ['Push', 'Always at right angles to field and current'],
  gap: ['Gap', 'When it passes the brushes, the current changes direction'], lead: ['Wire to the coil', 'Joins one half of the ring to the coil'], shaft: ['Shaft', 'Turns with the core, and drives the wheel or the fan'], spring: ['Spring', 'Keeps the brush pressed on the ring'], holder: ['Holder', 'Keeps the brush in place, and lets no current through'],
  sheet: ['Iron sheets', 'Thin ones stay cooler than one thick block'], back: ['Back of the coil', 'Each turn goes round here, and up again on the other side'], housing: ['Housing', 'Steel that leads the field back round'], cable: ['Wire', 'Brings the current in, or takes it back'],
};
// From far the small parts count as the one they belong to; the wires do so only where the battery is there, too.
const OWN = { housing: 'magnet', shaft: 'commutator', gap: 'commutator', lead: 'coil', holder: 'brush', spring: 'brush', field: 'magnet', push: 'coil', current: 'coil', back: 'coil', sheet: 'core' };

/* ---- Up close ---- */
// What one sees when one goes up to a part: the middle of it, how many units around it, how steeply and from which side, and the smaller parts with a name there: the place its line goes to, and where the name stands,
// from the middle to the right and down, 1 being as far as one sees. `there` is where one has clicked, or where the line of its name ends: what is there twice one sees where one has clicked.
const near = (L) => {
  const on = (u, v, h) => place(L, [u, v], h), [x, , z] = on(0, 0, 0), side = ([a]) => (a < x ? -1 : 1), end = ([, , c]) => (c < z ? -1 : 1), off = ([a, b, c], d, e, f) => [a + d, b + e, c + f];
  // Current, field and push at one wire of the coil, as three arrows at right angles. They are there only where one looks at them or at the coil (`shows`), all from the same side, so that none stands before another; and each has its name.
  const three = (part, [d, e, f], r, rise) => (there) => { const s = side(there), { at, field, current, push } = rule(L, s); return { at: off(at, d, e, s * f), r, rise, turn: .5, shows: 1, inner: [['current', off(current[s < 0 ? 1 : 0], 0, s < 0 ? -.1 : 0, 0), [-.62, -.92]], ['field', off(field[1], -.1, 0, 0), [1.1, .3]], ['push', off(push[1], 0, 0, -s * .1), s < 0 ? [1, -.7] : [-1, .55]]].filter(([name]) => name !== part) }; };
  const views = {
    magnet: (there) => { const s = side(there); return { at: on(s * 2.05, 0, .1), r: 1.2, rise: 50, turn: -s * .3, inner: [['housing', on(s * 2.96, -.69, UP.housing), [s * 1.05, -.65]], ['field', on(s * 2.08, .37, .3), [s * 1.05, .85]]] }; },
    coil: three('coil', [.05, -.12, 0], .8, 44), current: three('current', [0, .04, 0], .62, 40), field: three('field', [.1, 0, 0], .62, 46), push: three('push', [0, -.05, .14], .62, 46),
    commutator: () => ({ at: on(.05, 0, .55), r: .9, rise: 50, turn: .1, inner: [['gap', on(.55, 0, UP.ring), [.86, -.3], .16], ['shaft', on(-.08, .02, UP.shaft), [-.95, .24]], ['lead', on(-.86, .7, .5), [-.6, .98]]] }),
    brush: (there) => { const e = end(there); return { at: on(0, e * 1.2, .5), r: .72, rise: 50, turn: -.25, inner: [['spring', on(.1, e * 1.46, .55), [1.1, -.45]], ['holder', on(-.22, e * 1.3, UP.holder), [-1.1, .3]]] }; },
    core: () => ({ at: on(-.35, 1.35, 0), r: .95, rise: 38, turn: -.2, inner: [['sheet', on(-.7, 1.17, .1), [-1.25, .1]], ['back', on(-.6, 1.62, -.42), [-1.05, .8]]] }),
    gap: () => ({ at: on(.55, 0, .45), r: .4, rise: 56 }), shaft: () => ({ at: on(0, 0, .7), r: .5, rise: 48 }), lead: () => ({ at: on(.9, -.7, .5), r: .5, rise: 54 }), spring: (there) => ({ at: on(0, end(there) * 1.47, .5), r: .4, rise: 50 }), holder: (there) => ({ at: on(0, end(there) * 1.5, .5), r: .62, rise: 52 }),
    sheet: () => ({ at: on(-.7, 1.2, .05), r: .42, rise: 34, turn: -.4 }), back: () => ({ at: on(-.6, 1.5, -.35), r: .7, rise: 48, turn: -.3 }), housing: (there) => ({ at: there, r: .7, rise: 50 }),
    // Without a battery one sees the whole wire that one has clicked on, from its brush to the plus or the minus at its end.
    ...(L.battery ? { battery: () => ({ at: on(L.battery, 0, .3), r: 1.45, rise: 54, turn: -.13, inner: [['cable', on(L.battery, 1.6, .3), [-.8, .9]]] }), cable: (there) => ({ at: there, r: .8, rise: 54 }) } : { cable: (there) => ({ at: on(1.75, end(there) * 1.95, .3), r: 1.2, rise: 54 }) }),
  };
  return (part, there) => { const view = views[part]?.(there); return view && { rise: 50, turn: 0, inner: [], ...view }; };
};

/* ---- The whole picture ---- */
// `eye`: what one looks at and how steeply; `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest.
// Names: the part, the place on the page where its line ends, how high above it, and where the name stands, counted from the middle of the picture; `over`: they stand in a row above it, with their lines going down.
const LAYOUTS = {
  wide: { fit: { tall: 5.67, wide: 9.4, words: 190 }, rest: -2.09, names: [['core', [-.93, .9], UP.core, [-4.8, 1.75]], ['magnet', [-2.6, -.72], UP.magnet, [-5, -.7]], ['brush', [.12, -.98], UP.brush, [1.62, -1.72]], ['commutator', [.6, -.16], UP.ring, [1.8, -.8]], ['coil', [1.78, .2], UP.coil, [1.94, .38]], ['battery', [5.74, .5], .44, [4.85, .98]]] },
  phone: { fit: { tall: 6.9, wide: 6.5, words: 0 }, rest: -.79, over: true, names: [['magnet', [-2.5, -.72], UP.magnet, [-1.55, -3.3]], ['commutator', [.44, -.44], UP.ring, [.5, -3.3]], ['coil', [1.6, -.4], UP.coil, [2.55, -3.3]]] },
};

export default {
  name: 'motor', parts: PARTS, story, action: 'Switch it on',
  layout(phone) { const L = plan(phone), { names, ...rest } = LAYOUTS[phone ? 'phone' : 'wide']; return { eye: L.eye, ...rest, names: names.map(([part, p, h, to]) => [part, place(L, p, h), to]), near: near(L), own: L.battery ? { ...OWN, cable: 'battery' } : OWN }; },
  ground(phone) { const L = plan(phone); return { bounds: L.bounds, heights: [FLOOR, 1.1], hole: [can(WALL / 3).map((p) => { const [x, , z] = place(L, p, UP.housing); return [x, z]; }).reverse()] }; },
};
