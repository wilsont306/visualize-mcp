// The stage for the reels. Everything on screen is a function of the time, so a frame can be drawn on its own:
// window.seek(frame) draws it. The words, voices and timing come from build/<reel>.json (voice.py).
import * as THREE from 'three';
import { mat, mesh as solidMesh, box, ball, pill, group, student } from './cast.js';
import { logo, word, lens, drawFx, hits, logoSvg } from './effects.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { trace } from '/src/engines/algorithms.js';
import { skater, skateboard, kickflip, KNEES, RIDE, POP, LAND } from './skater.js';
import { spot, SKY } from './spot.js';

const $ = (s) => document.querySelector(s);
await Promise.all(['900 40px R', '700 40px R', '500 40px M'].map((f) => document.fonts.load(f)));
const name = new URLSearchParams(location.search).get('reel');
const reel = await (await fetch(`/marketing/reels/build/${name}.json`)).json();
const { lines, fps } = reel;
const INK = { text: '#f3eee4', warm: '#ffc9a8', glow: '0 0 70px #d9775799,0 6px 30px #000a' };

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
const edge = new THREE.DirectionalLight(0xffb48a, 1.4); edge.position.set(-6, 3, -5);
scene.add(hemi, sun, rim, edge);
hemi.intensity = 0.62; sun.intensity = 2.5; sun.color.set(0xffd9b8); rim.intensity = 2.4; rim.color.set(0x6fa8ff);

const mesh = (geo, m, x, y, z, parent = scene) => solidMesh(geo, m, x, y, z, parent);

// ---------- Claude and its face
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

// Claude: a clay block on four legs, two slits for eyes, and no mouth: it talks with its whole body.
function claudeBot() {
  const g = group(scene, 1.0), lean = group(g), S = { g, lean }, clay = mat(0xde8a62, { roughness: 0.62, emissive: 0xd97040, emissiveIntensity: 0.1 }), ink = mat(0x1a0f0c, { roughness: 0.25 });
  S.legs = [-0.52, -0.2, 0.2, 0.52].map((x) => { const l = group(lean, x, 0.5); mesh(box(0.2, 0.56, 0.24, 0.045), clay, 0, -0.22, 0.04, l); return l; });
  S.body = group(lean, 0, 0.42); S.cover = group(S.body, 0, 0.72, 0);
  mesh(box(1.62, 1.12, 0.92, 0.1), clay, 0, 0, 0, S.cover);
  const eyes = [-1, 1].map((s) => {
    const e = group(S.cover, s * 0.34, 0.14, 0.465), open = group(e), slit = mesh(box(0.15, 0.36, 0.05, 0.03), ink, 0, 0, 0, open);
    mesh(box(0.05, 0.08, 0.02, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff }), -0.028, 0.1, 0.03, open);
    const arc = mesh(new THREE.TorusGeometry(0.12, 0.034, 8, 20, Math.PI), ink, 0, -0.05, 0, e), brow = mesh(box(0.3, 0.07, 0.06, 0.02), mat(0x7a2f18), 0, 0.3, 0.01, e);
    for (const o of [slit, arc, brow]) o.castShadow = false; return { e, open, arc, brow, s };
  });
  for (const s of [-1, 1]) { const c = mesh(box(0.17, 0.09, 0.02, 0.01), mat(0xf2a084), s * 0.56, -0.16, 0.465, S.cover); c.castShadow = false; }
  S.face = (p, t, seed) => { const c = (t + seed * 1.7) % 3.1, blink = c < 0.13 ? 0.1 + Math.abs(c - 0.065) * 10 : 1, joy = p.smile > 0.9 && p.lift > 0.2;
    eyes.forEach(({ e, open, arc, brow, s }) => { e.position.x = s * 0.34 + p.lx * 0.09; e.position.y = 0.14 + p.ly * 0.08; open.visible = !joy; arc.visible = joy; open.scale.set(p.eye > 1.1 ? 1.25 : 1, Math.min(1, blink) * p.eye, 1); open.position.y = (p.eye - 1) * 0.16; brow.visible = p.lift > 0.5 || p.smile < 0; brow.position.y = 0.27 + p.lift * 0.09; brow.rotation.z = s * p.brow; }); };
  S.arms = [-1, 1].map((s) => { const a = group(S.body, s * 0.8, 0.72, 0.05), i = group(a); i.rotation.z = s * 0.62; mesh(box(0.23, 0.42, 0.27, 0.05), clay, 0, -0.18, 0, i); return a; });
  return S;
}
const sam = reel.world === 'plaza' ? skater(scene, reel.student) : student(scene, reel.student), bot = claudeBot(); // `sam` is the student, whoever plays the part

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

// ---------- where the camera stands: [x, y, z] it looks at, distance, sideways swing, where the captions sit, how far above that point it stands
const SHOTS = {
  wide: [0.03, 3.0, 0, 14.2, 0.0, 984], sam: [-0.85, 2.92, 0, 8.6, 0.22, 984], bot: [0.95, 2.25, 0, 8.0, -0.2, 984], bot2: [0.8, 2.35, 0, 8.8, 0.3, 984],
  botx: [0.95, 2.2, 0, 7.4, 0.24, 984], samx: [-0.85, 2.62, 0, 7.2, -0.2, 984], wide0: [0.03, 2.35, 0, 12.6, 0.0, 420], sam0: [-0.85, 2.05, 0, 8.6, 0.2, 430], bot0: [0.95, 1.5, 0, 7.4, -0.25, 480],
  stone: [0, 3.15, -0.6, 15.6, 0.0, 1020], stone2: [0, 2.95, -0.6, 14.2, 0.1, 1020],
  title: [0, 3.5, 0, 16.2, 0, 1000], fifty: [0, 3.3, 0, 15.2, 0.1, 1010], race: [0, 3.86, 0, 17, 0, 1100], split: [0, 3.86, 0, 17, 0, 1100], cta: [0.03, 3.0, 0, 14.2, 0.0, 984],
  show: [0.03, 4.42, 0, 14.6, 0.0, 1326], show2: [0.03, 4.36, 0, 14.0, 0.14, 1326], show3: [0.03, 4.36, 0, 14.0, -0.14, 1326], // under the tall panel: heads and shoulders
  plug: [0, 3.15, -0.6, 15.6, 0.0, 1585], sit: [-0.55, 1.5, 0, 8.4, 0.16, 430], legs: [-0.95, 1.62, 0, 8.0, 0.28, 330], legs2: [-0.9, 1.42, 0, 7.2, -0.22, 330, 0.1], low: [-0.9, 2.2, 0, 10.6, 0.22, 380, -1.5], land: [0.0, 2.0, 0, 12.8, -0.1, 400, -0.6],
};

// ---------- worlds
const FX = lines.flatMap((l) => (l.fx ?? []).map(([n, at, x, y]) => [n, at, x, y, n === 'what' ? (l.cut ? l.start + l.cut[1] : l.end) : 1e9])), shoot = lens(renderer), pen = $('#fx').getContext('2d'), bloom = $('#bloom').getContext('2d');
const wordAt = (l, w) => l.words.find((x) => x.w.toLowerCase().startsWith(w)).s;
const glow = (color, k = 1) => mat(color, { emissive: color, emissiveIntensity: k });
// Pieces that fly apart from where they stand, some of them at the camera.
const fling = (m, i, a, { up = 5, wide = 5, near = 5 } = {}) => { m.position.set(m.home.x + (m.home.x * 1.1 + (rand(i) - 0.5) * wide) * a, m.home.y + (up * (0.5 + rand(i + 20))) * a - 7 * a * a, m.home.z + (rand(i + 40) * near) * a); m.rotation.set(a * 9 * (rand(i + 60) - 0.4), a * 8 * (rand(i + 70) - 0.5), a * 10 * (rand(i + 80) - 0.5)); };
const DUST = []; // it stays away where there are names to read
const drifting = (n, make, color) => Array.from({ length: n }, (_, i) => { const m = mesh(ball(0.035 + rand(i) * 0.04, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })); m.castShadow = m.receiveShadow = false; m.i = i; DUST.push(m); return m; });
const drift = (list, t) => list.forEach((m) => { const i = m.i; m.position.set((rand(i + 5) - 0.5) * 8 + Math.sin(t * 0.8 + i) * 0.4, (rand(i + 15) * 7.5 + t * (0.25 + rand(i) * 0.5)) % 7.5, -3 + rand(i + 25) * 4); m.material.opacity = 0.35 + 0.5 * Math.abs(Math.sin(t * 2.4 + i)); });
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
const FUN = [0xd97757, 0xffb38a, 0xffffff, 0xf0c48a];

function grave() {
  const L = lines, crash = wordAt(L[0], 'killed') + 0.02, slam = L[0].words.at(-1).s + 0.24, stamp = L[1].words.find((w) => w.hot).s, alive = L.find((l) => l.say.startsWith('It just')).start + 0.12;
  $('#sky').style.background = css('#05060d', '#12132a', '#4a2436'); $('#sky2').style.background = css('#1d1838', '#a34a3c', '#ffb066');
  const grass = mat(0x1d2b2b), hill = mesh(ball(30, 96), grass, 0, -30, 0);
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
  const lit = () => mat(0xf3eee4, { emissive: 0xf3eee4, emissiveIntensity: 0.4 }), claude = logo(scene, 3.1, 0.42), rows = [word(scene, 'LEARN', 0.94, lit, 0.45), word(scene, 'ING', 0.94, lit, 0.45)]; rows[0].position.set(0, 6.15, -1.6); rows[1].position.set(0, 4.8, -1.6);
  const moon = mesh(ball(1.5, 40), new THREE.MeshBasicMaterial({ color: 0xffeccb }), -2.9, 9.4, -16), flies = drifting(26, 0, 0xffd98a);
  burst(crash, 70, [0xf3eee4, 0xbcb4a6, 0xd97757, 0xffb38a], { y: 5.2, z: -1.2, up: 5, wide: 7, size: 0.26, life: 1.1, seed: 12 });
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
  const night = new THREE.Color(0x1d2b2b), day = new THREE.Color(0x5d8a3f);
  world.tick = (t, line) => {
    const k = clamp((t + 0.1) / (slam + 0.1)); const a = t - slam;
    const pop = ease((t - alive) / 0.22);
    stone.position.y = a < 0 ? mix(9, 0, clamp((t - crash - 0.12) / (slam - crash - 0.12)) ** 1.6) : Math.abs(Math.sin(a * 13)) * 0.22 * Math.exp(-a * 9);
    stone.rotation.z = a < 0 ? mix(0.24, 0.03, k) : 0.03 + Math.sin(a * 24) * 0.05 * Math.exp(-a * 7);
    text(t >= stamp ? 1 : 0);
    // Frame 0: the logo fills the screen, spinning away from the camera and into the word.
    const c = clamp((t + 0.05) / (crash + 0.05)), h = t - crash; drift(flies, t); moon.visible = pop < 0.5; flies.forEach((m) => { m.visible = pop < 0.5; });
    if (h < 0) { claude.position.set(mix(0.9, 0, c ** 2), mix(3.3, 5.4, c ** 2), mix(3.4, -1.2, c ** 2)); claude.rotation.set(0, (1 - c) * 0.35, (1 - c) * 4); claude.scale.setScalar(1); }
    else { const q = ease(h / 0.42); claude.position.set(mix(0, 1.0, q), mix(5.4, 1.14, q ** 1.5), mix(-1.2, 0, q)); claude.rotation.set(0, 0, (1 - q) * 6); claude.scale.setScalar(mix(1.1, 0.5, q)); } // then it lands and turns into Claude
    claude.visible = h < 0.42; bot.g.visible = !claude.visible; { const b = h - 0.42; if (b > 0 && b < 0.6) { const u = 0.3 * Math.exp(-b * 9) * Math.cos(b * 24); bot.lean.scale.set(1 + u * 0.7, 1 - u, 1); } }
    rows.forEach((w, n) => { w.visible = h < 1.1 && !line.panel; w.letters.forEach((m, i) => { if (h < 0) { m.position.copy(m.home); m.position.y += 0.09 * Math.sin(t * 14 + i); m.rotation.set(0, 0, 0.05 * Math.sin(t * 17 + i * 2) * c); } else fling(m, i + n * 9, h, { up: 5, wide: 6, near: 7 }); }); });
    const s = t - stamp; const q = s > 0 ? 1 + 0.09 * Math.exp(-s * 10) * Math.cos(s * 30) : 1; stone.scale.set(q * (1 - pop), q * (1 - pop) || 0.001, 1); stone.visible = soil.visible = pop < 1 && !line.panel && t > crash + 0.12;
    world.day = pop; $('#sky2').style.opacity = pop; grass.color.copy(night).lerp(day, pop);
    hemi.intensity = mix(0.6, 1.25, pop); sun.intensity = mix(2.3, 3, pop); sun.color.set(pop > 0.5 ? 0xffd6a0 : 0xffd9c4);
    for (let i = 0; i < 5; i++) world[`s${i}`].visible = pop < 0.5;
    flowers.forEach((f, i) => { const b = back((t - alive - 0.08 - rand(i + 9) * 0.45) / 0.35); f.visible = t > alive; f.scale.setScalar(Math.max(0.001, b * 1.15)); f.rotation.z = Math.sin(t * 2 + i) * 0.09; });
    world.shake = Math.max(a > 0 ? 0.3 * Math.exp(-a * 8) : 0, s > 0 ? 0.13 * Math.exp(-s * 11) : 0, t > alive ? 0.16 * Math.exp(-(t - alive) * 9) : 0);
    world.flash = t > alive ? 0.75 * Math.exp(-(t - alive) * 9) : 0;
  };
}

