// The desk in the card: a table top of the page's grid paper, and things made of the same paper stand on it.
// One unit is d.k pixels at the far edge (z = 0). x runs from the middle of the page, y up from the table, z towards the reader.
// The camera looks straight ahead, so whatever faces the reader keeps its true shape.
import * as T from '../vendor/three.js';
import { RoomEnvironment } from '../vendor/three.js';
export { T };

// Pale tints of the pens on the desk. Ink draws the outlines; yellow is only for what is happening now.
export const C = {
  ink: 0x1d2433, line: 0x243f7a, soft: 0x5b7dbd, white: 0xffffff, card: 0xf9fafd,
  navy: 0xa9bfe8, blue: 0xc9d8f4, sky: 0xdfe8f9, pale: 0xf0f4fc,
  red: 0xf2b9a9, deep: 0xe38b76, rose: 0xf9dfd7,
  yellow: 0xffe27a, straw: 0xf8e6a8, cream: 0xfaf0cd,
  green: 0xb7d8c6, mint: 0xe0efe6, grey: 0xc9d1e0,
};
const EYE = 12.5, FAR = 23, SQUARE = 28;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// While the line between book and desk moves, what it has just passed stands up out of the page: `line` is where it is
// (-1 left to 1 right), `wave` how far behind it things are still rising. At rest the wave is 0 and everything stands.
// Under the page things stand as well, for a part of it may be open: they lie down only where the line is about to come.
// What still lies in the page keeps a twenty-fifth of its height, so that what is on top stays on top.
const rise = { line: { value: -2 }, wave: { value: 0 }, ground: { value: 0 }, nib: { value: 1 } };
// A thing with a `pivot` (w = 2) stands up as one piece, anything else point by point.
const RISING = `uniform float line, wave, ground; attribute vec4 pivot;
float risen(vec4 q) {
  if (wave < .0001) return 1.;
  if (pivot.w > 1.5) {
    q = vec4(pivot.xyz, 1.);
    #ifdef USE_INSTANCING
      q = instanceMatrix * q;
    #endif
    q = modelViewMatrix * q;
  }
  vec4 c = projectionMatrix * q; float x = c.x / c.w - line; return mix(.04, 1., smoothstep(0., wave, x > 0. ? x : -x - min(.16, wave)));
}
// Things stand up from the ground, which is the table top or the floor of what the scene has cut open. What lies lower stays.
float stand(vec4 q) { float high = q.y + ${EYE.toFixed(1)} - ground; return high > 0. ? q.y - high * (1. - risen(q)) : q.y; }
`;
export const mat = (color, more = {}) => {
  const m = new T.MeshStandardMaterial({ color, roughness: .78, envMapIntensity: .55, ...more });
  m.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, rise); shader.vertexShader = shader.vertexShader.replace('void main() {', `${RISING}void main() {`).replace('#include <project_vertex>', `#include <project_vertex>\n mvPosition.y = stand(mvPosition); gl_Position = projectionMatrix * mvPosition;`); };
  return m;
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, u) => a + (b - a) * u;
export const ease = (u) => (u = clamp(u), u * u * (3 - 2 * u));
export const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---- The pen: the same shape a hair larger, seen from the inside ---- */
const pen = (width, color) => new T.ShaderMaterial({
  side: T.BackSide, uniforms: { ...rise, width: { value: width }, color: { value: new T.Color(color) } },
  vertexShader: `uniform float width, nib; ${RISING}
    void main() {
      vec4 p = vec4(position, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vec4 q = modelViewMatrix * p; q.y = stand(q); q.xyz += normalize(normalMatrix * n) * width * nib * -q.z; gl_Position = projectionMatrix * q;
    }`,
  // A face seen exactly from its edge has no certain depth, and would leave a hair of ink on what stands before it.
  fragmentShader: 'uniform vec3 color; void main() { if (fwidth(gl_FragCoord.z) > .0006) discard; gl_FragColor = vec4(color, 1.); }',
});
// The two pens every outline is drawn with. A thing whose outline changes colour takes a pair of its own.
export const pens = () => ({ thin: pen(.00024, C.soft), bold: pen(.00041, C.line) });

const whole = (g) => { if (g.attributes.pivot) return; g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()), n = g.attributes.position.count, all = new Float32Array(n * 4); for (let i = 0; i < n; i++) all.set([c.x, c.y, c.z, 2], i * 4); g.setAttribute('pivot', new T.BufferAttribute(all, 4)); };

