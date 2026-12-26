// The stage for the reels. Everything on screen is a function of the time, so a frame can be drawn on its own:
// window.seek(frame) draws it. The words, voices and timing come from build/<reel>.json (voice.py).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { trace } from '/src/engines/algorithms.js';

const $ = (s) => document.querySelector(s);
await Promise.all(['900 40px R', '700 40px R', '500 40px M'].map((f) => document.fonts.load(f)));
const name = new URLSearchParams(location.search).get('reel');
const reel = await (await fetch(`/marketing/reels/build/${name}.json`)).json();
const { lines, fps } = reel;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const out = (k) => 1 - (1 - clamp(k)) ** 3;
const back = (k) => { k = clamp(k) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };
const rand = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const act = (a) => lines.find((l) => l.act === a);

// ---------- the scene
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(1080, 1920, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.1, 200);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9a8f80, 1.9);
const sun = new THREE.DirectionalLight(0xfff1da, 2.6);
sun.position.set(-4, 9, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -5, near: 1, far: 30 });
sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03;
const rim = new THREE.DirectionalLight(0x9ad8ff, 0.9);
rim.position.set(5, 4, -5);
scene.add(hemi, sun, rim);

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0, parent = scene) => {
  const o = new THREE.Mesh(geo, typeof m === 'object' ? m : mat(m));
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
};
const box = (w, h, d, r = 0.1) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const ball = (r, n = 24) => new THREE.SphereGeometry(r, n, n);
const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// ---------- faces, shared by both characters
function face(parent, { gap, y, z, size, mouthY, brow }) {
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

function student() {
  const g = group(scene, -0.95), lean = group(g), S = { g, lean };
  const skin = mat(0xffdcbc), hood = mat(0xf0563f), pants = mat(0x2b3a55), hair = mat(0x1b1a20, { roughness: 0.5 }), white = mat(0xfff6e6);
  S.legs = [-1, 1].map((s) => { const l = group(lean, s * 0.21, 0.62); mesh(pill(0.15, 0.36), pants, 0, -0.24, 0, l); mesh(box(0.3, 0.19, 0.46, 0.09), white, 0, -0.52, 0.07, l); return l; });
  S.body = group(lean, 0, 0.6);
  mesh(box(0.92, 0.95, 0.62, 0.26), hood, 0, 0.45, 0, S.body);
  mesh(box(0.5, 0.26, 0.1, 0.05), mat(0xd8452f), 0, 0.26, 0.3, S.body);
  for (const s of [-1, 1]) mesh(pill(0.022, 0.2), white, s * 0.11, 0.66, 0.33, S.body);
  mesh(new THREE.TorusGeometry(0.31, 0.11, 10, 24), hood, 0, 0.92, 0, S.body).rotation.x = Math.PI / 2;
  S.arms = [-1, 1].map((s) => { const a = group(S.body, s * 0.47, 0.74); mesh(pill(0.13, 0.44), hood, 0, -0.27, 0, a); mesh(ball(0.14), skin, 0, -0.62, 0, a); return a; });
  S.head = group(S.body, 0, 0.98);
  mesh(box(1.12, 1.0, 0.96, 0.4), skin, 0, 0.48, 0, S.head);
  for (const s of [-1, 1]) mesh(ball(0.13), skin, s * 0.57, 0.42, 0, S.head);
  mesh(ball(0.07), mat(0xf2bd98), 0, 0.36, 0.5, S.head);
  S.hair = group(S.head);
  const cap = mesh(ball(0.6, 32), hair, 0, 0.72, -0.07, S.hair); cap.scale.set(1.05, 0.72, 0.94);
  mesh(box(1.14, 0.62, 0.5, 0.22), hair, 0, 0.62, -0.28, S.hair);
  // A straight fringe: flat, tapered locks that lie against the head. [angle round the head, length, width, tilt]
  [[-1.3, .62, .3, .05], [-1.02, .5, .28, .1], [-.74, .42, .28, .2], [-.46, .4, .28, .28], [-.18, .37, .28, .34], [.1, .36, .28, .36], [.36, .38, .28, -.3], [.62, .42, .28, -.24], [.9, .48, .28, -.12], [1.25, .62, .3, -.05]].forEach(([a, l, w, tilt]) => {
    const lock = new THREE.Group(); lock.position.set(0, 1.06, -0.06); lock.rotation.y = a; S.hair.add(lock);
    const m = mesh(ball(0.5, 24), hair, 0, -l * 0.36, 0.47, lock); m.scale.set(w, l, 0.16); m.rotation.set(-0.42, 0, tilt);
  });
  S.face = face(S.head, { gap: 0.23, y: 0.52, z: 0.47, size: 0.15, mouthY: 0.17, brow: hair });
  S.helmet = group(S.head, 0, 0.62);
  const shell = mesh(new THREE.SphereGeometry(0.72, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffcf3f, { side: THREE.DoubleSide, roughness: 0.35 }), 0, 0.1, -0.04, S.helmet); shell.scale.set(1, 0.95, 0.95);
  mesh(new THREE.TorusGeometry(0.71, 0.05, 8, 30), mat(0x14201f), 0, 0.1, -0.04, S.helmet).rotation.x = Math.PI / 2;
  S.helmet.visible = false;
  return S;
}

function book() {
  const g = group(scene, 1.0), lean = group(g), S = { g, lean };
  const teal = mat(0x0d9488), dark = mat(0x0a6f67), paper = mat(0xfff3d9);
  S.legs = [-1, 1].map((s) => { const l = group(lean, s * 0.3, 0.42); mesh(pill(0.09, 0.2), dark, 0, -0.16, 0, l); mesh(box(0.27, 0.15, 0.36, 0.07), dark, 0, -0.34, 0.06, l); return l; });
  S.body = group(lean, 0, 0.42);
  mesh(box(1.34, 1.56, 0.1, 0.05), teal, 0, 0.8, -0.24, S.body);
  for (let i = 0; i < 5; i++) mesh(box(1.18, 1.4, 0.075, 0.02), i % 2 ? mat(0xf2e2c0) : paper, 0.04, 0.8, -0.16 + i * 0.08, S.body);
  mesh(box(0.13, 1.56, 0.58, 0.06), dark, -0.64, 0.8, 0, S.body);
  S.cover = group(S.body, -0.64, 0.8, 0.25);
  mesh(box(1.34, 1.56, 0.1, 0.05), teal, 0.64, 0, 0, S.cover);
  mesh(box(1.08, 1.3, 0.03, 0.015), mat(0x12a698), 0.66, 0, 0.05, S.cover);
  const f = group(S.cover, 0.66, 0, 0);
  S.face = face(f, { gap: 0.26, y: 0.17, z: 0.08, size: 0.165, mouthY: -0.24, brow: mat(0x07443f) });
  for (const s of [-1, 1]) { const c = mesh(ball(0.1), mat(0xff9d86), s * 0.43, -0.12, 0.06, f); c.scale.z = 0.2; c.castShadow = false; }
  S.ribbon = group(S.body, 0.3, 1.52, 0);
  mesh(box(0.17, 0.42, 0.04, 0.02), mat(0xff6b4a), 0, 0.15, 0, S.ribbon);
  S.arms = [-1, 1].map((s) => { const a = group(S.body, s * 0.7, 0.72); mesh(pill(0.075, 0.36), dark, 0, -0.2, 0, a); mesh(ball(0.12), dark, 0, -0.46, 0, a); return a; });
  return S;
}
const sam = student(), bot = book();

// ---------- moods, looks and arms, as numbers that can be mixed
const MOOD = {
  flat: { brow: 0, lift: 0, eye: 1, smile: 0.12, o: 0 }, happy: { brow: -0.08, lift: 0.3, eye: 1, smile: 1, o: 0 },
  sad: { brow: -0.42, lift: 0.1, eye: 0.82, smile: -0.7, o: 0 }, shock: { brow: -0.12, lift: 0.75, eye: 1.2, smile: 0, o: 0.55 },
  smug: { brow: 0.1, lift: -0.02, eye: 0.68, smile: 0.8, o: 0 },
};
const ARMS = { '': [0.12, 0.12], up: [2.5, 2.5], point: [0.15, 2.0], wave: [0.2, 2.6], down: [0.04, 0.04] };
function pose(who, spec) {
  const [m, look = 'cam', arm = ''] = (spec ?? 'flat').split('/'); const side = who === 'sam' ? 1 : -1;
  const L = { cam: [0, 0, 0, 0], up: [0.16 * side, -0.24, 0.35 * side, 0.9], sam: [-0.62, 0, -0.7, 0.1], bot: [0.62, 0, 0.7, -0.1] }[look];
  let [a, b] = ARMS[arm]; if (who === 'bot') [a, b] = arm === 'point' ? [b, a] : [a, b];
  return { ...MOOD[m], yaw: L[0], pitch: L[1], lx: L[2], ly: L[3], a, b, wave: arm === 'wave' ? 1 : 0 };
}
const mixPose = (p, q, k) => Object.fromEntries(Object.keys(q).map((n) => [n, mix(p[n], q[n], k)]));

// ---------- where the camera stands: [x, y, z] it looks at, distance, sideways swing, where the captions sit
const SHOTS = {
  wide: [0.03, 3.0, 0, 14.2, 0.0, 984], sam: [-0.85, 2.92, 0, 8.6, 0.22, 984], bot: [0.95, 2.45, 0, 8.2, -0.2, 984], bot2: [0.8, 2.6, 0, 9.2, 0.3, 984],
  botx: [0.95, 2.05, 0, 6.6, 0.24, 984], samx: [-0.85, 2.62, 0, 7.2, -0.2, 984], wide0: [0.03, 2.35, 0, 12.6, 0.0, 420], sam0: [-0.85, 2.05, 0, 8.6, 0.2, 430], bot0: [0.95, 1.5, 0, 7.4, -0.25, 480],
  stone: [0, 3.15, -0.6, 15.6, 0.0, 1020], stone2: [0, 2.95, -0.6, 14.2, 0.1, 1020],
  race: [0, 3.86, 0, 17, 0, 1100], cta: [0.03, 3.0, 0, 14.2, 0.0, 984],
};

// ---------- worlds
const world = { tick() {} };
const css = (top, mid, low) => `linear-gradient(180deg,${top},${mid} 52%,${low})`;
const particles = [];
function burst(at, n, colors, { x = 0, y = 1, z = 0.6, up = 6, wide = 4, size = 0.12, life = 1.6, seed = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const m = mesh(i % 3 ? box(size, size * 0.6, 0.03, 0.01) : ball(size * 0.5, 8), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.8 }));
    m.castShadow = false;
    const r = (k) => rand(seed * 100 + i * 7 + k);
    particles.push({ m, at: at + r(9) * 0.06, life, x, y, z, vx: (r(1) - 0.5) * 2 * wide, vy: up * (0.45 + r(2) * 0.75), vz: (r(3) - 0.2) * 2.4, s: 0.6 + r(4) });
  }
}
function drawParticles(t) {
  for (const p of particles) {
    const a = t - p.at; p.m.visible = a > 0 && a < p.life; if (!p.m.visible) continue;
    p.m.position.set(p.x + p.vx * a * (1 - a * 0.2), Math.max(0.05, p.y + p.vy * a - 5.4 * a * a), p.z + p.vz * a);
    p.m.rotation.set(a * 7 * p.s, a * 5, a * 3); p.m.scale.setScalar(p.s * (1 - ease((a - p.life * 0.7) / (p.life * 0.3))));
  }
}
const FUN = [0xffcf3f, 0xff6b4a, 0x12a698, 0xffffff, 0x6fb7ff];