// "Fifty falls. One mistake.": a try is filmed, put next to a pro's (clip.html, on the real page), and mended.
function plaza() {
  $('#sky').style.background = css(...SKY.dusk); const place = spot(scene, 'dusk'), board = skateboard(sam.g), under = skateboard(bot.g), DEG = 180 / Math.PI, at = (a) => act(a).start;
  hemi.intensity = 1.05; hemi.groundColor.set(0x8a6a80); sun.intensity = 2.3; sun.color.set(0xffcfa6); edge.intensity = 2.6; edge.color.set(0xff9a5c); rim.intensity = 2.6; rim.color.set(0xff8f6a);
  const phone = group(bot.arms[0], -0.36, -0.5, 0.16); mesh(box(0.24, 0.44, 0.05, 0.03), mat(0x14161d, { roughness: 0.3 }), 0, 0, 0, phone); mesh(box(0.2, 0.38, 0.02, 0.01), glow(0xffd9a0, 0.6), 0, 0, 0.026, phone);
  const stars = Array.from({ length: 4 }, () => { const m = mesh(new THREE.OctahedronGeometry(0.1), glow(0xffcf3f, 0.7)); m.castShadow = false; return m; }), STEP = at('mistake') / 4, down = new THREE.Vector3();
  // The good try in slow motion: which moment of the kickflip is shown when.
  const TIME = [[at('bend'), 0.1], [at('wait') - 0.02, 0.76], [at('wait') + 0.25, 0.92], [at('land') - 0.1, 1.27], [at('land') + 0.06, LAND], [at('land') + 0.4, 1.7], [at('land') + 1.15, 2.4], [1e9, 2.4]], hit = at('land') + 0.06;
  const moment = (t) => { const i = Math.max(1, TIME.findIndex((k) => t < k[0])), [a, A] = TIME[i - 1], [b, B] = TIME[i]; return mix(A, B, clamp((t - a) / (b - a))); };
  burst(hit, 120, FUN, { x: -0.6, y: 0.4, z: -0.4, up: 7, wide: 5, size: 0.17, life: 2.1, seed: 5 }); burst(hit, 26, [0xd9b3a0, 0xb08a94], { x: -0.9, y: 0.05, z: 0.3, up: 1.6, wide: 4, size: 0.15, life: 0.7, seed: 6 });
  for (let i = 0; i < 4; i++) burst(i * STEP + 0.2, 14, [0xd9b3a0, 0xb08a94, 0xffffff], { x: -0.4, y: 0.1, z: 0.8, up: 2.4, wide: 4, size: 0.14, life: 0.5, seed: 90 + i }); burst(at('ow') + 0.2, 18, [0xd9b3a0, 0xffffff], { x: -0.9, y: 0.05, z: 0.6, up: 2.4, wide: 4, size: 0.14, life: 0.6, seed: 97 });
  // Turns the whole body about its middle, which is then at [x, y, z].
  const turn = (x, y, z, rx, rz) => { sam.lean.rotation.set(rx, 0, rz); const c = new THREE.Vector3(0, 1.3, 0).applyEuler(sam.lean.rotation); sam.lean.position.set(x - c.x, y - c.y, z - c.z); };
  const loose = (x, y, z, rx, ry, rz) => { board.position.set(x, y, z); board.rotation.set(rx, ry, rz); };
  const wild = (a, r, e = 30) => [[r + 14 * Math.sin(a * 21), 20, e], [r - 14 * Math.sin(a * 19), 26, e]];
  // Four ways to fall; each lands 0.2 s in.
  const FALL = [
    (a, k) => { sam.pose({ hip: [0, 1.32, 0], feet: [[-0.34, 0.5, 0.3], [0.34, 0.3, 0.1]], pitch: 10, arms: wild(a, 140) }); turn(mix(0.35, 0.05, k), mix(2.5, 0.5, k), mix(3.0, 1.0, k), 0, mix(2.7, 1.62, k)); loose(mix(-0.8, -1.7, k), mix(3.5, 0.5, k * k), mix(3.4, 0.4, k), a * 13 + 1, 0.5, a * 5 + 0.4); },
    (a, k) => { sam.pose({ hip: [0, 1.3, 0], feet: [[-0.3, 0.2, -0.1], [0.3, 0.34, -0.2]], pitch: 0, arms: wild(a, 128) }); turn(0, mix(2.0, 0.42, k), mix(0.2, 1.5, k), mix(0.35, 1.5, k), 0.12); loose(mix(0, 0.6, k), 0.3 + 5 * a - 9 * a * a, -a * 3, a * 16, 0, 0.6); },
    (a, k) => { sam.pose({ hip: [0, mix(1.5, 0.44, k), -0.1], feet: [[-mix(0.42, 1.0, k), 0.2, 0.1], [mix(0.42, 0.98, k), 0.2, 0]], pitch: 16, roll: 10 * Math.sin(a * 18), arms: wild(a, 100) }); loose(0.7 + a * 3.4, 0.19, 0.1, 0, 0, 0); },
    (a, k) => { const y = mix(1.75, 0.34, k) + 0.1 * Math.abs(Math.sin(Math.max(0, a - 0.2) * 14)) * Math.exp(-Math.max(0, a - 0.2) * 9), rest = ease((a - 0.3) / 0.5); sam.pose({ hip: [0, y, -0.1], feet: [[-0.36, mix(y - 1.1, 0.2, k), mix(0.2, 0.92, k)], [0.36, mix(y - 1.0, 0.24, k), mix(0.3, 0.96, k)]], pole: [0.35, 1, 0.2], pitch: mix(-26, 4, rest), roll: 4 * Math.sin(a * 5) * rest, twist: 8, arms: wild(a, mix(120, 26, rest), 20).map((x) => [mix(x[0], 30, rest), mix(x[1], -14, rest), 14]) }); const s = Math.min(a, 0.7); loose(0.3 + s * 4.2, 0.19 + Math.max(0, 1.6 * s - 4 * s * s), 0.2 + s * 2.2, s * 9 * (a < 0.7 ? 1 : 0), 0.4, 0); board.visible = a < 0.7; },
  ];
  world.tick = (t, line) => {
    const own = t - line.start, a = line.act, look = sam.body.rotation.y * DEG, riding = ['film', 'bend', 'wait', 'land'].includes(a), good = riding && a !== 'film'; board.visible = true; world.air = 0;
    sam.lean.position.set(0, 0, 0); sam.g.scale.setScalar(0.8); sam.g.position.set(a === 'film' ? -1.1 : -0.95, 0, 0); sam.g.rotation.y = 0; phone.visible = a === 'film'; under.visible = riding; under.scale.setScalar(0.95); under.position.set(0, -0.06, 0); if (riding) bot.g.position.set(1.12, 0.25 + 0.012 * Math.sin(t * 31), 0);
    let dizzy = 0, rolled = 0; const fall = (n, s) => { FALL[n](s, clamp(s / 0.2) ** 1.7); if (s > 0.2) world.shake = 0.22 * Math.exp(-(s - 0.2) * 12); };
    if (a === 'falls') { const n = Math.min(3, Math.floor(t / STEP)); sam.g.position.x = -0.35; sam.g.rotation.y = [0.1, 0.1, 0.25, 0.3][n]; fall(n, t - n * STEP); bot.g.position.set(1.5, 0, -0.9); rolled = n * 7; }
    else if (a === 'mistake' || a === 'ow') { const s = a === 'ow' ? own : t - 3 * STEP; sam.g.rotation.y = 0.3; fall(3, s); bot.g.position.set(1.25, 0, -0.7); dizzy = clamp((s - 0.3) * 5); rolled = a === 'ow' ? 5 : 21; }
    else if (riding) {
      const k = good ? moment(t) : own + 0.05, m = kickflip(k, good ? KNEES.pro : KNEES.stiff, { air: good ? 1.05 : 0.5 }), b = m.body, joy = good ? ease((t - hit - 0.12) / 0.25) : 0; rolled = k * 3.2 + (good ? 37 : 0);
      if (joy) b.arms = b.arms.map((x, i) => [mix(x[0], 150 + 14 * Math.sin(t * 14 + i * 2), joy), mix(x[1], 6, joy), mix(x[2], 14, joy)]); b.pitch = mix(b.pitch, 2, joy); if (a === 'bend') b.arms = b.arms.map((x) => [x[0] + 10, x[1], x[2]]);
      sam.pose(b); loose(0, m.board.y, 0, m.board.flip / DEG, 0, m.board.pitch / DEG); sam.g.rotation.y = good ? 0.42 : 0.3; sam.head.rotation.x += k < 1.5 ? 0.16 : 0; world.air = good ? m.up * 0.4 : 0; if (t > hit) world.shake = Math.max(world.shake, 0.2 * Math.exp(-(t - hit) * 9));
    } else {
      const kneeing = a === 'myknees', bend = kneeing ? 12 + 26 * Math.max(0, Math.sin(own * 9)) : 9, h = 0.13 + 1.2 * Math.cos(bend / DEG / 2), up = (i) => Math.max(13, Math.abs(sam.arms[i].rotation.z) * DEG);
      sam.pose({ hip: [0, h - 0.02 + 0.008 * Math.sin(t * 2.6), -0.02 - bend * 0.003], feet: [[-0.2, 0.13, 0], [0.2, 0.13, 0.03]], pitch: kneeing ? 16 : 2, twist: look, arms: [0, 1].map((i) => [up(i), kneeing ? 24 : 8, 16]) }); if (kneeing) sam.head.rotation.x += 0.42; loose(-0.35, 0.19, -0.75, 0, 0.12, 0); rolled = a === 'myknees' ? 5 : 0; if (t > at('land')) rolled = 45;
    }
    place.roll(rolled); sam.g.updateMatrixWorld(true); sam.head.getWorldPosition(down); stars.forEach((m, i) => { m.visible = dizzy > 0; const r = t * 5 + i * Math.PI / 2; m.position.set(down.x + 0.72 * Math.cos(r), down.y + 1.12 + 0.08 * Math.sin(r * 2), down.z + 0.6 * Math.sin(r)); m.rotation.set(r, r * 1.3, 0); m.scale.setScalar(Math.max(0.01, dizzy)); });
  };
}

// "Someone just created an MCP for learning": a plug on a cable from the word LEARNING, which goes into Claude's head.
function plug() {
  glassStage('#2b3040'); const dust = drifting(26, 0, 0xffc9a8), into = wordAt(lines[1], 'me') + 0.05, over = lines[1].end, up = lines[0].words.at(-1).s, HEAD = 2.0, SIZE = 1.16, X = 0.86;
  const title = word(scene, 'LEARNING', 0.565, () => glow(0xf3eee4, 0.1), 0.42); title.position.set(0, 6.05, -1.5); const DIM = new THREE.Color(0x6b7288), LIT = new THREE.Color(0xf3eee4), HOT = new THREE.Color(0xff8a55);
  const p = group(scene), shell = mat(0xf3eee4, { roughness: 0.35 }), steel = mat(0xc3cad8, { roughness: 0.25, metalness: 0.5 }), dark = mat(0x23283a, { roughness: 0.5 });
  mesh(box(1.9, 1.05, 0.86, 0.2), shell, 0, 0, 0, p); mesh(box(1.3, 0.2, 0.66, 0.08), dark, 0, -0.56, 0, p); for (const x of [-0.36, 0.36]) mesh(box(0.2, 0.62, 0.12, 0.03), steel, x, -0.9, 0, p); for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.2 - i * 0.022, 0.23 - i * 0.022, 0.11, 20), dark, 0, 0.58 + i * 0.13, 0, p);
  const label = word(p, 'MCP', 0.56, () => glow(0xd97757, 0.35), 0.16); label.position.set(0, 0, 0.45);
  const cord = mat(0x4a5168, { roughness: 0.55, emissive: 0xff7a40, emissiveIntensity: 0 }), cable = mesh(new THREE.BufferGeometry(), cord), pulse = mesh(ball(0.2), new THREE.MeshBasicMaterial({ color: 0xffe2c8 })), from = new THREE.Vector3(0, 5.78, -1.5), top = new THREE.Vector3(), way = new THREE.Vector3(); pulse.castShadow = false;
  // What comes out: things to learn about.
  const things = [[-1.7, 4.85, -1.0], [-0.75, 4.0, -0.7], [-0.55, 5.05, -1.4], [1.8, 4.75, -1.0], [-1.85, 3.55, -1.2]].map((home, i) => { const g = group(scene, ...home); g.home = new THREE.Vector3(...home); g.i = i; return g; }), FAR = [[-2.6, 2.15, -5], [0.1, 1.75, -5.5], [2.8, 0.75, -5], [2.6, 2.2, -5], [-2.7, 0.8, -5]];
  { const [planet, atom, dna, heart, bars] = things, add = (geo, c, x, y, z, g, k = 0.25) => { const m = mesh(geo, glow(c, k), x, y, z, g); m.castShadow = false; return m; };
    add(ball(0.36), 0xf0b35a, 0, 0, 0, planet); const ring = add(new THREE.TorusGeometry(0.58, 0.055, 10, 48), 0xffe3b5, 0, 0, 0, planet); ring.rotation.set(1.25, 0.3, 0); ring.scale.z = 0.4;
    add(ball(0.15), 0xff7a4d, 0, 0, 0, atom); for (let i = 0; i < 3; i++) { const o = group(atom); o.rotation.set(1.1, 0, i * Math.PI / 3); add(new THREE.TorusGeometry(0.44, 0.022, 8, 48), 0x8fc7ff, 0, 0, 0, o); add(ball(0.065), 0xffffff, 0.44, 0, 0, o); }
    for (let i = 0; i < 11; i++) { const a = i * 0.58, y = (i - 5) * 0.115; for (const s of [0, Math.PI]) add(ball(0.075), s ? 0x5fd39a : 0xff8fae, 0.25 * Math.cos(a + s), y, 0.25 * Math.sin(a + s), dna); if (i % 2) { const b = add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), 0xe9e4da, 0, y, 0, dna); b.rotation.set(0, -a, Math.PI / 2, 'YXZ'); } }
    const h = new THREE.Shape(); h.moveTo(0, -0.36); h.bezierCurveTo(-0.62, 0.02, -0.4, 0.46, 0, 0.18); h.bezierCurveTo(0.4, 0.46, 0.62, 0.02, 0, -0.36); add(new THREE.ExtrudeGeometry(h, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4 }), 0xe8505b, 0, 0, -0.07, heart);
    [0.24, 0.5, 0.36, 0.7].forEach((v, i) => add(box(0.13, v, 0.13, 0.03), [0x5b8def, 0xd97757, 0x5fd39a, 0xf0b35a][i], (i - 1.5) * 0.18, v / 2 - 0.3, 0, bars)); }
  burst(into, 70, [0xffe2c8, 0xd97757, 0xffffff, 0x8fc7ff], { x: X, y: HEAD + 0.5, z: -1.6, up: 6, wide: 5, size: 0.15, life: 1.2, seed: 61 });
  world.tick = (t) => {
    drift(dust, t); const show = t < over, a = t - into, lit = ease(a / 0.35), k = clamp(t / 0.62), swing = Math.exp(-t * 1.5); for (const o of [title, p, cable]) o.visible = show; pulse.visible = show && a > 0 && a < 0.34;
    $('#sky').style.background = `radial-gradient(circle at 50% 36%,rgb(${[[43, 122], [48, 66], [64, 74]].map(([x, y]) => Math.round(mix(x, y, show ? lit : 0.6))).join()}),#12141c ${Math.round(48 + 14 * (show ? lit : 0.7))}%,#050609)`;
    if (show) { bot.g.scale.setScalar(SIZE); bot.g.position.set(X, 0, 0); if (a > 0.42) bot.face({ ...MOOD.happy, lx: 0, ly: 0 }, t, 2, 0); } else bot.g.scale.setScalar(1);
    // In past the camera, swinging, to hang over Claude; then up a little, and in.
    const wait = ease((a + 0.24) / 0.14), drop = clamp((a + 0.09) / 0.09) ** 2, y = a < 0 ? mix(mix(4.2, 4.5, wait), HEAD + 0.62, drop) : HEAD + 0.62 + 0.12 * Math.exp(-a * 9) * Math.sin(a * 34);
    p.position.set(mix(-0.72, X, ease(k)) + 0.85 * swing * Math.sin(t * 5.2) * k, mix(3.95, y, ease(k)) + 0.1 * Math.sin(t * 4) * swing, mix(6.2, 0, ease(k)) + 0.2 * Math.sin(t * 6) * swing); p.rotation.set(mix(0.35, 0, ease(k)), mix(0.5, 0, ease(k)), mix(-0.6, 0, ease(k)) + 0.34 * swing * Math.cos(t * 5.2) * k * (1 - drop) + (a > -0.24 && a < -0.09 ? 0.05 * Math.sin(t * 70) : 0)); p.scale.setScalar(1);
    p.updateMatrixWorld(true); top.set(0, 1.0, 0); p.localToWorld(top); way.set(0, 2.1, 0); p.localToWorld(way);
    const curve = new THREE.CubicBezierCurve3(top, way, new THREE.Vector3(from.x + 0.35 * swing * Math.sin(t * 5), from.y - 0.7, from.z + 0.3), from); cable.geometry.dispose(); cable.geometry = new THREE.TubeGeometry(curve, 36, 0.085, 10); cord.emissiveIntensity = 0.9 * clamp(a / 0.2) * (0.75 + 0.25 * Math.sin(t * 30)); if (pulse.visible) pulse.position.copy(curve.getPoint(clamp(a / 0.3)));
    // LEARNING wakes as it is said, and burns once the plug is in, from the cable out.
    title.letters.forEach((m, i) => { const w = clamp((t - up - i * 0.03) / 0.1) * 0.45, b = a - 0.26 - Math.abs(i - 3.5) * 0.035, on = clamp(b / 0.08), j = t - up - i * 0.03; m.position.y = m.home.y + (j > 0 ? 0.22 * Math.exp(-j * 7) * Math.abs(Math.sin(j * 13)) : 0) + (b > 0 ? 0.4 * Math.exp(-b * 6) * Math.abs(Math.sin(b * 12)) : 0); m.scale.setScalar(1 + (b > 0 ? 0.3 * Math.exp(-b * 7) * Math.cos(b * 18) : 0)); m.material.color.copy(DIM).lerp(LIT, Math.max(w, on)); m.material.emissive.copy(m.material.color).lerp(HOT, 0.35 * on); m.material.emissiveIntensity = 0.08 + 0.4 * w + 0.45 * on + (b > 0 ? 0.9 * Math.exp(-b * 5) : 0); });
    things.forEach((g) => { const b = a - 0.05 - g.i * 0.045, s = back(b / 0.32), f = out(b / 0.4); g.visible = b > 0; if (!show) { const [x, y, z] = FAR[g.i]; g.position.set(x, y + 0.16 * Math.sin(t * 1.3 + g.i * 2), z); g.rotation.set(0.2 * Math.sin(t + g.i), g.i === 3 ? 0.5 * Math.sin(t * 2) : t * 0.9 + g.i, 0.2 * Math.sin(t * 1.1 + g.i)); g.scale.setScalar(1.25); return; } g.position.set(mix(X, g.home.x, f), mix(HEAD, g.home.y, f) + Math.sin(f * Math.PI) * 0.9 + 0.08 * Math.sin(t * 2.4 + g.i), mix(0, g.home.z, f)); g.rotation.set(0.15 * Math.sin(t * 2 + g.i), g.i === 3 ? 0.5 * Math.sin(t * 3) : t * 1.6 + g.i, 0.2 * Math.sin(t * 1.7 + g.i) + (1 - f) * 4); g.scale.setScalar(Math.max(0.01, s * 1.12 * (g.i === 3 ? 1 + 0.1 * Math.max(0, Math.sin(t * 11)) : 1))); });
    if (show && a > -0.09 && a < 0.7) { const u = a < 0 ? 0 : 0.3 * Math.exp(-a * 8) * Math.cos(a * 26); bot.lean.scale.set(1 + u * 0.6, 1 - u, 1); }
    world.shake = show && a > 0 ? 0.3 * Math.exp(-a * 9) : 0;
  };
}

