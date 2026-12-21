// The rig block: a 3D object of simple parts on hinges, played through the model's keyframes. The student plays it at
// full, half or quarter speed, scrubs it, steps from pose to pose and drags to turn it round. Parts are drawn
// flat-shaded with ink outlines, like a technical sketch, with a key that names each part's colour. Where the device
// can't draw 3D (no WebGL), the poses' captions show as a numbered list instead. THREE is the inlined three.js (a
// classic script before this one).
import { poseAt, duration, filled, partOrder } from '../engines/rig.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const button = (text, props = {}) => {
  const b = el('button', { type: 'button', ...props }, el('span', { className: 'label-text' }, text));
  b.dataset.sketch = 'box';
  return b;
};

const TONES = { ink: '#2b3448', metal: '#b9bec7', wood: '#a0714a', skin: '#e2b89a', accent: '#d9733c', paper: '#f3eee2' };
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
function posesList(frames) {
  const captions = frames.map((f) => f.caption).filter(Boolean);
  return [
    el('p', { className: 'left-out' }, captions.length ? 'This device can’t draw the 3D model. The move, pose by pose:' : 'This device can’t draw the 3D model. Ask the tutor to describe the move.'),
    captions.length ? el('ol', { className: 'rig-poses' }, ...captions.map((text) => el('li', {}, text))) : null,
  ].filter(Boolean);
}

// A part's id in words, for a key with no better name: "bite-handle" and "biteHandle" read "bite handle".
const words = (id) => id.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

