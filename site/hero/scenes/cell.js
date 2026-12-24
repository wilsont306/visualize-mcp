// An animal cell: what its parts are called and do, where their names stand, and how near one can go.
import { even } from '../sheets.js';
import { heart, plan, wall } from '../plans/cell.js';

// What each part is called, and what it does in a few words.
const PARTS = {
  nucleus: ['Nucleus', 'Keeps the cell’s DNA safe'], rough: ['Rough ER', 'Builds and folds proteins'], membrane: ['Cell membrane', 'Decides what gets in and out'],
  golgi: ['Golgi apparatus', 'Finishes, sorts and packs proteins'], mito: ['Mitochondrion', 'Turns food into usable energy'], lyso: ['Lysosome', 'Breaks down worn-out parts'], smooth: ['Smooth ER', 'Makes fats and stores calcium'],
  dna: ['DNA', 'The recipes for every protein'], nucleolus: ['Nucleolus', 'Makes the parts of ribosomes'], pore: ['Nuclear pore', 'Lets messages out of the nucleus'], ribosome: ['Ribosome', 'Builds proteins from a message'],
  vesicle: ['Vesicle', 'Carries cargo around the cell'], thread: ['Microtubule', 'A track that vesicles ride on'], hub: ['Centrioles', 'Sit where the tracks begin'], gate: ['Channel protein', 'A gate through the membrane'], atp: ['ATP synthase', 'Makes ATP, the cell’s fuel'],
};
// From far the small parts count as the one they belong to.
const OWN = { dna: 'nucleus', nucleolus: 'nucleus', pore: 'nucleus', gate: 'membrane', atp: 'mito' };

// `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture.
const WIDE = {
  eye: { at: [0, -.12, .10], rise: 60 }, fit: { tall: 5.67, wide: 10.06, words: 234 }, parts: PARTS, own: OWN,
  names: [['rough', [-2.98, -.4, .35], [-5.5, .93]], ['membrane', [-4.1, .22, -1.18], [-5, -1.907]], ['nucleus', [-1.9, -.05, -.75], [-4.69, -2.526]], ['smooth', [.9, -.17, -1.62], [2.38, -2.577]], ['golgi', [2.35, -.1, -.45], [4.92, -2.06]], ['mito', [3.62, -.3, -.2], [5.05, -.31]], ['lyso', [3.86, -.3, .5], [5.46, 1.263]]],
  // … and from near: the middle of what is seen, how much around it, how steeply, and the smaller parts with a name there.
  near: {
    nucleus: { at: [-.95, -.1, -.04], r: 1.5, rise: 54, inner: [['dna', [-1.62, -.25, .3], [-1.75, -1.2]], ['nucleolus', [-.6, -.05, -.2], [1.5, -1.25]], ['pore', [-.35, -.2, 1.22], [1.5, 1.1]]] },
    dna: { at: [-1.55, -.25, .15], r: .42, rise: 50 }, nucleolus: { at: [-.59, -.14, -.18], r: .42, rise: 50 }, pore: { at: [-.35, -.17, 1.2], r: .4, rise: 38 },
    rough: { at: [-2.45, -.25, .1], r: 1.35, rise: 52, inner: [['ribosome', [-2.9, -.3, .5], [.2, 1.1]]] }, ribosome: { at: [-2.55, -.25, .3], r: .3, rise: 46 }, smooth: { at: [.75, -.2, -1.58], r: 1.1, rise: 52 },
    golgi: { at: [2.0, -.3, .2], r: 1.15, rise: 52, inner: [['vesicle', [1.22, -.45, 1.08], [-.6, 1.2]]] }, vesicle: { at: [2.92, -.35, -.04], r: .3, rise: 50 }, mito: { at: [.42, -.35, 1.52], r: .62, rise: 50, inner: [['atp', [.3, -.3, 1.5], [.6, .6]]] }, atp: { at: [.42, -.35, 1.52], r: .2, rise: 48 },
    lyso: { at: [3.86, -.32, .5], r: .42, rise: 50 }, membrane: { at: [-4.05, .1, -1.15], r: .62, rise: 52, inner: [['gate', [-4.4, .2, .6], [.6, .7]]] }, gate: { at: [-4.45, .2, .6], r: .3, rise: 50 }, hub: { at: [1.02, -.45, .4], r: .5, rise: 50, inner: [['thread', [1.5, -.55, .9], [.7, .8]]] }, thread: { at: [1.5, -.6, 1], r: .5, rise: 50 },
  },
};
const PHONE = { ...WIDE, eye: { at: [0, -.12, .06], rise: 62 }, fit: { tall: 6.9, wide: 6.4, words: 8 }, names: [['nucleus', [-1.2, -.05, -1.3], [-1.6, -3.1]], ['golgi', [1.6, -.1, .1], [1.2, -3.1]], ['mito', [.55, -.3, 2.1], [1.4, 3.05]]] };

export default {
  name: 'cell', action: 'Send a protein out', layout: (phone) => (phone ? PHONE : WIDE), hop: { nucleus: .1, dna: .1, nucleolus: .1, pore: .1, rough: .12, ribosome: .12, smooth: .2, golgi: .2, mito: .25, atp: .25, lyso: .25, vesicle: .3, hub: .2 },
  ground(phone) { const L = plan(phone); return { bounds: L.bounds, hole: [even(wall(L), .06).reverse()], heart: heart(L) }; },
};
