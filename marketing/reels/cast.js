// The students to choose from, and the small helpers every scene is built with.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...o });
export const mesh = (geo, m, x = 0, y = 0, z = 0, parent) => {
  const o = new THREE.Mesh(geo, typeof m === 'object' ? m : mat(m));
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent?.add(o); return o;
};
export const box = (w, h, d, r = 0.1) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, n = 24) => new THREE.SphereGeometry(r, n, n);
export const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// A plain face for whoever is not a person: two round eyes, brows and a mouth.
export function face(parent, { gap, y, z, size, mouthY, brow }) {
  const ink = mat(0x14201f, { roughness: 0.4 });
  const eyes = [-1, 1].map((s) => {
    const g = group(parent, s * gap, y, z);
    const w = mesh(ball(size), mat(0xffffff, { roughness: 0.3 }), 0, 0, 0, g); w.scale.set(0.86, 1.08, 0.35);
    const p = mesh(ball(size * 0.58), ink, 0, 0, size * 0.27, g); p.scale.z = 0.3;
    const shine = mesh(ball(size * 0.17), new THREE.MeshBasicMaterial({ color: 0xffffff }), -size * 0.18, size * 0.24, size * 0.46, g);
    for (const o of [w, p, shine]) o.castShadow = false;
    return { g, p, shine };
  });
  const brows = [-1, 1].map((s) => mesh(box(size * 1.55, size * 0.34, size * 0.4, 0.04), brow, s * gap, y + size * 1.75, z + 0.04, parent));
  const curve = mesh(new THREE.TorusGeometry(size * 0.72, size * 0.13, 8, 20, Math.PI), ink, 0, mouthY, z + 0.02, parent);
  curve.material = ink; curve.material.side = THREE.DoubleSide;
  const open = mesh(ball(size * 0.72), mat(0x5a1420), 0, mouthY, z - 0.01, parent);
  const tongue = mesh(ball(size * 0.42), mat(0xf07a7a), 0, mouthY - size * 0.3, z + 0.045, parent);
  for (const o of [curve, open, tongue]) o.castShadow = false;
  return (p, t, seed, talk) => {
    const cycle = (t + seed * 1.7) % 3.1; const blink = cycle < 0.13 ? 0.08 + Math.abs(cycle - 0.065) * 10 : 1;
    eyes.forEach((e) => { e.g.scale.y = Math.min(blink, 1) * p.eye; e.p.position.x = p.lx * size * 0.3; e.p.position.y = p.ly * size * 0.34; e.shine.position.x = -size * 0.18 + p.lx * size * 0.3; e.shine.position.y = size * 0.24 + p.ly * size * 0.34; });
    brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * p.brow; b.position.y = y + size * (1.62 + p.lift); });
    const o = Math.max(talk, p.o);
    curve.visible = o < 0.14;
    curve.scale.set(1, -p.smile || 0.02, 1); curve.position.y = mouthY + size * 0.3 * p.smile;
    open.visible = tongue.visible = o >= 0.14;
    open.scale.set(0.75 + 0.35 * Math.max(0, p.smile) + 0.1 * o, 0.18 + 0.95 * o, 0.2);
    tongue.scale.set(1, 0.7 * o, 0.12); tongue.position.y = mouthY - size * 0.36 * o;
  };
}
// Words on a flat piece, `h` high.
export function print(parent, text, h, color, x, y, z) {
  const c = document.createElement('canvas').getContext('2d'), F = '900 160px R'; c.font = F; c.canvas.width = c.measureText(text).width + 40; c.canvas.height = 200; c.font = F; c.fillStyle = color; c.textBaseline = 'middle'; c.fillText(text, 20, 112);
  const tex = new THREE.CanvasTexture(c.canvas); tex.colorSpace = THREE.SRGBColorSpace; const o = mesh(new THREE.PlaneGeometry(h * c.canvas.width / 200, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 }), x, y, z, parent); o.castShadow = false; return o;
}

// The head is an egg; everything on it is placed by angle, so hair and face follow its surface.
const HEAD = new THREE.Vector3(0.61, 0.57, 0.55), MID = new THREE.Vector3(0, 0.5, 0), rad = Math.PI / 180;
const on = (az, el, r = 1) => new THREE.Vector3(Math.sin(az * rad) * Math.cos(el * rad) * HEAD.x, Math.sin(el * rad) * HEAD.y, Math.cos(az * rad) * Math.cos(el * rad) * HEAD.z).multiplyScalar(r).add(MID);
const front = (x, y) => MID.z + HEAD.z * Math.sqrt(Math.max(0, 1 - (x / HEAD.x) ** 2 - ((y - MID.y) / HEAD.y) ** 2));