function grave() {
  const L = lines, slam = L[0].words.at(-1).s + 0.02, stamp = L[1].words.find((w) => w.hot).s, alive = L.find((l) => l.say.startsWith('It just')).start + 0.12;
  $('#sky').style.background = css('#1c2340', '#4b3d68', '#b0607a'); $('#sky2').style.background = css('#5cc3f2', '#bfe9f4', '#fff0c9');
  const grass = mat(0x3d5a4c), hill = mesh(ball(30, 96), grass, 0, -30, 0);
  const soil = mesh(ball(1.5, 24), 0x4a3630, 0, -0.05, -1.7); soil.scale.set(1.35, 0.16, 0.5);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const c = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const text = (mode) => {
    if (cv.mode === mode) return; cv.mode = mode;
    c.fillStyle = '#a9adb8'; c.fillRect(0, 0, 1024, 1024); c.textAlign = 'center';
    const w = (s, y, size, col) => { c.font = `900 ${size}px R`; c.fillStyle = '#ffffff70'; c.fillText(s, 512, y + 6); c.fillStyle = col; c.fillText(s, 512, y); };
    w('R.I.P.', 300, 150, '#5b6070');
    if (mode) { c.save(); c.translate(512, 455); c.rotate(-0.07); c.fillStyle = '#e03a2b'; c.beginPath(); c.roundRect(-330, -100, 660, 178, 26); c.fill(); c.font = '900 158px R'; c.fillStyle = '#fff'; c.fillText('BORING', 0, 46); c.restore(); }
    w('LEARNING', mode ? 710 : 540, 176, '#2c3040');
    tex.needsUpdate = true;
  };
  text(0);
  const stone = group(scene, 0, 0, -1.7);
  const shape = new THREE.Shape(); shape.moveTo(-1.75, 0); shape.lineTo(-1.75, 4.0); shape.absarc(0, 4.0, 1.75, Math.PI, 0, true); shape.lineTo(1.75, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.55, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 40 });
  mesh(geo, 0xa9adb8, 0, 0, -0.5, stone);
  const plate = mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), 0, 4.0, 0.145, stone); plate.castShadow = false;
  const alpha = document.createElement('canvas'); alpha.width = alpha.height = 256; const ac = alpha.getContext('2d'); ac.filter = 'blur(9px)'; ac.fillStyle = '#fff'; ac.beginPath(); ac.arc(128, 128, 104, Math.PI, 0); ac.lineTo(232, 236); ac.lineTo(24, 236); ac.fill();
  plate.material.alphaMap = new THREE.CanvasTexture(alpha); plate.material.transparent = true;
  [[-3.3, -5, 0.5], [3.5, -6, 0.6], [-5, -9, 0.7], [1.9, -9, 0.55], [5.6, -11, 0.8]].forEach(([x, z, s], i) => { const m = mesh(geo, 0x7d7f92, x, -0.5, z); m.scale.setScalar(s); m.rotation.z = (rand(i) - 0.5) * 0.25; world[`s${i}`] = m; });
  const flowers = Array.from({ length: 46 }, (_, i) => {
    const x = (rand(i) - 0.5) * 8.4, z = -3.2 + rand(i + 60) * 5.2; const g = group(scene, x, -(x * x + z * z) / 60, z);
    mesh(pill(0.02, 0.24), 0x4a9c4d, 0, 0.12, 0, g); const col = [0xffcf3f, 0xff7d9c, 0xffffff, 0xff8f4a][i % 4];
    for (let k = 0; k < 5; k++) mesh(ball(0.075, 10), col, Math.cos(k * 1.257) * 0.09, 0.32 + Math.sin(k * 1.257) * 0.09, 0, g).scale.z = 0.5;
    mesh(ball(0.06, 10), 0xffe9a8, 0, 0.32, 0.04, g); return g;
  });
  burst(slam, 34, [0x6a5348, 0x8f94a3, 0x4a3630], { y: 0.1, z: -1.1, up: 4, wide: 5, size: 0.2, life: 1 });
  burst(alive, 110, FUN, { y: 2.6, z: -1, up: 7, wide: 5, size: 0.17, life: 2.2, seed: 3 });
  const night = new THREE.Color(0x3d5a4c), day = new THREE.Color(0x74bb5a);
  world.tick = (t, line) => {
    const k = clamp((t + 0.1) / (slam + 0.1)); const a = t - slam;
    const pop = ease((t - alive) / 0.22);
    stone.position.y = a < 0 ? mix(1.9, 0, 0.12 * k + 0.88 * k ** 5) : Math.abs(Math.sin(a * 13)) * 0.22 * Math.exp(-a * 9);
    stone.rotation.z = a < 0 ? mix(0.24, 0.03, k) : 0.03 + Math.sin(a * 24) * 0.05 * Math.exp(-a * 7);
    text(t >= stamp ? 1 : 0);
    const s = t - stamp; const q = s > 0 ? 1 + 0.09 * Math.exp(-s * 10) * Math.cos(s * 30) : 1; stone.scale.set(q * (1 - pop), q * (1 - pop) || 0.001, 1); stone.visible = soil.visible = pop < 1 && !line.panel;
    world.day = pop; $('#sky2').style.opacity = pop; grass.color.copy(night).lerp(day, pop);
    hemi.intensity = mix(1.65, 2.1, pop); sun.intensity = mix(2.4, 2.9, pop); sun.color.set(pop > 0.5 ? 0xfff1da : 0xffd9c4);
    for (let i = 0; i < 5; i++) world[`s${i}`].visible = pop < 0.5;
    flowers.forEach((f, i) => { const b = back((t - alive - 0.08 - rand(i + 9) * 0.45) / 0.35); f.visible = t > alive; f.scale.setScalar(Math.max(0.001, b * 1.15)); f.rotation.z = Math.sin(t * 2 + i) * 0.09; });
    world.shake = Math.max(a > 0 ? 0.3 * Math.exp(-a * 8) : 0, s > 0 ? 0.13 * Math.exp(-s * 11) : 0, t > alive ? 0.16 * Math.exp(-(t - alive) * 9) : 0);
    $('#flash').style.opacity = t > alive ? 0.75 * Math.exp(-(t - alive) * 9) : 0;
  };
}

