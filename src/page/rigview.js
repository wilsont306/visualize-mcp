// The rig block: a 3D object of simple parts on hinges, played through the model's keyframes. The student plays it at
// full, half or quarter speed, scrubs it, steps from pose to pose and drags to turn it round. Parts are drawn
// flat-shaded with their edges in line, like a technical sketch, each with its name in the picture; a key names the ones
// there is no room for, by their colour. Where the device can't draw 3D (no WebGL), the poses' captions show as a numbered
// list instead. THREE is the inlined three.js (a classic script before this one).
import { poseAt, duration, filled, partOrder } from '../engines/rig.js';
import { TONES, ON_TONES, SHADE, SHADED, EDGES, LIGHTS } from './palette.js';
import { look, place, kinds } from './rignames.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const rad = (d) => (d * Math.PI) / 180;

// A renderer on the canvas, or null where the device has no WebGL. The context comes first, so a missing one is a plain
// answer rather than an error from three.js.
function rendererFor(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  try {
    return new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  } catch {
    return null;
  }
}

// Without WebGL: the poses in words, in order.
function posesList(frames, rich, mayAsk) {
  const captions = frames.map((f) => f.caption).filter(Boolean);
  return [
    el('p', { className: 'left-out' }, captions.length ? 'This device can’t draw the 3D model. Here is the move, pose by pose.' : `This device can’t draw the 3D model.${mayAsk ? ' Ask Claude to describe the move.' : ''}`),
    captions.length ? el('ol', { className: 'rig-poses' }, ...captions.map((text) => el('li', {}, rich(text)))) : null,
  ].filter(Boolean);
}

// A part's id in words, where it has no better name: "bite-handle" and "biteHandle" read "bite handle".
const words = (id) => id.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

