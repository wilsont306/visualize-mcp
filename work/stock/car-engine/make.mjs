// node make.mjs [picture.json] : writes one cylinder of a four-stroke petrol engine. In centimetres; x to the right, y up from the crankcase floor.
// Shapes and movement after "Otto Engine Cutaway" by Jonas Blattgerste, CC BY 4.0, https://github.com/jblattgerste/OttoEngine-3D-Animation, redrawn with few points.
// Where the facts come from: SOURCES.md
import { writeFileSync } from 'node:fs';
const r = (n) => +n.toFixed(2), P = (l) => l.map(([x, y]) => [r(x), r(y)]);
const both = (half) => P([...half, ...half.toReversed().map(([x, y]) => [-x, y])]);
const flip = (l) => P(l.map(([x, y]) => [-x, y]));

// ---- The movement: crank angle a in degrees after the top, clockwise. Crank 4, rod 13, bore 8.
const AXLE = 7.2, CRANK = 4, ROD = 13, BORE = 4, CROWN = 2.6; // the crown is so far over the wrist pin
const pose = (a) => { const t = (a * Math.PI) / 180, pin = [CRANK * Math.sin(t), AXLE + CRANK * Math.cos(t)]; return { pin, wrist: [0, pin[1] + Math.sqrt(ROD ** 2 - pin[0] ** 2)] }; };
const crown = (a) => pose(a).wrist[1] + CROWN;
const ANGLES = [90, 180, 270, 360, 450, 540, 630]; // a quarter turn from step to step: half a turn at once would go straight through the axle

/** The rod as it hangs from the wrist pin (0,0) with the crank pin 13 below it. */
const bow = (radius, from, to, y, n) => Array.from({ length: n + 1 }, (_, i) => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [radius * Math.sin(t), y + radius * Math.cos(t)]; });
const RODHALF = [...bow(1.55, 0, 135, 0, 8), [1.15, -1.5], [1.45, -10.7], [1.7, -11], [2.4, -11.9], [2.4, -14.05], [1.95, -14.2], ...bow(2.25, 125, 180, -13, 5).slice(0, -1)];
const rodAt = (a) => {
  const { pin, wrist } = pose(a), dx = (pin[0] - wrist[0]) / ROD, dy = (pin[1] - wrist[1]) / ROD; // the way down the rod
  return both(RODHALF).slice(1).map(([x, y]) => [r(wrist[0] - y * dx - x * dy), r(wrist[1] - y * dy + x * dx)]);
};
/** The arm of the crank on its round plate: from the axle to the pin. */
const armAt = (a) => { const t = (a * Math.PI) / 180, l = []; for (let d = 90; d <= 270; d += 30) l.push([1.8 * Math.sin((d * Math.PI) / 180), 1.8 * Math.cos((d * Math.PI) / 180)]); for (let d = -90; d <= 90; d += 30) l.push([2.1 * Math.sin((d * Math.PI) / 180), CRANK + 2.1 * Math.cos((d * Math.PI) / 180)]); return P(l.map(([x, y]) => [x * Math.cos(t) + y * Math.sin(t), AXLE + y * Math.cos(t) - x * Math.sin(t)])); };
const pistonAt = (a) => { const y = pose(a).wrist[1]; return both([[3.97, y + CROWN], [3.97, y - 2], [2.6, y - 2]].map((p) => p)); };
const hollowAt = (a) => { const y = pose(a).wrist[1]; return both([[1.75, y + 1.75], [2.55, y - 2.05]]); };

