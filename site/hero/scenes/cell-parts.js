// Cuts an animal cell, open at the page, out of sheets. Runs in the worker; the plan says where everything lies.
import { T, TAU, V, Pile, clamp, crowd, cut, disc, field, hyp, mix, random, ringed, smooth, steps, tint } from '../sheets.js';
import { FLOOR, LEDGES, MITO, ball, carried, curve, door, edgeOf, gene, golgi, ledge, mito, nucleus, onNucleus, outward, plan, pores, reach, ribosomes, roughHigh, round, runs, skin, track, turned } from '../plans/cell.js';

// One box of pigments: [low, high] of each family, and the colour its lines are drawn in. NEAR: things too small for the whole picture are only drawn when a unit is at least so many pixels large.
const NEAR = 250, INK = 0x1f2f57, P = {
  cell: [0x9cb3da, 0xf7f9fe], rim: 0xf6f8fd, cellInk: 0x5d77a8, floor: 0xd3dff3,
  nucleus: [0xb8463f, 0xee8f7f], inside: [0xe9a096, 0xd9796f], nucleusInk: 0x7a2323, dna: 0xa62f45, bead: 0xf6cfc4,
  rough: [0x5577c4, 0xa9c0ee], roughInk: 0x243c80, smooth: [0x8b86c9, 0xc3bfe9], smoothInk: 0x57519a,
  golgi: [0xc98a3c, 0xf3cd92], golgiInk: 0x74480f, mito: [0x3d8f86, 0x86cbbd], mitoInk: 0x0f4744, lyso: [0x8a4776, 0xcf9cc0], lysoInk: 0x5d2a50, bone: 0xf7f3e8, boneInk: 0x4a5a86, message: 0xd9566a, motor: 0x7a58b0,
};
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);
const around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));

