// An SN2 reaction in three moments on its hill of energy: what its parts are called and do, where their names stand, and how near one can go.
import { BRACKET, free, moments, plan, seen } from '../plans/sn2.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  nucleophile: ['Nucleophile', 'Hydroxide, HO⁻: it brings two electrons along'], pair: ['Electron pair', 'These two electrons become the new bond'], backside: ['Backside', 'The free side of the carbon, straight across from the bromine'],
  halfway: ['Transition state', 'Halfway: one bond half made, the other half broken'], inversion: ['Inversion', 'The other three have flipped, like an umbrella in the wind'],
  leaving: ['Leaving group', 'Bromine: it goes, and takes two electrons with it'], hill: ['Energy', 'Halfway is the top: from there it goes down on either side'],
};
const OWN = { pair: 'nucleophile' };

const off = ({ x, y, z }, a = 0, b = 0, c = 0) => [x + a, y + b, z + c];
const near = (L) => { const [before, halfway, after] = moments(L), at = (p) => p.toArray(), views = {
  nucleophile: () => ({ at: at(before.O), r: 1 }), pair: () => ({ at: at(before.O), r: .7 }), backside: () => ({ at: at(before.C), r: 1.7 }), halfway: () => ({ at: at(halfway.C), r: 2.2 }), inversion: () => ({ at: at(after.C), r: 1.9 }), leaving: () => ({ at: at(after.Br), r: 1 }), hill: () => ({ at: [0, .4, 1], r: 2.4 }),
}; return (part, place) => { const view = views[part]?.(place); return view && { rise: 55, turn: 0, inner: [], ...view }; }; };

const LAYOUTS = {
  wide: (L) => { const [before, , after] = moments(L); return { fit: { tall: 5.86, wide: 12.9, words: 16 }, rest: -.98,
    names: [['nucleophile', off(before.O, -.1, .1), [-5.05, -.72]], ['backside', off(free(L)), [-3.5, -.95]], ['halfway', seen(L, BRACKET.right, -1.2, .08).toArray(), [3.5, -1.85]], ['inversion', off(after.Me, -.02, .3), [3.95, -1.0]], ['leaving', off(after.Br, -.24, .34), [5.35, -.55]]] }; },
};
LAYOUTS.phone = LAYOUTS.wide;

export default {
  name: 'sn2', parts: PARTS, own: OWN, layout(phone) { const L = plan(phone); return { eye: L.eye, ...LAYOUTS[phone ? 'phone' : 'wide'](L), near: near(L, phone) }; },
  ground(phone) { const L = plan(phone); return { bounds: L.bounds, heights: L.heights }; },
};
