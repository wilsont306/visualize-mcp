// Generic fixed-step RK4 for y' = f(y), y an array.
export function rk4Step(y, h, f) {
  const add = (a, b, s) => a.map((v, i) => v + s * b[i]);
  const k1 = f(y);
  const k2 = f(add(y, k1, h / 2));
  const k3 = f(add(y, k2, h / 2));
  const k4 = f(add(y, k3, h));
  return y.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}
