// A salt crystal in water. Everything on the desk is drawn to one scale: a step of the lattice, from sodium to chloride, is 282 picometres.
// Blue pen is plus (sodium, the hydrogen ends of water), red pen is minus (chloride, the oxygen end): blue and red pull at each other.
import { C, T, V, clamp, ease, mat, mix, random } from '../desk.js';
import { between, cut, dot, many, print } from '../parts.js';

const STEP = .43, PM = STEP / 282, RADIUS = { Na: 102, Cl: 181, O: 140, H: 110 }, BOND = 95.7, ANGLE = 104.5, HALF = ANGLE / 360 * Math.PI, TAU = Math.PI * 2;
const units = (all) => Object.fromEntries(Object.entries(all).map(([what, pm]) => [what, pm * PM])), SIZE = units(RADIUS), NEAR = units({ Na: 243, Cl: 318 });   // NEAR: from an ion to the oxygen of a water that holds it
const PENS = { Na: C.navy, Cl: C.red, O: C.rose, H: C.sky }, NAME = { Na: 'Sodium', Cl: 'Chloride' };
const PULLS = { Cl: 'The blue ends of water pull the chloride', Na: 'The red end of water pulls the sodium' }, CLOSES = { Cl: 'Water closes in, blue ends to chloride', Na: 'Water closes in, red ends to the sodium' };
const LEAN = Math.cos(.56), seen = (p) => V(p.x, p.y * LEAN, p.z * LEAN);   // the reader looks down at 32 degrees: with height and depth this much shorter, a ball keeps its round outline

// Where things go, x and z on the table: the crystal, two lanes in which free ions float away, spots for water that has nothing to do, and banks that the water only reaches later.
// `marks` are the ions with a label: which one, and whether at its top or its foot.
const WIDE = { cols: 7, rows: 4, deep: 5, foot: [-3.36, 4.66], free: 2, water: 96, shore: 5.2, sheet: 5.6, reach: 2.3, calm: 4, marks: { Cl: [0, 3, 0, 1], Na: [3, 3, 0, 1] },
  lanes: [[[.82, 2.72], [2.28, 2.66], [3.8, 2.5], [5.35, 2.5], [7, 2.5]], [[-.06, 5.2], [1.46, 5.1], [2.9, 4], [4.4, 3.9], [5.9, 3.9], [7.4, 3.9]]],
  spots: [[1.12, 4.25], [2, 2.2], [2.1, 5.5], [-1.15, 6.05], [5.72, 2.1], [5.75, 3.85], [5.05, 5.6]], banks: [[-6.05, 2.1], [-5.75, 3.7], [-5.55, 5.3]] };
const PHONE = { cols: 4, rows: 3, deep: 3, foot: [-.78, 4.1], free: 1, water: 44, shore: 7.4, sheet: 0, reach: 1.7, calm: 0, marks: { Cl: [3, 2, 0, 1], Na: [0, 0, 2, -1] },
  lanes: [[[1.33, 2.83]], [[1.13, 5.24]]], spots: [[1.26, 4.94], [.2, 5.5]], banks: [] };

