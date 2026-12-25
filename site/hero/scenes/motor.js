// An electric motor, cut across its shaft: what its parts are called and do, where their names stand, and how near one can go.
import { place, plan } from '../plans/motor.js';
import { can, HEIGHTS } from '../plans/motor.js';

const PARTS = {
  magnet: ['Magnet', 'Pushes on every wire that carries current'], coil: ['Coil', 'One long copper wire, wound round the core'], commutator: ['Commutator', 'A split ring: it swaps the current every half turn'],
  brush: ['Brush', 'Presses on the ring and lets the current in'], core: ['Iron core', 'Leads the magnets’ field through the coil'], battery: ['Battery', 'Drives the current round, from plus to minus'],
  housing: ['Housing', 'Thin steel that holds everything'], shaft: ['Shaft', 'What turns is fixed on it'], holder: ['Holder', 'Keeps the brush in its place'], field: ['Field', 'Goes from the north pole to the south pole'], push: ['Push', 'Up on one side, down on the other: so it turns'], cable: ['Wire', 'Brings the current in, or takes it back'],
};
const OWN = { housing: 'magnet', shaft: 'core', holder: 'brush', field: 'magnet', push: 'coil', cable: 'battery' };

const LAYOUTS = {
  wide: { fit: { tall: 5.67, wide: 9.4, words: 190 }, rest: -2.25, names: [['magnet', [-2.6, -.72], .2, [-5.0, -.7]], ['core', [-1.02, .5], .32, [-4.8, 1.75]], ['brush', [.12, -.98], .58, [1.35, -1.72]], ['commutator', [.6, -.16], .62, [1.95, -.78]], ['coil', [1.78, .2], .44, [2.0, .35]], ['battery', [5.72, .45], .44, [4.85, .5]]] },
  phone: { fit: { tall: 6.9, wide: 6.5, words: 0 }, rest: -.9, over: true, names: [['magnet', [-2.5, -.72], .2, [-2.6, -3.3]], ['commutator', [.1, -.6], .62, [.02, -3.3]], ['coil', [1.6, -.4], .44, [2.55, -3.3]]] },
};
export default {
  name: 'motor', parts: PARTS, own: OWN,
  layout(phone) { const L = plan(phone), { names, ...rest } = LAYOUTS[phone ? 'phone' : 'wide']; return { eye: L.eye, ...rest, names: names.map(([part, p, h, to]) => [part, place(L, p, h), to]), near: () => undefined }; },
  ground(phone) { const L = plan(phone), hole = can(.05).map((p) => { const [x, , z] = place(L, p, .26); return [x, z]; }).reverse(); return { bounds: L.bounds, heights: HEIGHTS, hole: [hole] }; },
};
