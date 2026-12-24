// A salt crystal in water. Everything on the desk is drawn to one scale: a step of the lattice, from sodium to chloride, is 282 picometres.
// Blue pen is plus (sodium, the hydrogen ends of water), red pen is minus (chloride, the oxygen end): blue and red pull at each other.
import { C, T, V, ease, mat, mix, random } from '../desk.js';
import { between, cut, dot, many } from '../parts.js';

const STEP = .43, PM = STEP / 282, RADIUS = { Na: 102, Cl: 181, O: 140, H: 110 }, BOND = 95.7, ANGLE = 104.5, NEAR = { Na: 243 * PM, Cl: 318 * PM };   // NEAR: from an ion to the oxygen of a water that holds it
const SIZE = Object.fromEntries(Object.entries(RADIUS).map(([what, r]) => [what, r * PM])), PENS = { Na: C.navy, Cl: C.red, O: C.rose, H: C.sky }, NAME = { Na: 'Sodium', Cl: 'Chloride' }, TAU = Math.PI * 2, HALF = ANGLE / 360 * Math.PI;
const PULLS = { Cl: 'The blue ends of water pull the chloride', Na: 'The red end of water pulls the sodium' }, CLOSES = { Cl: 'Water closes in, blue ends to chloride', Na: 'Water closes in, red ends to the sodium' };
const LEAN = Math.cos(.56), seen = (p) => V(p.x, p.y * LEAN, p.z * LEAN);   // the reader looks down at 32 degrees: with height and depth this much shorter, a ball keeps its round outline

// Where things go, x and z on the table: the crystal's foot, two lanes in which free ions float away, and spots for water that has nothing to do.
const WIDE = { cols: 7, rows: 4, deep: 5, foot: [-3.36, 4.66], water: 96, sheet: 5.6,
  lanes: [[[.72, 2.72], [2.12, 2.62], [3.75, 2.5], [5.35, 2.5], [7, 2.5]], [[-.42, 5.2], [.98, 5.2], [2.5, 4], [4.2, 3.9], [5.75, 3.9], [7.4, 3.9]]],
  spots: [[-1.06, 3.35], [.72, 5.05], [1.66, 3.55], [1.95, 1.5], [1.95, 5.6], [-1.25, 5.95], [5.35, 1.9], [5.7, 3.7], [5.05, 5.6]], banks: [[-6.05, 2.1], [-5.75, 3.7], [-5.55, 5.3]] };
const PHONE = WIDE;