// ---- The head: a roof with two slopes, a valve flush in each. u: up along the stem, v: across it, outwards. The exhaust side is the same, turned round.
const LEAN = (25.3 * Math.PI) / 180, u = [Math.sin(LEAN), Math.cos(LEAN)], v = [Math.cos(LEAN), -Math.sin(LEAN)], F = [2.12, 27.92], DECK = 27.25, LIFT = 1.2;
const at = (s, q) => [F[0] + s * u[0] + q * v[0], F[1] + s * u[1] + q * v[1]];
const ROOF = [[BORE, DECK], [at(0, 1.5)[0], DECK], at(0, 1.45), at(0, -1.45), [0.5, 28.85]];
/** The port, from the inner end of the seat along its upper wall to the mouth, and back along the lower wall. The lower wall bends once, low down: so all of it is in sight of the seat. */
const UPPER = [at(1, -1.2), [1.95, 30.25], [2.6, 30.9], [3.5, 31.35], [4.6, 31.55], [6.2, 31.6], [8.6, 31.5], [11.7, 31.5]], LOWER = [[11.7, 28.9], [8.6, 28.75], [6.4, 28.62], [4.7, 28.38], at(0.75, 1.2)];
const port = [at(-0.06, -1.2), ...UPPER, ...LOWER, at(-0.06, 1.2)];
/** The same with all its corners on the seat, behind the shut valve: from there gas grows out to the mouth. A corner begins as far down the seat as it is in sight from there, so nothing goes through a wall. */
const seat = (q) => at(0, q);
const shutPort = [port[0], ...UPPER.map(() => seat(-1.2)), ...LOWER.slice(0, -1).map((p, i) => {
  let q = 1.2; // the lowest place on the seat from which the straight way to p passes over the wall
  const free = ([x, y]) => LOWER.slice(i + 1).every((c) => y + ((p[1] - y) * (c[0] - x)) / (p[0] - x) > c[1] + 0.01);
  while (q > -1.2 && !free(seat(q))) q -= 0.02;
  return seat(q);
}), seat(1.2), port.at(-1)];
const RIM = [[1.4, -0.18], [1.4, 0], [1, 0.16], [0.56, 0.7], [0.38, 1.3], [0.36, 10.1]];
const valve = (open) => P([...RIM.map(([q, s]) => at(s - open * LIFT, q)), ...RIM.toReversed().map(([q, s]) => at(s - open * LIFT, -q))]);
const cap = (open) => P([at(9.8 - open * LIFT, 0), at(10.2 - open * LIFT, 0)]);

// ---- The gas in the cylinder, from the crown to the roof
const gasAt = (a) => both([...ROOF.toReversed(), [BORE, crown(a)]]);
/** The same and what is in a port, in one outline through the gap under the valve: with the valve shut, its lid is what parts the two. */
const gasAnd = (a, way) => P([...ROOF.toReversed().slice(0, 2), ...way, ...ROOF.toReversed().slice(2), [BORE, crown(a)], [-BORE, crown(a)], ...ROOF.map(([x, y]) => [-x, y])]);
/** The flame as it begins: all of the squeezed gas, small, round the spark. */
const kindled = (a) => P(gasAt(a).map(([x, y]) => [x * 0.05, 28.1 + (y - 28.1) * 0.05]));

// ---- Drops of petrol in the air: in through the gap beside the valve, all over the cylinder, squeezed under the roof. And burnt gas on its way out.
const GAP = [at(-1.05, 1.75), at(-0.6, 1.35), at(-0.25, 0.98), at(0.15, 0.85), at(0.7, 0.82), [4.4, 29.65]]; // from the cylinder into the port, between the seat and a valve that is open or nearly so
const OPEN = [[6.2, 30.6], [7.7, 29.8], [9.3, 30.6], [10.9, 29.9]]; // four places in the port
const SPOTS = [[3.2, 25.5], [1.6, 24.1], [-0.1, 25.5], [-1.8, 24.1], [-3.2, 25.3], [-3.1, 22.6], [-1.2, 21], [0.6, 22.3], [2.6, 20.8]]; // nine in the full cylinder
const wayIn = P([...OPEN.toReversed(), ...GAP.toReversed(), ...SPOTS]);
/** How far along a line its corner number i is, 0 to 1. */
const share = (line, i) => { const far = line.map((p, k) => (k ? Math.hypot(p[0] - line[k - 1][0], p[1] - line[k - 1][1]) : 0)), sum = (n) => far.slice(0, n + 1).reduce((a, b) => a + b, 0); return +(sum(i) / sum(line.length)).toFixed(4); };
const inPort = (i) => i, inside = (i) => OPEN.length + GAP.length + i;
const DROPS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ first: share(wayIn, i < 4 ? inPort(i) : inside(i - 4)), full: share(wayIn, inside(i + 1)), half: P([[SPOTS[i + 1][0], 27.1 + (SPOTS[i + 1][1] - 27.1) * 0.58]])[0] }));
[0.95, 0.35, -1.75, -3.35, -2.55, -0.95, 1.75, 3.35].forEach((x, i) => { DROPS[i].top = [i === 1 ? -0.2 : x, 27.12]; });
const drops = DROPS.map(({ first }, i) => ({ id: `drop${i + 1}`, ...(i ? {} : { small: 'Petrol', about: 'Tiny bits of it, mixed into the air. Americans say gasoline.' }), in: ['gas', 'inport', 'fire'], shape: 'oval', size: [0.5, 0.5], along: 'wayin', go: first, tone: 'straw' }));
/** Burnt gas: six bits that go out, each on a way of its own from its place in the cylinder through the gap to one place in the port, then to the next; and two that stay. */
const LEAVE = [[[3.1, 19.6], 5.6, 11], [[0.9, 19.4], 3.9, 9.9], [[-1.6, 19.6], 1.4, 8.8], [[-3, 22.6], 0, 7.8], [[1.1, 22.8], 0, 6.8], [[2.9, 23.2], 0, 5.8]]; // place, how far out in the port after step 5 and after step 6
const STAY = [[[3.1, 25.4], [2.4, 26]], [[1.2, 26], [0.3, 26.8]]];

