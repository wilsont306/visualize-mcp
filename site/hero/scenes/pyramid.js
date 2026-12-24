// Khufu's pyramid, cut open: what its parts are called and what is known of them, where their names stand, and how near one can go.
import { HEART, LINED, at, page } from '../plans/pyramid.js';

// What each part is called, and one thing to know about it. What nobody knows is said so.
const PARTS = {
  king: ['King’s Chamber', 'All of red granite; an empty coffin stands in it'], gallery: ['Grand Gallery', 'A passage 48 m long and 8.6 m high'], queen: ['Queen’s Chamber', 'Only a name: no queen lay here'],
  mouth: ['Entrance', '17 m up, on the north side'], pit: ['Unfinished chamber', 'Cut 30 m down in the rock, then given up'], casing: ['White casing', 'Smooth stone outside; nearly all of it is gone'], person: ['A person', '1.7 m tall, drawn to the same scale'],
  spaces: ['Five low spaces', 'Why there are five is not certain'], roof: ['Leaning roof', 'Leads the weight to both sides'], coffin: ['Stone coffin', 'Empty, and its lid is gone'], plug: ['Granite blocks', 'Slid down to close the way up'],
  crack: ['Cracked beams', 'All nine are cracked, and all are still up'], unseen: ['Hidden space', 'Found with cosmic rays in 2017; nobody has been in it'], steps: ['Stepped walls', 'Seven courses, each 7.5 cm further in'], shaft: ['Narrow shafts', '20 cm wide: nobody knows what for'], niche: ['Niche', 'What stood in it is not known'], well: ['Rough shaft', 'Maybe the workers’ way out'],
  way: ['Passage', 'Only 1.2 m high, so one has to stoop'], stone: ['Core', 'Limestone from next door, roughly cut'], rock: ['Bedrock', 'The hill of limestone it all stands on'],
};
// From far the small parts count as the one they belong to.
const OWN = { spaces: 'king', roof: 'king', coffin: 'king', crack: 'king', niche: 'queen', steps: 'gallery' };
const spot = (n, h, y) => { const [x, z] = at([n, h]); return [x, y, z]; };

const WIDE = {
  eye: { at: [.06, .05, .2], rise: 62 }, fit: { tall: 6.08, wide: 10, words: 200 }, rest: -.95, parts: PARTS, own: OWN,
  names: [['gallery', spot(27, 33, LINED), [-3.35, -1.62]], ['mouth', spot(101, 19.2, LINED), [-5.0, .1]], ['person', spot(126, 5.4, .03), [-5.3, 1.18]], ['casing', spot(-40, 94, .46), [2.95, -2.05]], ['king', spot(-15.2, 47.6, HEART), [3.85, -.98]], ['queen', spot(-3.6, 23.6, LINED), [4.6, .1]], ['pit', spot(-9.2, -28.8, -.5), [4.95, 2.45]]],
  // … and from near: the middle of what is seen, how much around it, how steeply, and the smaller parts with a name there.
  near: {
    king: { at: spot(-9, 53.6, .2), r: .44, rise: 54, inner: [['roof', spot(-15.4, 63.4, .3), [.56, -.42]], ['spaces', spot(-12.9, 57.2, HEART), [.56, -.17]], ['crack', spot(-12.6, 49.7, HEART), [.56, .1]], ['coffin', spot(-12.2, 43.7, HEART), [.56, .37]]] }, crack: { at: spot(-11, 49.2, .25), r: .16, rise: 48 },
    roof: { at: spot(-11, 62.5, .3), r: .24, rise: 50 }, spaces: { at: spot(-11, 55.4, .25), r: .26, rise: 50 }, coffin: { at: spot(-11, 45.4, .22), r: .15, rise: 50 },
    gallery: { at: spot(17, 40, .2), r: .95, rise: 54, inner: [['unseen', spot(8, 62, .3), [1.1, -.85]], ['steps', spot(9, 44, .2), [.33, .84]], ['person', spot(22, 30, .21), [-.3, .8]]] }, steps: { at: spot(16, 39, .2), r: .25, rise: 48 }, unseen: { at: spot(21, 58, .25), r: .62, rise: 54 },
    queen: { at: spot(0, 25.2, .2), r: .24, rise: 50, inner: [['niche', spot(-1, 22.4, .18), [.32, .12]]] }, niche: { at: spot(-.6, 23.8, .18), r: .12, rise: 50 },
    mouth: { at: spot(90, 13, .25), r: .75, rise: 54, inner: [['plug', spot(72.4, 6.8, .2), [.5, .62]], ['way', spot(84, 9.2, .18), [-.3, .5]]] }, plug: { at: spot(72.5, 6.9, .2), r: .2, rise: 50 }, way: { at: spot(56, 15, .2), r: .7, rise: 54 },
    pit: { at: spot(-3, -27, -.3), r: .5, rise: 62, inner: [['rock', spot(-32, -22, -.45), [.75, -.3]], ['well', spot(21.5, -20, -.5), [-.75, -.4]]] }, rock: { at: spot(-60, -18, -.3), r: .8, rise: 52 }, well: { at: spot(33, 2, 0), r: .95, rise: 54 },
    casing: { at: spot(-60, 58, .4), r: .5, rise: 50, inner: [['stone', spot(-60, 48, .4), [-.5, .45]]] }, stone: { at: spot(-52, 30, .35), r: .6, rise: 50 }, person: { at: spot(116, 4, .1), r: .22, rise: 54 }, shaft: { at: spot(-32, 64, .4), r: .5, rise: 52 },
  },
};
const PHONE = {
  ...WIDE, eye: { at: [0, .05, .12], rise: 68 }, fit: { tall: 6.9, wide: 8.5, words: 0 }, rest: -.75,
  names: [['king', spot(-15.2, 49.6, HEART), [1.35, -2.35]], ['gallery', spot(27, 33, LINED), [-1.5, -1.75]], ['mouth', spot(101, 19.2, LINED), [-3.5, -1.1]], ['pit', spot(-9.2, -28.8, -.3), [1.2, 3.75]]],
  // … a little further to the left there, so that the names have room beside it
  near: { ...WIDE.near, king: { ...WIDE.near.king, at: spot(-13.4, 53.6, .2) }, pit: { at: spot(7, -19, -.2), r: .8, rise: 60, inner: [['rock', spot(-2.5, -15.5, -.2), [.55, -.36]], ['well', spot(23.5, -15.4, -.2), [-.16, -.62]]] } },
};

export default {
  name: 'pyramid', action: 'Walk in', layout: (phone) => (phone ? PHONE : WIDE),
  ground: () => ({ bounds: [-5.9, -3.7, 5.9, 3.7], hole: [page().map(at)] }),
};
