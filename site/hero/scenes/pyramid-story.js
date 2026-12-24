// What there is in the pyramid, as somebody sees it who walks in: down, up, through the tall gallery and into the King's Chamber, and then what lies over it. Where everything that moves is at each moment, and where one looks from. Times are in seconds, places in metres of the plan.
import { TAU, V, clamp, hyp, mix, smooth } from '../sheets.js';
import { BACK, CRACK, EDGES, GALLERY, HEART, LIMB, LINED, LOW, METRE, PLUG, ROOFS, SPACES, UNSEEN, WAY, at, floor, over, sight } from '../plans/pyramid.js';

// When each step begins, what is said (of several, another one each time), and the moment of it that shows it best, for those who want no movement.
const STEPS = [
  [0, 'In at the north side, 17 m up', 1.1], [2.3, 'The passage is 1.2 m high, so one stoops', 3.4], [4.8, 'Granite blocks shut the way up', 5.9], [6.9, 'Later a way was cut around them', 7.9],
  [10.4, 'The Grand Gallery is 8.6 m high', 12], [13, 'Its walls step in seven times', 15.6], [16.4, 'The King’s Chamber, all of red granite', 18.4], [18.9, 'The stone coffin in it is empty', 20],
  [21, 'All nine beams over it are cracked', 22.6], [23.4, 'Five low spaces, and a leaning roof', 25.8], [26.4, ['Nobody has ever been in this space', 'Cosmic rays found this space in 2017', 'What this space is for, nobody knows'], 28.6],
], END = 29.6;
const HERE = [{ p: V() }], PACE = 2.5, ALL = ['thigh', 'shin', 'coat', 'arm', 'head', 'dash', 'ledge', 'lamp', 'tent', 'mark'];   // "where it was cut"; how many double steps he makes in a second; and all that moves
const soft = (t, a, b) => smooth(a, b, t), turned = (dx, dz) => Math.atan2(-dx, dz);   // `turned`: how far something that hangs down is turned when it points there
// A value that goes through one [time, value] after the other, without a jerk and never beyond them.
const through = (keys) => {
  const slope = keys.map(([t, v], i) => { const [a, b] = [keys[i - 1], keys[i + 1]]; if (!a || !b) return 0; const p = (v - a[1]) / (t - a[0]), q = (b[1] - v) / (b[0] - t); return p * q > 0 ? 2 * p * q / (p + q) : 0; });
  return (t) => { const i = clamp(keys.findLastIndex(([a]) => t >= a), 0, keys.length - 2), [a, v] = keys[i], [b, w] = keys[i + 1], long = b - a, u = clamp((t - a) / long), k = 1 - u; return v * (1 + 2 * u) * k * k + w * (1 + 2 * k) * u * u + (slope[i] * k - slope[i + 1] * u) * long * u * k; };
};

/* ---- He himself: how far he has come, how he holds himself, and where that puts each piece of him ---- */
const where = through([[.5, 101.7], [4.6, 78.6], [6.7, 78.2], [8.8, 68], [10.9, 41], [12.4, 36], [16.2, .9], [17.2, -1.6], [19, -9], [END, -9]]);
const even = (n) => [-.6, -.3, 0, .3, .6].reduce((sum, d) => sum + floor(n + d), 0) / 5, low = (n) => Math.max(...LOW.map(([a, b]) => smooth(a + .7, a, n) * smooth(b - .9, b, n)));   // the floor without its edges, and how low it is there
const aside = (n) => smooth(79.6, 75.6, n) * smooth(66, 70, n), under = (n) => floor(n) + 2.2 * aside(n), high = (n) => LINED + .012 + .03 * aside(n) + .018 * smooth(-7, -9, n);   // the granite blocks he goes around
function walker(t) {
  const n = where(t), pace = (where(t - .05) - where(t + .05)) * 10, far = .42 * clamp(pace / 3), stoop = low(n) * (1 - .7 * aside(n)), looks = soft(t, 18.9, 19.6) * (1 - soft(t, 20.6, 21.2)), shows = soft(t, 21, 21.6) * (1 - soft(t, 26.4, 27)), ground = under(n), lean = mix(.05, 1.16, stoop) + .5 * looks, hip = [-.12 * stoop - .1 * looks, even(n) - floor(n) + mix(.86, .62, stoop)];
  const pieces = { thigh: [], shin: [], coat: [], arm: [], head: [] }, put = (what, [x, h], to, y) => { const [px, pz] = at([n - x, ground + h]); pieces[what].push({ px, pz, y, turn: to }); };
  const on = ([x, h], a, long) => [x + Math.sin(a) * long, h + Math.cos(a) * long], neck = on(hip, lean, BACK), head = on(neck, lean * .6, .22);
  for (const k of [0, 1]) {
    const u = (t * PACE + k / 2) % 1, y = k ? .3 : -.3, step = u < .5 ? 1 - 4 * u : 4 * u - 3, x = step * far + .02, foot = [x, floor(n - x) - floor(n) + .07 + (u < .5 ? 0 : .5 * far * Math.sin(u * TAU - Math.PI))];
    const [dx, dh] = [foot[0] - hip[0], foot[1] - hip[1]], long = Math.min(hyp(dx, dh), 2 * LIMB - .004), bend = Math.sqrt(LIMB * LIMB - long * long / 4), knee = [hip[0] + dx / 2 - dh / long * bend, hip[1] + dh / 2 + dx / long * bend];
    put('thigh', hip, turned(knee[0] - hip[0], hip[1] - knee[1]), y); put('shin', knee, turned(foot[0] - knee[0], knee[1] - foot[1]), y + .02); put('arm', on(neck, lean, -.05), mix(-step * far * 1.3 - .25 * lean, -2.6, k ? 0 : shows), -1.6 * y);
  }
  put('coat', hip, lean, 0); put('head', head, 0, .05); return pieces;
}