function skateboard() {
  const g = group(scene), wood = mat(0xc79058), grip = mat(0x20292b, { roughness: 0.95 }), coral = mat(0xff6b4a);
  const deck = (w, x, y, r) => { const d = group(g, x, y); d.rotation.z = r; mesh(box(w, 0.07, 0.56, 0.035), wood, 0, 0, 0, d); mesh(box(w - 0.02, 0.025, 0.55, 0.012), grip, 0, 0.042, 0, d); };
  deck(1.35, 0, 0, 0); deck(0.42, 0.83, 0.07, 0.36); deck(0.42, -0.83, 0.07, -0.36);
  for (const x of [-0.48, 0.48]) { mesh(box(0.13, 0.1, 0.44, 0.03), 0xb9c2c9, x, -0.08, 0, g); for (const z of [-0.23, 0.23]) { const w = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 18), coral, x, -0.13, z, g); w.rotation.x = Math.PI / 2; } }
  return g;
}
function park() {
  $('#sky').style.background = css('#ff9d73', '#ffd3a1', '#ffeccb');
  mesh(new THREE.CircleGeometry(60, 48), 0xd9cdbb).rotation.x = -Math.PI / 2;
  for (let i = -5; i < 6; i++) { const l = mesh(new THREE.PlaneGeometry(0.05, 60), 0xc6b8a4, i * 2.4, 0.004, 0); l.rotation.x = -Math.PI / 2; l.castShadow = false; const m = mesh(new THREE.PlaneGeometry(60, 0.05), 0xc6b8a4, 0, 0.004, i * 2.4); m.rotation.x = -Math.PI / 2; }
  const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 3, 3, -Math.PI / 2, 0, false); s.lineTo(3.9, 3); s.lineTo(3.9, 0);
  const ramp = new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false, curveSegments: 24 });
  mesh(ramp, 0x3aa7a0, 1.6, 0, -9.5); const r2 = mesh(ramp, 0xf5b63f, -1.6, 0, -5.5); r2.rotation.y = Math.PI;
  [[-6, 5, 0xf0876a], [-3.6, 8, 0xe8775f], [-0.8, 5.6, 0xf39a78], [2, 9.5, 0xe8775f], [5, 6.4, 0xf0876a], [7.6, 8.4, 0xf39a78]].forEach(([x, h, c]) => { const b = mesh(box(2.3, h, 1.5, 0.12), c, x, h / 2, -18); b.castShadow = false; });
  mesh(ball(2.2, 40), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }), 2.4, 12.5, -24).castShadow = false;
  const FAST = 1.35, again = lines[lines.indexOf(act('shoot')) - 1].start; // the stunts run this much faster than they were timed
  const board = skateboard(), B = act('bonk').start, H = act('shoot').start, T = act('helmet').start;
  burst(T + 1.9 / FAST, 90, FUN, { x: -0.95, y: 0.6, z: -0.9, up: 7, wide: 4, size: 0.16, life: 2, seed: 5 });
  burst(B + 1.0 / FAST, 10, [0xffcf3f, 0xffffff], { x: -0.95, y: 3.1, up: 3, wide: 2.5, size: 0.16, life: 0.6, seed: 8 });
  world.tick = (t) => {
    const RIDE = 0.225; let sy = RIDE, sr = 0, sq = 1, x = -0.95, y = RIDE, rx = 0, rz = 0; board.visible = true;
    x += 0; world.shake = 0;
    const b = (t - B) * FAST, h = (t - H) * FAST, j = (t - T) * FAST;
    if (b > 0.35 && t < again) {
      sy = mix(RIDE, 0, ease((b - 0.35) / 0.15));
      if (b < 1.0) { const k = (b - 0.35) / 0.65; y = mix(RIDE, 3.0, k) + Math.sin(k * Math.PI) * 1.3; rz = k * Math.PI * 4; rx = k * 3; x += Math.sin(k * Math.PI) * 0.7; }
      else { const k = b - 1.0; y = Math.max(0.2, 3.0 + 2.2 * k - 7 * k * k); x -= k * 2.4; rz = k * 7; sq = 1 - 0.2 * Math.exp(-k * 9) * Math.cos(k * 26); world.shake = 0.16 * Math.exp(-k * 9); }
    }
    if (h > 0.5 && h < 1.9) { const k = h - 0.5; x += 13 * k * k + 3 * k; y = RIDE + 0.35 * Math.sin(Math.min(1, k * 3) * Math.PI); rx = -k * 11; const f = clamp(k / 0.5); sr = -1.4 * f * f; sy = 0.35 * Math.sin(f * Math.PI) + 0.3 * f; if (k > 0.5) world.shake = 0.2 * Math.exp(-(k - 0.5) * 9); }
    if (h >= 1.9 && t < T) board.visible = true;
    sam.helmet.visible = j > 0.05; sam.helmet.position.y = 0.62 + (j < 0.35 ? 4 * (1 - (clamp(j / 0.35)) ** 2) : 0); sam.hair.scale.y = j > 0.33 ? 0.72 : 1; sam.hair.scale.x = sam.hair.scale.z = j > 0.33 ? 0.9 : 1;
    if (j > 0.35 && j < 0.85) sq = 1 - 0.16 * Math.exp(-(j - 0.35) * 9) - 0.14 * ease((j - 0.6) / 0.2);
    if (j >= 0.85 && j < 1.9) { const k = (j - 0.85) / 1.05, up = 4 * k * (1 - k); sy = RIDE + 2.0 * up; y = RIDE + 1.25 * up; rx = ease((k - 0.12) / 0.7) * Math.PI * 2; rz = 0.45 * Math.sin(clamp(k * 3) * Math.PI); sq = 1.05; world.air = up; } else world.air = 0;
    if (j >= 1.9) { sq = 1 - 0.22 * Math.exp(-(j - 1.9) * 8) * Math.cos((j - 1.9) * 20); world.shake = 0.16 * Math.exp(-(j - 1.9) * 9); }
    board.position.set(x, y, b > 0.4 && b < 2 ? 0.45 : 0.05); board.rotation.set(rx, 0, rz);
    sam.g.position.y = sy; sam.lean.rotation.x = sr; sam.lean.scale.set(2 - sq > 1.3 ? 1.3 : 1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5);
    sam.legs.forEach((l, i) => { l.rotation.z = (i ? 1 : -1) * (0.3 + 0.35 * (world.air || 0)); });
  };
}

