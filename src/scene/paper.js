// What is not dots: the squared paper under the thing, and the arrows. Both as the d of an SVG path, so that a canvas and a page can use them.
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
/** An arrow: its line and its head. */
export function arrow(g, v) {
  const pts = g.run.map(([x, y]) => v.px(x, y));
  const [[ax, ay], [bx, by]] = pts.slice(-2);
  const d = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / d, (by - ay) / d];
  const at = (back, side) => `${f(bx - ux * back - uy * side)} ${f(by - uy * back + ux * side)}`;
  return { line: `M${pts.slice(0, -1).map((p) => p.map(f).join(' ')).join('L')}L${at(9, 0)}`, head: `M${at(0, 0)}L${at(11, 4.6)}L${at(11, -4.6)}Z` };
}