export function* parts(phone) {
  const L = plan(phone), [nx, nz, nr] = L.nucleus, pile = () => new Pile();
  const thing = (part, p, use) => ({ part, ...p.arrays, ...use }), many = (part, p, list, use) => ({ part, ...crowd(p, list), ...use });
  const edge = edgeOf(L), nuc = nucleus(L), core = L.core, taken = [], A = L.cell[0] + .4, B = L.cell[1] + .4;   // `taken`: fields of what already stands on the floor

  /* The bowl: a rim of the page's own white, then sheets going down and in, each a step deeper in colour. */
  const whole = field(edge, [-A, -B, A, B], .05), hollow = (d, out) => cut(whole.map((v, x, z) => Math.max(v - out, -(v + ledge(d, x, z)))));
  {
    const rim = pile(), bowl = pile(), tone = steps(P.cell[1], P.cell[0], LEDGES.length + 1);
    for (const [out, y] of [[.13, .055], [.085, .11], [.035, .165]]) rim.sheet(hollow(.1, out), { y, t: .045, top: P.rim, side: 0xd3def2, print: 0xeef3fc, pen: [P.cellInk, .55, 0], inside: false });
    rim.sheet(hollow(.31, 0), { y: .22, t: .045, top: P.rim, side: 0xd3def2, print: 0xe4ebf8, pen: [INK, 1.5, 1.6] });
    LEDGES.forEach(([d, y], i) => bowl.sheet(hollow(d, -.10 - i * .05), { y, t: .085, bevel: .012, top: tone[i], side: tint(tone[i], 0xffffff, .5), print: P.floor }));
    bowl.sheet(cut(whole, -.7), { y: FLOOR, t: .03, top: tone.at(-1), print: P.floor });
    yield thing('membrane', rim); yield thing('floor', bowl);
  }

  /* The nucleus: shoulders stepping up to the cut, then down inside. In the cut its envelope: two skins with a space between them, which run into each other at every pore. */
  {
    const p = pile(), f = field(nuc, [nx - nr - .3, nz - nr - .3, nx + nr + .3, nz + nr + .3], .04), ring = (o, i) => cut(f.map((v) => Math.max(v - o, -(v - i)))), at = round(L);
    const out = Array.from({ length: 8 }, (_, i) => { const t = i * .193; return [-.24 + .27 * Math.cos(t), -.575 + .62 * Math.sin(t)]; }), tone = steps(P.nucleus[0], P.nucleus[1], out.length + 1);
    out.forEach(([d, y], i) => p.sheet(ring(d, i === 7 ? -.405 : d - .12), { y, t: .04, top: tone[i], print: 0xe9a08c, pen: [P.nucleusInk, i ? .45 : 1.1, i ? 0 : 1.5], inside: i === 7 }));
    const lip = field((x, z) => { const k = at(x, z) * L.gaps - .5; return smax(Math.abs(nuc(x, z) + .335) - .056, .050 - Math.abs(k - Math.round(k)) / L.gaps * TAU * nr, .045); }, [nx - nr - .2, nz - nr - .2, nx + nr + .2, nz + nr + .2], .022);
    p.sheet(cut(lip), { y: .145, t: .05, top: tone[8], side: 0xf3aaa2, print: 0xe07f68, pen: [P.nucleusInk, 1.05, 1.1] }); p.sheet(cut(lip, -.024), { y: .149, t: .003, top: 0xc9575c, bevel: 0, print: 0xf6d3c8, pen: [0x9c2534, .3, .5] });
    const inn = [[-.435, -.05], [-.475, -.14], [-.53, -.23]], deep = steps(P.inside[1], P.inside[0], inn.length + 1);
    inn.forEach(([d, y], i) => p.sheet(ring(d + .2, d), { y, t: .035, top: deep[i], side: tint(deep[i], P.nucleus[1], .5), print: 0xf6d3c8, ink: .02, pen: [P.nucleusInk, .45, 0] }));
    p.sheet(cut(f, -.38), { y: -.32, t: .03, top: deep.at(-1), print: 0xf6d3c8, ink: .02 }); taken.push((x, z) => nuc(x, z) - .05); yield thing('nucleus', p);
  }

  /* DNA: one long thread to each part of the nucleus. Every few steps it is wound around a bead, one turn and two thirds; from far one only sees that there are beads. As one comes nearer they go from the red of the thread to the pale of their protein. */
  {
    const thread = pile(), line = pile(), bead = pile(), helix = pile(), list = [], paler = (from, to) => steps(from, to, 7).slice(1), tops = paler(0xb43d50, P.bead), sides = paler(0x7d1f35, 0xe9a79c), prints = paler(P.dna, P.bead);
    bead.sheet(disc(0, 0, .026, 12), { y: .021, t: .042, top: 0xb43d50, side: 0x7d1f35, lip: 0xc9606c, print: P.dna, ink: .92, bevel: .007 });
    const wound = (step) => pile().sheet(disc(0, 0, .024, 14), { y: .023, t: .046, top: tops[step], side: sides[step], print: prints[step], bevel: .006 }).rod(Array.from({ length: 18 }, (_, i) => { const a = i / 17 * TAU * 1.67; return [Math.cos(a) * .027, i / 17 * .026 - .013, Math.sin(a) * .027]; }), .0066, { top: P.dna, sides: 4 });
    const string = (points) => {
      const c = curve(points), n = Math.round(c.getLength() / .072), l = c.getSpacedPoints(n * 2); thread.rod(l.map((v, i) => [v.x, v.y + (i % 2 ? 0 : .012), v.z]), .0066, { top: P.dna, sides: 4 }); line.pen(l.map((v) => [v.x, v.y + .021, v.z]), [P.dna, 1, 1.3]);
      for (let i = 1; i < l.length; i += 2) { const d = l[i].clone().sub(l[i - 1]), a = Math.atan2(d.z, d.x); list.push({ p: l[i], q: new T.Quaternion().setFromAxisAngle(V(0, 1), -a).multiply(new T.Quaternion().setFromAxisAngle(V(1), .30 * Math.sin(i * 1.7))) }); }
    };
    const far = [.73, .635, .54, .445, .35, .255], behind = [.54, .635, .73], own = phone ? [[3.5, 4.66, far], [4.82, 6.05, behind], [6.2, 7.3, far.slice(0, 3)], [1.02, 1.98, far]] : [[3.5, 4.62, far], [4.76, 6.02, behind], [6.16, 7.32, far.slice(0, 4)], [1.02, 2, far]];   // `behind`: the last row runs behind the nucleolus
    own.forEach(([a0, a1, radii], k) => string(runs(L)(a0, a1, radii, k).flat()));

    /* On its last thread one gene lies open, so that one sees what the thread is: two strands around each other, and the steps between them, ten to a turn. */
    const { first, open, more, way: c } = gene(L); string([...first, open[0]]); string([open.at(-1), ...more.flat()]);
    const turns = 7, at = (u, turn) => { const p = c.getPointAt(u), t = c.getTangentAt(u), r = .038 * smooth(0, .07, u) * smooth(1, .93, u), a = u * turns * TAU + turn; return [p.x + t.z * Math.cos(a) * r, p.y + .03 + Math.sin(a) * r, p.z - t.x * Math.cos(a) * r]; };   // a right-handed screw
    for (const [turn, top] of [[0, P.dna], [Math.PI, 0xc64a5a]]) helix.rod(Array.from({ length: turns * 18 + 1 }, (_, i) => at(i / turns / 18, turn)), .010, { top, ink: .92, sides: 5 });
    for (let i = 1; i < turns * 10; i++) { const e = at(i / turns / 10, 0), g = at(i / turns / 10, Math.PI), m = e.map((v, k) => (v + g[k]) / 2), [one, two] = i % 2 ? [0xf3c14d, 0x7fc0b0] : [0x6f9fd8, 0xf4b7a8]; helix.rod([e, m], .005, { top: one, sides: 3 }).rod([m, g], .005, { top: two, sides: 3 }); }
    const near = tops.map((_, i) => (.8 + i / 10) * NEAR);
    yield thing('dna', helix); yield thing('dna', thread, { from: near[0] }); yield thing('dna', line, { upto: near[0] }); yield many('dna', bead, list, { upto: near[0] });
    for (const i of tops.keys()) yield many('dna', wound(i), list, { from: near[i], upto: near[i + 1], bare: true });
  }

  /* The nucleolus: three kinds of ground, as under the microscope: grains outside, a dense part, and in it the small centres where the work begins. */
  {
    const [cx, cz] = core, p = pile(), blob = (r, k) => (x, z) => { const a = Math.atan2(z - cz, x - cx); return hyp(x - cx, z - cz) - r * (1 + .045 * Math.sin(3 * a + k) + .014 * Math.sin(7 * a + 2 * k)); }, box = [cx - .45, cz - .45, cx + .45, cz + .45], f = field(blob(.27, 1), box, .018);
    const islands = [[-.115, -.045, .034], [-.03, -.115, .027], [.085, -.09, .036], [.115, .03, .026], [.02, .02, .040], [-.075, .075, .028], [.045, .125, .030]], dense = (x, z) => islands.reduce((d, [q, w, r]) => smin(d, hyp(x - cx - q, z - cz - w) - r - .026, .05), 9);
    [0x5a1026, 0x74182f, 0x8f2539].forEach((top, i) => p.sheet(cut(f, [0, .004, -.03][i]), { y: -.24 + i * .055, t: .035, top, print: 0xb4483a, pen: [P.nucleusInk, i ? .4 : .9, i === 1 ? 1 : 0] }));
    p.sheet(cut(field(dense, box, .016)), { y: -.09, t: .03, top: 0xad3c4a, print: 0xc4685a, pen: [P.nucleusInk, .4, 0] }); for (const [q, w, r] of islands) p.sheet(disc(cx + q, cz + w, r, 18), { y: -.065, t: .025, top: 0xe58c88, print: 0xe9a08c, pen: [P.nucleusInk, .35, .5] });
    const grit = pile(), grains = [], rnd = random(3); grit.sheet(disc(0, 0, .013, 8), { y: .014, t: .014, top: 0xffffff, side: 0xe0c8cc, print: 0xc4685a, bevel: .004 });
    for (let i = 0; i < 900 && grains.length < 60; i++) { const x = cx + (rnd() - .5) * .6, z = cz + (rnd() - .5) * .6; if (blob(.27, 1)(x, z) < -.05 && dense(x, z) > .018 && !grains.some((q) => hyp(q.p.x - x, q.p.z - z) < .03)) grains.push({ p: V(x, -.13, z), c: rnd() > .5 ? 0xc25260 : 0xa93a4b }); }
    yield thing('nucleolus', p); yield many('nucleolus', grit, grains, { from: 100 });
  }

  /* The pores: a ring of eight in the envelope with eight spokes to its middle; inside hangs a basket of eight threads. */
  {
    const face = pile(), hang = pile(), eight = (k) => (a) => 1 + k * Math.cos(8 * a), list = [], nets = [];
    face.sheet(ringed(0, 0, 1, .56, 40, eight(.10), eight(.06)), { y: .32, t: .3, top: 0xe9958b, side: 0xc46060, lip: 0x9c3b3b, ink: .4, bevel: .05 }).sheet(disc(0, 0, .8, 24), { y: .06, t: .1, top: 0x6b1a1f, ink: .9 });
    for (const [c, s] of around(8, (a) => [Math.cos(a), Math.sin(a)])) { face.sheet(disc(c * .79, s * .79, .15, 8), { y: .42, t: .12, top: 0xf6bdb2, side: 0xe08f86, ink: .4, bevel: .03 }).rod([[c * .6, .2, s * .6], [c * .17, .24, s * .17]], .055, { top: 0xf0b09a, sides: 4 }); hang.rod([[c * .72, 0, s * .72], [c * .62, .8, s * .62], [c * .34, 1.5, s * .34]], .06, { top: 0xe59a92, ink: .4, sides: 4 }); }
    face.sheet(disc(0, 0, .19, 10), { y: .32, t: .16, top: 0xfbdccb, bevel: .03 }); hang.sheet(ringed(0, 0, .44, .26, 20), { y: 1.56, t: .12, top: 0xf3b9b0, ink: .4, bevel: .03 }).sheet(ringed(0, 0, 1, .6, 32, eight(.08)), { y: .06, t: .12, top: 0xe9a099, ink: .3, bevel: .03 });
    const at = ({ a, out, y, up }, inward) => { const [x, z] = onNucleus(L)(a, out), [ox, oz] = outward(a), c = Math.cos(up) * (inward ? -1 : 1); return { p: V(x, y, z), q: new T.Quaternion().setFromUnitVectors(V(0, 1), V(ox * c, Math.sin(up), oz * c).normalize()) }; };
    const er = L.rough[0]; for (const pore of pores.flat()) { const e = at(pore), a = angle(e.p.x, e.p.z); if (a < er[0] - .03 || a > er[1] + .05) list.push({ ...e, size: .064 }); }   // the rough ER lies over the others
    for (let i = 0; i < L.gaps; i++) nets.push({ ...at({ a: (i + .5) / L.gaps * TAU, out: -.385, y: .085, up: .35 }, true), size: .056 });
    yield many('pore', face, list); yield many('pore', hang, nets);
  }
  function angle(x, z) { const a = Math.atan2(z - nz, x - nx); return a < 0 ? a + TAU : a; }   // a quarter turn faces the reader, half a turn is left

  /* The rough ER: flat sacs that lie around the nucleus like terraces, lower and wider as they go out, with ribosomes on them. */
  // Two parts, the smaller one on top; the message runs between them. From near they are cut finer.
  const ribosome = (low, high, ink, fine) => pile().sheet(disc(0, 0, .027, 14 * fine, (a) => 1 + .05 * Math.cos(2 * a) + .05 * Math.cos(3 * a + 1)), { y: .022, t: .024, top: low, side: low, lip: ink, bevel: .005, print: 0x5a73b8 }).sheet(disc(.010, 0, .021, 12 * fine, (a) => 1 - .22 * Math.cos(2 * a)), { y: .037, t: .017, top: high, side: low, lip: ink, bevel: .004, print: 0x5a73b8 });
  const both = (part, colours, list) => [many(part, ribosome(...colours, 1), list, { upto: 2 * NEAR }), many(part, ribosome(...colours, 2), list, { from: 2 * NEAR, bare: true })];
  {
    const n = L.rough.length, tone = steps(P.rough[1], P.rough[0], 6), R = nr + .15 + (n - 1) * .195 + .3, box = [nx - R * 1.04, nz - R, nx + R * .8, nz + R], p = pile(), message = pile(), lists = ribosomes(L);
    for (let k = 0; k < n; k++) {
      const [from, to] = L.rough[k], mid = (from + to) / 2, half = (to - from) / 2, y = roughHigh(k), f = field((x, z) => { const a = angle(x, z), r = hyp((x - nx) / 1.04, z - nz), w = reach(L, k, a); return smax(smax(r - w, nr - .37 + k * .195 - r, .06), (Math.abs(a - mid) - half) * r, .16); }, box, .045);
      p.sheet(cut(f, .012), { y: y - .05, t: .03, top: tone[k], side: tint(P.rough[1], 0xffffff, .5), print: 0xa9bfe9 }).sheet(cut(f), { y, t: .03, top: tone[k], print: 0xa9bfe9, pen: [P.roughInk, k === n - 1 ? 1 : .55, .8] });
      if (k === n - 1) taken.push((x, z) => Math.max(hyp((x - nx) / 1.04, z - nz) - reach(L, k, angle(x, z)) - .04, (Math.abs(angle(x, z) - mid) - half) * nr));
    }
    yield thing('rough', p);
    for (const row of lists) if (row.length > 3) message.rod(new T.CatmullRomCurve3(row.flatMap(({ at: [x, y, z] }, i) => { const n = row[i + 1]?.at; return n ? [V(x, y + .0155, z), V((x + n[0]) / 2 + .008, y + .0115, (z + n[2]) / 2 + (i % 2 ? .006 : -.006))] : [V(x, y + .0155, z)]; })).getPoints(row.length * 5).map((v) => v.toArray()), .0034, { top: P.message, sides: 4, pen: [P.nucleusInk, .5, 0] });
    yield* both('ribosome', [0xbfc4dc, 0xffffff, 0x7486c0], lists.flat().map(({ at, k, a, size }) => ({ p: V(...at), turn: a + size * 9, size, c: tint(tone[k], 0x2b4a9e, .5) }))); yield thing('ribosome', message, { from: NEAR });
  }

  /* The smooth ER: a net of tubes, two storeys of paper lace. */
  {
    const p = pile(), xs = L.smooth.flatMap(([x, , a]) => [x - a, x + a]), zs = L.smooth.flatMap(([, z, a, b, t]) => [z - b - a * Math.sin(Math.abs(t)), z + b + a * Math.sin(Math.abs(t))]), box = [Math.min(...xs) - .15, Math.min(...zs) - .15, Math.max(...xs) + .15, Math.max(...zs) + .15], cols = Math.ceil((box[2] - box[0]) / .225) + 1, rows = Math.ceil((box[3] - box[1]) / .235) + 1;
    const oval = (x, z) => L.smooth.map(([q, s, a, b, t]) => { const [u, w] = turned(x, z, [q, s], t); return (hyp(u / a, w / b) - 1) * b; }).reduce((a, b) => smin(a, b, .2)), inside = (x, z, k) => oval(x, z) + .04 * Math.sin(x * 5 + k * 2) * Math.cos(z * 6 + k);
    for (let k = 0; k < 2; k++) {
      const r = random(11 + k), pts = []; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) pts.push([box[0] + (i + (j % 2) / 2 + r() * .6) * .225, box[1] + (j + r() * .6) * .235]);
      const f = field((x, z) => { const e = Math.max(inside(x, z, k), .12 - nuc(x, z)); if (e > .1) return e; let a = 9, b = 9; for (const q of pts) { const d = (x - q[0]) ** 2 + (z - q[1]) ** 2; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return smax((Math.sqrt(b) - Math.sqrt(a)) / 2 - .034, e, .05); }, box, .024);
      p.sheet(cut(f, 0, { least: .002 }), { y: k ? -.17 : -.38, t: .05, top: P.smooth[k], print: 0xcfcbee, pen: [P.smoothInk, .5, k ? .7 : 0] });
    }
    taken.push((x, z) => inside(x, z, 1)); yield thing('smooth', p);
  }

  /* The Golgi: a stack of shallow curved sacs with swollen ends, from which vesicles bud off. */
  {
    const { c, sacs, at } = golgi(L), n = sacs.length, tone = steps(P.golgi[0], P.golgi[1], 7), p = pile(), x0 = c[0] - sacs[0].r - .2, box = [x0, c[1] - 1.45, c[0] - .6, c[1] + 1.45], buds = { 1: [-1, .05], 3: [1, .055], 4: [-1, .06], 6: [1, .05] };
    sacs.forEach(({ r: R, half, y }, k) => {
      const [s, wide] = buds[k] ?? [], [bx, bz] = s ? at(k, s * (half + .075), .03 * s) : [], f = field((x, z) => { const a = Math.atan2(z - c[1], c[0] - x), r = hyp(x - c[0], z - c[1]), w = .078 + .040 * smooth(.55, 1, Math.abs(a) / half), d = Math.abs(a) < half ? Math.abs(r - R) - w : hyp(x - c[0] + Math.cos(half) * R, z - c[1] - Math.sign(a) * Math.sin(half) * R) - w; return s ? smin(d, hyp(x - bx, z - bz) - wide, .05) : d; }, box, .035), top = tone[k + 7 - n];
      p.sheet(cut(f, -.034), { y: y + .020, t: .02, bevel: .006, top: tint(top, P.golgi[1], .35), print: 0xf0cd97 }).sheet(cut(f, .012), { y: y - .045, t: .03, top, side: 0xf7dcae, print: 0xf0cd97 }).sheet(cut(f), { y, t: .03, top, print: 0xf0cd97, pen: [P.golgiInk, k ? .6 : .9, 1] });
      taken.push((x, z) => Math.abs(hyp(x - c[0], z - c[1]) - R) - .13 + (Math.abs(Math.atan2(z - c[1], c[0] - x)) > half + .06 ? 9 : 0));
    });
    yield thing('golgi', p);
  }

  /* The mitochondria: an outer skin, and inside it one skin folded again and again. On the folds stand the machines that make the fuel: a stalk with a round head. */
  {
    const [long, wide] = MITO, body = (x, z) => hyp(Math.max(0, Math.abs(x) - long), z - .05 * x * x + .004) - wide, box = [-.8, -.4, .8, .45], f = field(body, box, .02), folds = Array.from({ length: 9 }, (_, i) => [-.52 + i * .13, i % 2 ? 1 : -1]);
    const space = field((x, z) => { let d = body(x, z) + .085; for (const [q, up] of folds) { const tip = .045, s = z * up; d = smax(d, .030 - (s > -tip ? Math.abs(x - q) : hyp(x - q, s + tip)), .025); } return d; }, box, .014);
    const [a, b, c] = steps(P.mito[0], P.mito[1], 3), ways = cut(space, 0, { gap: .036 }), lists = L.mitos.map(() => []), p = pile();
    const sheets = [[cut(f, -.03), { y: -.14, t: .04, top: a, print: 0x9fd0c6 }], [cut(f, .008), { y: -.05, t: .04, top: b, print: 0x9fd0c6 }], [cut(f), { y: .03, t: .04, top: b, print: 0x9fd0c6, pen: [P.mitoInk, 1.1, 1.2] }], [cut(f.map((v) => Math.max(v + .012, -(v + .045)))), { y: .1, t: .035, top: c, print: 0x9fd0c6, pen: [P.mitoInk, .5, 0] }],
      [cut(f, -.05), { y: .045, t: .02, top: 0x74bcae, print: 0xe9f6f1 }], [cut(space.map((v, x, z) => Math.max(-v, body(x, z) + .06))), { y: .11, t: .06, top: 0xb4dccf, print: 0x57a79b, side: 0x7fbcaf, pen: [P.mitoInk, .4, .6] }]];
    for (const [m, one] of L.mitos.entries()) {
      const [x, z, turn, , size] = one, { on, y } = mito(L)(one); p.at(x, y, z, turn, size); for (const [shapes, use] of sheets) p.sheet(shapes, use);
      for (const { outer: l } of ways) l.forEach(([u, w], i) => { const [au, aw] = l[(i + l.length - 1) % l.length], [bu, bw] = l[(i + 1) % l.length], [px, pz] = on(u, w); lists[m].push({ p: V(px, y + .092 * size, pz), turn: Math.atan2(bu - au, aw - bw) + turn, size }); });
      taken.push((q, s) => { const [u, w] = turned(q, s, [x, z], turn); return body(u / size, w / size) * size; });
    }
    const one = pile().rod([[0, 0, 0], [.022, 0, 0]], .0028, { top: 0xbfe3d8, print: 0xdff0ec, sides: 3 }).sheet(disc(.027, 0, .0095, 8), { y: .008, t: .014, print: 0xdff0ec, top: 0xe6efe0, side: 0xaecbbb, bevel: .003 });
    // From near they are drawn in full: a ring in the skin that turns, the shaft, the head of three times two parts, and the arm that holds the head still.
    const whole = pile().sheet(disc(-.001, 0, .0085, 12), { y: .007, t: .014, top: 0x4fa394, side: 0x2f7d70, lip: 0xbfe3d8, bevel: .002 }).rod([[0, 0, 0], [.024, 0, 0]], .0032, { top: 0xe0a64a, sides: 6 }).rod([[.001, .002, .0085], [.017, .004, .0135], [.028, .006, .0098]], .0017, { top: 0x2f7d70, sides: 4 });
    for (const [turn, top, side] of [[0, 0xfff4d6, 0xcfb98a], [Math.PI, 0xf0b56b, 0xb97f3a]]) whole.sheet(disc(.0275, 0, .0088, 21, (a) => 1 + .34 * Math.cos(3 * a + turn)), { y: turn ? .0085 : .0095, t: .017, top, side, bevel: .002 });
    yield thing('mito', p); yield many('atp', one, lists.flat(), { from: 100, upto: 2 * NEAR }); for (const list of lists) yield many('atp', whole, list, { from: 2 * NEAR, bare: true });
  }

  // A vesicle, cut open, and what it may carry; the motor that walks under it: two feet that step along the track in turn, a neck of two strands around each other that leans to one side, and two hands.
  const oval = (x, z, a, b, turn) => disc(x, z, 1, 16, (q) => 1 / hyp(Math.cos(q - turn) / a, Math.sin(q - turn) / b));
  const cup = (v, ring = (r, inner) => ringed(0, 0, r, inner, 24)) => { [0xe9bd80, 0xf3d3a2, 0xf9e4c4].forEach((top, i) => v.sheet(i ? ring([1, 1.04, .94][i], [0, .74, .72][i]) : disc(0, 0, 1, 24), { y: i * .32 - .1, t: .2, bevel: .05, top: i ? top : 0xe2a871, side: 0xe9bd80, print: i ? 0xf6e0bd : 0xfdf3e2, pen: [P.golgiInk, i === 1 ? .7 : .35, i === 1 ? .8 : 0] })); return v; };
  const load = (v) => { for (let k = 0; k < 5; k++) { const a = k * 2.4, d = k ? .42 : 0; v.sheet(disc(Math.cos(a) * d, Math.sin(a) * d, .2, 9), { y: .16 + (k % 2) * .08, t: .15, top: 0xf6a78e, bevel: .05, print: 0xe07f68 }); } return v; };
  const walker = (p, side) => {
    const ink = [0x3c2468, .5, 0], [soft, hard] = [0xb79be0, P.motor], neck = .046;
    for (const [x, up, z] of [[-.026, 0, .005], [.026, .010, -.005]]) p.sheet(oval(x, z, .018, .013, 0), { y: .015 + up, t: .015, bevel: .003, top: soft, side: hard, pen: ink }).rod([[x, .012 + up, z], [x * .5, .034 + up / 2, z], [0, neck, 0]], .0052, { top: hard, sides: 6 });
    for (const turn of [0, Math.PI]) p.rod(Array.from({ length: 22 }, (_, i) => { const u = i / 21, a = u * TAU * 1.5 + turn; return [Math.cos(a) * .006, neck + u * .062, side * u * .085 + Math.sin(a) * .006]; }), .0044, { top: turn ? soft : hard, sides: 5 });
    return p;
  };

  /* Lysosomes, open, so that one sees the worn-out parts in them and the small enzymes that take those apart; and vesicles, cut open too, with what they carry. One of them rides on a track. */
  {
    const p = pile(), v = pile(), wave = (a) => 1 + .02 * Math.sin(3 * a);
    for (const one of L.lysos) {
      const [x, z, r] = one, tone = steps(P.lyso[0], P.lyso[1], 4), bit = (shape, top, y) => p.sheet(shape, { y, t: .13, bevel: .03, top, ink: .8, pen: [P.lysoInk, .5, .5] }); p.at(...ball(L)(one), r * 9, r);
      p.sheet(disc(0, 0, 1, 30, wave), { y: 0, t: .16, bevel: .03, top: tone[0], print: 0xd7aecb, pen: [P.lysoInk, .45, 0] }).sheet(disc(0, 0, 1.02, 30, wave), { y: .3, t: .16, bevel: .03, top: 0xdba6cb, side: tone[1], print: 0xecd3e3, pen: [P.lysoInk, .9, 1] });
      for (const [i, wide] of [[2, .97], [3, .86]]) p.sheet(ringed(0, 0, wide, .70, 30, wave), { y: i * .3, t: .16, bevel: .03, top: tone[i], print: 0xd7aecb, pen: [P.lysoInk, .45, i - 2] });
      bit(oval(-.26, .12, .30, .17, .9), 0x7cc2b2, .47); p.sheet(oval(-.26, .12, .17, .055, .9), { y: .50, t: .03, bevel: .01, top: 0xc9e8dc, ink: .1 }); bit(oval(.22, -.26, .22, .15, .3), 0xf2a08c, .47); bit(disc(.31, .23, .13, 12, (a) => 1 + .14 * Math.cos(3 * a)), 0x7d97dc, .47); bit(oval(-.02, .45, .15, .09, -.2), 0xf2a08c, .44); bit(disc(-.22, -.40, .10, 10), 0x7d97dc, .44);
      for (let k = 0; k < 9; k++) { const a = k * 2.4 + .7, d = .16 + .048 * k; p.sheet(disc(Math.cos(a) * d, Math.sin(a) * d, .045, 9), { y: .62, t: .07, bevel: .015, top: 0xfff4fb, ink: .3, pen: [P.lysoInk, .35, 0] }); }
      taken.push((q, s) => hyp(q - x, s - z) - r);
    }
    for (const one of L.vesicles) { const at = ball(L)(one); cup(v.at(...at, at[0] * 5, one[2])); load(v); taken.push((q, s) => hyp(q - at[0], s - at[2]) - one[2]); }
    // The one that rides on a track is not there while the story is told, which needs that track.
    const [i, t, size] = L.rider, { foot, turn, side, at } = carried(L, i, t, size); taken.push((q, s) => hyp(q - at[0], s - at[2]) - size);
    yield thing('vesicle', load(cup(pile().at(...at, 1, size))), { player: 'rider', bare: true }); yield thing('motor', walker(pile().at(...foot, turn), side), { player: 'rider', from: 100, bare: true });
    yield thing('lyso', p); yield thing('vesicle', v);
  }

  /* The membrane's two rows of lipids, heads out and tails in, and the channels that sit in it, with what they let through. */
  {
    const head = pile().sheet(disc(0, 0, .035, 16), { y: .017, t: .02, top: 0xd3def1, print: 0xa9bce2, side: 0xb4c5e4, lip: 0x8ba3d2, bevel: .007 }), tails = pile(), tail = pile(), gates = pile(), ions = pile(), list = [], parting = [], { n, out, doors, at } = skin(L), { middle, reach } = door(L), apart = (i, k) => Math.min(Math.abs(i - k), n - Math.abs(i - k));
    for (const o of [-.012, .012]) tail.rod([[.030, .002, o * .8], [.050, .002, o], [.072, .002, o * .55], [.097, .002, o * 1.1]], .0046, { top: 0x9fb4dd, sides: 4 });
    for (let i = 0; i < n; i++) if (doors.every((k) => apart(i, k) >= 1.6)) for (const [inn, s] of [[.058, 1], [.254, -1]]) {
      const [x, z] = at(i, inn), [ox, oz] = out[i]; (apart(i, middle) > reach ? list : parting).push({ p: V(x, .22, z), turn: Math.atan2(-oz * s, -ox * s) }); for (const [o, b] of [[-.012, -.004], [.014, .022]]) tails.pen([at(i, inn + s * .034, o), at(i, inn + s * .066, o + b * .2), at(i, inn + s * .098, o + b)].map(([x, z]) => [x, .222, z]), [0x8fa5d2, .8, 0]);
    }
    const shapes = [-1, 1].map((s) => field((u, v) => smin(hyp(u - .105, v - s * .052) - .043, smin(hyp(u + .105, v - s * .052) - .043, Math.max(Math.abs(u) - .11, Math.abs(v - s * .058) - .030), .03), .03), [-.2, -.15, .2, .15], .012));
    for (const k of doors) {
      const [x, z] = at(k, .156), turn = Math.atan2(out[k][1], out[k][0]); gates.at(x, .22, z, turn); for (const f of shapes) gates.sheet(cut(f), { y: .045, t: .045, top: 0xb9c8e6, side: 0x9db1da, print: 0xc3d0ea, pen: [P.cellInk, .5, .8], bevel: .008 }).sheet(cut(f, -.016), { y: .062, t: .02, top: 0xc6d3ee, print: 0xc3d0ea, bevel: .006 });
      ions.at(x, .22, z, turn); for (const [u, v] of [[.262, .03], [.205, -.012], [.118, .001], [.052, -.004], [-.016, .006], [-.098, 0], [-.176, .010], [-.236, -.022], [-.29, .03]]) ions.sheet(disc(u, v, .0088, 10), { y: Math.abs(u) > .19 ? .014 : .04, t: .012, bevel: .003, top: 0xee8f7f, side: 0xb8463f, pen: [P.nucleusInk, .45, 0] });
    }
    yield many('lipid', head, list); yield thing('lipid', tails, { upto: NEAR }); yield many('lipid', tail, list, { from: NEAR, bare: true }); yield many('lipid', head, parting, { player: 'door', stays: true }); yield many('lipid', tail, parting, { player: 'door', from: NEAR, bare: true }); yield thing('gate', gates); yield thing('gate', ions, { from: NEAR, bare: true });
  }

  /* The centrioles, two barrels at right angles, each of nine times three tubes, and the tracks that set out from them. */
  if (L.hub) {
    const [cx, cz] = L.hub, tracks = pile(), threads = pile(), hub = pile();
    for (const i of L.tracks.keys()) {
      const way = Array.from({ length: 22 }, (_, k) => track(L, i, (k - 1) / 20)).filter(([x, , z]) => edge(x, z) < -.75 && nuc(x, z) > .05); if (way.length < 3) continue; tracks.rod(way, .014, { top: P.bone, print: 0x8fa6d3, sides: 8, pen: [P.boneInk, 0, .8] });
      for (const a of [.5, 1.05, 1.57, 2.1, 2.64]) threads.pen(way.map(([x, y, z], k) => { const [px, , pz] = way[Math.max(0, k - 1)], [qx, , qz] = way[Math.min(way.length - 1, k + 1)], d = hyp(qx - px, qz - pz); return [x - (qz - pz) / d * Math.cos(a) * .0145, y + Math.sin(a) * .0145, z + (qx - px) / d * Math.cos(a) * .0145]; }), [0x8b98bd, .5, 0]);
    }
    const blade = (a, r, w) => { const tubes = [0, 1, 2].map((j) => { const b = a + j * .25, q = r + j * .012; return [Math.cos(b) * q, Math.sin(b) * q]; }); return cut(field((x, z) => tubes.reduce((d, [q, t]) => smin(d, hyp(x - q, z - t) - w, .012), 9), [Math.min(...tubes.map((t) => t[0])) - .05, Math.min(...tubes.map((t) => t[1])) - .05, Math.max(...tubes.map((t) => t[0])) + .05, Math.max(...tubes.map((t) => t[1])) + .05], .008), 0, { soft: 1 }).map((q) => ({ ...q, tubes })); };
    hub.at(cx, 0, cz).sheet(disc(0, 0, .19, 30), { y: -.60, t: .06, top: 0xb7c6e6, print: P.floor });
    for (const q of around(9, (a) => blade(a, .13, .021)).flat()) { hub.sheet(q, { y: -.34, t: .27, top: P.bone, side: 0xc9d3ea, ink: .13, pen: [P.boneInk, .7, .9], bevel: .005 }); for (const [x, z] of q.tubes) hub.sheet(disc(x, z, .010, 8), { y: -.337, t: .002, top: 0x8fa3d0, print: 0x8fa6d3, bevel: 0 }); }
    for (const [c, s] of around(9, (a) => [Math.cos(a), Math.sin(a)])) hub.rod([[c * .03, -.40, s * .03], [c * .115, -.40, s * .115]], .006, { top: P.bone, sides: 4 }); hub.sheet(disc(0, 0, .034, 14), { y: -.385, t: .1, top: P.bone, side: 0xc9d3ea, ink: .13, pen: [P.boneInk, .5, .7] });
    hub.at(); const q = .5, u = [Math.cos(q), Math.sin(q)], bx = cx + .25, bz = cz - .26; for (const [c, s] of around(9, (a) => [Math.cos(a + .2), Math.sin(a + .2)])) { const y = -.50 + s * .115, o = c * .115, from = [bx - u[1] * o, y, bz + u[0] * o]; hub.rod([from, [from[0] + u[0] * .34, y, from[2] + u[1] * .34]], .034, { top: P.bone, ink: .13, sides: 9, pen: s > -.2 ? [P.boneInk, .7, .9] : null }); }
    yield thing('thread', tracks); yield thing('thread', threads, { from: NEAR }); yield thing('hub', hub); taken.push((x, z) => hyp(x - cx, z - cz) - .24, (x, z) => { const t = clamp((x - bx) * u[0] + (z - bz) * u[1], 0, .34); return hyp(x - bx - u[0] * t, z - bz - u[1] * t) - .18; },
      (x, z) => { const r = hyp(x - cx, (z - cz) / .9); return Math.min(...L.tracks.map(([, l], i) => { const [a, , b] = track(L, i, clamp((r - .24) / l)); return hyp(x - a, z - b); })); });
  }

  /* Free ribosomes on the floor, with room between them. */
  {
    const spots = [], rnd = random(9); for (let i = 0; i < 4000 && spots.length < (phone ? 40 : 90); i++) { const x = (rnd() * 2 - 1) * L.cell[0], z = (rnd() * 2 - 1) * L.cell[1]; if (edge(x, z) < -Math.max(1.27, ledge(LEDGES.at(-1)[0], x, z) + .06) && taken.every((f) => f(x, z) > .06) && spots.every((q) => hyp(q.p.x - x, q.p.z - z) > .17)) spots.push({ p: V(x, FLOOR + .015, z), turn: rnd() * TAU, size: 1.1 }); }
    yield* both('free', [0x4a68b4, 0x7f9ddf, 0x2b4a9e], spots);
  }
  /* What moves in the story, each cut in the middle of everything. What is new, the message and the protein, has the yellow of the marker; nothing else in the cell has it. */
  {
    const play = (player, part, p) => thing(part, p, { player, bare: true }), open = (r, inner) => { const gap = .85, arc = (q, a, b) => Array.from({ length: 21 }, (_, i) => { const w = mix(a, b, i / 20); return [Math.cos(w) * q, Math.sin(w) * q]; }); return { outer: [...arc(r, gap, TAU - gap), ...arc(inner, TAU - gap, gap)], holes: [] }; };
    const beads = (player, n, pen, top = 0xffd23f, side = 0xe5a51e) => many('story', pile().sheet(disc(0, 0, 1, 12), { y: .7, t: 1.3, top, side, bevel: .3, pen: [0x5a3d08, pen, pen] }), Array(n).fill({ p: V(), size: 0 }), { player, bare: true });
    yield beads('message', 40, .4); yield beads('protein', 22, .8); yield beads('sugar', 2, .8, 0xffffff, 0xd9e2f4);
    yield play('bag', 'story', cup(pile())); yield play('open bag', 'story', cup(pile(), (r, inner) => (inner ? open(r, inner) : disc(0, 0, r, 24)))); yield play('legs', 'story', walker(pile(), -1));
    yield play('reader', 'story', pile().sheet(disc(0, 0, .027, 24, (a) => 1 + .05 * Math.cos(2 * a) + .05 * Math.cos(3 * a + 1)), { y: .022, t: .024, top: 0xdfe6f7, side: 0xa9b9de, bevel: .005, pen: [P.roughInk, .9, .9] }).sheet(disc(.010, 0, .021, 22, (a) => 1 - .22 * Math.cos(2 * a)), { y: .037, t: .017, top: 0xffffff, side: 0xc3cfea, bevel: .004, pen: [P.roughInk, .9, .9] }));
    yield play('copier', 'story', pile().sheet(cut(field((x, z) => smin(hyp(x + .018, z) - .038, hyp(x - .03, z - .012) - .028, .03), [-.09, -.08, .09, .08], .008)), { y: .035, t: .04, top: 0xe4e1f8, side: 0xa9a3dc, bevel: .012, pen: [P.smoothInk, .9, .9] }));
    yield play('window', 'story', pile().sheet(disc(0, 0, 1, 48), { y: .10, t: .12, top: 0xffffff, bevel: .03, pen: [P.roughInk, 1, 1] }).sheet(disc(0, 0, .88, 48), { y: .12, t: .03, top: 0xb9cbf4, bevel: 0, pen: [P.roughInk, .6, .6] }));
  }
}
