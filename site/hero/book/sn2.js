// An SN2 reaction as a figure in a course book of organic chemistry, printed from its plan: the mechanism in letters and lines, each moment where its molecule stands on the hill of energy.
import { long } from '../letters.js';
import { clamp, mix } from '../sheets.js';
import { ARROW, CHARGES, LOWER, SHEETS, block, charge, edge, formula, moments, plan } from '../plans/sn2.js';
import { INK, printer } from './print.js';

const SIZE = .40, HALF = .135, GAP = .055;   // how large the letters of the atoms are, in units; how high above and below its middle one goes; and how far a bond keeps from it
const TEXT = { C: 'C', O: 'O', H: 'H', Ho: 'H', Br: 'Br', Me: 'CH3', Et: 'C2H5' };   // a group stands with its first letter, the carbon that its bond goes to, where its ball is in 3D

// Letters are atoms here, a B would be boron and a C is carbon: so what has to be named has numbers. Where they stand, and where their lines end, if not where the names are in 3D: [right, down] from the middle.
const SIGNS = { wide: { backside: [-4.42, .66, -3.76, .72], inversion: [3.78, 1.22, 3.24, .95], leaving: [5.4, -.6, 5.69, .44] }, phone: { nucleophile: [-3.1, -1.25], halfway: [3.62, -2.95, 2.87, -2.7], leaving: [3.4, .6] } };

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, on = (v) => at(v.x, v.y, v.z), view = (x, down) => [W / 2 + x * u, H / 2 + down * u], move = ([x, y], a, b) => [x + a * u, y + b * u];
  const black = (...loops) => p.raw(`<path d="${loops.map((l) => `M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`).join('')}" fill="${INK}"/>`), written = [], drawn = [];   // `written`, `drawn`: where letters are, as boxes, and the lines of bonds and arrows, in pieces
  const write = (text, q, size = SIZE, first = false) => { const loops = formula(text, 0, size * .34, size, first).map((l) => l.map(([a, b]) => move(q, a, b))), [xs, ys] = [0, 1].map((k) => loops.flat().map((at) => at[k])), room = .045 * u; written.push([Math.min(...xs) - room, Math.min(...ys) - room, Math.max(...xs) + room, Math.max(...ys) + room]); black(...loops); };

  /* The hill: an even grey, and what it is */
  const [a, , c, d] = block(L), ridge = Array.from({ length: 601 }, (_, i) => { const x = mix(a, c, i / 600); return at(x, L.thick, edge(L, x)); }), thin = (line) => line.filter((_, i) => !(i % 5) || i === line.length - 1);
  {
    const foot = at(0, L.thick, d)[1]; p.shape([[...thin(ridge), [ridge.at(-1)[0], foot], [ridge[0][0], foot]]], { tone: 1, ink: 'none' });
    const { at: [x, z], size, up } = L.energy, y = SHEETS * L.thick; black(...formula('Energy', x, z + size * .33, size).map((l) => l.map(([a, b]) => at(a, y, b)))); black(ARROW.map(([a, b]) => at(up + a * size, y, z + b * size)));
  }

  /* Bonds, from letter to letter. A wedge comes towards the reader, hashes go away from him, and dots are a bond that is only half there. */
  const wide = (what) => long(what === 'Br' ? 'Br' : TEXT[what][0], SIZE) / 2, rim = (what, e, f, gap = GAP) => Math.min((wide(what) + gap) / Math.max(Math.abs(e), .01), (HALF + gap) / Math.max(Math.abs(f), .01)) * u;   // how far from the middle of a letter its border is, that way
  const bond = (m, from, to, how) => {
    const [x, y] = m[from], [dx, dy] = [m[to][0] - x, m[to][1] - y], all = Math.hypot(dx, dy), [e, f] = [dx / all, dy / all], s = rim(from, e, f), t = all - rim(to, e, f), q = (d, b = 0) => [x + e * d - f * b, y + f * d + e * b]; drawn.push(...(how === 'wedge' || how === 'hash' ? [0, .078, -.078] : [0]).map((b) => [q(s), q(t, b * u)]));
    if (!how) p.line([q(s), q(t)], { wide: 1.7 }); else if (how === 'wedge') black([q(s), q(t, .075 * u), q(t, -.075 * u)]);
    else if (how === 'half') { const n = Math.round((t - s) / (.085 * u)); for (let i = 0; i <= n; i++) p.dot(q(mix(s, t, i / n)), .02 * u); }
    else { const n = Math.max(3, Math.round((t - s) / (.06 * u))); for (let i = 0; i < n; i++) { const v = (i + .5) / n, w = (.016 + .062 * v) * u; p.line([q(mix(s, t, v), w), q(mix(s, t, v), -w)], { wide: 1.4 }); } }
  };
  // Electrons in pairs around an atom: at so many degrees from the right, over the top
  const pairs = ([x, y], what, ...all) => { for (const deg of all) { const t = -deg * Math.PI / 180, [e, f] = [Math.cos(t), Math.sin(t)], r = rim(what, e, f, .1); for (const s of [-.07 * u, .07 * u]) p.dot([x + e * r - f * s, y + f * r + e * s], .033 * u); } };
  // A curved arrow, along which two electrons move: from, by way of two points, to
  const arrow = (...q) => { const B = (t) => [0, 1].map((k) => (1 - t) ** 3 * q[0][k] + 3 * t * (1 - t) ** 2 * q[1][k] + 3 * t * t * (1 - t) * q[2][k] + t ** 3 * q[3][k]), [x, y] = q[3], [a, b] = B(.88), far = Math.hypot(x - a, y - b), [e, f] = [(x - a) / far, (y - b) / far], way = Array.from({ length: 25 }, (_, i) => B(i / 24 * .93)), tip = (d, s) => [x - (e * d + f * s) * u, y - (f * d - e * s) * u]; p.line(way, { wide: 1.8 }); drawn.push(...way.slice(1).map((q, i) => [way[i], q])); black([tip(0, 0), tip(.21, .08), tip(.155, 0), tip(.21, -.08)]); };

  const [before, halfway, after] = moments(L).map((m) => Object.fromEntries(Object.entries(m).map(([what, v]) => [what, on(v)]))); after.H = move(after.H, 0, -.13);   // afterwards the hydrogen is all but before the carbon: a little higher, so that one sees its wedge
  if (phone) halfway.Me = move(halfway.Me, 0, -.1); else before.Me = move(before.Me, 0, .1);   // and CH3 keeps clear of what else is close: of the dotted bond, or of the corner of the brackets
  for (const m of [before, halfway, after]) { for (const [what, text] of Object.entries(TEXT)) write(text, move(m[what], 0, what === 'Me' ? LOWER.Me : 0), SIZE, text.length > 2); bond(m, 'O', 'Ho'); bond(m, 'C', 'H', 'wedge'); bond(m, 'C', 'Me', 'hash'); bond(m, 'C', 'Et'); }
  /* Before: the two arrows, from a pair of the oxygen to the carbon, and from the bond to the bromine */
  bond(before, 'C', 'Br'); pairs(before.Br, 'Br', 90, 0, 270); pairs(before.O, 'O', 0, 180, 270); { const { O, C, Br } = before, middle = [mix(C[0], Br[0], .42), mix(C[1], Br[1], .42)]; arrow(move(O, .37, .07), move(O, .62, .62), move(C, -.72, .62), move(C, -.2, .16)); arrow(move(middle, 0, .05), move(middle, .04, .46), move(Br, -.42, .6), move(Br, -.23, .19)); }
  /* Halfway: both bonds in dots, brackets around it, and the double dagger */
  bond(halfway, 'O', 'C', 'half'); bond(halfway, 'C', 'Br', 'half'); { const { left, right, top, foot, dagger: [x, y] } = L.bracket, hook = .24; for (const [a, s] of [[left, 1], [right, -1]]) p.line([view(a + s * hook, top), view(a, top), view(a, foot), view(a + s * hook, foot)], { wide: 1.9 }); p.line([view(x, y - .16), view(x, y + .2)], { wide: 1.7 }); for (const h of [-.07, .07]) p.line([view(x - .09, y + h), view(x + .09, y + h)], { wide: 1.7 }); }
  /* After */
  bond(after, 'O', 'C'); pairs(after.O, 'O', 90, 270); pairs(after.Br, 'Br', 90, 0, 180, 270);
  // A whole charge has a ring around it, a half one its delta.
  for (const one of CHARGES) { const [what, i, text] = one, a = [before, halfway, after][i][what], q = on(charge(L, one)).map((v, k) => mix(a[k], v, what === 'Br' ? .66 : .78)); if (text.length > 1) write(text, q, .3); else { p.line(Array.from({ length: 24 }, (_, i) => move(q, Math.cos(i / 12 * Math.PI) * .115, Math.sin(i / 12 * Math.PI) * .115)), { closed: true, wide: 1.2 }); p.line([move(q, -.065, 0), move(q, .065, 0)], { wide: 1.4 }); } }

  /* The line of the hill, a strong one, open where something is written on it, or a bond or an arrow passes before it */
  const beside = ([x, y], [[a, b], [c, d]]) => { const [e, f] = [c - a, d - b], t = clamp(((x - a) * e + (y - b) * f) / (e * e + f * f)); return Math.hypot(x - a - e * t, y - b - f * t); };
  { let line = []; const end = () => { if (line.length && Math.hypot(line.at(-1)[0] - line[0][0], line.at(-1)[1] - line[0][1]) > .3 * u) p.line(thin(line), { wide: 2.2 }); line = []; }; for (const [x, y] of ridge) { if (written.some(([l, t, r, b]) => x > l && x < r && y > t && y < b) || drawn.some((one) => beside([x, y], one) < .075 * u)) end(); else line.push([x, y]); } end(); }

  p.letters(letters.toSorted((a, b) => a.x - b.x).map((one) => { const [x, y, ...to] = SIGNS[phone ? 'phone' : 'wide'][one.part] ?? [], end = to.length ? view(...to) : one.end; return x === undefined ? one : { ...one, x: view(x, y)[0], y: view(x, y)[1], end }; }), { signs: '12345' }); if (phone) p.text(10, 22, ['Figure 11.2', 'Name 1 to 3.'], { size: 13 }); else p.caption('11.2', ['An S<sub>N</sub>2 reaction.', 'Name 1 to 5.'], ['Name 1 to 5.']);
  if (W >= 960) p.text(24, H - 18, ['342'], { size: 14 });
  return p.page;
}
