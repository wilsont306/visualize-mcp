// make.mjs: works out the outlines of the skin and writes picture.json.  node make.mjs [picture.json]
import { writeFileSync } from 'node:fs';
const r = (v) => Math.round(v * 100) / 100, pt = ([x, y]) => [r(x), r(y)];
// ---- helpers
// A soft line through some points (Catmull-Rom), with n steps between two of them; a third number (how wide there) goes along.
const soft = (p, n = 5) => p.flatMap((b, i) => { if (i === p.length - 1) return [b]; const a = p[i - 1] ?? b, c = p[i + 1], d = p[i + 2] ?? c; return Array.from({ length: n }, (_, k) => { const t = k / n; return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)); }); });
// The outline of a tube along a line; wide: a number, or a function of how far along (0 to 1).
const tube = (line, wide, { capA = false, capB = false } = {}) => {
  const L = [], R = [], n = line.length - 1;
  line.forEach((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = (typeof wide === 'function' ? wide(i / n) : wide) / 2; L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]); R.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]); });
  const cap = (p, from, to) => { const a0 = Math.atan2(from[1] - p[1], from[0] - p[0]), w = Math.hypot(from[0] - p[0], from[1] - p[1]); return [1, 2, 3, 4].map((k) => { const a = a0 - (Math.PI * k) / 5; return [p[0] + w * Math.cos(a), p[1] + w * Math.sin(a)]; }); };
  return [...L, ...(capB ? cap(line[n], L[n]) : []), ...R.reverse(), ...(capA ? cap(line[0], line.length ? R[R.length - 1] : 0) : [])].map(pt);
};
// The same tube, open at the top: both its sides end level at y = top. Always as many points, so that one can become the other.
const mouth = (line, wide, top, n = 18) => {
  const all = tube(line, wide, { capA: true }), k = line.length, side = (l) => { const i = l.findIndex(([, y]) => y >= top), [a, b] = [l[i - 1], l[i]], t = (top - a[1]) / (b[1] - a[1]), q = [...l.slice(0, i), [a[0] + (b[0] - a[0]) * t, top]]; return even(q, n); };
  return [...side(all.slice(0, k)), ...side(all.slice(k, 2 * k).reverse()).reverse(), ...all.slice(2 * k)].map(pt);
};
const even = (l, n) => { const far = [0]; l.slice(1).forEach((q, i) => far.push(far[i] + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]))); return Array.from({ length: n }, (_, i) => { const d = (far.at(-1) * i) / (n - 1), j = Math.min(l.length - 2, Math.max(0, far.findIndex((f) => f >= d) - 1)), t = (d - far[j]) / (far[j + 1] - far[j] || 1); return l[j].map((c, m) => c + (l[j + 1][m] - c) * t); }); };
const turn = ([x, y], [cx, cy], deg) => { const a = (deg * Math.PI) / 180; return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]; };
const oval = (c, w, h, n = 16) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return [c[0] + (w / 2) * Math.cos(a), c[1] + (h / 2) * Math.sin(a)]; });

// ---- the block: 26 wide, 15 high, DEEP back
const W = 13, TOP = 15, DEAD = 14.25, DEEP = 9;
// The lower edge of the epidermis: pegs go down between the papillae. Two papillae stand over the loops, at -0.3 and 3.3.
const EDGE = [[-13, 12.6], [-12, 13.1], [-11, 12.7], [-10.2, 12.2], [-9.2, 12.1], [-5.9, 12.1], [-4.9, 12.6], [-4.2, 12.9], [-3.4, 12.4], [-2.6, 11.8], [-1.6, 12.5], [-0.3, 13.4], [0.9, 12.7], [1.5, 12], [2.1, 12.7], [3.3, 13.4], [4.6, 12.5], [5.6, 11.8], [6.5, 12.5], [7.3, 13], [8, 12.5], [8.7, 12], [9.8, 12], [10.6, 12.4], [11.4, 13], [12.2, 12.8], [13, 12.3]];
const edge = soft(EDGE, 3);
const FAT = soft([[-13, 4.7], [-10.6, 4.45], [-8, 4.75], [-5.4, 4.4], [-2.8, 4.75], [-0.4, 4.4], [2, 4.7], [4.6, 4.4], [7.2, 4.35], [10, 4.3], [13, 4.7]], 3);

