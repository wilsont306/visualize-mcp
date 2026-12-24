// A salt crystal in water. Everything on the desk is drawn to one scale: a step of the lattice, from sodium to chloride, is 282 picometres.
// Blue pen is plus (sodium, the hydrogen ends of water), red pen is minus (chloride, the oxygen end): blue and red pull at each other.
import { C, T, V, clamp, ease, mat, mix } from '../desk.js';
import { between, cut, dot, many, print } from '../parts.js';

const STEP = .43, PM = STEP / 282, BOND = 95.7, ANGLE = 104.5, HALF = ANGLE / 360 * Math.PI, TAU = Math.PI * 2;
const RADIUS = { Na: 102, Cl: 181, O: 140, H: 110 }, units = (all) => Object.fromEntries(Object.entries(all).map(([what, pm]) => [what, pm * PM]));
const SIZE = units(RADIUS), NEAR = units({ Na: 243, Cl: 318 });   // NEAR: from an ion to the oxygen of a water that holds it
const PENS = { Na: C.navy, Cl: C.red, O: C.rose, H: C.sky }, NAME = { Na: 'Sodium', Cl: 'Chloride' }, PULLS = { Na: 'Water’s red end pulls the sodium', Cl: 'Water’s blue ends pull the chloride' };

// The reader looks down at 32 degrees: with height and depth drawn this much shorter, a ball keeps its round outline.
const LEAN = Math.cos(.56), seen = (p) => V(p.x, p.y * LEAN, p.z * LEAN);
const FACE = V(0, Math.sin(.58), Math.cos(.58)), RIGHT = V(1), UP = FACE.clone().cross(RIGHT), flat = (a) => V().addScaledVector(RIGHT, Math.cos(a)).addScaledVector(UP, Math.sin(a));

// Where things go, x and z on the table: the foot of the crystal, a lane for each kind of free ion (its last place is the way out), spots for water with nothing to do, and the scale (`ruler`).
// `free`: ions that are off when the page opens. `sea`: the left end of the lake before it is let in, how far back and forward it reaches, and how far left and right, 1 being the edge of the picture. `sheet`: its right edge on the page.
// `reach`: how far to the right the hand leads an ion. `tag`: its place on a phone. `labelled`: the ions with a label, by column, row and layer.
const WIDE = {
  cols: 7, rows: 4, deep: 5, foot: [-3.1, 4.5], free: 2, water: 96, sea: [-2.1, .5, 6.35, .74, .74], reach: 2.7, sheet: 5.75, ruler: [2.5, 5.36], labelled: { Cl: [0, 3, 0], Na: [3, 3, 0] },
  lanes: { Cl: [[.55, 2.7], [2.06, 2.6], [2.7, 2.6]], Na: [[.45, 5.05], [1.76, 5], [2.7, 3.1]] }, spots: [[2.3, 3.5], [1.75, 2.55], [1.65, 4.8], [-.85, 5.55]],
};
const PHONE = {
  cols: 5, rows: 4, deep: 3, foot: [-.72, 5.84], free: 1, water: 44, sea: [-.55, 1.7, 7.3, .68, 1.35], reach: 2, tag: [1.27, .3], labelled: { Cl: [0, 3, 0], Na: [3, 3, 0] },
  lanes: { Cl: [[1.55, 6.05], [2.6, 5.95]], Na: [[1.68, 3.6], [2.5, 3.55]] }, spots: [[1.72, 3.6]],
};

/* ---- A ball drawn by hand: a flat tint, one hard step of shade, a few strokes in it, and a sign that faces the reader ---- */
// `mark` says how plainly its sign shows (plus above nought, minus below), `lit` whether something happens to it now. A hydrogen (`arm`) has its sign further out
// and an ink line where it runs into its oxygen. Drawn in this order: shade, sign, that line, the ring of what is happening, strokes.
const INK = { value: new T.Color(C.line) }, NOW = { value: new T.Color(C.yellow) }, LIFT = .42;
const drawn = (strokes, text = '', arm = false) => {
  const m = mat(0xffffff), word = text ? print(text, 1, { color: '#fff' }).material.map : null, both = '#include <common>\nvarying vec3 own, place, core, tip, now;', kit = m.onBeforeCompile; m.addEventListener('dispose', () => word?.dispose());
  m.onBeforeCompile = (s) => {
    kit(s); Object.assign(s.uniforms, { ink: INK, happening: NOW, word: { value: word } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `${both} attribute float mark, lit;`).replace('#include <project_vertex>', `#include <project_vertex>
      mat4 here = modelViewMatrix * instanceMatrix; own = position; place = mvPosition.xyz; core = (here * vec4(0., 0., 0., 1.)).xyz; tip = (here * vec4(0., ${arm ? LIFT : '0.'}, 0., 1.)).xyz; now = vec3(length(instanceMatrix[0].xyz), mark, lit);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${both} uniform vec3 ink, happening; uniform sampler2D word;
      vec2 from(vec3 p) { return (place.xy / place.z - p.xy / p.z) * p.z / now.x; }   // how far across the page, in radii`).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 at = from(core), to = from(tip); float far = length(at), px = fwidth(at.x), on = 0.; diffuseColor.rgb = mix(diffuseColor.rgb, happening, now.z * smoothstep(.7, .7 + px, far));`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float light = dot(outgoingLight, vec3(.333)) / max(.05, dot(diffuseColor.rgb, vec3(.333))), soft = min(fwidth(light), .1) * .8;
      gl_FragColor.rgb = diffuseColor.rgb * mix(vec3(.86, .87, .92), vec3(1.18), smoothstep(.93 - soft, .93 + soft, light));
      ${word ? `vec2 box = to / vec2(${(word.image.width / word.image.height * .9).toFixed(3)}, .9); if (max(abs(box.x), abs(box.y)) < .5) on = texture2D(word, box + .5).a * now.y;`
        : 'vec2 bar = abs(to) - vec2(.3, .05), post = abs(to) - vec2(.05, .3); float edge = max(bar.x, bar.y); if (now.y > 0.) edge = min(edge, max(post.x, post.y)); on = (1. - smoothstep(-.5 * px, .5 * px, edge)) * abs(now.y);'}
      ${arm ? `float gap = length(own + vec3(0., ${(BOND / RADIUS.H).toFixed(4)}, 0.)) - ${(RADIUS.O / RADIUS.H).toFixed(4)}; on = max(on, .75 * (1. - smoothstep(.2, 1.1, abs(gap) / min(fwidth(gap), 4. * px))));` : ''}
      on = max(on, now.z * (1. - smoothstep(.3, 1.2, abs(far - .7) / px)) * .8); float side = dot(at / max(far, .001), vec2(.62, -.785));
      for (int i = 0; i < ${strokes}; i++) { float f = float(i), end = smoothstep(.62 + f * .075, .8 + f * .05, side), line = abs(far - .915 + f * .075) / px; on = max(on, .62 * step(.01, end) * (1. - smoothstep(.55 * end, .55 * end + .8, line))); }
      gl_FragColor.rgb = mix(gl_FragColor.rgb, ink, on);`);
  };
  m.customProgramCacheKey = () => `salt ${strokes} ${text}`; return m;
};

