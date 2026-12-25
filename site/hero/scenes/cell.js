// An animal cell: what its parts are called and do, where their names stand, and what one sees when one goes up to them.
import { even, hyp } from '../sheets.js';
import page from '../book/cell.js';
import { story } from './cell-story.js';
import { ball, carried, gene, golgi, mito, onNucleus, onRough, outward, plan, pores, ribosomes, skin, track, wall } from '../plans/cell.js';

// What each part is called, and what it does in a few words.
const PARTS = {
  nucleus: ['Nucleus', 'Keeps the cell’s DNA safe'], rough: ['Rough ER', 'Builds and folds proteins'], membrane: ['Cell membrane', 'Decides what gets in and out'],
  golgi: ['Golgi apparatus', 'Finishes, sorts and packs proteins'], mito: ['Mitochondrion', 'Turns food into usable energy'], lyso: ['Lysosome', 'Breaks down worn-out parts'], smooth: ['Smooth ER', 'Makes fats and stores calcium'],
  dna: ['DNA', 'The recipes for the cell’s proteins'], nucleolus: ['Nucleolus', 'Makes the parts of ribosomes'], pore: ['Nuclear pore', 'Lets messages out of the nucleus'], ribosome: ['Ribosome', 'Builds proteins from a message'], free: ['Free ribosome', 'Builds proteins that stay in the cell'],
  vesicle: ['Vesicle', 'Carries cargo around the cell'], motor: ['Motor protein', 'Walks along the track with its load'], thread: ['Microtubule', 'A track that vesicles ride on'], hub: ['Centrioles', 'Sit where the tracks begin'],
  gate: ['Channel protein', 'A gate through the membrane'], lipid: ['Lipids', 'Two rows of fat that keep most things out'], atp: ['ATP synthase', 'Makes ATP, the cell’s fuel'],
};
// From far the small parts count as the one they belong to.
const OWN = { dna: 'nucleus', nucleolus: 'nucleus', pore: 'nucleus', ribosome: 'rough', gate: 'membrane', lipid: 'membrane', atp: 'mito', motor: 'vesicle' };