// One lock of hair: a flat strand along a curve, full in the middle and pointed at the end.
function lock(parent, m, points, w, { tip = 0.08, thick = 0.34, root = 0.55 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points), N = 18, R = 10, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N, p = curve.getPoint(k), T = curve.getTangent(k);
    const n = new THREE.Vector3(p.x, Math.max(0, p.y - MID.y), p.z + 0.02).normalize(); const b = new THREE.Vector3().crossVectors(T, n).normalize(); n.crossVectors(b, T).normalize();
    const s = w * (k < 0.45 ? root + (1 - root) * Math.sin(k / 0.45 * Math.PI / 2) : tip + (1 - tip) * Math.cos((k - 0.45) / 0.55 * Math.PI / 2) ** 0.8);
    for (let j = 0; j < R; j++) { const a = j / R * Math.PI * 2; const v = p.clone().addScaledVector(b, Math.cos(a) * s / 2).addScaledVector(n, Math.sin(a) * s * thick / 2); pos.push(v.x, v.y, v.z); }
    if (i < N) for (let j = 0; j < R; j++) { const a = i * R + j, c = i * R + (j + 1) % R; idx.push(a, a + R, c, c, a + R, c + R); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return mesh(g, m, 0, 0, 0, parent);
}
export const strand = (parent, m, az0, el0, az1, el1, w, r = 1.09, o) => lock(parent, m, [0, 0.33, 0.66, 1].map((k) => on(az0 + (az1 - az0) * k ** 0.8, el0 + (el1 - el0) * k, r + 0.05 * Math.sin(k * Math.PI))), w, o);
function cap(parent, m, tilt, reach = 0.52) { const c = mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI * reach), m, 0, MID.y, 0, parent); c.material.side = THREE.DoubleSide; c.scale.copy(HEAD).multiplyScalar(1.07); c.rotation.x = -tilt; }