function glassStage(tint) {
  $('#sky').style.background = `radial-gradient(circle at 50% 36%,${tint},#12141c 48%,#050609)`;
  const glass = new Reflector(new THREE.CircleGeometry(14, 64), { textureWidth: 540, textureHeight: 960, color: 0x9a9a9a }); glass.rotation.x = -Math.PI / 2; glass.position.y = -0.03; scene.add(glass);
  const veil = mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 0.6, transparent: true, opacity: 0.6 }), 0, -0.02, 0); veil.rotation.x = -Math.PI / 2;
}

function lab() {
  glassStage('#2b2f3d');
  const dust = drifting(24, 0, 0xffc9a8);
  // The hook: the name of the algorithm, out of order, sorts itself.
  const LET = Array(9).fill(0xf3eee4), title = [word(scene, 'QUICK', 1.0, (i) => glow(LET[i], 0.12), 0.5), word(scene, 'SORT', 1.0, (i) => glow(LET[i + 5], 0.12), 0.5)];
  const HOT = new THREE.Color(0xd97757), spots = title.flatMap((w, n) => w.letters.map((m) => { m.y0 = n ? 4.35 : 5.85; return m; })), lock = lines[0].words[0].e + 0.42;
  const deals = [[6, 2, 8, 0, 4, 7, 1, 5, 3]]; { const a = deals[0].slice(); for (let i = 0; i < 9; i++) { const j = a.indexOf(i); if (j !== i) { [a[i], a[j]] = [a[j], a[i]]; deals.push(a.slice()); } } }
  const N = 32, order = [17, 4, 22, 9, 30, 13, 2, 26, 7, 19, 11, 28, 1, 24, 15, 6, 21, 10, 29, 3, 18, 8, 25, 14, 31, 5, 20, 12, 27, 23, 32, 16];
  const W = 4.5, G = act('go'), start = G.voice + 0.1, rate = 120 / (G.end - 0.05 - start), slow = 376 / (act('score').start - 0.3 - (start + 120 / rate)), score = act('score').start;
  const rows = [[order, 5.4], [[...order].sort((a, b) => a - b), 3.38]].map(([input, y], r) => {
    const run = trace('quick', input); const at = [0]; const done = [new Set()]; let n = 0;
    run.steps.forEach((s, i) => { done[i + 1] = done[i]; if (s.op === 'compare') { n++; at[n] = i; } });
    const g = group(scene, 0, y, -0.8); mesh(box(W + 0.3, 0.1, 0.5, 0.04), 0x1a1d28, 0, -0.06, 0, g);
    const bars = Array.from({ length: N }, (_, i) => { const m = mesh(new THREE.BoxGeometry(W / N - 0.025, 1, 0.3), mat(0xffffff), (i + 0.5) * W / N - W / 2, 0, 0, g); m.geometry.translate(0, 0.5, 0); return m; });
    return { run, at, bars, g, y, total: n, cur: input.slice() };
  });
  const hud = $('#hud'); hud.innerHTML = [0, 1].map((r) => `<div class="hud" id="l${r}" style="left:95px"><span class="pill" style="background:#f3eee4;color:#12141c">${r ? 'ALREADY SORTED' : 'SHUFFLED'}</span></div><div class="hud" id="c${r}" style="right:95px;text-align:right"></div>`).join('') + [0, 1].map((i) => `<div class="hud" id="g${i}"></div>`).join('');
  const px = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
  const PIV = new THREE.Color(0xffffff), CMP = new THREE.Color(0xff7a45), DONE = new THREE.Color(0x4fe07f), IDLE = [new THREE.Color(0x9aa3b8), new THREE.Color(0x9aa3b8)];
  const D = lines[1].start, closeAt = lines.find((l) => l.panel === 'algo')?.start ?? 1e9;
  burst(start + 120 / rate, 50, FUN, { y: 5.6, z: -0.3, up: 4.5, wide: 5, size: 0.15, life: 1.6, seed: 4 });
  // The explanation: seven numbers. Each stage says where every number stands (x), how far it is lifted, and its colour.
  // The order after the first split is what the real partition leaves: 2 1 3 | 4 | 6 7 5.
  const A = [5, 2, 7, 1, 6, 3, 4], TINT = { n: 0xb9c0d2, p: 0xff7a45, s: 0x6fa8ff, b: 0xf0c48a, d: 0x4fe07f }, slot = (i) => (i - 3) * 0.62;
  const said = (a, w) => wordAt(act(a), w), row7 = (o, up) => (v) => [slot(o.indexOf(v)), v === up ? 0.3 : 0, v === up ? 'p' : 'n'];
  const S7 = [1, 2, 3, 4, 5, 6, 7], cutAt = (o, p, big) => (v) => { const i = o.indexOf(v), k = o.indexOf(p); return [slot(i) + (i < k ? -0.2 : i > k ? 0.2 : 0), 0, i < k ? 's' : i > k ? (big ? 'b' : 'n') : big ? 'd' : 'p']; };
  const A2 = [2, 1, 3, 4, 6, 7, 5], many = act('every'), step = (many.voiceEnd - many.voice) / 6;
  const stages = [[act('pick').start, row7(A)], [said('pick', 'last'), row7(A, 4)], [said('part', 'smaller'), (v) => (v < 4 ? cutAt(A2, 4)(v) : v === 4 ? [slot(6), 0.3, 'p'] : [slot({ 7: 3, 5: 4, 6: 5 }[v]), 0, 'n'])], [said('part', 'bigger'), cutAt(A2, 4, 1)],
    [act('sorted').start, row7(S7)], [said('sorted', 'biggest'), row7(S7, 7)], [said('stuck', 'everything'), cutAt(S7, 7, 1)],
    ...[6, 5, 4, 3, 2, 1].map((p, i) => [many.voice + i * step, (v) => [slot(v - 1) + (v >= 7 ? 0.2 : 0), v === p ? 0.3 : 0, v > p ? 'd' : v === p ? 'p' : 's']]),
    [act('random').start, row7(S7)], ...[2, 6, 3, 5, 1, 4].map((p, i) => [said('random', 'random') - 0.3 + i * 0.08, row7(S7, p)]), [said('random', 'splits'), cutAt(S7, 4, 1)]].sort((a, b) => a[0] - b[0]);
  const NOTES = [[said('pick', 'last') + 0.05, said('part', 'smaller'), 0, slot(6) - 0.35, 'THE PIVOT', 'p'], [said('part', 'smaller') + 0.1, act('halves').start, 0, -1.45, 'SMALLER', 's'], [said('part', 'bigger') + 0.1, act('halves').start, 1, 1.45, 'BIGGER', 'b'],
    [act('halves').start, act('sorted').start, 0, -1.45, '3 TO GO', 's'], [act('halves').start + 0.1, act('sorted').start, 1, 1.45, '3 TO GO', 'b'], [said('sorted', 'biggest') + 0.05, said('stuck', 'everything'), 0, slot(6) - 0.35, 'THE PIVOT', 'p'],
    [said('stuck', 'everything') + 0.1, many.voice, 0, -0.5, 'STILL 6 TO GO', 's'], [said('stuck', 'one'), many.voice, 1, 1.95, 'DONE', 'd'], ...[5, 4, 3, 2, 1, 0].map((n, i) => [many.voice + i * step, i === 5 ? act('score').start : many.voice + (i + 1) * step, 0, 0, n ? `ROUND ${i + 2} · STILL ${n} TO GO` : 'ROUND 7 · DONE', n ? 's' : 'd']),
    [said('random', 'splits') + 0.1, 1e9, 0, -1.45, '3 TO GO', 's'], [said('random', 'splits') + 0.1, 1e9, 1, 1.45, '3 TO GO', 'b']];
  const blocks = S7.map((v) => {
    const h = 0.55 + v * 0.29, g = group(scene, 0, 4.3, -0.8), m = mesh(box(0.56, h, 0.4, 0.06), mat(TINT.n), 0, h / 2, 0, g); const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.font = '900 112px R'; c.textAlign = 'center'; c.fillStyle = '#12141c'; c.fillText(v, 64, 104);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, 0.31, 0.21, g).castShadow = false; return { v, g, m };
  });
  const shelf = mesh(box(W + 0.5, 0.1, 0.55, 0.04), 0x1a1d28, 0, 4.24, -0.8), from = new THREE.Color(), to = new THREE.Color();
  const swap = lines.flatMap((l) => (l.shot === 'split' && l.big ? [l.start + l.big[0][0]] : []))[0] ?? 1e9; // then the lesson's own bars come up where these stood
  function explain(t) {
    const on = world.shot === 'split' && t < swap + 0.06, left = 1 - ease((t - swap + 0.2) / 0.22); shelf.visible = on; const n = Math.max(0, stages.findLastIndex((x) => t >= x[0])), quick = (stages[n + 1]?.[0] ?? 1e9) - stages[n][0] < 0.12 ? 0.07 : 0.26;
    blocks.forEach(({ v, g, m }, i) => {
      g.visible = on; g.scale.y = Math.max(0.01, left); const b = stages[n][1](v), a = (stages[n - 1] ?? stages[n])[1](v), k = ease((t - stages[n][0] - (quick > 0.1 ? i * 0.012 : 0)) / quick), hop = Math.abs(a[0] - b[0]) > 0.3 ? Math.sin(k * Math.PI) * 0.35 : 0, drop = n ? 1 : back((t - stages[0][0] - i * 0.04) / 0.3);
      g.position.set(mix(a[0], b[0], k), 4.3 + mix(a[1], b[1], k) + hop + (1 - drop) * 3, -0.8 + hop * (i % 2 ? 1.4 : 0.5)); m.material.color.copy(from.set(TINT[a[2]])).lerp(to.set(TINT[b[2]]), k); m.material.emissive.copy(m.material.color); m.material.emissiveIntensity = b[2] === 'p' ? 0.5 : 0.14;
    });
    for (let i = 0; i < 2; i++) { const l = $(`#g${i}`), x = NOTES.findLast((q) => q[2] === i && t >= q[0] && t < q[1]); l.style.display = on && x && t < swap - 0.25 ? '' : 'none'; if (!x) continue; const [X, Y] = px(x[3], 4.0, -0.7), q = x[4].startsWith('ROUND') ? 1 : back((t - x[0]) / 0.2); l.innerHTML = `<span class="pill" style="background:#${TINT[x[5]].toString(16).padStart(6, '0')};color:#12141c">${x[4]}</span>`; l.style.left = `${X}px`; l.style.top = `${Y - 24}px`; l.style.transform = `translateX(-50%) scale(${Math.max(0, q)})`; }
  }
  // Both lists run at one speed until the shuffled one is done; the rest is slowed down so it can be explained.
  const counted = (t) => { const d = start + 120 / rate; return t < d ? (t - start) * rate : 120 + (t - d) * slow; };
  world.tick = (t, line) => {
    const show = t < closeAt; drift(dust, t);
    { const k = clamp((t + 0.12) / (lock + 0.12)) * (deals.length - 1), n = Math.min(deals.length - 2, Math.floor(k)), f = ease((k - n) * 1.25), gone = t - D + 0.12;
      spots.forEach((m, i) => { const a = spots[deals[n].indexOf(i)], b = spots[deals[n + 1].indexOf(i)], hop = a === b ? 0 : Math.sin(f * Math.PI), c = t - lock, s = 1 + 0.22 * hop + (c > 0 ? 0.3 * Math.exp(-c * 7) * Math.cos(c * 22) : 0);
        m.parent.position.set(0, 0, -0.9); m.castShadow = false; m.position.set(mix(a.home.x, b.home.x, f), mix(a.y0, b.y0, f) + 0.08 * Math.sin(t * 5 + i) + (gone > 0 ? gone * gone * 60 : 0), hop * (i % 2 ? 1.6 : 0.7)); m.rotation.set(0, hop * 0.7, (c < 0 ? 0.1 * Math.sin(t * 22 + i) : 0)); m.scale.setScalar(s); const heat = Math.min(1, hop * 1.4 + (c > 0 ? 1.2 * Math.exp(-c * 3) : 0)); m.material.color.set(0xf3eee4).lerp(HOT, heat); m.material.emissive.copy(m.material.color); m.material.emissiveIntensity = 0.12 + 0.5 * heat; m.visible = gone < 0.4 && world.shot !== 'botx'; }); }
    hud.style.display = show ? '' : 'none';
    if (world.shot !== 'race' && world.shot !== 'split') hud.style.display = 'none';
    rows.forEach((row, r) => {
      row.g.visible = world.shot === 'race'; for (const q of ['l', 'c']) $(`#${q}${r}`).style.visibility = row.g.visible ? '' : 'hidden'; const drop = back((t - D + 0.32 - r * 0.12) / 0.42); row.g.position.y = row.y + (1 - drop) * 3;
      const n = Math.floor(clamp(counted(t), 0, row.total)), over = counted(t) >= row.total, s = n ? row.run.steps[row.at[n]] : null;
      const a = over ? row.run.output : s ? s.array : row.run.input;
      row.bars.forEach((b, i) => {
        const wave = t < start ? 1 + 0.1 * Math.sin(t * 7 - i * 0.35) : 1; const h = 0.1 + a[i] / N * 1.28;
        b.scale.y = h * wave * clamp((t - D + 0.32) * 4 - i * 0.03, 0.05, 1);
        const c = over ? DONE : s && i === s.j ? PIV : s && i === s.i ? CMP : IDLE[r]; b.material.color.copy(c).multiplyScalar(0.75); b.material.emissive.copy(c); b.material.emissiveIntensity = over ? 0.35 + 0.5 * Math.exp(-(t - start - (r ? 120 / rate + 376 / slow : 120 / rate)) * 4) : s && (i === s.i || i === s.j) ? 0.8 : 0.22;
        b.position.z = !over && s && (i === s.i || i === s.j) ? 0.12 : 0;
      });
      const p = px(0, row.y + 1.6, -0.8); const k = back((t - lines[1].words.filter((w) => w.hot)[r].s) / 0.25);
      const l = $(`#l${r}`); l.style.top = `${p[1] - 30}px`; l.style.transform = `scale(${Math.max(0, k)})`; l.style.transformOrigin = '0 50%';
      const c = $(`#c${r}`); const S = t > score ? 1 + 0.5 * back((t - score) / 0.3) : 1; c.style.top = `${p[1] - 20}px`; c.style.transform = `scale(${S})`; c.style.transformOrigin = '100% 60%';
      c.style.display = t < start ? 'none' : ''; c.style.color = over ? (r ? '#ff8a70' : '#7dffa6') : '#ffffff'; c.innerHTML = `${n} checks${over && !r && t < score ? ' ✓' : ''}`;
    });
    explain(t);
    world.shake = t - D > 0.12 ? 0.18 * Math.exp(-(t - D - 0.12) * 9) : 0;
  };
}

