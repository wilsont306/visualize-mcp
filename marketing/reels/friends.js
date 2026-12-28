// The others: whoever is not a student and not Claude. Each has the same parts as a student (`face`, `arms`, `legs`, `lean`), so a scene can move them all alike.
import * as THREE from 'three';
import { mat, mesh, box, ball, pill, group, face, print } from './cast.js';

export const FRIENDS = { page: { name: 'Old Page' }, ping: { name: 'Ping' }, pivot: { name: 'Pivot' }, noodle: { name: 'Noodle' } };

function limbs(S, { legs, arms, y, hand, limb, shoe, long = 0.4 }) {
  S.legs = [-1, 1].map((s) => { const l = group(S.lean, s * legs, 0.62); mesh(pill(0.075, 0.42), limb, 0, -0.26, 0, l); mesh(box(0.27, 0.17, 0.42, 0.085), shoe, 0, -0.52, 0.08, l); return l; });
  S.arms = [-1, 1].map((s) => { const a = group(S.body, s * arms, y, 0.02); mesh(pill(0.065, long), limb, 0, -long / 2 - 0.05, 0, a); mesh(ball(0.125), hand, 0, -long - 0.14, 0, a); return a; });
}
const still = (o) => { o.castShadow = false; return o; };

const MAKE = {
  // A textbook of a great age. Wants to be read from the first page to the last.
  page(S) {
    const cover = mat(0x8f3a32, { roughness: 0.55 }), gold = mat(0xf0c46a, { roughness: 0.4 }), W = 1.42, H = 1.78, b = group(S.body, 0, 0.98); S.cover = b;
    mesh(box(W - 0.1, H - 0.14, 0.44, 0.04), 0xf0e4c8, 0.05, 0, 0, b); for (const z of [-0.25, 0.25]) mesh(box(W, H, 0.08, 0.05), cover, 0, 0, z, b); mesh(box(0.13, H, 0.56, 0.06), cover, -W / 2 + 0.03, 0, 0, b);
    for (let i = 0; i < 7; i++) still(mesh(box(0.01, H - 0.2, 0.012, 0.004), 0xcdbb94, W / 2 - 0.035, 0, -0.16 + i * 0.053, b));
    for (const y of [0.7, -0.7]) still(mesh(box(W - 0.24, 0.03, 0.02, 0.01), gold, 0.03, y, 0.295, b)); print(b, 'CHAPTER 1 OF 48', 0.13, '#f0c46a', 0.03, 0.57, 0.3); print(b, 'VOL. IX', 0.15, '#f0c46a', 0.03, -0.56, 0.3);
    const ribbon = mesh(box(0.13, 0.5, 0.02, 0.01), 0xe8b23a, 0.42, -H / 2 - 0.12, 0.05, b); ribbon.rotation.z = 0.08;
    const white = mat(0xf6f3ea, { roughness: 0.9 }); S.face = face(b, { gap: 0.27, y: 0.2, z: 0.31, size: 0.17, mouthY: -0.24, brow: white });
    for (const s of [-1, 1]) { const r = still(mesh(new THREE.TorusGeometry(0.225, 0.022, 8, 36), gold, s * 0.27, 0.2, 0.39, b)); r.renderOrder = 1; for (const [x, y, k, a] of [[0.12, -0.105, 0.15, 0.2], [0.27, -0.13, 0.12, 0.55], [0.39, -0.2, 0.08, 0.9]]) { const m = mesh(ball(1), white, s * x, y, 0.36, b); m.scale.set(k, 0.075, 0.07); m.rotation.z = -s * a; } }
    still(mesh(box(0.1, 0.025, 0.025, 0.01), gold, 0, 0.21, 0.4, b)); limbs(S, { legs: 0.32, arms: 0.76, y: 1.0, hand: mat(0xf6f3ea), limb: mat(0x3a2a26), shoe: mat(0x2c201d) });
  },
  // A study app. Would like you to come back. Would like you to come back.
  ping(S) {
    const b = group(S.body, 0, 0.86); S.cover = b; mesh(box(1.55, 1.55, 0.5, 0.25), mat(0x7a5cff, { roughness: 0.35 }), 0, 0, 0, b); const pane = still(mesh(box(1.3, 1.3, 0.1, 0.05), mat(0x9179ff, { roughness: 0.35 }), 0, 0, 0.215, b)); pane.scale.set(1, 1, 1);
    S.face = face(b, { gap: 0.3, y: 0.14, z: 0.29, size: 0.23, mouthY: -0.3, brow: mat(0x2d1f73) });
    const badge = group(b, 0.72, 0.72, 0.2); mesh(box(0.72, 0.44, 0.2, 0.1), mat(0xff3b30, { roughness: 0.35, emissive: 0xff3b30, emissiveIntensity: 0.25 }), 0, 0, 0, badge); print(badge, '99+', 0.34, '#ffffff', 0, -0.005, 0.106); badge.rotation.z = 0.1; S.badge = badge;
    limbs(S, { legs: 0.3, arms: 0.8, y: 0.86, hand: mat(0xffffff), limb: mat(0x2d1f73), shoe: mat(0xffffff) });
  },
  // The number quicksort picks. Has let it go to its head.
  pivot(S) {
    const b = group(S.body, 0, 1.02); S.cover = b; mesh(box(1.1, 2.0, 0.72, 0.1), mat(0xff6b35, { roughness: 0.42, emissive: 0xff5a1f, emissiveIntensity: 0.12 }), 0, 0, 0, b);
    print(b, '4', 0.82, '#2a1108', 0, -0.52, 0.366); S.face = face(b, { gap: 0.23, y: 0.42, z: 0.37, size: 0.17, mouthY: 0.08, brow: mat(0x5a1d08) });
    const gold = mat(0xffcf3f, { roughness: 0.28, metalness: 0.35, emissive: 0xffb020, emissiveIntensity: 0.15 }), crown = group(b, 0.06, 1.06, 0.02); crown.rotation.z = -0.1; const band = mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.17, 36, 1, true), gold, 0, 0.03, 0, crown); gold.side = THREE.DoubleSide;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const point = mesh(new THREE.ConeGeometry(0.17, 0.27, 4, 1), gold, Math.sin(a) * 0.35, 0.22, Math.cos(a) * 0.35, crown); point.rotation.y = a; point.scale.z = 0.25; mesh(ball(0.045), 0xffffff, Math.sin(a) * 0.35, 0.37, Math.cos(a) * 0.35, crown); } S.crown = crown;
    limbs(S, { legs: 0.24, arms: 0.58, y: 1.12, hand: mat(0xffffff), limb: mat(0x5a1d08), shoe: mat(0x2a1108) });
  },
  // Your brain, the night before.
  noodle(S) {
    const b = group(S.body, 0, 0.7); S.cover = b; const g = new THREE.SphereGeometry(1, 180, 130), P = g.attributes.position, v = new THREE.Vector3(), sin = Math.sin;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const x = Math.abs(v.x) * 1.1, f = sin(7.5 * x + 2.6 * sin(4.2 * v.y + 1) + 1.3 * sin(5 * v.z)) + 0.55 * sin(8.5 * v.y + 2.4 * sin(4 * v.z + 3 * x)), groove = Math.exp(-((f / 0.34) ** 2)), split = Math.exp(-((v.x / 0.055) ** 2)) * (v.y > -0.25 ? 1 : 0), calm = Math.min(1, Math.max(0, (Math.hypot(v.x / 0.62, (v.y + 0.12) / 0.46) - 0.85) / 0.25)), front = v.z > 0 ? calm : 1; // no folds under the face
      v.multiplyScalar(1 - (0.075 * groove + 0.13 * split) * front); if (v.y < -0.45) v.y = -0.45 + (v.y + 0.45) * 0.4; P.setXYZ(i, v.x * 0.98, v.y * 0.86, v.z * 0.82);
    }
    g.computeVertexNormals(); mesh(g, mat(0xff9fb0, { roughness: 0.5 }), 0, 0.06, 0, b); S.face = face(b, { gap: 0.27, y: 0.03, z: 0.78, size: 0.19, mouthY: -0.27, brow: mat(0xc0566d) });
    const sweat = mat(0x7fd4ff, { roughness: 0.15, emissive: 0x3aa8e0, emissiveIntensity: 0.2 }); for (const [x, y, k] of [[0.86, 0.5, 1], [1.0, 0.22, 0.7]]) { const d = group(b, x, y, 0.45); mesh(ball(0.085 * k), sweat, 0, 0, 0, d); mesh(new THREE.ConeGeometry(0.078 * k, 0.16 * k, 20), sweat, 0, 0.1 * k, 0, d); d.rotation.z = -0.5; }
    limbs(S, { legs: 0.27, arms: 0.88, y: 0.64, hand: mat(0xff9fb0), limb: mat(0xd9738a), shoe: mat(0xffffff), long: 0.32 });
  },
};

export function friend(scene, who) { const g = group(scene), lean = group(g), S = { g, lean, body: group(lean, 0, 0.42) }; MAKE[who](S); S.head = S.cover; return S; }