// The rig in its own card, with every control: the caption and Play (with the speed) come above the drawing, so they
// are seen with it; under it, the key to the parts, the scrubber, and a pose back or on with the time. With compact set,
// inside a steps card: the drawing and its key (view), and Play this step with the speed (controls), while the steps
// move it with go(from, to), which plays the move from one moment to the next (or shows the second at once, without
// animate), and light the parts each is about with highlight(ids). names: what each part is called, by id, for the
// key. drawn is false where the device can't draw it: the card lists the poses instead, and a steps card keeps its flat
// diagram.
export function rigBlock(b, { say, tell }, { compact = false, names = {} } = {}) {
  const T = duration(b);
  const frames = filled(b);
  const canvas = el('canvas', { className: 'rig-canvas', tabIndex: 0, role: 'img', ariaLabel: `3D model: ${b.title ?? b.id}. Drag or use the arrow keys to turn it.` });
  const renderer = rendererFor(canvas);
  if (!renderer) return { nodes: compact ? [] : posesList(frames), drawn: false };
  const stage = el('div', { className: 'rig-stage' }, canvas);
  // The pose's caption. It sits above the drawing and keeps the height of the longest one (each is under the shown one,
  // out of sight), so the drawing stays put as the captions change.
  const caption = el('span', { className: 'now', ariaLive: 'polite' });
  const captions = el('p', { className: 'rig-caption' }, caption, ...frames.map((f) => el('span', { className: 'sizer', ariaHidden: 'true' }, f.caption)));
  const play = button('Play');
  const prev = button('Previous pose');
  const next = button('Next pose');
  const speed = el('select', { ariaLabel: 'Speed' }, ...[['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']].map(([v, t]) => el('option', { value: v, selected: v === '0.5' }, t)));
  const scrub = el('input', { type: 'range', min: 0, max: 1000, step: 1, value: 0, ariaLabel: 'Time in the move' });
  const clock = el('span', { className: 'count' });

  // The scene: one group per part, nested parent to child; a part's mesh sits at its offset from its hinge.
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b0a0, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const turntable = new THREE.Group();
  scene.add(turntable);
  const ink = new THREE.LineBasicMaterial({ color: 0x2b3448 });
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
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: TONES[p.tone ?? 'metal'], roughness: 0.7, metalness: p.tone === 'metal' ? 0.3 : 0, flatShading: true }));
    mesh.position.fromArray(p.offset ?? [0, 0, 0]);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), ink);
    mesh.add(edges);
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

  // Frames the camera on the rig across the whole move, so nothing leaves the picture as it plays.
  const camera = new THREE.PerspectiveCamera(35, 16 / 10, 0.01, 1000);
  const box = new THREE.Box3();
  for (const f of frames) {
    pose(f.t);
    turntable.updateMatrixWorld(true);
    box.expandByObject(turntable);
  }
  const centre = box.getCenter(new THREE.Vector3());
  const radius = Math.max(1e-3, box.getSize(new THREE.Vector3()).length() / 2);
  turntable.position.sub(centre);
  let yaw = 0.5;
  let pitch = 0.35;
  const dist = (radius / Math.sin(rad(35 / 2))) * 0.8;
  let sized = ''; // the picture's size when it was last drawn: a new width or height is a new shape to draw at
  function draw() {
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 360;
    if (sized !== `${w} ${h}`) {
      sized = `${w} ${h}`;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    camera.position.set(dist * Math.sin(yaw) * Math.cos(pitch), dist * Math.sin(pitch), dist * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  let t = 0;
  let end = T; // where playing stops
  let playing = false;
  let lastIndex = -1;
  let moment = null; // compact: the step in play's part of the move, [from, to], for Play this step
  function show(time, { quiet = false } = {}) {
    t = Math.max(0, Math.min(T, time));
    const f = pose(t);
    stage.dataset.t = t.toFixed(2);
    scrub.value = String(Math.round((1000 * t) / T));
    clock.textContent = `${t.toFixed(2)} s of ${T} s · pose ${f.index + 1} of ${frames.length}`;
    if (f.index !== lastIndex) {
      lastIndex = f.index;
      caption.textContent = f.caption;
      if (!quiet && f.caption && !playing) say(f.caption);
    }
    draw();
  }
  // compact: a step's own part of the move, or (for none, or all of it) the whole move.
  const playText = () => (playing ? 'Pause' : !compact ? 'Play' : moment && (moment[0] > 0 || moment[1] < T) ? 'Play this step' : 'Play the move');
  let last = 0;
  function tick(now) {
    if (!playing) return;
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // a frame's time can be a little before playFrom's
    last = now;
    if (t >= end) return stop();
    show(Math.min(end, t + dt * Number(speed.value)), { quiet: true });
    requestAnimationFrame(tick);
  }
  function playFrom(from, to) {
    show(from, { quiet: true });
    end = to;
    playing = true;
    stage.dataset.playing = 'true';
    play.querySelector('.label-text').textContent = playText();
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function stop() {
    playing = false;
    stage.dataset.playing = 'false';
    play.querySelector('.label-text').textContent = playText();
  }
  play.addEventListener('click', () => {
    if (playing) return stop();
    if (compact) return playFrom(...(moment ?? [0, T]));
    playFrom(t >= T ? 0 : t, T);
    tell({ block: b.id, type: 'rig', playing: true, speed: Number(speed.value) });
  });
  scrub.addEventListener('input', () => {
    stop();
    show((Number(scrub.value) / 1000) * T);
  });
  const jump = (dir) => {
    stop();
    const times = frames.map((f) => f.t);
    const target = dir > 0 ? times.find((x) => x > t + 1e-6) ?? T : [...times].reverse().find((x) => x < t - 1e-6) ?? 0;
    show(target);
    tell({ block: b.id, type: 'rig', at: target, caption: caption.textContent });
  };
  prev.addEventListener('click', () => jump(-1));
  next.addEventListener('click', () => jump(1));

  // Turning it round: drag, or the arrow keys when the drawing has focus.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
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
  new ResizeObserver(() => draw()).observe(canvas);
  show(0, { quiet: true });
  stop();

  // The key under the drawing: each part's colour and name.
  const keyed = new Map(); // part id -> its line in the key
  const key = el('ul', { className: 'rig-key', ariaLabel: 'The parts and their colours' }, ...b.parts.map((p) => {
    const swatch = el('i', { className: 'sw', ariaHidden: 'true' });
    swatch.style.background = TONES[p.tone ?? 'metal'];
    const line = el('li', {}, swatch, names[p.id] ?? words(p.id));
    keyed.set(p.id, line);
    return line;
  }));
  // Picks out the parts named, in the drawing and in the key: the rest fade, so a part behind them shows through. With
  // none of this rig's parts named, every part shows as it is.
  const faint = new THREE.LineBasicMaterial({ color: 0x2b3448, transparent: true, opacity: 0.25, depthWrite: false });
  function highlight(ids = []) {
    const lit = new Set(ids.filter((id) => looks.has(id)));
    for (const [id, { mesh, edges }] of looks) {
      const dim = lit.size > 0 && !lit.has(id);
      const m = mesh.material;
      if (m.transparent !== dim) m.needsUpdate = true; // three.js builds an opaque part's shader without its opacity
      Object.assign(m, { transparent: dim, opacity: dim ? 0.2 : 1, depthWrite: !dim });
      edges.material = dim ? faint : ink;
      keyed.get(id).classList.toggle('lit', lit.has(id));
      keyed.get(id).classList.toggle('dim', dim);
    }
    stage.dataset.lit = [...lit].join(' ');
    draw();
  }

  if (compact) {
    const go = (from, to, { animate = false } = {}) => {
      stop();
      moment = from < to ? [from, to] : null;
      if (animate && moment) playFrom(from, to);
      else show(to, { quiet: true });
      play.querySelector('.label-text').textContent = playText();
    };
    highlight();
    return { view: [stage, key], controls: el('div', { className: 'actions rig-acts' }, play, el('label', { className: 'inline' }, 'Speed ', speed)), drawn: true, go, highlight, duration: T };
  }
  const nodes = [
    captions,
    el('div', { className: 'actions rig-acts' }, play, el('label', { className: 'inline' }, 'Speed ', speed)),
    stage,
    key,
    el('div', { className: 'rig-scrub' }, scrub),
    el('div', { className: 'actions rig-poses-acts' }, prev, next, clock),
  ];
  return { nodes, drawn: true };
}
