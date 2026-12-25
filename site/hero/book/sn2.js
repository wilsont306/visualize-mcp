// An SN2 reaction as a figure in a course book of organic chemistry, printed from its plan: the mechanism in letters and lines, each moment where its molecule stands on the hill of energy.
import { long } from '../letters.js';
import { mix } from '../sheets.js';
import { ARROW, CHARGES, SHEETS, block, charge, edge, formula, moments, plan } from '../plans/sn2.js';
import { INK, printer } from './print.js';

const SIZE = .40, HALF = .135, GAP = .055, PAPER = '#f1eee5';   // how large the letters of the atoms are, in units; how high above and below its middle one goes; and how far a bond keeps from it
const TEXT = { C: 'C', O: 'O', H: 'H', Ho: 'H', Br: 'Br', Me: 'CH3', Et: 'C2H5' };   // a group stands with its first letter, the carbon that its bond goes to, where its ball is in 3D

// On a phone the letters stand beside what they mean, for beside the caption there is no room for all of them.
const BESIDE = { nucleophile: [-3.3, -.75], halfway: [.15, -4.1], leaving: [3.1, 1.35] };

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, on = (v) => at(v.x, v.y, v.z), view = (x, down) => [W / 2 + x * u, H / 2 + down * u], move = ([x, y], a, b) => [x + a * u, y + b * u];
  const print = (loops, more = '') => p.raw(`<path d="${loops.map((l) => `M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`).join('')}" fill="${INK}"${more}/>`), black = (...loops) => print(loops);
  // What is written keeps a rim of paper around it where the line of the hill passes.
  const write = (text, q, size = SIZE, first = false) => print(formula(text, 0, size * .34, size, first).map((l) => l.map(([a, b]) => move(q, a, b))), ` stroke="${PAPER}" stroke-width="${(.1 * u).toFixed(1)}" stroke-linejoin="round" paint-order="stroke"`);

  /* The hill: an even grey with a strong line for its edge, and what it is */
  {
    const [a, , c, d] = block(L), rim = Array.from({ length: 120 }, (_, i) => { const x = mix(a, c, i / 119); return at(x, L.thick, edge(L, x)); }), foot = at(0, L.thick, d)[1]; p.shape([[...rim, [rim.at(-1)[0], foot], [rim[0][0], foot]]], { tone: 1, ink: 'none' }); p.line(rim, { wide: 2.2 });
    const { at: [x, z], size, up } = L.energy, y = SHEETS * L.thick; black(...formula('Energy', x, z + size * .33, size).map((l) => l.map(([a, b]) => at(a, y, b)))); black(ARROW.map(([a, b]) => at(up + a * size, y, z + b * size)));
  }

  /* Bonds, from letter to letter. A wedge comes towards the reader, hashes go away from him, and dots are a bond that is only half there. */
  const wide = (what) => long(what === 'Br' ? 'Br' : TEXT[what][0], SIZE) / 2, rim = (what, e, f, gap = GAP) => Math.min((wide(what) + gap) / Math.max(Math.abs(e), .01), (HALF + gap) / Math.max(Math.abs(f), .01)) * u;   // how far from the middle of a letter its border is, that way
  const bond = (m, from, to, how) => {
    const [x, y] = m[from], [dx, dy] = [m[to][0] - x, m[to][1] - y], all = Math.hypot(dx, dy), [e, f] = [dx / all, dy / all], s = rim(from, e, f), t = all - rim(to, e, f), q = (d, b = 0) => [x + e * d - f * b, y + f * d + e * b];
    if (!how) p.line([q(s), q(t)], { wide: 1.7 }); else if (how === 'wedge') black([q(s), q(t, .075 * u), q(t, -.075 * u)]);
    else if (how === 'half') { const n = Math.round((t - s) / (.085 * u)); for (let i = 0; i <= n; i++) p.dot(q(mix(s, t, i / n)), .02 * u); }
    else { const n = Math.max(3, Math.round((t - s) / (.06 * u))); for (let i = 0; i < n; i++) { const v = (i + .5) / n, w = (.016 + .062 * v) * u; p.line([q(mix(s, t, v), w), q(mix(s, t, v), -w)], { wide: 1.4 }); } }
  };
  // Electrons in pairs around an atom: at so many degrees from the right, over the top
  const pairs = ([x, y], what, ...all) => { for (const deg of all) { const t = -deg * Math.PI / 180, [e, f] = [Math.cos(t), Math.sin(t)], r = rim(what, e, f, .1); for (const s of [-.07 * u, .07 * u]) p.dot([x + e * r - f * s, y + f * r + e * s], .033 * u); } };
  // A curved arrow, along which two electrons move: from, by way of two points, to
  const arrow = (...q) => { const B = (t) => [0, 1].map((k) => (1 - t) ** 3 * q[0][k] + 3 * t * (1 - t) ** 2 * q[1][k] + 3 * t * t * (1 - t) * q[2][k] + t ** 3 * q[3][k]), [x, y] = q[3], [a, b] = B(.88), far = Math.hypot(x - a, y - b), [e, f] = [(x - a) / far, (y - b) / far], tip = (d, s) => [x - (e * d + f * s) * u, y - (f * d - e * s) * u]; p.line(Array.from({ length: 25 }, (_, i) => B(i / 24 * .93)), { wide: 1.8 }); black([tip(0, 0), tip(.21, .08), tip(.155, 0), tip(.21, -.08)]); };

  const [before, halfway, after] = moments(L).map((m) => Object.fromEntries(Object.entries(m).map(([what, v]) => [what, on(v)])));
  for (const m of [before, halfway, after]) { for (const [what, text] of Object.entries(TEXT)) write(text, m[what], SIZE, text.length > 2); bond(m, 'O', 'Ho'); bond(m, 'C', 'H', 'wedge'); bond(m, 'C', 'Me', 'hash'); bond(m, 'C', 'Et'); }
  /* Before: the two arrows, from a pair of the oxygen to the carbon, and from the bond to the bromine */
  bond(before, 'C', 'Br'); pairs(before.Br, 'Br', 90, 0, 270); pairs(before.O, 'O', 0, 180, 270); { const { O, C, Br } = before, middle = [mix(C[0], Br[0], .42), mix(C[1], Br[1], .42)]; arrow(move(O, .37, .07), move(O, .62, .62), move(C, -.72, .62), move(C, -.2, .16)); arrow(move(middle, 0, .05), move(middle, .04, .52), move(Br, -.42, .66), move(Br, -.23, .19)); }
  /* Halfway: both bonds in dots, brackets around it, and the double dagger */
  bond(halfway, 'O', 'C', 'half'); bond(halfway, 'C', 'Br', 'half'); { const { left, right, top, foot, dagger: [x, y] } = L.bracket, hook = .24; for (const [a, s] of [[left, 1], [right, -1]]) p.line([view(a + s * hook, top), view(a, top), view(a, foot), view(a + s * hook, foot)], { wide: 1.9 }); p.line([view(x, y - .16), view(x, y + .2)], { wide: 1.7 }); for (const h of [-.07, .07]) p.line([view(x - .09, y + h), view(x + .09, y + h)], { wide: 1.7 }); }
  /* After */
  bond(after, 'O', 'C'); pairs(after.O, 'O', 90, 270); pairs(after.Br, 'Br', 90, 0, 180, 270);
  // A whole charge has a ring around it, a half one its delta.
  for (const one of CHARGES) { const [what, i, text] = one, a = [before, halfway, after][i][what], q = on(charge(L, one)).map((v, k) => mix(a[k], v, .78)); if (text.length > 1) write(text, q, .3); else { p.line(Array.from({ length: 24 }, (_, i) => move(q, Math.cos(i / 12 * Math.PI) * .115, Math.sin(i / 12 * Math.PI) * .115)), { closed: true, wide: 1.2 }); p.line([move(q, -.065, 0), move(q, .065, 0)], { wide: 1.4 }); } }

  p.letters(phone ? letters.map((one) => { const [x, y] = view(...BESIDE[one.part]); return { ...one, x, y }; }) : letters); if (phone) p.text(10, 22, ['Figure 11.2', 'Name A to C.'], { size: 13 }); else p.caption('11.2', ['An SN2 reaction.', 'Name A to E.']);
  if (W >= 960) p.text(24, H - 18, ['342'], { size: 14 });
  return p.page;
}
