// Cuts an animal cell, open at the page, out of sheets. Runs in the worker; the plan says where everything lies.
import { T, TAU, V, Pile, clamp, crowd, cut, disc, even, field, hyp, mix, random, ringed, smooth, steps, tint, toLine } from '../sheets.js';
import { FLOOR, LEDGES, edgeOf, golgi, heart, nucleus, onNucleus, onRough, outward, plan, reach, roughHigh, round, turned, wall } from '../plans/cell.js';

// One box of pigments: [low, high] of each family, and the colour its lines are drawn in.
const INK = 0x1f2f57, P = {
  cell: [0x9cb3da, 0xf7f9fe], rim: 0xf6f8fd, cellInk: 0x5d77a8, floor: 0xd3dff3,
  nucleus: [0xb8463f, 0xee8f7f], inside: [0xe9a096, 0xd9796f], nucleusInk: 0x7a2323, dna: 0xa62f45, bead: 0xf6cfc4,
  rough: [0x5577c4, 0xa9c0ee], roughInk: 0x243c80, smooth: [0x8b86c9, 0xc3bfe9], smoothInk: 0x57519a,
  golgi: [0xc98a3c, 0xf3cd92], golgiInk: 0x74480f, mito: [0x3d8f86, 0x86cbbd], mitoInk: 0x0f4744, lyso: [0x8a4776, 0xcf9cc0], lysoInk: 0x5d2a50, bone: 0xf7f3e8, boneInk: 0x4a5a86,
};
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);
const around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));

