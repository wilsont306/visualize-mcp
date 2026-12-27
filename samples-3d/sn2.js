import { THREE, C, V, paint, ball, rod, print, arrow, solid, along, sector, FINE } from './kit.js';
const { PI } = Math;
// the swap at one carbon: hydroxide comes from the left, bromide leaves to the right, and the three others fold over like an umbrella
export function sn2() {
  const model = new THREE.Group(), FLOOR = -4.0; const gloss = (c) => paint(c, { rough: 0.32, coat: 0.7 });
  const M = { C: gloss('#46516d'), side: gloss('#8d9bbb'), H: gloss('#fbfbf9'), O: gloss('#e8604f'), Br: gloss('#b0683c'), bond: gloss('#cfd7e4'), pair: gloss(C.yellow) };
  const lettered = (r, m, text, h, color = '#fff') => { const g = new THREE.Group(); g.add(ball(r, m)); if (text) { const s = print(text, h * 0.87, { color, weight: 700, always: true }); s.userData.r = r; g.add(s); g.userData.sign = s; } return g; };
  const stick = (r, m) => { const g = rod(r, 1, m, { line: FINE }, 0.01); return g; };
  const between = (s, a, b) => { s.position.copy(a).add(b).multiplyScalar(0.5); s.scale.set(1, Math.max(0.01, a.distanceTo(b)), 1); s.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
  const c = lettered(0.8, M.C, 'C', 0.8); model.add(c); const signs = [c];
  // the three that stay: each on an arm that folds
  const arms = []; const arm = (spin, make, len) => { const g = new THREE.Group(); g.rotation.x = spin; const fold = new THREE.Group(); g.add(fold); const s = stick(0.17, M.bond); between(s, V(0, 0, 0), V(0, len, 0)); fold.add(s); const end = make(); end.position.y = len; fold.add(end); model.add(g); arms.push(fold); return end; };
  const h = () => lettered(0.36, M.H, 'H', 0.4, '#1d2433');
  const hyd = arm(0.7, () => { const g = lettered(0.5, M.H, 'H', 0.52, '#1d2433'); signs.push(g); return g; }, 1.75);
  // CH3: a carbon with its three hydrogens; C2H5: two carbons with their five
  const spokes = (parent, dirs, len) => dirs.map((d) => { const p = d.clone().normalize().multiplyScalar(len), s = stick(0.12, M.bond); between(s, V(0, 0, 0), p); const e = ball(0.36, M.H); e.position.copy(p); parent.add(s, e); return e; });
  const around = (axis, n, off = 0, tilt = 70.5) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.clone().normalize()), k = tilt * PI / 180; return Array.from({ length: n }, (_, i) => V(Math.sin(k) * Math.cos(off + i * 2 * PI / 3), Math.cos(k), Math.sin(k) * Math.sin(off + i * 2 * PI / 3)).applyQuaternion(q)); };
  const me = arm(0.7 - 2 * PI / 3, () => { const g = new THREE.Group(), x = lettered(0.62, M.side); g.add(x); spokes(g, around(V(0, 1, 0), 3, 0.5), 1.02); return g; }, 2.0);
  const et = arm(0.7 + 2 * PI / 3, () => { const g = new THREE.Group(), x = lettered(0.62, M.side); g.add(x); const d = around(V(0, 1, 0), 3, 2.5); const next = d[0].clone().multiplyScalar(1.6), s = stick(0.15, M.bond); between(s, V(0, 0, 0), next); const y = lettered(0.62, M.side); y.position.copy(next); g.add(s, y); spokes(g, d.slice(1), 1.02); const far = new THREE.Group(); far.position.copy(next); g.add(far); spokes(far, around(d[0], 3, 0.9), 1.02); return g; }, 2.0);
  // the one that comes and the one that leaves
  const oh = new THREE.Group(), o = lettered(0.86, M.O, 'O', 0.85); oh.add(o); signs.push(o); const oh2 = h(); oh2.position.set(-0.75, 0.95, 0.25); const s2 = stick(0.13, M.bond); between(s2, V(0, 0, 0), oh2.position); oh.add(s2, oh2); signs.push(oh2); model.add(oh);
  const br = lettered(1.18, M.Br, 'Br', 0.98); model.add(br); signs.push(br);
  const coming = stick(0.2, M.pair), leaving = stick(0.2, M.pair); model.add(coming, leaving);
  const dots = [0, 1, 2, 3].map(() => { const b = ball(0.17, M.pair); model.add(b); return b; });
  const push = gloss(C.green), into = arrow(V(0, 0, 0), V(1.5, 0, 0), push, { r: 0.15, head: 0.36, long: 0.55 }), off = arrow(V(0, 0, 0), V(1.5, 0, 0), push, { r: 0.15, head: 0.36, long: 0.55 }); model.add(into, off);
  const K = { fold: [[0, 19.47], [2, 0], [4.5, -12], [7, -19.47]], o: [[0, -5.0], [2, -3.2], [4.5, -2.75], [7, -2.5]], br: [[0, 2.85], [2, 3.5], [4.5, 4.6], [7, 5.7]], bond: [[0, 0], [2, 0.5], [4.5, 0.8], [7, 1]] }; const at = {};
  const lead = V();
  return { model, floor: FLOOR, view: { yaw: 0.34, pitch: 0.27, dist: 20.5, look: V(0.4, -0.7, 0), reach: 6 },
    pose(t, cam) {
      const f = along(K.fold, t) * PI / 180, ox = along(K.o, t), bx = along(K.br, t), made = along(K.bond, t); for (const a of arms) a.rotation.z = f; oh.position.x = ox; br.position.x = bx; model.updateMatrixWorld(true);
      // a bond half made or half broken is a thinner stick; a pair not in a bond is two yellow dots on its atom
      const thick = (s, k, a, b) => { between(s, a, b); s.scale.x = s.scale.z = 0.25 + 0.75 * k; s.visible = k > 0.12; }; thick(coming, made, V(ox, 0, 0), V(0, 0, 0)); thick(leaving, 1 - made, V(0, 0, 0), V(bx, 0, 0));
      const free = made < 0.12, gone = made > 0.88; dots[0].visible = dots[1].visible = free; dots[0].position.set(ox + 1.02, 0.22, 0.12); dots[1].position.set(ox + 1.02, -0.22, 0.12); dots[2].visible = dots[3].visible = gone; dots[2].position.set(bx - 1.34, 0.22, 0.12); dots[3].position.set(bx - 1.34, -0.22, 0.12);
      into.visible = t < 1.8; into.position.set(ox + 1.35, 0, 0); off.visible = t > 1.8 && t < 6.9; off.position.set(bx + 1.35, 0, 0);
      for (const g of signs) { const s = g.userData.sign; g.getWorldPosition(lead); const d = cam.position.clone().sub(lead).normalize().multiplyScalar(s.userData.r * 1.16); s.position.copy(d); const q = new THREE.Quaternion(); g.getWorldQuaternion(q); s.position.applyQuaternion(q.invert()); }
    },
    names(t) { const w = (g, y = 0) => { const v = V(); g.getWorldPosition(v); v.y += y; return v; }; const p = t < 1.9 ? 0 : t < 4.4 ? 1 : t < 6.9 ? 2 : 3;
      const groups = [{ at: w(me, 0.4), text: 'CH₃', dx: 46, dy: -46 }, { at: w(et), text: 'C₂H₅', dx: 112, dy: 34 }];
      return [[{ at: w(oh, 0.8), text: 'Hydroxide, HO⁻', dx: 24, dy: -84 }, { at: w(dots[1]), text: 'Its free electron pair', dx: 10, dy: 86, now: 1 }, { at: V(1.35, 0.18, 0.1), text: 'Old bond', dx: 84, dy: -122 }, ...groups], [{ at: V(-1.6, -0.1, 0), text: 'Half made', dx: -56, dy: 84, now: 1 }, { at: V(1.6, -0.1, 0), text: 'Half broken', dx: 92, dy: 92, now: 1 }], [{ at: w(hyd, 0.45), text: 'All three swing over', dx: -134, dy: -36, now: 1 }], [{ at: V(-1.25, -0.15, 0), text: 'New bond', dx: -50, dy: 90, now: 1 }, { at: w(br, 1.1), text: 'Bromide, Br⁻', dx: 0, dy: -46 }]][p]; } };
}
