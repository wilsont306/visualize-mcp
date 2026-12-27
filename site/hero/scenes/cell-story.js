// What happens in the cell when a protein is sent out, step by step: where everything that moves is at each moment, and where one looks from. Times are in seconds.
import { TAU, V, clamp, hyp, mix, smooth } from '../sheets.js';
import { carried, curve, door, gene, golgi, onNucleus, onRough, plan, rest, roughHigh, skin } from '../plans/cell.js';

// When each step begins, what is said (of several, another one each time; where a phone needs two lines, \u00a0 keeps words on one of them), and the moment that shows it best, where it waits.
const STEPS = [
  [0, 'A recipe in the DNA is copied', 2.2], [2.8, 'The copy, a message, leaves by a pore', 4.3], [4.8, 'A ribosome reads it and builds a protein', 6.7], [7.1, 'The protein folds inside the rough ER', 8.5],
  [8.9, 'A small bag, a\u00a0vesicle, carries it on', 10.6], [11.7, 'The Golgi finishes it and sorts it', 13], [13.9, 'A new vesicle takes it to the membrane', 15.1], [16.3, 'The two join, and\u00a0the\u00a0protein is out', 17.4],
  [18.5, ['This is how insulin leaves a cell', 'Antibodies leave cells the same way', 'Digestive enzymes get out this way too', 'A real cell takes half an hour or more'], 19.6],
], END = 21;
const LINKS = 40, BEADS = 22, BAG = .1, LOW = V(0, -.035, 0), HERE = [{ p: V() }];   // how many links the message has and how many beads the protein; how large a bag is, and how far under the middle of the protein its own is; and "where it was cut"
const soft = (t, a, b) => smooth(a, b, t), even = (t, a, b) => clamp((t - a) / (b - a)), between = (t, a, b, c, d) => soft(t, a, b) * (1 - soft(t, c, d));   // there from b to c