function lab() {
  $('#sky').style.background = `linear-gradient(#0d94881f 3px,transparent 3px) 0 0/90px 90px,linear-gradient(90deg,#0d94881f 3px,transparent 3px) 0 0/90px 90px,${css('#fdf3dc', '#fdf3dc', '#f6dfb4')}`;
  const floor = mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.4, 72), 0x12a698, 0, -0.2, -0.2); floor.scale.z = 0.62;
  const N = 32, order = [17, 4, 22, 9, 30, 13, 2, 26, 7, 19, 11, 28, 1, 24, 15, 6, 21, 10, 29, 3, 18, 8, 25, 14, 31, 5, 20, 12, 27, 23, 32, 16];
  const W = 4.5, G = act('go'), start = G.voice + 0.1, rate = 120 / (G.end - 0.05 - start), score = act('score').start;
  const rows = [[order, 5.4], [[...order].sort((a, b) => a - b), 3.38]].map(([input, y], r) => {
    const run = trace('quick', input); const at = [0]; const done = [new Set()]; let n = 0;
    run.steps.forEach((s, i) => { done[i + 1] = done[i]; if (s.op === 'compare') { n++; at[n] = i; } });
    const g = group(scene, 0, y, -0.8); mesh(box(W + 0.3, 0.1, 0.5, 0.04), 0x10201f, 0, -0.06, 0, g);
    const bars = Array.from({ length: N }, (_, i) => { const m = mesh(new THREE.BoxGeometry(W / N - 0.025, 1, 0.3), mat(0xffffff), (i + 0.5) * W / N - W / 2, 0, 0, g); m.geometry.translate(0, 0.5, 0); return m; });
    return { run, at, bars, g, y, total: n, cur: input.slice() };
  });
  const hud = $('#hud'); hud.innerHTML = [0, 1].map((r) => `<div class="hud" id="l${r}" style="left:95px"><span class="pill" style="background:${r ? '#ff6b4a' : '#0d9488'};color:#fff">${r ? 'ALREADY SORTED' : 'SHUFFLED'}</span></div><div class="hud" id="c${r}" style="right:95px;text-align:right"></div>`).join('') + '<div class="hud" id="arrow" style="color:#1f6fe0;font-size:38px">last number ▼</div>';
  const px = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
  const PIV = new THREE.Color(0x1f6fe0), CMP = new THREE.Color(0xff9a3d), DONE = new THREE.Color(0x35b36b), IDLE = [new THREE.Color(0x5fc7bd), new THREE.Color(0xffb09d)];
  const D = lines[0].start, split = lines.find((l) => l.say.startsWith('Quicksort')), big = lines.find((l) => l.say.startsWith('Already')), closeAt = lines.find((l) => l.panel === 'algo')?.start ?? 1e9;
  burst(start + 120 / rate, 50, FUN, { y: 5.6, z: -0.3, up: 4.5, wide: 5, size: 0.15, life: 1.6, seed: 4 });
  world.tick = (t, line) => {
    const show = t < closeAt; hud.style.display = show ? '' : 'none';
    if (world.shot !== 'race') hud.style.display = 'none';
    rows.forEach((row, r) => {
      row.g.visible = world.shot === 'race'; const drop = back((t - D + 0.32 - r * 0.12) / 0.42); row.g.position.y = row.y + (1 - drop) * 3;
      const n = Math.floor(clamp((t - start) * rate, 0, row.total)), over = (t - start) * rate >= row.total, s = n ? row.run.steps[row.at[n]] : null;
      const a = over ? row.run.output : s ? s.array : row.run.input;
      row.bars.forEach((b, i) => {
        const wave = t < start ? 1 + 0.1 * Math.sin(t * 7 - i * 0.35) : 1; const h = 0.1 + a[i] / N * 1.28;
        b.scale.y = h * wave * clamp((t - D + 0.32) * 4 - i * 0.03, 0.05, 1);
        const c = over ? DONE : s && i === s.j ? PIV : s && i === s.i ? CMP : IDLE[r]; b.material.color.copy(c);
        b.position.z = !over && s && (i === s.i || i === s.j) ? 0.12 : 0;
      });
      const p = px(0, row.y + 1.6, -0.8); const k = back((t - lines[1].start - (r ? 0.85 : 0.05)) / 0.3);
      const l = $(`#l${r}`); l.style.top = `${p[1] - 30}px`; l.style.transform = `scale(${Math.max(0, k)})`; l.style.transformOrigin = '0 50%';
      const c = $(`#c${r}`); const S = t > score ? 1 + 0.5 * back((t - score) / 0.3) : 1; c.style.top = `${p[1] - 20}px`; c.style.transform = `scale(${S})`; c.style.transformOrigin = '100% 60%';
      c.style.display = t < start ? 'none' : ''; c.style.color = over ? (r ? '#d63a22' : '#14864a') : '#10201f'; c.innerHTML = `${n} checks${over && !r && t < score ? ' ✓' : ''}`;
    });
    const row = rows[1], n = Math.floor(clamp((t - start) * rate, 0, row.total)), s = row.run.steps[row.at[n]]; const arrow = $('#arrow'); const on = show && t > split.start + 0.3 && t < big.end && s?.j != null && n < row.total;
    arrow.style.display = on ? '' : 'none';
    if (on) { const [x, y] = px((s.j + 0.5) * W / N - W / 2, row.y + 0.1 + s.array[s.j] / N * 1.28, -0.7); arrow.style.left = `${Math.max(x, 330)}px`; arrow.style.top = `${y - 52 + Math.sin(t * 9) * 5}px`; arrow.style.transform = 'translateX(-88%)'; }
    world.shake = t - D > 0.12 ? 0.18 * Math.exp(-(t - D - 0.12) * 9) : 0;
  };
}
({ grave, park, lab })[reel.world]();

