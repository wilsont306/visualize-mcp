// A student who can bend: hips, knees and elbows, a skateboard, and a kickflip as a function of the time. The reel's own
// scene and the two clips on the lesson page (clip.html) are both drawn with it.
import * as THREE from 'three';
import { mat, mesh, box, ball, pill, group, student, strand, CAST } from './cast.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), rad = Math.PI / 180;
export const THIGH = 0.6, SHIN = 0.6;
const LEG = { knit: 0xc9a675, hoodie: 0x3a4152, night: 0x8b90a0 }, SHOE = { knit: 0xffffff, hoodie: 0xff6b4a, night: 0xf2879a }, SLEEVE = { knit: 0x3f9b6b, hoodie: 0xfff1dc, night: 0x566080 }; // for each `wear` in cast.js that skates

// A rounded limb between two points.
function limb(parent, r, m) { const o = mesh(pill(r, 1), m, 0, 0, 0, parent); o.geometry.scale(1, 1 / (1 + 2 * r), 1); return (a, b) => { const d = b.clone().sub(a), n = d.length(); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); o.scale.y = n + r * 1.2; }; }

export function skater(scene, who, { wear = CAST[who].wear, head = 0.78, helmet = 0xffcf3f } = {}) {
  const S = student(scene, who); [...S.legs, ...S.arms].forEach((o) => o.removeFromParent());
  const skin = mat(0xffdfc4), leg = mat(LEG[wear]), sleeve = mat(SLEEVE[wear]), pad = mat(0x23262f, { roughness: 0.5 });
  S.head.scale.setScalar(head); S.head.position.y = wear === 'night' ? 1.02 : 0.9; // over the hood
  S.trunk = S.body; S.body.scale.set(0.84, 1, 0.84);
  S.helmet.visible = true; S.helmet.position.y = 0.62; S.helmet.children[0].material.color.set(helmet); S.hair.scale.set(0.9, 0.72, 0.9);
  if (wear === 'night') { // what shows of messy hair under a helmet
    const hair = mat(CAST[who].tone, { roughness: 0.42 }); S.hair.visible = false; for (const [a, b, f, w] of [[-52, -60, 8, .24], [-34, -42, 16, .24], [-14, -20, 11, .24], [6, 0, 18, .24], [26, 22, 12, .24], [46, 50, 9, .24], [-78, -80, -14, .34], [78, 80, -14, .34], [-108, -108, -22, .4], [108, 108, -22, .4], [-145, -145, -24, .5], [145, 145, -24, .5], [180, 180, -24, .5]]) strand(S.head, hair, a, 46, b, f, w, 1.05, { tip: .12 });
  }
  const pants = [0, 1].map(() => ({ thigh: limb(S.lean, 0.165, leg), shin: limb(S.lean, 0.135, leg), knee: mesh(ball(0.165), leg, 0, 0, 0, S.lean), pad: mesh(box(0.25, 0.26, 0.16, 0.07), pad, 0, 0, 0, S.lean),
    foot: (() => { const f = group(S.lean); mesh(box(0.25, 0.16, 0.44, 0.075), mat(SHOE[wear]), 0, -0.02, 0.07, f); mesh(box(0.27, 0.06, 0.46, 0.03), mat(0xffffff), 0, -0.1, 0.07, f); return f; })() }));
  const hips = mesh(ball(0.33), leg, 0, 0, 0, S.lean); hips.scale.set(1, 0.72, 0.84);
  const arm = [0, 1].map(() => ({ up: limb(S.lean, 0.105, sleeve), low: limb(S.lean, 0.092, sleeve), elbow: mesh(ball(0.108), sleeve, 0, 0, 0, S.lean), hand: mesh(ball(0.115), skin, 0, 0, 0, S.lean) }));
  S.arms = [new THREE.Object3D(), new THREE.Object3D()]; S.legs = []; // read by the stage's own poses
  // p: hip [x,y,z], feet [[x,y,z],[x,y,z]] (the ankles), pitch, roll and twist of the trunk, and for each arm how far it is
  // raised, how far it reaches forward and how far the elbow bends (all in degrees). pole: which way the knees point.
  // Gives the bend of each knee.
  S.pose = (p) => {
    const hip = V(...p.hip), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler((p.pitch ?? 0) * rad, (p.twist ?? 0) * rad, (p.roll ?? 0) * rad, 'YXZ'));
    S.body.position.copy(hip); S.body.quaternion.copy(spin); hips.position.copy(hip).add(V(0, 0.02, 0));
    S.bend = pants.map((l, i) => {
      const s = i ? 1 : -1, a = hip.clone().add(V(s * 0.17, 0, 0)), b = V(...p.feet[i]), d = b.clone().sub(a), far = Math.min(d.length(), THIGH + SHIN - 0.004); d.normalize();
      const along = (THIGH ** 2 - SHIN ** 2 + far ** 2) / (2 * far), up = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2)), pole = p.pole ? V(s * p.pole[0], p.pole[1], p.pole[2]) : V(s * 0.35, 0, 1); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const knee = a.clone().addScaledVector(d, along).addScaledVector(pole, up), foot = a.clone().addScaledVector(d, far);
      l.thigh(a, knee); l.shin(knee, foot); l.knee.position.copy(knee); l.pad.position.copy(knee).addScaledVector(pole, 0.1); l.pad.quaternion.setFromUnitVectors(V(0, 0, 1), pole); l.foot.position.copy(foot); l.foot.rotation.set(p.toes?.[i] ?? 0, s * 0.12, p.tilt ?? 0);
      return 180 - a.clone().sub(knee).angleTo(foot.clone().sub(knee)) / rad;
    });
    arm.forEach((l, i) => {
      const s = i ? 1 : -1, [raise, reach, bend] = p.arms[i].map((x) => x * rad), way = (r, f) => V(s * Math.sin(r) * Math.cos(f), -Math.cos(r) * Math.cos(f), Math.sin(f)).applyQuaternion(spin);
      const a = V(s * 0.33, 0.72, 0).applyQuaternion(spin).add(hip), e = a.clone().addScaledVector(way(raise, reach), 0.36), h = e.clone().addScaledVector(way(raise + bend * 0.75, reach + bend * 0.5), 0.36);
      l.up(a, e); l.low(e, h); l.elbow.position.copy(e); l.hand.position.copy(h);
    });
  };
  return S;
}