/* ---- A ball drawn by hand: flat tint, one hard step of shade, a few strokes in it, and a sign that faces the reader ---- */
const INK = new T.Color(C.line), NOW = new T.Color(C.yellow);
const drawn = (strokes, { word = null, lift = 0, seam = [0, 0] } = {}) => {
  const m = mat(0xffffff);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ink: { value: INK }, happening: { value: NOW }, word: { value: word } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mark, lit; varying float sign, glow; varying vec2 heart, middle, reach; varying vec4 place; varying vec3 own;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 core = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.), seen = projectionMatrix * core, up = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0., ${lift.toFixed(3)}, 0., 1.);
        heart = seen.xy / seen.w; middle = up.xy / up.w; sign = mark; glow = lit; place = gl_Position; own = position; reach = length(instanceMatrix[0].xyz) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / -core.z;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 ink, happening; uniform sampler2D word; varying float sign, glow; varying vec2 heart, middle, reach; varying vec4 place; varying vec3 own;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 at = (place.xy / place.w - heart) / reach, to = (place.xy / place.w - middle) / reach; float far = length(at), px = fwidth(at.x), on = 0.;
        diffuseColor.rgb = mix(diffuseColor.rgb, happening, glow * smoothstep(.7, .7 + px, far));`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        float light = dot(outgoingLight, vec3(.333)) / max(.05, dot(diffuseColor.rgb, vec3(.333))), soft = fwidth(light) * .8; gl_FragColor.rgb = diffuseColor.rgb * mix(SHADE, LIT, smoothstep(STEP - soft, STEP + soft, light));
        ${word ? 'vec2 box = to / vec2(1.3, .9); if (max(abs(box.x), abs(box.y)) < .5) on = texture2D(word, box + .5).r * sign;'
          : `vec2 bar = abs(to) - vec2(.3, .05), post = abs(to) - vec2(.05, .3); float cut = max(bar.x, bar.y); if (sign > 0.) cut = min(cut, max(post.x, post.y)); on = 1. - smoothstep(-.5 * px, .5 * px, cut);`}
        ${seam[1] ? `float edge = length(own + vec3(0., ${seam[0].toFixed(4)}, 0.)) - ${seam[1].toFixed(4)}; on = max(on, .75 * (1. - smoothstep(.2, 1.1, abs(edge) / fwidth(edge))));` : ''}
        on = max(on, glow * (1. - smoothstep(.3, 1.2, abs(far - .7) / px)) * .8);
        float side = dot(at / max(far, .001), vec2(.62, -.785));
        for (int i = 0; i < ${strokes}; i++) { float f = float(i), end = smoothstep(.62 + f * .075, .8 + f * .05, side), line = abs(far - .915 + f * .075) / px; on = max(on, .62 * step(.01, end) * (1. - smoothstep(.55 * end, .55 * end + .8, line))); }
        gl_FragColor.rgb = mix(gl_FragColor.rgb, ink, on);`)
      .replace('SHADE', 'vec3(.86, .87, .92)').replace('LIT', 'vec3(1.12)').replaceAll('STEP', '.93');
  };
  m.customProgramCacheKey = () => `drawn ${strokes} ${lift} ${seam} ${!!word}`; return m;
};
const glyph = (text) => { const c = document.createElement('canvas'), pen = c.getContext('2d'); c.width = 130; c.height = 90; pen.font = '600 62px Geist, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#fff'; pen.fillText(text, 65, 47); const map = new T.CanvasTexture(c); map.anisotropy = 4; return map; };