/* ---- The desk ---- */
export function desk(stage, { still: calm }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = T.NeutralToneMapping;
  stage.append(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 1, 100); camera.position.set(0, EYE, FAR);
  const room = new T.PMREMGenerator(renderer); scene.environment = room.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .62; room.dispose();

  const small = matchMedia('(max-width: 700px)').matches, places = small ? [[0, 0], [1.2, .6]] : [[0, 0], [1.2, .2], [-1, 1], [.1, -1.3]];
  for (const [a, b] of places) {
    const sun = new T.DirectionalLight(0xffffff, 1.8 / places.length), edge = sun.shadow.camera;
    sun.position.set(-5.2 + a * 1.5, 14, 7 + b * 1.5); sun.target.position.set(0, 0, 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    [edge.left, edge.right, edge.top, edge.bottom, edge.near, edge.far] = [-8.5, 8.5, 6, -6, 1, 34]; sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .018; scene.add(sun, sun.target);
  }

  const paper = { square: { value: .28 }, tone: { value: new T.Color().setRGB(.988, .992, 1) }, rule: { value: new T.Color().setRGB(.875, .902, .953) } };
  // The table top is drawn first and hides nothing, so an outline along the foot of a thing shows whole.
  const flat = (material, order) => { material.depthWrite = false; const m = new T.Mesh(new T.PlaneGeometry(80, 24), material); m.rotation.x = -Math.PI / 2; m.position.z = 4; m.renderOrder = order; scene.add(m); return m; };
  flat(new T.ShaderMaterial({ uniforms: paper, vertexShader: 'varying vec3 p; void main() { p = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: `uniform float square; uniform vec3 tone, rule; varying vec3 p;
      void main() { vec2 q = vec2(p.x / square + .5, p.z / square), w = fwidth(q), d = abs(fract(q + .5) - .5) / w; float on = max(1. - smoothstep(.35, 1.05, d.x), 1. - smoothstep(.35, 1.05, d.y)); gl_FragColor = vec4(mix(tone, rule, on), 1.); }` }), -2);
  flat(new T.ShadowMaterial({ color: 0x1c2f5c, opacity: .13 }), -1).receiveShadow = true;

  const names = stage.appendChild(document.createElement('div')); names.className = 'names';
  const marks = stage.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); marks.setAttribute('class', 'marks'); marks.setAttribute('aria-hidden', 'true');
  // What is said about the thing one has gone up to, and the way back.
  const about = stage.appendChild(document.createElement('div')); about.className = 'about'; about.inert = true; about.innerHTML = '<button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3 4.5 8l5 5"/></svg>Whole picture</button><div><b></b><span></span></div>'; const back = about.firstChild; back.addEventListener('click', () => d.zoom());
  const view = { near: 1, x: 0, y: 0 }, still = () => d.still; let glide = null, came = null, home = null;   // `came`: the name the keyboard went in by, `home`: … and goes back to, once it shows again
  const shared = pens(), ray = new T.Raycaster(), over = new T.Vector2();

  const d = {
    still: calm, stage, names, scene, near: null, root: new T.Group(), k: 100, W: 0, H: 0, F: 0, phone: false,
    // where a place on the desk is on the page, in pixels of the stage, and how much larger things are there: in the whole picture, and as it is seen now
    spot(p, up) { const [x, y, s] = d.place(p, up); return [x * view.near + view.x, y * view.near + view.y, s * view.near]; },
    place(p, up = d.up(p)) { const s = FAR / (FAR - p.z), y = p.y - Math.max(0, p.y - rise.ground.value) * (1 - up); return [d.W / 2 + p.x * d.k * s, d.F + (EYE - y) * d.k * s - EYE * d.k, s]; },
    // how far a thing at p has stood up out of the page, 0 to 1
    up(p) { const w = rise.wave.value, x = p.x * d.k * FAR / (FAR - p.z) / d.W * 2 - rise.line.value; return w > .0001 ? mix(.04, 1, ease((x > 0 ? x : -x - Math.min(.16, w)) / w)) : 1; },
    // the line between book and desk, in pixels, and how much things behind it are still rising
    part(x, wave) { rise.line.value = x / d.W * 2 - 1; rise.wave.value = wave; d.wake(); },
    // the place at height y that lies under a pixel of the stage
    under(x, y, height = 0) { x = (x - view.x) / view.near; y = (y - view.y) / view.near; const s = (y - d.F + EYE * d.k) / ((EYE - height) * d.k); return V((x - d.W / 2) / d.k / s, height, FAR - FAR / s); },
    // the first of these things under a pixel of the stage
    hit(x, y, things) { over.set(x / d.W * 2 - 1, 1 - y / d.H * 2); ray.setFromCamera(over, camera); return ray.intersectObjects(things, true)[0]; },
    // outlines and shadows for something new; `fine` takes the thin pen, `bare` none, `flat` lies on something and throws no shadow, `clean` takes none, `quiet` is left alone, `pens` draw it instead of the shared ones
    dress(thing) {
      const all = []; thing.traverse((m) => { if (m.isMesh && !m.userData.quiet && !m.userData.dressed) all.push(m); });
      for (const m of all) {
        const { fine, bare, flat: lies, clean, pens: { thin, bold } = shared } = m.userData; m.userData.dressed = true; if (m.geometry.userData.whole) whole(m.geometry); m.castShadow = !lies; m.receiveShadow = !clean; if (bare || lies) continue;
        const o = m.isInstancedMesh ? new T.InstancedMesh(m.geometry, thin, m.count) : new T.Mesh(m.geometry, fine ? thin : bold); if (m.isInstancedMesh) { o.instanceMatrix = m.instanceMatrix; o.frustumCulled = false; }
        o.userData.quiet = true; o.raycast = () => {}; m.add(o);
      }
    },
    // something that throws a shadow has moved
    shade() { renderer.shadowMap.needsUpdate = true; },
    // draw once more, for a scene that stands still
    wake() { stale = true; if (!asked) asked = requestAnimationFrame(turn); },
    // the scene itself, for the page that shows the same; `changed` when the page has to be printed again; how much of the stage the page covers
    get now() { return now; }, changed() { d.onchange?.(); }, get covered() { return (rise.line.value + 1) / 2 * d.W; },
    // what is happening now, in the bar (nothing: what one can do), and what the button does next
    say(text) { d.onsay?.(text); }, button(text) { d.onbutton?.(text); },
    show(next) {
      now?.off?.(); if (now) { scene.remove(d.root); d.root.traverse((m) => { m.geometry?.dispose(); for (const one of [m.material].flat()) if (one && one !== shared.thin && one !== shared.bold) { one.map?.dispose(); one.dispose(); } if (m.isInstancedMesh) m.dispose(); }); names.replaceChildren(); marks.replaceChildren(); }
      held = glide = null; Object.assign(view, { near: 1, x: 0, y: 0 }); d.near = null; stage.classList.remove('near'); about.inert = true; d.root = new T.Group(); scene.add(d.root); shown = next; clock = 0; rise.ground.value = next.ground ?? 0; size(); now = next.mount(d) ?? {}; d.dress(d.root); d.shade();
      // A label may bring an element of its own (`tag`, a button for one), and a class for its line (`look`).
      tags = (now.labels ?? next.labels ?? []).map((label) => { const tag = names.appendChild(label.tag ?? document.createElement('b')); if (!label.tag) { tag.className = 'name'; tag.textContent = label.text; } return { label, tag }; }); now.size?.(d); draw(0);
    },
    act() { d.zoom(); now?.act?.(); d.wake(); },
    // Goes up to a place, so that `r` units around it fill the picture, and says what it is; without a place, back to the whole. `id` is for the labels that belong to it.
    zoom(p, r, { id = null, name = '', line = '' } = {}) {
      if (!p && !d.near) return; const was = d.near, tag = document.activeElement; d.near = p ? id : null; let to = { near: 1, x: 0, y: 0 };
      if (p) { const [x, y, s] = d.place(p, 1), near = clamp(Math.min(d.H * .43, d.W * (d.phone ? .4 : .27)) / (r * d.k * s), 1.3, 9); to = { near, x: d.W * (d.phone ? .5 : .61) - x * near, y: d.H * (d.phone ? .44 : .5) - y * near }; }
      if (still()) { Object.assign(view, to); look(); } else glide = { from: { ...view }, to, t: 0, long: was && p ? 620 : 820 };
      stage.classList.toggle('near', !!p); about.inert = !p; if (p) { about.querySelector('b').textContent = name; about.querySelector('span').textContent = line; about.classList.remove('told'); void about.offsetWidth; about.classList.add('told'); }
      if (p && !was) { came = names.contains(tag) ? tag : null; back.focus({ preventScroll: true }); } else if (!p) { const keys = back.matches(':focus-visible'); now?.far?.(); if (tag === back) back.blur(); home = keys ? came : null; came = null; } d.onzoom?.(!!p); d.wake();
    },
    play() { if (!on) { on = true; last = 0; d.wake(); } }, pause() { on = false; },
    get info() { return renderer.info.render; },
  };
  let now, shown, tags = [], on = false, asked = 0, stale = true, clock = 0, last = 0, slow = 0, sharp = Math.min(2, devicePixelRatio);

  const size = () => {
    d.W = stage.clientWidth; d.H = stage.clientHeight; d.phone = d.W < 700;
    // The scene as large as the card allows. `head` is the room it needs above the far edge, for what stands tall there.
    const across = (d.phone && shown?.phone) || shown?.width || 11.2, head = shown?.head ?? .2; d.k = clamp(Math.min(d.W / (across * (d.phone ? 1.16 : 1.05)), d.H / (head + (shown?.deep ?? 3.4))), 20, 150); d.F = Math.round(head * d.k);
    renderer.setPixelRatio(sharp); renderer.setSize(d.W, d.H, false); paper.square.value = SQUARE / d.k;
    look(); d.shade();
  };
  // Points the camera at what the view shows. From nearby the pen is finer, or its lines would grow into bars.
  const look = () => {
    const n = 1 / FAR / d.k, eye = d.F - EYE * d.k, { near, x, y } = view; camera.projectionMatrix.makePerspective((-x / near - d.W / 2) * n, ((d.W - x) / near - d.W / 2) * n, (eye + y / near) * n, (eye - (d.H - y) / near) * n, 1, 100); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); rise.nib.value = near ** -.55;
  };
  // Straight up to the place: what the picture shows shrinks evenly towards it.
  const fly = (ms) => {
    const { from, to, long } = glide, u = ease(glide.t = Math.min(1, glide.t + ms / long)), a = 1 / from.near, b = 1 / to.near, near = Math.exp(mix(Math.log(from.near), Math.log(to.near), u)), v = Math.abs(a - b) < .002 ? u : (1 / near - a) / (b - a);
    for (const k of ['x', 'y']) view[k] = -mix(-from[k] * a, -to[k] * b, v) * near; view.near = near; look(); if (glide.t === 1) glide = null;
  };
  const draw = (dt) => {
    now?.tick?.(clock, dt); renderer.render(scene, camera); const lines = [], covered = (rise.line.value + 1) / 2 * d.W;
    for (const { label, tag } of tags) {
      const p = (d.phone && label.phone === false) || (label.near ?? null) !== d.near || glide ? null : label.at(d); tag.hidden = !p; if (!p) continue;
      const [x, y, s] = d.spot(p), place = (d.phone && label.phone) || label, [lx, ly] = place.pos ? [d.W / 2 + place.pos[0] * d.k / 100, d.F + place.pos[1] * d.k / 100] : [x + place.to[0] * d.k / 100, y + place.to[1] * d.k / 100], dx = lx - x, aside = Math.abs(dx) > 8;
      const wide = tag.wide ??= tag.offsetWidth, from = Math.min(x, aside ? (dx < 0 ? lx - wide : lx) : lx - wide / 2); tag.classList.toggle('waits', covered > 0 && from < covered); if (tag.classList.contains('waits')) continue;
      tag.style.transform = `translate(${lx}px, ${ly}px) translate(${!aside ? '-50%' : dx < 0 ? '-100%' : '0'}, ${aside ? '-50%' : ly < y ? '-100%' : '0'})`; lines.push(`<g class="${label.look ?? ''}"><path d="M${x} ${y}L${lx - (aside ? Math.sign(dx) * 2 : 0)} ${ly}"/><circle cx="${x}" cy="${y}" r="2.6"/></g>`);
    }
    const drawn = lines.join(''); if (drawn !== d.drawn) marks.innerHTML = d.drawn = drawn;
    if (home && !glide) { if (document.activeElement === document.body) home.focus({ preventScroll: true }); home = null; }
  };
  // A computer that cannot keep up gets a softer picture rather than a slow one.
  const turn = (t) => {
    asked = 0; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; slow = last ? mix(slow, t - last, .1) : slow; last = t; if (on) clock += dt;
    if (on && slow > 26 && sharp > 1) { sharp = Math.max(1, sharp - .5); slow = 0; size(); }
    if (glide) { fly(dt * 1000); stale = true; } if (on || stale) { stale = false; draw(on ? dt : 0); } if (on || glide) asked = requestAnimationFrame(turn); else last = 0;
  };
  // The pointer, for a scene that wants it: move(x, y) while it is over the desk, tap(x, y) for a click or a finger that did not scroll there, press(x, y) returns true to take hold, then drag(x, y) and drop().
  let held = null; const at = (e) => { const box = stage.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
  stage.addEventListener('pointerdown', (e) => { if (held === null && now?.press?.(...at(e))) { held = e.pointerId; stage.setPointerCapture(held); e.preventDefault(); d.wake(); } });
  stage.addEventListener('pointermove', (e) => { if (held === e.pointerId) now.drag?.(...at(e)); else if (held === null && e.pointerType !== 'touch') { if (e.target === renderer.domElement) now?.move?.(...at(e)); else now?.leave?.(); } else return; d.wake(); });
  for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, (e) => { if (held === e.pointerId) { held = null; now.drop?.(); d.wake(); } });
  stage.addEventListener('pointerleave', () => { now?.leave?.(); d.wake(); });
  renderer.domElement.addEventListener('click', (e) => { now?.tap?.(...at(e)); d.wake(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') d.zoom(); });
  d.resize = () => { const was = d.phone; if (d.near) d.zoom(); if (glide) { glide = null; Object.assign(view, { near: 1, x: 0, y: 0 }); } size(); if (was !== d.phone) return d.show(shown); now?.size?.(d); stale = true; draw(0); };
  return d;
}