const END = 11.5, HIGHER = [0.45, -0.45, 0.45, -0.45, 0.45, -0.45]; // not all at one height
const wayOut = (i) => P([LEAVE[i][0], ...flip([[3.05, 25.3], ...GAP, [6, 30.15 + HIGHER[i]], [END, 30.15 + HIGHER[i]]])]);
/** How far along its way a bit is when it is x out in the port. */
const outAt = (i, x) => { const l = wayOut(i), far = l.map((p, k) => (k ? Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) : 0)), all = far.reduce((a, b) => a + b, 0); return +((all - (END - x) / (l.at(-2)[0] - l.at(-1)[0]) * far.at(-1)) / all).toFixed(4); };
const smoke = [...LEAVE, ...STAY].map(([p], i) => ({ id: `smoke${i + 1}`, in: ['spent', 'outport', 'fire', 'gas'], ...(i ? {} : { small: 'Burnt gas', about: 'What the fire leaves of the air and the petrol.' }), shape: 'oval', size: [0.44, 0.44], ...(i < 6 ? { along: `wayout${i + 1}`, go: 0 } : { at: p }), hide: true, tone: 'violet' }));

/** Which way the crank turns: a piece of a circle where no rod and no name's line is. */
const turn = (from) => P(Array.from({ length: 12 }, (_, i) => { const t = ((from + i * 5) * Math.PI) / 180; return [4.9 * Math.sin(t), AXLE + 4.9 * Math.cos(t)]; }));

