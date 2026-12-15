// Things several templates share. A param used by more than one template must have one spec, because the
// tool schema gives each param name one range; the catalog refuses to start if two templates disagree.
export const GRAVITY = { label: 'Gravity', unit: 'm/s²', def: 9.81, min: 1, max: 25, step: 0.01 };

export const rad = (deg) => (deg * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
