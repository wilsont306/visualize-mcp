// A salt crystal in water. Everything is drawn to one scale: a step of the lattice, from sodium to chloride, is 282 picometres.
import { C, T, V, mat, random } from '../desk.js';
import { dot, many, print } from '../parts.js';

const STEP = .46, PM = STEP / 282, COLS = 7, ROWS = 4, DEEP = 5;
const SIZE = { Na: 102 * PM, Cl: 181 * PM, O: 140 * PM, H: 110 * PM }, BOND = 95.7 * PM, HALF = 104.5 / 2 * Math.PI / 180, NEAR = { Na: 242 * PM, Cl: 320 * PM };   // NEAR: from an ion to the oxygen of a water that holds it
const LEAN = Math.cos(.56), TAU = Math.PI * 2;   // the reader looks down at 32 degrees: with height and depth drawn this much shorter, a ball keeps its round outline
const INK = new T.Color(C.line), PENS = { Na: C.navy, Cl: C.red, O: C.rose, H: C.sky };

/* ---- Where things are ---- */
const TURN = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -.46), BASE = V(-3.45, 0, 3.98), FACE = V(0, Math.sin(.8), Math.cos(.8));
const AXES = [V(1), V(0, 1), V(0, 0, 1)].map((v) => v.applyQuaternion(TURN));
const site = (i, j, l) => V((i - (COLS - 1) / 2) * STEP, j * STEP + SIZE.Cl, (l - (DEEP - 1) / 2) * STEP).applyQuaternion(TURN).add(BASE);
const kind = (i, j, l) => (i + j + l) % 2 ? 'Cl' : 'Na';
// The turn of a water whose two hydrogens point along `way`, seen as flat on as that allows.
const posture = (way, m = new T.Matrix4()) => { const z = FACE.clone().addScaledVector(way, -FACE.dot(way)).normalize(); return new T.Quaternion().setFromRotationMatrix(m.makeBasis(way.clone().cross(z), way, z)); };
// Oxygen to sodium; to chloride one hydrogen, so the molecule stands askew.
const hold = (what, out, side = 1) => posture(what === 'Na' ? out.clone() : out.clone().negate().applyAxisAngle(FACE.clone().addScaledVector(out, -FACE.dot(out)).normalize(), side * HALF));
// Six waters round a free ion, by turns a little nearer and a little further, so that none touches the next.
const RIGHT = V(1), UP = FACE.clone().cross(RIGHT);
const shell = (what, p, from = 0) => Array.from({ length: 6 }, (_, k) => {
  const a = from + k / 6 * TAU, step = (k % 2 ? 1 : -1) * (what === 'Na' ? .37 : .2), out = V().addScaledVector(RIGHT, Math.cos(a)).addScaledVector(UP, Math.sin(a)).multiplyScalar(Math.sqrt(1 - step * step)).addScaledVector(FACE, step);
  return { p: p.clone().addScaledVector(out, NEAR[what]), q: hold(what, out, k % 2 ? 1 : -1) };
});

/* ---- A ball drawn by hand: its sign faces the reader, and a few strokes stand where the light does not reach ---- */
const drawn = (strokes) => {
  const m = mat(0xffffff);
  m.onBeforeCompile = (s) => {
    s.uniforms.ink = { value: INK };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sign; varying float mark; varying vec2 heart, reach; varying vec4 place;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 core = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.), seen = projectionMatrix * core; heart = seen.xy / seen.w; mark = sign; place = gl_Position;
        reach = length(instanceMatrix[0].xyz) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / -core.z;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 ink; varying float mark; varying vec2 heart, reach; varying vec4 place;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        vec2 at = (place.xy / place.w - heart) / reach; float px = fwidth(at.x), far = length(at), on = 0.;
        vec2 bar = abs(at) - vec2(.3, .05), post = abs(at) - vec2(.05, .3); float cut = max(bar.x, bar.y); if (mark > 0.) cut = min(cut, max(post.x, post.y));
        if (mark != 0.) on = 1. - smoothstep(-.5 * px, .5 * px, cut);
        float shade = dot(at / max(far, .001), vec2(.62, -.785));
        for (int i = 0; i < ${strokes}; i++) { float f = float(i), end = smoothstep(.62 + f * .075, .8 + f * .05, shade), line = abs(far - .915 + f * .075) / px; on = max(on, .62 * step(.01, end) * (1. - smoothstep(.55 * end, .55 * end + .8, line))); }
        gl_FragColor.rgb = mix(gl_FragColor.rgb, ink, on);`);
  };
  return m;
};

/* ---- The water's edge, printed on the paper: a tint, an ink line, and the finer lines a map draws along a shore ---- */
const pool = () => {
  const m = new T.Mesh(new T.PlaneGeometry(17, 6.4), new T.ShaderMaterial({
    blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false,
    uniforms: { ink: { value: INK }, tint: { value: new T.Color().setRGB(.885, .927, .985) }, isle: { value: new T.Vector4(BASE.x, BASE.z * LEAN, COLS * STEP / 2 + .1, DEEP * STEP / 2 + .1) } },
    vertexShader: 'varying vec3 p; void main() { p = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: `uniform vec3 ink, tint; uniform vec4 isle; varying vec3 p;
      float shore(vec2 q) { vec2 c = (q - vec2(2.1, 3.4)) / vec2(5.35, 2.95); float a = atan(c.y, c.x), r = pow(pow(abs(c.x), 2.6) + pow(abs(c.y), 2.6), 1. / 2.6);
        return (r - 1. - .035 * sin(a * 3. + 1.2) - .02 * sin(a * 7. + .4) - .011 * sin(a * 13. + 2.)) * 2.9; }
      void main() { vec2 q = p.xz; float d = shore(q), e = .004; d /= max(.35, length(vec2(shore(q + vec2(e, 0.)) - d, shore(q + vec2(0., e)) - d)) / e);
        float px = length(fwidth(q)) * .7, on = 0.; on = .8 * (1. - smoothstep(.5, 1.5, abs(d) / px));
        for (int i = 1; i < 5; i++) { float f = float(i); on = max(on, (.5 - f * .09) * (1. - smoothstep(.2, 1.1, abs(d + f * .062 + f * f * .008) / px))); }
        gl_FragColor = vec4(mix(mix(vec3(1.), tint, smoothstep(.5, -.5, d / px)), ink, on), 1.); }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .001, 3.2); m.renderOrder = -1.5; m.userData.quiet = true; return m;
};