const OUT = [[8.9, 27.25], [8.4, 26.9], [8, 24.3], [7.7, 20], [7.7, 14], [8.2, 10.6], [9, 6.6], [9.1, 3.4], [10.3, 1.2], [10.3, 0]];
const ARCH = [[7.5, 0], [7.6, 7.4], [7.2, 9.4], [6.2, 11.6], [5, 12.95], [4, 13.66]]; // over the crank; open below, where the pan closes it
const parts = [
  { id: 'wall', shape: 'path', points: both([[4.6, 13.6], [6.2, 11.7], [7.4, 9.4], [7.8, 7.4], [7.8, 0]]), back: 6.2, deep: 0.8, tone: 'white' },
  { id: 'block', shape: 'path', points: both([...OUT, ...ARCH]), deep: 7, tone: 'grey' },
  { id: 'pan', shape: 'path', points: both([[10.3, 0], [10.3, -0.5], [9.6, -1.1]]), deep: 7, tone: 'cream' },
  { id: 'jacket', empty: true, in: 'block', shape: 'box', at: [0, 20.6], size: [13, 11.6], round: 'standing' },
  { id: 'water', small: 'Cooling water', about: 'It flows round the cylinder and keeps the engine cool.', in: 'jacket', shape: 'fill', level: 1, tone: 'blue' },
  { id: 'liner', name: 'Cylinder', about: 'A smooth tube. The piston slides up and down in it.', in: ['block', 'water'], shape: 'box', at: [0, 20.4], size: [9.9, 13.7], round: 'standing', tone: 'white' },
  { id: 'bore', empty: true, in: ['liner', 'block'], shape: 'box', at: [0, 20.325], size: [8, 13.95] },
  { id: 'head', shape: 'path', points: both([[11.4, 32.35], [11.7, 32.1], [11.7, 28.1], [8.9, 28.1], [8.9, DECK]]), deep: 7, tone: 'cream' },
  { id: 'roof', empty: true, in: 'head', shape: 'path', points: both(ROOF.toReversed()), round: 'standing' },
  { id: 'inport', empty: true, in: 'head', shape: 'path', points: P(port), deep: 2.6 },
  { id: 'outport', small: 'Exhaust port', about: 'The way out for burnt gas.', empty: true, in: 'head', shape: 'path', points: flip(port), deep: 2.6 },
  { id: 'gas', small: 'Air and petrol', about: 'They come in through the tunnel on the right, the intake port.', in: ['bore', 'roof', 'inport'], shape: 'path', points: gasAnd(90, port), deep: 1.4, tone: 'sky' },
  { id: 'fire', in: ['bore', 'roof', 'gas'], shape: 'path', points: kindled(360), round: 'standing', tone: 'red', hide: true },
  { id: 'spent', in: ['bore', 'roof', 'outport', 'fire', 'gas'], shape: 'path', points: flip(gasAnd(540, shutPort)), deep: 1.4, tone: 'rose', hide: true },
  { id: 'intake', name: 'Intake valve', about: 'A lid on a stem. When it opens, air and petrol can come in.', in: ['head', 'inport', 'gas', 'roof', 'fire', 'spent'], shape: 'path', points: valve(1), deep: 1.4, tone: 'green' },
  { id: 'capin', with: 'intake', shape: 'pipe', points: cap(1), wide: 1.7, tone: 'green' },
  { id: 'exhaust', name: 'Exhaust valve', about: 'A lid on a stem. When it opens, the burnt gas can go out.', in: ['head', 'outport', 'gas', 'roof', 'fire', 'spent'], shape: 'path', points: flip(valve(0)), deep: 1.4, tone: 'green' },
  { id: 'capout', with: 'exhaust', shape: 'pipe', points: flip(cap(0)), wide: 1.7, tone: 'green' },
  { id: 'shell', in: ['head', 'gas', 'fire', 'spent'], shape: 'path', points: both([[1.05, 35], [1.05, 32.9], [0.74, 32.7], [0.74, 28.7]]), round: 'standing', tone: 'grey' },
  { id: 'core', in: ['shell', 'gas', 'fire', 'spent'], shape: 'path', points: both([[0.36, 35], [0.36, 28.58]]), round: 'standing', tone: 'white' },
  { id: 'plug', name: 'Spark plug', about: 'Its tiny flash lights the air and petrol, once in every two turns.', on: 'shell', shape: 'path', points: both([[0.45, 40.4], [0.45, 39.7], [0.85, 39.5], [0.85, 39], [1.05, 38.7], [0.8, 38.35], [1.05, 38], [0.8, 37.65], [1.05, 37.3], [0.8, 36.95], [1.05, 36.6], [0.8, 36.25], [0.9, 35.9], [0.9, 35]]), round: 'standing', tone: 'white' },
  { id: 'hook', in: ['gas', 'fire', 'spent'], shape: 'path', points: P([[0.7, 28.75], [0.7, 27.98], [-0.25, 27.98], [-0.25, 28.2], [0.47, 28.2], [0.47, 28.75]]), deep: 0.4, tone: 'grey' },
  { id: 'piston', name: 'Piston', about: 'It slides up and down in the cylinder. The hot gas pushes on it.', in: 'bore', shape: 'path', points: pistonAt(90), round: 'standing', tone: 'cream' },
  { id: 'hollow', empty: true, in: 'piston', shape: 'path', points: hollowAt(90), deep: 2.4 },
  ...[2.15, 1.5].map((d, i) => ({ id: `ring${i + 1}`, in: 'piston', shape: 'box', at: [-3.76, r(pose(90).wrist[1] + d)], size: [0.42, 0.32], row: { n: 2, step: 7.52 }, tone: 'grey' })),
  { id: 'web', name: 'Crankshaft', about: 'It turns round and round. In a car this turns the wheels.', shape: 'oval', at: [0, AXLE], size: [11.9, 11.9], back: 1.5, deep: 1.6, tone: 'violet' },
  { id: 'arm', shape: 'path', points: armAt(90), back: 1.24, deep: 0.26, tone: 'violet' },
  { id: 'axle', shape: 'oval', at: [0, AXLE], size: [2.4, 2.4], back: 1.12, deep: 0.12, tone: 'white' },
  { id: 'rod', name: 'Connecting rod', about: 'It joins the piston, which goes up and down, to what turns round.', in: ['hollow', 'bore'], shape: 'path', points: rodAt(90), deep: 1.1, tone: 'straw' },
  { id: 'pin', small: 'Crank pin', about: 'Here the rod pushes the crankshaft round, as a foot pushes a pedal.', in: 'rod', shape: 'oval', at: P([pose(90).pin])[0], size: [3.1, 3.1], deep: 1.2, tone: 'violet' },
  { id: 'wrist', small: 'Wrist pin', about: 'A hinge: the rod swings on it.', in: ['rod', 'piston'], shape: 'oval', at: P([pose(90).wrist])[0], size: [1.9, 1.9], deep: 1.1, tone: 'white' },
  { id: 'wayin', shape: 'line', points: wayIn, hide: true },
  ...LEAVE.map((_, i) => ({ id: `wayout${i + 1}`, shape: 'line', points: wayOut(i), hide: true })),
  ...drops, ...smoke,
  { id: 'spark', small: 'Spark', about: 'A tiny flash of electricity. It lights the air and petrol.', in: ['fire', 'gas', 'roof', 'spent'], shape: 'path', points: P(Array.from({ length: 16 }, (_, i) => { const t = (i * Math.PI) / 8, k = i % 2 ? 0.36 : 0.78; return [1.5 * k * Math.sin(t), 28.2 + 1.1 * k * Math.cos(t)]; })), deep: 0.5, tone: 'white', hide: true },
  ...[15, 150, 303].map((a, i) => ({ id: `turn${i + 1}`, shape: 'arrow', points: turn(a), hide: true })),
  { id: 'push1', shape: 'arrow', points: [[-2.2, 26], [-2.2, 22.9]], hide: true },
  { id: 'push2', shape: 'arrow', points: [[0, 26], [0, 22.9]], hide: true },
  { id: 'push3', shape: 'arrow', points: [[2.2, 26], [2.2, 22.9]], hide: true },
];
/** What moves with the crank, to the angle of a step. */
const move = (a) => ({
  piston: { points: pistonAt(a) }, hollow: { points: hollowAt(a) }, rod: { points: rodAt(a) }, gas: { points: gasAnd(a, port) },
  arm: { points: armAt(a) }, pin: { at: P([pose(a).pin])[0] }, wrist: { at: P([pose(a).wrist])[0] },
  ring1: { at: [-3.76, r(pose(a).wrist[1] + 2.15)] }, ring2: { at: [-3.76, r(pose(a).wrist[1] + 1.5)] },
});
const MOVED = Object.keys(move(0)), D = drops.map((d) => d.id), S = smoke.map((d) => d.id);
const each = (ids, f) => Object.fromEntries(ids.map((id, i) => [id, f(i)]));
const PUSH = ['push1', 'push2', 'push3'];
const stages = [
  { do: 'Turn the crank to the bottom', then: 'The cylinder is full, and the intake valve shuts', say: 'Like drawing up a syringe: the piston went down, and air and petrol came in behind it. Books call this the intake stroke.',
    first: [...MOVED, ...D], show: ['turn1'], lit: ['intake', 'capin', 'gas'], change: { ...move(180), ...each(D, (i) => ({ go: DROPS[i].full })), intake: { points: valve(0) }, capin: { points: cap(0) } } },
  { do: 'Turn it a quarter more', then: 'The piston comes up and squeezes the mixture', say: 'Both valves are shut, so nothing gets out. The turning crankshaft pushes the piston up. The mixture has less and less room, and that makes it hot. Books call this the compression stroke.',
    lit: ['gas', 'piston'], change: { ...move(270), ...each(D, (i) => ({ at: DROPS[i].half })) } },
  { do: 'Turn the crank to the top', then: 'The plug sparks, and the squeezed mixture burns',
    first: [...MOVED, ...D, 'turn1', 'turn2'], hide: ['turn1', ...D], show: ['turn2', 'fire', 'spark'], lit: ['spark'], change: { ...move(360), fire: { points: gasAt(360) }, ...each(D, (i) => ({ at: DROPS[i].top })) } },
  { do: 'See what the fire does', then: 'The hot gas pushes the piston down', say: 'This push drives the car. The rod hands it on, and the crankshaft turns, as a foot turns a bicycle pedal. Books call this the power stroke.',
    first: ['spark', 'turn2'], hide: ['turn2', 'spark'], show: ['turn3', ...PUSH], lit: ['fire', 'piston'], change: { ...move(450), fire: { points: gasAt(450) } } },
  { do: 'Turn the crank to the bottom', then: 'The exhaust valve opens, and burnt gas rushes out', say: 'The gas has burnt and has done its work. It still presses harder than the air outside, so some of it leaves by itself.',
    first: [...MOVED, 'fire', 'turn3', 'turn1', ...PUSH], hide: ['turn3', ...PUSH], show: ['turn1', 'spent', ...S], lit: ['exhaust', 'capout', 'spent'], change: { ...move(540), spent: { points: flip(gasAnd(540, port)) }, ...each(S.slice(0, 3), (i) => ({ go: outAt(i, LEAVE[i][1]) })), fire: { points: gasAt(540), tone: 'rose' }, exhaust: { points: flip(valve(1)) }, capout: { points: flip(cap(1)) } } },
  { do: 'Turn it a quarter more', then: 'The piston comes up and pushes the rest out', say: 'Books call this the exhaust stroke. At the top one valve shuts, the other opens, and all begins again: down, up, down, up. That is two turns of the crankshaft for one push.',
    lit: ['spent', 'piston', ...S], change: { ...move(630), fire: { points: gasAt(630) }, spent: { points: flip(gasAnd(630, port)) }, ...each(S, (i) => (i < 6 ? { go: outAt(i, LEAVE[i][2]) } : { at: STAY[i - 6][1] })) } },
];
const picture = {
  v: 1, id: 'car-engine',
  checked: { on: '2026-12-26', sources: [
    { title: 'OpenStax, College Physics 2e: 15.3 Heat Engines and Their Efficiency', url: 'https://openstax.org/books/college-physics-2e/pages/15-3-introduction-to-the-second-law-of-thermodynamics-heat-engines-and-their-efficiency' },
    { title: 'OpenStax, University Physics Volume 2: chapter 4, Challenge Problems (Otto cycle)', url: 'https://openstax.org/books/university-physics-volume-2/pages/4-challenge-problems' },
    { title: 'OpenStax, College Physics 2e: 14.6 Convection (how water cools a car engine)', url: 'https://openstax.org/books/college-physics-2e/pages/14-6-convection' },
    { title: '“Otto Engine Cutaway” by Jonas Blattgerste, CC BY 4.0 (shapes and movement, redrawn and simplified)', url: 'https://jblattgerste.github.io/OttoEngine-3D-Animation/' },
  ] },
  caption: 'One cylinder of a petrol engine, cut open. The piston is going down and sucks in air and petrol.',
  simplified: 'Left out: cams, springs, front half and weights of the crankshaft. Far too big: drops, gas bits, spark, valve gaps. Real valves and sparks are early or late.',
  guess: {
    q: 'The cylinder has filled with air and petrol, and {intake} has shut. Where is {piston} when {plug} ignites the mixture?',
    options: ['At the bottom, with the cylinder full', 'Halfway up again', 'At the top, with the mixture squeezed small'], answer: 2,
    because: 'Like a spring pressed together, squeezed gas pushes back. The fire makes it push much harder still, and {piston} has the whole way down ahead of it.', after: 3,
  },
  parts, stages,
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(picture, null, 1).replace(/\n\s+(?=[-\d\]"\[{}])/g, (m) => (m.length < 7 ? m : '')) + '\n');