// ---- blood: up on the left, through the loops, down on the right
const AX = -2.6, VX = 5.6, OUT = 14, bow = (cx, cy, R, from, to, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
const lead = [[-OUT, 2.5], [-11, 2.5], [-8, 2.5], ...bow(AX - 1.7, 4.2, 1.7, -90, 0, 6), [AX, 5.8], [AX, 7.6], [AX, 9.2]];
const RISE = [...lead, ...soft([[AX, 9.2], [AX, 9.95], [AX + 0.5, 10.6], [AX + 1.25, 11.05], [-1.1, 11.6]], 3).slice(1)];
const HALF = [...RISE, ...bow(-0.3, 11.6, 0.8, 180, 0, 8).slice(1), ...bow(1.5, 11.1, 1, 180, 270, 4)];
const back = (l) => l.slice(0, -1).reverse().map(([x, y]) => [x === -OUT ? OUT : x === -11 ? 12.5 : x === -8 ? 10 : 3 - x, y]); // the same way down again, on the right
const WAY = [...HALF, ...back(HALF)];
const iA = lead.length, iV = WAY.length - 1 - iA; // where the artery ends and the vein begins on WAY
// The small artery and the small vein stand upright: round, and wider or narrower all the way up to where the thin capillaries begin. The big vessels in the fat are as wide as the small artery ever gets.
const LOWER = 4.25, UPPER = 9.4, MAIN = 2.1, LOOP = 1, T = 0.3, THIN = 0.22;
const swell = (x, wide, bore) => {
  const low = MAIN / 2 - (bore ? T : 0), w = wide / 2 - (bore ? T : 0), neck = LOOP / 2 - (bore ? THIN : 0), a = LOWER, b = UPPER - (bore ? T : 0), foot = 0.9, head = 0.4;
  const side = [...Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [low + (w - low) * t * t * (3 - 2 * t), a + foot * t]; }), ...Array.from({ length: 6 }, (_, i) => { const q = (i / 5) * (Math.PI / 2); return [neck + (w - neck) * Math.cos(q), b - head + head * Math.sin(q)]; })];
  return [...side.map(([v, y]) => [x + v, y]), ...side.reverse().map(([v, y]) => [x - v, y])].map(pt);
};
const VES = { rest: [1.36, 1.36], hot: [2.05, 1.7], cold: [1.06, 1.1] }; // how wide: small artery, small vein
const vessels = (k) => { const [a, v] = VES[k];
  return { artery: { points: swell(AX, a) }, lumA: { points: swell(AX, a, true) }, vein: { points: swell(VX, v) }, lumV: { points: swell(VX, v, true) } }; };
const rest = vessels('rest'), hot = vessels('hot'), cold = vessels('cold');
const VESSELS = Object.keys(rest), SHORT = 0.45; // the short way is as wide at every step, and its ends lie in the walls of the two
const main = (l) => [...l.slice(0, -3), [l.at(-3)[0], LOWER]].map(pt); // the big pipe in the fat, up to where the small one begins
const loops = [[AX, UPPER], ...WAY.slice(iA, iV + 1).filter(([, y]) => y > UPPER + 0.3), [VX, UPPER]].map(pt), more = (l, a, b) => [a, ...l, b];