// ---------- the study-app openings: one phone or one padlock, then the same story
const GLYPH = { // drawn on a 100 x 100 square
  cards(c) { for (const [r, o, x] of [[-0.32, 0.5, 36], [0.14, 1, 60]]) { c.save(); c.translate(x, 51); c.rotate(r); c.beginPath(); c.roundRect(-18, -26, 36, 52, 7); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 8; c.stroke(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = o; c.fill(); c.restore(); } },
  check(c) { c.lineWidth = 13; c.beginPath(); c.moveTo(25, 53); c.lineTo(43, 70); c.lineTo(76, 32); c.stroke(); },
  ask(c) { c.font = '900 72px R'; c.fillText('?', 50, 76); }, grade(c) { c.font = '900 52px R'; c.fillText('A+', 50, 69); }, words(c) { c.font = '900 54px R'; c.fillText('Aa', 50, 69); },
  timer(c) { c.lineWidth = 9; c.beginPath(); c.arc(50, 54, 25, 0, 7); c.moveTo(50, 54); c.lineTo(50, 40); c.moveTo(50, 54); c.lineTo(61, 60); c.moveTo(42, 20); c.lineTo(58, 20); c.stroke(); },
  book(c) { c.beginPath(); c.roundRect(18, 28, 30, 44, 5); c.roundRect(52, 28, 30, 44, 5); c.fill(); }, notes(c) { c.lineWidth = 9; c.beginPath(); for (const [y, x] of [[32, 76], [50, 76], [68, 56]]) { c.moveTo(25, y); c.lineTo(x, y); } c.stroke(); },
  star(c) { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 14 : 32, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(50 + r * Math.cos(a), 52 + r * Math.sin(a)); } c.fill(); },
};
const ICONS = [['cards', 0x5b6ef5], ['check', 0x3fb87c], ['ask', 0x9b6bf0], ['book', 0xe0a13a], ['grade', 0xe35d6a], ['timer', 0x2fa6b8], ['words', 0x4b8bf0], ['notes', 0x6c7690], ['star', 0xe58a3c]];
function sticker(draw, w, parent, z, color = '#fff') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 200; const c = cv.getContext('2d'); c.scale(2, 2); c.fillStyle = c.strokeStyle = color; c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center'; draw(c);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const m = mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, 0, z, parent); m.castShadow = false; return m;
}
function phone(badges) {
  const g = group(scene, 0.35, 0, -1.7), body = group(g); mesh(box(3.7, 6.7, 0.34, 0.16), mat(0x2a2e3a, { roughness: 0.3 }), 0, 3.4, 0, body);
  mesh(box(3.42, 6.42, 0.05, 0.02), mat(0x141a2e, { emissive: 0x27345e, emissiveIntensity: 0.9 }), 0, 3.4, 0.17, body).castShadow = false; mesh(box(0.95, 0.2, 0.04, 0.02), 0x050609, 0, 6.33, 0.2, body);
  const icons = ICONS.map(([n, col], i) => { const o = group(scene, 0.35 + (i % 3 - 1) * 1.06, 5.62 - Math.floor(i / 3) * 0.98, -1.42); o.home = o.position.clone(); mesh(box(0.8, 0.8, 0.14, 0.07), mat(col, { emissive: col, emissiveIntensity: 0.35 }), 0, 0, 0, o); sticker(GLYPH[n], 0.72, o, 0.08);
    if (badges) { mesh(ball(0.17, 20), mat(0xf3eee4, { emissive: 0xf3eee4, emissiveIntensity: 0.5 }), -0.38, 0.38, 0.1, o).scale.z = 0.4; sticker((c) => { c.lineWidth = 17; c.beginPath(); c.moveTo(30, 30); c.lineTo(70, 70); c.moveTo(70, 30); c.lineTo(30, 70); c.stroke(); }, 0.24, o, 0.18, '#12141c').position.set(-0.38, 0.38, 0.18); }
    return o; });
  return { g, body, icons };
}
// "Someone just killed study apps": Claude lands on the phone.
function crush() {
  glassStage('#33304a'); const { g, body, icons } = phone(false), hit = wordAt(lines[0], 'killed') + 0.06, over = lines.findLast((l) => l.shot === 'stone').end, dust = drifting(20, 0, 0xffc9a8);
  burst(hit, 80, [0x2a2e3a, 0x5b6ef5, 0xd97757, 0xffffff], { x: 0.35, y: 0.6, z: -0.9, up: 7, wide: 6, size: 0.2, life: 1.3, seed: 31 });
  world.tick = (t) => {
    drift(dust, t); const a = t - hit, k = clamp((t + 0.08) / (hit + 0.08)), feet = a < 0 ? mix(6.9, 0, k ** 5) : 0, back1 = ease((a - 0.5) / 0.35);
    g.visible = t < over; body.scale.y = a < 0 ? Math.min(1, Math.max(0.03, feet / 6.75)) : 0.03; body.scale.x = 1 + 0.12 * (1 - body.scale.y);
    icons.forEach((o, i) => { o.visible = a < 1.2 && g.visible; if (feet > 6.75 && a < 0) { o.position.copy(o.home); o.rotation.set(0, 0, 0.05 * Math.sin(t * 16 + i * 2)); } else if (a < 0) { o.position.y = o.home.y * body.scale.y; } else fling(o, i, a, { up: 7, wide: 6, near: 8 }); });
    bot.g.position.set(mix(0.45, 1.0, back1), a < 0 ? feet + 0.1 : mix(0.2, 0, back1) + Math.sin(back1 * Math.PI) * 0.7, mix(-1.5, 0, back1)); bot.g.scale.setScalar(mix(1.75, 1, back1));
    if (a > 0 && a < 0.5) { const u = 0.32 * Math.exp(-a * 8) * Math.cos(a * 24); bot.lean.scale.set(1 + u * 0.7, 1 - u, 1); }
    world.shake = a > 0 ? 0.34 * Math.exp(-a * 8) : 0;
  };
}
// "Delete your study apps": the icons wobble like on a phone, then go.
function wipe() {
  glassStage('#33304a'); const { g, body, icons } = phone(true), from = wordAt(lines[0], 'study') + 0.1, over = lines[1].end, dust = drifting(20, 0, 0xffc9a8), gone = (i) => from + i * 0.085;
  icons.forEach((o, i) => burst(gone(i), 9, [ICONS[i][1], 0xffffff], { x: o.home.x, y: o.home.y, z: -1.1, up: 2.5, wide: 2.4, size: 0.13, life: 0.6, seed: 40 + i }));
  world.tick = (t) => {
    drift(dust, t); g.visible = t < over; const fall = clamp((t - gone(9) - 0.25) / 0.5) ** 2; body.rotation.x = -fall * 1.45;
    icons.forEach((o, i) => { const a = t - gone(i); o.visible = a < 0.12; o.position.copy(o.home); o.rotation.set(0, 0, 0.075 * Math.sin(t * 24 + i * 2.1)); o.scale.setScalar(a < 0 ? 1 : Math.max(0.01, 1.25 - a * 10)); });
    world.shake = fall >= 1 ? 0.2 * Math.exp(-(t - gone(9) - 0.75) * 9) : 0;
  };
}
// "Learning is now open source": the padlock comes off the word.
function unlock() {
  glassStage('#3a2f3a'); const dust = drifting(20, 0, 0xffc9a8), open = wordAt(lines[0], 'open') + 0.05, over = lines[1].end, steel = mat(0xaab2c2, { roughness: 0.3, metalness: 0.35 });
  const rows = [['LEARN', 6.0], ['ING', 4.7]].map(([w, y]) => { const r = word(scene, w, 0.88, () => glow(0xf3eee4, 0.1), 0.45); r.position.set(0, y, -1.6); return r; }), DIM = new THREE.Color(0x7d849a), LIT = new THREE.Color(0xf3eee4);
  const lock = group(scene, 0, 4.85, -0.3), sh = group(lock, 0, 0.55, 0); mesh(box(2.0, 1.65, 0.6, 0.22), mat(0xd97757, { roughness: 0.4, emissive: 0xd97757, emissiveIntensity: 0.15 }), 0, -0.35, 0, lock); mesh(ball(0.2), 0x1a0f0c, 0, -0.22, 0.27, lock).scale.z = 0.3; mesh(box(0.14, 0.42, 0.06, 0.03), 0x1a0f0c, 0, -0.48, 0.3, lock);
  mesh(new THREE.TorusGeometry(0.62, 0.15, 14, 40, Math.PI), steel, 0, 0.42, 0, sh); for (const x of [-0.62, 0.62]) mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 16), steel, x, 0.16, 0, sh);
  burst(open, 60, [0xd97757, 0xffffff, 0xffb38a], { y: 4.8, z: -0.4, up: 5, wide: 6, size: 0.16, life: 1.3, seed: 51 });
  world.tick = (t) => {
    drift(dust, t); const a = t - open; sh.position.set(a > -0.1 ? 0.0 : 0, 0.55 + 0.45 * ease((a + 0.1) / 0.1), 0); sh.rotation.y = a > 0 ? -a * 9 : 0;
    lock.visible = a < 1.1; if (a < 0) { lock.position.set(0, 4.85, -0.3); lock.rotation.set(0, 0.25 * Math.sin(t * 9), 0.13 * Math.sin(t * 26)); lock.scale.setScalar(1 + 0.12 * clamp((t + 0.1) / open)); } else { lock.position.set(a * 1.6, 4.85 + 3.5 * a - 8 * a * a, -0.3 + a * 5); lock.rotation.set(a * 5, a * 3, a * 4); }
    rows.forEach((r, n) => { r.visible = t < over; r.letters.forEach((m, i) => { const b = a - (i + n * 5) * 0.035, on = clamp(b / 0.1), q = b > 0 ? 0.35 * Math.exp(-b * 7) * Math.cos(b * 20) : 0; m.position.y = m.home.y + (b > 0 ? 0.35 * Math.exp(-b * 6) * Math.abs(Math.sin(b * 12)) : 0.03 * Math.sin(t * 20 + i)); m.scale.setScalar(1 + q); m.material.color.copy(DIM).lerp(LIT, on); m.material.emissive.copy(m.material.color); m.material.emissiveIntensity = 0.1 + 0.35 * on + (b > 0 ? 0.8 * Math.exp(-b * 5) : 0); }); });
    world.shake = a > 0 ? 0.26 * Math.exp(-a * 9) : 0;
  };
}

// ---------- the lesson page's 3D pictures, filmed by capture.mjs: <picture>-<part>-<frame>.jpg at 30 a second
const S = '/marketing/reels/build/shots/', pics = {}, pad = (n) => String(n).padStart(3, '0');
const load = (n, ext = 'png') => pics[n] ?? new Promise((ok, no) => { const i = new Image(); i.onload = () => ok((pics[n] = i)); i.onerror = () => no(new Error(`no shot ${n}`)); i.src = `${S}${n}.${ext}`; });
// Parts played one after the other, without the still frames between them: '012' is the change to 3D and the first two steps.
const strip = (id, parts) => [...parts].flatMap((p, i) => Array.from({ length: p === '0' ? 38 : 26 }, (_, f) => `${id}-${p}-${pad(f)}`).slice(i ? 1 : 0, i < parts.length - 1 ? -4 : undefined));
const FILMS = lines.flatMap((l) => (l.film ?? []).map(([at, id, parts, speed = 1]) => ({ at: typeof at === 'string' ? l.words.find((x) => x.w.toLowerCase().startsWith(at)).s : l.start + at, id, names: strip(id, parts || '0'), speed: parts ? speed : 0 })));
const still = (film, a) => pics[film.names[clamp(Math.floor(a * 30 * film.speed), 0, film.names.length - 1)]];
await Promise.all([...new Set(FILMS.flatMap((x) => (x.speed ? x.names : x.names.slice(0, 1))))].map((n) => load(n, 'jpg')));
const filmNow = (t) => FILMS.findLast((x) => t >= x.at - 1e-6) ?? FILMS[0];

