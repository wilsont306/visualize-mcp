// What there is in the pyramid, as somebody sees it who walks in: down, up, through the tall gallery and into the King's Chamber, and then what lies over it. Where everything that moves is at each moment, and where one looks from. Times are in seconds, places in metres of the plan.
import { TAU, V, clamp, hyp, lift, mix, smooth } from '../sheets.js';
import { AROUND, BACK, CRACK, EDGES, GALLERY, HEART, LIMB, LINED, LOW, METRE, SPACES, UNSEEN, aside, at, eye, lined, over, tread, way as floor } from '../plans/pyramid.js';

// When each step begins, what is said (of several, another one each time; where a phone needs two lines, \u00a0 keeps words on one of them), and the moment that shows it best, where it waits.
const STEPS = [
  [0, 'In at the north side, 17 m up', 1.2], [2.3, 'The passage is 1.2\u00a0m\u00a0high, so one stoops', 3.4], [4.8, 'Granite blocks shut the way up', 5.9], [6.9, 'Later a way was cut around them', 8.3],
  [9.6, 'The Grand Gallery is 8.6 m high', 12], [13, 'Its walls step in seven times', 15.3], [16, 'The King’s Chamber, all of red granite', 18.2], [18.5, 'The stone coffin in it is empty', 19.6],
  [20.6, 'All nine beams over it are cracked', 22.2], [23, 'Five low spaces, and a leaning roof', 25.5], [26, ['Nobody has reached this space yet', 'Cosmic rays found this space in 2017', 'What this space is for, nobody knows'], 28.4],
], [, , SHUT, CUT, , SEVEN, , EMPTY, CRACKED, FIVE, UNKNOWN] = STEPS.map(([from]) => from), END = 29.6;
const HERE = [{ p: V() }], ALL = ['thigh', 'shin', 'coat', 'arm', 'head', 'dash', 'cut', 'ledge', 'lamp', 'mark'];   // "where it was cut"; and all that is only there while it is told
const soft = (t, a, b) => smooth(a, b, t), during = (t, a, b, long = .4) => soft(t, a, a + long) * (1 - soft(t, b, b + long)), turned = (dx, dz) => Math.atan2(-dx, dz);   // `during`: there from a to b; `turned`: how far something that hangs down is turned when it points there
// A value that goes through one [time, value] after the other, without a jerk and never beyond them.
const through = (keys) => {
  const slope = keys.map(([t, v], i) => { const [a, b] = [keys[i - 1], keys[i + 1]]; if (!a || !b) return 0; const p = (v - a[1]) / (t - a[0]), q = (b[1] - v) / (b[0] - t); return p * q > 0 ? 2 * p * q / (p + q) : 0; });
  return (t) => { const i = clamp(keys.findLastIndex(([a]) => t >= a), 0, keys.length - 2), [a, v] = keys[i], [b, w] = keys[i + 1], long = b - a, u = clamp((t - a) / long), k = 1 - u; return v * (1 + 2 * u) * k * k + w * (1 + 2 * k) * u * u + (slope[i] * k - slope[i + 1] * u) * long * u * k; };
};

/* ---- He himself: how far he has come, how he holds himself, and where that puts each piece of him ---- */
const where = through([[.4, 101.75], [.95, 101.4], [4.6, 79], [6.7, 78.6], [8.8, 68], [10.9, 41], [12.4, 36], [15.8, .9], [16.8, -1.6], [18.6, -9.1], [END, -9.1]]);
const ground = (n) => [-.6, -.3, 0, .3, .6].reduce((sum, d) => sum + tread(n + d), 0) / 5, high = (n) => lined(ground(n)) + .016 + .02 * smooth(0, .25, aside(n)) + .014 * smooth(-7, -9, n);   // how high he is on the whole, without the edges of the floor; and how high he stands in the picture
const low = (n) => Math.max(...LOW.map(([a, b, c, d]) => smooth(a, b, n) * smooth(d, c, n))), falls = (n) => clamp(tread(n + .5) - tread(n - .5));   // how far he has to stoop there, and still further where it goes down before him
function walker(t) {
  const n = where(t), h = ground(n), pace = (where(t - .05) - where(t + .05)) * 10, far = .42 * clamp(pace / 3), stoop = low(n), deep = stoop * falls(n), looks = during(t, EMPTY, CRACKED - .4, .7), shows = during(t, CRACKED, UNKNOWN, .6);   // `far`: how far he steps; and whether he looks into the coffin, and points up
  const lean = mix(.05, 1.16, stoop) + .5 * deep + .5 * looks, hip = [-.12 * stoop - .1 * looks, mix(.86, .62, stoop) - .1 * deep], on = ([x, up], a, long) => [x + Math.sin(a) * long, up + Math.cos(a) * long], neck = on(hip, lean, BACK), head = on(neck, lean * .6, .22);
  const pieces = { thigh: [], shin: [], coat: [], arm: [], head: [] }, put = (what, [x, up], turn, y) => { const [px, pz] = at([n - x, h + up]); pieces[what].push({ px, pz, y, turn }); };
  for (const k of [0, 1]) {
    const u = (t * 2.2 + (101.75 - n) * .12 + k / 2) % 1, y = k ? .3 : -.3, step = u < .5 ? 1 - 4 * u : 4 * u - 3, x = step * far + .02, foot = [x, tread(n - x) - h + .07 + (u < .5 ? 0 : .5 * far * Math.sin(u * TAU - Math.PI))];   // on the ground it goes back, and through the air it comes forward again
    const [dx, dh] = [foot[0] - hip[0], foot[1] - hip[1]], long = Math.min(hyp(dx, dh), 2 * LIMB - .004), bend = Math.sqrt(LIMB * LIMB - long * long / 4), knee = [hip[0] + dx / 2 - dh / long * bend, hip[1] + dh / 2 + dx / long * bend];
    put('thigh', hip, turned(knee[0] - hip[0], hip[1] - knee[1]), y); put('shin', knee, turned(foot[0] - knee[0], knee[1] - foot[1]), y + .02); put('arm', on(neck, lean, -.05), mix(-step * far * 1.3 - .25 * lean, -2.6, k ? 0 : shows), -1.6 * y);
  }
  put('coat', hip, lean, 0); put('head', head, 0, .05); return pieces;
}