function mount(d) {
  const g = new T.Group(); g.scale.set(1, LEAN, LEAN); d.root.add(pool(), g);
  const rnd = random(11), gone = ['6,3,4', '5,3,4'], ions = [], waters = [];
  for (let l = 0; l < DEEP; l++) for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (!gone.includes(`${i},${j},${l}`)) ions.push({ what: kind(i, j, l), p: site(i, j, l) });

  // Two are free already, each in its own water; three waters are at work on the next.
  for (const [what, p, from] of [['Cl', V(2.35, .62, 3.35), .2], ['Na', V(.55, .55, 4.75), .35]]) { ions.push({ what, p }); waters.push(...shell(what, p, from)); }
  const next = site(6, 2, 4); for (const out of AXES) waters.push({ p: next.clone().addScaledVector(out, NEAR.Na), q: hold('Na', out) });
  for (let tries = 0, free = 0; free < 22 && tries < 4000; tries++) {
    const x = -1.6 + rnd() * 8.2, z = .75 + rnd() * 4.8, p = V(x, .24 + rnd() * .3, z), a = rnd() * TAU;
    if (waters.every((w) => Math.hypot(w.p.x - x, (w.p.z - z) * .62 - (w.p.y - p.y) * .85) > .74) && ions.every((o) => Math.hypot(o.p.x - x, (o.p.z - z) * .62 - (o.p.y - p.y) * .85) > .8)) { waters.push({ p, q: posture(V().addScaledVector(RIGHT, Math.cos(a)).addScaledVector(UP, Math.sin(a))) }); free++; }
  }

  const signs = (m, value) => { m.geometry.setAttribute('sign', new T.InstancedBufferAttribute(Float32Array.from({ length: m.count }, (_, i) => value(i)), 1)); return m; };
  const thin = (m) => { m.userData.fine = true; return m; };
  const arm = (w, s) => V(s * Math.sin(HALF), Math.cos(HALF), 0).multiplyScalar(BOND).applyQuaternion(w.q).add(w.p);
  g.add(signs(many(dot(1, 32), drawn(4), ions.map((o) => ({ p: o.p, s: SIZE[o.what], c: PENS[o.what] }))), (i) => ions[i].what === 'Na' ? 1 : -1));
  g.add(signs(thin(many(dot(1, 28), drawn(3), waters.map((w) => ({ p: w.p, s: SIZE.O, c: PENS.O })))), () => 0));
  g.add(signs(thin(many(dot(1, 22), drawn(1), waters.flatMap((w) => [-1, 1].map((s) => ({ p: arm(w, s), s: SIZE.H, c: PENS.H }))))), () => 0));
  return {};
}

const on = (p) => V(p.x, p.y * LEAN, p.z * LEAN);
export default {
  question: 'Why does salt dissolve in water?', action: 'Drop it in water', mount, width: 11.2,
  labels: [
    { text: 'Chloride ion, Cl⁻', at: () => on(site(0, 3, 4).add(V(0, .12, .1))), pos: [-560, 30] },
    { text: 'Sodium ion, Na⁺', at: () => on(V(.55, .68, 4.8)), pos: [-60, 20] },
    { text: 'Water, H₂O', at: () => on(V(4.4, .3, 2)), pos: [440, 24] },
  ],
};
