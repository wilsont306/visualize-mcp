// Seeded randomness. Every wobble, overshoot and grain comes from here, seeded by the scene, so a drawing is
// the same on every frame and every load: nothing shimmers.

// mulberry32: a small, fast generator with a 32-bit state. Returns numbers in [0, 1).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth noise in [-1, 1] along one axis: random values at whole numbers, joined by smoothstep. Repeats after n.
export function noise1(rand, n = 64) {
  const v = Float64Array.from({ length: n }, () => rand() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    const a = v[((i % n) + n) % n];
    const b = v[(((i + 1) % n) + n) % n];
    return a + (b - a) * s;
  };
}

// FNV-1a, to turn a name into a seed.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// The items, as their places in the list, in an order other than the one given (unless there is only one way), the same on
// every load. most: how many may be in their own place.
export function shuffle(items, seed, most = items.length - 1) {
  const rand = rng(hashSeed(seed));
  const idx = items.map((_, i) => i);
  if (idx.length < 2) return idx;
  do {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
  } while (idx.filter((v, i) => v === i).length > most);
  return idx;
}
// The items a student puts in order, as they are given out: at most one of them stands where it belongs, and none of three
// or two. So of three or more, no swap of two puts the rest right.
export const dealt = (items, seed) => shuffle(items, seed, items.length > 3 ? 1 : 0);