// ---- hair in its follicle: leaning, and pulled upright about the pore
const PIVOT = [-7.3, 14.6], UP = 15;
const hairLine = soft([[-9.95, 7.25], [-9.45, 8.8], [-8.6, 11.2], [-7.3, 14.6], [-6, 17.2], [-4.3, 19.3], [-2.2, 20.7]], 4);
const HAIR = tube(hairLine, (t) => (t < 0.16 ? 1.25 - 0.47 * (t / 0.16) ** 1.5 : t < 0.62 ? 0.78 : 0.78 * (1 - ((t - 0.62) / 0.38) * 0.5)), { capA: true, capB: true });
const root = soft([[-10.2, 6.75], [-9.9, 7.5], [-9.45, 8.8], [-8.6, 11.2], [-7.3, 14.6], [-6.68, 16]], 4);
const sheath = (l) => mouth(l, (t) => (t < 0.32 ? 2.4 - 0.1 * t : t < 0.55 ? 2.37 - ((t - 0.32) / 0.23) * 0.42 : 1.95), TOP), follicle = sheath(root);
const hollow = (l) => mouth(l.slice(1), (t) => (t < 0.15 ? 1.7 : t < 0.35 ? 1.7 - ((t - 0.15) / 0.2) * 0.4 : 1.3), TOP), canal = hollow(root);
const swing = (pts, deg = UP, c = PIVOT) => pts.map((p) => pt(turn(p, c, deg))), upright = root.map((q) => turn(q, PIVOT, UP));
const MUSCLE = [[-8.45, 8.6], [-6.4, 9.9], [-4.1, 11.75]], muscle = (a, fat) => tube(soft([a, [(a[0] + MUSCLE[2][0]) / 2 + 0.05, (a[1] + MUSCLE[2][1]) / 2 - 0.2], MUSCLE[2]], 6), (t) => 0.5 + fat * Math.sin(Math.PI * t));
const OIL = soft([[-7.6, 11.5], [-7, 11.7], [-6.3, 11.6], [-5.9, 11.1], [-6.2, 10.7], [-6.9, 10.4], [-7.6, 10.2], [-8, 10.7]], 2).map(pt);
// Whole hairs behind the cut: [foot, how far back, how long]
const BEHIND = [[-11.2, 5.2, 0.9], [-4.7, 4, 0.75], [6.9, 5.4, 1], [11.8, 3.6, 0.9]];
const level = (l) => [[l[0][0], TOP], ...l.slice(1, -1), [l.at(-1)[0], TOP]]; // the foot of a hair ends level with the skin
const far = (x, k) => level(tube(soft([[x, TOP], [x + 0.9 * k, TOP + 1.9 * k], [x + 2.2 * k, TOP + 3.6 * k], [x + 3.7 * k, TOP + 4.6 * k]], 4), (t) => 0.66 * (1 - 0.75 * t ** 1.5)));
const farUp = (x, k) => level(tube(soft([[x, TOP], [x + 0.35 * k, TOP + 2.1 * k], [x + 1.1 * k, TOP + 4.1 * k], [x + 2.2 * k, TOP + 5.5 * k]], 4), (t) => 0.66 * (1 - 0.75 * t ** 1.5)));

// ---- sweat gland: one long tube, coiled up at its end
const COIL = soft([[9.3, 6.35], [10.4, 6.2], [11.1, 6.75], [10.7, 7.65], [9.4, 7.75], [8.1, 7.5], [7.3, 6.5], [7.75, 5.4], [9.2, 5.05], [10.8, 5.15], [12, 5.9], [12.1, 7.4], [11.3, 8.6], [10, 8.95], [9.2, 9.6], [9.5, 10.7], [9.1, 11.9], [9.5, 13.1], [9.3, 14.2], [9.3, 15]], 4);

