// An SN2 reaction in three moments on its hill of energy: what its parts are called and do, where their names stand, and how near one can go.
import { free, hoop, kept, moments, pair, plan, seen } from '../plans/sn2.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  nucleophile: ['Nucleophile', 'Hydroxide, HO⁻: it brings two electrons along'], backside: ['Backside', 'The free side of the carbon, straight across from the bromine'], halfway: ['Transition state', 'Halfway: one bond half made, the other half broken'],
  inversion: ['Inversion', 'The other three have flipped, like an umbrella in the wind'], leaving: ['Leaving group', 'Bromine: it goes, and takes two electrons with it'], hill: ['Energy', 'Halfway costs the most, and from there it goes downhill'],
  pair: ['Electron pair', 'These two electrons become the new bond'], front: ['Front', 'No way in here: the bromine is in the way'], made: ['Half-made bond', 'Oxygen and carbon begin to share two electrons'], broken: ['Half-broken bond', 'The bromine is pulling its two electrons away'],
  plane: ['Flat', 'H, CH₃ and C₂H₅ lie in one plane, 120° apart'], bond: ['New bond', 'Made of the two electrons that the hydroxide brought'], kept: ['Electron pair', 'The two electrons of the old bond'],
};
// From far the small parts count as the one they belong to.
const OWN = { pair: 'nucleophile', made: 'halfway', broken: 'halfway', plane: 'halfway', bond: 'inversion', kept: 'leaving' };

/* ---- Up close ---- */
// What one sees when one goes up to a part: the middle of it, how many units around it, how steeply and from which side, and the smaller parts with a name there: the place its line goes to, and where the name stands,
// from the middle to the right and down, 1 being as far as one sees. `place` is where one has clicked, or where the line of its name ends: the bromine is there twice as the leaving group.
const off = ({ x, y, z }, a = 0, b = 0, c = 0) => [x + a, y + b, z + c], between = (a, b, u = .5) => a.clone().lerp(b, u);
const near = (L) => {
  const [before, halfway, after] = moments(L), [, two] = pair(L), [took] = kept(L);
  const views = {
    nucleophile: () => ({ at: off(between(before.O, two, .4)), r: 1.05, inner: [['pair', off(two), [1.1, .7]]] }), pair: () => ({ at: off(between(...pair(L))), r: .55 }),
    backside: () => ({ at: off(before.C, -.35, -.2), r: 1.75, turn: -.3, inner: [['pair', off(two), [-1.1, .9]], ['front', off(before.Br, .1, .2), [1.3, .7]]] }), front: () => ({ at: off(before.Br), r: 1.1 }),
    halfway: () => ({ at: off(halfway.C, .1, -.1, .3), r: 1.65, inner: [['made', off(between(halfway.O, halfway.C, .52)), [-.51, .42]], ['broken', off(between(halfway.C, halfway.Br, .42)), [.42, .36]], ['plane', hoop(L, 1, 225).toArray(), [.42, .62]]] }),
    made: () => ({ at: off(between(halfway.O, halfway.C)), r: .8 }), broken: () => ({ at: off(between(halfway.C, halfway.Br, .4)), r: .85 }), plane: () => ({ at: off(halfway.C), r: 1.1 }),
    inversion: () => ({ at: off(after.C, 0, -.1, .3), r: 1.55, inner: [['bond', off(between(after.O, after.C, .55)), [-.8, -.85]]] }), bond: () => ({ at: off(between(after.O, after.C)), r: .75 }),
    leaving: ([x]) => (x < 0 ? { at: off(before.Br), r: 1.1 } : { at: off(after.Br, -.1), r: 1.15, inner: [['kept', off(took), [-.44, .55]]] }), kept: () => ({ at: off(between(...kept(L))), r: .55 }),
    hill: () => ({ at: [.3, .4, 1.2], r: 2.1, rise: 52 }),
  };
  return (part, place) => { const view = views[part]?.(place); return view && { rise: 56, turn: 0, inner: [], ...view }; };
};

/* ---- The whole picture ---- */
// `eye`: what one looks at and how steeply; `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them, which here stand over the picture; `rest`: how far beside the middle the line comes to rest: in the new bond of the transition state.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture; `over`: they stand in a row above it, with their lines going down.
const LAYOUTS = {
  wide: (L) => { const [before, , after] = moments(L); return { fit: { tall: 5.86, wide: 12.9, words: 16 }, rest: -.98,
    names: [['nucleophile', off(before.O, -.1, .1), [-5.05, -.72]], ['backside', off(free(L)), [-3.5, -.95]], ['halfway', seen(L, L.bracket.right, -1.2, .08).toArray(), [3.5, -1.85]], ['inversion', off(after.Me, -.02, .3), [3.95, -1.0]], ['leaving', off(after.Br, -.24, .34), [5.35, -.55]]] }; },
  phone: (L) => { const [before, halfway, after] = moments(L); return { fit: { tall: 9.6, wide: 8.2, words: 8 }, rest: -.95, over: true,
    names: [['nucleophile', off(before.O, -.1, .1), [-2.6, -4.4]], ['halfway', off(halfway.C, .02, .2, -.2), [-.1, -4.4]], ['leaving', off(after.Br, -.24, .34), [2.95, -4.4]]] }; },
};

export default {
  name: 'sn2', parts: PARTS, own: OWN, layout(phone) { const L = plan(phone); return { eye: L.eye, ...LAYOUTS[phone ? 'phone' : 'wide'](L), near: near(L, phone) }; },
  ground(phone) { const L = plan(phone); return { bounds: L.bounds, heights: L.heights }; },
};