/* ---- A ball drawn by hand: a flat tint, one hard step of shade, a few strokes in it, and a sign that faces the reader ---- */
const INK = new T.Color(C.line), NOW = new T.Color(C.yellow);
const drawn = (strokes, { text = '', lift = 0, seam = 0 } = {}) => {
  const m = mat(0xffffff), word = text ? print(text, 1, { color: '#fff' }).material.map : null;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ink: { value: INK }, happening: { value: NOW }, word: { value: word } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mark, lit; varying float sign, glow; varying vec2 heart, middle, reach; varying vec4 place; varying vec3 own;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 core = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.), mid = projectionMatrix * core, up = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0., ${lift.toFixed(3)}, 0., 1.);
        heart = mid.xy / mid.w; middle = up.xy / up.w; sign = mark; glow = lit; place = gl_Position; own = position; reach = length(instanceMatrix[0].xyz) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / -core.z;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 ink, happening; uniform sampler2D word; varying float sign, glow; varying vec2 heart, middle, reach; varying vec4 place; varying vec3 own;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 at = (place.xy / place.w - heart) / reach, to = (place.xy / place.w - middle) / reach; float far = length(at), px = fwidth(at.x), on = 0.;
        diffuseColor.rgb = mix(diffuseColor.rgb, happening, glow * smoothstep(.7, .7 + px, far));`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        float light = dot(outgoingLight, vec3(.333)) / max(.05, dot(diffuseColor.rgb, vec3(.333))), soft = min(fwidth(light), .1) * .8;
        gl_FragColor.rgb = diffuseColor.rgb * mix(vec3(.86, .87, .92), vec3(1.18), smoothstep(.93 - soft, .93 + soft, light));
        ${word ? `vec2 box = to / vec2(${(word.image.width / word.image.height * .9).toFixed(3)}, .9); if (max(abs(box.x), abs(box.y)) < .5) on = texture2D(word, box + .5).a * sign;`
          : 'vec2 bar = abs(to) - vec2(.3, .05), post = abs(to) - vec2(.05, .3); float edge = max(bar.x, bar.y); if (sign > 0.) edge = min(edge, max(post.x, post.y)); on = 1. - smoothstep(-.5 * px, .5 * px, edge);'}
        ${seam ? `float gap = length(own + vec3(0., ${(BOND / seam).toFixed(4)}, 0.)) - ${(RADIUS.O / seam).toFixed(4)}; on = max(on, .75 * (1. - smoothstep(.2, 1.1, abs(gap) / min(fwidth(gap), 4. * px))));` : ''}
        on = max(on, glow * (1. - smoothstep(.3, 1.2, abs(far - .7) / px)) * .8); float side = dot(at / max(far, .001), vec2(.62, -.785));
        for (int i = 0; i < ${strokes}; i++) { float f = float(i), end = smoothstep(.62 + f * .075, .8 + f * .05, side), line = abs(far - .915 + f * .075) / px; on = max(on, .62 * step(.01, end) * (1. - smoothstep(.55 * end, .55 * end + .8, line))); }
        gl_FragColor.rgb = mix(gl_FragColor.rgb, ink, on);`);
  };
  m.customProgramCacheKey = () => `drawn ${strokes} ${text}`; return m;
};

