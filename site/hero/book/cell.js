// An animal cell as a figure in a biology textbook, printed from the plan of the cell.
import { mix } from '../sheets.js';
import { GREY, printer } from './print.js';
import { MITO, golgi, mito, onNucleus, onRough, plan, reach, skin, turned, wall } from '../plans/cell.js';

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, [nx, nz, nr] = L.nucleus, edge = skin(L), all = (inn, y) => Array.from({ length: edge.n }, (_, i) => { const [x, z] = edge.at(i, inn); return at(x, y, z); });
  // membrane: one even grey band
  p.line(all(-.04, .25), { closed: true, fill: GREY[2], wide: 1.8 }); p.line(all(.36, .25), { closed: true, fill: GREY[0], wide: 1.3 });
  // smooth ER: ovals that are a net together
  const net = L.smooth.map(([x, z, a, b, t]) => p.disc(x, -.17, z, a * 1.02, t, b * 1.02)); for (const o of net) p.line(o, { closed: true, wide: 2.6 }); for (const o of net) p.dotted(o, 1, { ink: 'none' });
  for (const [x, z, a, b, t] of L.smooth) for (const [q, w, r] of [[-.62, .05, .13], [-.3, -.42, .12], [-.25, .3, .14], [.08, -.08, .15], [.35, .4, .12], [.42, -.38, .12], [.68, .04, .12]]) { const c = Math.cos(t), s = Math.sin(t), X = x + q * a * c - w * b * s, Z = z + q * a * s + w * b * c; p.line(p.disc(X, -.17, Z, r * .95, t, r * .62, 20), { closed: true, fill: GREY[0], wide: 1 }); }
  // rough ER: flat sacs around the nucleus, with ribosomes as dots, from the outermost in
  [...L.rough.entries()].reverse().forEach(([k, [from, to]]) => {
    const strip = (a0, a1, back) => Array.from({ length: 41 }, (_, i) => { const a = mix(a0, a1, i / 40), [x, z] = onRough(L, k, a, back); return at(x, -.03 - k * .06, z); }), out = strip(from, to, 0), inn = strip(from + .01, to - .01, .105).reverse();
    p.line([...out, ...inn], { closed: true, fill: GREY[k % 2], wide: 1.15 });
    const n = Math.round((to - from) * reach(L, k, 3) / .16); for (let i = 0; i <= n; i++) { const [x, z] = onRough(L, k, mix(from + .02, to - .02, i / n), -.045); p.dot(at(x, -.03 - k * .06, z), 1.5 * p.pen); }
  });
  // nucleus with its wall and pores, chromatin as dots, and the nucleolus
  const ring = (out, y = 0) => Array.from({ length: 96 }, (_, i) => { const [x, z] = onNucleus(L)(i / 96 * Math.PI * 2, out); return at(x, y, z); });
  p.line(ring(0), { closed: true, fill: GREY[0], wide: 1.8 }); p.dotted(ring(-.11), 1, { wide: 1.1 });
  p.dotted(p.disc(L.core[0], -.05, L.core[1], .27), 3, { wide: 1.2 });
  // Golgi: a stack of bent sacs
  const g = golgi(L); g.sacs.forEach(({ half, y }, k) => { const arc = (out, a0, a1) => Array.from({ length: 21 }, (_, i) => { const [x, z] = g.at(k, mix(a0, a1, i / 20), out); return at(x, y * .6, z); }); p.line([...arc(.052, -half, half), ...arc(-.052, half, -half)], { closed: true, fill: GREY[k % 2 ? 0 : 1], wide: 1.2 }); });
  // mitochondria: an oval with one folded line in it
  const [long, wide] = MITO;
  for (const m of L.mitos) {
    const { on, y } = mito(L)(m), H2 = y + .1, stadium = (l, w) => Array.from({ length: 48 }, (_, i) => { const t = i / 48 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), [x, z] = on((i % 24 === 12 ? 0 : Math.sign(c) * l) + c * w, s * w); return at(x, H2, z); });
    p.dotted(stadium(long, wide), 2, { wide: 1.5 }); const folds = 7, zig = []; for (let i = 0; i <= folds * 2; i++) { const q = mix(-long - .1, long + .1, i / folds / 2), side = i % 2 ? 1 : -1, w = .135 * side; for (const d of [-.018, .018]) { const [x, z] = on(q + d, w); zig.push(at(x, H2, z)); } } p.line(zig, { wide: 1.15 });
  }
  for (const [x, z, r, y] of L.lysos) p.dotted(p.disc(x, y + r * .6, z, r * 1.05), 1, { wide: 1.3 });
  for (const [x, z, r, y] of L.vesicles) p.line(p.disc(x, y, z, r, 0, r, 24), { closed: true, fill: GREY[0], wide: 1.1 });
  { const [x, z] = L.hub; p.line(p.disc(x, -.4, z, .16), { closed: true, fill: GREY[2], wide: 1.2 }); const c = Math.cos(.35), s = Math.sin(.35), box = [[.3, -.2], [.62, -.2], [.62, .08], [.3, .08]].map(([a, b]) => at(x + a * c - b * s, -.4, z - .06 + a * s + b * c)); p.line(box, { closed: true, fill: GREY[2], wide: 1.2 }); }
  p.letters(letters, { row: phone ? 28 : undefined }); if (phone) p.text(10, H - 28, ["Figure 4.2", "Name A to C."], { size: 13 }); else { p.caption('4.2', ['An animal cell.', 'Name the', 'parts A to G.'], ['An animal cell.', 'Name parts A to G.']); if (W >= 960) p.text(24, H - 18, ['61'], { size: 14 }); }
  return p.page;
}
