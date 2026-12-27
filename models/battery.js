// A simple battery: zinc and copper standing in two glasses, a salt bridge between them, and a small lamp on two wires. Glasses, water, bridge,
// wire and lamp are cut open in front, along one plane. What is far too small to see, atoms and electrons, stands in two round windows, each
// with lines to the place on the metal that it shows, and as small balls in the cut wire and in the cut bridge.
// Its moments are the steps of the picture: 0 fresh, 1 after a day, 2 one zinc atom goes, 3 two electrons go over and make a copper atom,
// 4 the bridge is out, 5 it is back and ions go through it, 6 flat. x to the right, y up, z to us.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THREE, V, paint, solid, box, rod } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { vessel, bent, lines, chain, stroke, THIN, HAIR, RIM } from './kit/parts.js';
import { lathe, TURN } from './kit/round.js';
const { PI, sin, cos, max, min, abs, hypot, sign } = Math;
const TAU = 2 * PI;
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t)), range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const wave = (x, y, z) => (sin(2.1 * x + 1.3 * sin(1.7 * y + z)) + sin(2.7 * y + 1.1 * sin(1.9 * z + x)) + sin(2.3 * z + 1.2 * sin(2.2 * x + y))) / 3; // uneven, from -1 to 1

// ---- the measures
const YAW = 0.16, PITCH = 0.2; // from where one looks: the windows and the signs on the balls look there
const BOARD = -4.6, GLASS = 2.2, R = 2.03, WALL = 0.13, RIMY = -0.35, WATER = -1.25, FOOT = -4.42; // GLASS: how far the middle of a glass is to the side
const PLATE = { x: 2.6, half: 0.6, deep: 0.55, low: -3.85, high: 1.05 };
const BRIDGE = { x: 0.95, y: -0.25, r: 0.52, wall: 0.1, foot: -2.35, up: 1.9 };
const LAMP = V(0, 3.05, -1.2);
const LENS = { x: 5.6, y: 2.2, z: 1.15, r: 2.0 }, MARK = { x: 3.08, y: -2.35, z: 0.84, r: 0.42 };
const ATOM = 0.42, E = 0.2; // how large the balls are in the windows

const skin = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.55, ...o });
const flat = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, envMapIntensity: 0.5, side: THREE.DoubleSide });
/** Turned to where one looks from. */
const faced = (o) => { o.rotation.order = 'YXZ'; o.rotation.set(-PITCH, YAW, 0); return o; };
/** A flat piece from an outline of [x, y], at z. */
const sheet = (outline, z, mat, holes = []) => { const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); const g = new THREE.ShapeGeometry(s); g.translate(0, 0, z); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; };
const tinted = (m, colour) => { const p = m.geometry.attributes.position, C = []; for (let i = 0; i < p.count; i++) colour(p.getX(i), p.getY(i), p.getZ(i)).toArray(C, 3 * i); m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return m; };
const quiet = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); return o; };

// ---- signs made of round strokes: + - 2+ 2-
const DARK = paint('#16203a', { rough: 0.7, coat: 0 }), known = new Map();
/** h: how large. r: of the ball that it lies on, if it does. */
function signOf(text, h, r = 0) {
  const key = `${text} ${h} ${r}`; if (!known.has(key)) {
    const two = [...range(9, (i) => { const a = PI * (1.02 - (i / 8) * 1.25); return [0.27 * cos(a), 0.24 + 0.27 * sin(a)]; }), [-0.27, -0.48], [0.3, -0.48]], bar = [[-0.26, 0], [0.26, 0]], up = [[0, -0.26], [0, 0.26]], w = text.length > 1 ? 0.34 : 0, runs = [];
    if (text[0] === '2') runs.push(two.map(([x, y]) => [x - w, y])); runs.push(bar.map(([x, y]) => [x + w * 1.15, y])); if (text.at(-1) === '+') runs.push(up.map(([x, y]) => [x + w * 1.15, y]));
    const all = runs.map((r) => { const path = new THREE.CurvePath(); for (let i = 1; i < r.length; i++) path.add(new THREE.LineCurve3(V(r[i - 1][0], r[i - 1][1], 0), V(r[i][0], r[i][1], 0))); const g = new THREE.TubeGeometry(path, r.length > 2 ? 26 : 6, 0.085, 6, false); const ends = [r[0], r.at(-1)].map(([x, y]) => { const e = new THREE.SphereGeometry(0.085, 6, 4); e.translate(x, y, 0); return e; }); return mergeGeometries([g, ...ends]); });
    const g = mergeGeometries(all); g.scale(h, h, h * 0.6); if (r) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sqrt(max(0, r * r - p.getX(i) ** 2 - p.getY(i) ** 2))); } known.set(key, g);
  }
  const m = new THREE.Mesh(known.get(key), DARK); m.castShadow = m.receiveShadow = false; m.userData.id = 'flow'; return m;
}
/** A ball with its sign in front. size: how large the sign is. */
const BALLS = new Map();
function ion(id, r, mat, text, size, fine = 20) {
  const g = new THREE.Group(), key = `${r} ${fine}`; if (!BALLS.has(key)) BALLS.set(key, new THREE.SphereGeometry(r, fine, Math.round(fine * 0.7)));
  const b = solid(BALLS.get(key), mat, { line: THIN, crease: 3 }); b.userData.id = id; g.add(b); g.userData.ball = b;
  if (text) { const s = signOf(text, size, r); g.add(s); g.userData.sign = s; }
  return g;
}