// The rig in its own card (c), as a figure: the drawing, with the pose's number in its corner, the pose's caption, and
// the key to the parts it does not name; then the time in the move, the speed, and a pose back or on (on a phone right under the drawing). The card's main button plays it,
// and once the move has been seen to its end that is Continue, with Play again beside it. With compact set, inside a
// steps card: the drawing and its key (view), and Play this step with the speed (controls), while the steps move it with
// go(from, to), which plays the move from one moment to the next (or shows the second at once, without animate), and
// light the parts each is about with highlight(ids), and stop() ends what plays. names: what each part is called, by id; said: the lesson's words, which
// may tell parts of one kind apart. drawn is false where the device can't draw it: the card lists the poses instead, and a
// steps card keeps its flat diagram.
export function rigBlock(b, { c, tell, rich, plain, btn, player, choice, mayAsk }, { compact = false, names = {}, said = '' } = {}) {
  const T = duration(b);
  const frames = filled(b);
  const parts = kinds(b.parts, (p) => plain(names[p.id] ?? words(p.id)), said);
  const canvas = el('canvas', { className: 'rig-canvas', tabIndex: 0, role: 'img', ariaLabel: `3D model, ${plain(b.title ?? b.id)}. ${parts.length > 1 ? 'Its parts are' : 'Its one part is'} ${parts.map((p) => p.name).join(', ')}. Drag or use the arrow keys to turn it.` });
  const renderer = rendererFor(canvas);
  if (!renderer) return { nodes: compact ? [] : posesList(frames, rich, mayAsk), drawn: false };
  const stage = el('div', { className: 'rig-stage' }, canvas);
  // The pose's caption, said aloud as it changes (a live region), from the buttons and the slider as while it plays. It
  // keeps the height of the longest one (each is under the shown one, out of sight), so what is under it stays put as
  // the captions change.
  const caption = el('span', { className: 'now', ariaLive: 'polite' });
  const captions = el('figcaption', { className: 'rig-caption' }, caption, ...frames.map((f) => el('span', { className: 'sizer', ariaHidden: 'true' }, rich(f.caption))));
  const speed = choice('Speed', [['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']], '0.5');

  // The scene: one group per part, nested parent to child; a part's mesh sits at its offset from its hinge.
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(LIGHTS.sky, LIGHTS.floor, 2.2));
  const sun = new THREE.DirectionalLight(LIGHTS.sky, 1.6);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const turntable = new THREE.Group();
  scene.add(turntable);
  // The parts' edges, in line; a part that is dimmed has them faint. The line is dark on a light look and light on a dark
  // one, and follows the look as it changes.
  const line = new THREE.LineBasicMaterial();
  const faint = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.25, depthWrite: false });
  // A ball or a rod has no edge all round it, and one in ink is lost on a dark look. So there each has a rim: its shape a
  // little bigger, in line, of which only the far side is drawn, so that it shows past the part and nowhere else.
  const rim = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  const RIM = 0.012 * Math.max(...b.parts.flatMap((p) => p.size)); // how much bigger, on every side
  const rims = [];
  const joints = new Map(); // part id -> its hinge group
  const looks = new Map(); // part id -> its mesh and outline, to light some parts and dim the rest
  let root = null;
  for (const p of partOrder(b)) {
    const g = new THREE.Group();
    g.position.fromArray(p.at ?? [0, 0, 0]);
    let geo;
    if (p.shape === 'box') geo = new THREE.BoxGeometry(...p.size);
    else if (p.shape === 'cylinder') {
      geo = new THREE.CylinderGeometry(p.size[0] / 2, p.size[0] / 2, p.size[1], 24);
      geo.scale(1, 1, p.size[2] / p.size[0]);
    } else {
      geo = new THREE.SphereGeometry(0.5, 24, 16);
      geo.scale(...p.size);
    }
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: TONES[p.tone ?? 'metal'], roughness: 0.7, metalness: p.tone === 'metal' ? 0.3 : 0, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); // set back a little, so that the line of an edge shows whole on it
    mesh.position.fromArray(p.offset ?? [0, 0, 0]);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), line);
    mesh.add(edges);
    if (p.shape !== 'box') {
      const bigger = new THREE.Mesh(geo, rim);
      bigger.scale.set(...[p.size[0], p.size[1], p.size[2]].map((v) => (v + 2 * RIM) / v));
      mesh.add(bigger);
      rims.push({ id: p.id, bigger });
    }
    looks.set(p.id, { mesh, edges });
    g.add(mesh);
    g.userData = { part: p, base: g.position.clone() };
    (p.parent ? joints.get(p.parent) : turntable).add(g);
    if (!p.parent) root = g;
    joints.set(p.id, g);
  }

  function pose(t) {
    const f = poseAt(b, t);
    for (const [id, g] of joints) {
      const p = g.userData.part;
      if (p.parent) g.quaternion.setFromAxisAngle(AXIS[p.axis], rad(f.joints[id] ?? 0));
    }
    root.position.copy(root.userData.base).add(new THREE.Vector3(...f.move));
    root.rotation.set(...f.turn.map(rad));
    return f;
  }

  // The camera stands as near as the whole move allows, so nothing leaves the picture as it plays: every corner of every
  // part, all through the move, is inside it. Turning the model takes the camera back only where the move would not fit
  // from that side, and never nearer, so a drag turns the model and does not zoom.
  const camera = new THREE.PerspectiveCamera(35, 16 / 10, 0.01, 1000);
  const corners = [];
  for (let i = 0; i <= 60; i++) {
    pose((T * i) / 60);
    turntable.updateMatrixWorld(true);
    for (const { mesh } of looks.values()) {
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      for (let k = 0; k < 8; k++) corners.push(new THREE.Vector3(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyMatrix4(mesh.matrixWorld));
    }
  }
  const centre = new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3());
  turntable.position.sub(centre);
  for (const p of corners) p.sub(centre);
  const START = [0.5, 0.35]; // the side it is seen from as it opens
  let [yaw, pitch] = START;
  let dist = 0;
  const FILL = 0.92; // how much of the picture the move may take, across and up
  function room(from) {
    const across = new THREE.Vector3(0, 1, 0).cross(from).normalize();
    const up = from.clone().cross(across);
    const tall = Math.tan(rad(camera.fov / 2)) * FILL;
    return corners.reduce((least, p) => Math.max(least, p.dot(from) + Math.max(Math.abs(p.dot(up)) / tall, Math.abs(p.dot(across)) / (tall * camera.aspect))), 1e-3);
  }
  function aim() {
    const from = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    dist = Math.max(dist, room(from));
    camera.position.copy(from).multiplyScalar(dist);
    camera.lookAt(0, 0, 0);
  }
  let sized = ''; // the picture's size when it was last drawn, and the screen's dots to a pixel (zoom changes them): new ones are a new shape to draw at
  function draw() {
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 360;
    const dots = Math.min(2, window.devicePixelRatio || 1);
    if (sized !== `${w} ${h} ${dots}`) {
      sized = `${w} ${h} ${dots}`;
      renderer.setPixelRatio(dots);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      dist = 0;
      pickNames();
    }
    aim();
    renderer.render(scene, camera);
    nameParts();
  }

  // The names in the picture, each a line of text over it with the line from its part, moved as the model turns and plays. A
  // name that has no room as the move plays, seen as it opens, is in the key instead, and not in the picture: so the key
  // stays as it is. With more names there than in the picture, all of them are.
  const layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  layer.setAttribute('class', 'rig-lines');
  // Where the key has all the names, the few that the words of the moment speak of are in the picture too: those of the pose's
  // caption, or of the step in play (highlight). "The brushes" are the top brush and the bottom brush.
  const calledIn = (name) => {
    const whole = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const last = whole.split(/\s+/).at(-1);
    const said = new RegExp(`(?<![\\p{L}\\p{N}])(?:${whole}(?:e?s)?|${last}e?s)(?![\\p{L}\\p{N}])`, 'iu');
    return (words) => said.test(words);
  };
  let allInKey = false;
  let lit = new Set(); // the parts picked out (highlight)
  const spoken = (l) => allInKey && !l.many && (lit.size ? l.parts.some((i) => lit.has(b.parts[i].id)) : l.called(caption.textContent));
  const labels = parts.map((p) => {
    // The line, over a wider one in the ground's colour, so that it can be followed over other parts; and a dot on its part.
    const line = document.createElementNS(layer.namespaceURI, 'g');
    line.append(...['path', 'path', 'circle'].map((tag) => document.createElementNS(layer.namespaceURI, tag)));
    layer.append(line);
    return { ...p, node: el('span', { className: 'rig-name' }, p.name), line, item: null, inKey: p.many, called: calledIn(p.name) };
  });
  const overlay = el('div', { className: 'rig-names', ariaHidden: 'true' }, layer, ...labels.map((l) => l.node));
  overlay.style.setProperty('--shade', SHADE);
  stage.append(overlay);
  const solids = b.parts.map((p) => ({ shape: p.shape, size: p.size, mesh: looks.get(p.id).mesh, clear: false }));
  let taken = []; // the corners that say other things
  let was = [];
  let placed = []; // the names in the picture
  function placeAll(which, before) {
    turntable.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const m = camera.matrixWorld.elements;
    const tall = Math.tan(rad(camera.fov / 2));
    const axis = (k, by) => [m[k] * by, m[k + 1] * by, m[k + 2] * by];
    const seen = look({
      solids: solids.map(({ mesh, ...solid }) => ({ ...solid, inverse: mesh.matrixWorld.clone().invert().elements })),
      eye: [m[12], m[13], m[14]], ahead: axis(8, -1), right: axis(0, tall * camera.aspect), up: axis(4, tall),
      w: canvas.clientWidth, h: canvas.clientHeight,
    });
    return place(which.map((l) => ({ parts: l.parts, w: l.w, h: l.h })), seen, taken, before);
  }
  function findTaken() {
    const box = stage.getBoundingClientRect();
    taken = [...stage.querySelectorAll(':scope > .caption')].map((c) => c.getBoundingClientRect()).map((r) => ({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }));
  }
  // Which names go in the picture, by its size and the text's: the move is gone through as it opens.
  function pickNames() {
    for (const l of labels) [l.w, l.h] = [l.node.offsetWidth, l.node.offsetHeight];
    if (!canvas.clientWidth || !labels.some((l) => l.w)) return;
    findTaken();
    const one = labels.filter((l) => !l.many);
    const [has, lacks] = [one.map(() => 0), one.map(() => 0)];
    const [here, by] = [t, [yaw, pitch, dist]];
    [yaw, pitch, dist] = [...START, 0];
    aim();
    let last = [];
    for (let i = 0; i <= 12; i++) {
      pose((T * i) / 12);
      last = placeAll(one, last);
      last.forEach((spot, k) => spot && (spot.box ? has : lacks)[k]++);
    }
    [yaw, pitch, dist] = by;
    aim();
    pose(here);
    one.forEach((l, k) => (l.inKey = !has[k] || lacks[k] > has[k] / 6));
    allInKey = one.filter((l) => l.inKey).length > one.length / 2;
    if (allInKey) for (const l of one) l.inKey = true;
    was = [];
    for (const l of labels) {
      l.item.hidden = !l.inKey;
      if (l.inKey) hideName(l);
    }
    key.hidden = [...key.children].every((item) => item.hidden);
  }
  function hideName(l) {
    l.node.style.visibility = 'hidden';
    drawLine(l, null);
  }
  function drawLine(l, line) {
    l.line.style.display = line ? '' : 'none';
    if (!line) return;
    const [under, over, dot] = l.line.children;
    for (const path of [under, over]) path.setAttribute('d', `M${line.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`);
    dot.setAttribute('cx', line[0].x.toFixed(1));
    dot.setAttribute('cy', line[0].y.toFixed(1));
  }
  function nameParts() {
    const shownNow = labels.filter((l) => !l.inKey || spoken(l));
    if (shownNow.some((l, k) => l !== placed[k]) || shownNow.length !== placed.length) {
      for (const l of placed) if (!shownNow.includes(l)) hideName(l);
      was = [];
      placed = shownNow;
    }
    was = placeAll(shownNow, was);
    was.forEach((spot, k) => {
      const l = shownNow[k];
      if (!spot?.box) return hideName(l);
      const { box, line, on } = spot;
      l.node.style.visibility = '';
      l.node.style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
      const ink = line || solids[on].clear ? '' : ON_TONES[l.tone];
      l.node.style.color = ink;
      l.node.classList.toggle('shaded', Boolean(ink) && SHADED.includes(l.tone));
      drawLine(l, line);
    });
  }

  // The colour of the line, by the look.
  function inLine() {
    for (const m of [line, faint, rim]) m.color.set(EDGES[document.documentElement.dataset.theme]);
    rimmed();
  }
  // A rim shows on a dark look, but round a part that is dimmed.
  function rimmed() {
    for (const { id, bigger } of rims) bigger.visible = document.documentElement.dataset.theme === 'dark' && !looks.get(id).mesh.material.transparent;
  }
  inLine();
  new MutationObserver(() => {
    inLine();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let t = 0;
  let end = T; // where playing stops
  let playing = false;
  let lastIndex = -1;
  let shown = () => {}; // what the controls say of the pose shown (its place in the move), and of playing: set below
  let played = () => {};
  function show(time) {
    t = Math.max(0, Math.min(T, time));
    const f = pose(t);
    stage.dataset.t = t.toFixed(2);
    if (f.index !== lastIndex) {
      lastIndex = f.index;
      caption.replaceChildren(rich(f.caption));
    }
    shown(f.index);
    draw();
  }
  let last = 0;
  function tick(now) {
    if (!playing) return;
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // a frame's time can be a little before playFrom's
    last = now;
    show(Math.min(end, t + dt * Number(speed.value)));
    if (t < end) requestAnimationFrame(tick);
    else stop();
  }
  function setPlaying(on) {
    playing = on;
    stage.dataset.playing = String(on);
    played();
  }
  function playFrom(from, to) {
    show(from);
    end = to;
    setPlaying(true);
    last = performance.now();
    requestAnimationFrame(tick);
  }
  const stop = () => setPlaying(false);

  // Turning it round: drag, or the arrow keys when the drawing has focus.
  let drag = null;
  const hint = el('span', { className: 'caption rig-hint', ariaHidden: 'true' }, 'Drag to turn'); // until it has been
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (hint.isConnected) {
      hint.remove();
      findTaken(); // the names may have its corner
    }
    yaw = drag.yaw - (e.clientX - drag.x) * 0.01;
    pitch = Math.max(-1.4, Math.min(1.4, drag.pitch + (e.clientY - drag.y) * 0.01));
    draw();
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] }[e.key];
    if (!k) return;
    e.preventDefault();
    yaw += k[0];
    pitch = Math.max(-1.4, Math.min(1.4, pitch + k[1]));
    draw();
  });
  // The key under the drawing: the colour and the name of each part the picture does not name.
  const key = el('ul', { className: 'rig-key', ariaLabel: 'The parts and their colours' }, ...labels.map((l) => {
    const swatch = el('i', { className: 'sw', ariaHidden: 'true' });
    swatch.style.background = TONES[l.tone];
    l.item = el('li', {}, swatch, l.name);
    return l.item;
  }));
  // A browser may take the drawing away (a phone's, while the app is out of sight), and gives it back empty. And a zoom changes
  // how many dots there are to draw with.
  canvas.addEventListener('webglcontextrestored', draw);
  const zoomed = () => (canvas.isConnected ? canvas.clientWidth && !sized.endsWith(` ${Math.min(2, window.devicePixelRatio || 1)}`) && draw() : removeEventListener('resize', zoomed));
  addEventListener('resize', zoomed);
  // The names are as large as the text: with another size of it, or the chat's font, they are placed anew.
  const resized = new ResizeObserver(() => {
    if (labels.some((l) => l.w !== l.node.offsetWidth)) sized = '';
    draw();
  });
  for (const node of [canvas, ...labels.map((l) => l.node)]) resized.observe(node);
  // Picks out the parts named, in the drawing, its names and the key: the rest fade, so a part behind them shows through. With
  // none of this rig's parts named, every part shows as it is.
  function highlight(ids = []) {
    lit = new Set(ids.filter((id) => looks.has(id)));
    for (const [id, { mesh, edges }] of looks) {
      const dim = lit.size > 0 && !lit.has(id);
      const m = mesh.material;
      if (m.transparent !== dim) m.needsUpdate = true; // three.js builds an opaque part's shader without its opacity
      Object.assign(m, { transparent: dim, opacity: dim ? 0.2 : 1, depthWrite: !dim });
      edges.material = dim ? faint : line;
    }
    rimmed();
    b.parts.forEach((p, i) => (solids[i].clear = lit.size > 0 && !lit.has(p.id)));
    for (const { parts: of, node, item } of labels) {
      const on = of.some((i) => lit.has(b.parts[i].id));
      for (const words of [node, item]) {
        words.classList.toggle('lit', on);
        words.classList.toggle('dim', lit.size > 0 && !on);
      }
    }
    stage.dataset.lit = [...lit].join(' ');
    draw();
  }

  if (compact) {
    const play = player(['Play this step', 'Play the move'], 'compact');
    let moment = null; // the step in play's own part of the move, [from, to]; for none, or all of it, the whole move
    played = () => play.playing(playing, moment && (moment[0] > 0 || moment[1] < T) ? 'Play this step' : 'Play the move');
    play.addEventListener('click', () => (playing ? stop() : playFrom(...(moment ?? [0, T]))));
    const go = (from, to, { animate = false } = {}) => {
      moment = from < to ? [from, to] : null;
      stop();
      if (animate && moment) playFrom(from, to);
      else show(to);
    };
    go(0, 0);
    highlight();
    return { view: [stage, key], controls: el('div', { className: 'actions rig-acts' }, play, speed), drawn: true, go, stop, highlight, duration: T };
  }

  const scrub = el('input', { type: 'range', min: 0, max: 1000, step: 1, ariaLabel: 'Time in the move' });
  const count = el('span', { className: 'caption rig-count' });
  const prev = btn('Previous pose', 'compact');
  const next = btn('Next pose', 'compact');
  const again = player(['Play again']);
  let watched = false; // the move has been seen to its end, played or gone through
  shown = (index) => {
    scrub.value = String(Math.round((1000 * t) / T));
    scrub.setAttribute('aria-valuetext', `${t.toFixed(1)} of ${T} seconds`);
    count.textContent = `Pose ${index + 1} of ${frames.length}`;
    // At either end the button that goes no further is off, and keeps the keyboard.
    for (const [button, off] of [[prev, t <= 0], [next, t >= T]]) button.setAttribute('aria-disabled', String(off));
    watched ||= t >= T;
  };
  played = () => {
    if (!watched) return c.primary(playing ? 'Pause' : 'Play', toggle);
    again.playing(playing);
    if (again.isConnected) return;
    c.secondary(again);
    c.primary('Continue');
  };
  function toggle() {
    if (playing) return stop();
    playFrom(t >= T ? 0 : t, T);
    tell({ block: b.id, type: 'rig', playing: true, speed: Number(speed.value) });
  }
  again.addEventListener('click', toggle);
  scrub.addEventListener('input', () => {
    show((Number(scrub.value) / 1000) * T);
    stop();
  });
  const times = frames.map((f) => f.t);
  const jump = (to) => {
    if (to === undefined) return;
    show(to);
    stop();
    tell({ block: b.id, type: 'rig', at: to, caption: caption.textContent });
  };
  prev.addEventListener('click', () => jump(times.findLast((x) => x < t - 1e-6)));
  next.addEventListener('click', () => jump(times.find((x) => x > t + 1e-6)));
  c.free = true; // the step can be left without playing it
  c.leave = stop;
  show(0);
  stop();
  stage.append(count, hint);
  const figure = el('figure', { className: 'figure' }, stage, captions, key);
  const row = el('div', { className: 'rig-scrub' }, scrub, speed);
  // On a phone the drawing would be out of sight by the time one gets down to the row, so there the two are right under it.
  const poses = el('div', { className: 'rig-poses-acts', role: 'group', ariaLabel: 'Pose by pose' }, prev, next);
  const roomy = matchMedia('(min-width: 600px)');
  const putPoses = () => {
    const on = document.activeElement;
    if (roomy.matches) row.append(poses);
    else stage.after(poses);
    if (poses.contains(on)) on.focus({ preventScroll: true });
  };
  roomy.addEventListener('change', putPoses);
  putPoses();
  return { nodes: [figure, row], drawn: true };
}