// Hair in one piece: a smooth shell from the crown down to `line(az)`, in soft locks that end in tips. cuts: where one lock
// ends and the next begins (degrees round the head); sweep(az): how far a lock is combed round by its tip; r, full: how far it stands off the head.
function shell(parent, m, { line, cuts, sweep = () => 0, r = 0.1, full = 0.07, tip = 6, groove = 0.03, body = () => 1, sharp = 0.8 }) {
  const A = 360, K = 44, pos = [], idx = [], wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180;
  for (let i = 0; i <= A; i++) {
    const a = -180 + i, n = cuts.findIndex((c, q) => a >= c && a < (cuts[q + 1] ?? 181)), x = cuts[n], y = cuts[n + 1] ?? 180, u = Math.min(1, (a - x) / (y - x)), ridge = Math.sin(u * Math.PI), end = line(a) - tip * (ridge ** sharp - 0.5) * Math.min(1.35, (y - x) / 17);
    for (let k = 0; k <= K; k++) {
      const q = k / K, el = 90 - (90 - end) * q, edge = q > 0.84 ? Math.sqrt(Math.max(0, 1 - ((q - 0.84) / 0.16) ** 2)) : 1, thick = (r + full * Math.sin(Math.min(1, q * 1.25) * Math.PI) - groove * (1 - ridge ** 0.6) * Math.min(1, q * q * 2.4)) * edge * (1 + (body(a) - 1) * Math.min(1, q * 1.5));
      const v = on(wrap(a + sweep(a) * q ** 1.4), el, 0.995 + thick); pos.push(v.x, v.y, v.z);
      if (i < A && k < K) { const o = i * (K + 1) + k; idx.push(o, o + 1, o + K + 1, o + 1, o + K + 2, o + K + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The seam at the back is one line of points twice: the same normal on both.
  const N = g.attributes.normal; for (let k = 0; k <= K; k++) { const e = A * (K + 1) + k, v = new THREE.Vector3().fromBufferAttribute(N, k).add(new THREE.Vector3().fromBufferAttribute(N, e)).normalize(); N.setXYZ(k, v.x, v.y, v.z); N.setXYZ(e, v.x, v.y, v.z); }
  const o = mesh(g, m, 0, 0, 0, parent); o.material = m.clone(); o.material.side = THREE.DoubleSide; o.material.roughness = 0.6; return o;
}
const between = (keys) => (a) => { const x = Math.abs(a); let i = keys.findIndex((k) => x < k[0]); if (i < 0) return keys.at(-1)[1]; if (!i) return keys[0][1]; const [p, P] = keys[i - 1], [q, Q] = keys[i], k = (x - p) / (q - p); return P + (Q - P) * k * k * (3 - 2 * k); };
const HAIR = {
  // Parted in the middle, swept to both sides.
  curtain(p, m) {
    cap(p, m, 0.62);
    for (const s of [-1, 1]) {
      [[4, 78, 34, 24, .34], [6, 74, 52, 12, .34], [14, 76, 68, 2, .34], [30, 74, 88, -6, .34], [60, 70, 112, -14, .36], [100, 66, 140, -22, .38]].forEach(([a, e, b, f, w]) => strand(p, m, s * a, e, s * b, f, w, 1.1));
      strand(p, m, s * 150, 64, s * 168, -30, .42, 1.08);
    }
    strand(p, m, -2, 74, -27, 13, .2, 1.13, { tip: .1 }); strand(p, m, 8, 74, 25, 17, .19, 1.13, { tip: .1 }); strand(p, m, -8, 74, -42, 8, .22, 1.13);
  },
  // Long and straight, light fringe.
  long(p, m) {
    cap(p, m, 0.55);
    [-44, -31, -18, -6, 6, 18, 31, 44].forEach((a, i) => strand(p, m, a * 0.7, 76, a * 1.02, 21 - (i % 2) * 5, .19, 1.09, { tip: .3 }));
    for (const s of [-1, 1]) {
      lock(p, m, [on(s * 30, 72, 1.08), on(s * 66, 22, 1.13), new THREE.Vector3(s * .6, .22, .22), new THREE.Vector3(s * .55, -.34, .3)], .24, { tip: .35 });
      for (const [a, w, z] of [[88, .36, .02], [118, .4, -.2], [150, .44, -.36]]) lock(p, m, [on(s * a, 74, 1.06), on(s * a, 16, 1.14), new THREE.Vector3(Math.sin(a * rad) * s * .66, .1, z * 1.15 - .04), new THREE.Vector3(Math.sin(a * rad) * s * .62, -.62, z * 1.2 - .04)], w, { tip: .5 });
    }
    lock(p, m, [on(180, 74, 1.06), on(180, 16, 1.14), new THREE.Vector3(0, .1, -.6), new THREE.Vector3(0, -.64, -.56)], .5, { tip: .6 });
  },
  // Full on top and pushed forward, short at the sides.
  textured(p, m) {
    cap(p, m, 0.5);
    [[-52, -62, 14], [-34, -46, 22], [-20, -26, 19], [-6, -16, 27], [8, 4, 18], [22, 20, 26], [36, 38, 19], [54, 58, 15]].forEach(([a, b, f]) => strand(p, m, a - 16, 74, b, f, .27, 1.12));
    [[-38, -30, 34], [-14, -2, 38], [12, 26, 36], [38, 54, 32], [-62, -84, 26], [64, 86, 24]].forEach(([a, b, f]) => strand(p, m, a, 80, b, f, .3, 1.17, { thick: .42, tip: .04 }));
    for (const s of [-1, 1]) { strand(p, m, s * 70, 60, s * 82, -4, .26, 1.07); strand(p, m, s * 100, 60, s * 112, -14, .34, 1.06); strand(p, m, s * 140, 60, s * 150, -24, .4, 1.06); }
  },
  // Chin-length bob, side fringe held by a clip.
  bob(p, m) {
    cap(p, m, 0.55);
    [[-26, -52, 14], [-20, -36, 20], [-16, -18, 24], [-14, 2, 27], [-12, 22, 26], [-8, 40, 20]].forEach(([a, b, f]) => strand(p, m, a, 78, b, f, .25, 1.1, { tip: .2 }));
    for (const s of [-1, 1]) for (const [a, w] of [[62, .3], [88, .38], [116, .42], [148, .44]]) lock(p, m, [on(s * a * .8, 74, 1.06), on(s * a, 24, 1.15), on(s * a, -16, 1.2), on(s * a * .97, -52, 1.12)], w, { tip: .5 });
    lock(p, m, [on(180, 74, 1.06), on(180, 20, 1.14), on(180, -20, 1.18), on(180, -52, 1.1)], .5, { tip: .6 });
    const c = mesh(box(.2, .055, .05, .02), 0xffcf3f, 0, 0, 0, p); c.position.copy(on(47, 33, 1.2)); c.rotation.set(-.4, .75, -.6);
  },
  // A light, uneven fringe, short at the sides.
  neat(p, m) {
    const side = between([[0, 1], [48, 1], [80, .55], [115, .6], [150, .85], [180, .9]]);
    shell(p, m, { line: (a) => (Math.abs(a) < 62 ? 19 + 4 * Math.sin(a / 13) - (Math.abs(a) > 42 ? (Math.abs(a) - 42) * .7 : 0) : between([[62, 5], [72, -3], [84, 7], [104, 3], [124, -20], [180, -26]])(a)),
      cuts: [-180, -152, -126, -102, -84, -66, -44, -31, -12, -1, 19, 31, 47, 66, 82, 100, 124, 152], sweep: (a) => (Math.abs(a) < 75 ? -16 * Math.cos(a / 75 * Math.PI / 2) : 0), r: .1, full: .13, tip: 13, groove: .035, body: side, sharp: 1.2 });
  },
  // Off the forehead, with one lock curling back in like a comma.
  comma(p, m) {
    cap(p, m, 0.78);
    [[-24, -66, 20, .34], [-26, -92, 6, .36], [-28, -122, -8, .4]].forEach(([a, b, f, w]) => strand(p, m, a, 66, b, f, w, 1.1));
    [[-20, 30, 44, .36, 1.26], [-18, 48, 30, .36, 1.22], [-14, 70, 16, .36, 1.17], [-4, 96, 2, .38, 1.12], [20, 126, -12, .4, 1.1]].forEach(([a, b, f, w, r]) => strand(p, m, a, 62, b, f, w, r));
    for (const s of [-1, 1]) strand(p, m, s * 150, 62, s * 162, -26, .44, 1.07); strand(p, m, 180, 70, 180, -26, .44, 1.07);
    lock(p, m, [on(-24, 58, 1.14), on(-14, 48, 1.3), on(4, 32, 1.24), on(17, 23, 1.13), on(10, 17, 1.09)], .19, { tip: .06, thick: .5 });
  },
  // A beanie with a light fringe under it.
  beanie(p, m) {
    [[-46, -56, 4], [-30, -36, 12], [-14, -20, 4], [2, -4, 13], [18, 16, 5], [33, 36, 13], [48, 56, 3]].forEach(([a, b, f]) => strand(p, m, a, 50, b, f, .25, 1.09, { tip: .12 }));
    for (const s of [-1, 1]) for (const a of [78, 104, 134]) strand(p, m, s * a, 40, s * (a + 6), -22, .36, 1.08, { tip: .2 });
    const wool = mat(0x2f8f86, { roughness: 0.95 }), hat = group(p, 0, MID.y + .16, -.04); hat.rotation.x = -.2;
    const crown = mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), wool, 0, 0, 0, hat); crown.scale.set(.735, .66, .69);
    const cuff = mesh(new THREE.TorusGeometry(.7, .1, 12, 60), wool, 0, .02, 0, hat); cuff.rotation.x = Math.PI / 2; cuff.scale.set(1, .94, 1.35);
    for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, r = mesh(pill(.018, .17), wool, Math.sin(a) * .795, .02, Math.cos(a) * .75, hat); r.castShadow = false; }
    mesh(box(.17, .13, .03, .02), 0xfff1dc, .2, .02, .755, hat).rotation.y = .26;
  },
  // Short all round, up at the front, with a sweatband.
  crop(p, m) {
    cap(p, m, 0.66, 0.47);
    for (let i = 0; i < 26; i++) { const a = -62 + (i % 9) * 15.5 + (i % 2) * 6, e = 50 + Math.floor(i / 9) * 14; lock(p, m, [on(a, e, 1.0), on(a * .96, e + 7, 1.17), on(a * .9, e + 16, 1.27)], .2, { tip: .05, thick: .7 }); }
    for (const s of [-1, 1]) for (const [a, f] of [[80, 4], [108, -6], [140, -14], [168, -18]]) strand(p, m, s * a, 58, s * (a + 3), f, .36, 1.04, { tip: .5 });
    const band = mesh(new THREE.TorusGeometry(1, .1, 10, 60), mat(0xffffff, { roughness: 0.9 }), 0, MID.y + .33, -.03, p); band.scale.set(.53, .5, .8); band.rotation.x = Math.PI / 2 - .2;
  },
};

function humanFace(head, brow, { lashes, tired }) {
  const ink = mat(0x1a1214, { roughness: 0.35 }), eyes = [-1, 1].map((s) => {
    const x = s * 0.225, y = 0.455, g = group(head, x, y, front(x, y) - 0.012); g.rotation.y = s * 0.3;
    const white = mesh(ball(1), mat(0xffffff, { roughness: 0.4 }), 0, 0, 0, g); white.scale.set(0.125, 0.152, 0.035);
    const iris = group(g); const dark = mesh(ball(1), ink, 0, 0, 0.014, iris); dark.scale.set(0.092, 0.122, 0.034);
    const warm = mesh(ball(1), mat(0x6b3f2a, { roughness: 0.4 }), 0, -0.045, 0.026, iris); warm.scale.set(0.062, 0.058, 0.026);
    const pupil = mesh(ball(1), ink, 0, -0.01, 0.034, iris); pupil.scale.set(0.045, 0.06, 0.022);
    const lit = new THREE.MeshBasicMaterial({ color: 0xffffff }); mesh(ball(0.032), lit, -0.03, 0.055, 0.045, iris).scale.z = 0.4; mesh(ball(0.015), lit, 0.035, -0.05, 0.05, iris).scale.z = 0.4;
    const lid = mesh(new THREE.TorusGeometry(0.128, lashes ? 0.02 : 0.014, 8, 24, Math.PI * 0.86), ink, 0, 0.018, 0.012, g); lid.rotation.z = Math.PI * 0.07; lid.scale.set(1, 1.1, 1);
    if (lashes) { const l = mesh(pill(0.012, 0.05), ink, s * 0.135, 0.075, 0.01, g); l.rotation.z = -s * 0.95; }
    g.traverse((o) => { o.castShadow = false; }); return { g, iris };
  });
  if (tired) for (const s of [-1, 1]) for (const k of [0, 1]) { const b = mesh(new THREE.TorusGeometry(0.115 + k * 0.03, 0.009, 6, 20, Math.PI * 0.6), mat(0x9a7a9c), s * 0.225, 0.415 - k * 0.012, front(0.225, 0.3) - 0.01, head); b.rotation.set(0.2, s * 0.3, Math.PI * 1.2); b.castShadow = false; }
  const brows = [-1, 1].map((s) => { const b = mesh(pill(0.017, 0.13), brow, s * 0.225, 0.7, front(s * 0.225, 0.7) + 0.075, head); b.castShadow = false; return b; });
  mesh(ball(0.036), mat(0xf3b896), 0, 0.345, front(0, 0.345), head).castShadow = false;
  const blush = new THREE.MeshBasicMaterial({ color: 0xff8f86, transparent: true, opacity: 0.42 });
  for (const s of [-1, 1]) { const b = mesh(ball(1), blush, s * 0.375, 0.31, front(s * 0.375, 0.31) - 0.004, head); b.scale.set(0.075, 0.045, 0.012); b.rotation.y = s * 0.75; b.castShadow = b.receiveShadow = false; }
  const my = 0.2, mz = front(0, my) + 0.006, curve = mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 20, Math.PI), ink, 0, my, mz, head); ink.side = THREE.DoubleSide;
  const open = mesh(ball(0.1), mat(0x6b1a26), 0, my, mz - 0.012, head), tongue = mesh(ball(0.06), mat(0xf58a8a), 0, my, mz + 0.01, head);
  for (const o of [curve, open, tongue]) o.castShadow = false;
  return (p, t, seed, talk) => {
    const c = (t + seed * 1.7) % 3.1, blink = c < 0.13 ? 0.08 + Math.abs(c - 0.065) * 10 : 1, eye = p.eye * (tired ? 0.72 : 1);
    eyes.forEach((e) => { e.g.scale.set(1 + (p.eye - 1) * 0.3, Math.min(blink, 1) * eye, 1); e.iris.position.set(p.lx * 0.034, p.ly * 0.03, 0); e.iris.scale.setScalar(p.eye > 1.1 ? 0.84 : 1); });
    brows.forEach((b, i) => { b.rotation.z = Math.PI / 2 + (i ? 1 : -1) * p.brow; b.position.y = 0.675 + 0.1 * p.lift; });
    const o = Math.max(talk, p.o); curve.visible = o < 0.14; curve.scale.set(1, -p.smile || 0.02, 1); curve.position.y = my + 0.035 * p.smile;
    open.visible = tongue.visible = o >= 0.14; open.scale.set(0.75 + 0.35 * Math.max(0, p.smile) + 0.1 * o, 0.18 + 0.95 * o, 0.2); tongue.scale.set(1, 0.7 * o, 0.2); tongue.position.y = my - 0.05 * o;
  };
}

