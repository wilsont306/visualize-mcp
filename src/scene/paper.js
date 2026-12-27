// What is not dots: the squared paper under the thing, and the arrows and lines. All as the d of an SVG path, so that a canvas and a page can use them.
const f = (n) => Math.round(n * 10) / 10;

/** The squares of the desk, in the eye's own view. */
export function squares(v, step = 28) {
  const size = step / v.s;
  const far = -v.eye[2] * 1.6;
  const near = v.eye[2] * 0.75;
  const { eye, floor } = v;
  let d = '';
  for (let i = -46; i <= 46; i++) {
    const [a, b] = [far, near].map((z) => v.px(eye[0] + i * size, floor, z).map(f).join(' '));
    d += `M${a}L${b}`;
  }
  for (let z = far; z <= near; z += size) {
    const y = f(v.px(0, floor, z)[1]);
    if (y > 0 && y < v.H) d += `M0 ${y}H${v.W}`;
  }
  return d;
}
/** Where the desk fades into the paper: from no squares to all of them, in pixels from the top. */
export const horizon = (v) => [v.px(0, v.floor, -v.eye[2] * 1.6)[1], v.px(0, v.floor, 0)[1]];
const DASH = [6, 4]; // a mere line is dashed, so that nobody takes it for a thing: pixels drawn, pixels left out
/** The dashes along a line of points. */
function dashes(pts) {
  let d = '';
  let past = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const at = (q) => [0, 1].map((k) => f(a[k] + ((b[k] - a[k]) * q) / far)).join(' ');
    for (let q = 0; q < far; ) {
      const into = (past + q) % (DASH[0] + DASH[1]);
      const next = Math.min(far, q + (into < DASH[0] ? DASH[0] : DASH[0] + DASH[1]) - into + 1e-6);
      if (into < DASH[0]) d += `M${at(q)}L${at(next)}`;
      q = next;
    }
    past += far;
  }
  return d;
}
/** An arrow: its line and its head. A mere line has no head. */
export function arrow(g, v) {
  const pts = g.run.map(([x, y]) => v.px(x, y));
  if (g.shape === 'line') return { line: dashes(pts), head: '' };
  const [[ax, ay], [bx, by]] = pts.slice(-2);
  const d = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / d, (by - ay) / d];
  const at = (back, side) => `${f(bx - ux * back - uy * side)} ${f(by - uy * back + ux * side)}`;
  return { line: `M${pts.slice(0, -1).map((p) => p.map(f).join(' ')).join('L')}L${at(9, 0)}`, head: `M${at(0, 0)}L${at(11, 4.6)}L${at(11, -4.6)}Z` };
}
