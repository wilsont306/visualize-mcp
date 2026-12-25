// An SN2 reaction in three moments on its hill of energy: what its parts are called and do, where their names stand, and how near one can go.
import { V } from '../sheets.js';
import { beside, free, hoop, kept, moments, pair, plan, seen } from '../plans/sn2.js';
import { story } from './sn2-story.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  nucleophile: ['Nucleophile', 'Hydroxide, HO⁻: it brings two electrons along'], backside: ['Backside', 'The free side of the carbon, straight across from the bromine'], halfway: ['Transition state', 'Halfway: one bond half made, the other half broken'],
  inversion: ['Inversion', 'H and the carbon groups CH₃ and C₂H₅ stay, but flip like an umbrella in the wind'], leaving: ['Leaving group', 'Bromine: it goes, and takes two electrons with it'], hill: ['Energy', 'Halfway costs the most, and from there it goes downhill'],
  pair: ['Electron pair', 'These two electrons become the new bond'], front: ['Front', 'No way in here: the bromine is in the way'], made: ['Half-made bond', 'Oxygen and carbon begin to share two electrons'], broken: ['Half-broken bond', 'The bromine is taking both electrons of this bond'],
  plane: ['Flat', 'H, CH₃ and C₂H₅ lie in one plane, 120° apart'], bond: ['New bond', 'Made of the two electrons that the hydroxide brought'], kept: ['Electron pair', 'The two electrons of the old bond'],
  s: ['Before: S', 'Like a left glove, it fits one hand only. S is for sinister, Latin for left'], r: ['After: R', 'Like a left glove pulled inside out: now it fits the right hand. R is for rectus, right'],
};
// From far the small parts count as the one they belong to.
const OWN = { pair: 'nucleophile', made: 'halfway', broken: 'halfway', plane: 'halfway', bond: 'inversion', kept: 'leaving', s: 'backside', r: 'inversion' };

