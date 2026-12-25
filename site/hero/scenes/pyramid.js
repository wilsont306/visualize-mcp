// Khufu's pyramid, cut open: what its parts are called and what is known of them, where their names stand, and how near one can go.
import { lift } from '../sheets.js';
import print from '../book/pyramid.js';
import { DEEP, HEART, LINED, at, cased, core, dug, eye, lined, page, seen, stone, way } from '../plans/pyramid.js';
import { story } from './pyramid-story.js';

// What each part is called, and one thing to know about it. What nobody knows is said so.
const PARTS = {
  king: ['King’s Chamber', 'All of red granite; an empty coffin stands in it'], gallery: ['Grand Gallery', 'A passage 48 m long and 8.6 m high'], queen: ['Queen’s Chamber', 'Only a name: no queen lay here'],
  mouth: ['Entrance', '17 m up, on the north side'], pit: ['Unfinished chamber', 'Cut 30 m down in the rock, then given up'], casing: ['White casing', 'Smooth stone outside; nearly all of it is gone'], person: ['A person', '1.7 m tall, drawn to the same scale'], visitor: ['A person', '1.7 m tall; the pyramid was 147 m high'],
  spaces: ['Five low spaces', 'Why there are five is not certain'], roof: ['Leaning roof', 'Leads the weight to both sides'], coffin: ['Stone coffin', 'Empty, and its lid is gone'], plug: ['Granite blocks', 'Slid down to close the way up'],
  crack: ['Cracked beams', 'All nine are cracked, and all are still up'], unseen: ['Hidden space', 'Found with cosmic rays in 2017; nobody has reached it yet'], steps: ['Stepped walls', 'Seven courses, each 7.5 cm further in'], shaft: ['Narrow shafts', '20 cm wide: nobody knows what for'], niche: ['Niche', 'What stood in it is not known'], well: ['Rough shaft', 'Maybe the workers’ way out'],
  slabs: ['Leaning slabs', 'Two pairs, seen from the side; likely to keep the weight off the way in'], hidden: ['Hidden corridor', 'About 9 m long; cosmic rays showed that it is there'],
  way: ['Passage', 'Only 1.2 m high, so one has to stoop'], ante: ['Antechamber', 'Grooves in its walls, likely for slabs that could shut the way'], blind: ['Dead end', '16\u00a0m long and less than 1\u00a0m high; it leads nowhere'], stone: ['Core', 'Limestone from next door, roughly cut'], rock: ['Bedrock', 'The hill of limestone it all stands on'],
};
// From far the small parts count as the one they belong to.
const OWN = { spaces: 'king', roof: 'king', coffin: 'king', crack: 'king', niche: 'queen', steps: 'gallery', slabs: 'mouth', hidden: 'mouth' };

