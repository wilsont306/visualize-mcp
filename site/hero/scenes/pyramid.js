// Khufu's pyramid, cut open: what its parts are called and what is known of them, where their names stand, and how near one can go.
import { HEART, LINED, at, eye, page, sight } from '../plans/pyramid.js';
import { story } from './pyramid-story.js';

// What each part is called, and one thing to know about it. What nobody knows is said so.
const PARTS = {
  king: ['King’s Chamber', 'All of red granite; an empty coffin stands in it'], gallery: ['Grand Gallery', 'A passage 48 m long and 8.6 m high'], queen: ['Queen’s Chamber', 'Only a name: no queen lay here'],
  mouth: ['Entrance', '17 m up, on the north side'], pit: ['Unfinished chamber', 'Cut 30 m down in the rock, then given up'], casing: ['White casing', 'Smooth stone outside; nearly all of it is gone'], person: ['A person', '1.7 m tall, drawn to the same scale'], visitor: ['A person', '1.7 m tall; the pyramid was 147 m high'],
  spaces: ['Five low spaces', 'Why there are five is not certain'], roof: ['Leaning roof', 'Leads the weight to both sides'], coffin: ['Stone coffin', 'Empty, and its lid is gone'], plug: ['Granite blocks', 'Slid down to close the way up'],
  crack: ['Cracked beams', 'All nine are cracked, and all are still up'], unseen: ['Hidden space', 'Found with cosmic rays in 2017; nobody has been in it'], steps: ['Stepped walls', 'Seven courses, each 7.5 cm further in'], shaft: ['Narrow shafts', '20 cm wide: nobody knows what for'], niche: ['Niche', 'What stood in it is not known'], well: ['Rough shaft', 'Maybe the workers’ way out'],
  way: ['Passage', 'Only 1.2 m high, so one has to stoop'], stone: ['Core', 'Limestone from next door, roughly cut'], rock: ['Bedrock', 'The hill of limestone it all stands on'],
};
// From far the small parts count as the one they belong to.
const OWN = { spaces: 'king', roof: 'king', coffin: 'king', crack: 'king', niche: 'queen', steps: 'gallery' };

/* ---- The whole picture, and from near: the middle of what is seen, how much around it, how steeply, and the smaller parts with a name there. `spot`: a place of the plan as it is at a height ---- */
const near = (spot) => ({
  king: { at: spot(-9, 53.6, .2), r: .44, rise: 54, inner: [['roof', spot(-15.4, 63.4, .3), [.56, -.42]], ['spaces', spot(-12.9, 57.2, HEART), [.56, -.17]], ['crack', spot(-12.6, 49.7, HEART), [.56, .1]], ['coffin', spot(-12.2, 43.7, HEART), [.56, .37]]] }, crack: { at: spot(-11, 49.2, .25), r: .16, rise: 48 },
  roof: { at: spot(-11, 62.5, .3), r: .24, rise: 50 }, spaces: { at: spot(-11, 55.4, .25), r: .26, rise: 50 }, coffin: { at: spot(-11, 45.4, .22), r: .15, rise: 50 },
  gallery: { at: spot(17, 40, .2), r: .95, rise: 54, inner: [['unseen', spot(8, 62, .3), [1.1, -.85]], ['steps', spot(9, 44, .2), [.33, .84]], ['person', spot(23.5, 31.9, LINED), [-.3, .8]]] }, steps: { at: spot(16, 39, .2), r: .25, rise: 48 }, unseen: { at: spot(21, 58, .25), r: .62, rise: 54 }, person: { at: spot(22, 34, .16), r: .2, rise: 48 },
  queen: { at: spot(0, 25.2, .2), r: .24, rise: 50, inner: [['niche', spot(-1, 22.4, .18), [.32, .12]]] }, niche: { at: spot(-.6, 23.8, .18), r: .12, rise: 50 },
  mouth: { at: spot(90, 13, .25), r: .75, rise: 54, inner: [['plug', spot(72.4, 6.8, .2), [.5, .62]], ['way', spot(84, 9.2, .18), [-.3, .5]], ['visitor', spot(126, 2.4, .02), [-1.12, .02]]] }, visitor: { at: spot(117, 5, .1), r: .3, rise: 54 }, plug: { at: spot(72.5, 6.9, .2), r: .2, rise: 50 }, way: { at: spot(56, 15, .2), r: .7, rise: 54 },
  pit: { at: spot(-3, -27, -.3), r: .5, rise: 62, inner: [['rock', spot(-32, -22, -.25), [.75, -.3]], ['well', spot(21.5, -20, -.2), [-.75, -.4]]] }, rock: { at: spot(-60, -18, -.3), r: .8, rise: 52 }, well: { at: spot(33, 2, 0), r: .95, rise: 54 },
  casing: { at: spot(-60, 58, .4), r: .5, rise: 50, inner: [['stone', spot(-60, 48, .4), [-.5, .45]]] }, stone: { at: spot(-52, 30, .35), r: .6, rise: 50 }, shaft: { at: spot(-32, 64, .4), r: .5, rise: 52 },
});
const wide = (spot) => ({
  eye: eye(false), fit: { tall: 6.3, wide: 10, words: 200 }, rest: -.95, near: near(spot),
  names: [['gallery', spot(36.5, 28.2, LINED), [-3.35, -1.62]], ['mouth', spot(101, 19.2, LINED), [-5.0, .1]], ['casing', spot(-40, 94, .46), [2.95, -2.05]], ['king', spot(-15.2, 47.6, HEART), [3.85, -.98]], ['queen', spot(-3.6, 23.6, LINED), [4.6, .1]], ['pit', spot(-9.2, -27.6, -.3), [4.95, 2.05]]],
});
const small = (spot) => { const from = near(spot); return {
  eye: eye(true), fit: { tall: 6.9, wide: 9.3, words: 0 }, rest: -.75,
  names: [['king', spot(-15.2, 49.6, HEART), [1.35, -2.35]], ['gallery', spot(36.5, 28.2, LINED), [-1.5, -2.2]], ['mouth', spot(101, 19.2, LINED), [-3.5, -1.5]], ['pit', spot(-9.2, -27.6, -.3), [1.2, 3.75]]],
  // … a little further to the left there, so that the names have room beside it, and without the person outside, who does not come into the picture
  near: { ...from, mouth: { ...from.mouth, inner: from.mouth.inner.slice(0, 2) }, king: { ...from.king, at: spot(-13.4, 53.6, .2) }, pit: { at: spot(7, -19, -.2), r: .8, rise: 60, inner: [['rock', spot(-2.5, -15.5, -.2), [.55, -.36]], ['well', spot(23.5, -15.4, -.2), [-.16, -.62]]] } },
}; };

export default {
  name: 'pyramid', action: 'Walk in',
  parts: PARTS, own: OWN, story,
  layout(phone) { const seen = sight(phone), all = (phone ? small : wide)((n, h, y) => { const [x, z] = seen(at([n, h]), y); return [x, y, z]; }); return { ...all, near: (part) => all.near[part] && { rise: 50, turn: 0, inner: [], ...all.near[part] } }; },
  ground: () => ({ bounds: [-5.9, -3.7, 5.9, 3.7], heights: [-.9, .75], hole: [page().map(at)] }),
};