// Whole lessons being used (capture.mjs, use-<id>). A line's `use` is a list of [when, lesson, act, speed]: from then on that
// lesson plays from the start of that act, also through the next lines, until another one takes over. It holds at the end of the
// act, or plays on into the next ones when the act is written with a + (stage2+).
const USED = lines.flatMap((l) => (l.use ?? []).map(([at, id, name, speed = 1]) => ({ act: name.replace('+', ''), on: name.endsWith('+'), at: typeof at === 'string' ? l.words.find((x) => x.w.toLowerCase().startsWith(at)).s : l.start + at, id, speed })));
const FAN = !lines.some((l) => l.big) && lines.some((l) => l.panel === 'name') ? [['volcano', 'stage2', 60, 82, 280], ['heart', 'stage2', 50, 66, 300], ['quicksort', 'run', 22, 160, 356]] : []; // the lessons that play under the name, and the part of the page that shows: x, y and width
const TOLD = Object.fromEntries(await Promise.all([...new Set([...USED.map((u) => u.id), ...lines.map((l) => l.chat).filter(Boolean), ...FAN.map(([id]) => id)])].map(async (id) => [id, await (await fetch(`${S}use-${id}.json`)).json()])));
const frameOf = (u, t) => { const m = TOLD[u.id], from = m.acts[u.act]; if (from === undefined) throw new Error(`${u.id} has no act ${u.act}`); const next = Object.values(m.acts).find((x) => x > from); return clamp(from + Math.floor((t - u.at) * 30 * u.speed + 1e-3), from, (u.on ? m.frames.length : next) - 1); };
const FANNED = (id, act, a) => frameOf({ id, act, at: 0, speed: 1 }, a);
{
  const need = new Set(), last = lines.at(-1).end;
  const all = (id, from, to) => { for (let f = from; f <= to; f++) need.add(`use-${id}-${pad(TOLD[id].frames[f])}`); };
  USED.forEach((u, i) => all(u.id, frameOf(u, u.at), frameOf(u, (USED[i + 1]?.at ?? last) + 0.07)));
  for (const [id, act] of FAN) all(id, FANNED(id, act, 0), FANNED(id, act, 9));
  await Promise.all([...need].map((n) => load(n, 'jpg')));
}
const PAGE = { w: 880, h: 950 }, page = Object.assign(document.createElement('canvas'), { width: PAGE.w, height: PAGE.h }); page.style.cssText = 'display:block;position:absolute;left:0;bottom:0';
// Draws what the lesson looks like at `t`, moved up or down to where the eye should be, with the taps on it.
function drawPage(t) {
  const u = USED.findLast((x) => t >= x.at - 1e-6) ?? USED[0], m = TOLD[u.id], f = frameOf(u, t), from = m.acts[u.act], end = Object.values(m.acts).find((x) => x > from), c = page.getContext('2d');
  const k = PAGE.w / m.size.width, seen = PAGE.h / k, top = (y) => clamp(y - seen / 2, 0, m.size.height - seen), n = m.looks.findLastIndex(([g]) => g <= f), look = m.looks[Math.max(0, n)];
  const y = look[0] <= from || !n ? top(look[1]) : mix(top(m.looks[n - 1][1]), top(look[1]), ease((f - look[0]) / 9)), img = at(`use-${u.id}-${pad(m.frames[f])}`);
  c.fillStyle = '#fff'; c.fillRect(0, 0, PAGE.w, PAGE.h); c.drawImage(img, 0, y * img.width / m.size.width, img.width, seen * img.width / m.size.width, 0, 0, PAGE.w, PAGE.h);
  for (const [g, x, ty] of m.taps) {
    const a = f - g; if (a < -7 || a > 4 || g < from || (!u.on && g >= end)) continue; const press = a < 0 ? ease((a + 7) / 6) : 1, gone = a > 0 ? a / 5 : 0, X = x * k, Y = (ty - y) * k;
    c.fillStyle = `rgba(20,22,30,${0.34 * press * (1 - gone)})`; c.beginPath(); c.arc(X, Y, 74 - 34 * press, 0, 7); c.fill();
    c.lineWidth = 9; c.strokeStyle = `rgba(217,119,87,${press * (1 - gone)})`; c.beginPath(); c.arc(X, Y, 74 - 34 * press + 62 * gone, 0, 7); c.stroke();
  }
}
// A chat with Claude, up to the lesson: 1 is the question being typed and sent, 2 the sources being read.
function chat(l, step, own) {
  const first = lines.slice(0, lines.indexOf(l) + 1).findLast((x) => x.panel === 'chat'), say = first.ask ?? `Teach me ${TOLD[l.chat].topic.replace(/^How/, 'how')}`, typed = clamp(Math.floor((own - 0.08) * 42), 0, say.length), sentAt = 0.08 + say.length / 42 + 0.12, sent = step > 1 ? 1 : ease((own - sentAt) / 0.22);
  const file = first.file ? `<div style="display:inline-flex;align-items:center;gap:20px;background:#fff;border:3px solid #ddd8ca;border-radius:22px;padding:16px 28px 14px 18px;margin-bottom:22px"><span style="width:50px;height:62px;border-radius:8px;border:4px solid #28365e;padding:11px 7px"><i style="display:block;height:4px;background:#28365e;margin-bottom:7px"></i><i style="display:block;height:4px;background:#28365e;margin-bottom:7px"></i><i style="display:block;height:4px;width:60%;background:#28365e"></i></span><span style="font:900 34px/1.1 R">${first.file}</span></div><br>` : '';
  const bubble = `<div style="position:absolute;right:38px;top:${mix(330, 34, sent)}px;width:${sent > 0.5 ? 'auto' : '804px'};max-width:804px;background:${sent > 0.5 ? '#ece7da' : '#fff'};border:4px solid ${sent > 0.5 ? '#ece7da' : '#d97757'};border-radius:36px;padding:30px 36px 28px;font:700 ${mix(58, 48, sent)}px/1.2 R;min-height:${mix(230, 0, sent)}px">${file}${step > 1 ? say : say.slice(0, typed)}${sent ? '' : '<span style="color:#d97757">|</span>'}</div>`;
  const hello = `<div style="position:absolute;left:0;right:0;top:150px;text-align:center;opacity:${1 - sent}">${logoSvg(118, own * 40)}</div>`;
  const all = TOLD[l.chat].sources, mine = all.some(([, d]) => d === 'your notes'), list = [...(mine ? [['Your notes', first.file]] : []), ...all.filter(([, d]) => d !== 'your notes')].slice(0, first.file ? 3 : 4), rows = list.map(([n, d], i) => { const k = step > 1 ? back((own - 0.12 - i * 0.2) / 0.22) : 0; return `<div style="display:flex;gap:26px;align-items:center;padding:20px 0;border-top:3px solid #e8e3d6;opacity:${clamp(k)};transform:translateX(${(1 - k) * 120}px)"><span style="flex:none;width:70px;height:70px;border-radius:50%;background:#14864a;color:#fff;font:900 44px/73px R;text-align:center">✓</span><div style="min-width:0"><div style="font:900 40px/1.12 R;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${n}</div><div style="font:700 31px/1.3 R;color:#0d7a70">${d}</div></div></div>`; }).join('');
  const work = `<div style="position:absolute;left:38px;right:38px;top:${first.file ? 358 : say.length > 28 ? 230 : 180}px;opacity:${step > 1 ? 1 : clamp((sent - 0.75) * 4)}"><div style="display:flex;align-items:center;gap:20px;font:900 42px/1 R;color:#5b584e;margin-bottom:26px">${logoSvg(54, own * 160)} <span style="padding-top:6px">Reading real sources</span></div>${rows}</div>`;
  return hello + bubble + (sent > 0 ? work : '');
}

