// A paper cone in a wire stand and a tin can, as wide and as high as each other inside, both cut down the middle, and a tap to fill the cone.
// Its moments are the steps of the picture: 0 full cone and empty can, 1 poured once and filled again, 2 poured twice more.
// The water is counted: what is in the cone, in the stream and in the can is at each moment as much as was filled in.
// x to the right, y up, z to us. y = 0 is the inner floor of the can and the inner tip of the cone.
import { THREE, V, paint, solid, box } from './kit/kit.js';
import { clamp, step } from './kit/field.js';
import { lines, chain, stroke, band, THIN, RIM } from './kit/parts.js';
import { lathe, TURN } from './kit/round.js';
const { PI, sin, cos, tan, atan, atan2, max, min, sqrt, cbrt, hypot } = Math;
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t));

// ---- the measures
const R = 1.76, H = 4.4, ALPHA = atan(R / H), LONG = hypot(R, H); // inside, of both. ALPHA: from the cone's middle line to its side
const PAPER = 0.1, TIN = 0.08, BOARD = -0.27;
const HOME = V(-3, 0, 0), CAN = 3; // where the tip of the cone stands, and the middle of the can
const LIP = 1.5, UP = 1.75; // where the cone's edge is while it pours, and how far it is lifted to clear the stand and the can
const SPOUT = V(-3, 6.95, -0.25);
const FULL = (PI * R * R * H) / 3; // what the cone holds
const BRIM = 0.996;
const PITCH = 0.27, SLICES = [5.8, 6.55]; // from how high one looks, and how high the two slices stand at the end

// ---- the plan: for each moment where the cone's right edge is, how far it is tipped, and how full it is
/** So far the cone is tipped when a share f of its water is left, and the water stands at its edge. What a level cut leaves of a tipped cone goes with
 *  (short side / long side) to the power of 1.5. */
const tipped = (f) => { const q = f ** (2 / 3); return atan((1 - q) / (1 + q) / tan(ALPHA)); };
const PLAN = [];
{
  const rest = V(HOME.x + R, H, 0), over = V(LIP, H + UP, 0);
  const add = (at, tip, left, more = {}) => PLAN.push({ lip: at.clone(), tip, left, pour: false, tap: false, ...more });
  const stands = (left, more) => add(rest, 0, left, more);
  const low = (tip) => H + UP - 1.12 * step(0, 0.62, tip); // once it is tipped its edge comes down to the can
  const pours = (shares) => shares.forEach((f) => add(V(LIP, low(tipped(f)), 0), tipped(f), f, { pour: true }));
  const back = () => { add(V(1.3, H + 1.2, 0), 0.66, 0); add(V(0.35, H + 1.6, 0), 0.1, 0); };
  stands(1); add(rest.clone().setY(H + UP / 2), 0, 1); add(rest.clone().setY(H + UP), 0, 1); add(rest.clone().setY(H + UP).lerp(over, 0.5), 0, 1); add(over, 0, 1);
  pours([0.89, 0.74, 0.58, 0.42, 0.26, 0.11, 0]); back(); stands(0);
  for (const f of [0.008, 0.34, 0.67, 1]) stands(f, { tap: true }); stands(1); stands(1);
  const round = () => { add(rest.clone().setY(H + UP), 0, 1); add(over, 0, 1); pours([0.6, 0.22, 0]); back(); stands(0); };
  round(); stands(0); stands(0); stands(0.008, { tap: true }); stands(1, { tap: true }); round(); // between the two all rests, with the can at two thirds
}
const at = (k) => PLAN[max(0, min(PLAN.length - 1, k))];
/** The tip of the cone, from its edge. */
const tipOf = ({ lip, tip }) => V(lip.x - R * cos(tip) - H * sin(tip), lip.y + R * sin(tip) - H * cos(tip), 0);
/** A place of the cone, given as it stands with its tip at 0. */
const inCone = (s, x, y, z = 0) => tipOf(s).add(V(x * cos(s.tip) + y * sin(s.tip), y * cos(s.tip) - x * sin(s.tip), z));