// ---------- panels: what the top half shows
const S = '/marketing/reels/build/shots/';
const pics = {};
const load = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok((pics[n] = i)); i.onerror = no; i.src = `${S}${n}.png`; });
const pad = (n) => String(n).padStart(3, '0');
const uses = new Set(lines.map((l) => l.panel?.replace(/\d/, '')));
await Promise.all([
  ...(uses.has('algo') ? Array.from({ length: 38 }, (_, i) => load(`algo-${pad(i)}`)) : []),
  ...(uses.has('rig') ? Array.from({ length: 61 }, (_, i) => load(`rig-${pad(i)}`)) : []),
  ...(uses.has('steps') ? [load('steps')] : []), ...(uses.has('quiz') ? [0, 1, 2].map((i) => load(`quiz-${i}`)) : []),
]);
const film = (img, h = 680) => { const w = img.width * h / img.height; const f = Math.min(1, 850 / w); return `<div class="card" style="width:${w * f}px;height:${h * f}px"><img src="${img.src}" style="width:100%"></div>`; };
// The same picture, larger, showing `h` pixels of it from `top` down.
const zoom = (img, w, top, h = 690) => `<div class="card" style="width:${w}px;height:${h}px"><img src="${img.src}" style="width:${w}px;margin-top:${-top * w / img.width}px"></div>`;
const WALL = 'Quicksort is a divide-and-conquer algorithm in which an element, termed the pivot, is selected and the remaining elements are partitioned into two sub-arrays according to whether they compare less than or greater than said pivot, whereupon the sub-arrays are sorted recursively. The partition procedure rearranges the array in place such that the pivot occupies its final position. In the worst case, wherein the pivot is consistently the extremal element, the recurrence T(n) = T(n − 1) + Θ(n) obtains, and the running time is therefore quadratic in the number of elements. It is left to the reader to verify that the expected number of comparisons under a uniformly random permutation is O(n log n), and to extend the preceding argument to arrays containing duplicate keys. ';
const TYPED = 'Teach me how to do a kickflip';
const SOURCES = [['How to Kickflip', 'brailleskateboarding.com'], ['4 Step Kickflip Tutorial', 'masterclass.com'], ['How to kickflip on a skateboard', 'surfertoday.com'], ['Skateboarding Safety', 'orthoinfo.aaos.org']];
const at = (name) => pics[name];
const PANEL = {
  wall: (a, l) => { const n = clamp(Math.floor(a / 0.085) + 1, 1, 9); return `<div class="card" style="width:820px;height:660px;padding:44px 48px;background:#f7f1e1;transform:rotate(-1.5deg)"><div style="font:400 25px/1.42 Georgia,'DejaVu Serif',serif;color:#4a4438;text-align:justify;filter:blur(${0.4 + n * 0.16}px)">${WALL.repeat(2)}</div><div style="position:absolute;right:34px;bottom:30px;background:#e03a2b;color:#fff;font:900 130px/1 R;padding:22px 36px 14px;border-radius:28px;transform:rotate(-5deg) scale(${1 + 0.25 * Math.exp(-((a / 0.085) % 1) * 4) * (n < 9 || a < 0.85 ? 1 : 0)})">×${n}</div></div>`; },
  algo: (a) => film(at(`algo-${pad(Math.min(37, Math.floor(a * 17)))}`)),
  prompt: (a) => { const n = clamp(Math.floor((a - 0.06) * 44), 0, TYPED.length), sent = a > 0.85; return `<div class="card" style="width:850px;padding:44px;background:#faf9f5"><div style="font:900 34px/1 R;color:#7a776c;margin-bottom:30px">Your Claude chat</div><div style="border:4px solid ${sent ? '#0d9488' : '#d9d5c8'};border-radius:30px;padding:36px;background:#fff;min-height:250px;font:700 62px/1.15 R">${TYPED.slice(0, n)}<span style="opacity:${Math.floor(a * 3) % 2 && n === TYPED.length ? 0 : 1};color:#0d9488">|</span></div><div style="display:flex;justify-content:flex-end;margin-top:26px"><span class="pill" style="background:${sent ? '#0a6f67' : '#0d9488'};color:#fff;font:900 40px/1 R;padding:22px 44px;transform:scale(${sent ? 1 + 0.14 * Math.exp(-(a - 0.85) * 9) : 1})">${sent ? 'Building…' : 'Send'}</span></div></div>`; },
  sources: (a) => `<div class="card" style="width:850px;padding:38px 40px 24px"><div style="font:900 34px/1 R;color:#5d6b69;margin-bottom:22px">Sources it saved first</div>${SOURCES.map(([n, d], i) => { const k = back((a - 0.08 - i * 0.16) / 0.22); return `<div style="display:flex;gap:26px;align-items:center;padding:17px 0;border-top:3px solid #e8ece9;opacity:${clamp(k)};transform:translateX(${(1 - k) * 120}px)"><span style="flex:none;width:66px;height:66px;border-radius:50%;background:#14864a;color:#fff;font:900 42px/68px R;text-align:center">✓</span><div><div style="font:900 42px/1.1 R">${n}</div><div style="font:700 31px/1.3 R;color:#0d7a70">${d}</div></div></div>`; }).join('')}</div>`,
  rig: (a, l, key, own) => { let f; if (key === 'rig3') f = own < 0.3 ? 60 : 60 - 42 * (0.5 - 0.5 * Math.cos((own - 0.3) * 5.5)); else if (key === 'rig2') f = mix(20, 60, clamp(own / 1.15)); else f = lines.some((x) => x.panel === 'rig2') ? mix(0, 22, ease(own / 1.1)) : clamp(own / 1.3) * 60; return zoom(at(`rig-${pad(Math.round(clamp(f, 0, 60)))}`), 820, key === 'rig3' ? mix(164, 382, ease(own / 0.35)) : 164); },
  quiz: (a, l, key, own) => { const n = key === 'quiz2' ? 2 : a > 0.45 ? 1 : 0; const img = at(`quiz-${n}`); const s = key === 'quiz2' ? Math.sin(own * 45) * 14 * Math.exp(-own * 9) : 0; return `<div style="transform:translateX(${s}px)">${n === 2 ? zoom(img, 856, mix(0, 196, ease(own / 0.3)), 700) : film(img, 660)}</div>`; },
  steps: (a) => { const k = ease((a - 0.1) / 0.4); return `<div class="card" style="width:856px;height:680px"><img src="${at('steps').src}" style="width:856px;transform:translateY(${mix(-120, -at('steps').height * 0.52, k)}px)"></div>`; },
  fifty: (a) => { const n = Math.round(50 * out(a / 0.85)); return `<div class="card" style="width:850px;height:670px;padding:30px;background:#10201f;color:#fff"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px;transform:translateY(${-(n % 3) * 26 - 40}px)">${Array.from({ length: 15 }, (_, i) => `<div style="height:150px;border-radius:18px;background:${['#ff6b4a', '#ffb03f', '#12a698', '#4b7bd8', '#d85c8a'][(i + n) % 5]};display:flex;align-items:center;justify-content:center;font-size:54px;opacity:.55">▶</div>`).join('')}</div><div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#10201fa0"><div style="font:900 340px/.9 R;color:#ffcf3f;transform:scale(${1 + 0.05 * Math.sin(a * 40) * (n < 50 ? 1 : 0)})">${n}</div><div style="font:900 50px/1 R">tutorials watched</div></div></div>`; },
  cta: (a) => { const k = 1 + 0.035 * Math.sin(a * 7); const { keyword, name: nm } = reel.brand; return `<div style="text-align:center;width:860px"><div style="font:900 74px/1 R;color:#10201f;background:#fff;display:inline-block;padding:20px 40px 14px;border-radius:24px;transform:rotate(-2deg)">COMMENT</div><div style="background:#ffcf3f;color:#10201f;font:900 210px/1 R;padding:34px 20px 16px;border-radius:44px;margin:-10px 0 26px;box-shadow:0 22px 0 #d99a12;transform:scale(${k})">${keyword}</div><div style="display:inline-block;margin-top:20px;background:#10201f;border-radius:24px;padding:24px 40px 20px;font:900 48px/1.2 R;color:#fff">${nm ? `<span style="color:#ffcf3f">${nm}</span><br>` : ''}Free. Works inside Claude.</div></div>`; },
};