/** A metal plate that wears thin or grows: under water its two sides stand where side(y, z, k) says and its front and
 *  back front(x, y, k) farther out, k = 0, 1, 2 for fresh, a day later and flat. */
function plate(x0, side, front, colour, rough) {
  const { half, deep, low, high } = PLATE, nu = 80, nv = 100, tri = [], K = [], ring = range(nu, (i) => { const f = (i / nu) * 4, k = Math.floor(f), q = 2 * (f - k) - 1, [c, d] = [[1, q], [-q, 1], [-1, -q], [q, -1]][k], w = (abs(c) ** 12 + abs(d) ** 12) ** (-1 / 12); return [c * w, d * w]; });
  const at = (k) => { const P = []; for (let j = 0; j <= nv; j++) { const y = low + ((high - low) * j) / nv, e = min(j, nv - j), s = e > 1 ? 1 : e ? 0.95 : 0.88; for (const [c, d] of ring) P.push(x0 + c * s * side(y, d * deep, k, c < 0 ? -1 : 1), y, d * deep * s + (abs(d) > 0.9 ? sign(d) * front(c * half, y, k) : 0)); } for (const y of [low, high]) P.push(x0, y, 0); return P; };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + ((i + 1) % nu); tri.push(a, a + nu, b, b, a + nu, b + nu); }
  const c = (nv + 1) * nu; for (let i = 0; i < nu; i++) { const n = (i + 1) % nu; tri.push(c, i, n, c + 1, nv * nu + n, nv * nu + i); }
  const S = [0, 1, 2].map(at), g = new THREE.BufferGeometry(); g.setIndex(tri); g.setAttribute('position', new THREE.Float32BufferAttribute(S[rough ? 2 : 0], 3)); g.computeVertexNormals();
  const Q = S[0]; for (let i = 0; i < Q.length; i += 3) colour(Q[i], Q[i + 1], Q[i + 2]).toArray(K, i); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.attributes.position.array.set(S[0]);
  const m = new THREE.Mesh(g, skin({ metalness: 0.4, roughness: 0.42, clearcoat: 0 })); m.castShadow = m.receiveShadow = true; m.add(new THREE.Mesh(g, RIM));
  return { m, set(a, b) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) p[i] = S[0][i] + (S[1][i] - S[0][i]) * a + (S[2][i] - S[1][i]) * b; } };
}

