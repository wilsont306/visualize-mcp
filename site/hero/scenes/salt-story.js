// What happens when salt is dropped in water, step by step: where each ion and each water is at every moment, and where one looks from. Times are in seconds.
import { T, TAU, V, clamp, mix, smooth } from '../sheets.js';
import { BY, FLOOR, ONE, OVER, RADIUS, corner, holding, hydrogens, ion, leaving, plan, shells, signs, strips, unit, waters } from '../plans/salt.js';

// When each step begins, what is said (of several, another one each time; where a phone needs two lines, \u00a0 keeps two words on one of them), and the moment of it that shows it best, for those who want no movement.
const STEPS = [
  [0, 'Salt: plus and minus ions, by turns', 1.05], [2.3, 'Water points its plus\u00a0ends at a minus ion', 4.25], [4.8, 'Only three neighbours hold a corner ion', 6.1], [7, 'About six waters wrap\u00a0it, and it drifts off', 8.6],
  [9.2, 'At a plus ion, water points its minus end', 10.7], [11.7, 'So the crystal comes apart, ion by ion', 14.75], [14.8, ['Not gone: let the water\u00a0dry, and it is back', 'Sea salt is made this way: the water dries'], 16.55],
], END = 18.5;
// Of those who leave: when the first water sets out for it; on which sides three take hold of it while it still stands in the crystal, and from which side each comes; when it comes loose, and when it is where it floats to; when it sets out on the way back, and when it is home.
const LEAVES = [
  [1.9, [[-.6, -.9], [.15, .15], [.95, .95]], 7.1, 9.1, 15.5, 16.5], [8.7, [[-.15, -.45], [.87, 1.17], [1.87, 1.57]], 11, 12.3, 15.4, 16.4], [11.4, [[-.3, -.7], [.6, 0], [1.5, .8]], 12.7, 13.9, 15.3, 16.2],
  [11.7, [[-.1, -.4], [.9, 1.2], [1.9, 1.6]], 13, 14.1, 15.2, 16], [12.6, [[-.25, -.55], [.65, .95], [1.55, 1.25]]],
];
const NEVER = [90, 91, 92, 93], DRY = 14.9, AGAIN = 17;   // the last one stays. When the water goes, and when it and the picture at rest come back
const soft = (t, a, b) => smooth(a, b, t), even = (t, a, b) => clamp((t - a) / (b - a)), between = (t, a, b, c, d) => soft(t, a, b) * (1 - soft(t, c, d));   // there from b to c