// ---------- the wide scenes, drawn behind the characters without a frame: a whole chapter, its idea in a few sentences, and the
// lesson's 3D pictures as wide as the video (capture.mjs, big-<id> and idea-<id>).
const wide = $('#wide'), W2 = wide.getContext('2d'), has = (p) => lines.some((l) => l.panel === p), comma = (n) => String(Math.round(n)).replace(/(\d)(\d{3})$/, '$1,$2');
// A line's `big` is a list of [when, picture, act, speed, zoom from, zoom to, how far down its middle is, and at the end]: from then on that picture plays from
// that act, on into the next ones where it is written with a + (then without the names, which only show while nothing moves), or
// holds the last picture of it, with the names, where it is written with a $, or stops before the names where it is written with a ~.
const BIG = lines.flatMap((l) => (l.big ?? []).map(([at, id, name, speed = 1, from = 1, to = from, y = 740, y2 = y]) => ({ at: typeof at === 'string' ? wordAt(l, at) : l.start + at, id, act: name.replace(/[+$~]/, ''), on: name.endsWith('+'), bare: name.endsWith('~'), held: name.endsWith('$'), speed, from, to, y, y2 })));
const REEL = Object.fromEntries(await Promise.all([...new Set(BIG.map((b) => b.id))].map(async (id) => [id, await (await fetch(`${S}big-${id}-dark.json`)).json()])));
const NAMES = 5; // so many pictures at the end of each act have the names on them, if the film does not say otherwise (film.mjs: none)
const moving = Object.fromEntries(Object.entries(REEL).map(([id, m]) => [id, m.frames.map((_, f) => f).filter((f) => !Object.values(m.acts).some((x) => x > f && x - f <= (m.names ?? NAMES)))]));
const bigFrame = (b, t) => { const m = REEL[b.id], from = m.acts[b.act], next = Object.values(m.acts).find((x) => x > from); if (b.held) return next - 1; if (b.on || b.bare) { const run = moving[b.id].filter((f) => f >= from && (b.on || f < next)); return run[clamp(Math.floor((t - b.at) * 30 * b.speed + 1e-3), 0, run.length - 1)]; } return clamp(from + Math.floor((t - b.at) * 30 * b.speed + 1e-3), from, next - 1); };
const bigShot = (id, f) => `big-${id}-dark-${pad(REEL[id].frames[f])}`;
{
  const need = new Set(), last = lines.at(-1).end; BIG.forEach((b, i) => { for (let f = bigFrame(b, b.at); f <= bigFrame(b, (BIG[i + 1]?.at ?? last) + 0.07); f++) need.add(bigShot(b.id, f)); });
  await Promise.all([...need].map((n) => load(n)));
}
// "Anything": the last picture turns out to be one of a wall of them, which reaches over the edges, all moving at once. The wall
// then stays behind the name and the end card. Each picture is kept small and cut to what it draws; the one it starts from is large.
const walled = lines.filter((l) => l.panel === 'all'), SEED = walled.length ? BIG.findLast((b) => b.at < walled[0].start) : null, ACROSS_WALL = 5, MIDST = 7, PITCH = [276, 285], TOP_ROW = 137;
const WALLED = ['heart', 'electric-motor', 'eye', 'earth-layers', 'plant-cell', 'lock', 'animal-cell', 'geyser', 'lungs', 'volcano', 'car-engine', 'ear', 'battery', 'tooth', 'speaker', 'leaf', 'skin', 'roman-bath', 'cone', 'earthquake-fault', 'water-molecules'].filter((id) => id !== SEED?.id); if (SEED) { WALLED.splice(MIDST, 0, SEED.id); WALLED.length = 20; }
const TILES = await Promise.all((SEED ? WALLED : []).map(async (id, i) => {
  const all = await load(`wall-${id}`), w = all.width / 8, h = all.height / 6, k = 0.25, c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) }).getContext('2d', { willReadFrequently: true }), box = [w, h, 0, 0]; // sheets of 8 by 6 (film.mjs)
  for (let n = 0; n < 48; n += 3) c.drawImage(all, n % 8 * w, Math.floor(n / 8) * h, w, h, 0, 0, w * k, h * k);
  const a = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data; for (let y = 0; y < c.canvas.height; y++) for (let x = 0; x < c.canvas.width; x++) if (a[(y * c.canvas.width + x) * 4 + 3] > 60) { box[0] = Math.min(box[0], x / k); box[1] = Math.min(box[1], y / k); box[2] = Math.max(box[2], (x + 1) / k); box[3] = Math.max(box[3], (y + 1) / k); }
  const large = i === MIDST ? await Promise.all(Array.from({ length: 48 }, (_, n) => load(`big-${id}-dark-${pad(2 * n)}`))) : null, s = large ? large[0].width / w : 1, [x0, y0, x1, y1] = box.map((v) => v * s);
  return { box: [x0, y0, x1, y1], w: w * s, h: h * s, fit: Math.min(252 / (x1 - x0), 250 / (y1 - y0)), draw: (n, ...to) => (large ? W2.drawImage(large[n], x0, y0, x1 - x0, y1 - y0, ...to) : W2.drawImage(all, n % 8 * w + x0, Math.floor(n / 8) * h + y0, x1 - x0, y1 - y0, ...to)) };
}));
const wall = (t) => { // `k`: from the one picture, as large as it was, to all of them
  const a = t - walled[0].start, k = ease(a / 0.8), seed = TILES[MIDST], from = 1080 * SEED.to / seed.w, Z = Math.exp(mix(Math.log(from / seed.fit), Math.log(1 + 0.03 * clamp((a - 0.8) / 4)), k)), [bx, by] = [0, 1].map((n) => (seed.box[n] + seed.box[n + 2]) / 2 - [seed.w, seed.h][n] / 2);
  const X = mix(540 + bx * from, 540, k), Y = mix(SEED.y2 + by * from, TOP_ROW + PITCH[1], k), since = (t - SEED.at) * 15 * SEED.speed;
  TILES.forEach(({ draw, box: [x0, y0, x1, y1], fit }, i) => {
    const x = X + (i % ACROSS_WALL - MIDST % ACROSS_WALL) * PITCH[0] * Z, y = Y + (Math.floor(i / ACROSS_WALL) - Math.floor(MIDST / ACROSS_WALL)) * PITCH[1] * Z, w = (x1 - x0) * fit * Z, h = (y1 - y0) * fit * Z; if (x + w / 2 < 0 || x - w / 2 > 1080 || y + h / 2 < 0 || y - h / 2 > 1920) return;
    W2.globalAlpha = i < ACROSS_WALL ? 1 - clamp((k - 0.8) / 0.15) + clamp((t - walled.at(-1).end) / 0.4) : 1; // the top row is where the bar stands
    const n = Math.floor((i === MIDST ? since : a * 15 + i * 7) + 1e-3) % 94; draw(n < 48 ? n : 94 - n, x - w / 2, y - h / 2, w, h); // there and back again
  });
};
// The message one writes to Claude, over the picture it brings. A line's `bar` is a list of [when it is sent, what one asks for];
// it is typed just before that. A line with an empty list keeps the bar as it is.
const BARS = lines.flatMap((l) => (l.bar ?? []).map(([at, topic]) => ({ at: typeof at === 'string' ? wordAt(l, at) : l.start + at, topic }))), KEY = 0.026;
const bar = (t, line) => {
  const el = $('#bar'), first = lines.find((l) => l.bar); el.style.display = line.bar ? 'flex' : 'none'; if (!line.bar) return;
  const n = Math.max(0, BARS.findLastIndex((b) => t >= b.at - b.topic.length * KEY - 0.1)), { at, topic } = BARS[n], typed = clamp(Math.ceil((t - (at - topic.length * KEY - 0.1)) / KEY), 0, topic.length), q = back((t - first.start) / 0.32), sent = t - at, press = sent > -0.06 && sent < 0.16 ? 0.86 : 1;
  el.style.transform = `translateX(-50%) translateY(${(1 - q) * -190}px) scale(${sent > 0 ? 1 + 0.035 * Math.exp(-sent * 12) : 1})`; el.innerHTML = `<span style="flex:none">${logoSvg(58, sent > 0 && sent < 0.5 ? sent * 360 : 0)}</span><span style="flex:1">Teach me <b>${topic.slice(0, typed)}</b><i style="opacity:${typed < topic.length || t * 2.4 % 1 < 0.5 ? 1 : 0}"></i></span><em style="flex:none;transform:scale(${press});background:${typed < topic.length ? '#c9ccd4' : '#d97757'}"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4M5 11l7-7 7 7"/></svg></em>`;
};
const about = lines.find((l) => l.idea)?.idea, IDEA = about ? { img: await load(`idea-${about}`), ...(await (await fetch(`${S}idea-${about}.json`)).json()) } : null; // a line's `idea` names the lesson, the next one's `oh` the word at which its title lights up
const CHAPTER = has('chapter') ? await (await fetch('/marketing/reels/chapter.json')).json() : null, PW = 330, PH = 440;
// The chapter set in pages. Each bar is one of its words, as long as that word is.
const LEAVES = CHAPTER ? (() => {
  const all = [], CH = 3.05, LINE = 9.4; let c, y;
  const turn = () => { const cv = Object.assign(document.createElement('canvas'), { width: PW * 2.4, height: PH * 2.4 }); c = cv.getContext('2d'); c.scale(2.4, 2.4); c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH); c.strokeStyle = '#d5d9e2'; c.lineWidth = 1.4; c.strokeRect(0.7, 0.7, PW - 1.4, PH - 1.4); all.push(cv); y = 34; c.fillStyle = '#8a92a0'; c.font = '700 8px R'; c.textAlign = 'right'; c.fillText(String(all.length), PW - 30, 20); c.textAlign = 'left'; };
  turn(); c.fillStyle = '#d97757'; c.font = '900 13px R'; c.fillText(CHAPTER.chapter, 30, 48); c.fillStyle = '#17201f'; c.font = '900 40px R'; c.font = `900 ${Math.min(40, 40 * 270 / c.measureText(CHAPTER.title).width)}px R`; c.fillText(CHAPTER.title, 29, 84); y = 112;
  CHAPTER.paragraphs.slice(1).forEach((p) => {
    const head = p[0] === '#', words = [...(head ? p.slice(1) : p)].map((x) => parseInt(x, 36)); let x = 30; const k = head ? 1.35 : 1; if (y > PH - (head ? 60 : 36)) turn(); if (head) y += 5;
    for (const n of words) { const w = n * CH * k; if (x + w > PW - 30) { x = 30; y += LINE * k; if (y > PH - 30) turn(); } c.fillStyle = head ? '#17201f' : '#59616f'; c.beginPath(); c.roundRect(x, y - 4.6 * k, w, 4.4 * k, 1.5); c.fill(); x += w + 2.9 * k; }
    y += LINE * k + 4.5;
  });
  return all;
})() : [], ACROSS = LEAVES.length > 16 ? 6 : 4;
const eyeLevel = new THREE.Vector3(), mouthOf = () => { eyeLevel.set(bot.g.position.x, 1.95, 0.5).project(camera); return [(eyeLevel.x * 0.5 + 0.5) * 1080, (0.5 - eyeLevel.y * 0.5) * 1920]; };
const eaten = () => lines.find((l) => l.panel === 'eat');
const leaves = (t) => { // pulls back from the first page until the whole chapter is in sight; then Claude takes it, page after page
  const from = lines.find((l) => l.panel === 'chapter'), a = t - from.start, k = ease((a - 0.25) / (from.voiceEnd - from.start - 0.15)), rows = Math.ceil(LEAVES.length / ACROSS), last = 1040 / (ACROSS * (PW + 22)), s = Math.exp(mix(Math.log(1.95), Math.log(last), k));
  const [cx, cy] = [mix(PW / 2, (ACROSS * (PW + 22) - 22) / 2, k), mix(250, (rows * (PH + 26) - 26) / 2, k)], [mx, my] = mouthOf(), go = eaten() ? eaten().start + 0.1 : 1e9; let left = 0;
  LEAVES.forEach((cv, i) => {
    const x = 540 + ((i % ACROSS) * (PW + 22) + PW / 2 - cx) * s, y = 745 + (Math.floor(i / ACROSS) * (PH + 26) + PH / 2 - cy) * s, q = clamp((t - go - i * 0.022) / 0.4), e = q * q; if (q >= 1) return; left++;
    const w = PW * s * mix(1, 0.12, e), h = PH * s * mix(1, 0.12, e), X = mix(x, mx, e) + Math.sin(q * 3.14) * (i % 2 ? 90 : -90), Y = mix(y, my, e); if (X + w < 0 || X - w > 1080 || Y + h < 0 || Y - h > 1920) return;
    W2.save(); W2.translate(X, Y); W2.rotate(e * (i % 2 ? 2.4 : -2.4)); W2.shadowColor = '#2b355030'; W2.shadowBlur = 18; W2.shadowOffsetY = 6; W2.drawImage(cv, -w / 2, -h / 2, w, h); W2.restore();
  });
  return { k, left };
};
const plate = (text, x, y, size, fill, color = '#fff', r = 0.28) => { W2.font = `900 ${size}px R`; W2.textAlign = 'center'; const w = W2.measureText(text).width + size * 0.7, h = size * 1.22; W2.fillStyle = fill; W2.beginPath(); W2.roundRect(x - w / 2, y - h / 2, w, h, size * r); W2.fill(); W2.fillStyle = color; W2.fillText(text, x, y + size * 0.36); return w; };
const WIDE = {
  chapter: (t) => { const { k } = leaves(t); if (k > 0.02) { W2.save(); W2.translate(540, 700); W2.rotate(-0.05); const s = back(k / 0.12); W2.scale(s, s); plate(comma(CHAPTER.words * ease((k - 0.02) / 0.93)), 0, 0, 178, '#e03a2b'); plate('WORDS', 0, 146, 58, '#17201f'); W2.restore(); } },
  eat: (t, l) => { const { left } = leaves(t), k = clamp(1 - (t - l.start) / 0.22); if (k > 0) { W2.save(); W2.globalAlpha = k; W2.translate(540, 700); W2.rotate(-0.05); plate(comma(CHAPTER.words), 0, 0, 178, '#e03a2b'); plate('WORDS', 0, 146, 58, '#17201f'); W2.restore(); } world.gulp = left < LEAVES.length ? 1 : 0; },
  // The card comes out of Claude and its sentences are marked one by one.
  idea: (t, l) => {
    const first = lines.find((x) => x.panel === 'idea'), a = t - first.start, q = back(a / 0.34), [mx, my] = mouthOf(), w = 980, h = w * IDEA.img.height / IDEA.img.width, X = mix(mx, 540, clamp(q)), Y = mix(my, 690, clamp(q)), s = Math.max(0.02, q) * (1 + 0.02 * clamp(a / 4)), u = w / IDEA.width;
    const from = wordAt(first, 'four') - 0.05, each = 0.27, n = clamp(Math.floor((t - from) / each) + 1, 0, IDEA.sentences.length), oh = l.oh ? clamp((t - wordAt(l, l.oh)) / 0.12) : 0;
    W2.save(); W2.translate(X, Y); W2.scale(s, s); W2.translate(-w / 2, -h / 2); W2.shadowColor = '#2b355038'; W2.shadowBlur = 60; W2.shadowOffsetY = 22; W2.fillStyle = '#fff'; W2.beginPath(); W2.roundRect(0, 0, w, h, 46); W2.fill(); W2.shadowColor = 'transparent'; W2.clip(); W2.drawImage(IDEA.img, 0, 0, w, h); W2.globalCompositeOperation = 'multiply';
    IDEA.sentences.forEach((it, i) => { const k = clamp((t - from - i * each) / 0.16); if (k <= 0) return; W2.fillStyle = `rgba(${['255,196,160', '255,222,140', '176,226,200', '184,208,255'][i]},${mix(0.95, 0.62, clamp((t - from - i * each) / 0.6)) * (1 - 0.75 * oh)})`; for (const [x, y, bw, bh] of it.boxes) { W2.beginPath(); W2.roundRect((x - 3) * u, (y - 1) * u, (bw + 6) * u * k, (bh + 2) * u, 12); W2.fill(); } });
    if (oh) { W2.fillStyle = `rgba(255,170,120,${0.95 * oh})`; const [x, y, tw, th] = IDEA.title; W2.beginPath(); W2.roundRect((x + 25) * u, (y - 4) * u, (tw - 17) * u * oh, (th + 5) * u, 16); W2.fill(); }
    W2.restore(); if (!n) return; const r = back((t - from) / 0.25), y = 690 + h / 2 + 108; W2.save(); W2.translate(540, y); W2.scale(r, r); W2.font = '900 50px R'; W2.textAlign = 'center'; W2.fillStyle = '#aeb6c6'; W2.fillText(`${comma(CHAPTER.words)} words`, -250, 18); const k = ease((t - from - 0.1) / 0.3); W2.fillStyle = '#e03a2b'; W2.fillRect(-440, -4, 380 * k, 9); plate(`${n} sentence${n > 1 ? 's' : ''}`, 220, 0, 64, '#d97757'); W2.restore();
  },
  all: (t) => wall(t),
  // A new picture takes the place of the one before it. After the sentences their card itself becomes the picture: it lies down where the first list lies.
  big: (t) => {
    const i = BIG.findLastIndex((b) => t >= b.at - 1e-6); if (i < 0) return; const next = BIG[i + 1]?.at ?? lines.at(-1).end, b = BIG[i], a = t - b.at, fresh = BIG[i - 1]?.id !== b.id, card = !i && IDEA ? clamp(a / 0.46) : 1;
    const show = (b, t, grow, alpha, up = 1) => { const img = pics[bigShot(b.id, bigFrame(b, t))], go = ease((t - b.at) / Math.min(1.1, (BIG[BIG.indexOf(b) + 1]?.at ?? next) - b.at)), z = mix(b.from, b.to, go) * grow, w = 1080 * z, h = w * img.height / img.width, y = mix(b.y, b.y2, go) - h / 2; W2.save(); W2.globalAlpha = alpha; if (up !== 1) { W2.translate(0, y + h * 0.826); W2.scale(1, up); W2.translate(0, -y - h * 0.826); } W2.drawImage(img, 540 - w / 2, y, w, h); W2.restore(); return [y, h]; };
    if (fresh && i && a < 0.12) show(BIG[i - 1], b.at - 0.001, 1 + a, 1 - a / 0.12);
    const [y, h] = b.id === 'quicksort' && fresh ? show(b, t, 1, 1, Math.max(0.01, back(a / 0.34))) : show(b, t, fresh && card === 1 ? mix(0.8, 1, back(a / 0.3)) : 1, fresh ? clamp(a / 0.1) : 1);
    if (b.id === 'merge') { W2.save(); W2.globalCompositeOperation = 'destination-in'; const g = W2.createLinearGradient(0, 1150, 0, 1240); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); W2.fillStyle = g; W2.fillRect(0, 0, 1080, 1920); W2.restore(); }
    if (card < 1) { const k = ease(card), ch = 980 * IDEA.img.height / IDEA.img.width, w = mix(1000, 920, k), hh = mix(ch, 130, k); W2.save(); W2.globalAlpha = 1 - clamp((card - 0.7) / 0.3); W2.translate(mix(540, 525, k), mix(690, y + h * 0.42, k)); W2.rotate(-0.075 * k); W2.fillStyle = '#eef2fb'; W2.beginPath(); W2.roundRect(-w / 2, -hh / 2, w, hh, mix(46, 14, k)); W2.fill(); W2.clip(); W2.globalAlpha *= 1 - clamp((card - 0.2) / 0.4); W2.drawImage(IDEA.img, -w / 2, -hh / 2, w, hh); W2.restore(); }
  },
};