export function make() {
  const model = new THREE.Group(), put = (id, ...all) => { for (const o of all) { o.userData.id = id; model.add(o); } return all[0]; };
  const glass = paint('#d9e6f2', { rough: 0.12, coat: 0.9 }), glassCut = flat('#f7fbff');

  // ---- the board and the post that carries the lamp
  const wood = skin({ roughness: 0.75, clearcoat: 0.05 }), plank = box(10.4, 0.4, 4.9, wood, 0.12); plank.position.set(0, BOARD - 0.2, -0.75); tinted(plank, (x, y, z) => mixed('#ead7b4', '#d3b684', 0.5 + 0.5 * sin(9 * z + 1.2 * sin(0.7 * x)))); put('board', plank);
  put('board', lines(range(7, (i) => { const z = -2.8 + 0.62 * i; return chain(range(30, (k) => { const x = -5 + (10 * k) / 29; return V(x, BOARD + 0.004, z + 0.07 * sin(0.8 * x + 2 * i)); })); }).flat(), stroke(0.8, '#b7955f')));
  const post = box(0.46, LAMP.y - BOARD, 0.4, wood, 0.06); post.position.set(0, (LAMP.y + BOARD) / 2, LAMP.z - 0.1); tinted(post, (x) => mixed('#ead7b4', '#d3b684', 0.5 + 0.5 * sin(22 * x))); put('board', post);

  // ---- the two glasses, each with its water
  const waters = [];
  for (const s of [-1, 1]) {
    const x = s * GLASS, id = s < 0 ? 'glassL' : 'glassR', shell = lathe([[BOARD, 0], [BOARD, R, 0.2], [RIMY - 0.12, R], [RIMY, R + 0.1, 0.05], [RIMY + 0.05, R + 0.02, 0.03], [RIMY - 0.16, R - WALL], [FOOT, R - WALL, 0.14], [FOOT, 0]], 90 * TURN, 270 * TURN, glass, { face: glassCut, line: RIM, ink: 1.1, fine: 6 });
    shell.rotation.z = PI / 2; shell.position.x = x; put(id, shell);
    // marks to measure by, as on a real one
    put(id, lines(range(4, (i) => chain(range(7, (k) => { const a = (s < 0 ? 3.5 : 5.5) + (k / 6) * (i % 2 ? 0.16 : 0.28) * 1; return V(x + (R - WALL - 0.01) * cos(a) * 1, -1.08 + 0.17 * i, (R - WALL - 0.01) * sin(a)); }))).flat(), stroke(0.9, '#8da3bd', 0.0015)));
    const r = R - WALL - 0.005, wet = { roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 0.6 }, shades = s < 0 ? [0] : range(8, (i) => i / 7);
    for (const f of shades) {
      const g = new THREE.Group(), tone = (a, b) => (s < 0 ? rgb(b) : rgb(a).lerp(rgb(b), f)), top = tone('#9dbdf6', '#f0f5f9'), high = tone('#7ba2ee', '#e6eef4'), low = tone('#5b87e0', '#d5e0e9');
      const face = new THREE.PlaneGeometry(2 * r, WATER - FOOT, 1, 6); face.translate(x, (WATER + FOOT) / 2, 0); g.add(tinted(new THREE.Mesh(face, skin(wet)), (_, y) => low.clone().lerp(high, clamp((y - FOOT) / (WATER - FOOT)))));
      const lid = new THREE.CircleGeometry(r, 30, 0, PI); lid.rotateX(-PI / 2); lid.translate(x, WATER, 0); g.add(tinted(new THREE.Mesh(lid, skin(wet)), () => top)); for (const m of g.children) m.receiveShadow = true;
      put(s < 0 ? 'waterL' : 'waterR', g); if (s > 0) waters.push(g);
    }
    put(id, lines([...chain([V(x - r, WATER, 0.006), V(x + r, WATER, 0.006)]), ...chain(range(31, (i) => V(x + r * cos((i / 30) * PI), WATER + 0.005, -r * sin((i / 30) * PI))))], stroke(1, '#3d5f9e')));
  }

  // ---- the two plates. Only what stands in the water changes
  const { half, low } = PLATE, wetPart = (y) => step(WATER - 0.02, WATER - 0.45, y);
  const knobs = (a, y, f) => { let best = 9; const u = a * f, v = y * f; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const p = Math.floor(u) + i, q = Math.floor(v) + j, h = (n) => { const w = sin(p * 127.1 + q * 311.7 + n) * 43758.5; return w - Math.floor(w); }; best = min(best, hypot(u - p - h(1), v - q - h(2))); } return Math.sqrt(max(0, 1 - best * best)); }; // round knobs side by side, from 0 to 1
  const worn = (y, z, k, s) => max(0.1, half - wetPart(y) * [0, 0.2, 0.38][k] * (0.85 + 0.2 * knobs(z + 3 * s, y, 1.9) + 0.14 * wave(2.2 * y, z, 2 * s + 1) + 0.12 * step(low + 1, low, y)));
  const grown = (y, z, k, s) => half + wetPart(y) * [0, 0.21, 0.36][k] * (0.35 + 0.75 * knobs(z + 5 * s, y, 3.2) + 0.15 * wave(2 * y, z, s));
  const hollows = (x, y, k) => -wetPart(y) * [0, 0.1, 0.17][k] * (0.55 + 0.45 * knobs(x + 1, y, 1.9)), lumps = (x, y, k) => wetPart(y) * [0, 0.16, 0.24][k] * knobs(x, y, 3.2);
  const streak = (x, y, z) => 0.5 + 0.5 * sin(37 * x + 23 * z + 0.6 * sin(3 * y));
  const zincColour = (x, y, z) => mixed('#b3bcc9', '#bcc5d1', streak(x, y, z)), zincWorn = (x, y, z) => zincColour(x, y, z).lerp(rgb('#77839a'), wetPart(y) * clamp(0.35 + 0.6 * wave(5 * y, 5 * x, 4 * z)));
  const copperColour = (x, y, z) => mixed('#dd8060', '#e28b6b', streak(x, y, z)), copperGrown = (x, y, z) => copperColour(x, y, z).lerp(rgb('#c4553c'), wetPart(y) * clamp(0.4 + 0.6 * wave(6 * y, 5 * x, 5 * z)));
  const zinc = [plate(-PLATE.x, worn, hollows, zincColour, false), plate(-PLATE.x, worn, hollows, zincWorn, true)], copper = [plate(PLATE.x, grown, lumps, copperColour, false), plate(PLATE.x, grown, lumps, copperGrown, true)];
  put('zinc', ...zinc.map((p) => p.m)); put('copper', ...copper.map((p) => p.m));

  // ---- the clips, with a white handle that says which side it is
  const steel = paint('#b9c2cf', { metal: 0.45, rough: 0.35, coat: 0 }), white = paint('#fbfbf9', { rough: 0.5, coat: 0.4 });
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * PLATE.x, 0, 0);
    for (const f of [1, -1]) { const o = new THREE.Shape([[-0.3, 0.42], [-0.2, 0.52], [-0.1, 0.42], [0, 0.52], [0.1, 0.42], [0.2, 0.52], [0.3, 0.42], [0.36, 1.35], [-0.36, 1.35]].map(([x, y]) => new THREE.Vector2(x, y))), e = new THREE.ExtrudeGeometry(o, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); const m = solid(e, steel, { line: THIN, crease: 0.5 }); m.position.z = f > 0 ? PLATE.deep + 0.02 : -PLATE.deep - 0.12; g.add(m); }
    const pin = rod(0.13, 1.5, steel, { line: THIN }); pin.rotation.x = PI / 2; pin.position.y = 1.16; g.add(pin);
    const boot = box(1.0, 0.95, 1.36, white, 0.2); boot.position.y = 1.72; g.add(boot);
    const mark = signOf(s < 0 ? '-' : '+', 0.95); mark.position.set(0, 1.72, 0.7); g.add(mark); put(s < 0 ? 'clipL' : 'clipR', g);
  }

  // ---- the wires, their plastic open in front, so that one sees the copper in them and what runs there
  const HALFWAY = LAMP.y + 0.3, way = (s) => [[s * 2.6, 2.05, 0], [s * 2.58, 2.75, -0.02], [s * 2.25, 3.4, -0.25], [s * 1.55, 3.68, -0.75], [s * 0.95, HALFWAY + 0.12, -1.1], [s * 0.4, HALFWAY, -1.2]];
  const green = paint('#4fae8a', { rough: 0.5, coat: 0.4 }), core = paint('#e0a17c', { rough: 0.45, coat: 0.2 });
  for (const s of [-1, 1]) put(s < 0 ? 'wireL' : 'wireR', vessel(way(s).map((p) => [...p, 0.27, 0.075]), { out: green, inside: core, rim: flat('#d8f0e4'), cut: (_, p) => p.z + 0.07, n: 36, round: 16, ends: [false, false] }));
  const line = new THREE.CatmullRomCurve3([...way(-1), ...way(1).reverse()].map((p) => V(...p)), false, 'centripetal');

  // ---- the lamp: holder, screw, a glass ball cut open, the thread on its two posts
  { const dark = paint('#5b6577', { rough: 0.5, coat: 0.3 }), g = new THREE.Group(), base = rod(0.66, 0.62, dark, {}, 0.12); base.position.y = 0.3; g.add(base);
    const screw = new THREE.LatheGeometry([[0, 0.6], [0.4, 0.6], ...range(17, (i) => [0.37 + 0.035 * cos(i * PI / 2), 0.62 + 0.026 * i]), [0.34, 1.08], [0, 1.08]].map(([r, y]) => new THREE.Vector2(r, y)), 36); g.add(solid(screw, steel, { crease: 0.9, line: THIN }));
    for (const s of [-1, 1]) { const b = rod(0.17, 0.3, steel, { line: THIN }); b.rotation.x = PI / 2; b.position.set(s * 0.36, 0.3, 0.62); g.add(b); const slit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.02), DARK); slit.rotation.z = 0.5 * s; slit.position.set(s * 0.36, 0.3, 0.775); g.add(slit); }
    g.position.copy(LAMP); put('socket', g); }
  const BULB = LAMP.y + 1.98, pear = (off) => range(25, (i) => { const a = (i / 24) * 2.72, r = (0.98 - off) * sin(a), y = (0.98 - off) * cos(a); return [BULB + y - (a > 2 ? 0.1 * (a - 2) : 0), max(a > 1 ? 0.3 - off : 0, r)]; });
  const lining = (color, glow) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, envMapIntensity: 0.4, side: THREE.DoubleSide }); if (glow) { m.emissive = rgb(color); m.emissiveIntensity = glow; } return m; };
  { const g = lathe([...pear(0), ...pear(0.07).reverse()], 90 * TURN, 270 * TURN, glass, { face: glassCut, ink: 1.2, fine: 6 }); g.rotation.z = PI / 2; g.position.z = LAMP.z; put('glow', g); }
  const inner = (mat) => { const g = lathe(pear(0.08), 90 * TURN, 270 * TURN, mat, { closed: false, line: null, fine: 7 }); g.rotation.z = PI / 2; g.position.z = LAMP.z; quiet(g); return put('glow', g); };
  const onInner = inner(lining('#ffd98a', 0.75)), offInner = inner(lining('#aab6c6'));
  const coil = () => new THREE.CatmullRomCurve3([V(-0.36, BULB - 0.1, 0), ...range(41, (i) => { const a = (i / 40) * TAU * 5; return V(-0.32 + 0.64 * (i / 40), BULB + 0.08 + 0.12 * sin(a), 0.1 * cos(a)); }), V(0.36, BULB - 0.1, 0)]);
  const thread = (color, glow) => { const m = solid(new THREE.TubeGeometry(coil(), 90, 0.036, 6, false), lining(color, glow), { line: HAIR, crease: 3, cast: false }); m.position.z = LAMP.z + 0.05; return put('thread', m); };
  const hot = thread('#f0542c', 0.8), cold = thread('#6b7484');
  for (const s of [-1, 1]) put('postL', solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.12, LAMP.y + 1.0, LAMP.z), V(s * 0.16, BULB - 0.6, LAMP.z + 0.04), V(s * 0.36, BULB - 0.08, LAMP.z + 0.05)]), 14, 0.04, 8, false), steel, { line: HAIR, crease: 3 }));
  const rays = range(5, (i) => { const a = PI / 2 + (i - 2) * 0.62, g = new THREE.Group(), m = solid(new THREE.CapsuleGeometry(0.07, 0.42, 4, 10), lining('#ffd98a', 0.6), { line: THIN, crease: 3, cast: false }); m.receiveShadow = false; m.position.y = 1.5; g.add(m); g.position.set(0, BULB, LAMP.z); g.rotation.z = a - PI / 2; return put('ray', g); });

  // ---- the salt bridge: a bent glass tube, its front half gone, with stiff jelly in it and wool in its mouths
  const lift = new THREE.Group(); model.add(lift); const on = (id, ...all) => { for (const o of all) { o.userData.id = id; lift.add(o); } };
  const { x: bx, y: by, r: br, wall: bw, foot: bf } = BRIDGE, spine = [...range(7, (i) => [-bx, bf + ((by - bf) * i) / 7]), ...range(17, (i) => { const a = PI - (i / 16) * PI; return [bx * cos(a), by + bx * sin(a)]; }), ...range(7, (i) => [bx, by - ((by - bf) * (i + 1)) / 7])];
  on('bridge', vessel(spine.map(([x, y]) => [x, y, 0, br, bw]), { out: glass, inside: glass, rim: glassCut, cut: () => 0.03, n: 60, round: 22 }));
  { const s = br - bw - 0.005, out = [], inn = []; for (const [x, y] of spine) { const a = y > by ? Math.atan2(y - by, x) : x < 0 ? PI : 0; out.push([x + s * cos(a), y + s * sin(a)]); inn.push([x - s * cos(a), y - s * sin(a)]); }
    const j = sheet([...out, ...inn.reverse()], 0.02, new THREE.MeshPhysicalMaterial({ color: '#f6ecd4', roughness: 0.3, clearcoat: 0.6, envMapIntensity: 0.5, side: THREE.DoubleSide })); on('jelly', j);
    for (const [q, id] of [[-1, 'plugL'], [1, 'plugR']]) { const wool = range(9, (i) => { const e = new THREE.SphereGeometry(0.17 + 0.03 * sin(5 * i), 12, 9); e.translate(q * bx + (-0.24 + 0.24 * (i % 3)), bf + 0.1 + 0.13 * ((i / 3) | 0), 0.0 + 0.03 * cos(4 * i)); return e; }); for (const e of wool) on(id, solid(e, paint('#ffffff', { rough: 0.95, coat: 0 }), { line: HAIR, crease: 3 })); } }

  // ---- the balls that run in the wire. They stand in a row, and all go on by the same way
  const eBlue = paint('#5f8ce8', { rough: 0.35, coat: 0.5 }), long = line.getLength(), SLOTS = 15, gap = long / SLOTS, RUN = [[0, 0], [0.08, 0], [0.95, 8], [2.05, 8], [2.3, 8], [2.75, 10], [4.35, 10], [4.95, 13], [5.05, 13], [5.85, 17]], ran = (t) => { for (let i = 1; i < RUN.length; i++) if (t <= RUN[i][0]) { const [[a, x], [b, y]] = [RUN[i - 1], RUN[i]]; return x + (y - x) * clamp((t - a) / (b - a)); } return 17; };
  // n: the slot it stands in at the start; those less than 0 are still in the zinc. 'e' is the one that has the name, or that a step is about: the
  // two that zinc lets go in the second step are 9 and 10 behind. The others have an id of their own, so that only those two light up
  const THIRD = 3, ofName = (n) => (n === THIRD ? [-1, 0.5] : n === THIRD - 8 ? [0.5, 1.2] : n === -9 || n === -10 ? [2, 9] : n === THIRD - 17 ? [5.5, 9] : null);
  const runners = range(SLOTS + 17, (i) => SLOTS - 1 - i).flatMap((n) => { const when = ofName(n); return (when ? [['e', (t) => t >= when[0] && t <= when[1]], ['others', (t) => t < when[0] || t > when[1]]] : [['others', () => true]]).map(([id, there]) => { const g = faced(ion(id, E * 0.94, eBlue, '-', 0.36, 12)); g.userData.ball.castShadow = false; model.add(g); return { g, n, there }; }); });

  // ---- the windows. In each x goes to the side of the water, so that both are made alike: side -1 is the left one
  const windows = {}, grey = paint('#aab4c4', { metal: 0.25, rough: 0.35, coat: 0.3 }), red = paint('#e08064', { metal: 0.2, rough: 0.38, coat: 0.3 }), greyIon = paint('#c2cad6', { rough: 0.5, coat: 0.3 }), redIon = paint('#ea9478', { rough: 0.5, coat: 0.3 }), frame = paint('#eef2f8', { rough: 0.4, coat: 0.5 });
  const { r: LR } = LENS, COL = 0.35, STEP = 2 * ATOM * 0.866, ROWS = [1.26, 0.42, -0.42, -1.26];
  for (const s of [-1, 1]) {
    const g = faced(new THREE.Group()); g.position.set(s * LENS.x, LENS.y, LENS.z); model.add(g); const own = (id, o) => { o.userData.id = id; g.add(o); return o; };
    const dish = new THREE.LatheGeometry([[0, -0.5], [LR + 0.13, -0.5, 1], [LR + 0.16, -0.4], [LR + 0.16, 0.06], [LR + 0.12, 0.1], [LR, 0.1], [LR - 0.03, 0.06], [LR - 0.03, -0.4], [0, -0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 72); dish.rotateX(PI / 2); own('lens', solid(dish, frame, { crease: 0.5 }));
    const edge = 0.72, a0 = Math.acos(edge / (LR - 0.03)), arc = (a, b) => range(41, (i) => { const w = a + ((b - a) * i) / 40; return [-s * (LR - 0.03) * cos(w), (LR - 0.03) * sin(w)]; }); // the metal's side is towards the middle of the whole
    own('lens', sheet(arc(a0, TAU - a0), -0.385, flat(s < 0 ? '#e6f0fc' : '#dbe8fd'))); own('lens', sheet(arc(-a0, a0), -0.385, flat(s < 0 ? '#8d98aa' : '#c0644b')));
    // the atoms that stay: those at the edge of the window are cut off by it
    for (const [c, ys] of [[1, [0, 0.84, -0.84, 1.68, -1.68]], [2, [0.42, -0.42, 1.26, -1.26]]]) for (const y of ys) { const x = COL + STEP * c; if (hypot(x, y) > LR + 0.2) continue; const b = new THREE.SphereGeometry(ATOM, 20, 14); b.translate(x * -s, y, 0); const p = b.attributes.position; for (let i = 0; i < p.count; i++) { const l = hypot(p.getX(i), p.getY(i)), k = LR - 0.04; if (l > k) p.setXY(i, (p.getX(i) * k) / l, (p.getY(i) * k) / l); } b.deleteAttribute('normal'); own('lens', solid(b, s < 0 ? grey : red, { line: THIN, crease: 1.1 })); }
    windows[s] = { g, put: (id, o) => { g.add(o); return o; }, at: (x, y, z = 0) => V(-s * x, y, z) };
    // from the window to the place it shows
    const m = V(s * -MARK.x, MARK.y, MARK.z); m.x = s < 0 ? -MARK.x + 0.16 : MARK.x;  const ring = range(40, (i) => V(MARK.r * cos((i / 40) * TAU), MARK.r * sin((i / 40) * TAU), 0).applyEuler(g.rotation).add(m)), u = m.clone().sub(g.position).applyQuaternion(g.quaternion.clone().invert()), d = Math.atan2(u.y, u.x), lean = Math.acos((LR + 0.16 - MARK.r) / hypot(u.x, u.y));
    const to = [d + lean, d - lean].map((w) => [[LR + 0.16, g.position], [MARK.r, m]].map(([r, c]) => V(r * cos(w), r * sin(w), 0.02).applyEuler(g.rotation).add(c))); // the two lines that touch both rounds
    const l = lines([...chain(ring, true), ...to.flatMap((p) => chain(p))], stroke(1.5, '#1d2433', 0.004)); l.userData.id = 'lens'; model.add(l);
  }
  const moves = []; // each: a function of t
  const go = (keys, t) => { if (t <= keys[0][0]) return keys[0][1].clone(); for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return keys[i - 1][1].clone().lerp(keys[i][1], step(keys[i - 1][0], keys[i][0], t)); return keys.at(-1)[1].clone(); };
  const L = windows[-1], C = windows[1];
  /** Two electrons, in the window w: where they are along keys, and from when to when they are there. */
  const pair = (w, ids, keys, from, till) => ids.forEach((id, k) => { const e = w.put(id, ion(id, E, eBlue, '-', 0.36, 16)); e.userData.ball.castShadow = false; moves.push((t) => { e.position.copy(go(keys.map(([a, p]) => [a, w.at(p[0] + (p[2] ?? 1) * (k ? 0.12 : -0.12), p[1] + (p[2] ?? 1) * (k ? -0.24 : 0.24), 0.56)]), t)); e.visible = t >= from && t <= till; }); });
  // zinc: an atom in the first row goes into the water, and its two electrons stay
  const leave = (id, row, to, t0, till, ids) => {
    const b = L.put(id, ion(id, ATOM, grey, '2+', 0.43)), from = L.at(COL, ROWS[row]), end = L.at(...to); moves.push((t) => { b.position.copy(go([[t0, from], [t0 + 0.6, end]], t)); b.position.z = 0.12 * step(t0, t0 + 0.2, t); b.userData.sign.visible = t > t0 + 0.12; });
    const y = ROWS[row]; pair(L, ids, [[t0, [COL, y, 1]], [till, [COL + 0.1, y, 1]], [till + 0.35, [1.05, 1.95, 0.6]]], t0 + 0.1, till + 0.3);
  };
  const stay = (w, id, mat, x, y) => { const b = w.put(id, ion(id, ATOM, mat, '2+', 0.43)); b.position.copy(w.at(x, y)); return b; };
  stay(L, 'zn', greyIon, -1.42, -0.4); stay(L, 'zn2', greyIon, -0.8, 1.38);
  leave('zn3', 3, [-0.72, -1.36], 0.1, 0.55, ['others', 'others']); leave('zn4', 1, [-1.38, 0.52], 1.15, 2.05, ['e', 'e']); leave('zn5', 2, [-0.5, -0.48], 5.05, 5.3, ['others', 'others']); leave('zn6', 0, [-0.46, 0.46], 5.3, 5.55, ['others', 'others']);
  // copper: an ion comes to the metal, takes two electrons and is an atom
  const land = (id, row, from, t0, t1, ids, atom) => {
    const b = C.put(id, ion(id, ATOM, redIon, '2+', 0.43)), a = C.put(atom, ion(atom, ATOM, red)), end = C.at(COL, ROWS[row]); a.position.copy(end);
    moves.push((t) => { b.position.copy(go([[t0, C.at(...from)], [t1 - 0.22, end]], t)); b.visible = t < t1; a.visible = t >= t1; });
    const y = ROWS[row]; pair(C, ids, [[t0, [1.05, 1.95, 0.6]], [t1 - 0.2, [COL + 0.12, y, 1]], [t1, [COL, y, 0.7]]], t0 + 0.02, t1 + 0.02);
  };
  land('cu2', 0, [-0.72, 1.36], 0.2, 0.9, ['others', 'others'], 'atoms'); land('cu3', 1, [-1.3, 0.55], 2.45, 2.95, ['others', 'others'], 'atom'); land('cu', 2, [-0.75, -0.45], 5.1, 5.45, ['others', 'others'], 'atoms'); land('cu4', 3, [-0.75, -1.4], 5.4, 5.75, ['others', 'others'], 'atoms');

  // ---- what goes through the bridge
  const straw = paint('#8fd0c4', { rough: 0.45, coat: 0.4 }), violet = paint('#a596ea', { rough: 0.45, coat: 0.4 }), IR = 0.3;
  const through = [
    ['so', straw, '2-', [[-bx, -1.75], [-bx, -2.5], [-1.5, -3.35]]], ['na', violet, '+', [[bx, -1.75], [bx, -2.5], [1.18, -3.5]]], ['na2', violet, '+', [[bx, -0.9], [bx, -1.6], [bx - 0.12, -2.78]]],
    ['so2', straw, '2-', [[-0.36, by + 0.88], [-0.88, by + 0.36], [-bx, -1.1]]], ['na3', violet, '+', [[-bx, -0.35], [-0.3, by + 0.9], [0.5, by + 0.8]]], ['na4', violet, '+', [[0.5, by + 0.8], [0.93, by + 0.15], [bx, -1.35]]],
  ].map(([id, mat, text, p]) => { const g = faced(ion(id.slice(0, 2), IR, mat, text, text.length > 1 ? 0.33 : 0.4, 16)); g.userData.ball.castShadow = false; model.add(g); return { g, c: new THREE.CatmullRomCurve3(p.map(([x, y]) => V(x, y, 0.16)), false, 'centripetal') }; });
  const navy = paint('#2f58c4', { rough: 0.45, coat: 0.3 });
  const arrows = [-1, 1].map((s) => { const p = [[2.62, 3.55, 0.1], [2.15, 4.1, -0.1], [1.35, 4.32, -0.6]].map(([x, y, z]) => V(s * x, y, z)); const m = bent(s < 0 ? p : p.reverse(), navy, { r: 0.1, head: 0.28, long: 0.55 }); quiet(m); return put(s < 0 ? 'way1' : 'way2', m); });

  const lifted = (t) => BRIDGE.up * step(3.05, 3.6, t) * (1 - step(4.02, 4.3, t)), DRY = WATER - bf, burns = (t) => lifted(t) < DRY && t < 5.88;
  const flow = (t) => step(4.4, 4.96, t);
  return {
    model, steps: 6, floor: BOARD - 0.4, view: { yaw: YAW, pitch: PITCH, dist: 31, look: V(0, 0.5, -0.4), reach: 8 },
    times: [3400, 2600, 3400, 1800, 3200, 3800], lit: { waterR: 0.08, zinc: 0.02, copper: 0.02, bridge: 0.6, e: 0.9, zn4: 0.8, atom: 0.6, so: 0.4, na: 0.25 },
    simplified: 'All the balls are far too large, and one stands for very many. The round windows show the metal as if seen from very near. A real wire is full of electrons that crawl along. The sulfate in the water from the start is left out. The fronts of the glasses, the bridge, the wire and the lamp are cut away. The metal strips are drawn too thick. One real cell like this is too weak for a lamp, and in one day its strips would change far less.',
    pose(t) {
      const a = step(0.08, 0.95, t), b = step(5.05, 5.85, t); for (const [k, set] of [zinc, copper].entries()) set.forEach((p, i) => { p.set(a, b); p.m.visible = i ? t >= 0.3 : t < 0.3; });
      const on = burns(t); onInner.visible = hot.visible = on; offInner.visible = cold.visible = !on; const weak = 1 - 0.6 * step(5.4, 5.85, t); rays.forEach((r) => { r.visible = on; r.scale.setScalar(1); r.children[0].scale.y = weak; r.children[0].position.y = 1.5 - 0.2 * (1 - weak); });
      const fade = Math.round(step(5.05, 5.9, t) * (waters.length - 1)); waters.forEach((w, i) => (w.visible = i === fade));
      for (const { g, n, there } of runners) { const u = (n + 0.5 + ran(t)) / SLOTS; g.position.copy(line.getPointAt(clamp(u))); g.position.z += 0.06; g.visible = u > 0 && u < 1 && there(t); }
      for (const m of moves) m(t);
      lift.position.y = lifted(t);
      const s = max(0.05, step(4.3, 4.42, t)); for (const { g, c } of through) { g.visible = t > 4.3; g.scale.setScalar(t < 4.3 ? 1 : s); g.position.copy(c.getPointAt(flow(t))); }
      for (const m of arrows) m.visible = on && t > 0.08 && t < 5.7;
    },
    small: {
      plugL: { at: (t) => V(-bx, bf + 0.12 + lifted(t), 0.2), room: 0.3 },
      wireL: { at: V(...way(-1)[2]).add(V(-0.2, 0.16, 0)), room: 0.25 },
      zn: { at: L.at(-1.42, -0.4, 0.3).add(V(-0.2, -0.24, 0)).applyEuler(L.g.rotation).add(L.g.position), room: 0.5, beside: [-120, 40], wide: true },
      cu: { at: (t) => go([[5.1, C.at(-0.75, -0.45, 0.3)], [5.3, C.at(COL, ROWS[2], 0.3)]], t).add(V(0.2, -0.24, 0)).applyEuler(C.g.rotation).add(C.g.position), room: 0.5, beside: [130, 40], wide: true, during: [[0, 5.1]] },
      atom: { at: C.at(COL, ROWS[1], ATOM).applyEuler(C.g.rotation).add(C.g.position), room: 0.5, beside: [150, -110], wide: true, during: [[2.95, 6]] },
      so: { at: (t) => through[0].c.getPointAt(flow(t)).add(V(-0.12, -0.2, 0.2)), room: 0.35, beside: [-50, 92], wide: true, during: [[4.4, 6]] },
      na: { at: (t) => through[1].c.getPointAt(flow(t)).add(V(0.1, -0.2, 0.2)), room: 0.35, beside: [60, 88], wide: true, during: [[4.4, 6]] },
    },
    names(t) {
      const out = t > 3.3 && t < 4.2, inside = t > 1.1 && t < 2.2; // the electron's name goes along with the two that the steps follow
      const e = inside ? L.at(COL - 0.12, ROWS[1] + 0.24, 0.75).applyEuler(L.g.rotation).add(L.g.position) : line.getPointAt(((t <= 1.1 ? THIRD : t < 4.6 ? 1 : t < 5.4 ? 4 : THIRD) + 0.5) / SLOTS).add(V(0, 0, 0.25));
      return [
        { id: 'waterL', at: V(-3.78, -3.85, 0.02), dx: -160, dy: 10, near: 14 },
        { id: 'waterR', at: V(3.88, -4.0, 0.02), dx: 160, dy: 10, near: 14 },
        { id: 'zinc', at: V(-2.38, -0.75, PLATE.deep + 0.01), dx: -200, dy: -10, near: 12 },
        { id: 'copper', at: V(2.3, -0.75, PLATE.deep + 0.01), dx: 200, dy: -10, near: 12 },
        { id: 'bridge', at: V(0, by + bx + (out ? 0.06 - br : br - 0.06) + lifted(t), 0.05), dx: 0, dy: out ? 200 : -56, near: 12 },
        { id: 'glow', at: V(0.55, BULB + 0.45, LAMP.z - 0.4), dx: 150, dy: -30, near: 10 },
        { id: 'e', at: e, dx: inside ? -20 : -110, dy: inside ? -135 : -70, near: 9 },
      ];
    },
  };
}