export function* parts(phone) {
  const L = plan(phone), [nx, nz, nr] = L.nucleus, [hx, hz, far, slow] = heart(L), late = (x, z) => clamp(hyp(x - hx, (z - hz) * slow) / far), pile = () => new Pile(late), rnd = random(7);
  const thing = (part, p, use) => ({ part, ...p.arrays, ...use }), many = (part, p, list, use) => ({ part, ...crowd(p, list, late), ...use });
  const line = wall(L), edge = edgeOf(L), nuc = nucleus(L), core = L.core, taken = [], A = L.cell[0] + .4, B = L.cell[1] + .4;   // `taken`: fields of what already stands on the floor
  // How high something has to lie to rest on the steps of the bowl: `points` are its foot.
  const rest = (points, low) => { let y = FLOOR; for (const [x, z] of points) { const d = -edge(x, z); for (const [q, h] of LEDGES) if (d < q + .05) { y = Math.max(y, h); break; } } return Math.max(low, y); };

  /* The bowl: a rim of the page's own white, then sheets going down and in, each a step deeper in colour. */
  const whole = field(edge, [-A, -B, A, B], .05), hollow = (d, out) => cut(whole.map((v, x, z) => Math.max(v - out, -(v + d + .15 * (d - .33) * (Math.sin(x * 1.9 + d * 6) + Math.cos(z * 2.6 - x * .8 - d * 5))))));
  {
    const rim = pile(), bowl = pile(), tone = steps(P.cell[1], P.cell[0], LEDGES.length + 1);
    for (const [out, y] of [[.13, .055], [.085, .11], [.035, .165]]) rim.sheet(hollow(.1, out), { y, t: .045, top: P.rim, side: 0xd3def2, print: 0xeef3fc, pen: [P.cellInk, .55, 0], inside: false });
    rim.sheet(hollow(.31, 0), { y: .22, t: .045, top: P.rim, side: 0xd3def2, print: 0xe4ebf8, pen: [INK, 1.5, 1.6] });
    LEDGES.forEach(([d, y], i) => bowl.sheet(hollow(d, -.10 - i * .05), { y, t: .085, bevel: .012, top: tone[i], side: tint(tone[i], 0xffffff, .5), print: P.floor }));
    bowl.sheet(cut(whole, -.7), { y: FLOOR, t: .03, top: tone.at(-1), print: P.floor });
    yield thing('membrane', rim); yield thing('floor', bowl);
  }

  /* The nucleus: shoulders stepping up to the cut, then down inside. In the cut its envelope: two skins with a space between them, which run into each other at every pore. */
  const LIP = phone ? 13 : 15;
  {
    const p = pile().at(0, 0, 0, 0, 1, [nx, nz]), f = field(nuc, [nx - nr - .3, nz - nr - .3, nx + nr + .3, nz + nr + .3], .04), ring = (o, i) => cut(f.map((v) => Math.max(v - o, -(v - i)))), at = round(L);
    const out = Array.from({ length: 8 }, (_, i) => { const t = i * .193; return [-.24 + .27 * Math.cos(t), -.575 + .62 * Math.sin(t)]; }), tone = steps(P.nucleus[0], P.nucleus[1], out.length + 1);
    out.forEach(([d, y], i) => p.sheet(ring(d, i === 7 ? -.405 : d - .12), { y, t: .04, top: tone[i], print: 0xe9a08c, pen: [P.nucleusInk, i ? .45 : 1.1, i ? 0 : 1.5], inside: i === 7 }));
    const lip = field((x, z) => { const k = at(x, z) * LIP - .5; return smax(Math.abs(nuc(x, z) + .335) - .056, .050 - Math.abs(k - Math.round(k)) / LIP * TAU * nr, .045); }, [nx - nr - .2, nz - nr - .2, nx + nr + .2, nz + nr + .2], .022);
    p.sheet(cut(lip), { y: .145, t: .05, top: tone[8], side: 0xf3aaa2, print: 0xe07f68, pen: [P.nucleusInk, 1.05, 1.1] }); p.sheet(cut(lip, -.024), { y: .149, t: .003, top: 0xc9575c, bevel: 0, print: 0xf6d3c8, pen: [0x9c2534, .3, .5] });
    const inn = [[-.435, -.05], [-.475, -.14], [-.53, -.23]], deep = steps(P.inside[1], P.inside[0], inn.length + 1);
    inn.forEach(([d, y], i) => p.sheet(ring(d + .2, d), { y, t: .035, top: deep[i], side: tint(deep[i], P.nucleus[1], .5), print: 0xf6d3c8, pen: [P.nucleusInk, .45, 0] }));
    p.sheet(cut(f, -.48), { y: -.32, t: .03, top: deep.at(-1), print: 0xf6d3c8 }); taken.push((x, z) => nuc(x, z) - .05); yield thing('nucleus', p);
  }

  /* DNA: one long thread to each part of the nucleus. Every few steps it is wound around a bead, one turn and two thirds. */
  {
    const root = [nx, nz], thread = pile().at(0, 0, 0, 0, 1, root), line = pile().at(0, 0, 0, 0, 1, root), bead = pile(), wound = pile(), list = [], Y = -.262;
    bead.sheet(disc(0, 0, .026, 12), { y: .021, t: .042, top: P.bead, side: 0xe9a79c, lip: P.dna, print: P.bead, bevel: .005 });
    wound.sheet(disc(0, 0, .024, 14), { y: .023, t: .046, top: P.bead, side: 0xe9a79c, print: P.bead, bevel: .006 }).rod(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU * 1.67; return [Math.cos(a) * .027, i / 24 * .026 - .013, Math.sin(a) * .027]; }), .0066, { top: P.dna, sides: 5 });
    // [first turn, last turn, the distances from the middle on which it goes back and forth]
    const far = [.75, .64, .53, .42, .31], own = phone ? [[3.5, 4.7, far], [4.9, 6.1, far.slice(0, 2)], [.4, 1.9, far.slice(0, 3)]] : [[3.75, 4.75, far], [4.85, 6.05, far.slice(0, 3)], [6.15, 7.3, far.slice(0, 2)], [1.05, 2.05, far]];
    const size = (nr - .48) / .84, way = (a0, a1, radii, k, y, clear) => {
      const out = []; radii.forEach((r, i) => { const n = Math.max(4, Math.round((a1 - a0) * r / .13)); for (let j = 0; j <= n; j++) { const u = i % 2 ? 1 - j / n : j / n, a = mix(a0 + .06 / r, a1 - .06 / r, u), q = (r + .035 * Math.sin(a * 6 + k * 2) * smooth(.98, .6, r)) * size; out.push([nx + Math.cos(a) * q * 1.03, nz + Math.sin(a) * q * .95]); } });
      return new T.CatmullRomCurve3(out.map(([x, z]) => { const dx = x - core[0], dz = z - core[1], m = Math.max(1, clear / hyp(dx, dz)); return V(core[0] + dx * m, y, core[1] + dz * m); }), false, 'centripetal');
    };
    own.forEach(([a0, a1, radii], k) => {
      const c = way(a0, a1, radii, k, Y, .385), n = Math.round(c.getLength() / .062), l = c.getSpacedPoints(n * 2);
      thread.rod(l.map((v, i) => [v.x, v.y + (i % 2 ? 0 : .012), v.z]), .0066, { top: P.dna, sides: 4 }); line.pen(l.map((v) => [v.x, v.y + .012, v.z]), [P.dna, .8, 1.2]);
      for (let i = 1; i < l.length; i += 2) { const d = l[i].clone().sub(l[i - 1]), a = Math.atan2(d.z, d.x); list.push({ p: l[i], root, q: new T.Quaternion().setFromAxisAngle(V(0, 1), -a).multiply(new T.Quaternion().setFromAxisAngle(V(1), .30 * Math.sin(i * 1.7))) }); }
    });
    yield thing('dna', thread, { from: 250 }); yield thing('dna', line, { upto: 250 }); yield many('dna', bead, list, { upto: 250 }); yield many('dna', wound, list, { from: 250 });

    /* One gene lies open, so that one sees what the thread is: two strands around each other, and the steps between them. */
    const gene = pile().at(0, 0, 0, 0, 1, root), [a0, a1] = phone ? [2.15, 3.3] : [2.25, 3.55], open = (u, y = 0, off = 0) => { const a = mix(a0, a1, u), q = (.60 + .05 * Math.sin(u * 7)) * size + off; return [nx + Math.cos(a) * q * 1.03, Y + .035 + y, nz + Math.sin(a) * q * .95]; };
    const turns = 6, R = .036; for (const s of [0, Math.PI]) gene.rod(Array.from({ length: 109 }, (_, i) => { const u = i / 108, a = u * turns * TAU + s; return open(u, Math.sin(a) * R, Math.cos(a) * R); }), .0085, { top: s ? 0xc64a5a : P.dna, print: s ? 0xc64a5a : P.dna, sides: 5 });
    for (let i = 1; i < turns * 10; i++) { const u = i / (turns * 10), a = u * turns * TAU, e = open(u, Math.sin(a) * R, Math.cos(a) * R), g = open(u, -Math.sin(a) * R, -Math.cos(a) * R), m = e.map((v, k) => (v + g[k]) / 2); gene.rod([e, m], .0048, { top: i % 2 ? 0xf3c14d : 0x6f9fd8, sides: 3 }); gene.rod([m, g], .0048, { top: i % 2 ? 0x7fc0b0 : 0xf4b7a8, sides: 3 }); }
    yield thing('dna', gene);
  }

  /* The nucleolus: three kinds of ground, as under the microscope: grains outside, a dense part, and in it the small centres where the work begins. */
  {
    const [cx, cz] = core, root = [nx, nz], p = pile().at(0, 0, 0, 0, 1, root), blob = (r, k) => (x, z) => { const a = Math.atan2(z - cz, x - cx); return hyp(x - cx, z - cz) - r * (1 + .045 * Math.sin(3 * a + k) + .014 * Math.sin(7 * a + 2 * k)); }, box = [cx - .45, cz - .45, cx + .45, cz + .45], f = field(blob(.27, 1), box, .018);
    const islands = [[-.115, -.045, .034], [-.03, -.115, .027], [.085, -.09, .036], [.115, .03, .026], [.02, .02, .040], [-.075, .075, .028], [.045, .125, .030]], dense = (x, z) => islands.reduce((d, [q, w, r]) => smin(d, hyp(x - cx - q, z - cz - w) - r - .026, .05), 9);
    [0x5a1026, 0x74182f, 0x8f2539].forEach((top, i) => p.sheet(cut(f, [0, .004, -.03][i]), { y: -.24 + i * .055, t: .035, top, print: 0xb4483a, pen: [P.nucleusInk, i ? .4 : .9, i === 1 ? 1 : 0] }));
    p.sheet(cut(field(dense, box, .016)), { y: -.09, t: .03, top: 0xad3c4a, print: 0xc4685a, pen: [P.nucleusInk, .4, 0] }); for (const [q, w, r] of islands) p.sheet(disc(cx + q, cz + w, r, 18), { y: -.065, t: .025, top: 0xe58c88, print: 0xe9a08c, pen: [P.nucleusInk, .35, .5] });
    const grit = pile(), grains = []; grit.sheet(disc(0, 0, .013, 8), { y: .014, t: .014, top: 0xffffff, side: 0xe0c8cc, print: 0xc4685a, bevel: .004 });
    for (let i = 0; i < 900 && grains.length < 60; i++) { const x = cx + (rnd() - .5) * .6, z = cz + (rnd() - .5) * .6; if (blob(.27, 1)(x, z) < -.05 && dense(x, z) > .018 && !grains.some((q) => hyp(q.p.x - x, q.p.z - z) < .03)) grains.push({ p: V(x, -.13, z), c: rnd() > .5 ? 0xc25260 : 0xa93a4b, root }); }
    yield thing('nucleolus', p); yield many('nucleolus', grit, grains, { from: 100 });
  }

  /* The pores: a ring of eight in the envelope with eight spokes to its middle; inside hangs a basket of eight threads. */
  {
    const face = pile(), hang = pile(), eight = (k) => (a) => 1 + k * Math.cos(8 * a), root = [nx, nz], list = [], nets = [];
    face.sheet(ringed(0, 0, 1, .56, 40, eight(.10), eight(.06)), { y: .32, t: .3, top: 0xe9958b, side: 0xc46060, lip: 0x9c3b3b, bevel: .05 }).sheet(disc(0, 0, .8, 24), { y: .06, t: .1, top: 0x6b1a1f });
    for (const [c, s] of around(8, (a) => [Math.cos(a), Math.sin(a)])) { face.sheet(disc(c * .79, s * .79, .15, 8), { y: .42, t: .12, top: 0xf6bdb2, side: 0xe08f86, bevel: .03 }).rod([[c * .6, .2, s * .6], [c * .17, .24, s * .17]], .055, { top: 0xf0b09a, sides: 4 }); hang.rod([[c * .72, 0, s * .72], [c * .62, .8, s * .62], [c * .34, 1.5, s * .34]], .06, { top: 0xe59a92, sides: 4 }); }
    face.sheet(disc(0, 0, .19, 10), { y: .32, t: .16, top: 0xfbdccb, bevel: .03 }); hang.sheet(ringed(0, 0, .44, .26, 20), { y: 1.56, t: .12, top: 0xf3b9b0, bevel: .03 }).sheet(ringed(0, 0, 1, .6, 32, eight(.08)), { y: .06, t: .12, top: 0xe9a099, bevel: .03 });
    const at = (a, d, y, up, inward) => { const [x, z] = onNucleus(L)(a, d), [ox, oz] = outward(a), c = Math.cos(up) * (inward ? -1 : 1); return { p: V(x, y, z), root, q: new T.Quaternion().setFromUnitVectors(V(0, 1), V(ox * c, Math.sin(up), oz * c).normalize()) }; };
    const er = L.rough[0], hidden = ({ p }) => { const a = angle(p.x, p.z); return a > er[0] - .03 && a < er[1] + .05; };   // under the rough ER
    for (const [n, d, y, up, o] of [[21, -.145, .01, .85, 0], [23, -.018, -.17, .62, .5], [23, .055, -.38, .25, 0]]) for (let i = 0; i < n; i++) { const e = at((i + o + .2 * Math.sin(i * 5)) / n * TAU, d, y, up); if (!hidden(e)) list.push({ ...e, size: .064 }); }
    for (let i = 0; i < LIP; i++) nets.push({ ...at((i + .5) / LIP * TAU, -.385, .085, .35, true), size: .056 });
    yield many('pore', face, list); yield many('pore', hang, nets);
  }
  function angle(x, z) { const a = Math.atan2(z - nz, x - nx); return a < 0 ? a + TAU : a; }   // a quarter turn faces the reader, half a turn is left

  /* The rough ER: flat sacs that lie around the nucleus like terraces, lower and wider as they go out, with ribosomes on them. */
  const ribosome = (low, high, ink) => pile().sheet(disc(0, 0, .027, 14, (a) => 1 + .05 * Math.cos(2 * a) + .05 * Math.cos(3 * a + 1)), { y: .022, t: .024, top: low, side: low, lip: ink, bevel: .005, print: 0x5a73b8 }).sheet(disc(.010, 0, .021, 12, (a) => 1 - .22 * Math.cos(2 * a)), { y: .037, t: .017, top: high, side: low, lip: ink, bevel: .004, print: 0x5a73b8 });
  {
    const n = L.rough.length, tone = steps(P.rough[1], P.rough[0], 6), dots = [], R = nr + .15 + (n - 1) * .195 + .3, box = [nx - R * 1.04, nz - R, nx + R * .8, nz + R];
    for (let k = 0; k < n; k++) {
      const p = pile(), [from, to] = L.rough[k], mid = (from + to) / 2, half = (to - from) / 2, y = roughHigh(k), f = field((x, z) => { const a = angle(x, z), r = hyp((x - nx) / 1.04, z - nz), w = reach(L, k, a); return smax(smax(r - w, nr - .37 + k * .195 - r, .06), (Math.abs(a - mid) - half) * r, .16); }, box, .045);
      p.sheet(cut(f, .012), { y: y - .05, t: .03, top: tone[k], side: tint(P.rough[1], 0xffffff, .5), print: 0xa9bfe9 }).sheet(cut(f), { y, t: .03, top: tone[k], print: 0xa9bfe9, pen: [P.roughInk, k === n - 1 ? 1 : .55, .8] });
      for (const [q, back] of [[0, .046], [1, .112], [2, .24], [3, .32]].slice(0, k ? 2 : 4)) for (let a = from + .13 / nr + q * .02; a < to - .13 / nr; a += .074 / reach(L, k, a)) if (rnd() > .06) { const [x, z] = onRough(L, k, a, back); if (nuc(x, z) > .035) dots.push({ p: V(x, y, z), turn: a + rnd(), size: .66 + rnd() * .1, c: tint(tone[k], 0x2b4a9e, .5) }); }
      if (k === n - 1) taken.push((x, z) => Math.max(hyp((x - nx) / 1.04, z - nz) - reach(L, k, angle(x, z)) - .04, (Math.abs(angle(x, z) - mid) - half) * nr));
      yield thing('rough', p);
    }
    yield many('ribosome', ribosome(0xd8d8e4, 0xffffff, 0x7486c0), dots);
  }

  /* The smooth ER: a net of tubes, two storeys of paper lace. */
  {
    const p = pile(), xs = L.smooth.flatMap(([x, , a]) => [x - a, x + a]), zs = L.smooth.flatMap(([, z, a, b, t]) => [z - b - a * Math.sin(Math.abs(t)), z + b + a * Math.sin(Math.abs(t))]), box = [Math.min(...xs) - .15, Math.min(...zs) - .15, Math.max(...xs) + .15, Math.max(...zs) + .15], cols = Math.ceil((box[2] - box[0]) / .225) + 1, rows = Math.ceil((box[3] - box[1]) / .235) + 1;
    const oval = (x, z) => L.smooth.map(([q, s, a, b, t]) => { const [u, w] = turned(x, z, [q, s], t); return (hyp(u / a, w / b) - 1) * b; }).reduce((a, b) => smin(a, b, .2)), inside = (x, z, k) => oval(x, z) + .04 * Math.sin(x * 5 + k * 2) * Math.cos(z * 6 + k);
    for (let k = 0; k < 2; k++) {
      const r = random(11 + k), pts = []; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) pts.push([box[0] + (i + (j % 2) / 2 + r() * .6) * .225, box[1] + (j + r() * .6) * .235]);
      const f = field((x, z) => { const e = Math.max(inside(x, z, k), .12 - nuc(x, z)); if (e > .1) return e; let a = 9, b = 9; for (const q of pts) { const d = hyp(x - q[0], z - q[1]); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return smax((b - a) / 2 - .034, e, .05); }, box, .024);
      p.sheet(cut(f, 0, { least: .002 }), { y: k ? -.17 : -.38, t: .05, top: P.smooth[k], print: 0xcfcbee, pen: [P.smoothInk, .5, k ? .7 : 0] });
    }
    taken.push((x, z) => inside(x, z, 1)); yield thing('smooth', p);
  }

  /* The Golgi: a stack of shallow curved sacs with swollen ends, from which vesicles bud off. */
  {
    const { c, sacs, at } = golgi(L), n = sacs.length, tone = steps(P.golgi[0], P.golgi[1], 7), p = pile().at(0, 0, 0, 0, 1, [c[0] - sacs[n >> 1].r, c[1]]), x0 = c[0] - sacs[0].r - .2, box = [x0, c[1] - 1.45, c[0] - .6, c[1] + 1.45], buds = { 1: [-1, .05], 3: [1, .055], 4: [-1, .06], 6: [1, .05] };
    sacs.forEach(({ r: R, half, y }, k) => {
      const [s, wide] = buds[k] ?? [], [bx, bz] = s ? at(k, s * (half + .075), .03 * s) : [], f = field((x, z) => { const a = Math.atan2(z - c[1], c[0] - x), r = hyp(x - c[0], z - c[1]), w = .070 + .045 * smooth(.55, 1, Math.abs(a) / half), d = Math.abs(a) < half ? Math.abs(r - R) - w : hyp(x - c[0] + Math.cos(half) * R, z - c[1] - Math.sign(a) * Math.sin(half) * R) - w; return s ? smin(d, hyp(x - bx, z - bz) - wide, .05) : d; }, box, .035), top = tone[k + 7 - n];
      p.sheet(cut(f, -.034), { y: y + .020, t: .02, bevel: .006, top: tint(top, P.golgi[1], .35), print: 0xf0cd97 }).sheet(cut(f, .012), { y: y - .045, t: .03, top, side: 0xf7dcae, print: 0xf0cd97 }).sheet(cut(f), { y, t: .03, top, print: 0xf0cd97, pen: [P.golgiInk, k ? .6 : .9, 1] });
      taken.push((x, z) => Math.abs(hyp(x - c[0], z - c[1]) - R) - .13 + (Math.abs(Math.atan2(z - c[1], c[0] - x)) > half + .06 ? 9 : 0));
    });
    yield thing('golgi', p);
  }

  /* The mitochondria: an outer skin, and inside it one skin folded again and again. On the folds stand the machines that make the fuel: a stalk with a round head. */
  {
    const long = .40, wide = .27, body = (x, z) => hyp(Math.max(0, Math.abs(x) - long), z - .05 * x * x + .004) - wide, box = [-.8, -.4, .8, .45], f = field(body, box, .02), folds = Array.from({ length: 9 }, (_, i) => [-.52 + i * .13, i % 2 ? 1 : -1]);
    const space = field((x, z) => { let d = body(x, z) + .085; for (const [q, up] of folds) { const tip = .045, s = z * up; d = smax(d, .030 - (s > -tip ? Math.abs(x - q) : hyp(x - q, s + tip)), .025); } return d; }, box, .014);
    const [a, b, c] = steps(P.mito[0], P.mito[1], 3), foot = even(disc(0, 0, 1, 24).outer, .1), ways = cut(space, 0, { gap: .036 }), list = [], p = pile();
    const sheets = [[cut(f, -.03), { y: -.14, t: .04, top: a, print: 0x9fd0c6 }], [cut(f, .008), { y: -.05, t: .04, top: b, print: 0x9fd0c6 }], [cut(f), { y: .03, t: .04, top: b, print: 0x9fd0c6, pen: [P.mitoInk, 1.1, 1.2] }], [cut(f.map((v) => Math.max(v + .012, -(v + .045)))), { y: .1, t: .035, top: c, print: 0x9fd0c6, pen: [P.mitoInk, .5, 0] }],
      [cut(f, -.05), { y: .045, t: .02, top: 0x74bcae, print: 0xe9f6f1 }], [cut(space.map((v, x, z) => Math.max(-v, body(x, z) + .06))), { y: .11, t: .06, top: 0xb4dccf, print: 0x57a79b, side: 0x7fbcaf, pen: [P.mitoInk, .4, .6] }]];
    for (const [x, z, turn, low, size] of L.mitos) {
      const co = Math.cos(turn), si = Math.sin(turn), place = (u, w) => [x + (u * co - w * si) * size, z + (u * si + w * co) * size], y = rest(foot.map(([u, w]) => place(u * (long + wide), w * (wide + .02))), low - .19 * size) + .19 * size; p.at(x, y, z, turn, size); for (const [shapes, use] of sheets) p.sheet(shapes, use);
      for (const { outer: l } of ways) l.forEach(([u, w], i) => { const [au, aw] = l[(i + l.length - 1) % l.length], [bu, bw] = l[(i + 1) % l.length], [px, pz] = place(u, w); list.push({ p: V(px, y + .092 * size, pz), turn: Math.atan2(bu - au, aw - bw) + turn, size, root: [x, z] }); });
      taken.push((q, s) => { const [u, w] = turned(q, s, [x, z], turn); return body(u / size, w / size) * size; });
    }
    const one = pile().rod([[0, 0, 0], [.022, 0, 0]], .0028, { top: 0xbfe3d8, print: 0xdff0ec, sides: 3 }).sheet(disc(.027, 0, .0095, 8), { y: .008, t: .014, print: 0xdff0ec, top: 0xe6efe0, side: 0xaecbbb, bevel: .003 });
    yield thing('mito', p); yield many('atp', one, list, { from: 100 });
  }

  /* Lysosomes, with worn-out parts in them, and vesicles, cut open so that one sees what they carry. */
  {
    const p = pile(), v = pile(), wave = (a) => 1 + .02 * Math.sin(3 * a), low = (x, z, r, h) => rest(disc(x, z, r, 12).outer, h - r * .3) + r * .3;
    for (const [x, z, r, h] of L.lysos) {
      p.at(x, low(x, z, r, h), z, r * 9, r); steps(P.lyso[0], P.lyso[1], 4).forEach((top, i) => p.sheet(i > 1 ? ringed(0, 0, [1, 1.02, .97, .86][i], .62, 30, wave) : disc(0, 0, [1, 1.02][i], 30, wave), { y: i * .3, t: .16, bevel: .03, top: i === 1 ? 0x6b3460 : top, side: top, print: i === 1 ? 0xecd3e3 : 0xd7aecb, pen: [P.lysoInk, i === 1 ? .9 : .45, i === 1 || i === 3 ? 1 : 0] }));
      for (let k = 0; k < 7; k++) { const a = k * 2.4 + x, d = k ? .2 + .04 * k : 0; p.sheet(disc(Math.cos(a) * d, Math.sin(a) * d, .1 + (k % 3) * .03, 9, (b) => 1 + .2 * Math.cos(2 * b + k)), { y: .42 + (k % 2) * .1, t: .12, bevel: .03, top: [0xe9c3dd, 0x8fcabd, 0xf2a49c][k % 3], print: 0x8a4776 }); }
      taken.push((q, s) => hyp(q - x, s - z) - r);
    }
    for (const [x, z, r, h] of L.vesicles) {
      v.at(x, low(x, z, r, h), z, x * 5, r); [0xe9bd80, 0xf3d3a2, 0xf9e4c4].forEach((top, i) => v.sheet(i ? ringed(0, 0, [1, 1.04, .94][i], [0, .74, .72][i], 24) : disc(0, 0, 1, 24), { y: i * .32 - .1, t: .2, bevel: .05, top: i ? top : 0x9c5f22, print: i ? 0xf6e0bd : 0xfdf3e2, pen: [P.golgiInk, i === 1 ? .7 : .35, i === 1 ? .8 : 0] }));
      for (let k = 0; k < 5; k++) { const a = k * 2.4 + x, d = k ? .42 : 0; v.sheet(disc(Math.cos(a) * d, Math.sin(a) * d, .2, 9), { y: .16 + (k % 2) * .08, t: .15, top: 0xf6a78e, bevel: .05, print: 0xe07f68 }); } taken.push((q, s) => hyp(q - x, s - z) - r);
    }
    yield thing('lyso', p); yield thing('vesicle', v);
  }

  /* The membrane's two rows of lipids, heads out and tails in, and the channels that sit in it. */
  {
    const head = pile().sheet(disc(0, 0, .035, 16), { y: .03, t: .03, top: 0xd3def1, print: 0xa9bce2, side: 0xb4c5e4, lip: 0x8ba3d2, bevel: .007 }), tails = pile(), gates = pile(), list = [], doors = [];
    const w = even(line, .0815), n = w.length, out = w.map((q, i) => { const a = w[(i + n - 1) % n], b = w[(i + 1) % n], x = b[1] - a[1], z = a[0] - b[0], d = hyp(x, z); return [x / d, z / d]; }), put = (i, d, s = 0) => [w[i][0] + out[i][0] * d - out[i][1] * s, w[i][1] + out[i][1] * d + out[i][0] * s], apart = (i, k) => Math.min(Math.abs(i - k), n - Math.abs(i - k));
    for (let k = 0; doors.length < L.gates && k < 400; k++) { const i = rnd() * n | 0; if (doors.every((q) => apart(q, i) > 7)) doors.push(i); }
    for (let i = 0; i < n; i++) if (doors.every((k) => apart(i, k) >= 1.6)) for (const [d, s] of [[-.050, -1], [-.262, 1]]) { const [x, z] = put(i, d); list.push({ p: V(x, .22, z) }); for (const [o, b] of [[-.012, -.004], [.014, .022]]) tails.pen([put(i, d + s * .034, o), put(i, d + s * .066, o + b * .2), put(i, d + s * .098, o + b)].map(([x, z]) => [x, .222, z]), [0x8fa5d2, .8, 0]); }
    const shapes = [-1, 1].map((s) => field((u, v) => smin(hyp(u - .105, v - s * .047) - .043, smin(hyp(u + .105, v - s * .047) - .043, Math.max(Math.abs(u) - .11, Math.abs(v - s * .052) - .030), .03), .03), [-.2, -.15, .2, .15], .012));
    for (const k of doors) { const [x, z] = put(k, -.156); gates.at(x, .22, z, Math.atan2(out[k][1], out[k][0])); for (const f of shapes) gates.sheet(cut(f), { y: .045, t: .045, top: 0xb9c8e6, side: 0x9db1da, print: 0xc3d0ea, pen: [P.cellInk, .5, .8], bevel: .008 }).sheet(cut(f, -.016), { y: .062, t: .02, top: 0xc6d3ee, print: 0xc3d0ea, bevel: .006 }); }
    yield many('membrane', head, list); yield thing('membrane', tails); yield thing('gate', gates);
  }

  /* The centrioles, two barrels at right angles, each of nine times three tubes, and the tracks that set out from them. */
  if (L.hub) {
    const [cx, cz] = L.hub, tracks = pile(), hub = pile().at(0, 0, 0, 0, 1, L.hub);
    for (const [i, [a, l, bend]] of L.tracks.entries()) { const way = Array.from({ length: 15 }, (_, k) => { const t = k / 14, r = .24 + t * l, b = a + bend * t * t; return [cx + Math.cos(b) * r, mix(-.52, -.63, smooth(0, .4, t)) + (i % 3) * .012, cz + Math.sin(b) * r * .9]; }).filter(([x, , z]) => edge(x, z) < -.75 && nuc(x, z) > .05); if (way.length > 2) tracks.rod(way, .014, { top: P.bone, print: 0x8fa6d3, sides: 6, pen: [P.boneInk, 0, .8] }); }
    const blade = (a, r, w) => { const c = Math.cos(a), s = Math.sin(a), tubes = [0, 1, 2].map((j) => { const b = a + j * .25, q = r + j * .012; return [Math.cos(b) * q, Math.sin(b) * q]; }); return cut(field((x, z) => tubes.reduce((d, [q, t]) => smin(d, hyp(x - q, z - t) - w, .012), 9), [Math.min(...tubes.map((t) => t[0])) - .05, Math.min(...tubes.map((t) => t[1])) - .05, Math.max(...tubes.map((t) => t[0])) + .05, Math.max(...tubes.map((t) => t[1])) + .05], .008), 0, { soft: 1 }).concat([]).map((q) => ({ ...q, tubes, c, s })); };
    hub.at(cx, 0, cz, 0, 1, L.hub); hub.sheet(disc(0, 0, .19, 30), { y: -.60, t: .06, top: 0xb7c6e6, print: P.floor });
    for (const q of around(9, (a) => blade(a, .13, .021)).flat()) { hub.sheet(q, { y: -.34, t: .27, top: P.bone, side: 0xc9d3ea, print: P.bone, pen: [P.boneInk, .7, .9], bevel: .005 }); for (const [x, z] of q.tubes) hub.sheet(disc(x, z, .010, 8), { y: -.337, t: .002, top: 0x8fa3d0, print: 0x8fa6d3, bevel: 0 }); }
    for (const [c, s] of around(9, (a) => [Math.cos(a), Math.sin(a)])) hub.rod([[c * .03, -.40, s * .03], [c * .115, -.40, s * .115]], .006, { top: P.bone, sides: 4 }); hub.sheet(disc(0, 0, .034, 14), { y: -.385, t: .1, top: P.bone, side: 0xc9d3ea, pen: [P.boneInk, .5, .7] });
    const q = .5, u = [Math.cos(q), Math.sin(q)], bx = cx + .25, bz = cz - .26; for (const [c, s] of around(9, (a) => [Math.cos(a + .2), Math.sin(a + .2)])) { const y = -.50 + s * .115, o = c * .115, from = [bx - u[1] * o, y, bz + u[0] * o]; hub.rod([from, [from[0] + u[0] * .34, y, from[2] + u[1] * .34]], .034, { top: P.bone, sides: 9, pen: s > -.2 ? [P.boneInk, .7, .9] : null }); }
    yield thing('thread', tracks); yield thing('hub', hub); taken.push((x, z) => hyp(x - cx, z - cz) - .24, (x, z) => { const t = clamp((x - bx) * u[0] + (z - bz) * u[1], 0, .34); return hyp(x - bx - u[0] * t, z - bz - u[1] * t) - .18; });
  }

  /* Free ribosomes on the floor, with room between them. */
  {
    const spots = []; for (let i = 0; i < 4000 && spots.length < (phone ? 40 : 90); i++) { const x = (rnd() * 2 - 1) * L.cell[0], z = (rnd() * 2 - 1) * L.cell[1]; if (edge(x, z) < -1.1 && taken.every((f) => f(x, z) > .06) && spots.every((q) => hyp(q.p.x - x, q.p.z - z) > .17)) spots.push({ p: V(x, FLOOR + .015, z), turn: rnd() * TAU, size: 1.1 }); }
    yield many('ribosome', ribosome(0x4a68b4, 0x7f9ddf, 0x2b4a9e), spots);
  }
}