/* ---- Up close ---- */
// What one sees when one goes up to a part: the middle of it, how many units around it, how steeply and from which side, and the smaller parts with a name there: the place its line goes to, and where the name stands,
// from the middle to the right and down, 1 being as far as one sees. `place` is where one has clicked, or where the line of its name ends: of a thing that is there many times one goes to the next one.
// What lies between larger things is seen as steeply as from far, so that nothing comes to stand before it.
const near = (L, phone) => {
  const next = (all, [x, , z]) => all.reduce((a, b) => (hyp(b.at[0] - x, b.at[2] - z) < hyp(a.at[0] - x, a.at[2] - z) ? b : a)), [nx, nz, nr] = L.nucleus, edge = skin(L), on = (i, inn, aside) => { const [x, z] = edge.at(i, inn, aside); return [x, .25, z]; };
  const middle = gene(L).way.getPointAt(.5).toArray(), rough = ribosomes(L).flat(), rider = carried(L, ...L.rider), load = [{ at: rider.at, rides: true }, ...L.vesicles.map((v) => ({ at: ball(L)(v) }))], doors = edge.doors.map((i) => ({ i, at: on(i, .156) })), rail = [-.06, .06].map((d) => track(L, L.rider[0], L.rider[1] + d)).sort((a, b) => b[2] - a[2])[0], beside = ([x, y, z], dx, dz) => [x + dx, y, z + dz], { c, sacs } = golgi(L), sac = [c[0] - sacs[2].r, -.35, c[1]];
  const gates = pores.flat().map(({ a, out, y, up }) => { const [x, z] = onNucleus(L)(a, out); return { at: [x, y, z], way: outward(a), up }; }).filter(({ way }) => way[1] > .1), shelf = onRough(L, L.rough.length >> 1, 3.25);
  const views = {
    nucleus: () => ({ at: [nx, -.1, nz], r: 1.14 * nr, rise: 54, inner: [['dna', middle, [-1.15, -.66]], ['nucleolus', [L.core[0], -.06, L.core[1]], [1, -.8]], ['pore', beside(next(gates.filter(({ up }) => up > .5), [nx + (phone ? .3 : .6), 0, nz + nr]).at, .06, .02), [1, phone ? .95 : .73]]] }),
    dna: () => ({ at: middle, r: .42 }), nucleolus: () => ({ at: [L.core[0], -.1, L.core[1]], r: .4 }), pore: (place) => { const { at, way, up } = next(gates, place); return { at, r: .32, rise: Math.max(32, up * 57 + 4), turn: Math.max(-.5, Math.min(.5, Math.atan2(...way) * .6)) }; },
    rough: () => ({ at: [shelf[0], -.25, shelf[1]], r: .7 * nr, rise: 50, inner: [['ribosome', next(rough, [shelf[0] - .05, 0, shelf[1] + .1]).at, [-1.1, -.7]]] }), ribosome: (place) => ({ at: next(rough, place).at, r: .16, rise: 48 }), free: (place) => ({ at: place, r: .2, rise: 60 }),
    smooth: () => ({ at: [L.smooth[0][0] + .3 * L.smooth[0][2], -.25, L.smooth[0][1] + .1], r: L.smooth[0][2], rise: 52 }), golgi: () => ({ at: sac, r: 1.02 * sacs[0].r * Math.sin(sacs[0].half) + .12, rise: 52, inner: [['vesicle', rider.at, phone ? [-1.1, .8] : [-1.25, -.95]]] }),
    vesicle: (place) => { const { at, rides } = next(load, place), [x, y, z] = rider.foot; return rides ? { at: [(x + at[0]) / 2, y, (z + at[2]) / 2], r: .19, rise: 46, inner: [['motor', [x, y + .05, z], [-1, .55]], ['thread', rail, [1, .85]]] } : { at, r: .2, rise: 60 }; },
    motor: () => ({ at: beside(rider.foot, 0, -.04), r: .1, rise: 38 }), thread: (place) => ({ at: place, r: .3, rise: 60 }), hub: () => ({ at: [L.hub[0] + .08, -.42, L.hub[1] - .04], r: .5, inner: [['thread', track(L, 1, .22), [1, .75]]] }),
    mito: (place) => { const one = next(L.mitos.map((m) => ({ m, at: [m[0], -.3, m[1]] })), place).m, { on: spot, y } = mito(L)(one), [x, z] = spot(.187, .067); return { at: [one[0], y, one[1]], r: .62 * one[4], inner: [['atp', [x, y + .1 * one[4], z], [1.25, .8]]] }; }, atp: (place) => ({ at: place, r: .11, rise: 50 }),
    lyso: (place) => { const { one, at } = next(L.lysos.map((one) => ({ one, at: ball(L)(one) })), place); return { at, r: 2.1 * one[2] }; },
    membrane: (place) => { const { i, at } = next(doors, place), [low] = [on(i + 4, .254), on(i - 4, .254)].sort((a, b) => b[2] - a[2] + (b[0] - a[0]) / 3); return { at, r: .5, rise: 52, inner: [['gate', on(i, .156, .052), [1, -.75]], ['lipid', low, [1, .8]]] }; }, gate: (place) => ({ at: next(doors, place).at, r: .24, rise: 50 }), lipid: (place) => ({ at: place, r: .2 }),
  };
  return (part, place) => { const view = views[part]?.(place); return view && { rise: 50, turn: 0, inner: [], ...view }; };
};

/* ---- The whole picture ---- */
// `eye`: what one looks at and how steeply; `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture; `over`: they stand in a row above it, with their lines going down.
const LAYOUTS = {
  wide: { eye: { at: [0, -.12, .10], rise: 60 }, fit: { tall: 5.67, wide: 10.06, words: 234 }, rest: -.6,
    names: [['rough', [-2.98, -.4, .35], [-5.5, .93]], ['membrane', [-4.05, .25, -1.24], [-5, -1.907]], ['nucleus', [-1.9, -.05, -.75], [-4.69, -2.526]], ['smooth', [.9, -.17, -1.62], [2.38, -2.577]], ['golgi', [2.35, -.1, -.45], [4.92, -2.06]], ['mito', [3.62, -.3, -.2], [5.05, -.31]], ['lyso', [3.98, -.3, .57], [5.46, 1.263]]] },
  phone: { eye: { at: [0, -.12, -.02], rise: 62 }, fit: { tall: 6.9, wide: 6.4, words: 8 }, rest: -.5, over: true, names: [['nucleus', [-1.2, -.05, -1.3], [-2.6, -3.3]], ['golgi', [1.12, -.1, -.28], [-.62, -3.3]], ['mito', [1.8, -.25, -1.25], [2, -3.3]]] },
};

export default {
  name: 'cell', page, parts: PARTS, own: OWN, story, action: 'Send a protein out',
  layout(phone) { let views; return { ...LAYOUTS[phone ? 'phone' : 'wide'], near: (...asked) => (views ??= near(plan(phone), phone))(...asked) }; },
  ground(phone) { const L = plan(phone); return { bounds: L.bounds, hole: [even(wall(L), .06).reverse()] }; },
};
