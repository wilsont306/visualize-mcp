// What lies where on the flat page, in dots.

/** For each row of dots: where a set of outlines begins and ends. */
export function spans(loops, W, H, f) {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const l of loops)
    for (const p of l) {
      if (p[1] < y0) y0 = p[1];
      if (p[1] > y1) y1 = p[1];
    }
  const xs = [];
  const end = Math.min(H - 1, Math.floor(y1 - 0.5));
  for (let r = Math.max(0, Math.ceil(y0 - 0.5)); r <= end; r++) {
    const y = r + 0.5;
    xs.length = 0;
    for (const l of loops)
      for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
        const a = l[j];
        const b = l[i];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
      }
    if (xs.length > 2) xs.sort((a, b) => a - b);
    else if (xs.length === 2 && xs[0] > xs[1]) xs.reverse();
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.max(0, Math.ceil(xs[i] - 0.5));
      const b = Math.min(W - 1, Math.floor(xs[i + 1] - 0.5));
      if (b >= a) f(r, a, b);
    }
  }
}
/** Whose outline is on top in each dot (0: nobody's). */
export function flatWho(pieces, v, out = new Uint8Array(v.W * v.H)) {
  pieces.forEach((g, i) => {
    if (g.hidden || g.back || g.shape === 'arrow') return;
    for (const l of g.loops) spans([l.map(([x, y]) => v.px(x, y))], v.W, v.H, (r, a, b) => out.fill(i + 1, r * v.W + a, r * v.W + b + 1));
  });
  return out;
}
