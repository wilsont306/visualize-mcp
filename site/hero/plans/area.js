// The area under a curve in numbers, for the scene and for the book's page: the curve, what its slices make, and where everything stands.
// The curve is y = x(3 - x)(a + bx). The area under it up to x is a(3x²/2 - x³/3) + b(x³ - x⁴/4), in all 9a/2 + 27b/4. It opens with a = 0 and b = 1/2: y = x²(3 - x)/2, and 27/8.
export const END = 3, FIRST = 6, MOST = 96, OPENING = { a: 0, b: .5 };
export const height = ({ a, b }, x) => Math.max(0, x * (END - x) * (a + b * x));
const upto = ({ a, b }, x) => a * (1.5 * x * x - x ** 3 / 3) + b * (x ** 3 - x ** 4 / 4);
const summit = ({ a, b }) => { const q = 3 * b - a, r = Math.sqrt(q * q + 9 * a * b); return q > 0 ? (q + r) / 3 / b : 3 * a / (r - q); };   // where it is level

// `n` slices of one width, each as tall as the curve at its left edge; and the area of one as it is printed.
export const sliced = (curve, n) => Array.from({ length: n }, (_, i) => ({ x: i * END / n, w: END / n, h: height(curve, i * END / n) }));
export const share = ({ w, h }) => (h ? (Math.round(w * h * 1e3) / 1e3).toFixed(3) : '0');

// What a row of slices makes, as numbers and as they are printed: to three places, or to four once the sum is off by less than 0.002.
export function figures(curve, list) {
  const exact = upto(curve, END), top = summit(curve); let total = 0, missed = 0;
  // where the curve passes a height on its way from the top to one of its ends
  const passes = (h, end) => { let over = top, under = end; for (let i = 0; i < 40; i++) { const x = (over + under) / 2; if (height(curve, x) > h) over = x; else under = x; } return over; };
  for (const { x, w, h } of list) {
    const from = Math.max(x, passes(h, 0)), to = Math.min(x + w, passes(h, END)); total += w * h;
    if (to > from) missed += upto(curve, to) - upto(curve, from) - h * (to - from);
  }
  const k = exact - total < .002 ? 4 : 3, whole = (v) => Math.round(v * 10 ** k), put = (v) => (v / 10 ** k).toFixed(k), all = whole(exact), off = whole(exact - total);
  return { exact, total, all: put(all), sum: put(all - off), off: put(off), missed: put(whole(missed)), over: put(whole(missed - exact + total)) };
}

/* ---- Bending it by hand ---- */
// Its top can go from x = 1 to 2, and as high as the sums beside it have room for.
export const LEAST = .8, most = (x) => 2 + 1.4 * Math.max(0, x - 1.5) ** 2;
// The curve with its top at (x, y). a and b have two places, so that the formula shown is the curve drawn; b goes in steps of 0.02, so that the exact area has three places and is never rounded.
export function bent(x, y) {
  const tall = x * (END - x), b = Math.round(50 * (2 * x - END) * y / tall ** 2) / 50;
  return { a: Math.max(Math.round(100 * (y / tall - b * x)) / 100, 0, -END * b), b };
}
// Rounded numbers need not add up. This is the closest curve whose numbers do at every cut: what is missed less what is too much is what the sum is off by, and the first six slices make their sum.
export function settled(curve) {
  const units = (text) => Math.round(text * 1e4), near = [];
  const adds = (one) => [1, 2, 4, 8].every((times) => { const list = sliced(one, FIRST * times), f = figures(one, list); return units(f.missed) - units(f.over) === units(f.off) && (times > 1 || units(f.sum) === list.reduce((s, part) => s + units(share(part)), 0)); });
  for (let i = -12; i <= 12; i++) for (let j = -6; j <= 6; j++) {
    const one = { a: Math.round(curve.a * 100 + i) / 100, b: Math.round(curve.b * 50 + j) / 50 }; if (one.a < 0 || one.a + END * one.b < -1e-9) continue;
    near.push([Math.max(...[.5, 1, 1.5, 2, 2.5].map((x) => Math.abs(height(one, x) - height(curve, x)))), one]);
  }
  return near.sort(([p], [q]) => p - q).find(([, one]) => adds(one))[1];
}
export function written({ a, b }) { const [p, q] = [a, Math.abs(b)].map((v) => String(+v.toFixed(2))); return a && b ? `y = x(3 − x)(${p} ${b < 0 ? '−' : '+'} ${q}x)` : a ? `y = ${p}x(3 − x)` : `y = ${b === .5 ? '½' : q}x²(3 − x)`; }

/* ---- Where it stands, in units of the desk ---- */
// U is 1 up, and ½ across. The slices stand on a ruler FOOT high, from FRONT back by DEEP, with 0 at LEFT; POST is the width of the upright ruler, TYPE the size of the digits.
// The two sums are W wide, TALL for each unit of area and THICK, and stand at SUMS. On a narrow page they lie behind the hill, one on the other, there is no upright ruler, and the knife comes from outside. REST is where it waits.
export const FOOT = .2;
const WIDE = { U: .84, FRONT: 4.65, DEEP: .85, LEFT: -4.18, POST: .27, TYPE: .16, W: 1, TALL: .375, THICK: .85, SUMS: [3.33, .2, 4.65], REST: [1.36, .062, 3.3] };
const NARROW = { U: .65, FRONT: 4.72, DEEP: .53, LEFT: -1.95, POST: 0, TYPE: .17, W: .33, TALL: .88, THICK: .13, SUMS: [-2.457, .33, .88], REST: [3.8, 1.2, 4.2] };
export function places(phone) { const L = phone ? NARROW : WIDE; return { ...L, X: 2 * L.U, wide: (x) => L.LEFT + x * 2 * L.U, high: (y) => FOOT + y * L.U }; }