export function skateboard(scene) {
  const g = group(scene), wood = mat(0xc79058), grip = mat(0x20292b, { roughness: 0.95 }), coral = mat(0xff6b4a);
  const deck = (w, x, y, r) => { const d = group(g, x, y); d.rotation.z = r; mesh(box(w, 0.06, 0.44, 0.03), wood, 0, 0, 0, d); mesh(box(w - 0.02, 0.022, 0.43, 0.01), grip, 0, 0.036, 0, d); };
  deck(1.2, 0, 0, 0); deck(0.36, 0.73, 0.06, 0.36); deck(0.36, -0.73, 0.06, -0.36);
  for (const x of [-0.42, 0.42]) { mesh(box(0.11, 0.09, 0.36, 0.03), 0xb9c2c9, x, -0.07, 0, g); for (const z of [-0.18, 0.18]) { const w = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.09, 18), coral, x, -0.11, z, g); w.rotation.x = Math.PI / 2; } }
  return g;
}

// ---------- the kickflip
const smooth = (k) => k * k * (3 - 2 * k);
// Values between keys: [[t, value or list], …]
export const keyed = (keys, t) => { let i = keys.findIndex((k) => t < k[0]); if (i < 0) return keys.at(-1)[1]; if (!i) return keys[0][1]; const [a, A] = keys[i - 1], [b, B] = keys[i], k = smooth((t - a) / (b - a)); return Array.isArray(A) ? A.map((x, n) => x + (B[n] - x) * k) : A + (B - A) * k; };
export const RIDE = 0.19, ANKLE = 0.17; // the deck over the ground, the ankle over the deck
export const POP = 0.8, LAND = 1.45;
// How far the knees bend through the move, in degrees. It is the one thing the two attempts do differently.
export const KNEES = {
  pro: [[0, 34], [0.62, 104], [0.74, 104], [0.92, 34], [1.12, 108], [1.32, 70], [1.45, 62], [1.62, 106], [1.85, 100], [2.5, 38]],
  stiff: [[0, 14], [0.62, 34], [0.74, 34], [0.92, 14], [1.12, 40], [1.32, 18], [1.45, 12], [1.62, 16], [1.85, 14], [2.5, 14]],
};
// The pose at t seconds, feet on (or over) the board, the middle of the board at x = 0. air: how high the jump goes.
export function kickflip(t, knees, { air = 0.85 } = {}) {
  const bend = typeof knees === 'number' ? knees : keyed(knees, t), up = t > POP && t < LAND ? 4 * ((t - POP) / (LAND - POP)) * (1 - (t - POP) / (LAND - POP)) : 0, h = up * air;
  const reach = 2 * THIGH * Math.cos(bend * rad / 2), back = 0.34 * Math.sin(bend * rad / 2), y = RIDE + ANKLE + h, wide = 0.4;
  const flip = smooth(Math.min(1, Math.max(0, (t - POP - 0.06) / 0.46))) * 360, pitch = keyed([[POP - 0.06, 0], [POP + 0.05, 26], [POP + 0.26, 6], [LAND - 0.1, 0]], t);
  const arms = keyed([[0, [24, 14, 30]], [0.62, [46, 18, 34]], [0.92, [86, 10, 22]], [1.15, [78, 10, 26]], [1.5, [66, 16, 30]], [2.5, [28, 14, 30]]], t);
  const sx = 0.05 * Math.sin(t * 5);
  return {
    body: { hip: [0.02 + sx * 0.3, y + Math.sqrt(Math.max(0, reach ** 2 - back ** 2 - (wide - 0.17) ** 2)), -back], feet: [[-wide, y + (t > POP && t < POP + 0.3 ? 0.1 * Math.sin((t - POP) / 0.3 * Math.PI) : 0), 0], [wide, y + (t > POP && t < POP + 0.36 ? 0.24 * Math.sin((t - POP) / 0.36 * Math.PI) : 0), 0]], pitch: 8 + bend * 0.27, roll: sx * 30, twist: 8, arms: [arms, arms] },
    board: { y: RIDE + h * 0.93, flip, pitch }, bend, up,
  };
}