/* ---- Where one looks: [time, the middle of what is seen, how much around it, how steeply]. At the end one sees the way he came, or on a phone what lies over it. ---- */
const looks = (phone) => {
  const keys = [[0, 97.5, 16, .34, 54], [2, 96, 14.6, .32, 54], [4.7, 77.5, 7.6, .3, 54], [6.8, 73.5, 8.2, .28, 54], [8.6, 67, 11, .3, 54], [10.6, 40, 25, .36, 52], [13, 25, 34, .42, 50], [15.6, 7, 43.6, .36, 50], [18.2, -9, 47, .27, 50], [20.4, -10, 47.5, .25, 50], [22.6, -11, 51, .28, 50], [25.2, -10.5, 55.4, .36, 50], ...(phone ? [[27.6, 25, 46, 1.24, 58], [END, 25.6, 45.6, 1.28, 58]] : [[27.6, 41, 40, 1.02, 58], [END, 41.6, 39.6, 1.05, 58]])];
  const [n, h, r, rise] = [1, 2, 3, 4].map((i) => through(keys.map((key) => [key[0], i === 3 ? Math.log(key[i]) : key[i]]))); return (t) => ({ at: [n(t), h(t)], r: Math.exp(r(t)), rise: rise(t) });
};

export function story(phone) {
  const { to } = lift(eye(phone)), look = looks(phone), spot = (p, y) => V(...to(...at(p), y));
  // The way he goes, in dashes along the middle of the low passages; and around the space that nobody has reached
  const way = [], middle = (n) => ground(n) + .62; for (let n = 100.4; n > -8.4; n -= 1.72) way.push({ n, p: spot([n, middle(n)], mix(high(n) - .008, floor(ground(n)) + .006, smooth(41, 43, n) * (1 - smooth(0, .2, aside(n))))), turn: -Math.atan(middle(n - .5) - middle(n + .5)) });
  const ringHigh = Math.max(...UNSEEN.map(over)) + .006, ring = Array.from({ length: 14 }, (_, i) => { const [a, b] = [UNSEEN[4 * i], UNSEEN[4 * i + 1]]; return { i, p: spot([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ringHigh), turn: Math.atan2(a[1] - b[1], a[0] - b[0]) }; });
  // What is lit: the edges of the gallery's seven steps, the five spaces, and the crack
  const ledges = Array.from({ length: 7 * EDGES.many }, (_, j) => { const k = j / EDGES.many | 0, i = j % EDGES.many; return { k, i, p: spot(EDGES.at(k, i), GALLERY.high(k + 2) + .003), turn: -Math.atan(.494) }; }), lamps = SPACES.flatMap((h, k) => Array.from({ length: 5 }, (_, i) => ({ k, i, p: spot([-8.92 - i * 1.046, h], HEART + (k < 4 ? .008 : .042)) }))), crack = { p: spot(CRACK[0], HEART + .0157) };

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told.
    put(light, t) {
      const told = t !== undefined; light.put('folk', told ? null : HERE); if (!told) { for (const name of ALL) light.put(name, null); light.balls = []; return; }
      const n = where(t), y = high(n), gone = 1 - soft(t, END - .3, END), many = (name, list, size) => light.put(name, list.map((one) => { const s = size(one); return s > .001 ? { ...one, size: s * METRE } : null; }));   // `gone`: at the end it all goes away
      for (const [name, list] of Object.entries(walker(t))) light.put(name, list.map(({ px, pz, y: up, turn }) => { const p = V(...to(px, pz, y)); p.y += up * METRE; return { p, turn, size: METRE }; }));
      const back = clamp((look(t).r - .54) / .5); many('dash', [...way, ...ring], ({ n: from, i }) => gone * (from ? mix(1, 1.7, back) * smooth(.7, 1.9, from - n) : 2.5 * soft(t, UNKNOWN + .4 + i * .08, UNKNOWN + .7 + i * .08)));   // larger when one goes back, so that one still sees them
      many('ledge', ledges, ({ k, i }) => during(t, SEVEN + .2 + k * .28 + i * .008, SEVEN + 2.9, .2)); many('lamp', lamps, ({ k, i }) => during(t, FIVE + .1 + k * .3 + i * .03, UNKNOWN + .1, .25)); many('mark', [crack], () => during(t, CRACKED + .4, FIVE, .5));
      light.put('cut', AROUND.slice(1).map((_, i) => (t > CUT + i * .025 ? {} : null)));
      light.mark('plug', { lit: during(t, SHUT + .2, SHUT + 2) }); light.mark('coffin', { lit: during(t, EMPTY + .2, CRACKED - .3) }); light.mark('roof', { lit: during(t, FIVE + 1.6, UNKNOWN + .1) });
      const { x, z } = spot([n, ground(n) + .5], y); light.balls = [[x, y, z, .016]];
    },
    view(t) { const { at: [n, h], ...from } = look(t); return { at: spot([n, h], LINED).toArray(), turn: 0, ...from }; },
  };
}