export function story(phone) {
  const L = plan(phone), [nx, nz] = L.nucleus, edge = skin(L), { middle, reach } = door(L), high = rest(L), { sacs, at: onSac } = golgi(L), on = (f, a, y) => { const [x, z] = f(a); return V(x, y, z); };

  /* The message: copied from the gene, lifted off it, then away by the next pore, over the edge of the nucleus and through a ribosome on the rough ER. */
  const way = gene(L).way, from = (j) => mix(.94, .06, j / (LINKS - 1)), lifted = (j) => { const p = way.getPointAt(from(j)); return V(p.x + (nx - p.x) * .07, -.11 + .012 * Math.sin(j * .9), p.z + (nz - p.z) * .07 + .02); };
  const [k, turn] = [0, L.rough[0][0] + .46], shelf = roughHigh(k), reader = on((a) => onRough(L, k, a, .25), turn, shelf), inside = on((a) => onRough(L, k, a, .02), turn, shelf), ring = (q, out, y) => on((a) => onNucleus(L)(a, out), (q + .5) / L.gaps * TAU, y);
  const gap = Array.from({ length: L.gaps }, (_, q) => q).reduce((a, b) => (ring(b, -.33, 0).distanceTo(reader) < ring(a, -.33, 0).distanceTo(reader) ? b : a)), start = Array.from({ length: 9 }, (_, i) => lifted((8 - i) / 8 * (LINKS - 1)));
  const out = curve([...start, ring(gap, -.47, .07), ring(gap, -.335, .165), ring(gap, -.18, .10), reader.clone().setY(shelf + .043), ...[.09, .2, .32].map((a) => on((b) => onRough(L, k, b, .27), turn + a, shelf + .03))]), rolled = curve(start).getLength(), whole = out.getLength(), space = rolled / (LINKS - 1);
  let met = 0; for (let i = 0, best = 9; i <= 300; i++) { const d = out.getPointAt(i / 300).distanceTo(reader); if (d < best) { best = d; met = i / 300 * whole; } }   // how far along the ribosome sits
  function message(t) {
    const made = even(t, .8, 2.6) * (LINKS - 1), gone = soft(t, 2.9, 4.8) * (met - rolled) + even(t, 4.9, 7.3) * .62, list = [];
    for (let j = 0; j < LINKS && j <= made; j++) {
      const s = rolled - j * space + gone, u = s / whole, p = out.getPointAt(clamp(u)), up = soft(made - j, 0, 7); if (gone === 0) p.lerp(way.getPointAt(from(j)).add(V(0, .05, 0)), 1 - up);
      const size = .014 * clamp((1 - u) * 9) * (1 - soft(t, 7.2, 7.9)), read = hyp(p.x - reader.x, p.z - reader.z) < .042 && p.y < shelf + .064; if (size > .0005 && !read) list.push({ p, size });   // `read`: inside the ribosome, where one does not see it
    }
    return list;
  }

  /* The protein: a chain out of the ribosome, seen through a window into the rough ER; there it folds, and stays folded. */
  const across = V(Math.cos(turn) * 1.04, 0, Math.sin(turn)).normalize(), along = V(-across.z, 0, across.x), window = V(inside.x, shelf + .05, inside.z), WIDE = .165;
  const chain = curve(Array.from({ length: 25 }, (_, i) => { const u = i / 24; return window.clone().addScaledVector(across, WIDE * mix(-1.05, .62, u)).addScaledVector(along, WIDE * .56 * Math.sin(u * TAU * 1.6) * smooth(0, .2, u)).setY(shelf + .095); })), long = chain.getLength(), fit = long / (BEADS + .5);
  const ball = Array.from({ length: BEADS }, (_, i) => { const u = (i + .5) / BEADS, a = u * TAU * 3.6, r = Math.sqrt(1 - (1 - 2 * u) ** 2) * .036; return V(Math.cos(a) * r, (.5 - u) * .066, Math.sin(a) * r); });

  /* The two rides: out of the rough ER and along a track to the Golgi, and from there up to the membrane, along another track where one lies open. */
  const n = sacs.length - 1, sac = (q) => { const i = Math.min(n - 1, Math.floor(q)), u = q - i, a = mix(.24, .06, q / n), [p, r] = [i, i + 1].map((k) => on((a) => onSac(k, a), a, sacs[k].y + .05)); return p.lerp(r, u).setY(mix(sacs[i].y, sacs[i + 1].y, u) + .05 + .07 * Math.sin(Math.PI * u)); };
  const rail = ([i, a, b]) => Array.from({ length: 6 }, (_, k) => V(...carried(L, i, mix(a, b, k / 5), BAG, a > b).at).sub(LOW)), first = sac(0), last = sac(n), step = (inn, y) => { const [x, z] = edge.at(middle, inn); return V(x, Math.max(y, high([[x, z]], -1) + .15), z); };
  const toGolgi = curve([window.clone().setY(shelf + .115), on((a) => onRough(L, k, a, -.02), L.rough[k][0] + .12, shelf + .06), ...rail(L.ways[0]), first.clone().add(V(-.16, .10, .03))]), toEdge = curve([last.clone().add(V(.18, .08, .02)), ...(L.ways[1] ? rail(L.ways[1]) : []), step(.95, -.3), step(.72, -.1), step(.5, .24)]), [ox, oz] = edge.out[middle], doorway = (inn) => { const [x, z] = edge.at(middle, inn); return V(x, .25, z); };
  // `on`: from where to where of its line a ride has a track under it. A motor waits there for the vesicle, walks under it, and stays behind where the track ends.
  const far = (line, k) => { const all = line.getLengths((line.points.length - 1) * 40); return all[k * 40] / all.at(-1); }, rides = [[toGolgi, 9.3, 11.7, L.ways[0], 2], [toEdge, 14.3, 16.3, L.ways[1], 1]].map(([line, a, b, way, k]) => ({ line, a, b, way, on: way && [far(line, k), far(line, k + 5)] }));
  const ride = ({ a, b }, t) => clamp(soft(t, a, b) * .75 + even(t, a, b) * .25), motor = ({ a, way: [i, from, to], on: [first, last] }, t, u) => {
    const q = even(u, first, last), { foot: [x, y, z], turn } = carried(L, i, mix(from, to, q), BAG, from > to), goes = clamp(9 * Math.min(q, 1 - q)), size = soft(t, a, a + .3) * (1 - soft(u, last + .03, last + .15)); return size > .01 ? [{ p: V(x, y + .012 * goes * Math.abs(Math.sin(t * 11)), z), turn: turn + .16 * goes * Math.sin(t * 11), size }] : null;
  };
  const there = (t) => 1 - soft(t, END - .5, END);   // at the end it is gone
  // the middle of the protein
  function middleAt(t) {
    if (t < 9.3) return window.clone().setY(shelf + .115); if (t < 11.7) return toGolgi.getPointAt(ride(rides[0], t)); if (t < 12.1) return toGolgi.getPointAt(1).lerp(first, soft(t, 11.7, 12.1)); if (t < 13.8) return sac(even(t, 12.1, 13.8) * n);
    if (t < 14.3) return last.clone().lerp(toEdge.getPointAt(0), soft(t, 13.8, 14.3)); if (t < 16.3) return toEdge.getPointAt(ride(rides[1], t)); return doorway(mix(.5, .17, soft(t, 16.3, 16.9))).lerp(doorway(-.55).setY(.2), soft(t, 17, 18.1)).lerp(doorway(-.75).setY(.2), soft(t, 18, 21));
  }
  function protein(t) {
    const grown = even(t, 5.1, 7.1) * (BEADS + .5), list = [], c = middleAt(t); for (let i = 0; i < BEADS && i < grown; i++) { const f = soft(t, 7.3 + i * .025, 8.2 + i * .025), p = chain.getPointAt(clamp((grown - i) * fit / long)).lerp(ball[i].clone().add(c), t > 9 ? 1 : f); list.push({ p, size: mix(.0145, .019, f) * clamp(grown - i) * there(t) }); }
    return list;
  }
  const sugar = (t) => [V(.052, .03, .01), V(.038, .04, .042)].map((o, i) => ({ p: middleAt(t).add(o), size: .021 * soft(t, 12.7 + i * .2, 12.95 + i * .2) * there(t) })).filter(({ size }) => size > 0);   // two of them, which it gets in the Golgi
  const tilt = Math.atan2(oz, ox), one = (p, size, turn = 0) => (size > .008 ? [{ p, size, turn }] : null);
  const parting = (t) => { const wide = .15 * between(t, 16.4, 16.9, 17.5, 18.1), list = []; for (let i = middle - reach; i <= middle + reach; i++) if (edge.doors.every((k) => Math.abs(i - k) >= 1.6)) for (const [inn, s] of [[.058, 1], [.254, -1]]) { const k = (i - middle) / (reach + 1), [x, z] = edge.at(i, inn, wide * (i === middle ? .5 : Math.sign(k) * (1 - Math.abs(k)))), [a, b] = edge.out[i]; list.push({ p: V(x, .22, z), turn: Math.atan2(-b * s, -a * s) }); } return list; };

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told.
    put(light, t) {
      const told = t !== undefined; light.put('rider', told ? null : HERE); light.put('door', parting(told ? t : 0)); if (!told) { for (const name of ['message', 'protein', 'sugar', 'bag', 'open bag', 'legs', 'reader', 'copier', 'window']) light.put(name, null); light.balls = [[...carried(L, ...L.rider).at, L.rider[2]]]; return; }
      const p = middleAt(t), now = rides.find(({ a, b }) => t >= a && t < b), size = BAG * (between(t, 8.9, 9.25, 11.8, 12.1) + between(t, 13.9, 14.25, 17.1, 17.8)), opens = t > 16.75, hung = p.clone().add(LOW);
      light.put('message', message(t)); light.put('protein', protein(t)); light.put('sugar', sugar(t)); light.put('bag', one(hung, opens ? 0 : size)); light.put('open bag', one(hung.lerp(doorway(.17).add(LOW), +opens), opens ? size : 0, tilt));
      light.put('legs', now?.way ? motor(now, t, ride(now, t)) : null);
      const made = way.getPointAt(mix(.94, .06, even(t, .8, 2.6))); light.put('copier', one(made.setY(-.215), between(t, .5, .8, 2.6, 2.9), 1.2)); light.put('reader', one(reader, 2 * between(t, 4.3, 4.6, 8.4, 8.8), turn + 2)); const wide = WIDE * between(t, 4.8, 5.2, 8.9, 9.3); light.put('window', one(window, wide));
      light.balls = [size ? [hung.x, hung.y + size * .3, hung.z, size] : t > 9 ? [p.x, p.y, p.z, .05 * there(t)] : [0, 0, 0, 0], [made.x, -.24, made.z, .045 * between(t, .5, .8, 2.6, 2.9)], [reader.x, shelf + .05, reader.z, .05 * between(t, 4.3, 4.6, 8.4, 8.8)], [window.x, shelf + .05, window.z, wide]];
    },
    // Where one looks at `t`: from one step's place to the next one's, which may move with what is going on. The rides are seen more steeply, so that nothing comes to stand before the vesicle.
    view(t) {
      const i = STEPS.findLastIndex(([from]) => t >= from), all = [
        () => [way.getPointAt(.5), .46], () => [ring(gap, -.3, .1), .42], () => [reader.clone().lerp(window, .6), .32], () => [window, .27], () => [middleAt(t).lerp(V(nx, 0, nz), .08), .5, 62], () => [middleAt(t).lerp(sac(n / 2), .5), .55], () => [middleAt(t), .5, 62], () => [doorway(-.08), .46], () => [doorway(phone ? .05 : .45), .9],
      ], [b, r, steep = 52] = all[i](), [a, q, was = 52] = all[Math.max(0, i - 1)](), v = i ? soft(t, STEPS[i][0], STEPS[i][0] + 1.1) : 1; return { at: a.clone().lerp(b, v).toArray(), r: Math.exp(mix(Math.log(q), Math.log(r), v)), rise: mix(was, steep, v), turn: 0 };
    },
  };
}
