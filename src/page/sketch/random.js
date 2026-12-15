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