/* ---- The whole picture, and from near: the middle of what is seen, how much around it, how steeply, and the smaller parts with a name there. `spot`: a place of the plan as it is at a height ---- */
const near = (spot) => ({
  king: { at: spot(-9, 53.6, .2), r: .44, rise: 54, inner: [['roof', spot(-15.4, 63.4, .3), [.68, -.42]], ['spaces', spot(-12.9, 58.45, HEART), [.68, -.17]], ['crack', spot(-12.6, 49.7, HEART), [.68, .1]], ['coffin', spot(-11.2, 43.7, HEART), [.68, .37]]] }, crack: { at: spot(-11, 49.2, .25), r: .16, rise: 48 },
  roof: { at: spot(-11, 62.5, .3), r: .24 }, spaces: { at: spot(-11, 55.4, .25), r: .26 }, coffin: { at: spot(-10.6, 45.4, .22), r: .15 },
  gallery: { at: spot(17, 40, .2), r: .95, rise: 54, inner: [['unseen', spot(10, 62.5, .3), [1.1, -.85]], ['steps', spot(9, 44, .2), [.33, .84]], ['person', spot(22, 32.2, LINED), [-.3, .8], .055]] }, steps: { at: spot(16, 39, .2), r: .25, rise: 48 }, unseen: { at: spot(21, 58, .25), r: .62, rise: 54 }, person: { at: spot(22, 34, .16), r: .2, rise: 48 },
  ante: { at: spot(-4.4, 45, .2), r: .2, rise: 54 }, queen: { at: spot(0, 25.2, .2), r: .24, inner: [['niche', spot(-1, 22.4, .18), [.32, .12]]] }, niche: { at: spot(-.6, 23.8, .18), r: .12 },
  mouth: { at: spot(90, 14.5, .25), r: .72, rise: 54, inner: [['slabs', spot(90.7, 24, DEEP + .08), [-.5, -.7]], ['hidden', spot(83, 20.95, DEEP), [.42, -.86]], ['plug', spot(72.4, 6.8, lined(6.8)), [.5, .72]], ['way', spot(84, 9.2, way(9.2)), [-.3, .46]], ['visitor', spot(126, 1, .02), [-1.12, .02], .055]] }, visitor: { at: spot(117, 5, .1), r: .3, rise: 54 }, plug: { at: spot(72.5, 6.9, lined(6.9)), r: .2 },
  slabs: { at: spot(89.4, 21.8, .22), r: .2, inner: [['hidden', spot(84.5, 20.95, DEEP), [.55, .62]]] }, hidden: { at: spot(86.6, 21.8, .2), r: .2 },
  pit: { at: spot(-3, -27, -.3), r: .5, rise: 62, inner: [['rock', spot(-24, -22, -.25), [.75, -.3]], ['well', spot(21.5, -20, dug(-20)), [-.75, -.4]]] }, blind: { at: spot(-14.5, -29.5, -.3), r: .4, rise: 62 }, well: { at: spot(33, 2, 0), r: .95, rise: 54 },
});
// What there is much of, one sees there where one has pointed; and who points at the front of the casing sees the stones over it. `sees`: which place of the plan that is.
const here = (spot, sees) => ({
  casing(at) { const [n, low] = sees(at), h = Math.max(2, low), place = core([n, h]); return { at: spot(n, h, cased(h, n > 0)), r: .42, inner: [['stone', spot(...place, stone(place)[0]), [Math.sign(n) * .6, .72]]] }; },
  stone: (at) => ({ at, r: .3 }), rock: ([x, y, z]) => ({ at: [x, y, Math.min(z, 2.45)], r: .55 }), way: (at) => ({ at, r: .32 }), shaft: (at) => ({ at, r: .36 }),
});
const wide = (spot) => ({
  eye: eye(false), fit: { tall: 6.3, wide: 10, words: 200 }, rest: -.95, near: near(spot),
  names: [['gallery', spot(36.5, 28.2, LINED), [-3.35, -1.62]], ['mouth', spot(99.3, 16.9, LINED), [-5.0, .1]], ['casing', spot(-39.5, 93.6, cased(93.6)), [2.95, -2.05]], ['king', spot(-14.4, 47.2, HEART), [3.85, -.98]], ['queen', spot(-3.6, 23.6, LINED), [4.6, .1]], ['pit', spot(-5.2, -29.4, -.3), [4.95, 2.05], .17]],
});
const small = (spot) => { const from = near(spot); return {
  eye: eye(true), fit: { tall: 7.4, wide: 8.7, words: 0 }, rest: -.6,
  names: [['king', spot(-13.2, 55.2, HEART), [1.2, -2.95]], ['gallery', spot(36.5, 28.2, LINED), [-1.35, -2.95]], ['mouth', spot(99.3, 16.9, LINED), [-3.3, -1.98]], ['pit', spot(-5.2, -29.4, -.3), [.62, 2.8], .17]],
  // … a little further to the left there, so that the names have room beside it, and without the person outside, who does not come into the picture
  near: { ...from, mouth: { ...from.mouth, inner: from.mouth.inner.slice(0, 4) }, king: { ...from.king, at: spot(-13.4, 53.6, .2) }, pit: { at: spot(7, -19, -.2), r: .8, rise: 60, inner: [['rock', spot(-2.5, -15.5, -.2), [.55, -.36]], ['well', spot(23.7, -15.4, dug(-15.4)), [-.16, -.62]]] } },
}; };

export default {
  name: 'pyramid', page: print, action: 'Walk in',
  parts: PARTS, own: OWN, story,
  layout(phone) {
    const { to } = lift(eye(phone)), spot = (n, h, y) => to(...at([n, h]), y), { near, ...all } = (phone ? small : wide)(spot), there = here(spot, seen(phone));
    return { ...all, near(part, place) { const one = near[part] ?? there[part]?.(place); return one && { rise: 50, turn: 0, inner: [], ...one }; } };
  },
  ground: () => ({ bounds: [-5.9, -3.7, 5.9, 3.7], heights: [-.9, .75], hole: [page().map(at)] }),
};