// ---- blood cells: red up to the middle of the loops, blue behind it. Each step moves them by half a place: so one ball passes the middle, and one the end, just when the colours change.
const N = 10, tones = (go) => Array.from({ length: N }, (_, i) => ((go + i / N) % 1 < 0.5 ? 'red' : 'blue'));
const GO = { a0: 0.025, b0: 0.075, a1: 0.075, b1: 0.125, a2: 0.125, b2: 0.175 };
const LOW = [...lead.slice(0, -2), ...bow(AX + 0.6, 7, 0.6, 180, 90, 4), [1.5, 7.6]], WAY2 = [...LOW, ...back(LOW)];
// ---- sweat on the skin: [x, how far back]
const DROPS = [[9.3, 0], [-1.2, 2.2], [1.8, 5.6], [5, 3]];
const MIST = [[-0.25, 1.45, 0.42], [0.3, 2.35, 0.32]], mists = DROPS.flatMap((_, i) => [`mist${i + 1}a`, `mist${i + 1}b`]);
const GONE = [...DROPS.map((_, i) => `drop${i + 1}`), ...mists, 'cells', 'more', 'sweat', 'sweat0']; // what the cold ends, before the hairs stand up
const up = (l, d = 0.45) => l.map(([x, y]) => [x, y + d]);
// ---- cells of the epidermis that wander up: where they start
const COLS = [[-2.6, 12.98], [5.6, 12.98]], HIGH = 13.75;
const flake = (x, y, deg) => [[-0.75, 0], [-0.3, 0.1], [0.3, 0.1], [0.8, 0.35], [0.82, 0.58], [0.3, 0.34], [-0.3, 0.33], [-0.75, 0.22]].map((q) => pt(turn([x + q[0], y + q[1]], [x, y], deg)));
const BASAL = [[-12.7, -9.5], [-6.1, 8.3], [10.1, 12.7]].map(([a, b]) => { const line = up(edge.filter(([x]) => x >= a && x <= b), 0.42).map(pt), long = line.slice(1).reduce((q, c, i) => q + Math.hypot(c[0] - line[i][0], c[1] - line[i][1]), 0); return { line, n: Math.floor(long / 0.75) }; });
const wavy = (x, a, b) => Array.from({ length: 7 }, (_, i) => pt([x + 0.28 * Math.sin((i / 6) * 2 * Math.PI) * (i < 6 ? 1 : 0), a + ((b - a) * i) / 6]));
const p = {
  v: 1, id: 'skin', checked: { on: '2026-12-26', sources: [
    { title: 'OpenStax, Anatomy and Physiology 2e: 5.3 Functions of the Integumentary System', url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/5-3-functions-of-the-integumentary-system' },
    { title: 'OpenStax, College Physics 2e: 14.6 Convection', url: 'https://openstax.org/books/college-physics-2e/pages/14-6-convection' },
    { title: 'OpenStax, Anatomy and Physiology 2e: 5.1 Layers of the Skin', url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin' },
    { title: 'OpenStax, Anatomy and Physiology 2e: 5.2 Accessory Structures of the Skin', url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/5-2-accessory-structures-of-the-skin' } ] },
  caption: 'A small block of skin, cut open and hugely enlarged. The top is the outside.',
  simplified: 'Not to scale: outer layers, tubes, blood cells and sweat are far too big. One loop stands for a net. Most nerves and most cells of the epidermis are left out.',
  guess: {
    q: 'You run, get hot, and your skin has to give off more heat. What happens to {artery}?',
    options: ['It gets wider', 'It moves up, closer to the surface', 'It gets narrower'], answer: 0,
    because: 'It stays where it is, but it lets more blood through. Blood brings heat from deep in your body, like hot water in a radiator. High up, the heat gets out into the air.', after: 1 },
  parts: [
    { id: 'fat', name: 'Fat layer', about: 'Keeps you warm and softens knocks. Books call it the hypodermis.', shape: 'path', points: [[-W, 0], ...FAT, [W, 0]].map(pt), deep: DEEP, tone: 'cream' },
    { id: 'dermis', name: 'Dermis', about: 'Tough and stretchy. Holds blood vessels, nerves and glands.', shape: 'path', points: [...FAT, ...[...edge].reverse()].map(pt), deep: DEEP, tone: 'rose' },
    { id: 'epi', name: 'Epidermis', about: 'The outer layer. It has no blood vessels of its own.', shape: 'path', points: [...edge, [W, DEAD], [-W, DEAD]].map(pt), deep: DEEP, tone: 'cream' },
    { id: 'dead', small: 'Dead cells', about: 'The top of the epidermis. Flat and dry, it keeps germs out and water in.', shape: 'box', at: [0, (TOP + DEAD) / 2], size: [2 * W, r(TOP - DEAD)], deep: DEEP, tone: 'cream' },
    // fat
    { id: 'lobeL', in: 'fat', shape: 'oval', at: [-11.25, 0.72], size: [2.9, 1], row: { n: 4, step: 3.25 }, tone: 'straw' },
    { id: 'lobeR', in: 'fat', shape: 'oval', at: [4.75, 0.72], size: [2.9, 1], row: { n: 3, step: 3.25 }, tone: 'straw' },
    { id: 'lobeA', in: 'fat', shape: 'oval', at: [-11.4, 4], size: [2.5, 0.6], row: { n: 3, step: 2.85 }, tone: 'straw' },
    { id: 'lobeB', in: 'fat', shape: 'oval', at: [8.5, 3.93], size: [2.4, 0.55], row: { n: 2, step: 2.8 }, tone: 'straw' },
    { id: 'lobeC', in: 'fat', shape: 'oval', at: [0.1, 2.9], size: [1.7, 1.7], row: { n: 2, step: 2.8 }, tone: 'straw' },
    // fibres of the dermis
    ...[[[-6.7, 5.7], [-5.9, 6.2], [-5.1, 5.6], [-4.2, 6.1]], [[-6.2, 7.6], [-5.5, 8.2], [-4.8, 7.6], [-4.1, 8.1]], [[-0.6, 9.2], [0.7, 8.8], [2.1, 9.4], [3.6, 9]], [[6.9, 10], [7.4, 10.5], [7.9, 10], [8.4, 10.4]]].map((points, i) => ({ id: `fibre${i + 1}`, in: 'dermis', shape: 'pipe', smooth: true, points, wide: 0.3, tone: 'rose' })),
    // touch
    { id: 'nerve', in: ['fat', 'dermis'], shape: 'pipe', smooth: true, points: [[1.5, 0.09], [1.5, 0.8], [1.4, 1.8], [1.6, 3.2], [1.5, 4.6]], wide: 0.34, tone: 'green' },
    { id: 'touch', small: 'Touch sensor', about: 'It feels trembling and tells the brain through its nerve.', in: ['dermis', 'fat'], shape: 'oval', at: [1.5, 5.6], size: [2.9, 2.1], tone: 'green', cut: true },
    { id: 'touch2', in: 'touch', shape: 'oval', at: [1.5, 5.6], size: [2.1, 1.45], tone: 'white' },
    { id: 'touch3', in: 'touch2', shape: 'oval', at: [1.5, 5.6], size: [1.3, 0.8], tone: 'green' },
    // cells of the epidermis
    ...BASAL.flatMap(({ line, n }, i) => [
      { id: `line${i + 1}`, shape: 'line', points: line, hide: true },
      { id: `basal${i + 1}`, ...(i === 1 ? { small: 'Young cells', about: 'New skin cells are made here all the time.' } : {}), in: 'epi', shape: 'oval', size: [0.56, 0.56], along: `line${i + 1}`, row: { n }, tone: 'violet' }]),
    ...COLS.flatMap(([x, y0], i) => [
      { id: `new${i + 1}`, in: 'epi', shape: 'oval', at: [x, r(y0 - 0.3)], size: [0.12, 0.08], tone: 'violet', hide: true },
      { id: `mid${i + 1}`, in: 'epi', shape: 'oval', at: [x, y0], size: [0.72, 0.46], tone: 'violet' },
      { id: `high${i + 1}`, in: ['epi', 'dead'], shape: 'oval', at: [x, HIGH], size: [1, 0.36], tone: 'violet' },
      { id: `flake${i + 1}`, shape: 'path', points: flake(x - 0.5, TOP + 0.02, 0), deep: 0.9, tone: 'cream', hide: true }]),
    // hair
    { id: 'follicle', in: ['dermis', 'epi', 'dead'], shape: 'path', points: follicle, round: 'all', tone: 'cream' },
    { id: 'canal', empty: true, in: ['follicle', 'dead'], shape: 'path', points: canal, round: 'all' },
    { id: 'hair', name: 'Hair', about: 'It grows from its root. The part outside is dead.', in: ['canal'], shape: 'path', points: HAIR, round: 'all', tone: 'straw' },
    { id: 'muscle', name: 'Hair muscle', about: 'A tiny muscle. When it pulls, the hair stands up.', in: 'dermis', shape: 'path', points: muscle(MUSCLE[0], 0.75), round: 'all', tone: 'red' },
    { id: 'oil', small: 'Oil gland', about: 'Its oil keeps hair and skin soft.', in: 'dermis', shape: 'path', points: OIL, round: 'all', tone: 'straw' },
    // blood
    { id: 'mainA', in: ['fat', 'dermis'], shape: 'pipe', points: main(lead), wide: MAIN, tone: 'red' },
    { id: 'mainV', in: ['fat', 'dermis'], shape: 'pipe', points: main(back([...lead, [0, 0]]).reverse()), wide: MAIN, tone: 'blue' },
    { id: 'caps', small: 'Capillaries', about: 'The finest vessels. They loop up close under the epidermis.', in: ['dermis'], shape: 'pipe', points: loops, wide: LOOP, tone: 'violet' },
    { id: 'shunt', small: 'Short way', about: 'Here blood can go back without coming near the surface.', in: 'dermis', shape: 'box', at: [1.5, 7.6], size: [r(VX - AX - 1), 1], round: 'lying', tone: 'violet' },
    { id: 'artery', name: 'Small artery', about: 'Brings warm blood up from deep in the body.', in: ['dermis'], shape: 'path', ...rest.artery, round: 'standing', tone: 'red' },
    { id: 'vein', name: 'Small vein', about: 'Takes the blood back into the body.', in: ['dermis'], shape: 'path', ...rest.vein, round: 'standing', tone: 'blue' },
    { id: 'short', empty: true, in: ['shunt', 'artery', 'vein'], shape: 'box', at: [1.5, 7.6], size: [r(VX - AX - 0.4), SHORT], round: 'lying' },
    { id: 'lumMA', empty: true, in: ['mainA', 'artery'], shape: 'pipe', points: more(main(lead), [-OUT - 0.6, 2.5], [AX, LOWER]), wide: r(MAIN - 2 * T) },
    { id: 'lumMV', empty: true, in: ['mainV', 'vein'], shape: 'pipe', points: more(main(back([...lead, [0, 0]]).reverse()), [OUT + 0.6, 2.5], [VX, LOWER]), wide: r(MAIN - 2 * T) },
    { id: 'lumC', empty: true, in: ['caps', 'artery', 'vein'], shape: 'pipe', points: more(loops, [AX, UPPER - T - 0.1], [VX, UPPER - T - 0.1]), wide: r(LOOP - 2 * THIN) },
    { id: 'lumA', empty: true, in: ['artery', 'mainA', 'caps'], shape: 'path', ...rest.lumA, round: 'standing' },
    { id: 'lumV', empty: true, in: ['vein', 'mainV', 'caps'], shape: 'path', ...rest.lumV, round: 'standing' },
    { id: 'way', shape: 'line', points: WAY.map(pt), hide: true },
    { id: 'way2', shape: 'line', points: WAY2.map(pt), hide: true },
    { id: 'cells', small: 'Blood cell', about: 'Blue stands for used blood. It is really dark red.', in: ['lumMA', 'lumA', 'lumC', 'lumV', 'lumMV'], shape: 'oval', size: [0.4, 0.4], along: 'way', go: GO.a0, row: { n: N }, tone: tones(GO.a0) },
    { id: 'more', in: ['lumMA', 'lumA', 'lumC', 'lumV', 'lumMV'], shape: 'oval', size: [0.4, 0.4], along: 'way', go: GO.b0, row: { n: N }, tone: tones(GO.b0), hide: true },
    { id: 'low', in: ['lumMA', 'lumA', 'short', 'lumV', 'lumMV'], shape: 'oval', size: [0.4, 0.4], along: 'way2', row: { n: 5 }, tone: ['red', 'red', 'red', 'blue', 'blue'], hide: true },
    { id: 'few', in: 'lumC', shape: 'oval', size: [0.4, 0.4], at: [-0.3, 12.4], tone: 'red', hide: true },
    // sweat gland
    { id: 'gland', name: 'Sweat gland', about: 'A long thin tube, coiled up at its lower end.', in: ['dermis', 'epi', 'dead'], shape: 'path', points: tube(COIL, 0.98, { capA: true }), round: 'all', deep: 0.8, tone: 'white' },
    // The hollow is a round pipe with a ball at its lower end, both in the one wall: so nothing shows where they meet.
    { id: 'end', empty: true, in: 'gland', shape: 'oval', at: pt(COIL[0]), size: [0.52, 0.52] },
    { id: 'pipe', empty: true, in: ['gland', 'dead', 'end'], shape: 'pipe', points: COIL.map(pt), wide: 0.52 },
    { id: 'sweat', in: 'pipe', shape: 'fill', level: 0, tone: 'sky' },
    { id: 'sweat0', in: 'end', shape: 'fill', level: 1, tone: 'sky', hide: true },
    // on the skin
    ...BEHIND.map(([x, back, k], i) => ({ id: `hair${i + 2}`, shape: 'path', points: far(x, k), deep: 0.6, back, tone: 'straw' })),
    ...DROPS.slice(1).map(([x, back], i) => ({ id: `pore${i + 2}`, on: 'dead', x, shape: 'box', size: [0.8, 0.05], round: 'standing', back: r(back + 0.3), tone: 'straw' })),
    ...DROPS.map(([x, back], i) => ({ id: `drop${i + 1}`, ...(i ? {} : { small: 'Sweat', about: 'Mostly water, with a little salt.' }), on: 'dead', x, shape: 'oval', size: [1.5, 0.8], ...(back ? { back } : {}), tone: 'sky', hide: true })),
    ...DROPS.flatMap(([x, back], i) => MIST.map(([dx, dy, d], k) => ({ id: `mist${i + 1}${'ab'[k]}`, shape: 'oval', at: [r(x + dx), r(TOP + dy)], size: [d, d], ...(back ? { back: r(back + 0.3) } : {}), tone: 'sky', hide: true }))),
    // heat
    ...[[-0.3, 0], [1.5, 1], [3.3, 0]].map(([x, k], i) => ({ id: `heat${i + 1}`, shape: 'arrow', smooth: true, points: wavy(x, k ? 11.4 : 13.1, k ? 20 : 19.6), hide: true })),
  ],
  stages: [
    { do: 'Run until you are hot', then: 'The small artery and vein widen. Far more blood goes up', first: VESSELS, show: ['more'], change: { ...hot, cells: { go: GO.a1, tone: tones(GO.a1) }, more: { go: GO.b1, tone: tones(GO.b1) } } },
    { do: 'Let the heat out', then: 'Heat goes from the blood through the skin into the air', say: 'Your blood is mostly warmer than the air, so heat goes out, as from a cup of tea. The more blood comes up, the more heat goes. All that blood also makes your face red.', show: ['heat1', 'heat2', 'heat3'], change: { cells: { go: GO.a2, tone: tones(GO.a2) }, more: { go: GO.b2, tone: tones(GO.b2) } } },
    { do: 'Switch on the sweat glands', then: 'Sweat rises in the tube and comes out on the skin', say: 'Sweat is mostly water, with a little salt. It comes out of tiny holes, the pores. It cools you only when it dries. That comes next.', first: ['heat1', 'heat2', 'heat3', 'sweat', 'sweat0'], hide: ['heat1', 'heat2', 'heat3'], show: ['sweat0', ...DROPS.map((_, i) => `drop${i + 1}`)], change: { sweat: { level: 1 } } },
    { do: 'Let the sweat dry', then: 'Water goes off into the air and takes heat along', say: 'Water needs heat to turn into vapour, and it takes that heat from your skin. So wet skin feels cold in the wind. In damp air sweat hardly dries, and you stay hot.', show: mists, change: Object.fromEntries(DROPS.map((_, i) => [`drop${i + 1}`, { size: [1.1, 0.42] }])) },
    { do: 'Go out into the cold', then: 'The small artery and vein narrow, and the hairs stand up', say: 'Now the skin keeps heat in. Most blood turns back deep down, by the short way. The muscle pulls the hair upright. A cat’s fur then holds more warm air. You just get goose bumps.', hide: GONE, first: [...VESSELS, ...GONE], show: ['low', 'few'], change: { ...cold, follicle: { points: sheath(upright) }, canal: { points: hollow(upright) }, hair: { points: swing(HAIR) }, oil: { points: swing(OIL, 9) }, muscle: { points: muscle(turn(MUSCLE[0], PIVOT, UP), 1.05) }, ...Object.fromEntries(BEHIND.map(([x, , k], i) => [`hair${i + 2}`, { points: farUp(x, k) }])) } },
    { do: 'Warm up, then wait four weeks', then: 'New cells push up, and old ones flake off', say: 'On their way up the cells get flat and hard, and die. They end up as the tough top of your skin. About every four weeks that whole top is new.', lit: COLS.flatMap((_, i) => ['new', 'mid', 'high', 'flake'].map((q) => q + (i + 1))), hide: ['low', 'few'], first: ['low', 'few', ...VESSELS, 'muscle', 'oil', 'follicle', 'canal', 'hair', ...BEHIND.map((_, i) => `hair${i + 2}`)], show: ['cells', ...COLS.flatMap((_, i) => [`new${i + 1}`, `flake${i + 1}`])], change: { ...rest, follicle: { points: follicle }, canal: { points: canal }, hair: { points: HAIR }, oil: { points: OIL }, muscle: { points: muscle(MUSCLE[0], 0.75) }, ...Object.fromEntries(BEHIND.map(([x, , k], i) => [`hair${i + 2}`, { points: far(x, k) }])),
      ...Object.fromEntries(COLS.flatMap(([x, y0], i) => [[`new${i + 1}`, { at: [x, y0], size: [0.72, 0.46] }], [`mid${i + 1}`, { at: [x, HIGH], size: [1, 0.36] }], [`high${i + 1}`, { at: [x, r((TOP + DEAD) / 2)], size: [1.35, 0.34], tone: 'cream' }], [`flake${i + 1}`, { points: flake(x + (i ? -1 : 1), TOP + 1.7, i ? 18 : -14) }]])) } },
  ],
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(p));
