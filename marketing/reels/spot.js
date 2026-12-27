// The skate spot: a concrete plaza by the sea, at dusk or by day. It can roll past, as if one rode along it.
import * as THREE from 'three';
import { mat, mesh, box, ball, group } from './cast.js';

const rand = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
export const SKY = { dusk: ['#15123a', '#7a3566', '#ff9a56'], day: ['#5fa9dc', '#a9d6ee', '#eaf3ee'] };
export function spot(scene, light = 'dusk') {
  const dusk = light === 'dusk', near = [], far = [], put = (o, list, wide) => { o.home = o.position.x; o.wide = wide; list.push(o); return o; };
  const lit = (c) => new THREE.MeshBasicMaterial({ color: c }), flat = (o) => { o.castShadow = o.receiveShadow = false; return o; };
  const C = dusk ? { ground: 0x6a5672, line: 0x51415a, stone: 0x8a6c86, dark: 0x5b4766, rail: 0xffb27a, city: 0x3a2352, palm: 0x2b1a3d, leaf: 0x35204a } : { ground: 0xc9cdcb, line: 0xaeb4b2, stone: 0xe0e2de, dark: 0xb9bfbd, rail: 0x5c6a78, city: 0xc4dbe4, palm: 0x8c6a4c, leaf: 0x4f9a64 };
  flat(mesh(new THREE.CircleGeometry(70, 64), mat(C.ground), 0, 0, 0, scene)).rotation.x = -Math.PI / 2; scene.children.at(-1).receiveShadow = true;
  for (let i = -6; i < 7; i++) { const l = flat(mesh(new THREE.PlaneGeometry(0.05, 26), lit(C.line), i * 2.4, 0.004, -5, scene)); l.rotation.x = -Math.PI / 2; put(l, near, 31.2); }
  for (const z of [-6, -3, 1.6, 4]) { const l = flat(mesh(new THREE.PlaneGeometry(70, 0.05), lit(C.line), 0, 0.004, z, scene)); l.rotation.x = -Math.PI / 2; }
  // A quarter pipe, a ledge with a steel edge, and stairs with a rail.
  const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 2.4, 2.4, -Math.PI / 2, 0, false); s.lineTo(3.2, 2.4); s.lineTo(3.2, 0);
  const q = group(scene, -2.6, 0, -8.2); const pipe = mesh(new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: false, curveSegments: 28 }), mat(C.stone), 0, 0, 0, q); pipe.rotation.y = Math.PI; pipe.position.z = 3.4; const cope = mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 12), lit(C.rail), -2.4, 2.4, 1.7, q); cope.rotation.x = Math.PI / 2; put(q, near, 26);
  const ledge = group(scene, 4.2, 0, -5.4); mesh(box(4.4, 0.62, 1.3, 0.05), mat(C.stone), 0, 0.31, 0, ledge); mesh(box(4.42, 0.06, 0.08, 0.02), lit(C.rail), 0, 0.62, 0.64, ledge); put(ledge, near, 26);
  const st = group(scene, 11.5, 0, -7); for (let i = 0; i < 5; i++) mesh(box(3.6 - i * 0.5, 0.3, 2.6, 0.03), mat(i % 2 ? C.stone : C.dark), i * 0.25, 0.15 + i * 0.3, 0, st); put(st, near, 26);
  [[-5.6, -10.5, 1.2], [1.4, -11.5, 1.35], [6.6, -10, 1.1], [13, -11, 1.3]].forEach(([x, z, k]) => {
    const g = group(scene, x, 0, z); g.scale.setScalar(k); for (let i = 0; i < 9; i++) flat(mesh(new THREE.CylinderGeometry(0.12 - i * 0.006, 0.15 - i * 0.006, 0.62, 10), mat(C.palm), Math.sin(i * 0.22) * 0.25, 0.3 + i * 0.58, 0, g));
    for (let i = 0; i < 9; i++) { const f = group(g, 0.26, 5.3, 0); f.rotation.y = i * 0.7; let [x0, y0] = [0, 0]; for (let n = 0; n < 5; n++) { const x1 = (n + 1) * 0.44, y1 = 0.22 * x1 - 0.3 * x1 * x1, d = Math.hypot(x1 - x0, y1 - y0), l = flat(mesh(box(d + 0.08, 0.05, 0.44 - n * 0.075, 0.02), mat(C.leaf), (x0 + x1) / 2, (y0 + y1) / 2, 0, f)); l.rotation.z = Math.atan2(y1 - y0, x1 - x0); [x0, y0] = [x1, y1]; } } put(g, far, 25);
  });
  [[-9, 3.4], [-6.4, 5.2], [-3.4, 3.8], [-0.6, 6.4], [2.4, 4.2], [5, 5.6], [8, 3.6], [10.6, 4.8]].forEach(([x, h], i) => { const b = flat(mesh(box(2.4, h, 1.2, 0.08), lit(C.city), x, h / 2, -26, scene)); put(b, far, 21.6); if (dusk) for (let r = 1; r < h * 1.7; r++) for (let n = 0; n < 4; n++) if (rand(r * 7 + n + i * 3) > 0.66) flat(mesh(new THREE.PlaneGeometry(0.2, 0.24), lit(0xffc98a), -0.8 + n * 0.53, r * 0.55 - h / 2, 0.61, b)); });
  const sun = flat(mesh(ball(3.4, 48), lit(dusk ? 0xffd9a0 : 0xffffff), dusk ? 1.6 : -14, dusk ? 5.6 : 22, -34, scene)); if (dusk) for (let i = 0; i < 4; i++) flat(mesh(new THREE.PlaneGeometry(8, 0.16 + i * 0.1), lit(0xe87560), 1.6, 4.6 - i * 0.62, -30.4, scene));
  const wrap = (x, w) => ((x + w / 2) % w + w) % w - w / 2;
  return { sun, roll: (d) => { near.forEach((o) => { o.position.x = wrap(o.home - d, o.wide); }); far.forEach((o) => { o.position.x = wrap(o.home - d * 0.16, o.wide); }); } };
}
