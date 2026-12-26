// An animal cell as a figure in a biology textbook: flat, and fewer things than in 3D. The outlines are cut from the same fields as there, so that they go on across the line.
import { TAU, cut, disc, even, field, hyp, mix } from '../sheets.js';
import { GREY, printer } from './print.js';
import { SHOULDER, ball, body, carried, golgi, lace, matrix, mito, onNucleus, onRough, plan, reach, roughHigh, skin } from '../plans/cell.js';

// Where the letters stand, in units from the middle: around the cell, from its foot at the left.
const LETTERS = { wide: { rough: [-5.2, .93], membrane: [-4.72, -1.86], nucleus: [-4.35, -2.42], smooth: [2.3, -2.42], golgi: [4.72, -1.98], mito: [5.16, -.31], lyso: [5.3, 1.2] }, phone: { nucleus: [-2.6, -2.35], golgi: [-.62, -2.86], mito: [2.05, -2.66] } };
// On the paper, in pixels: the edge around a heap of points; a line moved to its right; and a strip along a line, `r` to each side, with round ends
const hull = (points) => { const half = (all) => all.reduce((l, p) => { while (l.length > 1 && (l.at(-1)[0] - l.at(-2)[0]) * (p[1] - l.at(-2)[1]) <= (l.at(-1)[1] - l.at(-2)[1]) * (p[0] - l.at(-2)[0])) l.pop(); return [...l, p]; }, []).slice(0, -1), l = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]); return [...half(l), ...half(l.reverse())]; };
const aside = (line, by, closed = false) => line.map(([x, y], i) => { const n = line.length, a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = hyp(b[0] - a[0], b[1] - a[1]); return [x - (b[1] - a[1]) / d * by, y + (b[0] - a[0]) / d * by]; });
const strip = (line, r) => { const end = ([x, y], [px, py]) => { const a = Math.atan2(y - py, x - px); return Array.from({ length: 7 }, (_, i) => { const t = a + Math.PI / 2 - (i + 1) / 8 * Math.PI; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }); }; return [...aside(line, r), ...end(line.at(-1), line.at(-2)), ...aside(line, -r).reverse(), ...end(line[0], line[1])]; };

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, flat = (line, y) => line.map(([x, z]) => at(x, y, z)), around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU));
  const shapes = (all, y, use, on = (q) => q) => { for (const { outer, holes } of all) p.shape([outer, ...holes].map((l) => flat(l.map(on), y)), use); }, round = (x, y, z, r, use) => p.shape([flat(disc(x, z, r, 40).outer, y)], use);
  // the membrane: one even grey band
  const edge = skin(L), rim = (inn) => flat(Array.from({ length: edge.n }, (_, i) => edge.at(i, inn)), .22); p.shape([rim(0)], { tone: 2, wide: 1.9 }); p.shape([rim(.31)], { wide: 1.4 });
  // the smooth ER: a net
  const { bounds, meshes } = lace(L); shapes(cut(field(meshes(1), bounds, .024), 0, { least: .004, gap: .05 }), -.17, { tone: 1, dots: true, wide: 1.1 });
  // the rough ER: flat sacs around the nucleus, the outer ones first, with ribosomes on their outer side
  const thin = .052 * u; for (const [k, [from, to]] of [...L.rough.entries()].reverse()) {
    const y = roughHigh(k), end = .06 / reach(L, k, 3), outer = Array.from({ length: 45 }, (_, i) => at(...onRough(L, k, mix(from + end, to - end, i / 44)).toSpliced(1, 0, y))); p.shape([strip(aside(outer, thin), thin)], { tone: k % 2, wide: 1.1 });
    const many = Math.round((to - from) * reach(L, k, 3) / .185); for (let i = 1; i < many; i++) { const [x, z] = onRough(L, k, mix(from, to, i / many), -.048); p.dot(at(x, y, z), 1.6 * p.pen); }
  }
  // The nucleus: its envelope, two skins that run into each other at every pore; in it the DNA, as dots, and the nucleolus. In 3D it is cut open a little higher than it is wide: here it is as wide as one sees it there.
  const wall = .085 * u, whole = even(hull(SHOULDER.flatMap(([out, y]) => flat(around(120, (a) => onNucleus(L)(a, out)), y))), 2), middle = aside(whole, wall / 2, true), long = whole.length / L.gaps; p.shape([whole], { ink: 'none' }); p.shape([aside(whole, wall, true)], { tone: 1, dots: true, ink: 'none' });
  for (let i = 0; i < L.gaps; i++) p.shape([strip(Array.from({ length: 15 }, (_, j) => middle[Math.round((i + mix(.13, .87, j / 14)) * long) % whole.length]), wall / 2)], { wide: 1.1 });
  round(L.core[0], -.15, L.core[1], .27, { tone: 3, dots: true, wide: 1.2 });
  // the Golgi: a stack of bent sacs, wider at their ends, where vesicles leave them
  const stack = golgi(L); stack.sacs.forEach(({ y, half }, k) => { shapes(cut(field(stack.sac(k, { wide: .05, out: .028, bud: [] }), stack.bounds, .03), 0, { gap: .05 }), y, { tone: 1 - k % 2, wide: 1.2 }); const [end, r] = stack.buds[k] ?? []; if (end) { const [x, z] = stack.at(k, end * (half + .15), .028); round(x, y, z, r, { wide: 1.1 }); } });
  // mitochondria: an outer skin, and a folded one in it
  const box = [-.8, -.4, .8, .45], outer = cut(field(body, box, .02), 0, { gap: .05 }), inner = cut(field(matrix, box, .014), 0, { gap: .03 });
  for (const one of L.mitos) { const { on, y } = mito(L)(one), put = (q) => on(...q); shapes(outer, y + .03 * one[4], { wide: 1.5 }, put); shapes(inner, y + .1 * one[4], { tone: 2, dots: true, wide: 1 }, put); }
  // lysosomes, with worn-out parts in them, and vesicles
  for (const one of L.lysos) {
    const [x, y, z] = ball(L)(one), r = one[2], c = Math.cos(9 * r), s = Math.sin(9 * r); round(x, y + .3 * r, z, 1.02 * r, { tone: 1, dots: true });
    for (const [q, w, a, b, turn] of [[-.26, .12, .30, .17, .9], [.22, -.26, .22, .15, .3], [.31, .23, .13, .13, 0], [-.02, .45, .15, .09, -.2], [-.22, -.40, .1, .1, 0]]) p.line(p.disc(x + (q * c - w * s) * r, y + .47 * r, z + (q * s + w * c) * r, a * r, turn + 9 * r, b * r, 16), { closed: true, fill: GREY[3], wide: .7 });
  }
  for (const [x, y, z, r] of [...L.vesicles.map((one) => [...ball(L)(one), one[2]]), [...carried(L, ...L.rider).at, L.rider[2]]]) round(x, y + .22 * r, z, 1.04 * r, { wide: 1.1 });
  // the centrioles: one from its end, nine times three tubes, and one from its side
  const [cx, cz] = L.hub, c = Math.cos(.5), s = Math.sin(.5), beam = (l, o) => at(cx + .25 + c * l - s * o, -.4, cz - .26 + s * l + c * o);
  round(cx, -.34, cz, .165, { wide: 1 }); for (const line of around(9, (a) => [[a, .115], [a + .5, .142]])) p.line(line.map(([a, r]) => at(cx + Math.cos(a) * r, -.34, cz + Math.sin(a) * r)), { wide: 2.2 });
  p.shape([[beam(0, -.149), beam(.34, -.149), beam(.34, .149), beam(0, .149)]], { wide: 1.1 }); for (const o of [-.08, 0, .08]) p.line([beam(0, o), beam(.34, o)], { wide: .8 });

  const places = LETTERS[phone ? 'phone' : 'wide']; p.letters(letters.map((one) => { const [x, y] = places[one.part]; return { ...one, x: W / 2 + x * u, y: H / 2 + y * u }; }));
  if (phone) p.caption('4.2', ['Name A to C.']); else { p.caption('4.2', ['An animal cell.', 'Name the parts A to G.']); p.text(24, H - 18, ['61'], { size: 14 }); }
  return p.page;
}