/* ---- The water's edge, printed on the paper: a tint, an ink line, and the finer lines a map draws along a shore ---- */
const pool = (rest) => {
  const edge = { value: new T.Vector4() }, m = new T.Mesh(new T.PlaneGeometry(44, 8), new T.ShaderMaterial({
    blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, uniforms: { ink: { value: INK }, edge },
    vertexShader: 'varying vec2 q; void main() { vec4 p = modelMatrix * vec4(position, 1.); q = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 ink; uniform vec4 edge; varying vec2 q;
      float shore(vec2 q) { vec2 c = (q - edge.xy) / edge.zw; float a = atan(c.y, c.x), r = pow(pow(abs(c.x), 2.6) + pow(abs(c.y), 2.6), 1. / 2.6);
        return (r - 1. - .035 * sin(a * 3. + 1.2) - .02 * sin(a * 7. + .4) - .011 * sin(a * 13. + 2.)) * edge.w; }
      void main() { float d = shore(q), e = .004, px = length(fwidth(q)) * .7, on = 0.;
        if (d > -1.2) { d /= max(.35, length(vec2(shore(q + vec2(e, 0.)) - d, shore(q + vec2(0., e)) - d)) / e); on = .8 * (1. - smoothstep(.5, 1.5, abs(d) / px)); for (int i = 1; i < 5; i++) { float f = float(i); on = max(on, (.5 - f * .09) * (1. - smoothstep(.2, 1.1, abs(d + f * .062 + f * f * .008) / px))); } }
        gl_FragColor = vec4(mix(mix(vec3(1.), vec3(.885, .927, .985), smoothstep(.5, -.5, d / px)), ink, on), 1.); }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .001, 4); m.renderOrder = -1.5; m.userData.quiet = true;
  m.flood = (u) => edge.value.set(mix(rest, 3.6, u), 3.5, mix(8.1, 9.9, u), 3); return m;
};

/* ---- One water molecule, printed large on the sheet: three round atoms that run into each other, cut where they meet ---- */
const figure = () => {
  const { O, H } = RADIUS, meet = (BOND ** 2 + O ** 2 - H ** 2) / 2 / BOND, wide = Math.sqrt(O ** 2 - meet ** 2), [hx, hy, ax, ay] = [BOND, 38].flatMap((r) => [r * Math.sin(HALF), r * Math.cos(HALF)]);
  const strokes = (x, from, to) => [0, 1, 2, 3].map((i) => { const r = H * (.91 - i * .075), a = from + i * .09, b = to - i * .11; return `<path class="stroke" d="M${x + r * Math.cos(a)} ${hy + r * Math.sin(a)}A${r} ${r} 0 0 1 ${x + r * Math.cos(b)} ${hy + r * Math.sin(b)}"/>`; }).join('');
  const atom = (s) => `<path fill="#dfe8f9" transform="rotate(${-s * ANGLE / 2})" d="M${-wide} ${meet}A${H} ${H} 0 1 0 ${wide} ${meet}Z"/>`, end = (s) => `<text x="${s * (hx + 34)}" y="${hy + 34}">δ+</text>`;
  return `<svg viewBox="-196 -146 392 322" aria-hidden="true"><circle r="${O}" fill="#f9dfd7"/>${atom(-1)}${atom(1)}${strokes(hx, .1, 1.5)}${strokes(-hx, .98, 1.72)}<path class="thin" d="M${-hx} ${hy}L0 0L${hx} ${hy}M${-ax} ${ay}A38 38 0 0 0 ${ax} ${ay}"/><text y="-44">δ−</text>${end(-1)}${end(1)}<text class="small" y="76">${ANGLE}°</text></svg>`;
};

/* ---- Turning and moving ---- */
const FACE = V(0, Math.sin(.58), Math.cos(.58)), RIGHT = V(1), UP = FACE.clone().cross(RIGHT), flat = (a) => V().addScaledVector(RIGHT, Math.cos(a)).addScaledVector(UP, Math.sin(a));   // a plane that faces the reader
// The turn of a water whose hydrogens both point along `way`, as flat on as that allows.
const turnTo = (() => { const m = new T.Matrix4(), x = V(), z = V(); return (way, q = new T.Quaternion()) => { z.copy(FACE).addScaledVector(way, -FACE.dot(way)).normalize(); return q.setFromRotationMatrix(m.makeBasis(x.copy(way).cross(z), way, z)); }; })();
// Oxygen to sodium. To chloride one hydrogen, so that molecule stands askew.
const hold = (() => { const way = V(), n = V(); return (what, out, side, q) => { way.copy(out); if (what === 'Cl') { n.copy(FACE).addScaledVector(out, -FACE.dot(out)).normalize(); way.negate().applyAxisAngle(n, side * HALF); } return turnTo(way, q); }; })();
// p goes to its goal without passing it; v is its speed, w how eager it is. A long way is walked at an even pace.
const follow = (p, v, goal, w, dt) => {
  if (dt === Infinity) { p.copy(goal); v.set(0, 0, 0); return; }
  const e = Math.exp(-w * dt), even = Math.min(1, 1.5 / p.distanceTo(goal)); for (const k of ['x', 'y', 'z']) { const c = (p[k] - goal[k]) * even, t = (v[k] + w * c) * dt; p[k] += (c + t) * e - c; v[k] = (v[k] - w * t) * e; }
};

function mount(d) {
  const plan = d.phone ? PHONE : WIDE, { cols, rows, deep, lanes } = plan, rnd = random(11), sea = pool(plan.shore), g = new T.Group(); g.scale.set(1, LEAN, LEAN); d.root.add(sea, g);
  let time = 0, about = null, held = null, hot = null;   // the ion that water is at work on, the one in the hand, the one pointed at

  /* The lattice: sodium and chloride by turns, each held by whoever sits on its six sides. */
  const tilt = new T.Quaternion().setFromAxisAngle(V(0, 1), .46), foot = V(plan.foot[0], SIZE.Cl, plan.foot[1]), SIDES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map((c) => ({ c, way: V(...c).applyQuaternion(tilt) }));
  const ions = [], cells = new Map(), name = (i, j, l) => `${i} ${j} ${l}`;
  for (let l = 0; l < deep; l++) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const home = V((i - (cols - 1) / 2) * STEP, j * STEP, (l - (deep - 1) / 2) * STEP).applyQuaternion(tilt).add(foot), o = { what: (i + j + l) % 2 ? 'Cl' : 'Na', i, j, l, home, p: home.clone(), was: home.clone(), v: V(), goal: home.clone(), via: null, pull: V(), cast: V(), free: false, spin: 0, strain: 0, lit: 0, ties: [] };
    ions.push(o); cells.set(name(i, j, l), o);
  }
  const beside = (o, { c }) => cells.get(name(o.i + c[0], o.j + c[1], o.l + c[2])), friends = (o) => SIDES.map((s) => beside(o, s)).filter(Boolean), open = (o) => SIDES.filter((s) => !beside(o, s) && !(s.c[1] < 0 && !o.j));
  // Whoever is held by fewest goes next: of those the corner by the water, from the top down.
  const next = () => { let best = null, low = Infinity; for (const o of cells.values()) { const score = friends(o).length * 1000 - (o.i + o.l) * 60 - o.j * 9 - o.i; if (score < low) { low = score; best = o; } } return best; };

  /* Water: at work for an ion, idle at a spot of its own, or dried up. It comes in over the nearest edge of the page. */
  const rim = { side: 9, front: 6.4 }, edge = (x, z) => rim.front - z < rim.side - Math.abs(x) ? V(x, SIZE.O, rim.front) : V(Math.sign(x) * rim.side, SIZE.O, z);
  const spots = [...plan.spots], waters = Array.from({ length: plan.water }, (_, i) => ({ p: V(20), v: V(), q: new T.Quaternion(), rest: turnTo(flat((.375 + i * .618 % 1 * .75) * TAU)), goal: V(), cast: V(), job: null, slot: 0, way: V(), side: 1, spot: null, beat: rnd(), near: 0, sign: 0, size: 0 }));
  const crew = (o) => waters.filter((w) => w.job === o), spare = (x, z) => { const w = waters.find((one) => one.size < .02); if (w) { w.p.copy(edge(x + (w.beat - .5) * 1.6, z)); w.v.set(0, 0, 0); w.size = 1; } return w; };
  const refill = () => { for (const s of spots) if (!waters.some((w) => w.spot === s)) { const w = spare(...s); if (w) w.spot = s; } };
  const send = (o, slot, way) => { let w = null, low = 3.4; for (const one of waters) if (one.spot) { const far = one.p.distanceTo(o.p); if (far < low) { low = far; w = one; } } w ??= spare(o.p.x, o.p.z); if (w) { Object.assign(w, { job: o, spot: null, slot, side: slot % 2 ? 1 : -1 }); w.way.copy(way); } };
  // Six in a ring, by turns nearer and further away: for sodium the corners of an octahedron.
  const SIX = [0, 1, 2, 3, 4, 5], ring = (o, k, sway = 0) => { const step = (k % 2 ? 1 : -1) * (o.what === 'Na' ? Math.sqrt(1 / 3) : .3); return flat(o.spin + k / 6 * TAU + sway).multiplyScalar(Math.sqrt(1 - step * step)).addScaledVector(FACE, step); };
  const wrap = (o) => { const here = crew(o); for (const k of SIX) if (!here.some((w) => w.slot === k)) send(o, k, ring(o, k)); };

  /* Coming off, floating away, going back. */
  const lines = [[], []], order = [], place = (k, n) => { const [x, z] = lanes[k][n] ?? [rim.side + 1.2, lanes[k].at(-1)[1]]; return V(x, .52, z); };
  const float = () => lines.forEach((line, k) => line.forEach((o, n) => { o.goal.copy(place(k, n)); if (lanes[k][n]) wrap(o); })), unline = (o) => { for (const line of lines) if (line.includes(o)) line.splice(line.indexOf(o), 1); };
  // Water takes the open sides of an ion: at a corner there are three.
  const work = (o) => { about = o; if (o) open(o).forEach((s, k) => send(o, k, s.way)); refill(); };
  // Whoever held the ion lets go, and water closes round it.
  const release = (o) => {
    o.ties = friends(o); cells.delete(name(o.i, o.j, o.l)); o.free = true; order.push(o);
    const here = crew(o), left = [...SIX]; if (here.length) o.spin = Math.atan2(here[0].way.dot(UP), here[0].way.dot(RIGHT));
    for (const w of here) { left.sort((a, b) => ring(o, b).dot(w.way) - ring(o, a).dot(w.way)); w.slot = left.shift(); w.side = w.slot % 2 ? 1 : -1; }
    wrap(o); if (o !== held) { lines[o.what === 'Na' ? 1 : 0].unshift(o); float(); o.via = o.home.clone().addScaledVector(SIDES[0].way, STEP * 1.6).addScaledVector(SIDES[2].way, STEP * .9).add(V(0, .2)); } refill();
  };
  const back = (o) => { for (const w of crew(o)) w.job = null; unline(o); float(); o.free = false; cells.set(name(o.i, o.j, o.l), o); o.goal.copy(o.home); o.via = o.home.clone().addScaledVector(SIDES[0].way, STEP * 1.6).add(V(0, STEP)); };

  /* What happens, and when. A stage has its words, its least time, what it does, and what must be over before the next. */
  let queue = null, until = 0, going = null, left = 0, beat = 0, hush = 0, flood = 0, wet = 0, chapter = 0;
  const pull = [() => { if (!about || about.free) work(next()); return PULLS[about.what]; }, 2, null, () => !d.still && about.strain < .85], slip = ['It slips out, and water closes round it', 2.2, () => release(about)];
  const peel = () => { if (left && (d.still || about.strain > .8)) { release(about); left--; work(next()); } return left > 0; }, ebb = () => { if (order.length > plan.free && (d.still || time > beat)) { beat = time + .2; back(order.pop()); } return order.length > plan.free; };
  const CHAPTERS = [
    ['Drop it in water', [['Water flows in all round the crystal', 1.8, () => { flood = 1; spots.push(...plan.banks); refill(); }], pull, slip, pull, ['Each ion floats off in water of its own', 2.4, () => release(about)]]],
    ['Let more go', [['Each one gone leaves the next one looser', 2, () => { left = 4; if (about.free) work(next()); }, peel], ['Row by row, the least held go first', 2, () => { left = 4; }, peel]]],
    ['Let it dry', [['As the water dries, the ions meet again', 1.5, () => { flood = 0; spots.length = plan.spots.length; for (const w of waters) if (w.job === about || plan.banks.includes(w.spot)) w.job = w.spot = null; about = null; }, ebb], ['Plus to minus, they stack up as before', 2]]],
  ];
  const settle = () => { if (d.still) advance(Infinity); };
  const step = () => {
    if (!queue?.length) { queue = [...CHAPTERS[chapter][1]]; chapter = (chapter + 1) % CHAPTERS.length; }
    const [words, long, go, more] = queue.shift(), text = typeof words === 'string' ? words : words(); going = more; until = time + long; hush = 0; go?.(); d.say(text); d.button(queue.length ? 'Next' : CHAPTERS[chapter][0]);
    if (d.still) { while (going?.()); if (!queue.length) rest(); } settle();
  };
  const rest = () => { queue = going = null; if (!about || about.free) work(next()); }, halt = () => { if (queue) d.button(CHAPTERS[chapter][0]); left = 0; rest(); };

  /* What is drawn: balls, their plain round shadows, what still holds an ion that is being drawn away, and a sheet of paper. */
  const balls = (list, detail, material, fine) => { const m = many(dot(1, detail), material, list); m.list = list; for (const k of ['mark', 'lit']) m.geometry.setAttribute(k, m[k] = new T.InstancedBufferAttribute(new Float32Array(list.length), 1)); m.userData.fine = fine; g.add(m); d.dress(m); m.castShadow = false; return m; };
  const arms = waters.flatMap(() => [-1, 1].map((s) => ({ p: V(), q: new T.Quaternion(), s: SIZE.H, c: PENS.H, arm: V(s * Math.sin(HALF), Math.cos(HALF)).multiplyScalar(BOND * PM), bent: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -s * HALF) })));
  const ion = balls(ions.map((o) => ({ p: o.p, s: SIZE[o.what], c: PENS[o.what] })), 26, drawn(4)), oxygen = balls(waters.map((w) => ({ p: w.p, s: SIZE.O, c: PENS.O })), 22, drawn(3, { text: 'δ−' }), true), hydrogen = balls(arms, 18, drawn(2, { text: 'δ+', lift: .42, seam: RADIUS.H }), true);
  ions.forEach((o, i) => { ion.mark.array[i] = o.what === 'Na' ? 1 : -1; });
  const all = [...ions, ...waters], round = all.map((b) => ({ p: b.p, s: b.what ? SIZE[b.what] * .97 : SIZE.O * 1.1 })), shadow = many(dot(1, 10), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), round); shadow.userData.quiet = shadow.castShadow = true; g.add(shadow);
  const none = { p: V(0, -9, 0), s: 0 }, ties = many(new T.CylinderGeometry(1, 1, 1, 10), mat(C.yellow), Array(12).fill(none)); g.add(ties); d.dress(ties); ties.castShadow = false;
  const add = (kind, name) => { const el = d.names.appendChild(document.createElement(kind)); el.className = name; return el; }, W = 2.2, H = 2.2, sheet = plan.sheet && new T.Mesh(cut(W, H, .05, .012), mat(C.white)), words = sheet && add('div', 'salt-sheet'), tag = add('span', 'salt-tag'), key = add('button', 'salt-ion');
  if (sheet) { sheet.userData.clean = true; d.root.add(sheet); words.innerHTML = `<b>Water has two ends</b>${figure()}<p>The <u>red end</u> pulls <i>sodium</i></p><p>The <i>blue ends</i> pull <u>chloride</u></p><small></small>`; }

  const dir = V(), aim = V(), turned = new T.Quaternion(), swing = new T.Quaternion(), AXIS = V(0, 0, 1);
  function advance(dt) {
    const at = (w) => dt === Infinity ? 1 : 1 - Math.exp(-w * dt); wet = mix(wet, flood, at(1.7)); sea.flood(wet);
    for (const o of ions) {
      const mine = o === about && !o.free; o.was.copy(o.p); if (o.via && (dt === Infinity || o.p.distanceTo(o.via) < .3)) o.via = null;
      o.strain = mix(o.strain, mine ? Math.min(...crew(o).map((w) => w.near)) * (queue ? 1 : .3) : 0, at(3.2)); aim.copy(o.via ?? o.goal).add(o.pull); if (mine && o !== held) for (const s of open(o)) aim.addScaledVector(s.way, STEP * o.strain * (d.still ? .2 : .2 + .03 * Math.sin(time * 2)));
      if (o.free && held?.free && o !== held) { dir.copy(aim).sub(held.p).setY(0); aim.addScaledVector(dir.normalize(), Math.max(0, 1.5 - Math.hypot(aim.x - held.p.x, aim.z - held.p.z))); }
      follow(o.p, o.v, aim, o === held ? 14 : 2.8, dt); o.lit = mix(o.lit, o === about || o === hot || o === held ? 1 : 0, at(8)); if (o.free && o.p.x > rim.side + .7 && o.goal.x > rim.side) for (const w of crew(o)) w.job = null;
    }
    for (const w of waters) {
      const o = w.job; let what = o?.what, far = Infinity;
      if (o) {
        // It goes along with its ion the more, the nearer it is.
        w.p.addScaledVector(dir.copy(o.p).sub(o.was), 1 - ease((w.p.distanceTo(o.was) / NEAR[what] - 1.2) / 1.6)); if (o.free) w.way.copy(ring(o, w.slot, d.still ? 0 : Math.sin(time * .5 + o.i) * .09));
        follow(w.p, w.v, w.goal.copy(o.p).addScaledVector(w.way, NEAR[what]), 4, dt); far = dir.copy(w.p).sub(o.p).length();
      } else {
        // Idle water makes way for an ion that floats by.
        if (w.spot) w.goal.set(w.spot[0], SIZE.O, w.spot[1]); else w.goal.copy(w.p);
        for (const one of ions) { const gone = one.p.distanceTo(w.p); if (gone < far) { far = gone; what = one.what; dir.copy(w.p).sub(one.p); } if (one.free) { const x = w.goal.x - one.p.x, z = w.goal.z - one.p.z, by = Math.hypot(x, z) || 1, room = Math.max(0, NEAR[one.what] + SIZE.O * 2.4 - by); w.goal.x += x / by * room; w.goal.z += z / by * room; } }
        follow(w.p, w.v, w.goal, 2.4, dt);
      }
      // The nearer an ion, the more a water turns its right end to it.
      w.near = 1 - ease((far / NEAR[what] - 1.15) / 1.5); turned.copy(w.rest); if (!d.still) turned.multiply(swing.setFromAxisAngle(AXIS, .1 * Math.sin(time * .6 + w.beat * TAU)));
      if (w.near > 0) turned.slerp(hold(what, dir.normalize(), w.side, swing), w.near); w.q.slerp(turned, at(7)); w.sign = mix(w.sign, o && (o === about || o === hot || o === held) ? 1 : 0, at(5)); w.size = mix(w.size, o || w.spot ? 1 : 0, at(5)); if (w.size < .02) w.p.y = -9;
    }
    paint(at(9));
  }
  const pin = (el, p) => { const [x, y, s] = d.spot(p); el.style.transform = `translate(${x}px, ${y}px) scale(${s * d.k / 100})`; }, tagAt = V(); let tagged = null;
  function paint(u = 1) {
    const rods = []; ions.forEach((o, i) => { ion.lit.array[i] = o.lit; const long = o.p.distanceTo(o.home) / STEP; if (long > .03 && long < 1.2 && (o.free || o === about || o === held || o === chosen)) for (const one of o.free ? o.ties : friends(o)) rods.push(between(one.p, o.p, .036 * (1 - long / 1.2))); });
    waters.forEach((w, i) => { const size = Math.max(.001, w.size); oxygen.mark.array[i] = w.sign; oxygen.list[i].s = SIZE.O * size; round[ions.length + i].s = SIZE.O * 1.1 * size; for (const k of [i * 2, i * 2 + 1]) { const h = arms[k]; h.s = SIZE.H * size; h.p.copy(h.arm).multiplyScalar(size).applyQuaternion(w.q).add(w.p); h.q.copy(w.q).multiply(h.bent); hydrogen.mark.array[k] = w.sign; } });
    for (const m of [ion, oxygen, hydrogen]) { m.set(m.list); m.mark.needsUpdate = m.lit.needsUpdate = true; } ties.set(Array.from({ length: 12 }, (_, i) => rods[i] ?? none));
    if (all.some((b) => b.p.distanceToSquared(b.cast) > 4e-4)) { for (const b of all) b.cast.copy(b.p); shadow.set(round); d.shade(); }
    // The tag says what holds the ion in question, and keeps clear of the water round it.
    const o = held ?? hot ?? about; tag.hidden = !o; if (sheet) { words.lastChild.textContent = `${order.length} of ${ions.length} ions free`; words.querySelectorAll('p').forEach((p, i) => p.classList.toggle('now', o?.what === ['Na', 'Cl'][i])); } if (!o) return;
    const n = friends(o).length, busy = crew(o), pulling = busy.filter((w) => w.near > .8).length, [x, y, s] = d.spot(seen(o.p)), k = s * d.k, wide = (NEAR[o.what] + SIZE.O * 1.5) * k;
    tag.textContent = o.free ? `${pulling} waters round it` : queue ? `${n} hold it${pulling ? `, ${pulling} waters pull` : ''}` : `Held by ${n}: ${open(o).length ? o === held ? 'pull harder' : 'pull it off' : 'no way out'}`;
    aim.set(...(o.free ? [x, y + (y > d.F + 1.9 * d.k ? -1 : 1) * (wide + 14), -50] : busy.length ? (d.phone ? [x + wide, y + wide + 4, -100] : y - wide > d.F + .5 * d.k ? [x + 8, y - wide - 6, 0] : [x + wide + 6, y, 0]) : [x, Math.max(d.F - 12, y - SIZE[o.what] * k - 18), -50])); tagAt.lerp(aim, o === tagged ? u : 1); tagged = o; tag.style.transform = `translate(${tagAt.x}px, ${tagAt.y}px) translate(${tagAt.z}%, -50%)`;
    // The button of the keyboard lies on the ion it would pull.
    const b = chosen && !chosen.free ? chosen : about, [bx, by, bs] = d.spot(seen(b?.p ?? foot)), r = SIZE[b?.what ?? 'Na'] * bs * d.k; key.style.transform = `translate(${bx - r}px, ${by - r}px)`; key.style.width = key.style.height = `${r * 2}px`; const say = b ? `${NAME[b.what]} ion, held by ${friends(b).length}. Pull it off; the arrow keys choose another` : ''; if (key.ariaLabel !== say) key.ariaLabel = say;
  }

  /* The hand. An ion can be pulled off, the harder the more neighbours hold it, and then led about in its water. */
  let grip = [0, 0], chosen = null, tugs = 0;
  // The ion under a pixel of the stage; water at work stands for its ion.
  const pick = (x, y) => { let best = null, high = -Infinity; for (const b of all) { if (!b.what && !b.job) continue; const r = SIZE[b.what ?? 'O'], [px, py, s] = d.spot(seen(b.p)), off = Math.hypot(px - x, py - y) / s / d.k, near = b.p.dot(FACE) + (off < r ? Math.sqrt(r * r - off * off) : (r - off) * 20); if (off < r + (d.phone ? .2 : .03) && near > high) { high = near; best = b.job ?? b; } } return best; };
  // Where a free ion is led under the hand: over the table, or along the crystal.
  const lead = (x, y) => { let to = null; for (let h = 2.6; h > .5; h -= .06) { const p = d.under(x, y, h * LEAN), at = V(p.x, h, p.z / LEAN); for (const o of cells.values()) if (o.home.distanceTo(at) < .8) return to; to = at; } return to; };
  const told = (text) => { d.say(text); hush = time + 5; }, loosen = (o) => { release(o); told(CLOSES[o.what]); };
  const draw = (o, x, y) => {
    const [hx, hy, s] = d.spot(seen(o.home)), way = V().addScaledVector(RIGHT, x - hx).addScaledVector(UP, hy - y).divideScalar(s * d.k), n = friends(o).length, hard = Math.max(.1, .08 * n * (n - 1)); if (!open(o).length) return;
    if (way.length() > hard) { o.pull.set(0, 0, 0); loosen(o); o.goal.copy(lead(x, y)); return; }
    const pull = way.length(); for (const side of SIDES) if (beside(o, side)) way.addScaledVector(side.way, -Math.max(0, way.dot(side.way))); for (const side of open(o)) way.addScaledVector(side.way, pull * .6); o.pull.copy(way).multiplyScalar(STEP * .45 / hard);
  };
  // The same by keyboard: the arrows choose, Enter pulls. One pull is enough at a corner, two on an edge, three on a face.
  const outer = () => ions.filter((o) => !o.free && open(o).some((s) => s.way.dot(FACE) > .2)), choose = (o) => { if (chosen) chosen.pull.set(0, 0, 0); chosen = hot = o; tugs = 0; };
  key.type = 'button'; key.onfocus = () => { choose(chosen && !chosen.free ? chosen : about); d.wake(); }; key.onblur = () => { choose(null); d.wake(); };
  key.onkeydown = (e) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!way || !chosen) return; e.preventDefault(); halt();
    const [x, y] = d.spot(seen(chosen.home)); let best = null, low = Infinity; for (const o of outer()) { const [ox, oy] = d.spot(seen(o.home)), on = (ox - x) * way[0] + (oy - y) * way[1], off = Math.abs((ox - x) * way[1]) + Math.abs((oy - y) * way[0]); if (on > 4 && on + off * 2.5 < low) { low = on + off * 2.5; best = o; } }
    if (best) { choose(best); told(`${NAME[best.what]} ion, held by ${friends(best).length} neighbours`); } settle(); d.wake();
  };
  key.onclick = () => {
    halt(); const o = chosen ?? about, n = friends(o).length; if (++tugs < n - 2) { for (const s of open(o)) o.pull.addScaledVector(s.way, STEP * .1); told(`${n} neighbours hold it: pull again`); }
    else { o.pull.set(0, 0, 0); loosen(o); choose(outer().sort((a, b) => a.home.distanceTo(o.home) - b.home.distanceTo(o.home))[0]); rest(); } settle(); d.wake();
  };

  // How it stands when the page opens: the corner by the water is open, its first ions are free, and water is at work on the next.
  refill(); for (let n = 0; n < plan.free; n++) release(next()); rest(); advance(Infinity);
  // A label belongs to an ion that is in its place, or to water that nothing pulls at.
  d.root.userData = {
    ion: (what) => { const [i, j, l, side] = plan.marks[what], o = ions.find((one) => one.i === i && one.j === j && one.l === l); return o.p.distanceTo(o.home) < .1 ? seen(o.p).add(V(0, side * SIZE[what])) : null; },
    water: () => { const at = plan.spots[plan.calm], w = waters.find((one) => one.spot === at); return w && Math.hypot(w.p.x - at[0], w.p.z - at[1]) < .15 ? seen(w.p).add(V(0, SIZE.O)) : null; },
  };
  return {
    act: step,
    size() {
      Object.assign(rim, { side: d.W / 2 / d.k + .5, front: d.under(0, d.H - d.bar.offsetHeight).z / LEAN + .6 }); paint();
      if (sheet) { const s = 1.226; sheet.position.set(plan.sheet / s - W / 2, H / 2, 23 - 23 / s); pin(words, V(sheet.position.x - W / 2, H, sheet.position.z + .03)); }
    },
    tick(t, dt) { time = t; if (queue && !d.still) { if (!going?.()) going = null; if (!going && t >= until) queue.length ? step() : rest(); } if (hush && t > hush && !held) { hush = 0; d.say(); } if (dt) advance(dt); },
    move(x, y) { hot = queue ? null : pick(x, y); d.stage.style.cursor = hot ? 'grab' : ''; settle(); },
    leave() { hot = null; d.stage.style.cursor = ''; settle(); },
    press(x, y) { const o = pick(x, y); if (!o) return false; halt(); held = o; hot = null; o.via = null; unline(o); const [px, py] = d.spot(seen(o.p)); grip = [px - x, py - y]; d.stage.style.cursor = 'grabbing'; settle(); return true; },
    drag(x, y) { x = clamp(x + grip[0], 40, d.W / 2 + plan.reach * d.k); y = clamp(y + grip[1], d.F + 16, d.H - d.bar.offsetHeight - 16); if (held.free) held.goal.copy(lead(x, y) ?? held.goal); else draw(held, x, y); settle(); },
    // A free ion joins the others where there is room, nearest to where it was let go; one that did not come off goes back.
    drop() {
      const o = held; held = null; o.pull.set(0, 0, 0); d.stage.style.cursor = '';
      if (o.free) { const [{ k, n }] = lines.flatMap((line, k) => Array.from({ length: line.length + 1 }, (_, n) => ({ k, n, far: place(k, n).distanceTo(o.goal) }))).sort((a, b) => a.far - b.far); lines[k].splice(n, 0, o); float(); } rest(); settle();
    },
    off() { d.stage.style.cursor = ''; },
  };
}

export default {
  question: 'Why does salt dissolve in water?', action: 'Drop it in water', mount, width: 11.2, phone: 3.7,
  labels: [
    { text: 'Chloride ion, Cl⁻', at: (d) => d.root.userData.ion('Cl'), pos: [-585, 14], phone: { to: [6, -16] } },
    { text: 'Sodium ion, Na⁺', at: (d) => d.root.userData.ion('Na'), pos: [-430, -4], phone: { to: [0, 16] } },
    { text: 'Water, H₂O', at: (d) => d.root.userData.water(), to: [0, -26], phone: { to: [0, -20] } },
  ],
};