/* ---- Up close ---- */
// What one sees when one goes up to a part: the middle of it, how many units around it, how steeply and from which side, and the smaller parts with a name there: the place its line goes to, and where the name stands,
// from the middle to the right and down, 1 being as far as one sees. `place` is where one has clicked, or where the line of its name ends: the bromine is there twice as the leaving group, and one goes to the nearer.
// On a computer one sees far to both sides, and never more than 1.5 units up and down, so that what is only there up close is there in the lowest box too (`NEAR` in sn2-parts.js); in the narrowest box a name has room only at the right of the words. On a phone there is more room under a part than beside it.
const off = ({ x, y, z }, a = 0, b = 0, c = 0) => [x + a, y + b, z + c], between = (a, b, u = .5) => a.clone().lerp(b, u);
const near = (L, phone) => {
  const [before, halfway, after] = moments(L), two = pair(L), took = kept(L), made = off(between(halfway.O, halfway.C, .47)), broken = off(between(halfway.C, halfway.Br, .42)), fresh = off(between(after.O, after.C, .55)), flat = hoop(L, .5, 110).toArray(), first = (place) => V(...place).distanceTo(before.Br) < V(...place).distanceTo(after.Br);
  const high = phone ? { rise: 71, turn: -.3 } : { rise: 67 };                 // on what is there afterwards one looks from higher up: then the two electrons of the bromide stand clear of CH3, and the new bond of the hydrogen
  const over = { rise: 64, turn: .1 };                                         // and on what stands halfway a little from the right as well: then the charge of the bromine stands clear of the brackets and of the double dagger
  const views = phone ? {
    nucleophile: () => ({ at: off(before.O, .97, 0, -.24), r: 1.55, inner: [['pair', off(two[1]), [-.32, -.75]]] }),
    backside: () => ({ at: off(before.C, -.16, -.1, .25), r: 1.95, inner: [['pair', off(two[1]), [-.7, .68]], ['front', beside(L, before.Br, .3, -.36).toArray(), [.55, .42]]] }),
    halfway: () => ({ at: off(halfway.C, .6, -.1, .25), r: 2.2, ...over, inner: [['made', made, [-.52, -.74]], ['broken', broken, [.08, .65]], ['plane', flat, [-.7, .25]]] }),
    inversion: () => ({ at: off(after.C, .72, -.1, .2), r: 1.85, ...high, inner: [['bond', fresh, [-.76, .7]]] }), leaving: (place) => (first(place) ? { at: off(before.Br, -.42, 0, -.34), r: 1.4 } : { at: off(after.Br, -1, 0, -.1), r: 1.6, ...high, inner: [['kept', off(took[1]), [.3, -.78]]] }), hill: () => ({ at: [-.35, .4, .6], r: 2.8, rise: 70 }),
  } : {
    nucleophile: () => ({ at: off(before.O, .56), r: 1.25, inner: [['pair', off(two[1]), [.1, -.9]]] }),
    backside: () => ({ at: off(before.C, -.53, -.2, .3), r: 1.42, turn: -.15, inner: [['pair', off(two[1]), [-1.5, .8]], ['front', beside(L, before.Br, .2, -.4).toArray(), [1.45, .75]]] }),
    halfway: () => ({ at: off(halfway.C, .42, -.1, -.05), r: 1.5, ...over, inner: [['made', made, [-.7, -.85]], ['broken', broken, [.18, .69]], ['plane', flat, [-.75, .3]]] }),
    inversion: () => ({ at: off(after.C, .71, -.1, .15), r: 1.34, ...high, inner: [['bond', fresh, [-.9, .3]]] }), leaving: (place) => (first(place) ? { at: off(before.Br, -.4), r: 1.15 } : { at: off(after.Br, -1.15, 0, .1), r: 1.2, ...high, inner: [['kept', off(took[1]), [.55, -1]]] }), hill: () => ({ at: [2, .4, 1.2], r: 2.1, rise: 52 }),
  };
  const small = (a, b) => (phone ? a : b);                                    // what is written on a ball is never cut in two
  Object.assign(views, {
    pair: () => ({ at: off(between(...two), ...small([0], [-.2, 0, -.07])), r: small(.8, .6) }), front: () => ({ at: off(before.Br, ...small([-.17, 0, -.43], [-1.17, 0, .12])), r: small(1.1, 1.2) }), made: () => ({ at: off(V(...made), ...small([.27, 0, .3], [.07, 0, -.05])), r: small(1.3, .95), ...over }), broken: () => ({ at: off(V(...broken), ...small([0, 0, .6], [.25, 0, -.05])), r: small(1.55, 1.15), ...over }), plane: () => ({ at: off(halfway.C, ...small([.65, -.1, .3], [.62, -.1, 0])), r: small(1.8, 1.4), ...over }),
    bond: () => ({ at: off(V(...fresh), ...small([.35, 0, .3], [.45, 0, -.1])), r: small(1.2, .95), rise: 60, turn: .15 }), kept: () => ({ at: off(between(...took), ...small([-.13, 0, .3], [-.39, 0, .06])), r: small(1.2, 1), turn: -.15, ...high }),
    s: () => ({ at: off(before.C, ...small([-.3, -.1, .25], [0, -.2, .3])), r: small(2.05, 1.42), rise: 60 }), r: () => ({ at: off(after.C, ...small([.58, -.1, .25], [.35, -.2, .3])), r: small(2.05, 1.42), rise: 64 }),   // both hands from equally near, each with all four that it holds
  });
  return (part, place) => { const view = views[part]?.(place); return view && { rise: 56, turn: 0, inner: [], ...view }; };
};

/* ---- The whole picture ---- */
// `eye`: what one looks at and how steeply; `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest: in the new bond of the transition state.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture.
const LAYOUTS = {
  wide: (L) => { const [before, , after] = moments(L); return { fit: { tall: 5.86, wide: 13.2, words: 16 }, rest: -.87,
    names: [['nucleophile', beside(L, before.O, -.02, .33).toArray(), [-5.72, -.6]], ['backside', off(free(L)), [-4.02, -1.2]], ['halfway', seen(L, L.bracket.right, -1.62, .08).toArray(), [3.44, -1.85]], ['inversion', beside(L, after.C, .25, -.2).toArray(), [3.56, 1.35]], ['leaving', beside(L, after.Br, .1, .43).toArray(), [5.47, -1.2]]] }; },
  phone: (L) => { const [before, , after] = moments(L); return { fit: { tall: 10.7, wide: 8.2, words: 8 }, rest: -.29,
    names: [['nucleophile', beside(L, before.O, -.02, .33).toArray(), [-4, -1.21]], ['halfway', seen(L, L.bracket.right, L.bracket.top, .08).toArray(), [4, -4.85]], ['leaving', beside(L, after.Br, .04, .43).toArray(), [4, .05]]] }; },
};

export default {
  name: 'sn2', parts: PARTS, own: OWN, action: 'Make it react', story, layout(phone) { const L = plan(phone); return { eye: L.eye, ...LAYOUTS[phone ? 'phone' : 'wide'](L), near: near(L, phone) }; },
  ground(phone) { const L = plan(phone); return { bounds: L.bounds, heights: L.heights }; },
};