/* ---- The lake, printed on the paper: a tint, an ink line, and the finer lines a map draws along a shore. Behind the crystal it has a bay, so the labels stand on dry paper. ---- */
const lake = ([dry, back, front, left, right]) => {
  const edge = { value: new T.Vector4() }, m = new T.Mesh(new T.PlaneGeometry(20, 9), new T.ShaderMaterial({
    transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { ink: INK, edge },
    vertexShader: 'varying vec2 q; void main() { vec4 p = modelMatrix * vec4(position, 1.); q = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 ink; uniform vec4 edge; varying vec2 q;
      float shore(vec2 q) { vec2 c = (q - edge.xy) / edge.zw; float a = atan(c.y, c.x), r = pow(pow(abs(c.x), 2.6) + pow(abs(c.y), 2.6), 1. / 2.6), bay = pow(max(0., dot(c, vec2(-.83, -.56)) / length(c)), 9.);
        return (r - 1. + .27 * bay - .02 * sin(a * 3. + 1.2) - .016 * sin(a * 7. + .4) - .009 * sin(a * 13. + 2.)) * edge.w; }
      float line(float d, float wide, float px) { return 1. - smoothstep(wide - .5 * px, wide + .5 * px, abs(d)); }
      void main() { float d = shore(q), e = .004, px = length(fwidth(q)) * .7, on = 0.;
        if (d > -1.2) { d /= max(.35, length(vec2(shore(q + vec2(e, 0.)) - d, shore(q + vec2(0., e)) - d)) / e); on = .8 * line(d, .0095, px); for (int i = 1; i < 5; i++) { float f = float(i); on = max(on, (.5 - f * .09) * line(d + f * .062 + f * f * .008, .006, px)); } }
        float tint = .14 * smoothstep(.5, -.5, d / px); gl_FragColor = vec4(mix(vec3(.19, .47, .89) * tint, ink, on), mix(tint, 1., on)); }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .001, 3.4); m.renderOrder = -1.5; m.userData.quiet = true;
  // `u` says how far it is let in, `side` how far it is from the middle of the picture to its edge. Says where its left end is.
  m.flood = (u, side) => { const from = mix(dry, -left * side, u), to = right * side; edge.value.set((from + to) / 2, (back + front) / 2 * LEAN, (to - from) / 2, (front - back) / 2 * LEAN); return from; }; return m;
};

/* ---- One water molecule, printed large on the sheet: three round atoms that run into each other, cut where they meet ---- */
const figure = () => {
  const { O, H } = RADIUS, meet = (BOND ** 2 + O ** 2 - H ** 2) / 2 / BOND, wide = Math.sqrt(O ** 2 - meet ** 2), x = BOND * Math.sin(HALF), y = BOND * Math.cos(HALF);
  const arc = (cx, cy, r, a, b) => `M${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}A${r} ${r} 0 0 1 ${cx + r * Math.cos(b)} ${cy + r * Math.sin(b)}`;
  const end = (s, a, b) => `<path fill="#dfe8f9" transform="rotate(${-s * ANGLE / 2})" d="M${-wide} ${meet}A${H} ${H} 0 1 0 ${wide} ${meet}Z"/><path class="stroke" d="${[0, 1, 2, 3].map((i) => arc(s * x, y, H * (.91 - i * .075), a + i * .09, b - i * .11)).join('')}"/><text x="${s * (x + 34)}" y="${y + 34}">δ+</text>`;
  return `<svg viewBox="-196 -146 392 322" aria-hidden="true"><circle r="${O}" fill="#f9dfd7"/>${end(-1, .98, 1.72)}${end(1, .1, 1.5)}<path class="thin" d="M${-x} ${y}L0 0L${x} ${y}${arc(0, 0, 38, Math.PI / 2 - HALF, Math.PI / 2 + HALF)}"/><text y="-44">δ−</text><text class="small" y="76">${ANGLE}°</text></svg>`;
};

/* ---- Turning and moving ---- */
// The turn of a water whose hydrogens both point along `way`, as flat on to the reader as that allows.
const turnTo = (() => { const m = new T.Matrix4(), x = V(), z = V(); return (way, q = new T.Quaternion()) => { z.copy(FACE).addScaledVector(way, -FACE.dot(way)).normalize(); return q.setFromRotationMatrix(m.makeBasis(x.copy(way).cross(z), way, z)); }; })();
// A water that holds an ion turns its oxygen to sodium. To chloride it turns one hydrogen, so that molecule stands askew.
const hold = (() => { const way = V(), n = V(); return (what, out, side, q) => { way.copy(out); if (what === 'Cl') { n.copy(FACE).addScaledVector(out, -FACE.dot(out)).normalize(); way.negate().applyAxisAngle(n, side * HALF); } return turnTo(way, q); }; })();
// p goes to its goal without passing it; v is its speed, w how eager it is. A long way is walked at an even pace.
const follow = (p, v, goal, w, dt) => {
  if (dt === Infinity) { p.copy(goal); v.set(0, 0, 0); return; }
  const e = Math.exp(-w * dt), even = Math.min(1, 1.5 / p.distanceTo(goal)); for (const k of ['x', 'y', 'z']) { const c = (p[k] - goal[k]) * even, t = (v[k] + w * c) * dt; p[k] += (c + t) * e - c; v[k] = (v[k] - w * t) * e; }
};

function mount(d) {
  const plan = d.phone ? PHONE : WIDE, { cols, rows, deep } = plan, sea = lake(plan.sea), g = new T.Group(); g.scale.set(1, LEAN, LEAN); d.root.add(sea, g);
  let time = 0, turn = null, hot = null, held = null, asked = [];   // the ion that water is at work on, the one pointed at, the one in the hand; and all three

  /* The lattice: sodium and chloride by turns, each held by whoever sits on its six sides. */
  const tilt = new T.Quaternion().setFromAxisAngle(V(0, 1), .46), foot = V(plan.foot[0], SIZE.Cl, plan.foot[1]), ions = [], cells = new Map();
  const SIDES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map((step) => ({ step, way: V(...step).applyQuaternion(tilt) }));
  for (let l = 0; l < deep; l++) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const what = (i + j + l) % 2 ? 'Cl' : 'Na', home = V(i - (cols - 1) / 2, j, l - (deep - 1) / 2).multiplyScalar(STEP).applyQuaternion(tilt).add(foot);
    const o = { what, at: [i, j, l], home, p: home.clone(), was: V(), v: V(), goal: home.clone(), via: null, pull: V(), free: false, out: false, size: 1, spin: 0, strain: 0, ties: [], lit: 0, mark: 0, s: SIZE[what], c: PENS[what] }; o.of = o; ions.push(o); cells.set(String(o.at), o);
  }
  const beside = (o, { step }) => cells.get(String(o.at.map((n, k) => n + step[k]))), friends = (o) => SIDES.map((s) => beside(o, s)).filter(Boolean);
  const open = (o) => SIDES.filter((s) => !beside(o, s) && (o.at[1] || s.step[1] >= 0));   // the table is no way out
  // `lower`: the kind whose lane is in front, lower on the page. HIGH: how high an ion travels at most, so that nothing leaves the picture at the top.
  // `exit`: where it comes out, over the top only if it goes to the lane behind or has no other way. `past`: how far a place is past the crystal's right face, or its front if the lane is there.
  const lower = plan.lanes.Na[0][1] > plan.lanes.Cl[0][1] ? 'Na' : 'Cl', HIGH = 2.25, exit = (o) => { const p = o.home.clone(), ways = open(o); for (const s of ways) if (!s.step[1] || o.what !== lower || ways.length === 1) p.addScaledVector(s.way, STEP * 2); p.y = Math.min(p.y, HIGH); return p; }, past = (o, p) => { dir.copy(p).sub(foot); return Math.max(dir.dot(SIDES[0].way) - (cols - 1) / 2 * STEP, o.what === lower ? dir.dot(SIDES[2].way) - (deep - 1) / 2 * STEP : -9); };
  // Whoever is held by fewest goes next: of those the corner by the water, from the top down; then along the side, or on a phone along the front, away from the labels.
  const next = () => { const score = (o) => friends(o).length * 1000 - o.at[0] * 61 - o.at[2] * (plan.tag ? 140 : 60) - o.at[1] * 9; return [...cells.values()].sort((a, b) => score(a) - score(b))[0] ?? null; };

  /* Water: at work for an ion, idle at a spot, or not in use (far under the table). Out of the lake it grows where it is wanted, and dries up where it is. */
  const SIX = [0, 1, 2, 3, 4, 5]; let side = 9, shore = 0, middle = 0;   // from the middle of the page to its edge; the left end of the lake; the height on the page between the two lanes
  const waters = Array.from({ length: plan.water }, (_, i) => { const beat = (.5 + i * .618) % 1, w = { p: V(0, -9), v: V(), q: new T.Quaternion(), rest: turnTo(flat((.375 + beat * .75) * TAU)), beat, goal: V(), job: null, slot: 0, way: V(), side: 1, spot: null, near: 0, size: 0, mark: 0, c: PENS.O }; w.of = w; return w; });
  const crew = (o) => waters.filter((w) => w.job === o), fresh = ({ x, y, z }) => { const w = waters.find((one) => one.p.y < -5); if (w) { w.p.set(x, Math.max(SIZE.O, y), z); w.v.set(0, 0, 0); } return w; };
  // Every spot has its water, but for those where a free ion is to be: there it dries up.
  const refill = () => {
    for (const s of plan.spots) {
      const w = waters.find((one) => one.spot === s), taken = order.some((o) => Math.hypot(o.goal.x - s[0], o.goal.z - s[1]) < 1);
      if (w && taken) w.spot = null; else if (!w && !taken) { const one = fresh(V(s[0], SIZE.O, s[1])); if (one) one.spot = s; }
    }
  };
  // To the side `way` of an ion comes the nearest idle water, or a new one.
  const send = (o, slot, way) => { const far = (w) => w.spot ? w.p.distanceTo(o.p) : Infinity, idle = waters.reduce((a, b) => far(b) < far(a) ? b : a), w = far(idle) < 2.6 ? idle : fresh(o.p.clone().addScaledVector(way, NEAR[o.what] * 1.5)); if (w) { Object.assign(w, { job: o, spot: null, slot, side: slot % 2 ? 1 : -1 }); w.way.copy(way); } };
  // Six in a ring round a free ion, by turns nearer and further away: for sodium the corners of an octahedron.
  const ring = (o, k, sway = 0) => { const step = (k % 2 ? 1 : -1) * (o.what === 'Na' ? Math.sqrt(1 / 3) : .3); return flat(o.spin + k / 6 * TAU + sway).multiplyScalar(Math.sqrt(1 - step * step)).addScaledVector(FACE, step); };

  /* Coming off, floating away, going back. The ion that came off last stands first in its lane; who finds no place there leaves, behind the sheet or over the edge of the page. */
  const order = [], float = () => {
    const n = { Na: 0, Cl: 0 };
    for (const o of [...order].reverse()) {
      const lane = plan.lanes[o.what], k = Math.min(n[o.what]++, lane.length - 1), at = V(lane[k][0], .52, lane[k][1]), out = k === lane.length - 1;
      if (!out) o.goal.copy(at); else if (!o.out) { o.via = at; o.goal.set(plan.sheet ? 3.95 : side + 1.2, .52, at.z); } o.out = out;
    }
    refill();
  };
  // Water closes round a free ion that is in the lake, on every side the crystal leaves clear.
  const inLake = (o) => o.p.x > shore + .4, close = (o) => {
    const here = crew(o); if (here.length === 6) return;
    for (const k of SIX) if (!here.some((w) => w.slot === k)) { const way = ring(o, k), at = o.p.clone().addScaledVector(way, NEAR[o.what]); if (![...cells.values()].some((one) => one.p.distanceTo(at) < (one.s + SIZE.O) * .85)) send(o, k, way); }
    refill();
  };
  // Water at work takes the open sides of an ion in the crystal: at a corner there are three.
  const work = (o) => { turn = o; if (o) open(o).forEach((s, k) => send(o, k, s.way)); refill(); };
  // Whoever held the ion lets go, and the waters that pulled at it take their places in its ring.
  const release = (o) => {
    o.ties = friends(o); cells.delete(String(o.at)); o.free = true; order.push(o); tagged = null; if (o !== held) o.via = exit(o);
    const here = crew(o), left = [...SIX]; if (here.length) o.spin = Math.atan2(here[0].way.dot(UP), here[0].way.dot(RIGHT));
    for (const w of here) { left.sort((a, b) => ring(o, b).dot(w.way) - ring(o, a).dot(w.way)); w.slot = left.shift(); w.side = w.slot % 2 ? 1 : -1; } float();
  };
  const back = (o) => { for (const w of crew(o)) w.job = null; order.splice(order.indexOf(o), 1); cells.set(String(o.at), o); o.free = false; o.goal.copy(o.home); o.via = exit(o); float(); };

  /* What happens, and when. A stage has its words, its least time, what it does, and what must be over before the next. */
  let queue = null, until = 0, going = null, left = 0, beat = 0, hush = 0, flood = 0, wet = 0, chapter = 0, might = 0;   // `might`: how hard the waters pull at the ion they are at
  const ready = (force = 1) => { might = force; if (!turn || turn.free) work(next()); }, pull = [() => { ready(); return PULLS[turn.what]; }, 2, null, () => !d.still && turn.strain < .85], off = () => release(turn);
  // The next one goes when the one before it is nearly at its place.
  const clear = () => { const last = order.at(-1); return !last || last.p.distanceTo(last.goal) < .9; }, peel = () => { if (left && (d.still || turn.strain > .8 && clear())) { release(turn); left--; work(next()); } return left > 0; };
  // One after the other they set out for home: until all have, or until all are there.
  const ebb = (there) => () => { if (order.length > plan.free && (d.still || time > beat)) { beat = time + .36; back(order.at(-1)); } return order.length > plan.free || there && !d.still && ions.some((o) => !o.free && o.p.distanceTo(o.home) > .1); };
  const CHAPTERS = [
    ['Drop it in water', [[plan.sheet ? 'Water flows in all round the crystal' : 'Water flows in; not all is drawn', 1.8, () => { flood = 1; }], pull, ['Many small pulls set it free', 2.2, off], pull, ['Wrapped in water, it floats off', 2.6, off]]],
    ['Let more go', [['Each one gone loosens the next', 2, () => { left = 3; ready(); }, peel], ['Row by row, the least held go first', 2, () => { left = 3; }, peel]]],
    ['Let it dry', [['As it dries, the ions meet again', 1.5, () => { flood = 0; for (const w of crew(turn)) w.job = null; turn = null; }, ebb(false)], ['Plus to minus, they stack again', 2, null, ebb(true)]]],
  ];
  const rest = () => { queue = going = null; left = 0; if (cells.size < 9) chapter = 2; ready(.18); }, halt = () => { rest(); d.button(CHAPTERS[chapter][0]); };
  const step = () => {
    if (!queue?.length) { queue = [...CHAPTERS[chapter][1]]; chapter = (chapter + 1) % CHAPTERS.length; }
    const [words, long, go, more] = queue.shift(); d.say(typeof words === 'string' ? words : words()); d.button(queue.length ? 'Next' : CHAPTERS[chapter][0]); going = more; until = time + long; hush = 0; go?.();
    if (d.still) { while (going?.()); if (!queue.length) rest(); }
  };

  /* What is drawn: balls, their shadows, what still holds an ion that is being drawn away, and a sheet of paper. */
  const arms = waters.flatMap((of) => [-1, 1].map((s) => ({ of, p: V(), q: new T.Quaternion(), mark: 0, c: PENS.H, arm: V(s * Math.sin(HALF), Math.cos(HALF)).multiplyScalar(BOND * PM), bent: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -s * HALF) }))), all = [...ions, ...waters, ...arms];
  const balls = (list, detail, material, fine) => { const m = many(dot(1, detail), material, list); m.list = list; for (const k of ['mark', 'lit']) m.geometry.setAttribute(k, m[k] = new T.InstancedBufferAttribute(new Float32Array(list.length), 1)); m.userData.fine = fine; m.geometry.userData.whole = true; g.add(m); d.dress(m); m.castShadow = false; return m; };   // `whole`: a ball stands up out of the book in one piece
  const layers = [balls(ions, 24, drawn(4)), balls(waters, 20, drawn(3, 'δ−'), true), balls(arms, 16, drawn(2, 'δ+', true), true)];
  const shadow = many(dot(.98, 8), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), all); shadow.userData.quiet = shadow.castShadow = true;
  const NONE = { p: V(0, -9), s: 0 }, ties = many(new T.CylinderGeometry(1, 1, 1, 10), mat(C.yellow), Array(12).fill(NONE)); g.add(shadow, ties); d.dress(ties); ties.castShadow = false;
  const add = (kind, name) => { const el = d.names.appendChild(document.createElement(kind)); el.className = name; return el; }, write = (el, text) => { if (el.textContent !== text) { el.textContent = text; el.half = [el.offsetWidth / 2, el.offsetHeight / 2]; } }, tag = add('span', 'salt-tag'), key = add('button', 'salt-ion');
  const W = 2.2, H = 2.42, sheet = plan.sheet && new T.Mesh(cut(W, H, .05, .012), mat(C.white)), words = sheet && add('div', 'salt-sheet');
  if (sheet) { const s = 1.226; sheet.position.set(plan.sheet / s - W / 2, H / 2, 23 - 23 / s); sheet.userData.clean = true; d.root.add(sheet); words.innerHTML = `<b>Water, H₂O, has two ends</b>${figure()}<p>The <u>red end</u> pulls <i>sodium</i></p><p>The <i>blue ends</i> pull <u>chloride</u></p><small></small><small>only some water is drawn</small>`; }
  // As on a map: the scale. Like the letters on a road, its words are drawn out in depth, so that they read well from here.
  if (plan.ruler) {
    const [x, z] = plan.ruler, long = 1000 * PM, ink = new T.MeshBasicMaterial({ color: C.ink }), bar = (w, h, x) => new T.Mesh(new T.PlaneGeometry(w, h).translate(x, 0, 0), ink), words = print('1 nm', .17, { font: '500 {}px Geist, sans-serif' });
    words.position.z = .16; words.scale.y = 1.7; words.geometry.center();
    for (const m of [bar(long, .012, 0), bar(.012, .11, -long / 2), bar(.012, .11, long / 2), words]) { m.rotation.x = -Math.PI / 2; m.position.x += x + long / 2; m.position.y = .004; m.position.z += z; m.userData.quiet = true; g.add(m); }
  }

  const dir = V(), aim = V(), turned = new T.Quaternion(), swing = new T.Quaternion(), AXIS = V(0, 0, 1);
  function advance(dt) {
    const at = (w) => 1 - Math.exp(-w * dt); asked = [turn, hot, held]; wet = mix(wet, flood, at(1.7)); shore = sea.flood(wet, Math.min(8.5, side));   // on a very wide page the lake stays by the crystal
    for (const o of ions) {
      const mine = o === turn && !o.free; o.was.copy(o.p); if (o.via && (dt === Infinity || o.p.distanceTo(o.via) < (o.free ? .3 : .12))) o.via = null;
      o.strain = mix(o.strain, mine ? crew(o).reduce((low, w) => Math.min(low, w.near), 1) * might : 0, at(3.2)); aim.copy(o.via ?? o.goal).add(o.pull); if (mine && o !== held) open(o).forEach((s, k) => aim.addScaledVector(s.way, STEP * o.strain * (.34 + .07 * Math.sin(time * 4 + k * 2.1))));   // each water pulls at its side, by turns the more
      // Free ions make way for the one in the hand, as far as the reader sees them apart.
      if (o.free && held?.free && o !== held) { dir.set(aim.x - held.p.x, 0, (aim.z - held.p.z) * FACE.y); const room = Math.max(0, 1.4 - dir.length()); dir.normalize(); aim.x += dir.x * room; aim.z += dir.z * room / FACE.y; }
      // Its way leads over the crystal, never through it: first up, then across.
      if (dt < Infinity && o !== held && (o.free ? !o.via && past(o, o.p) < .45 : o.via && past(o, o.via) < .45 && Math.hypot(o.via.x - o.p.x, o.via.z - o.p.z) > .4)) { aim.y = HIGH; if (o.p.y < 1.9 && past(o, o.p) < .9) { aim.x = o.p.x; aim.z = o.p.z; } }
      follow(o.p, o.v, aim, o === held ? 14 : 2.8, dt); o.lit = mix(o.lit, asked.includes(o) ? 1 : 0, at(8));
      // An ion that has left the picture is not drawn, and its waters are free for others; so are those of one that is led onto dry paper.
      const gone = o.out && !o.via && o.p.distanceTo(o.goal) < .4; if (gone || o.free && !inLake(o)) for (const w of crew(o)) w.job = null; else if (o.free) close(o);
      o.size = mix(o.size, gone ? 0 : 1, at(9)); o.s = SIZE[o.what] * Math.max(.001, o.size);
    }
    for (const w of waters) {
      const o = w.job; let what = o?.what, far = Infinity;
      if (o) {
        // It goes along with its ion the more, the nearer it is.
        w.p.addScaledVector(dir.copy(o.p).sub(o.was), 1 - ease((w.p.distanceTo(o.was) / NEAR[what] - 1.2) / 1.6)); if (o.free) w.way.copy(ring(o, w.slot, Math.sin(time * .5 + o.at[0]) * .09));
        follow(w.p, w.v, w.goal.copy(o.p).addScaledVector(w.way, NEAR[what]), 4, dt); far = dir.copy(w.p).sub(o.p).length();
      } else {
        // Idle water makes way for an ion that floats by.
        if (w.spot) w.goal.set(w.spot[0], SIZE.O, w.spot[1]); else w.goal.copy(w.p);
        for (const one of ions) { const gone = one.p.distanceTo(w.p); if (gone < far) { far = gone; what = one.what; dir.copy(w.p).sub(one.p); } if (one.free && w.spot) { const x = w.goal.x - one.p.x, z = w.goal.z - one.p.z, by = Math.hypot(x, z) || 1, room = Math.max(0, NEAR[one.what] + SIZE.O * 2.4 - by); w.goal.x += x / by * room; w.goal.z += z / by * room; } }
        follow(w.p, w.v, w.goal, 2.4, dt);
      }
      // The nearer an ion, the more a water turns its right end to it.
      w.near = 1 - ease((far / NEAR[what] - 1.15) / 1.5); turned.copy(w.rest).multiply(swing.setFromAxisAngle(AXIS, .1 * Math.sin(time * .6 + w.beat * TAU)));
      if (w.near > 0) turned.slerp(hold(what, dir.normalize(), w.side, swing), w.near); w.q.slerp(turned, Math.min(at(7), 5 * dt / (w.q.angleTo(turned) + .001))); w.size = mix(w.size, o || w.spot ? 1 : 0, at(5)); if (!o && !w.spot && w.size < .02) w.p.y = -9;
    }
    paint(at(9));
  }

  // How near a ball comes to the reader over a point of the page.
  const front = (b, x, y) => { const off = ((b.x - x) ** 2 + (b.y - y) ** 2) / b.r ** 2; return off < 1 ? b.high + b.s * Math.sqrt(1 - off) : -Infinity; };
  // The ion the button of the keyboard lies on and would pull: the one pointed at, if it is still in the crystal.
  const choice = () => hot && !hot.free ? hot : turn;
  const tagAt = V(); let tagged = null, effort = 0, look = 0;
  function paint(u) {
    waters.forEach((w, i) => { const size = Math.max(.001, w.size); w.s = SIZE.O * size; for (const h of [arms[i * 2], arms[i * 2 + 1]]) { h.s = SIZE.H * size; h.p.copy(h.arm).multiplyScalar(size).applyQuaternion(w.q).add(w.p); h.q.copy(w.q).multiply(h.bent); } });
    for (const b of all) { const [x, y, s] = d.spot(seen(b.p)); b.x = x; b.y = y; b.r = b.s * s * d.k; b.high = b.p.dot(FACE); }
    // A sign is printed only where nothing nearer hides a part of it; on water, only while its ion is in question. Each time a fifth of them is looked at.
    look++; all.forEach((b, i) => {
      if (u === 1 || (i + look) % 5 === 0) {
        const job = b.of.job, x = b.x + (b.x - b.of.x) * LIFT * RADIUS.H / BOND, y = b.y + (b.y - b.of.y) * LIFT * RADIUS.H / BOND, [wide, tall] = (b.what === 'Cl' ? [.3, 0] : b.what ? [.3, .3] : [.4, .2]).map((n) => n * b.r), ends = [[x, y], [x - wide, y], [x + wide, y], [x, y - tall], [x, y + tall]];
        b.whole = (b.what || job && asked.includes(job)) && !all.some((a) => a !== b && (a.x - x) ** 2 + (a.y - y) ** 2 < (a.r + wide) ** 2 && ends.some((at) => front(a, ...at) > front(b, ...at)));
      }
      b.mark = mix(b.mark, !b.whole ? 0 : b.what === 'Cl' ? -1 : 1, u);
    });
    for (const m of layers) { m.set(m.list); m.list.forEach((b, i) => { m.mark.array[i] = b.mark; m.lit.array[i] = b.lit ?? 0; }); m.mark.needsUpdate = m.lit.needsUpdate = true; }
    const rods = ions.flatMap((o) => { const long = o.p.distanceTo(o.home) / STEP; return long > .03 && long < 1.2 && (o.free || asked.includes(o)) ? (o.free ? o.ties : friends(o)).map((one) => between(one.p, o.p, .036 * (1 - long / 1.2))) : []; }); ties.set(Array.from({ length: 12 }, (_, i) => rods[i] ?? NONE));
    if (u === 1 || all.some((b) => b.v?.lengthSq() > 2e-4 || b.size > .02 && b.size < .98)) { shadow.set(all); d.shade(); }

    const o = held ?? hot ?? turn; if (sheet) { const up = d.up?.(sheet.position) ?? 1, [x, y, s] = d.spot(V(sheet.position.x - W / 2, H, sheet.position.z + .03), up), k = s * d.k * W / 200; words.style.transform = `translate(${x}px, ${y}px) scale(${k}, ${k * up})`; write(words.querySelector('small'), `${order.length} of ${ions.length} ions free`); words.querySelectorAll('p').forEach((p, i) => p.classList.toggle('now', o?.what === ['Na', 'Cl'][i])); }
    const b = choice(); key.hidden = !b; if (b) { Object.assign(key.style, { transform: `translate(${b.x - b.r}px, ${b.y - b.r}px)`, width: `${b.r * 2}px`, height: `${b.r * 2}px` }); const say = `${NAME[b.what]} ion, held by ${friends(b).length}. Pull it off; the arrow keys choose another`; if (key.ariaLabel !== say) key.ariaLabel = say; }
    // The tag says what holds the ion in question, and fills up while it is pulled. It stands over or under the water that is at it: by the crystal towards the middle, out in the water towards the edge, where there is room. On a phone it has a place of its own beside the crystal.
    tag.hidden = !o; if (!o) return; const n = friends(o).length, busy = crew(o), pulling = busy.filter((w) => w.near > .8).length, crowd = `${pulling} water${pulling === 1 ? '' : 's'}`;
    write(tag, o.free ? inLake(o) ? `${crowd}${plan.tag ? '\n' : ' '}round it` : 'no water here' : `${n} ions hold it\n${queue ? `${crowd} pull${pulling === 1 ? 's' : ''}` : !open(o).length ? 'no way out' : o === held ? 'pull harder' : 'pull it off'}`); tag.style.setProperty('--pull', `${effort * 100}%`);
    const [w, h] = tag.half, reach = o.r * (busy.length ? (NEAR[o.what] + SIZE.O) / o.s : 1) + h + 2, low = o.free && o !== held ? o.what === lower : o.y > middle;
    const own = plan.tag && d.spot(V(plan.tag[0], 0, plan.tag[1]));
    if (o.free || !plan.tag && !busy.length) { const under = o.free && (low || o.y - reach < h + 2); aim.set(own && !under ? Math.max(o.x, own[0]) : o.x, o.y + (under ? reach : -reach), -50); }
    else if (own) aim.set(own[0], own[1], -50);
    else { const y = o.y + (low ? -1 : 1) * (reach + 12); aim.set(o.x + 6, y, 0); for (const b of cells.values()) if (b !== o && Math.abs(b.y - y) < b.r + 20) aim.x = Math.max(aim.x, b.x + b.r + 6); }
    tagAt.lerp(aim, o === tagged ? u : 1); tagged = o; tag.style.transform = `translate(${tagAt.x}px, ${tagAt.y}px) translate(${tagAt.z}%, -50%)`;
    // A line goes from the edge of the tag to the edge of an ion in the crystal.
    const dx = o.x - tagAt.x - w * (1 + tagAt.z / 50), dy = o.y - tagAt.y, whole = Math.hypot(dx, dy), from = Math.min(w / Math.abs(dx), h / Math.abs(dy)) * whole, long = whole - from - o.r * .85;
    tag.classList.toggle('led', !o.free && long > 4); for (const [name, value] of [['--from', `${from}px`], ['--long', `${long}px`], ['--turn', `${Math.atan2(dy, dx)}rad`]]) tag.style.setProperty(name, value);
  }

  /* The hand. An ion can be pulled off, the harder the more neighbours hold it, and then led about in its water. */
  let grip = [0, 0], dry = false; const told = (text) => { d.say(text); hush = time + 5; };
  // The ion under a pixel of the stage; water at work stands for its ion.
  const pick = (x, y) => { const far = (b) => Math.hypot(b.x - x, b.y - y) - b.r, b = all.filter((b) => (b.what || b.of.job) && far(b) < (d.phone ? 14 : 3)).sort((a, b) => front(b, x, y) - front(a, x, y) || far(a) - far(b))[0]; return b ? b.of.job ?? b : null; };
  // Where a free ion is led under the hand: over the table, or along the crystal.
  const lead = (x, y) => { let to = null; for (let h = 2.6; h > .5; h -= .06) { const p = d.under(x, y, h * LEAN), at = V(p.x, h, p.z / LEAN); for (const o of cells.values()) if (o.home.distanceTo(at) < .8) return to; to = at; } return to; };
  // It gives way a little, out of its open sides; pulled with all it takes (much = 1) it comes off.
  const tug = (o, way, much) => {
    const sides = open(o); if (!sides.length) return; if (much >= 1) { effort = 0; o.pull.set(0, 0, 0); release(o); dry = o === held && !inLake(o); told(dry ? 'Now lead it into the water' : 'It comes off, and water wraps it'); return; }
    effort = much; for (const s of SIDES) if (beside(o, s)) way.addScaledVector(s.way, -Math.max(0, way.dot(s.way))); for (const s of sides) way.addScaledVector(s.way, .6); o.pull.copy(way).multiplyScalar(STEP * .5 * Math.sqrt(much));
  };
  const loose = () => { effort = 0; for (const o of [held, hot]) o?.pull.set(0, 0, 0); }, point = (o) => { if (o !== hot) { loose(); hot = o; } };
  // The same by keyboard: the arrows choose an ion that shows, Enter pulls. One pull is enough at a corner, two on an edge, three on a face.
  key.type = 'button'; key.onblur = () => { point(null); d.wake(); };
  key.onkeydown = (e) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!way) return; e.preventDefault(); halt(); const from = choice(); let to = from, low = Infinity;
    for (const o of ions) { const on = (o.x - from.x) * way[0] + (o.y - from.y) * way[1], off = Math.abs((o.x - from.x) * way[1]) + Math.abs((o.y - from.y) * way[0]); if (!o.free && Math.abs(o.mark) > .5 && open(o).length && on > 4 && on + off * 2.5 < low) { low = on + off * 2.5; to = o; } }
    point(to); told(`${NAME[to.what]} ion, held by ${friends(to).length} ions`); d.wake();
  };
  key.onclick = () => { halt(); const o = choice(), n = friends(o).length; point(o); tug(o, V(), effort + 1 / Math.max(1, n - 2) + .001); if (o.free) { point(null); rest(); } else told(`${n} ions hold it: pull again`); d.wake(); };

  const size = () => { side = d.W / 2 / d.k; middle = d.spot(seen(V(0, .52, (plan.lanes.Cl[0][1] + plan.lanes.Na[0][1]) / 2)), 1)[1]; };
  // How it stands when the page opens: the corner by the water is open, its first ions are free, and water is at work on the next.
  size(); refill(); for (let n = 0; n < plan.free; n++) release(next()); halt(); d.say(); advance(Infinity);
  // Where a label ends: on an ion that is in its place, or on water that nothing pulls at.
  d.root.userData.end = (what) => {
    if (what === 'O') { const at = plan.spots[0], w = waters.find((one) => one.spot === at); return w && Math.hypot(w.p.x - at[0], w.p.z - at[1]) < .15 ? seen(w.p).add(V(0, w.s)) : null; }
    const [i, j, l] = plan.labelled[what], o = ions[(l * rows + j) * cols + i]; return o.p.distanceTo(o.home) < .1 ? seen(o.p).add(V(0, o.s)) : null;
  };
  return {
    act: step, size,
    tick(t, dt) { time = t; if (queue && !d.still) { if (!going?.()) going = null; if (!going && t >= until) queue.length ? step() : rest(); } if (dry && held && inLake(held)) { dry = false; told('Water wraps it on every side'); } if (hush && t > hush && !held) { hush = 0; d.say(); } advance(d.still ? Infinity : dt); },
    move(x, y) { point(queue ? null : pick(x, y)); d.stage.style.cursor = hot ? 'grab' : ''; }, leave() { point(null); d.stage.style.cursor = ''; },
    press(x, y) { point(null); held = pick(x, y); if (!held) return false; grip = [held.x - x, held.y - y]; d.stage.style.cursor = 'grabbing'; return true; },
    drag(x, y) {
      if (queue) halt(); held.via = null; x = clamp(x + grip[0], 40, d.W / 2 + plan.reach * d.k); y = clamp(y + grip[1], d.F + 16, d.H - 16);
      if (!held.free) { const [hx, hy, s] = d.spot(seen(held.home)), way = V().addScaledVector(RIGHT, x - hx).addScaledVector(UP, hy - y).divideScalar(s * d.k), n = friends(held).length, far = way.length(); tug(held, way.normalize(), far / Math.max(.1, .08 * n * (n - 1))); }
      if (held.free) held.goal.copy(lead(x, y) ?? held.goal);
    },
    // A free ion floats back to its lane; one that did not come off goes back.
    drop() { const o = held; loose(); held = null; if (dry) { dry = false; hush = 0; d.say(); } d.stage.style.cursor = ''; if (o.free) float(); if (!queue) rest(); },
    off() { d.stage.style.cursor = ''; },
  };
}

export default {
  question: 'Why does salt dissolve in water?', action: 'Drop it in water', mount, width: 13, phone: 5.6, deep: 4.1, head: .34,
  labels: [
    { text: 'Chloride ion, Cl⁻', at: (d) => d.root.userData.end('Cl'), to: [0, -12] },
    { text: 'Sodium ion, Na⁺', at: (d) => d.root.userData.end('Na'), to: [0, -26] },
    { text: 'Water, H₂O', at: (d) => d.phone ? d.root.userData.end('O') : null, to: [0, -13] },
  ],
};