// ---- the streams: how thick at a place u from top to foot, and how far it goes to the side
const thick = (u, far) => (0.24 - 0.09 * sqrt(clamp((u * far) / 5))) * (1 + 0.9 * step(0.9, 1, u));
const FLAT = 1.35; // a stream over an edge is wider than thick
const inStream = (far) => range(40, (i) => PI * FLAT * thick((i + 0.5) / 40, far) ** 2 * (far / 40)).reduce((a, b) => a + b, 0) / FULL;
{ // What is in the can, counted in cones: all that has left the cone, but for what is still falling.
  let gone = 0;
  PLAN.forEach((s, k) => {
    if (s.pour) gone += at(k - 1).left - s.left;
    s.can = gone;
    if (s.pour) for (let i = 0; i < 8; i++) s.can = max(at(k - 1).can, gone - inStream(s.lip.y - (s.can * H) / 3));
  });
}
const levelIn = (s) => (s.can * H * BRIM) / 3;

export function make() {
  const model = new THREE.Group(), put = (id, ...all) => { for (const o of all) { o.userData.id = id; model.add(o); } return all[0]; };
  const flat = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, envMapIntensity: 0.5, side: THREE.DoubleSide });
  const skin = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.4, envMapIntensity: 0.55, ...o });
  const tinted = (m, colour) => { m.traverse((o) => { if (!o.isMesh || !o.material.vertexColors) return; const p = o.geometry.attributes.position, C = []; for (let i = 0; i < p.count; i++) colour(p.getX(i), p.getY(i), p.getZ(i)).toArray(C, 3 * i); o.geometry.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); }); return m; };
  const poses = []; // each: a function of the moment
  const back = (r, y, x = 0, n = 36, a = 0, b = PI) => range(n + 1, (i) => { const w = a + ((b - a) * i) / n; return V(x + r * cos(w), y, -r * sin(w)); }); // half a round behind the cut

  // ---- the table
  const wood = skin({ roughness: 0.75, clearcoat: 0.05 }), plank = box(12.2, 0.36, 5.4, wood, 0.12);
  tinted(plank, (x, y, z) => mixed('#ead7b4', '#d8bd90', 0.5 + 0.5 * sin(9 * z + 1.2 * sin(0.7 * x)))); plank.position.set(-0.65, BOARD - 0.18, -0.95); put('table', plank);
  put('table', lines(range(7, (i) => { const z = -2.9 + 0.66 * i; return chain(range(30, (k) => { const x = -6.5 + (11.7 * k) / 29; return V(x, BOARD + 0.004, z + 0.07 * sin(0.8 * x + 2 * i)); })); }).flat(), stroke(0.8, '#b7955f')));

  // ---- the can: thin tin with a rolled edge above and below
  const tin = paint('#c3ccd9', { metal: 0.3, rough: 0.34, coat: 0.2 }), tinCut = flat('#f3f6fa'), out = R + TIN;
  const can = lathe([[0, 0], [0, R, 0.05], [H - 0.03, R, 0.03], [H, R + 0.06, 0.03], [H, R + 0.17, 0.06], [H - 0.17, R + 0.17, 0.06], [H - 0.17, out], [0.08, out], [0.08, out + 0.08, 0.05], [BOARD, out + 0.08, 0.05], [BOARD, out - 0.03], [-0.09, out - 0.05], [-0.09, 0]], 90 * TURN, 270 * TURN, tin, { face: tinCut, line: RIM, ink: 0, fine: 5 });
  put('can', lines([1, -1].flatMap((q) => chain([[0, 0], [R, 0], [R, H - 0.02], [R + 0.05, H], [R + 0.14, H], [R + 0.17, H - 0.04], [R + 0.17, H - 0.14], [R + 0.14, H - 0.17], [out, H - 0.17], [out, 0.08], [out + 0.06, 0.08], [out + 0.08, 0.05], [out + 0.08, BOARD + 0.03], [out + 0.04, BOARD], [out - 0.03, BOARD], [out - 0.05, -0.09], [0, -0.09]].map(([x, y]) => V(CAN + q * x, y, 0.003)))), stroke(1.2)));
  can.rotation.z = PI / 2; can.position.x = CAN; put('can', can);
  put('can', lines([...chain(back(R - 0.004, H - 0.12, CAN)), ...chain(back(out + 0.004, H - 0.3, CAN)), ...chain(back(out + 0.004, 0.22, CAN)), ...chain([V(CAN + 0.5, 0.2, -sqrt(out * out - 0.25) - 0.005), V(CAN + 0.5, H - 0.3, -sqrt(out * out - 0.25) - 0.005)])], stroke(0.8, '#8390a6')));

  // ---- the cone: a sheet of paper rolled up, one edge glued over the other, with a rolled rim
  const paper = skin({ roughness: 0.85, clearcoat: 0 }), paperCut = flat('#fff8e6'), cone = new THREE.Group(), w = PAPER / cos(ALPHA), foot = PAPER / sin(ALPHA), SEAM = 1.95;
  const shell = lathe([[0, 0], [H, R], [H, R + w, 0.02], [H - 0.06, R + w - 0.02], [-foot, 0]], 90 * TURN, 270 * TURN, paper, { face: paperCut, line: RIM, ink: 1.3, fine: 4 }); shell.rotation.z = PI / 2;
  tinted(shell, (x, y, z) => { const a = atan2(-z, -y), over = step(SEAM - 0.02, SEAM, a) * (1 - step(SEAM, SEAM + 0.5, a)); return mixed('#efd194', '#e2bd77', 0.75 * over + 0.25 * (0.5 + 0.5 * sin(60 * a))); }); cone.add(shell);
  cone.add(band((a) => V((R + w + 0.045) * cos(a), H - 0.075, -(R + w + 0.045) * sin(a)), 0.075, paint('#efd194', { rough: 0.8, coat: 0 }), paperCut));
  const along = (a, r, y0, y1) => chain([y0, y1].map((y) => V(((y * R) / H + r) * cos(a), y, -((y * R) / H + r) * sin(a))));
  cone.add(lines([...along(SEAM, -0.006, 0.1, H - 0.02), ...along(SEAM, w + 0.006, 0.1, H - 0.16)], stroke(1.1, '#8a6a35')));
  put('cone', cone); poses.push((k) => { const s = at(k); cone.position.copy(tipOf(s)); cone.rotation.z = -s.tip; });

  // ---- its stand of wire, cut open like all the rest
  { const steel = paint('#a9b3c3', { metal: 0.3, rough: 0.4, coat: 0.3 }), face = flat('#dfe5ee'), y = 1.45, r = (y * R) / H + w + 0.075, wide = 1.3, low = BOARD + 0.08, g = new THREE.Group(); g.position.x = HOME.x;
    g.add(band((a) => V(r * cos(a), y, -r * sin(a)), 0.075, steel, face), band((a) => V(wide * cos(a), low, -wide * sin(a)), 0.075, steel, face));
    for (const a of [0.12, PI / 2, PI - 0.12]) g.add(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[r + 0.02, y], [r + 0.14, y - 0.3], [wide - 0.1, low + 0.3], [wide, low]].map(([q, h]) => V(q * cos(a), h, -q * sin(a)))), 20, 0.06, 8, false), steel, { line: THIN, crease: 3 }));
    put('stand', g); }

  // ---- the tap
  { const steel = paint('#b4becc', { metal: 0.45, rough: 0.3, coat: 0.2 }), dark = paint('#5b6577', { rough: 0.5, coat: 0.3 }), g = new THREE.Group(), x = -5.65, r = (SPOUT.x - x) / 2, z = -1.9, top = 7.25;
    const way = [V(x, BOARD, z), V(x, 2, z), V(x, 4.5, z), V(x, top - 0.1, z)], arch = [V(x, top - 0.12, z), ...range(17, (i) => { const a = PI - (i / 16) * PI; return V(x + r + r * cos(a), top + r * 0.62 * sin(a), z + (SPOUT.z - z) * (i / 16)); }), V(SPOUT.x, SPOUT.y, SPOUT.z)];
    for (const [p, k] of [[way, 4], [arch, 60]]) g.add(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), k, 0.15, 16, false), steel, { crease: 3, line: RIM }));
    const ring = (r0, y0, y1, c, px = x, pz = z) => { const m = solid(new THREE.LatheGeometry([[0, y0], [r0, y0], [r0, y1 - 0.05], [r0 - 0.05, y1], [0, y1]].map(([a, b]) => new THREE.Vector2(a, b)), 28), c, { crease: 0.5, line: RIM }); m.position.set(px, 0, pz); g.add(m); };
    ring(0.42, BOARD, BOARD + 0.16, steel); ring(0.27, 3.1, 3.75, steel); ring(0.22, SPOUT.y - 0.06, SPOUT.y + 0.22, steel, SPOUT.x, SPOUT.z);
    const lever = solid(new THREE.CapsuleGeometry(0.1, 0.75, 6, 12), dark, { crease: 3, line: THIN }); lever.rotation.z = 1.1; lever.position.set(x - 0.5, 3.64, z + 0.12); g.add(lever);
    put('tap', g); }

  // ---- water. Each piece is only what one sees of it: the cut face and the top
  const wet = skin({ roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 0.6 }), edge = () => stroke(1, '#3d5f9e');
  const LOWB = '#5b87e0', HIGHB = '#7ba2ee', TOPB = '#a3c1f7';
  /** The water in the cone at the moments from a to b: of its own for each stretch, for one piece can move in few ways only. */
  const ROWS = 6, ROUND = 32;
  function inTheCone(a, b) {
    const g = new THREE.BufferGeometry(), n = 2 * (ROWS + 1) + ROUND + 2, P = new Float32Array(3 * n), C = [], tri = [];
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j < 2; j++) mixed(LOWB, HIGHB, i / ROWS).toArray(C, C.length);
    for (let i = 0; i < ROUND + 2; i++) rgb(TOPB).toArray(C, C.length);
    for (let i = 0; i < ROWS; i++) { const q = 2 * i; tri.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const c = 2 * (ROWS + 1); for (let i = 0; i < ROUND; i++) tri.push(c, c + 1 + i, c + 2 + i);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(tri);
    const m = new THREE.Mesh(g, wet), l = lines(new Array(6 * (2 * ROUND)).fill(0), edge()); m.receiveShadow = true; put('water', m, l);
    const whole = range(b - a + 1, (i) => a + i).reduce((x, y) => (at(y).left > at(x).left ? y : x), a); // while it isn't seen it has a shape that is whole, for baking starts from there
    poses.push((k) => {
      const now = k < a - 1 || k > b + 1 ? whole : k, s = at(now), left = max(s.left, 1e-4);
      // standing it sinks with the cube root of what is left; tipped it goes from the edge to as far up the other side as is left
      const reach = (w) => (s.pour ? cos(s.tip + ALPHA) / (cos(s.tip) * cos(ALPHA) - sin(s.tip) * sin(ALPHA) * cos(w)) : cbrt(left)) * LONG * 0.996;
      const spot = (w, f = 1) => { const q = max(0.004, reach(w)) * f; return inCone(s, q * sin(ALPHA) * cos(w), q * cos(ALPHA), -q * sin(ALPHA) * sin(w)); };
      for (let i = 0; i <= ROWS; i++) { spot(PI, i / ROWS).toArray(P, 6 * i); spot(0, i / ROWS).toArray(P, 6 * i + 3); }
      const round = range(ROUND + 1, (i) => spot((i / ROUND) * PI)); round[0].clone().add(round[ROUND]).multiplyScalar(0.5).toArray(P, 3 * c); round.forEach((p, i) => p.toArray(P, 3 * (c + 1 + i)));
      g.attributes.position.needsUpdate = true;
      l.userData.set([...chain(round), ...chain(range(ROUND + 1, (i) => round[0].clone().lerp(round[ROUND], i / ROUND).setZ(0.005)))]);
      m.visible = l.visible = k >= a && k <= b && (s.left > 0 || at(k - 1).left > 0 || at(k + 1).left > 0);
    });
    poses.at(-1)(-9); g.computeVertexNormals();
  }
  { const cuts = [0]; for (let k = 1; k < PLAN.length; k++) if (at(k).pour !== at(k - 1).pour || k - cuts.at(-1) >= (at(k).pour ? 4 : 99)) cuts.push(k); cuts.push(PLAN.length); for (let i = 1; i < cuts.length; i++) inTheCone(cuts[i - 1], cuts[i] - 1); }

  // the water in the can: a layer for each pouring, each a little lighter
  const r = R - 0.006;
  [[LOWB, '#6690e4'], ['#769fee', '#80a8f1'], ['#94b7f7', '#9ec0fa']].forEach(([low, high], i) => {
    const g = new THREE.Group(), l = new THREE.Group(), face = new THREE.PlaneGeometry(2 * r, 1); face.translate(CAN, 0.5, 0); const lid = new THREE.CircleGeometry(r, 36, 0, PI); lid.rotateX(-PI / 2); lid.translate(CAN, 1, 0);
    g.add(tinted(new THREE.Mesh(face, wet), (_, y) => mixed(low, high, y)), tinted(new THREE.Mesh(lid, wet), () => rgb('#b4cdfa'))); for (const m of g.children) m.receiveShadow = true;
    l.add(lines([...chain([V(CAN - r, 1, 0.005), V(CAN + r, 1, 0.005)]), ...chain(back(r, 1.0005, CAN))], edge())); put('poured', g, l);
    const own = (k) => clamp(at(k).can - i);
    poses.push((k) => { g.position.y = l.position.y = (i * H * BRIM) / 3; const h = max(0.002, (own(k) * H * BRIM) / 3); g.scale.y = h; l.position.y += h - 1; g.visible = l.visible = own(k) > 0 || own(k + 1) > 0; });
  });

  // the streams, from the cone and from the tap: one for each time, with the rings it makes where it falls in
  function stream(from, ends, flatter) { // ends(k): { top, foot }, as places
    const n = 28, m = 14, P = new Float32Array(3 * (n + 1) * m), tri = [], g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m); tri.push(a, a + m, b, b, a + m, b + m); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(tri);
    const o = new THREE.Mesh(g, paint('#8db1f5', { rough: 0.15, coat: 0.9 })), last = from.at(-1), first = from[0];
    o.castShadow = o.receiveShadow = true; o.add(new THREE.Mesh(g, THIN));
    const rings = lines(new Array(6 * 48).fill(0), stroke(0.9, '#5d82c9')); put('stream', o, rings);
    poses.push((k) => {
      const q = k < first - 2 || k > last + 2 ? first : clamp(k, first - 1, last + 1), { top, foot, bend = 0, room = 0.7, rest = foot } = ends(q), far = max(0.02, top.y - foot.y), up = q < first || q > last ? 0.04 : 1;
      const over = min(1, 3 * far), lead = bend ? 7 : 0; // over an edge it first comes along on top of the water, thin and wide
      const way = range(n + 1, (i) => { if (i < lead) { const q = 1 - i / lead; return V(top.x - 0.42 * over * q, top.y - 0.05 * over * q, top.z); } const u = ((i - lead) / (n - lead)) ** 1.4; return V(top.x + (foot.x - top.x) * (bend ? sqrt(u) : u), top.y - far * u, top.z); });
      way.forEach((p, i) => {
        const T = bend ? way[min(n, i + 1)].clone().sub(way[max(0, i - 1)]).normalize() : V(0, -1, 0), R0 = thick(max(0, top.y - p.y) / far, far) * up, thin = !lead ? 1 : i < lead ? 0.08 + (0.42 * i) / lead : i < lead + 8 ? 0.5 + (0.5 * (i - lead)) / 8 : 1;
        for (let j = 0; j < m; j++) { const a = (j / m) * 2 * PI, q = (R0 * thin * cos(a)) / (flatter ? 1.1 : 1); V(p.x - T.y * q, p.y + T.x * q, p.z - R0 * (flatter ? 1.45 : 1) * (i < lead ? 0.5 + (0.5 * i) / lead : 1) * sin(a)).toArray(P, 3 * (i * m + j)); }
      });
      g.attributes.position.needsUpdate = true;
      rings.userData.set([1, 0.62].flatMap((f) => chain(range(25, (i) => { const a = (i / 24) * 2 * PI; return V(rest.x + room * f * cos(a), rest.y + 0.006, min(-0.004, rest.z - 0.6 * room * f * sin(a))); }))));
      o.visible = k >= first - 1 && k <= last + 1; rings.visible = k >= first && k <= last;
    });
    poses.at(-1)(first); g.computeVertexNormals();
  }
  const runs = (key) => { const all = []; PLAN.forEach((s, k) => { if (!s[key]) return; if (at(k - 1)[key] && k) all.at(-1).push(k); else all.push([k]); }); return all; };
  for (const run of runs('pour')) stream(run, (k) => {
    const s = at(k), foot = V(LIP + 0.5, levelIn(s) + 0.01, -0.33), top = V(LIP + 0.06, s.lip.y + 0.05, -0.33);
    return k < run[0] ? { top, foot: V(top.x + 0.02, top.y - 0.03, top.z), bend: 1, rest: foot } : k > run.at(-1) ? { top: foot.clone().add(V(0, 0.03, 0)), foot, bend: 1 } : { top, foot, bend: 1 };
  }, true);
  for (const run of runs('tap')) stream(run, (k) => {
    const level = max(0.72, H * cbrt(at(k).left)) + (at(k).lip.y - H), foot = V(SPOUT.x, level, SPOUT.z), top = SPOUT.clone(), room = min(0.55, 0.3 * (level * R) / H);
    return k < run[0] ? { top, foot: V(top.x, top.y - 0.03, top.z), room, rest: foot } : k > run.at(-1) ? { top: foot.clone().add(V(0, 0.03, 0)), foot, room } : { top, foot, room };
  }, false);

  // ---- signs: both are as wide and as high as each other
  const dashes = (a, b, d = 0.17) => { a = a.clone().setZ(-0.03); b = b.clone().setZ(-0.03); const n = max(1, Math.round(a.distanceTo(b) / (2 * d))), out = []; for (let i = 0; i < n; i++) out.push(...chain([a.clone().lerp(b, (i + 0.2) / n), a.clone().lerp(b, (i + 0.8) / n)])); return out; };
  const grey = stroke(1.8, '#4f5d78'), [L, Q] = [HOME.x - R, HOME.x + R];
  const dotted = (P) => { const out = []; for (let i = 0; i + 1 < P.length; i += 2) out.push(...chain([P[i], P[i + 1]])); return out; };
  put('frame', lines([...dashes(V(L, H, 0), V(L, 0, 0)), ...dashes(V(Q, H, 0), V(Q, 0, 0)), ...dashes(V(L, 0, 0), V(Q, 0, 0)), ...dotted(back(R, 0, HOME.x, 31)), ...dotted(back(R, H, HOME.x, 31)), ...dashes(V(Q + 0.25, H, 0), V(CAN - R - 0.22, H, 0)), ...dashes(V(Q, 0, 0), V(CAN - R - 0.22, 0, 0))], grey));

  // the thirds of the can, each marked once the water has reached it, and beside each a small cone with its number once it is poured
  const ends = PLAN.flatMap((s, k) => (at(k - 1).pour && !s.pour && k ? [k] : []));
  const DIGITS = [[[-0.1, 0.13], [0.04, 0.24], [0.04, -0.24]], [...range(9, (i) => { const a = PI * (1.02 - (i / 8) * 1.25); return [0.14 * cos(a), 0.1 + 0.14 * sin(a)]; }), [-0.15, -0.24], [0.16, -0.24]], [...range(9, (i) => { const a = PI * (0.9 - (i / 8) * 1.4); return [0.125 * cos(a), 0.115 + 0.125 * sin(a)]; }), ...range(9, (i) => { const a = PI * (0.5 - (i / 8) * 1.4); return [0.145 * cos(a), -0.105 + 0.135 * sin(a)]; })]];
  ends.forEach((from, i) => {
    if (i < 2) { const y = ((i + 1) * H) / 3, mark = put('thirds', lines([...chain(back(R - 0.012, y, CAN)), ...chain([V(CAN + R + 0.02, y, 0.01), V(CAN + R + 0.42, y, 0.01)])], stroke(1.5, '#4a5a78'))); poses.push((k) => (mark.visible = k >= from)); }
    const g = new THREE.Group(), y0 = (i * H) / 3 + 0.1, y1 = ((i + 1) * H) / 3 - 0.1, x = CAN - out - 0.32, size = 0.15, mid = (y0 + y1) / 2;
    g.add(lines(chain([V(x + 0.13, y0, 0), V(x, y0, 0), V(x, y1, 0), V(x + 0.13, y1, 0)]), stroke(1.6, '#4a5a78')));
    g.add(lines(chain(DIGITS[i].map(([a, b]) => V(x - 1.0 + 1.15 * a, mid + 1.15 * b, 0))), stroke(2.4, '#2b3854')));
    const small = new THREE.Group(); small.position.set(x - 0.42, mid - 0.4, 0); small.scale.setScalar(size * 1.2);
    const body = solid(new THREE.LatheGeometry([[0, -0.3], [R + 0.3, H], [R, H], [R - 0.1, H - 0.25], [0, H - 0.25]].map(([a, b]) => new THREE.Vector2(a, b)), 28), paint('#efd194', { rough: 0.8, coat: 0 }), { crease: 0.6, line: THIN, cast: false });
    const top = new THREE.Mesh(new THREE.CircleGeometry(R - 0.02, 28).rotateX(-PI / 2).translate(0, H - 0.05, 0), paint('#7ba2ee', { rough: 0.2, coat: 0.8 })); small.add(body, top); g.add(small); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
    put('count', g); poses.push((k) => (g.visible = k >= from));
  });

  // why it is a third: at the end a slice halfway up through each, laid out above it. A quarter of the can's is as large as the whole of the cone's
  { const green = paint('#4a9c80', { rough: 0.8, coat: 0 }), pale = paint('#dbece4', { rough: 0.8, coat: 0 }), dark = '#2f8f6b', y = H / 2, half = R / 2, last = PLAN.length - 1;
    // each lies with its cut at 0, and at the end it grows up out of it
    const slice = (r, high, mat, own, middle) => {
      const g = new THREE.Group(), coin = new THREE.Group(); coin.position.set(0, high - y, 0.5); coin.rotation.x = -PITCH; coin.add(solid(new THREE.CylinderGeometry(r, r, 0.1, 64).rotateX(PI / 2), mat, { crease: 0.5, line: RIM })); g.add(coin, own(coin));
      g.add(lines([-1, 1].flatMap((s) => dashes(V(s * r, 0, 0), V(s * r, high - y, 0), 0.1)), stroke(1.2, dark))); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); put('slices', g);
      poses.push((k) => { g.visible = k >= last - 1; const small = k === last - 1 || k === last - 2; g.scale.setScalar(small ? 0.01 : 1); g.position.copy(middle(at(small ? last - 1 : last))); });
    };
    // that of the cone, and thinly how far it is to the side of a can round it
    slice(half, SLICES[0], green, () => { const g = new THREE.Group(); g.add(lines(chain(back(half, 0), true), stroke(2.4, dark)), lines([...[-1, 1].flatMap((s) => dashes(V(s * (half + 0.12), 0, 0), V(s * R, 0, 0), 0.08)), ...dotted(back(R, 0, 0, 31))], stroke(1.3, dark))); return g; }, (s) => inCone(s, 0, y));
    slice(R, SLICES[1], pale, (coin) => {
      const quarter = new THREE.Mesh(new THREE.CircleGeometry(R - 0.03, 24, PI / 2, PI / 2), green); quarter.position.z = 0.056; coin.add(quarter, lines([...chain([V(-R, 0, 0.062), V(R, 0, 0.062)]), ...chain([V(0, -R, 0.062), V(0, R, 0.062)])], stroke(1.8, dark)));
      return lines(chain([V(-R, 0, 0.012), V(R, 0, 0.012)]), stroke(2.4, dark)); }, () => V(CAN, y, 0)); }

  const moment = (t) => Math.round(t * 20);
  return {
    model, steps: 2, floor: BOARD - 0.36, view: { yaw: 0, pitch: PITCH, dist: 22.6, look: V(-0.4, 3.6, -0.4), reach: 7 },
    times: [6000, 12000], lit: { poured: 0.06 },
    simplified: 'The fronts are cut away, and still no water runs out. The paper and the tin are drawn too thick, so it is on the inside that the cone and the can are as wide and as high as each other. Not a drop is spilled. The green rounds at the end are slices through both, halfway up.',
    pose(t) { for (const p of poses) p(moment(t)); },
    small: { poured: { at: V(CAN + 1.2, 0.5, 0.02), room: 0.6, beside: [125, 95], during: [[0.35, 2]] } },
    names(t) {
      const s = at(moment(t)), high = s.left > 0 ? H * cbrt(s.left) : H;
      return [
        { id: 'cone', at: inCone(s, -(0.41 * R + w / 2), 0.41 * H, 0.01), dx: -200, dy: 10, near: 13 },
        { id: 'water', at: inCone(s, 0, s.tip ? 0.45 * high : 0.7 * high, 0.02), dx: 150, dy: -120, near: 12 },
        { id: 'can', at: V(CAN + R + TIN / 2, 0.82 * H, 0.01), dx: 120, dy: -30, near: 13 },
      ];
    },
  };
}
export { PLAN, FULL, inStream, levelIn };