// A sheet of paper in the scene that is drawn on like a canvas.
function sheet(w, h, z, parent, px = 1000) {
  const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: 0xe2e2e2, side: THREE.DoubleSide, transparent: true }), 0, 0, z, parent); m.castShadow = false; return { m, c: cv.getContext('2d'), tex, w: px, h: cv.height };
}
const bars = (c, from, to, w, seed = 0) => { c.fillStyle = '#b9ae98'; for (let y = from, i = seed; y < to; y += 44, i++) c.fillRect(60, y, (w - 120) * (i % 5 === 4 ? 0.55 : 0.93 + 0.07 * rand(i)), 15); };
// "Someone just made textbooks come alive": the real picture on the page of a book, which turns into 3D on the word.
function book() {
  glassStage('#3d3346'); const dust = drifting(22, 0, 0xffc9a8), alive = wordAt(lines[0], 'come') - 0.05, over = lines[1].end, W = 4.7, H = 6.9, g = group(scene, 0.04, 0.2, -1.9);
  mesh(box(W + 0.34, H + 0.26, 0.2, 0.06), mat(0x8c3b32, { roughness: 0.6 }), 0, H / 2, -0.42, g); mesh(box(W + 0.1, H + 0.06, 0.36, 0.03), mat(0xe6dcc6), 0, H / 2, -0.2, g);
  const page = sheet(W, H, 0, g); page.m.position.y = H / 2; { const { c, w, h } = page; c.fillStyle = '#f4ecd9'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a342a'; c.font = '700 84px Georgia, "DejaVu Serif", serif'; c.fillText('The Heart', 60, 112); c.fillRect(60, 142, w - 120, 5); bars(c, 880, h - 60, w); }
  const first = pics[FILMS[0].names[0]], fw = 4.5, fh = fw * first.height / first.width, y = H - 0.78 - fh / 2;
  const shade = sheet(fw + 0.8, fh + 0.8, 0.03, g, 400); shade.m.position.y = y; { const { c, w, h } = shade; c.shadowColor = '#000'; c.shadowBlur = 30; c.fillStyle = '#000'; c.fillRect(38, 38, w - 76, h - 76); }
  const fig = sheet(fw, fh, 0.05, g); fig.m.position.y = y;
  const hinge = group(g, -W / 2, H / 2, 0.06), leaf = sheet(W, H, 0, hinge, 500); leaf.m.position.x = W / 2; leaf.m.material.depthTest = false; leaf.m.renderOrder = 9; { const { c, w, h } = leaf; c.fillStyle = '#efe6d0'; c.fillRect(0, 0, w, h); c.scale(0.5, 0.5); bars(c, 90, 2 * h - 60, 2 * w, 3); }
  burst(alive, 80, [0xf4ecd9, 0xd97757, 0xffffff, 0x8fa8ee], { y: 4.9, z: -1.2, up: 6, wide: 7, size: 0.2, life: 1.4, seed: 71 });
  world.tick = (t) => {
    drift(dust, t); g.visible = t < over; if (!g.visible) return; const a = t - alive, k = clamp(a / 0.45), pop = a > 0 ? back(clamp(a / 0.3)) : 0, film = filmNow(t), img = still(film, t - film.at), { c, w, h } = fig;
    c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgb(${mix(244, 255, k)},${mix(236, 255, k)},${mix(217, 255, k)})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'multiply'; c.drawImage(img, 6, 6, img.width - 12, img.height - 12, 0, 0, w, h); fig.tex.needsUpdate = true;
    const beat = a > 0.5 ? 0.018 * Math.max(0, Math.sin((t - film.at) * 7)) : 0; fig.m.position.z = 0.05 + 0.75 * pop; fig.m.scale.setScalar(1 + 0.02 * pop + beat); shade.m.material.opacity = 0.5 * pop; shade.m.position.set(0.1 * pop, y - 0.12 * pop, 0.03);
    hinge.rotation.y = -mix(1.12, 3.0, clamp((t + 0.02) / 0.42)); hinge.visible = t < 0.4; g.rotation.y = 0.07 * Math.sin(t * 1.3 + 0.6); g.rotation.x = -0.02;
    world.shake = a > 0 ? 0.24 * Math.exp(-a * 8) : 0;
  };
}
// "Your notes are wrong": the lecture notes of docs/examples/photosynthesis-notes.txt, shortened, read line by line until one is ringed.
function notes() {
  glassStage('#33384a'); const dust = drifting(20, 0, 0xffc9a8), wrong = wordAt(lines[0], 'wrong') - 0.04, right = wordAt(lines[2], 'water'), not = wordAt(lines[2], 'not'), over = lines[2].end, W = 4.7, H = 6.9, g = group(scene, 0.04, 0.2, -1.9), page = sheet(W, H, 0, g); page.m.position.y = H / 2;
  mesh(box(W + 0.06, H + 0.06, 0.12, 0.03), mat(0xd9d4c4), 0, H / 2, -0.08, g);
  const TEXT = ['Photosynthesis', '1) Light reactions', '- water is split', '- makes ATP and NADPH', '- O2 is given off here,', '   it comes from the CO2'], Y = (i) => (i ? 262 + (i - 1) * 104 : 142);
  burst(wrong, 46, [0xe03a2b, 0xffffff, 0xd97757], { y: 4.4, z: -1.2, up: 5, wide: 7, size: 0.15, life: 1.1, seed: 81 });
  world.tick = (t) => {
    drift(dust, t); g.visible = t < over; if (!g.visible) return; const { c, w, h } = page, a = t - wrong;
    c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9cbe6'; for (let y = 176; y < h; y += 104) c.fillRect(0, y, w, 4); c.fillStyle = '#eba9a2'; c.fillRect(78, 0, 4, h);
    const at = clamp((t + 0.12) / (wrong + 0.12)) * 5, n = Math.min(5, Math.floor(at)); c.fillStyle = a < 0 ? '#f9c9a0' : '#ffd0c9'; c.fillRect(92, Y(n) - 76, a < 0 ? (w - 110) * (n === 5 ? 1 : clamp((at - n) * 1.6)) : w - 110, 98);
    c.fillStyle = '#28365e'; TEXT.forEach((s, i) => { c.font = `700 ${i ? 74 : 104}px K`; c.fillText(s, 104, Y(i)); });
    if (a > 0) { const k = clamp(a / 0.2); c.strokeStyle = '#e03a2b'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 60 * k; i++) { const b = -2.4 + i / 60 * 6.9; c[i ? 'lineTo' : 'moveTo'](535 + (418 + i * 0.35) * Math.cos(b), Y(5) - 26 + (66 + i * 0.22) * Math.sin(b)); } c.stroke(); }
    if (t > right) { const q = clamp((t - right) / 0.22); c.strokeStyle = '#e03a2b'; c.lineWidth = 13; c.beginPath(); c.moveTo(700, Y(5) - 22); c.lineTo(700 + 190 * q, Y(5) - 32); c.stroke(); c.save(); c.translate(690, Y(6) + 14); c.rotate(-0.05); c.scale(0.7 + 0.3 * back(q), 0.7 + 0.3 * back(q)); c.fillStyle = '#d2603c'; c.font = '700 112px K'; c.fillText('water!', -150, 0); c.restore(); }
    page.tex.needsUpdate = true; g.rotation.z = 0.05 * Math.exp(-t * 3) * Math.sin(t * 15 + 1.2) + (a > 0 ? 0.03 * Math.exp(-a * 7) * Math.sin(a * 40) : 0); g.rotation.y = 0.06 * Math.sin(t * 1.3); world.shake = a > 0 ? 0.26 * Math.exp(-a * 9) : 0;
  };
}
({ grave, plaza, plug, lab, crush, wipe, unlock, book, notes })[reel.world]();

// ---------- panels: what the top half shows
const uses = new Set(lines.map((l) => l.panel?.replace(/\d/, '')));
await Promise.all([
  ...(uses.has('filming') ? Array.from({ length: 24 }, (_, i) => load(`try-film-${pad(i)}`)) : []), ...(uses.has('tried') ? [load('tries-1')] : []),
  ...(uses.has('duo') ? Array.from({ length: 75 }, (_, i) => ['../clips/stiff/', '../clips/pro/', 'try-lines-you-', 'try-lines-pro-'].map((n) => load(n + pad(i), 'jpg'))).flat() : []),
]);
// The same picture, larger, showing `h` pixels of it from `top` down.
const zoom = (img, w, top, h = 690) => `<div class="card" style="width:${w}px;height:${h}px"><img src="${img.src}" style="width:${w}px;margin-top:${-top * w / img.width}px"></div>`;
const WALL = 'Quicksort is a divide-and-conquer algorithm in which an element, termed the pivot, is selected and the remaining elements are partitioned into two sub-arrays according to whether they compare less than or greater than said pivot, whereupon the sub-arrays are sorted recursively. The partition procedure rearranges the array in place such that the pivot occupies its final position. In the worst case, wherein the pivot is consistently the extremal element, the recurrence T(n) = T(n − 1) + Θ(n) obtains, and the running time is therefore quadratic in the number of elements. It is left to the reader to verify that the expected number of comparisons under a uniformly random permutation is O(n log n), and to extend the preceding argument to arrays containing duplicate keys. ';
const reelCanvas = Object.assign(document.createElement('canvas'), { width: 1000, height: 694 }); reelCanvas.style.cssText = 'display:block;width:100%';
const scrim = reel.world === 'plaza' ? '<div style="position:absolute;inset:-90px -110px -30px;background:linear-gradient(#0c0a2400,#0c0a24b0 16%,#0c0a24b0 88%,#0c0a2400)"></div>' : '';
const at = (name) => pics[name];
// The two clips side by side: as filmed, then with the tracker's lines behind a moving scan line, then held at the crouch.
const HELD = 19, KNEE = { you: [[0.417, 0.664], [0.612, 0.661]], pro: [[0.439, 0.675], [0.653, 0.672]] };
function both(a, key, own) {
  const c = reelCanvas.getContext('2d'), W = 486, H = 648, held = key === 'duo3', f = held ? HELD : Math.floor(a * 30 + 4) % 75, scan = key === 'duo' ? 0 : key === 'duo2' ? clamp((own - 0.08) / 0.75) : 1, near = held ? ease(own / 0.3) : 0; c.clearRect(0, 0, 1000, 694);
  [['you', 'stiff', 4], ['pro', 'pro', 510]].forEach(([who, clip, x], n) => {
    const [p, q] = KNEE[who], mx = (p[0] + q[0]) / 2 * W, my = (p[1] + q[1]) / 2 * H, z = 1 + 0.75 * near, ox = x + W / 2 - mix(W / 2, clamp(mx, W / 2 / z, W - W / 2 / z), near) * z, oy = 6 + H / 2 - mix(H / 2, clamp(my, H / 2 / z, H - H / 2 / z), near) * z, put = (img) => c.drawImage(img, ox, oy, W * z, H * z);
    c.save(); c.beginPath(); c.roundRect(x, 6, W, H, 34); c.clip(); put(at(`../clips/${clip}/${pad(f)}`));
    if (scan) { c.save(); c.beginPath(); c.rect(x, 6, W, H * scan); c.clip(); put(at(`try-lines-${who}-${pad(f)}`)); c.restore(); }
    if (scan > 0 && scan < 1) { const y = 6 + H * scan, g = c.createLinearGradient(0, y - 90, 0, y); g.addColorStop(0, '#ff7a4d00'); g.addColorStop(1, '#ff7a4d88'); c.fillStyle = g; c.fillRect(x, y - 90, W, 90); c.fillStyle = '#ffe0d2'; c.fillRect(x, y - 4, W, 7); }
    if (held) for (const [i, [kx, ky]] of [p, q].entries()) { const k = back((own - 0.28 - i * 0.07) / 0.22); if (k <= 0) continue; c.lineWidth = 11; c.strokeStyle = n ? '#4fe07f' : '#ff3b2e'; c.beginPath(); c.arc(ox + kx * W * z, oy + ky * H * z, Math.max(0, 62 * k + 3 * Math.sin(own * 12)), 0, 7); c.stroke(); }
    c.restore(); c.lineWidth = 8; c.strokeStyle = held && own > 0.28 ? (n ? '#4fe07f' : '#ff3b2e') : '#f3eee4'; c.beginPath(); c.roundRect(x, 6, W, H, 34); c.stroke();
    const word = held && own > 0.28 ? (n ? 'PRO · BENT' : 'YOU · STRAIGHT') : n ? 'PRO' : 'YOU'; c.font = '900 42px R'; const w = c.measureText(word).width + 56; c.fillStyle = held && own > 0.28 ? (n ? '#4fe07f' : '#ff3b2e') : '#f3eee4'; c.beginPath(); c.roundRect(x + W / 2 - w / 2, 616, w, 68, 34); c.fill(); c.fillStyle = held && !n && own > 0.28 ? '#fff' : '#12141c'; c.textAlign = 'center'; c.fillText(word, x + W / 2, 665);
  });
}
const fans = [0, 1, 2].map(() => { const c = Object.assign(document.createElement('canvas'), { width: 660, height: 710 }); c.style.cssText = 'display:block;width:100%;height:100%'; return c; });
const ASK = 'Teach me quicksort';
// The name, before the wall of pictures; what it costs lands under it as it is said.
const named = (a, nm, site) => {
  const all = lines.filter((l) => l.panel === 'name'), t = a + all[0].start, pill = (word, text) => { const w = all.flatMap((l) => l.words).find((x) => x.w.toLowerCase().startsWith(word)), q = w ? back((t - w.s + 0.04) / 0.22) : 0; return `<span class="pill" style="background:#f3eee4;color:#12141c;font:900 58px/1 R;padding:22px 38px 16px;transform:scale(${Math.max(0, q)})">${text}</span>`; };
  return `<div style="width:1000px;flex:none;text-align:center;margin-top:-30px"><div style="font:900 ${Math.min(196, 1700 / nm.length)}px/1 R;color:${INK.text};text-shadow:${INK.glow}">${[...nm].map((c, i) => { const q = back((a - i * 0.035) / 0.2); return `<span style="display:inline-block;opacity:${clamp(q * 2)};transform:translateY(${(1 - q) * 70}px) rotate(${(1 - q) * -14}deg)">${c}</span>`; }).join('')}</div><div style="margin-top:20px;display:flex;justify-content:center;align-items:center;gap:30px;transform:scale(${Math.max(0, back((a - 0.45) / 0.25))})"><span class="pill" style="background:#d97757;color:#fff;font:900 74px/1 R;padding:22px 50px 14px">MCP</span><span style="font:900 48px/1.1 R;color:${INK.text};text-shadow:0 2px 14px #000">for ${logoSvg(56, a * 60)} Claude${site ? `<br>${site}` : ''}</span></div><div style="margin-top:64px;display:flex;justify-content:center;gap:26px">${pill('free', 'FREE')}${pill('open', 'OPEN SOURCE')}</div></div>`;
};
const PANEL = {
  // The tall one: a chat with Claude (`chat` names the lesson), and the lesson's real page over it (`use`), which rises when a
  // chat came before.
  chat: (a, l, key, own) => PANEL.show(a, l, key, own),
  show: (a, l, key, own) => {
    const t = l.start + own, i = lines.indexOf(l), before = lines[i - 1], after = before?.panel?.startsWith('chat') ? before : null; let inside = '', rise = 1;
    if (key.startsWith('chat')) { inside = chat(l, Number(key.slice(4) || 1), own); rise = 0; } else { drawPage(t); if (after) { rise = back(own / 0.32); if (rise < 1) inside = chat(after, 2, 9); } }
    return `<div class="card" style="flex:none;width:880px;height:1020px;background:#faf9f5"><div style="position:relative;z-index:1;height:70px;display:flex;align-items:center;justify-content:space-between;padding:0 30px;background:#f1ece0;border-bottom:3px solid #e2dccb;font:900 34px/1 R;color:#3d3a32"><span style="display:flex;align-items:center;gap:14px">${logoSvg(44, t * 20)} <span style="padding-top:5px">Claude</span></span><span class="pill" style="background:#d97757;color:#fff;font:900 27px/1 R;padding:11px 22px 8px">${reel.brand.name} MCP</span></div><div style="position:absolute;left:0;right:0;top:70px;bottom:0">${inside}</div><div class="page" style="position:absolute;inset:70px 0 0;transform:translateY(${(1 - Math.min(1.02, rise)) * 104}%)"></div></div>`;
  },
  wall: (a, l) => { const n = clamp(Math.floor(a / 0.085) + 1, 1, 9); return `<div class="card" style="width:820px;height:660px;padding:44px 48px;background:#f7f1e1;transform:rotate(-1.5deg)"><div style="font:400 25px/1.42 Georgia,'DejaVu Serif',serif;color:#4a4438;text-align:justify;filter:blur(${0.4 + n * 0.16}px)">${WALL.repeat(2)}</div><div style="position:absolute;right:34px;bottom:30px;background:#e03a2b;color:#fff;font:900 130px/1 R;padding:22px 36px 14px;border-radius:28px;transform:rotate(-5deg) scale(${1 + 0.25 * Math.exp(-((a / 0.085) % 1) * 4) * (n < 9 || a < 0.85 ? 1 : 0)})">×${n}</div></div>`; },
  flash: (a) => { const f = clamp((a - 0.95) / 0.32), turn = Math.cos(ease(f) * Math.PI), back2 = turn < 0; return `<div style="position:relative;width:760px;height:520px">${[2, 1].map((i) => `<div style="position:absolute;inset:0;background:${i > 1 ? '#8d93a5' : '#c3c8d6'};border-radius:40px;transform:translate(${i * 16}px,${i * 18}px) rotate(${i * 2}deg)"></div>`).join('')}<div class="card" style="position:absolute;inset:0;border-radius:40px;transform:scaleX(${Math.max(0.02, Math.abs(turn))});display:flex;flex-direction:column;align-items:center;justify-content:center;background:${back2 ? '#e6f4ea' : '#fff'}"><div style="font:900 30px/1 R;letter-spacing:.12em;color:#7a8194;margin-bottom:34px">${back2 ? 'ANSWER' : 'FLASHCARD 1 OF 200'}</div><div style="font:900 ${back2 ? 92 : 66}px/1.15 R;text-align:center">${back2 ? 'Pulmonary<br>and aortic' : 'Which heart valves<br>open in systole?'}</div></div></div>`; },
  name: (a) => {
    const { name: nm, site } = reel.brand;
    if (walled.length) return named(a, nm, site);
    FAN.forEach(([id, act, x, y, w], i) => {
      const m = TOLD[id], c = fans[i].getContext('2d'), img = at(`use-${id}-${pad(m.frames[FANNED(id, act, a)])}`), k = img.width / m.size.width; c.fillStyle = '#fff'; c.fillRect(0, 0, 660, 710); c.drawImage(img, x * k, y * k, w * k, w * k * 710 / 660, 0, 0, 660, 710);
    });
    const card = (i) => { const q = back((a - 0.3 - [0.12, 0, 0.2][i]) / 0.3), side = i - 1; return `<div class="card fan" style="position:absolute;left:${275 + side * 268}px;top:${385 + Math.abs(side) * 46}px;width:330px;height:355px;border-radius:26px;z-index:${side ? 0 : 1};opacity:${clamp(q * 2)};transform:translateY(${(1 - q) * 420 + Math.sin(a * 2 + i) * 6}px) rotate(${side * 7}deg) scale(${side ? 1 : 1.12})"></div>`; };
    return `<div style="position:relative;width:880px;height:900px;text-align:center"><div style="font:900 ${Math.min(172, 1500 / nm.length)}px/1 R;color:${INK.text};text-shadow:${INK.glow}">${[...nm].map((c, i) => { const q = back((a - i * 0.035) / 0.2); return `<span style="display:inline-block;opacity:${clamp(q * 2)};transform:translateY(${(1 - q) * 70}px) rotate(${(1 - q) * -14}deg)">${c}</span>`; }).join('')}</div><div style="margin-top:14px;display:flex;justify-content:center;align-items:center;gap:26px;transform:scale(${Math.max(0, back((a - 0.45) / 0.25))})"><span class="pill" style="background:#d97757;color:#fff;font:900 60px/1 R;padding:18px 42px 12px">MCP</span><span style="font:900 40px/1.1 R;color:${INK.warm};text-shadow:0 2px 14px #000">Free · open source${site ? `<br>${site}` : ''}</span></div>${[0, 1, 2].map(card).join('')}</div>`;
  },
  mit: () => `<div class="card" style="width:850px;padding:46px 50px;background:#0f141c;color:#e6e9f0"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:34px"><span style="font:900 46px/1 R">visualize-mcp</span><span class="pill" style="border:3px solid #4fe07f;color:#4fe07f;font:900 32px/1 R">Public</span></div><div style="font:900 60px/1.1 R;margin-bottom:26px">MIT License</div><div style="font:500 34px/1.5 M;color:#aeb6c6">Permission is hereby granted, <span style="background:#d97757;color:#fff;padding:2px 10px;border-radius:8px;white-space:nowrap">free of charge</span>, to any person obtaining a copy of this software…</div></div>`,
  count: (a) => { const step = act('mistake').start / 4, n = Math.min(3, Math.floor(a / step)), since = a - n * step; return `<div style="font:900 ${n < 3 ? 430 : 520}px/.9 R;color:${n < 3 ? '#f3eee4' : '#ff7a4d'};-webkit-text-stroke:36px #0a0d16;paint-order:stroke fill;transform:rotate(${n % 2 ? 4 : -4}deg) scale(${1 + 0.3 * Math.exp(-since * 14)})">${47 + n}</div>`; },
  // The page while it films, cut to the picture and the line under it.
  filming: (a) => `<div style="position:relative">${zoom(at(`try-film-${pad(Math.min(23, Math.floor((a + 0.05) * 15)))}`), 880, 1462, 676)}<div class="pill" style="position:absolute;right:26px;top:26px;background:#0a0d16d0;color:#fff;font:900 36px/1 R"><span style="color:#ff4b3a;opacity:${Math.floor(a * 3) % 2 ? 0.25 : 1}">●</span> REC</div></div>`,
  duo: (a, l, key, own) => { both(a, key, own); return '<div class="slot" style="width:1000px;height:694px"></div>'; },
  tried: () => zoom(at('tries-1'), 880, 1580, 652),
  cta: (a) => { const k = 1 + 0.035 * Math.sin(a * 7); const { keyword, name: nm, site } = reel.brand; return `${scrim}<div style="position:relative;text-align:center;width:860px"><div style="font:900 74px/1 R;color:${INK.text};display:inline-block;padding:20px 40px 14px">COMMENT</div><div style="background:#d97757;color:#fff;font:900 210px/1 R;padding:34px 20px 16px;border-radius:44px;margin:-10px 0 26px;box-shadow:0 0 90px #d9775799;transform:scale(${k})">${keyword}</div><div style="margin-top:8px;font:900 46px/1.2 R;color:${INK.text}">${nm ? `<span style="color:#f08a63;font-size:66px">${nm} MCP</span><br>` : ''}Type any topic. Get a real lesson.</div><div style="margin-top:10px;font:900 38px/1.2 R;color:${INK.warm}">Free · open source · works inside ${logoSvg(44, a * 60)} Claude${site ? `<br>${site}` : ''}</div><div style="margin-top:14px;font:700 27px/1 R;color:#fff;text-shadow:0 0 8px #000a,0 0 3px #000">Independent project, not made by Anthropic</div></div>`; },
};