// key: [name, hair, hair colour, outfit]
export const CAST = {
  kai: { name: 'Kai', hair: 'curtain', tone: 0x17151b, wear: 'hoodie' }, mina: { name: 'Mina', hair: 'long', tone: 0x1a1519, wear: 'varsity', lashes: true },
  jun: { name: 'Jun', hair: 'textured', tone: 0x211a1c, wear: 'knit', glasses: true }, yuna: { name: 'Yuna', hair: 'bob', tone: 0x181419, wear: 'overalls', lashes: true },
  ren: { name: 'Ren', hair: 'neat', tone: 0x17151b, wear: 'night', tired: true }, haru: { name: 'Haru', hair: 'beanie', tone: 0x4a2c1e, brow: 0x2a1c17, wear: 'puffer' },
  minho: { name: 'Minho', hair: 'comma', tone: 0x1b1719, wear: 'blazer' }, dae: { name: 'Dae', hair: 'crop', tone: 0x1a1618, wear: 'jersey' },
};
export function student(scene, who) {
  const C = CAST[who], g = group(scene, -0.95), lean = group(g), S = { g, lean };
  const W = { hoodie: { top: 0xfff1dc, sleeve: 0xfff1dc, leg: 0x3a4152, shoe: 0xff6b4a }, varsity: { top: 0x2f4a9c, sleeve: 0xfff1dc, leg: 0x2a2b38, shoe: 0xffffff }, knit: { top: 0x3f9b6b, sleeve: 0x3f9b6b, leg: 0xc9a675, shoe: 0xffffff }, overalls: { top: 0xffc73a, sleeve: 0xffc73a, leg: 0x4a78b8, shoe: 0xff6b4a },
    night: { top: 0x566080, sleeve: 0x566080, leg: 0x8b90a0, shoe: 0xf2879a }, puffer: { top: 0xfff1dc, sleeve: 0xfff1dc, leg: 0x6b7350, shoe: 0xffffff }, blazer: { top: 0x2b3f7a, sleeve: 0x2b3f7a, leg: 0x9aa0ae, shoe: 0x4a2c22 }, jersey: { top: 0xe0392f, sleeve: 0xffdfc4, leg: 0xffdfc4, shoe: 0xffcf3f } }[C.wear];
  const skin = mat(0xffdfc4), top = mat(W.top), sleeve = mat(W.sleeve), leg = mat(W.leg), shoe = mat(W.shoe), white = mat(0xffffff), hair = mat(C.tone, { roughness: 0.42 });
  S.legs = [-1, 1].map((s) => { const l = group(lean, s * 0.19, 0.62); mesh(pill(0.15, 0.34), C.wear === 'varsity' ? skin : leg, 0, -0.24, 0, l); if (C.wear === 'varsity') mesh(new THREE.CylinderGeometry(0.155, 0.15, 0.2, 18), white, 0, -0.36, 0, l); mesh(box(0.29, 0.17, 0.45, 0.085), shoe, 0, -0.5, 0.07, l); mesh(box(0.31, 0.06, 0.47, 0.03), white, 0, -0.58, 0.07, l); return l; });
  S.body = group(lean, 0, 0.6);
  const trunk = mesh(new THREE.LatheGeometry([[0, 0], [.36, 0], [.42, .06], [.43, .3], [.4, .62], [.3, .84], [.16, .94], [0, .95]].map(([x, y]) => new THREE.Vector2(x, y)), 36), top, 0, 0, 0, S.body); trunk.scale.z = 0.76;
  const b = S.body, ring = (r, w, m, y, z = 1) => { const o = mesh(new THREE.TorusGeometry(r, w, 10, 32), m, 0, y, 0, b); o.rotation.x = Math.PI / 2; o.scale.y = z; return o; };
  if (C.wear === 'hoodie') {
    ring(0.27, 0.1, top, 0.9, 0.9); mesh(box(0.46, 0.22, 0.08, 0.05), 0xf0dcc0, 0, 0.2, 0.31, b); for (const s of [-1, 1]) mesh(pill(0.016, 0.17), 0xff6b4a, s * 0.09, 0.62, 0.32, b).rotation.x = -0.1;
    const phones = mat(0xff6b4a, { roughness: 0.4 }), h = ring(0.36, 0.04, phones, 0.96, 0.95); h.rotation.x = Math.PI / 2 - 0.3; for (const s of [-1, 1]) { const c = mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.09, 24), phones, s * 0.2, 0.8, 0.32, b); c.rotation.set(Math.PI / 2 - 0.15, 0, -s * 0.25); const pad = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), 0xffffff, 0, 0.05, 0, c); pad.castShadow = false; }
  } else if (C.wear === 'varsity') {
    ring(0.21, 0.055, white, 0.92, 0.9); ring(0.415, 0.045, white, 0.08, 0.77); mesh(box(0.03, 0.75, 0.03, 0.01), white, 0, 0.45, 0.325, b); for (const y of [.25, .42, .59]) mesh(ball(0.026), 0xffcf3f, 0.05, y, 0.335, b);
    const skirt = mesh(new THREE.CylinderGeometry(0.4, 0.52, 0.3, 14, 1), mat(0xe8506a, { flatShading: true }), 0, -0.02, 0, b); skirt.scale.z = 0.8;
    const patch = mesh(new THREE.TorusGeometry(0.055, 0.022, 8, 20), 0xffcf3f, -0.2, 0.56, 0.29, b); patch.rotation.y = -0.35;
  } else if (C.wear === 'knit') {
    ring(0.22, 0.07, top, 0.91, 0.9); for (const [y, r] of [[.24, .432], [.4, .424], [.56, .41]]) ring(r, 0.03, mat(0xfff1dc), y, 0.77);
    for (const s of [-1, 1]) { const c = mesh(box(0.2, 0.05, 0.16, 0.02), white, s * 0.12, 0.93, 0.21, b); c.rotation.set(0.6, 0, -s * 0.35); }
  } else if (C.wear === 'night') { // hood, strings, slippers, and a can of something in one hand
    ring(0.3, 0.13, top, 0.93, 0.95).rotation.x = Math.PI / 2 + 0.16; mesh(box(0.5, 0.24, 0.08, 0.05), 0x424a66, 0, 0.2, 0.31, b); for (const s of [-1, 1]) mesh(pill(0.016, 0.2), 0xffffff, s * 0.1, 0.6, 0.325, b).rotation.x = -0.1;
    print(b, 'z z z', 0.15, '#cdd4ea', 0, 0.43, 0.335);
  } else if (C.wear === 'puffer') {
    const down = mat(0xff7a3d, { roughness: 0.45 }); for (const [y, r] of [[.1, .37], [.28, .375], [.46, .36], [.63, .32]]) ring(r, 0.1, down, y, 0.78); ring(0.25, 0.095, down, 0.86, 0.9); mesh(box(0.05, 0.8, 0.05, 0.02), 0x22252e, 0, 0.42, 0.385, b);
  } else if (C.wear === 'blazer') {
    const shirt = mesh(new THREE.ConeGeometry(0.2, 0.56, 3), white, 0, 0.66, 0.235, b); shirt.rotation.set(Math.PI - 0.22, 0, 0); shirt.scale.z = 0.35; mesh(box(0.09, 0.4, 0.03, 0.02), 0xd8362f, 0, 0.64, 0.325, b).rotation.x = -0.24; mesh(box(0.1, 0.08, 0.06, 0.02), 0xd8362f, 0, 0.86, 0.27, b);
    for (const s of [-1, 1]) { const l = mesh(box(0.13, 0.46, 0.05, 0.02), 0x1c2a55, s * 0.13, 0.66, 0.275, b); l.rotation.set(-0.26, s * 0.2, s * 0.34); const c = mesh(box(0.17, 0.06, 0.14, 0.02), white, s * 0.12, 0.93, 0.21, b); c.rotation.set(0.6, 0, -s * 0.35); }
    for (const y of [.18, .32]) mesh(ball(0.028), 0xffcf3f, 0, y, 0.34, b); mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20), 0xffcf3f, 0.27, 0.56, 0.27, b).rotation.set(Math.PI / 2, 0, -0.5);
  } else if (C.wear === 'jersey') {
    ring(0.2, 0.045, white, 0.92, 0.9); ring(0.42, 0.03, white, 0.07, 0.77); print(b, '7', 0.46, '#ffffff', 0, 0.46, 0.335); for (const s of [-1, 1]) { const o = mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 24), white, s * 0.345, 0.74, 0, b); o.rotation.y = Math.PI / 2 - s * 0.35; }
    S.legs.forEach((l) => { mesh(new THREE.CylinderGeometry(0.185, 0.215, 0.32, 24), top, 0, -0.1, 0, l); mesh(new THREE.CylinderGeometry(0.217, 0.219, 0.035, 24), white, 0, -0.25, 0, l); mesh(new THREE.CylinderGeometry(0.152, 0.15, 0.12, 18), white, 0, -0.41, 0, l); });
  } else {
    ring(0.2, 0.05, top, 0.92, 0.9); const den = mat(W.leg); const hips = mesh(new THREE.CylinderGeometry(0.435, 0.41, 0.36, 36), den, 0, 0.15, 0, b); hips.scale.z = 0.79; mesh(box(0.46, 0.36, 0.08, 0.05), den, 0, 0.46, 0.305, b); mesh(box(0.24, 0.17, 0.05, 0.03), 0x3b659f, 0, 0.45, 0.35, b);
    for (const s of [-1, 1]) { const o = mesh(box(0.085, 0.42, 0.05, 0.02), den, s * 0.2, 0.75, 0.25, b); o.rotation.x = -0.42; mesh(ball(0.036), 0xffe08a, s * 0.19, 0.6, 0.34, b); }
  }
  S.arms = [-1, 1].map((s) => { const a = group(b, s * 0.37, 0.74); mesh(pill(0.115, C.wear === 'overalls' ? 0.14 : 0.42), sleeve, 0, C.wear === 'overalls' ? -0.1 : -0.25, 0, a); if (C.wear === 'overalls') mesh(pill(0.085, 0.36), skin, 0, -0.3, 0, a); if (C.wear !== 'overalls') { const c = mesh(new THREE.TorusGeometry(0.095, 0.035, 8, 20), C.wear === 'varsity' ? mat(0x2f4a9c) : C.wear === 'jersey' ? white : sleeve, 0, -0.5, 0, a); c.rotation.x = Math.PI / 2; } mesh(ball(0.125), skin, 0, -0.6, 0, a);
    return a; });
  S.head = group(b, 0, 0.92);
  const skull = mesh(ball(1, 48), skin, 0, MID.y, 0, S.head); skull.scale.copy(HEAD);
  for (const s of [-1, 1]) { const e = mesh(ball(0.105), skin, s * 0.6, 0.42, -0.02, S.head); e.scale.set(0.6, 1, 0.8); }
  S.hair = group(S.head); HAIR[C.hair](S.hair, hair);
  S.face = humanFace(S.head, C.brow ? mat(C.brow) : hair, C);
  if (C.glasses) for (const s of [-1, 1]) { const f = mat(0x2a2320, { roughness: 0.35 }); const r = mesh(new THREE.TorusGeometry(0.185, 0.016, 8, 36), f, s * 0.225, 0.445, front(0.225, 0.445) + 0.05, S.head); r.rotation.y = s * 0.24; if (s > 0) mesh(box(0.1, 0.022, 0.022, 0.01), f, 0, 0.47, front(0, 0.47) + 0.055, S.head); const a = mesh(box(0.02, 0.02, 0.46, 0.01), f, s * 0.53, 0.47, 0.2, S.head); a.rotation.y = -s * 0.42; }
  S.helmet = group(S.head, 0, 0.55);
  const shell = mesh(new THREE.SphereGeometry(0.76, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffcf3f, { side: THREE.DoubleSide, roughness: 0.35 }), 0, 0.1, -0.04, S.helmet); shell.scale.set(1, 0.95, 0.95);
  mesh(new THREE.TorusGeometry(0.75, 0.05, 8, 30), mat(0x14201f), 0, 0.1, -0.04, S.helmet).rotation.x = Math.PI / 2;
  S.helmet.visible = false;
  return S;
}