export function story(phone) {
  const L = plan(phone), { block: [n], step, corner: [left, front], glass: { half, foot } } = L, pm = unit(L), size = Object.fromEntries(Object.entries(RADIUS).map(([what, r]) => [what, r * pm]));
  const out = corner(L), floats = shells(L), all = waters(L), ions = leaving(L).map((cell) => ion(L, cell)), last = ions.length - 1, rests = out.waters.length + floats.length * 6 + 1, place = ({ x, y, z }) => V(x, y, z);   // `last`: who is only pulled at; `rests`: how many of the waters are there at rest

  /* The crystal goes out of the beaker at its open end, and falls into the water. On the page it slides, at the bottom of the water it lies deeper. */
  const high = front + size.Cl - L.water + .3, fall = (t) => { const u = even(t, 1.15, 2.05); return u * u * (3 - 2 * u); }, raised = (t) => { const u = soft(t, .05, .85) * (1 - fall(t)); return V(0, smooth(0, .18, u), -high * u); };

  /* An ion that leaves: it gives a little, comes loose, floats, and goes home. The corner ion is on its way out when the picture is at rest. */
  const way = (a, b, c, d, u) => a.clone().multiplyScalar((1 - u) ** 3).addScaledVector(b, 3 * u * (1 - u) ** 2).addScaledVector(c, 3 * u * u * (1 - u)).addScaledVector(d, u ** 3);
  const homes = ions.map(place), under = (q) => homes[q].clone().add(V(0, -step, 0)), goes = L.goes.map(([x, y, z]) => V(x, y, z)), pull = V(.86, .30, .42);   // `pull`: which way the waters tug, off all three neighbours
  const free = (q) => (q === last ? NEVER : LEAVES[q].slice(2)), give = (q, t) => { const [loose] = free(q); return q === last ? .16 * between(t, 14.35, 14.7, DRY, DRY + .4) : q ? .12 * between(t, loose - .7, loose - .45, loose - .4, loose - .2) + .2 * soft(t, loose - .25, loose) : .19 * between(t, 5.75, 6, 6.1, 6.35) + .28 * soft(t, 6.6, loose); };
  const at = (q, t) => {
    const [loose, there, back, home] = free(q); if (t < loose) { const p = homes[q].clone().add(raised(t)).addScaledVector(pull, give(q, t)); return q ? p : p.lerp(place(out), 1 - soft(t, 0, .3)); }
    if (!q && t > AGAIN) return homes[0].clone().lerp(place(out), soft(t, AGAIN + .1, AGAIN + .9));
    const from = homes[q].clone().addScaledVector(pull, give(q, loose)), to = goes[q], end = homes[q], u = soft(t, loose, there), v = soft(t, back, home), sway = u * (1 - v);
    const p = v ? way(to, to.clone().add(V(0, .7, 0)), end.clone().add(V(.7, .25, .3)), end, v) : way(from, from.clone().add(V(.9, .15, .2)), to.clone().add(q === 1 ? V(-.9, .1, phone ? 0 : .45) : V(-.2, .5, 0)), to, u); return p.add(V(.025 * Math.sin(t * 1.3 + q * 2), .03 * Math.sin(t * 1.7 + q), .02 * Math.cos(t * 1.1 + q)).multiplyScalar(sway));
  };

  /* A water: from the ground it comes up, and then over to its ion, so that it does not go through the glass in front; it turns to it and holds it, and goes off through the open end when all dries. Six belong to each ion, of which three come first. Those of the picture at rest sink down at first, and come back at the end. */
  const crew = (w) => { const q = Math.floor(w / 6), k = w % 6, [first] = LEAVES[q], [loose] = free(q), comes = k < 3 ? first + k * .16 : loose - .2 + (k - 3) * .14; return { q, k, by: q ? k : BY[k], comes, near: comes + (k < 3 ? 1 : .9) }; };
  const held = (w, t) => {
    const { q, k, by, comes, near } = crew(w), [loose, there] = free(q), { what } = ions[q], p = at(q, t), floating = (L.goes[q]?.[3] ?? 0) + k / 6 * TAU, [side, from] = LEAVES[q][1][k] ?? [floating, Math.cos(floating) < 0 ? Math.PI - floating : floating + .6];
    const turned = soft(t, near - .1, near + .5), till = q ? loose : 4.75, shine = k < 3 && q < 2 ? between(t, near, near + .05, till, till + .05) : 0, far = mix(1.42, 1, k < 3 ? soft(t, near + .5, near + .85) : soft(t, near - .2, near + .3));
    const o = holding(L, { what, x: p.x, y: p.y, z: p.z }, mix(side, floating, soft(t, loose, there)), by, far); o.way += (1 - turned) * (by % 2 ? 2.3 : -2.3); if (shine) o.lit = what === 'Na' ? [shine] : [0, by % 2 ? shine : 0, by % 2 ? 0 : shine]; if (t >= near) return o;
    const u = soft(t, comes, near), x = clamp(p.x + Math.cos(from) * 1.45, -half + .35, half - .35), z = clamp(p.z + Math.sin(from) * 1.45, L.water + .45, foot - .55); return { x: mix(x, o.x, u), y: mix(FLOOR + .16, o.y, 1 - (1 - u) ** 2), z: mix(z, o.z, u * u), way: o.way, size: soft(t, comes - .1, comes + .25), pale: 1 - soft(t, comes, comes + .6) };
  };
  // When it dries they fly up, and leave no shadow on the ground.
  const water = (w, t) => {
    const here = w < rests ? Math.max(1 - soft(t, 0, .35), soft(t, AGAIN + w * .015, AGAIN + .75 + w * .015)) : 0; if (here) return { ...all[w], y: mix(FLOOR + .12, all[w].y, here), size: smooth(0, .4, here), pale: 1 - here };
    const o = held(w, t), from = DRY + (o.z - L.water) * .1, u = even(t, from, from + .95); return u ? { x: o.x + (o.x - .3) * .08 * u, y: o.y + .9 * smooth(0, .8, u), z: o.z - (o.z - L.water + 1.1) * u * u, way: o.way + u * (w % 2 ? 1 : -1), size: (o.size ?? 1) * (1 - smooth(.7, 1, u)), pale: .75 * u, shade: 1 - smooth(0, .4, u) } : o;
  };
  // The water they are in goes down to the foot of the beaker, and with it what lies on the ground, strip by strip.
  const pool = (t) => { const { half, flare } = L.glass, much = 1 - soft(t, DRY, DRY + 1.3) * (1 - soft(t, AGAIN - .4, AGAIN + .3)), p = V(0, 0, foot * (1 - much)); return [...(much > .01 ? [{ p, size: [1, 1, much] }, { p, size: [(half + flare * much) / (half + flare), 1, much] }] : [null, null]), ...Array.from({ length: strips(L) }, (_, i) => ({ p: V(0, -.1 * (1 - smooth(i, i + 1, much * strips(L))), 0) }))]; };

  /* ---- Where all of it is put, by its number: what is not in the list is not there ---- */
  // A water right in front throws no shadow, for that would only fall on the rim of the beaker: a shadow falls .36 further to the front for each unit that it falls down.
  const lay = (list, w, { size = 1, pale = 0, shade = 1, lit = [], ...o }) => { if (size < .02) return; const from = V(o.x, o.y + OVER, o.z), one = ONE.water(w); shade *= 1 - soft(o.z + .36 * o.y, foot - .45, foot - .15); if (shade > .02) list[ONE.shade(w)] = { p: from, turn: o.way, size: size * shade }; [from, ...hydrogens(L, o), from, ...signs(L, o)].forEach(({ x, y, z, size: own = 1 }, i) => { if (own * size > .02) list[one + i] = { p: V(x, y, z).sub(from).multiplyScalar(size).add(from), size: own * size, pale, lit: lit[i] }; }); };
  const atRest = () => { const list = []; list[ONE.crystal] = list[ONE.hold] = {}; list[ONE.below(0)] = { p: under(0) }; ions.forEach((_, q) => { list[ONE.ion(q)] = { p: q ? homes[q] : place(out) }; if (q) list[ONE.dark(q)] = {}; }); floats.forEach((o, i) => { list[ONE.floats(i)] = { p: place(o) }; }); for (let w = 0; w < rests; w++) lay(list, w, all[w]); return [...list]; };
  const told = (t) => {
    const list = [], up = raised(t); list[ONE.crystal] = { p: up }; for (let w = 0; w < all.length; w++) lay(list, w, water(w, t));
    ions.forEach((_, q) => { const p = at(q, t), gone = p.distanceTo(homes[q].clone().add(up)), seen = smooth(.25, .5, gone); list[ONE.ion(q)] = { p }; if (q && gone < .12) list[ONE.dark(q)] = { p: up }; if (seen) list[ONE.below(q)] = { p: under(q), size: seen }; });
    floats.forEach((o, i) => { const here = Math.max(1 - soft(t, 0, .35), soft(t, AGAIN, AGAIN + .8)); if (here > .02) list[ONE.floats(i)] = { p: V(o.x, mix(FLOOR, o.y, here), o.z), size: here, pale: 1 - here }; }); return [...list];
  };

  /* ---- Yellow: what it is about, and what holds. It lies over the balls, along the reader's line of sight. ---- */
  const lifted = (p, t, by) => { const a = view(t).rise * Math.PI / 180; return p.clone().add(V(0, Math.sin(a) * by, Math.cos(a) * by)); }, tilt = new T.Quaternion().setFromAxisAngle(V(1), .32);
  const link = (a, ra, b, rb, t, much, many = 4) => (much > .02 ? Array.from({ length: many }, (_, i) => { const long = a.distanceTo(b), from = ra, to = long - rb * .86; return { p: lifted(a.clone().lerp(b, mix(from, to, i / (many - 1)) / long), t, .42), size: .026 * much }; }) : []);
  const THREE = [[-1, 0, 0], [0, 0, -1], [0, -1, 0]].map((v) => V(...v).multiplyScalar(step).add(homes[0])), named = (i) => 4.95 + i * .25;   // the three neighbours of the corner ion, and when each is pointed out
  const holds = (t) => THREE.flatMap((p, i) => link(p, size.Na, at(0, t), size.Cl, t, between(t, named(i) + .1, named(i) + .35, 7, 7.25)));
  const ring = (p, what, t, much) => (much > .02 ? [{ p: lifted(p, t, .24), q: tilt, size: mix(size[what] * .8, what === 'Cl' ? .475 : .31, much) }] : []);
  const rings = (t) => [
    ...ions.slice(0, last).flatMap(({ what }, q) => { const [first] = LEAVES[q], [loose, there] = free(q); return ring(at(q, t), what, t, q ? between(t, q > 1 ? loose - .5 : first + .8, q > 1 ? loose - .2 : first + 1.1, there - .6, there - .2) : between(t, 2.6, 2.9, 4.8, 5) + between(t, 6.9, 7.2, 8.4, 8.8)); }),
    ...THREE.flatMap((p, i) => ring(p, 'Na', t, between(t, named(i), named(i) + .25, 6.9, 7.1))),
  ];

  /* When the crystal falls in, water goes up on both sides of it, and drops fly off that. */
  const splash = (() => { let t = 1.15; while (front + size.Cl + raised(t).z < L.water && t < 2) t += .01; return t; })(), sides = [[left + (n - 1) * step + size.Cl * .8, 1], [left - size.Cl * .8, -.42]];   // when; and on each side where, and how wide
  const splashed = (t) => { const s = t - splash, high = soft(s, 0, .2) * (1 - soft(s, .24, .7)); return high > .02 ? sides.map(([x, wide]) => ({ p: V(x, .2, L.water), size: [wide * (.8 + s * .5), 1, high] })) : null; };
  const drops = Array.from({ length: 16 }, (_, i) => { const [x, wide] = sides[i % 4 ? 0 : 1], far = (i * 7 % 16) / 15; return { x: x + wide * (.2 + far), over: wide * (.3 + far * 1.5), up: 3.5 - far * 1.4 - 1.5 * (i * 11 % 16) / 15, late: .1 + .04 * (i * 5 % 4), size: .05 + .07 * (i * 3 % 5) / 4 }; });
  const thrown = (t) => drops.flatMap(({ x, over, up, late, size }) => { const s = t - splash - late, z = L.water - .3 - up * s + 4.6 * s * s; return s > 0 && z < L.water ? [{ p: V(x + over * s, .3, z), size }] : []; });

  /* Where one looks at `t`: from one step's place to the next one's, which may move with what is going on, and at the end at the whole picture. On a phone a little further up, for the sentence stands below. */
  const above = V(0, 0, phone ? -.3 : 0), near = V(homes[0].x + .3, .25, front - .1).add(above), views = [
    (t) => ({ at: V(left + (n - 1) * step * .5 + (phone ? .5 : 1), 0, mix(L.water - high / 2 + .3, .1, fall(t))), r: phone ? 2.35 : 2.2, rise: 58 }),
    () => ({ at: near, r: 1.12 }), () => ({ at: near.clone().add(V(phone ? -.13 : -.05, -.1, .05)), r: phone ? 1.17 : 1, rise: 50 }), (t) => ({ at: near.clone().lerp(at(0, t).add(above), phone ? .75 : .55), r: 1.35 }),
    (t) => ({ at: homes[1].clone().lerp(at(1, t), .4).add(phone ? V(.45, -.25, -.2) : V(1.1, -.25, -.36)), r: phone ? 1.12 : 1.25 }),
  ];
  function view(t) {
    const i = Math.min(views.length - 1, STEPS.findLastIndex(([from]) => t >= from)), { at: b, r, rise = 57 } = views[i](t), { at: a, r: q, rise: was = 57 } = views[Math.max(0, i - 1)](t), v = i ? soft(t, STEPS[i][0], STEPS[i][0] + 1.1) : 1;
    return { at: a.clone().lerp(b, v).toArray(), r: Math.exp(mix(Math.log(q), Math.log(r), v)), rise: mix(was, rise, v), turn: 0, whole: soft(t, STEPS[5][0] + .1, STEPS[5][0] + 1.4), farther: phone ? 1.03 : 1.07, aside: [0, -.034] };
  }
  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })), view,
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told.
    put(light, t) {
      light.put('salt', t === undefined ? atRest() : told(t)); light.put('pool', pool(t ?? 0)); if (t === undefined) { for (const name of ['dot', 'ring', 'drop', 'splash']) light.put(name, null); return; }
      light.put('dot', holds(t)); light.put('ring', rings(t)); light.put('drop', thrown(t)); light.put('splash', splashed(t));
    },
  };
}