// ---------- the cuts
const SEGS = [];
for (const l of lines) for (const [shot, start] of [[l.shot, l.start], ...(l.cut ? [[l.cut[0], l.start + l.cut[1]]] : [])]) {
  if (SEGS.at(-1)?.shot === shot) continue; if (SEGS.length) SEGS.at(-1).end = start; SEGS.push({ shot, start, end: lines.at(-1).end });
}

const CUTS = SEGS.slice(1).map((s) => s.start);

// ---------- one frame
const hot = (s) => s.replace('@', logoSvg(38)).replace(/\*([^*]+)\*/g, '<b>$1</b>');
const wideOf = (l) => (l.panel in WIDE ? l.panel : null);
const base = (l) => l?.panel?.replace(/\d/, '').replace('chat', 'show');
function draw(frame) {
  const t = frame / fps; let i = lines.findIndex((l) => t < l.end - 1e-6); if (i < 0) i = lines.length - 1;
  const line = lines[i], own = t - line.start; line.own = own;
  sam.g.position.set(-0.95, 0, 0); bot.g.position.set(1, 0, 0); bot.g.scale.setScalar(1); sam.lean.rotation.set(0, 0, 0); sam.lean.scale.set(1, 1, 1); world.air = 0;

  for (const [who, c, o] of [['sam', sam, 0], ['bot', bot, 1]]) {
    const p = mixPose(pose(who, lines[i - 1]?.[who] ?? line[who]), pose(who, line[who]), ease(own / 0.13)); const talk = reel.mouth[who][frame] ?? 0;
    c.face(p, t, o + 1, talk);
    const idle = Math.sin(t * 2.6 + o * 2); const beat = who === line.who ? talk : 0;
    if (who === 'sam') { c.body.rotation.set(0, p.yaw * 0.45, 0); c.head.rotation.set(p.pitch + beat * 0.07, p.yaw * 0.55, idle * 0.025 + beat * 0.03); c.body.position.y = 0.6 + idle * 0.012 + beat * 0.03; }
    else { c.lean.rotation.y = p.yaw * 0.85; c.lean.rotation.x = p.pitch * 0.4; c.lean.rotation.z = idle * 0.02; const hop = line.who === 'bot' ? Math.abs(Math.sin(Math.min(own, 0.45) / 0.45 * Math.PI)) * 0.22 : 0; c.lean.position.y = hop; c.lean.scale.set(1 - beat * 0.025, 1 + beat * 0.045, 1); c.cover.rotation.y = beat * 0.06; }
    const w = p.wave * Math.sin(t * 13) * 0.35;
    c.arms[0].rotation.set(who === 'sam' ? -0.15 : 0, 0, -(p.a + idle * 0.05)); c.arms[1].rotation.set(who === 'sam' ? -0.15 : 0, 0, p.b + idle * 0.05 + w);
  }
  sam.legs.forEach((l) => l.rotation.set(0, 0, 0));
  world.shake = 0;

  // The camera pushes in slowly through each shot; a cut lands with a small punch. Lines that share a shot share its move.
  const n = SEGS.findLastIndex((x) => t >= x.start - 1e-6), seg = SEGS[Math.max(0, n)];
  const [x, y, z, d, yaw, capY, lift = 0.55] = SHOTS[seg.shot], since = t - seg.start, k = clamp(since / (seg.end - seg.start));
  const push = reel.world === 'lab' && (seg.shot === 'race' || seg.shot === 'split') ? 1 - 0.015 * Math.sin(t) : (1 - 0.075 * k) * (1 + (n ? 0.09 * Math.exp(-since * 11) : 0));
  const swing = yaw + (k - 0.5) * 0.07 * (n % 2 ? 1 : -1) * (seg.shot === 'race' || seg.shot === 'split' ? 0 : 1);
  camera.position.set(x + Math.sin(swing) * d * push, y + lift, z + Math.cos(swing) * d * push); camera.lookAt(x, y, z); camera.updateMatrixWorld();
  world.shot = seg.shot; world.tick(t, line);
  if (world.shake) { const s = world.shake; camera.position.x += Math.sin(t * 91) * s * 0.6; camera.position.y += Math.sin(t * 77) * s; }
  if (world.air) camera.position.y += world.air * 0.35;
  drawParticles(t);
  const hit = hits(FX, CUTS, t); if (hit.shake) { camera.position.x += Math.sin(t * 97) * hit.shake * 0.6; camera.position.y += Math.sin(t * 83) * hit.shake; camera.rotation.z += Math.sin(t * 61) * hit.shake * 0.06; }
  for (const m of DUST) m.visible = !wideOf(line); world.gulp = 0; W2.clearRect(0, 0, 1080, 1920); if (wideOf(line)) WIDE[line.panel](t, line); if (SEED && t >= walled[0].start && line.panel !== 'all') { W2.save(); wall(t); W2.restore(); W2.save(); W2.globalCompositeOperation = 'destination-in'; W2.globalAlpha = mix(1, line.panel === 'name' ? 0.3 : 0.13, ease((t - lines.find((l) => l.start > walled[0].start && l.panel !== 'all').start) / 0.3)); W2.fillRect(0, 0, 1080, 1920); W2.restore(); } bar(t, line); wide.style.zIndex = wideOf(line) && !['chapter', 'all'].includes(line.panel) ? 1 : '';
  if (world.gulp) { const k = Math.sin((t - line.start) * 34) * 0.05; bot.lean.scale.x *= 1.06 + k; bot.lean.scale.y *= 1.02 - k; }
  shoot(scene, camera, hit); drawFx(pen, FX, t);
  bloom.clearRect(0, 0, 270, 480); bloom.drawImage(renderer.domElement, 0, 0, 270, 480); // the light spill, laid over the picture by the page
  $('#flash').style.opacity = Math.max(hit.flash, world.flash ?? 0);

  // The panel, its tag, and the captions: up to a few words at a time, each landing as it is said.
  const panel = $('#panel'), tag = $('#tag');
  const line0 = line.under && t < BIG.find((b) => b.at >= line.start).at ? { ...line, panel: line.under } : line; // what was there before stays until the picture comes
  if (line0.panel && !wideOf(line0)) {
    let f = i; while (f > 0 && base(lines[f - 1]) === base(line0)) f--;
    const a = t - lines[f].start; const tall = ['show', 'name'].includes(base(line0)); panel.style.top = tall ? '238px' : ''; panel.style.height = tall ? '1020px' : ''; panel.innerHTML = PANEL[base(line0)](a, line0, line0.panel, own); panel.querySelector('.slot')?.append(reelCanvas); if (line.panel === 'show') panel.querySelector('.page').append(page); panel.querySelectorAll('.fan').forEach((x, n) => x.append(fans[n]));
    const q = f ? back((a + 0.05) / 0.26) : 1; panel.style.display = 'flex'; panel.style.transform = `translateY(${(1 - q) * 150 + Math.sin(t * 1.7) * 5}px) scale(${0.82 + 0.18 * q}) rotate(${(1 - q) * -7 + Math.sin(t * 1.1) * (tall ? 0.25 : 0.5)}deg) perspective(1500px) rotateY(${(1 - q) * 55 + Math.sin(t * 1.4) * (tall ? 2 : 5)}deg) rotateX(${Math.cos(t * 1.2) * (tall ? 1 : 3)}deg)`; panel.style.opacity = clamp(q * 1.6);
  } else panel.style.display = 'none';
  tag.style.display = line.tag ? '' : 'none';
  if (line.tag) { const fresh = i && lines[i - 1].tag !== line.tag; const q = fresh ? back(own / 0.25) : 1; tag.innerHTML = hot(line.tag); tag.style.transform = `translateX(-50%) scale(${0.6 + 0.4 * q})`; }

  const groups = [], end = (w) => /[.?!:]$/.test(w.w);
  line.words.forEach((w, n) => {
    const g = groups.at(-1), len = (g?.len ?? 0) + w.w.length + 1; const stop = !g || end(g.at(-1));
    const last = n === line.words.length - 1 || end(w);
    if (stop || (len > 21 && !(last && len <= 27))) groups.push(Object.assign([w], { len: w.w.length })); else { g.push(w); g.len = len; }
  });
  const g = groups.findLast((x) => t >= x[0].s - 0.05) ?? groups[0]; const cap = $('#cap');
  const gone = line.panel === 'cta' ? false : t > line.voiceEnd + 0.75;
  cap.style.fontSize = `${Math.min(64, 64 * 25 / g.len)}px`; cap.style.top = `${capY - 45}px`; cap.innerHTML = gone ? '' : g.map((w) => { const q = back((t - w.s + 0.06) / 0.16); return `<span class="${w.hot ? 'hot' : ''}" style="opacity:${t >= w.s - 0.06 ? 1 : 0};transform:${w.hot ? `scale(${1.35 - 0.35 * q})` : `translateY(${(1 - q) * 16}px)`}">${w.w}</span>`; }).join('');
}
await document.fonts.load('700 40px K'); await document.fonts.load('900 40px R'); await document.fonts.load('700 40px R'); await document.fonts.ready;
window.seek = (f) => { draw(f); };
window.frames_ = reel.frames; draw(0); window.ready = true;
