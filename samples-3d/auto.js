import { THREE, V, paint, metal, box, rod, ball, C } from './kit.js';
import { poseAt, partOrder, duration } from '../src/engines/rig.js';
// any model as lessons have them today (boxes, rods and balls), only drawn the new way: the part's own tone, rounded, in the new light
const TONE = { ink: C.navy, metal: C.steel, wood: C.copper, skin: '#f0c3a2', accent: C.red, paper: C.cream, blue: C.blue, green: C.green };
export function auto() {
  const lesson = window.__PARAMS__.lesson, b = lesson.blocks.find((x) => x.type === 'rig'), model = new THREE.Group(), joints = new Map(), big = Math.max(...b.parts.flatMap((p) => p.size)); let root;
  for (const p of partOrder(b)) { const g = new THREE.Group(); g.position.fromArray(p.at ?? [0, 0, 0]); const mat = p.tone === 'metal' ? metal(C.steel) : paint(TONE[p.tone ?? 'metal'], { rough: 0.42, coat: 0.45 }); let m; const [x, y, z] = p.size;
    if (p.shape === 'box') m = box(x, y, z, mat, 0.12 * Math.min(x, y, z)); else if (p.shape === 'cylinder') { m = rod(x / 2, y, mat, undefined, Math.min(0.12 * x, 0.12 * y)); m.scale.z = z / x; } else { m = ball(0.5, mat); m.scale.set(x, y, z); }
    m.position.fromArray(p.offset ?? [0, 0, 0]); g.add(m); g.userData = { p, base: g.position.clone() }; (p.parent ? joints.get(p.parent) : model).add(g); if (!p.parent) root = g; joints.set(p.id, g); }
  const AX = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) }; const T = duration(b); const pose = (t) => { const f = poseAt(b, t); for (const [id, g] of joints) if (g.userData.p.parent) g.quaternion.setFromAxisAngle(AX[g.userData.p.axis], (f.joints[id] ?? 0) * Math.PI / 180); root.position.copy(root.userData.base).add(V(...f.move)); root.rotation.set(...f.turn.map((d) => d * Math.PI / 180)); };
  const all = new THREE.Box3(); for (let i = 0; i <= 20; i++) { pose(T * i / 20); model.updateMatrixWorld(true); all.union(new THREE.Box3().setFromObject(model)); } const mid = all.getCenter(V()), size = all.getSize(V()), R = size.length() / 2; pose(0);
  return { model, floor: all.min.y - 0.06 * size.y, view: { yaw: 0.5, pitch: 0.42, dist: R * 3.75, look: mid.setY(mid.y - 0.04 * R), reach: R * 1.1 }, pose, names: () => [] };
}