// ---------- the cuts
const SEGS = [];
for (const l of lines) for (const [shot, start] of [[l.shot, l.start], ...(l.cut ? [[l.cut[0], l.start + l.cut[1]]] : [])]) {
  if (SEGS.at(-1)?.shot === shot) continue; if (SEGS.length) SEGS.at(-1).end = start; SEGS.push({ shot, start, end: lines.at(-1).end });
}

// ---------- one frame
const hot = (s) => s.replace(/\*([^*]+)\*/g, '<b>$1</b>');
const base = (l) => l?.panel?.replace(/\d/, '');
function draw(frame) {
  const t = frame / fps; let i = lines.findIndex((l) => t < l.end - 1e-6); if (i < 0) i = lines.length - 1;
  const line = lines[i], own = t - line.start;
  sam.g.position.set(-0.95, 0, 0); sam.lean.rotation.set(0, 0, 0); sam.lean.scale.set(1, 1, 1); world.air = 0;

  for (const [who, c, o] of [['sam', sam, 0], ['bot', bot, 1]]) {
    const p = mixPose(pose(who, lines[i - 1]?.[who] ?? line[who]), pose(who, line[who]), ease(own / 0.13)); const talk = reel.mouth[who][frame] ?? 0;
    c.face(p, t, o + 1, talk);
    const idle = Math.sin(t * 2.6 + o * 2); const beat = who === line.who ? talk : 0;
    if (who === 'sam') { c.body.rotation.y = p.yaw * 0.45; c.head.rotation.set(p.pitch + beat * 0.07, p.yaw * 0.55, idle * 0.025 + beat * 0.03); c.body.position.y = 0.6 + idle * 0.012 + beat * 0.03; }
    else { c.lean.rotation.y = p.yaw * 0.85; c.lean.rotation.x = p.pitch * 0.4; c.lean.rotation.z = idle * 0.02; const hop = line.who === 'bot' ? Math.abs(Math.sin(Math.min(own, 0.45) / 0.45 * Math.PI)) * 0.22 : 0; c.lean.position.y = hop; c.lean.scale.set(1 - beat * 0.025, 1 + beat * 0.045, 1); c.cover.rotation.y = -0.05 - beat * 0.24; c.ribbon.rotation.z = Math.sin(t * 5) * 0.13; }
    const w = p.wave * Math.sin(t * 13) * 0.35;
    c.arms[0].rotation.set(who === 'sam' ? -0.15 : 0, 0, -(p.a + idle * 0.05)); c.arms[1].rotation.set(who === 'sam' ? -0.15 : 0, 0, p.b + idle * 0.05 + w);
  }
  if (reel.world !== 'park') sam.legs.forEach((l) => l.rotation.set(0, 0, 0));
  world.shake = 0;

  // The camera pushes in slowly through each shot; a cut lands with a small punch. Lines that share a shot share its move.
  const n = SEGS.findLastIndex((x) => t >= x.start - 1e-6), seg = SEGS[Math.max(0, n)];
  const [x, y, z, d, yaw, capY] = SHOTS[seg.shot], since = t - seg.start, k = clamp(since / (seg.end - seg.start));
  const push = reel.world === 'lab' && seg.shot === 'race' ? 1 - 0.015 * Math.sin(t) : (1 - 0.075 * k) * (1 + (n ? 0.09 * Math.exp(-since * 11) : 0));
  const swing = yaw + (k - 0.5) * 0.07 * (n % 2 ? 1 : -1) * (seg.shot === 'race' ? 0 : 1);
  camera.position.set(x + Math.sin(swing) * d * push, y + 0.55, z + Math.cos(swing) * d * push); camera.lookAt(x, y, z); camera.updateMatrixWorld();
  world.shot = seg.shot; world.tick(t, line);
  if (world.shake) { const s = world.shake; camera.position.x += Math.sin(t * 91) * s * 0.6; camera.position.y += Math.sin(t * 77) * s; }
  if (world.air) camera.position.y += world.air * 0.35;
  drawParticles(t);
  renderer.render(scene, camera);

  // The panel, its tag, and the captions: up to a few words at a time, each landing as it is said.
  const panel = $('#panel'), tag = $('#tag');
  if (line.panel) {
    let f = i; while (f > 0 && base(lines[f - 1]) === base(line)) f--;
    const a = t - lines[f].start; panel.innerHTML = PANEL[base(line)](a, line, line.panel, own);
    const q = f ? back((a + 0.05) / 0.26) : 1; panel.style.display = 'flex'; panel.style.transform = `translateY(${(1 - q) * 150 + Math.sin(t * 1.7) * 5}px) scale(${0.82 + 0.18 * q}) rotate(${(1 - q) * -5 + Math.sin(t * 1.1) * 0.35}deg)`; panel.style.opacity = clamp(q * 1.6);
  } else panel.style.display = 'none';
  tag.style.display = line.tag ? '' : 'none';
  if (line.tag) { const fresh = i && lines[i - 1].tag !== line.tag; const q = fresh ? back(own / 0.25) : 1; tag.innerHTML = hot(line.tag); tag.style.transform = `translateX(-50%) scale(${0.6 + 0.4 * q})`; }

  const groups = [], end = (w) => /[.?!:]$/.test(w.w);
  line.words.forEach((w, n) => {
    const g = groups.at(-1), len = (g?.len ?? 0) + w.w.length + 1; const stop = !g || end(g.at(-1));
    const last = n === line.words.length - 1 || end(w);
    if (stop || (len > 17 && !(last && len <= 24))) groups.push(Object.assign([w], { len: w.w.length })); else { g.push(w); g.len = len; }
  });
  const g = groups.findLast((x) => t >= x[0].s - 0.05) ?? groups[0]; const cap = $('#cap');
  const gone = line.panel === 'cta' ? false : t > line.voiceEnd + 0.75;
  cap.style.fontSize = `${Math.min(82, 82 * 19 / g.len)}px`; cap.style.top = `${capY - 45}px`; cap.innerHTML = gone ? '' : g.map((w) => { const q = back((t - w.s + 0.06) / 0.16); return `<span class="${w.hot ? 'hot' : ''}" style="opacity:${t >= w.s - 0.06 ? 1 : 0};transform:scale(${0.7 + 0.3 * q})">${w.w}</span>`; }).join('');
}
await document.fonts.load('900 40px R'); await document.fonts.load('700 40px R'); await document.fonts.ready;
window.seek = (f) => { draw(f); };
window.frames_ = reel.frames; draw(0); window.ready = true;