/* ---- The water's edge, printed on the paper: a tint, an ink line, and the finer lines a map draws along a shore ---- */
const pool = () => {
  const edge = { value: new T.Vector4() };
  const m = new T.Mesh(new T.PlaneGeometry(18, 6.6), new T.ShaderMaterial({
    blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, uniforms: { ink: { value: INK }, edge },
    vertexShader: 'varying vec2 q; void main() { vec4 p = modelMatrix * vec4(position, 1.); q = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 ink; uniform vec4 edge; varying vec2 q;
      float shore(vec2 q) { vec2 c = (q - edge.xy) / edge.zw; float a = atan(c.y, c.x), r = pow(pow(abs(c.x), 2.6) + pow(abs(c.y), 2.6), 1. / 2.6);
        return (r - 1. - .035 * sin(a * 3. + 1.2) - .02 * sin(a * 7. + .4) - .011 * sin(a * 13. + 2.)) * edge.w; }
      void main() { float d = shore(q), e = .004, px = length(fwidth(q)) * .7, on = 0.;
        if (d > -1.2) { d /= max(.35, length(vec2(shore(q + vec2(e, 0.)) - d, shore(q + vec2(0., e)) - d)) / e); on = .8 * (1. - smoothstep(.5, 1.5, abs(d) / px)); for (int i = 1; i < 5; i++) { float f = float(i); on = max(on, (.5 - f * .09) * (1. - smoothstep(.2, 1.1, abs(d + f * .062 + f * f * .008) / px))); } }
        gl_FragColor = vec4(mix(mix(vec3(1.), vec3(.885, .927, .985), smoothstep(.5, -.5, d / px)), ink, on), 1.); }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .001, 3.3); m.renderOrder = -1.5; m.userData.quiet = true;
  m.flood = (u) => edge.value.set(mix(5.2, 3.6, u), 3.5, mix(8.1, 9.9, u), 3); return m;
};

/* ---- One water molecule, drawn large on the sheet: three round atoms that run into each other, cut where they meet ---- */
const figure = () => {
  const { O, H } = RADIUS, cutAt = (BOND ** 2 + O ** 2 - H ** 2) / 2 / BOND, wide = Math.sqrt(O ** 2 - cutAt ** 2), at = (r, a) => [r * Math.sin(a), r * Math.cos(a)];
  const arcs = (r, x, y, n) => Array.from({ length: n }, (_, i) => { const q = r * (.9 - i * .075), a = .12 + i * .09, b = 1.32 - i * .07; return `<path class="stroke" d="M${x + q * Math.cos(a)} ${y + q * Math.sin(a)}A${q} ${q} 0 0 1 ${x + q * Math.cos(b)} ${y + q * Math.sin(b)}"/>`; }).join('');
  const [hx, hy] = at(BOND, HALF), [ax, ay] = at(52, HALF), atom = (s) => `<path fill="#dfe8f9" transform="rotate(${-s * ANGLE / 2})" d="M${-wide} ${cutAt}A${H} ${H} 0 1 0 ${wide} ${cutAt}Z"/>`;
  return `<svg viewBox="-196 -146 392 322" aria-hidden="true"><circle r="${O}" fill="#f9dfd7"/>${atom(-1)}${atom(1)}${arcs(H, hx, hy, 4)}${arcs(H, -hx, hy, 3)}<path class="thin" d="M${-hx} ${hy}L0 0L${hx} ${hy}M${-ax} ${ay}A52 52 0 0 0 ${ax} ${ay}"/><text y="-52">δ−</text><text x="${-hx - 34}" y="${hy + 34}">δ+</text><text x="${hx + 34}" y="${hy + 34}">δ+</text><text class="small" y="84">${ANGLE}°</text></svg>`;
};

/* ---- Turning and moving ---- */
const FACE = V(0, Math.sin(.8), Math.cos(.8)), RIGHT = V(1), UP = FACE.clone().cross(RIGHT);   // free water lies in a plane that leans towards the reader
const flat = (a) => V().addScaledVector(RIGHT, Math.cos(a)).addScaledVector(UP, Math.sin(a));
const turnTo = (() => { const m = new T.Matrix4(), x = V(), z = V(); return (way, q = new T.Quaternion()) => { z.copy(FACE).addScaledVector(way, -FACE.dot(way)).normalize(); return q.setFromRotationMatrix(m.makeBasis(x.copy(way).cross(z), way, z)); }; })();   // both hydrogens point along `way`, seen as flat on as that allows
// Oxygen to sodium. To chloride one hydrogen, so that molecule stands askew.
const hold = (() => { const way = V(), n = V(); return (what, out, side, q) => { way.copy(out); if (what === 'Cl') { n.copy(FACE).addScaledVector(out, -FACE.dot(out)).normalize(); way.negate().applyAxisAngle(n, side * HALF); } return turnTo(way, q); }; })();
// p goes to its goal without passing it; v is its speed, w how eager it is. A long way is walked at an even pace.
const follow = (p, v, goal, w, dt) => {
  if (dt === Infinity) { p.copy(goal); v.set(0, 0, 0); return; }
  const e = Math.exp(-w * dt), even = Math.min(1, 1.5 / p.distanceTo(goal)); for (const k of ['x', 'y', 'z']) { const c = (p[k] - goal[k]) * even, t = (v[k] + w * c) * dt; p[k] += (c + t) * e - c; v[k] = (v[k] - w * t) * e; }
};

function mount(d) {
  const plan = d.phone ? PHONE : WIDE, { cols, rows, deep, lanes } = plan, rnd = random(11), sea = pool(), g = new T.Group(); g.scale.set(1, LEAN, LEAN); d.root.add(sea, g);

  /* The lattice: sodium and chloride by turns, each held by whoever sits on its six sides. */
  const tilt = new T.Quaternion().setFromAxisAngle(V(0, 1), .46), foot = V(plan.foot[0], SIZE.Cl, plan.foot[1]), SIDES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map((c) => ({ c, way: V(...c).applyQuaternion(tilt) }));
  const ions = [], cells = new Map(), name = (i, j, l) => `${i} ${j} ${l}`;
  for (let l = 0; l < deep; l++) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const home = V((i - (cols - 1) / 2) * STEP, j * STEP, (l - (deep - 1) / 2) * STEP).applyQuaternion(tilt).add(foot), o = { what: (i + j + l) % 2 ? 'Cl' : 'Na', i, j, l, home, p: home.clone(), was: home.clone(), v: V(), goal: home.clone(), via: null, pull: V(), cast: V(), free: false, spin: 0, strain: 0, lit: 0, ties: [] };
    ions.push(o); cells.set(name(i, j, l), o);
  }
  const beside = (o, { c }) => cells.get(name(o.i + c[0], o.j + c[1], o.l + c[2])), friends = (o) => SIDES.map((s) => beside(o, s)).filter(Boolean), open = (o) => SIDES.filter((s) => !beside(o, s) && !(s.c[1] < 0 && !o.j));
  // Whoever is held by fewest goes next. The two kinds take turns, and the top edge by the water goes first.
  const next = () => { let best = null, low = Infinity; for (const o of cells.values()) { const score = friends(o).length * 1000 + (o.what === last ? 400 : 0) - o.j * 60 - o.i * 9 - o.l; if (score < low) { low = score; best = o; } } return best; };

  /* Water: at work for an ion, idle at a spot of its own, or out of sight beyond the page. */
  const spots = [...plan.spots], waters = Array.from({ length: plan.water }, (_, i) => ({ p: V(9.5, SIZE.O, 3), v: V(), q: new T.Quaternion(), rest: turnTo(flat((.375 + (i * .618 % 1) * .75) * TAU)), goal: V(), cast: V(), job: null, slot: 0, way: V(), side: 1, spot: null, beat: rnd() * TAU, near: 0 }));
  const crew = (o) => waters.filter((w) => w.job === o), spare = (x, z) => { const w = waters.find((one) => !one.job && !one.spot && Math.abs(one.p.x) > 8); if (w) { w.p.set(x < foot.x ? -9 : 9, SIZE.O, z); w.v.set(0, 0, 0); } return w; };
  const refill = () => { for (const s of spots) if (!waters.some((w) => w.spot === s)) { const w = spare(...s); if (w) w.spot = s; } };
  const send = (o, slot, way) => { let w = null, low = 3.4; for (const one of waters) if (one.spot) { const far = one.p.distanceTo(o.p); if (far < low) { low = far; w = one; } } w ??= spare(o.p.x, o.p.z); if (w) { Object.assign(w, { job: o, spot: null, slot, side: slot % 2 ? 1 : -1 }); w.way.copy(way); } };
  // Six in a ring, by turns nearer and further away: for sodium the corners of an octahedron.
  const ring = (o, k, sway = 0) => { const step = (k % 2 ? 1 : -1) * (o.what === 'Na' ? Math.sqrt(1 / 3) : .3); return flat(o.spin + k / 6 * TAU + sway).multiplyScalar(Math.sqrt(1 - step * step)).addScaledVector(FACE, step); };

  /* Coming off and going back. */
  const lines = [[], []], order = [], place = (k, n) => { const line = lanes[k], [x, z] = line[n] ?? [9.5 + n - line.length, line.at(-1)[1]]; return V(x, .52, z); }, float = () => lines.forEach((line, k) => line.forEach((o, n) => { if (o !== held) o.goal.copy(place(k, n)); }));
  // Water takes the open sides of an ion: at a corner there are three.
  const work = (o) => { about = o; if (o) open(o).forEach((s, k) => send(o, k, s.way)); refill(); };
  // An ion comes away: whoever held it lets go, and water closes round it.
  const release = (o, k = o.what === 'Na' ? 1 : 0) => {
    o.ties = friends(o); cells.delete(name(o.i, o.j, o.l)); o.free = true; last = o.what; order.push(o);
    const here = crew(o), left = [0, 1, 2, 3, 4, 5]; if (here.length) o.spin = Math.atan2(here[0].way.dot(UP), here[0].way.dot(RIGHT));
    for (const w of here) { left.sort((a, b) => ring(o, b).dot(w.way) - ring(o, a).dot(w.way)); w.slot = left.shift(); w.side = w.slot % 2 ? 1 : -1; } for (const slot of left) send(o, slot, ring(o, slot));
    if (o !== held) { lines[k].unshift(o); float(); o.via = o.home.clone().addScaledVector(SIDES[0].way, STEP * 1.6).addScaledVector(SIDES[2].way, STEP * .9).add(V(0, .2)); } refill();
  };
  const back = (o) => { for (const w of crew(o)) w.job = null; for (const line of lines) if (line.includes(o)) line.splice(line.indexOf(o), 1); o.free = false; o.ties = []; cells.set(name(o.i, o.j, o.l), o); o.goal.copy(o.home); o.via = o.home.clone().addScaledVector(SIDES[0].way, STEP * 1.6).add(V(0, STEP)); float(); };

  /* What happens, and when. A stage has its words, its least time, what it does, and perhaps something to do again and again until it is done. */
  let time = 0, about = null, last = 'Na', held = null, hot = null, queue = null, until = 0, going = null, left = 0, beat = 0, flood = 0, wet = 0, chapter = 0;
  const pull = [() => { if (!about || about.free) work(next()); return PULLS[about.what]; }, 2.1], slip = ['It slips out, and water closes round it', 2.2, () => release(about)];
  const peel = () => { if (left && (d.still || about.strain > .8)) { release(about); left--; work(next()); } return left > 0; };
  const CHAPTERS = [
    ['Drop it in water', [['Water flows in all round the crystal', 1.8, () => { flood = 1; spots.push(...plan.banks); refill(); }], pull, slip, pull, ['Each ion floats off in water of its own', 2.4, () => release(about)]]],
    ['Let more go', [['Each one gone leaves the next one looser', 2, () => { left = 4; if (about.free) work(next()); }, peel], ['Row by row, the least held go first', 2, () => { left = 4; }, peel]]],
    ['Let it dry', [['As the water dries, the ions meet again', 1.5, () => { flood = 0; spots.length = plan.spots.length; for (const w of waters) if (w.job === about || plan.banks.includes(w.spot)) w.job = w.spot = null; about = null; }, () => { if (order.length > 2 && (d.still || time > beat)) { beat = time + .2; back(order.pop()); } return order.length > 2; }], ['Plus to minus, they stack up as before', 2, () => {}]]],
  ];
  const step = () => {
    queue ??= []; if (!queue.length) { queue = [...CHAPTERS[chapter][1]]; chapter = (chapter + 1) % CHAPTERS.length; }
    const [words, long, go, each] = queue.shift(); going = each; until = time + long; const text = typeof words === 'string' ? words : words(); go?.(); d.say(text); d.button(queue.length ? 'Next' : CHAPTERS[chapter][0]);
    if (d.still) { while (going?.()); if (!queue.length) rest(); move(Infinity); }
  };
  const rest = () => { queue = going = null; if (!about || about.free) work(next()); };

  /* What is drawn: balls, their plain round shadows, what still holds an ion that is being drawn away, and a sheet of paper. */
  const balls = (list, detail, material, fine) => { const m = many(dot(1, detail), material, list); m.list = list; for (const k of ['mark', 'lit']) m.geometry.setAttribute(k, m[k] = new T.InstancedBufferAttribute(new Float32Array(list.length), 1)); m.userData.fine = fine; g.add(m); d.dress(m); m.castShadow = false; return m; };
  const arms = waters.flatMap(() => [-1, 1].map((s) => ({ p: V(), q: new T.Quaternion(), s: SIZE.H, c: PENS.H, arm: V(s * Math.sin(HALF), Math.cos(HALF)).multiplyScalar(BOND * PM), bent: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -s * HALF) })));
  const ion = balls(ions.map((o) => ({ p: o.p, s: SIZE[o.what], c: PENS[o.what] })), 26, drawn(4)), oxygen = balls(waters.map((w) => ({ p: w.p, s: SIZE.O, c: PENS.O })), 22, drawn(3, { word: glyph('δ−') }), true), hydrogen = balls(arms, 18, drawn(2, { word: glyph('δ+'), lift: .42, seam: [BOND / RADIUS.H, RADIUS.O / RADIUS.H] }), true);
  ions.forEach((o, i) => { ion.mark.array[i] = o.what === 'Na' ? 1 : -1; });
  const throwers = [...ions, ...waters], round = throwers.map((b) => ({ p: b.p, s: b.what ? SIZE[b.what] * .97 : SIZE.O * 1.1 })), shadow = many(dot(1, 10), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), round); shadow.userData.quiet = shadow.castShadow = true; g.add(shadow);
  const none = { p: V(0, -9, 0), s: 0 }, ties = many(new T.CylinderGeometry(1, 1, 1, 10), mat(C.yellow), Array(12).fill(none)); g.add(ties); d.dress(ties); ties.castShadow = false;
  const add = (kind, name) => { const el = d.names.appendChild(document.createElement(kind)); el.className = name; return el; }, tag = add('span', 'salt-tag'), W = 2.2, H = 2.2, sheet = plan.sheet && new T.Mesh(cut(W, H, .05, .012), mat(C.white)), words = sheet && add('div', 'salt-sheet');
  if (sheet) { sheet.userData.clean = true; d.root.add(sheet); words.innerHTML = `<b>Water has two ends</b>${figure()}<p>The <u>red end</u> pulls <i>sodium</i></p><p>The <i>blue ends</i> pull <u>chloride</u></p><small></small>`; }

  const dir = V(), turned = new T.Quaternion(), aim = V(), swing = new T.Quaternion(), AXIS = V(0, 0, 1);
  function move(dt) {
    const at = (w) => dt === Infinity ? 1 : 1 - Math.exp(-w * dt); wet = mix(wet, flood, at(1.7)); sea.flood(wet);
    for (const o of ions) {
      o.was.copy(o.p); if (o.via && (dt === Infinity || o.p.distanceTo(o.via) < .3)) o.via = null;
      const mine = o === about && !o.free; o.strain = mix(o.strain, mine ? Math.min(...crew(o).map((w) => w.near)) * (queue ? 1 : .3) : 0, at(3.2)); if (o !== held) { o.pull.set(0, 0, 0); if (mine) for (const s of open(o)) o.pull.addScaledVector(s.way, STEP * o.strain * (d.still ? .2 : .2 + .03 * Math.sin(time * 2))); }
      follow(o.p, o.v, aim.copy(o.via ?? o.goal).add(o.pull), o === held ? 14 : 2.8, dt); o.lit = mix(o.lit, o === about || o === hot || o === held ? 1 : 0, at(8)); if (o.free && o.p.x > 8.4) for (const w of crew(o)) w.job = null;
    }
    for (const w of waters) {
      const o = w.job; let what = o?.what, far = Infinity;
      if (o) {
        w.p.addScaledVector(dir.copy(o.p).sub(o.was), 1 - ease((w.p.distanceTo(o.was) / NEAR[what] - 1.2) / 1.6)); if (o.free) w.way.copy(ring(o, w.slot, d.still ? 0 : Math.sin(time * .5 + o.i) * .09));
        follow(w.p, w.v, w.goal.copy(o.p).addScaledVector(w.way, NEAR[what]), 4, dt); far = dir.copy(w.p).sub(o.p).length();
      } else {
        w.goal.set(w.spot?.[0] ?? (w.p.x < foot.x ? -9.5 : 9.5), SIZE.O, w.spot?.[1] ?? w.p.z);
        for (const one of ions) { const gone = one.p.distanceTo(w.p); if (gone < far) { far = gone; what = one.what; dir.copy(w.p).sub(one.p); } if (one.free) { const x = w.goal.x - one.p.x, z = w.goal.z - one.p.z, by = Math.hypot(x, z) || 1, room = NEAR[one.what] + SIZE.O * 2.4; if (by < room) { w.goal.x += x / by * (room - by); w.goal.z += z / by * (room - by); } } }
        follow(w.p, w.v, w.goal, 2.4, dt);
      }
      w.near = 1 - ease((far / NEAR[what] - 1.15) / 1.5); turned.copy(w.rest); if (!d.still) turned.multiply(swing.setFromAxisAngle(AXIS, .1 * Math.sin(time * .6 + w.beat)));
      if (w.near > 0) turned.slerp(hold(what, dir.normalize(), w.side, swing), w.near); w.q.slerp(turned, at(7));
    }
    paint();
  }
  const pin = (el, p, dx = 0, dy = 0) => { const [x, y, s] = d.spot(p); el.style.transform = `translate(${x + dx}px, ${y + dy}px) scale(${s * d.k / 100})`; };
  function paint() {
    const rods = []; ions.forEach((o, i) => { ion.lit.array[i] = o.lit; const long = o.p.distanceTo(o.home) / STEP; if (long > .03 && long < 1.2) for (const one of o.free ? o.ties : friends(o)) { const rod = between(one.p, o.p, .036 * (1 - long / 1.2)); rods.push(rod); } });
    waters.forEach((w, i) => { oxygen.mark.array[i] = w.job ? 1 : 0; for (const k of [i * 2, i * 2 + 1]) { const h = arms[k]; h.p.copy(h.arm).applyQuaternion(w.q).add(w.p); h.q.copy(w.q).multiply(h.bent); hydrogen.mark.array[k] = w.job ? 1 : 0; } });
    for (const m of [ion, oxygen, hydrogen]) { m.set(m.list); m.mark.needsUpdate = m.lit.needsUpdate = true; } ties.set(Array.from({ length: 12 }, (_, i) => rods[i] ?? none));
    if (throwers.some((b) => b.p.distanceToSquared(b.cast) > 4e-4)) { for (const b of throwers) b.cast.copy(b.p); shadow.set(round); d.shade(); }
    const o = held ?? hot ?? about; tag.hidden = !o; if (o) { const n = friends(o).length, [x, y, s] = d.spot(seen(o.p)), aside = o.free || crew(o).length, gap = (aside ? NEAR[o.what] + SIZE.O * 1.5 : SIZE[o.what]) * s * d.k + 6; tag.textContent = o.free ? '6 waters round it' : queue ? `${n} hold it, ${open(o).length} waters pull` : `Held by ${n}: pull it off`; tag.style.transform = `translate(${x + (aside ? gap : 0)}px, ${y - (aside ? 0 : gap)}px) translate(${aside ? '0, -50%' : '-50%, -100%'})`; }
    if (sheet) { words.lastChild.textContent = `${order.length} of ${ions.length} ions free`; words.querySelectorAll('p').forEach((p, i) => p.classList.toggle('now', o?.what === ['Na', 'Cl'][i])); }
  }

  // How it stands when the page opens: the corner by the water is open, its first two ions are free, and water is at work on the third.
  refill(); for (let n = 0; n < 2; n++) release(next()); rest(); move(Infinity);

  const find = (i, j, l) => ions.find((o) => o.i === i && o.j === j && o.l === l), rim = (o, a) => seen(o.p).add(V(Math.cos(a), Math.sin(a)).multiplyScalar(SIZE[o.what]));   // where the outline of a ball is, at an angle
  d.root.userData = { chloride: () => rim(find(0, rows - 1, 0), Math.PI / 2), sodium: () => rim(find(3, rows - 1, 0), Math.PI / 2), water: () => { const w = waters.find((one) => one.spot === plan.spots[3]); return w && seen(w.p).add(V(SIZE.O * .7, SIZE.O * .7)); } };
  return {
    act: step,
    size() { if (sheet) { const s = 1.226; sheet.position.set(plan.sheet / s - W / 2, H / 2, 23 - 23 / s); pin(words, V(sheet.position.x - W / 2, H, sheet.position.z + .03)); } paint(); },
    tick(t, dt) { time = t; if (queue && !d.still) { if (going && !going()) going = null; if (!going && t >= until) queue.length ? step() : rest(); } if (dt) move(dt); },
  };
}

export default {
  question: 'Why does salt dissolve in water?', action: 'Drop it in water', mount, width: 11.2,
  labels: [
    { text: 'Chloride ion, Cl⁻', at: (d) => d.root.userData.chloride(), pos: [-585, 14] },
    { text: 'Sodium ion, Na⁺', at: (d) => d.root.userData.sodium(), pos: [-430, -4] },
    { text: 'Water, H₂O', at: (d) => d.root.userData.water(), pos: [300, -6] },
  ],
};