export function story(phone) {
  const seen = sight(phone), spot = (p, y) => { const [x, z] = seen(at(p), y); return V(x, y, z); }, thing = ({ px, pz, y, turn }, h) => { const [x, z] = seen([px, pz], h); return { p: V(x, h + y * METRE, z), turn, size: METRE }; };
  // The way he goes, in dashes along the middle of the low passages; and around the space that nobody has entered
  const way = []; for (let n = 100.4; n > -8.4; n -= 1.72) { const h = (n) => even(n) + 2.2 * aside(n) + .62; way.push({ n, p: spot([n, h(n)], mix(high(n) - .008, WAY + .006, smooth(41, 43, n) * (1 - smooth(0, .2, aside(n))))), turn: -Math.atan(h(n - .5) - h(n + .5)) }); }
  const ringHigh = Math.max(...UNSEEN.map(over)) + .006, ring = Array.from({ length: 14 }, (_, i) => { const [a, b] = [UNSEEN[4 * i], UNSEEN[4 * i + 1]]; return { p: spot([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ringHigh), turn: Math.atan2(a[1] - b[1], a[0] - b[0]) }; });
  const slope = -Math.atan(.494), ledges = Array.from({ length: 7 * EDGES.many }, (_, j) => { const k = j / EDGES.many | 0, i = j % EDGES.many; return { k, i, p: spot(EDGES.at(k, i), GALLERY.high(k + 2) + .003), turn: slope }; });
  const lamps = SPACES.flatMap((h, k) => Array.from({ length: 5 }, (_, i) => ({ k, i, p: spot([-8.92 - i * 1.046, h], HEART + (k < 4 ? .008 : .042)) }))), blocks = [0, 1, 2].map((i) => { const n = mix(...PLUG, (i + .5) / 3); return { i, p: spot([n, floor(n) + .66], LINED + .003), turn: slope }; }), [ridge] = ROOFS[0], top = spot(ridge, HEART + .053), foot = spot(CRACK[0], HEART + .0157);
  const eye = [[0, 97.5, 16, .34, 54], [2, 96, 14.6, .32, 54], [4.7, 77.5, 7.6, .3, 54], [6.8, 73.5, 8.2, .28, 54], [8.6, 67, 11, .3, 54], [10.6, 40, 25, .42, 52], [13, 25, 34, .54, 50], [16, 7, 43.6, .46, 50], [18.6, -9, 47, .27, 50], [20.8, -10, 47.5, .25, 50], [23, -11, 51, .28, 50], [25.6, -10.5, 55.4, .36, 50], [27.8, 40, 42, phone ? 1.8 : 1.2, 58], [END, 41, 41, phone ? 1.84 : 1.24, 58]].map(([t, ...rest]) => rest.map((v, i) => [t, i === 2 ? Math.log(v) : v])), [en, eh, er, erise] = [0, 1, 2, 3].map((i) => through(eye.map((row) => row[i])));
  const there = (t) => 1 - soft(t, END - .6, END - .1), one = (p, size) => (size > .001 ? [{ p, size: size * METRE }] : null);   // `there`: at the end it all is gone

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told.
    put(light, t) {
      const told = t !== undefined; light.put('folk', told ? null : HERE); if (!told) { for (const name of ALL) light.put(name, null); light.balls = []; return; }
      const n = where(t), h = high(n), many = (name, list) => light.put(name, list.filter((d) => d.size > 1e-4)), end = there(t); for (const [name, list] of Object.entries(walker(t))) light.put(name, list.map((d) => thing(d, h)));
      // … the dashes, which grow when one goes back, so that one still sees them
      const back = clamp((Math.exp(er(t)) - .54) / .6); many('dash', [...way.map((d) => ({ ...d, size: METRE * mix(1, 1.7, back) * end * smooth(.7, 1.9, d.n - n) })), ...ring.map((d, i) => ({ ...d, size: METRE * 2.5 * end * soft(t, 26.7 + i * .1, 27 + i * .1) }))]);
      // … and what is lit while it is spoken of
      const on = (from, to) => soft(t, from, from + .18) * (1 - soft(t, to, to + .3)); many('ledge', ledges.map(({ k, i, ...d }) => ({ ...d, size: METRE * on(13.2 + k * .3 + i * .008, 16.2) }))); many('lamp', [...blocks.map(({ i, ...d }) => ({ ...d, size: METRE * on(5 + i * .25, 6.8) })), ...lamps.map(({ k, i, ...d }) => ({ ...d, size: METRE * on(23.5 + k * .3 + i * .03, 26.5) }))]); light.put('tent', one(top, on(25, 26.5))); light.put('mark', one(foot, soft(t, 21.4, 22.1) * (1 - soft(t, 23.4, 23.7))));
      const { x, y, z } = spot([n, under(n) + .5], h); light.balls = [[x, y, z, .016]];
    },
    view(t) { return { at: spot([en(t), eh(t)], LINED).toArray(), r: Math.exp(er(t)), rise: erise(t), turn: 0 }; },
  };
}
