// The scene page. It opens a template's scene from the host's tool call (or from params baked into a standalone
// file), draws the figure on the page and lifts it into 3D, plays it, and keeps the graphs, energy bar and lab
// notes in step with it. A Predict card asks what a change will do and tests it; a tutor box sends the student's
// objection, with what they are looking at, to the chat. Every number shown comes from the template's physics module.
//
// THREE and ExtApps are the inlined three.js and MCP Apps bundles (classic scripts before this one).
import { makeCatalog } from '../core/catalog.js';
import { typeset } from '../core/format.js';
import { PALETTE, srgb, hex } from './palette.js';
import { createKit, DRAW_SECONDS } from './sketch/figure.js';
import { createRig } from './sketch/camera.js';
import { createLabeller } from './sketch/labels.js';
import { createGraph } from './graph.js';
import { createEnergyBar } from './wash.js';
import { createChrome } from './chrome.js';
import { createPaper } from './paper.js';
import { loadFont } from './font.js';

const LOOP_SECONDS = 8; // one pass through a scene's time span, in real time
const HOLD = 0.45; // seconds the finished diagram rests before it lifts
const LIFT_RATE = 3.4; // the lift is a critically damped spring at this rate (1/s): about 1.5 s to stand up
const MARGIN = 26; // px kept clear round the figure for its labels
const LIGHT = [-0.45, 0.8, 0.55]; // towards the light, in the world: from the front, above and to the left
const TURN = 0.12; // radians an arrow key turns the lifted drawing
const WIDE = '(min-width: 900px)'; // the page's two-column layout, as in page.html

const $ = (id) => document.getElementById(id);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// one: the unit's singular, for a param whose unit is a plural word ('Earth masses').
const withUnit = (v, unit, one) => typeset(unit === '°' ? `${v}°` : `${v} ${Number(v) === 1 && one ? one : unit}`.trim());

// Options for screenshots and links: #view=diagram|lift&t=0.35&paused opens fully drawn, at that share of the
// run, in that view.
function readHash() {
  const h = new URLSearchParams(window.location.hash.slice(1));
  if (!h.has('view') && !h.has('t') && !h.has('paused')) return null;
  return { lift: h.get('view') === 'lift', t: clamp01(Number(h.get('t')) || 0), paused: h.has('paused') };
}

// A table body kept in step with a list of [name, value] rows, writing only what changed.
function ledger(tbody) {
  let rows = [];
  return (list) => {
    if (rows.length !== list.length) {
      tbody.replaceChildren();
      rows = list.map(() => {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        const td = document.createElement('td');
        tr.append(th, td);
        tbody.append(tr);
        return { th, td, name: null, value: null };
      });
    }
    list.forEach(([name, value], i) => {
      const r = rows[i];
      if (r.name !== name) r.th.textContent = r.name = name;
      if (r.value !== value) {
        r.value = value;
        r.td.textContent = typeset(value);
      }
    });
  };
}

export function start({ entries, font }) {
  const { SPECS, get, checkParams, withDefaults, resultRows, liveRows, liveScales, lesson } = makeCatalog(entries);
  const colours = Object.fromEntries(Object.keys(PALETTE).map((n) => [n, srgb(n)])); // 0..1, for WebGL
  const css = Object.fromEntries(Object.keys(PALETTE).map((n) => [n, hex(n)])); // for 2D canvases
  const hand = getComputedStyle(document.documentElement).getPropertyValue('--font-hand').trim(); // canvas text, from the page's one font stack
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = window.matchMedia(WIDE);
  const options = readHash();

  const stage = $('stage');
  const canvas = $('scene');
  const msg = $('msg');
  const playBtn = $('play');
  const resetBtn = $('reset');
  const clockInput = $('clock');
  const timeOut = $('time');
  const graphsEl = $('graphs');
  const energyEl = $('energy');
  const slidersEl = $('sliders');
  const radios = [...document.querySelectorAll('input[name="view"]')];
  const setLive = ledger($('live'));
  const setResults = ledger($('results'));
  // Messages name params by their slider labels, not their code names.
  const labelsOf = (template) => (key) => `"${SPECS[template].params[key].label}"`;
  // The one polite live region for what changes when the student acts: a pause, a new slider value.
  const say = (text) => {
    $('announce').textContent = typeset(text);
  };
  const rowsText = (rows) => rows.map(([name, value]) => `${name} ${value}`).join(', ');

  createPaper($('paper'), colours);
  const chrome = createChrome();
  chrome.scan(document.body);
  // Folded sections (Results, the graphs after the first) are open in two columns and closed in one, where room
  // is short; the student's own choice holds until the layout changes.
  const unfold = () => {
    for (const d of document.querySelectorAll('details.fold')) d.open = wide.matches;
  };
  unfold();
  wide.addEventListener('change', unfold);

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
  } catch {
    renderer = null;
  }
  for (const r of radios) r.disabled = !renderer; // without WebGL there is no drawing to lift
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const shared = {
    viewport: { value: new THREE.Vector2(1, 1) },
    pixelRatio: { value: 1 },
    draw: { value: 0 },
    light: { value: new THREE.Vector3() },
    hatch: { value: 0 },
  };
  const light = new THREE.Vector3(...LIGHT).normalize();
  const kit = createKit({ THREE, colours, shared, labelLayer: $('labels') });
  const rig = createRig(THREE, camera);
  const place = createLabeller(THREE);

  // The open scene, and the clocks that drive it.
  let view = null; // { template, params, track, summary, horizon, fig, scene, graphs, energy, scales, sized }
  let values = null; // slider values as the user has set them; they can be invalid for a moment while dragging
  let keptShare = 0; // the share of the run to come back to after a refused slider value
  let drag = null; // a pointer turning the lifted drawing
  let setSlider = {}; // param name -> sets its slider and the value shown beside it
  let questions = []; // the template's prediction questions that have a clear answer at the current params
  let asked = null; // the id of the question shown
  let test = null; // { q, choice, before, done }: from Test it until Put it back
  const tried = new Map(); // question id -> whether the student's prediction held
  let host = null; // the MCP Apps host, when there is one
  const clock = { t: 0, playing: false, draw: DRAW_SECONDS + 1, drawing: false, lift: 0, speed: 0, target: 0, autoLift: false, autoPlay: false };
  const size = { w: 0, h: 0, ratio: 1 };

  // ---- Drawing a frame --------------------------------------------------------------------------------------

  // The clock's reading, with as many decimals as the run's length needs, so it never changes width mid-run and each
  // of the time slider's 1000 steps reads its own time.
  const clockText = (t = clock.t) => `${t.toFixed(Math.min(6, Math.max(0, 3 - Math.floor(Math.log10(view.horizon)))))} s`;
  const timeText = (t = clock.t) => `t = ${clockText(t)}`;
  // Stopped, the clock stands at the time it reads, so the readouts and the tutor's snapshot are of that time. The end
  // of the run stays the end, where a test gives its result.
  const readTime = (t) => (t >= view.horizon ? view.horizon : Math.min(parseFloat(clockText(t)), view.horizon));
  // While it plays the slider says so once, instead of a new time every frame.
  const tellTime = () => clockInput.setAttribute('aria-valuetext', clock.playing ? 'playing' : timeText());

  function render() {
    const st = view.track.at(clock.t);
    view.scene.update(st);
    if (renderer && view.fig && size.w > 0) {
      const { fig } = view;
      const lift = clamp01(clock.lift);
      fig.lift(lift);
      fig.draw(clock.draw);
      shared.draw.value = clock.draw;
      shared.hatch.value = fig.swell;
      rig.update(fig.tilt, fig.corners(rig.corners), size.w, size.h, MARGIN);
      shared.light.value.copy(light).transformDirection(camera.matrixWorldInverse);
      fig.aim(camera, size.w * size.ratio, size.h * size.ratio);
      renderer.render(fig.scene, camera);
      place(fig.labels, camera, size.w, size.h, clock.draw, lift);
    }
    for (const g of view.graphs) g.draw(clock.t, st);
    view.energy.draw(st);
    // The readouts change every frame, so none of them is a live region; a pause says what they read.
    setLive(liveRows(view.template, st, view.scales));
    const tick = String(Math.round((clock.t / view.horizon) * 1000));
    if (clockInput.value !== tick) clockInput.value = tick;
    const text = timeText();
    if (timeOut.textContent !== text) timeOut.textContent = text;
  }

  let frameId = 0;
  let last = 0;
  // Asks for a frame. The loop keeps itself going only while something moves, and there is one loop at most.
  function wake() {
    if (!frameId) frameId = requestAnimationFrame(frame);
  }

  function frame(now) {
    frameId = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (!view) {
      last = 0;
      return;
    }
    let moving = false;
    if (clock.drawing) {
      clock.draw += dt;
      moving = true;
      if (clock.draw >= DRAW_SECONDS + HOLD) {
        clock.drawing = false;
        if (clock.autoLift) setLift(true);
        if (clock.autoPlay) {
          setPlaying(true);
          tellHost();
        }
      }
    }
    if (clock.lift !== clock.target || clock.speed !== 0) {
      // critically damped: no overshoot, and a change of mind mid-way just turns it round
      const pull = -LIFT_RATE * LIFT_RATE * (clock.lift - clock.target) - 2 * LIFT_RATE * clock.speed;
      clock.speed += pull * dt;
      clock.lift += clock.speed * dt;
      if (Math.abs(clock.lift - clock.target) < 5e-4 && Math.abs(clock.speed) < 5e-3) {
        clock.lift = clock.target;
        clock.speed = 0;
      }
      moving = true;
    }
    if (clock.playing) {
      const t = clock.t + (dt * view.horizon) / LOOP_SECONDS;
      if (test && !test.done && t >= view.horizon) {
        // A test plays its run once, to the end, and then gives its result.
        clock.t = view.horizon;
        setPlaying(false);
        reveal();
      } else {
        clock.t = t % view.horizon;
      }
      moving = true;
    }
    render();
    if (!moving) last = 0;
    else wake(); // setLift or setPlaying above may have asked already
  }

  // ---- Controls ---------------------------------------------------------------------------------------------

  // The button's name says what it does next; it is not also a pressed toggle, which would read "Pause, pressed".
  function setPlaying(on) {
    clock.playing = on;
    if (!on && view) clock.t = readTime(clock.t);
    playBtn.querySelector('.label-text').textContent = on ? 'Pause' : 'Play';
    // A test's button is busy while its run plays; paused, a press on it plays the rest.
    if (test && !test.done) {
      setBusy(on);
      setTestLabel(on ? 'Testing…' : 'Play the test');
    }
    if (view) tellTime();
    wake();
  }

  function setLift(on) {
    clock.target = on ? 1 : 0;
    if (reduceMotion) {
      clock.lift = clock.target;
      clock.speed = 0;
    }
    if (!on) drag = null; // a turn ends when the drawing goes flat
    canvas.tabIndex = on ? 0 : -1; // lifted, the drawing turns with the arrow keys too
    document.documentElement.dataset.view = on ? 'lift' : 'diagram';
    for (const r of radios) r.checked = r.value === (on ? 'lift' : 'diagram');
    wake();
  }

  // Play, Reset and the time slider work only while a scene is shown.
  function setControls(on) {
    for (const el of [playBtn, resetBtn, clockInput]) el.disabled = !on;
  }

  playBtn.addEventListener('click', () => {
    clock.autoPlay = false;
    setPlaying(!clock.playing);
    if (!view) return;
    if (!clock.playing) say(`Paused at ${timeText()}. ${rowsText(liveRows(view.template, view.track.at(clock.t), view.scales))}.`);
    tellHost();
  });
  resetBtn.addEventListener('click', () => {
    clock.t = 0;
    if (!clock.playing) tellTime();
    wake();
    tellHost();
  });
  for (const r of radios) {
    // click as well as change: choosing the view already shown, during the opening, still means "stay".
    for (const type of ['click', 'change']) r.addEventListener(type, () => (clock.autoLift = false));
    r.addEventListener('change', () => setLift(r.value === 'lift'));
  }
  function seek(t) {
    clock.autoPlay = false;
    clock.t = Math.min(Math.max(t, 0), view.horizon);
    setPlaying(false);
    // A test taken to the end of its run (the time slider, a graph) gives its result, as one played there does.
    if (test && !test.done && clock.t >= view.horizon) reveal();
  }
  clockInput.addEventListener('input', () => {
    if (view) seek((Number(clockInput.value) / 1000) * view.horizon);
  });
  tellOnRelease(clockInput);

  // Dragging the lifted drawing turns it; so do the arrow keys, and Home turns it back.
  canvas.addEventListener('pointerdown', (e) => {
    if (!view?.fig || view.fig.tilt < 0.05) return;
    drag = { x: e.clientX, y: e.clientY, yaw: rig.drag.yaw, pitch: rig.drag.pitch };
    canvas.setPointerCapture(e.pointerId);
  });
  const turnTo = (yaw, pitch) => {
    rig.drag.yaw = yaw;
    rig.drag.pitch = Math.min(0.9, Math.max(-0.3, pitch));
    wake();
  };
  canvas.addEventListener('pointermove', (e) => {
    if (drag) turnTo(drag.yaw - (e.clientX - drag.x) * 0.008, drag.pitch + (e.clientY - drag.y) * 0.006);
  });
  const endDrag = (e) => {
    drag = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  const KEYS = { ArrowLeft: [TURN, 0], ArrowRight: [-TURN, 0], ArrowUp: [0, -TURN], ArrowDown: [0, TURN] };
  canvas.addEventListener('keydown', (e) => {
    if (!view?.fig || view.fig.tilt < 0.05) return;
    if (e.key === 'Home') turnTo(0, 0);
    else if (KEYS[e.key]) turnTo(rig.drag.yaw + KEYS[e.key][0], rig.drag.pitch + KEYS[e.key][1]);
    else return;
    e.preventDefault();
  });

  // ---- Layout -----------------------------------------------------------------------------------------------

  // The stage is as tall as the figure needs at this width, within limits. aspect: the figure's height over its width.
  function stageHeight(w, aspect = view?.fig ? view.fig.aspect : 0.62) {
    return Math.round(Math.min(Math.max(w * aspect * 1.04 + 2 * MARGIN + 16, w * 0.5, 220), w * 0.82, 560));
  }

  // Sizes the stage, graphs and energy bar to the page. With no width (a hidden or collapsed frame) it leaves the
  // scene as it is: the size observer calls again once there is a width. Each part is resized only when its own
  // width changes, so a number that changes its text never sets off a repaint.
  function layout() {
    const w = stage.clientWidth;
    if (!w) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const h = stageHeight(w, test?.aspect); // a test sizes the stage for the figure before it, so the card stays under the pointer
    if (Math.abs(stage.clientHeight - h) > 1) stage.style.height = `${h}px`;
    if (w !== size.w || h !== size.h || ratio !== size.ratio) {
      Object.assign(size, { w, h, ratio });
      if (renderer) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(w, h, false);
      }
      shared.viewport.value.set(w * ratio, h * ratio);
      shared.pixelRatio.value = ratio;
    }
    if (view) {
      const sized = { graphs: graphsEl.clientWidth, energy: energyEl.clientWidth, ratio };
      if (sized.graphs !== view.sized.graphs || ratio !== view.sized.ratio) for (const g of view.graphs) g.resize(sized.graphs);
      if (sized.energy !== view.sized.energy || ratio !== view.sized.ratio) view.energy.resize(sized.energy);
      view.sized = sized;
    }
    wake();
  }
  const resizer = new ResizeObserver(layout);
  for (const el of [stage, graphsEl, energyEl]) resizer.observe(el);

  // ---- Scenes -----------------------------------------------------------------------------------------------

  function clearView() {
    if (!view) return;
    renderer?.clear(); // the canvas keeps its last frame otherwise
    view.fig?.dispose();
    for (const g of view.graphs) g.dispose();
    view.energy.dispose();
    graphsEl.replaceChildren();
    energyEl.replaceChildren();
    view = null;
    kit.current = null;
  }

  // Says why no scene is shown and clears everything tied to the one that was. gone: the scene itself is gone (a
  // bad or failed tool call), so its title, formula and sliders go too; after a refused slider value they stay,
  // so the student can move the slider back.
  function showMessage(text, { gone = false } = {}) {
    if (view) keptShare = clock.t / view.horizon;
    clearView();
    msg.textContent = typeset(text);
    msg.classList.remove('quiet');
    setPlaying(false);
    setControls(false);
    setLive([]);
    setResults([]);
    $('notes').replaceChildren();
    $('assumptions').replaceChildren();
    $('model').hidden = true;
    lessonEl.hidden = true;
    $('describe').textContent = '';
    timeOut.textContent = '';
    clockInput.value = '0';
    clockInput.removeAttribute('aria-valuetext');
    if (gone) {
      $('title').textContent = 'Mechanics scene';
      $('formula').replaceChildren();
      for (const t of slidersEl.querySelectorAll('[data-sketch]')) chrome.remove(t);
      slidersEl.replaceChildren();
      values = null;
      keptShare = 0;
      setSlider = {};
      test = null;
      asked = null;
      tried.clear();
      clearCopy();
      tellHost(); // a refused call at once; a refused slider value when the slider is let go
    }
    document.documentElement.dataset.ready = 'true';
  }

  // Builds the scene for valid params. A slider change keeps the view, the play state and the share of the run.
  function setScene(template, params) {
    const entry = get(template);
    const summary = entry.physics.summary(params);
    const track = entry.physics.track(params);
    const run = { track, summary, horizon: track.horizon };
    const share = view ? clock.t / view.horizon : keptShare;
    const old = view;
    kit.current = null;
    let scene;
    let fig = null; // a template may draw no figure; the rest of the page still works
    try {
      scene = entry.scene.build(kit, params, run);
      fig = kit.current?.finish() ?? null;
    } catch (err) {
      kit.current?.dispose(); // its labels are already on the page
      kit.current = null;
      throw err;
    }

    // Graphs and the energy bar are built off the page, then swapped in.
    const env = { colours: css, font: hand, seek, wake, release: tellHost };
    const graphRoots = entry.physics.graphs.map(() => Object.assign(document.createElement('figure'), { className: 'graph' }));
    const graphs = entry.physics.graphs.map((def, i) => createGraph(graphRoots[i], def, run, env));
    const energyRoot = document.createElement('div');
    const energy = createEnergyBar(energyRoot, entry.physics.energy, run, env);

    view = { template, params, track, summary, horizon: track.horizon, fig, scene, graphs, energy, scales: liveScales(template, track), sized: { graphs: -1, energy: -1, ratio: 0 } };
    clock.t = clock.playing ? share * track.horizon : readTime(share * track.horizon);
    keptShare = 0;
    if (old) {
      for (const g of old.graphs) g.dispose();
      old.energy.dispose();
    }
    // The first graph stays in view; in one column the others fold away under it.
    const [first, ...more] = graphRoots;
    if (more.length) {
      const fold = document.createElement('details');
      fold.className = 'fold more-graphs';
      fold.open = wide.matches;
      const label = document.createElement('summary');
      label.textContent = `More graphs: ${entry.physics.graphs.slice(1).map((g) => g.title).join(', ')}`;
      fold.append(label, ...more);
      graphsEl.replaceChildren(first, fold);
    } else {
      graphsEl.replaceChildren(first);
    }
    energyEl.replaceChildren(...energyRoot.childNodes);

    $('title').textContent = SPECS[template].title;
    $('formula').innerHTML = entry.scene.formula; // MathML from the template's own module
    $('describe').textContent = typeset(entry.scene.describe(params, summary));
    $('notes').replaceChildren(
      ...(entry.scene.notes?.(params, summary, run) ?? []).map((text) => {
        const li = document.createElement('li');
        li.textContent = typeset(text);
        return li;
      }),
    );
    $('assumptions').replaceChildren(
      ...entry.physics.assumptions.map((text) => {
        const li = document.createElement('li');
        li.textContent = typeset(text);
        return li;
      }),
    );
    $('model').hidden = false;
    setResults(resultRows(template, summary));
    const note = !renderer ? '3D view needs WebGL. The numbers still apply.' : !fig ? 'This scene has no drawing; its numbers are below.' : '';
    msg.textContent = note;
    msg.classList.toggle('quiet', !note);
    setControls(true);
    timeOut.style.width = `${timeText(track.horizon).length + 1}ch`; // fixed, so the time slider never changes width as it plays
    layout();
    render();
    tellTime();
    // Only now, after the new figure's first render, so three.js keeps the shader programs the two share.
    old?.fig?.dispose();
  }

  function buildSliders(template, params) {
    for (const t of slidersEl.querySelectorAll('[data-sketch]')) chrome.remove(t);
    slidersEl.replaceChildren();
    setSlider = {};
    for (const [name, s] of Object.entries(SPECS[template].params)) {
      const row = document.createElement('div');
      row.className = 'given-row';
      const label = document.createElement('label');
      label.htmlFor = `param-${name}`;
      const text = document.createElement('span');
      text.textContent = s.label;
      // Shown for the eye; the slider's own value text says the same, unit and all.
      const shown = document.createElement('span');
      shown.className = 'value';
      shown.setAttribute('aria-hidden', 'true');
      label.append(text, shown);
      const track = document.createElement('span');
      track.className = 'range';
      track.dataset.sketch = 'track';
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = `param-${name}`;
      slider.min = s.min;
      slider.max = s.max;
      slider.step = s.step;
      slider.value = params[name];
      // v: the value the scene uses, which a tool call may give off the slider's steps (0.25 on a 0.1 step).
      const showValue = (v) => {
        shown.textContent = withUnit(v, s.unit, s.one);
        slider.setAttribute('aria-valuetext', shown.textContent);
      };
      showValue(params[name]);
      setSlider[name] = (v) => {
        slider.value = v;
        showValue(v);
      };
      slider.addEventListener('input', () => {
        const v = Number(slider.value);
        showValue(v);
        // Moving a slider ends a test and puts back the test's other changes: the params are the student's again.
        const ended = test;
        test = null;
        const back = ended?.q.changes.filter((c) => c.key !== name) ?? [];
        for (const c of back) setSlider[c.key](c.from);
        values = { ...(ended?.before ?? values), [name]: v };
        try {
          const problems = checkParams(template, values, labelsOf(template));
          if (problems.length) return showMessage(`Scene not updated: ${problems.join('; ')}${back.length ? `. ${putBackText(back)}` : ''}`);
          setScene(template, values);
          showQuestion();
          say(`${back.length ? `${putBackText(back)} ` : ''}${rowsText(resultRows(template, view.summary))}.`);
        } catch (err) {
          showMessage(`Could not show this scene: ${err.message}`);
        }
      });
      tellOnRelease(slider);
      track.append(slider);
      row.append(label, track);
      slidersEl.append(row);
      chrome.add(track);
    }
  }

  // The opening: the diagram draws itself, rests a moment, lifts into 3D and starts to play. With reduced motion
  // (or nothing to lift) it opens drawn, flat and paused; a #view link opens exactly as asked. Each scene opens
  // facing the usual way, whatever the last one was turned to.
  function begin() {
    rig.drag.yaw = 0;
    rig.drag.pitch = 0;
    drag = null;
    clock.t = options ? options.t * view.horizon : 0;
    clock.speed = 0;
    if (options || reduceMotion || !renderer || !view.fig) {
      clock.draw = DRAW_SECONDS + 1;
      clock.drawing = clock.autoLift = clock.autoPlay = false;
      const lift = Boolean(options?.lift && renderer && view.fig);
      clock.lift = lift ? 1 : 0;
      setLift(lift);
      setPlaying(options ? !options.paused : false);
    } else {
      clock.draw = 0;
      clock.drawing = clock.autoLift = clock.autoPlay = true;
      clock.lift = 0;
      setLift(false);
      setPlaying(false);
    }
    render();
    document.documentElement.dataset.ready = 'true';
  }

  // Any bad input ends in a visible message, never a silent wait. The page holds the tool's arguments to the
  // shape the server's schema does (a template, and params as named numbers if any), so it never draws a scene
  // the server refused.
  function openScene(input) {
    try {
      if (!isTable(input) || input.template === undefined) return showMessage('The tool call had no scene to show.', { gone: true });
      const extra = Object.keys(input).find((key) => key !== 'template' && key !== 'params');
      if (extra !== undefined) return showMessage(`Scene not shown: visualize takes a template and params, not "${extra}".`, { gone: true });
      const { template, params = {} } = input;
      if (typeof template !== 'string' || !get(template)) return showMessage(`Unknown scene "${String(template)}".`, { gone: true });
      if (!isTable(params)) return showMessage('Scene not shown: params must be named numbers.', { gone: true });
      const problems = checkParams(template, params, labelsOf(template));
      if (problems.length) return showMessage(`Scene not shown: ${problems.join('; ')}`, { gone: true });
      const p = withDefaults(template, params);
      values = p;
      test = null;
      asked = null;
      tried.clear();
      clearCopy();
      buildSliders(template, p);
      setScene(template, p);
      begin();
      showQuestion();
      tellHost();
    } catch (err) {
      showMessage(`Could not show this scene: ${err.message}`, { gone: true });
    }
  }

  // ---- Predict, then test ------------------------------------------------------------------------------------

  // The student picks what a change will do and presses Test it. The page makes the change, plays the run once
  // and then says whether the prediction held, with the numbers the physics module gives. Put it back restores the
  // params. With reduced motion nothing plays: the result comes at once, and Play runs it.
  const lessonEl = $('lesson');
  const askEl = $('ask');
  const optionsEl = $('options');
  const testBtn = $('test');
  const nextBtn = $('next');
  const disagreeBtn = $('disagree');
  const verdictEl = $('verdict');

  const optionText = (q, key) => q.options.find(([k]) => k === key)?.[1] ?? String(key);
  const labelOf = (key) => SPECS[view.template].params[key].label;
  const valueText = (key, v) => {
    const s = SPECS[view.template].params[key];
    return withUnit(v, s.unit, s.one);
  };
  const putBackText = (changes) => `Put back: ${changes.map((c) => `${labelOf(c.key)} ${valueText(c.key, c.from)}`).join(', ')}.`;
  const setTestLabel = (text) => {
    testBtn.querySelector('.label-text').textContent = text;
  };
  // aria-disabled rather than disabled, so the button keeps the focus while its run plays.
  const setBusy = (on) => (on ? testBtn.setAttribute('aria-disabled', 'true') : testBtn.removeAttribute('aria-disabled'));

  // One pencil mark per question in the margin of the card: a tick if the prediction held, a cross if not, a dash
  // if it is not tried yet.
  function drawTicks() {
    const ticks = $('ticks');
    for (const old of ticks.children) chrome.remove(old);
    const ids = get(view.template).physics.lesson.map((q) => q.id);
    ticks.replaceChildren(
      ...ids.map((id) => {
        const mark = document.createElement('span');
        mark.id = `mark-${id}`;
        mark.dataset.sketch = !tried.has(id) ? 'dash' : tried.get(id) ? 'tick' : 'cross';
        return mark;
      }),
    );
    for (const mark of ticks.children) chrome.add(mark);
    const held = [...tried.values()].filter(Boolean).length;
    $('tried').textContent = `: ${tried.size} of ${ids.length} tried, ${held} held`;
  }

  // Shows the question in play, worked out afresh at the current params. A test keeps its question until it is put back.
  function showQuestion() {
    if (test || !view) return;
    lessonEl.hidden = false;
    questions = lesson(view.template, values);
    const q = questions.find((x) => x.id === asked) ?? questions[0] ?? null;
    asked = q?.id ?? null;
    for (const old of optionsEl.querySelectorAll('[data-sketch]')) chrome.remove(old);
    askEl.hidden = !q;
    askEl.disabled = false;
    testBtn.hidden = !q;
    setBusy(false);
    setTestLabel('Test it');
    nextBtn.hidden = questions.length < 2;
    disagreeBtn.hidden = true;
    verdictEl.textContent = q ? '' : 'No question fits these settings. Move a slider and look again.';
    drawTicks();
    if (!q) return optionsEl.replaceChildren();
    $('q-ask').textContent = typeset(q.ask);
    $('q-change').textContent = q.changes.map((c) => `${labelOf(c.key)}: ${valueText(c.key, c.from)} → ${valueText(c.key, c.to)}`).join(', ');
    $('q-about').textContent = typeset(q.about);
    optionsEl.replaceChildren(
      ...q.options.map(([key, label]) => {
        const choice = document.createElement('label');
        choice.className = 'choice';
        choice.dataset.sketch = 'ring';
        const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'prediction', value: key, required: true });
        const text = document.createElement('span');
        text.textContent = typeset(label);
        choice.append(input, text);
        return choice;
      }),
    );
    chrome.scan(optionsEl);
  }

  // Sets the params as if the student had moved the sliders there.
  function apply(p) {
    values = p;
    for (const [key, v] of Object.entries(p)) setSlider[key]?.(v);
    try {
      setScene(view.template, p);
    } catch (err) {
      showMessage(`Could not show this scene: ${err.message}`);
    }
  }

  function runTest(choice) {
    const q = questions.find((x) => x.id === asked);
    if (!q) return;
    // t, playing: where the scene was, for Put it back; aspect: its figure's shape, which sizes the stage till then, at
    // any width.
    test = { q, choice, before: values, done: false, t: clock.t, playing: clock.playing, aspect: view.fig?.aspect };
    if (askEl.contains(document.activeElement)) testBtn.focus(); // the options lock while it runs; the button keeps the focus
    askEl.disabled = true;
    nextBtn.hidden = true;
    verdictEl.textContent = '';
    setTestLabel('Testing…');
    apply(q.after);
    if (!view) return;
    clock.t = 0;
    clock.autoPlay = false;
    say(`Testing: ${q.changes.map((c) => `${labelOf(c.key)} ${valueText(c.key, c.from)} → ${valueText(c.key, c.to)}`).join(', ')}.`);
    if (reduceMotion) {
      setPlaying(false);
      reveal(); // tells the host
    } else {
      setPlaying(true);
      tellHost();
    }
  }

  function reveal() {
    const { q, choice } = test;
    test.done = true;
    const held = choice === q.answer;
    const result = `${q.about.replace(/…$/, '')} ${optionText(q, q.answer)}. ${q.explain}`;
    const text = held ? `Your prediction held. ${result}` : `Not this time: you picked “${optionText(q, choice)}”. ${result}`;
    verdictEl.textContent = typeset(text);
    say(text);
    if (!tried.has(q.id)) tried.set(q.id, held); // the first test is the prediction; a later one knows the answer
    drawTicks();
    // A tick by the answer and a cross by a wrong pick, so a glance at the card shows which was right.
    for (const input of optionsEl.querySelectorAll('input')) {
      const kind = input.value === q.answer ? 'tick' : input.value === choice ? 'cross' : '';
      if (!kind) continue;
      const mark = Object.assign(document.createElement('span'), { className: 'mark' });
      mark.dataset.sketch = kind;
      input.parentElement.append(mark);
      chrome.add(mark);
    }
    setTestLabel('Put it back');
    setBusy(false);
    disagreeBtn.hidden = false;
    tellHost();
  }

  function putBack() {
    const { q, before, t, playing } = test;
    test = null;
    apply(before);
    if (!view) return;
    clock.t = t; // the scene as it was before the test: same params, so the same run
    setPlaying(playing);
    showQuestion();
    say(putBackText(q.changes));
    tellHost();
  }

  testBtn.addEventListener('click', (e) => {
    // The second click of a double-click would undo the first; key presses have detail 0.
    if (!view || e.detail > 1) return;
    if (!test) {
      const picked = optionsEl.querySelector('input:checked');
      if (picked) return runTest(picked.value);
      verdictEl.textContent = 'Pick an answer first.';
      say(verdictEl.textContent);
      optionsEl.querySelector('input')?.focus();
    } else if (test.done) {
      putBack();
    } else if (!clock.playing) {
      setPlaying(true); // a paused test plays on to its result
      tellHost();
    }
  });
  // Held Enter clicks on each repeat (Space clicks only when it comes up): on Test it the repeats would undo the test,
  // and on Send, once the chat has answered, they would ask for words and type blank lines into the box; on Play,
  // Reset and Next each repeat would act and tell the host again. Other keys' repeats, such as a held arrow key
  // scrolling the page, go on as usual.
  for (const button of [testBtn, $('send'), playBtn, resetBtn, nextBtn]) {
    button.addEventListener('keydown', (e) => {
      if (e.repeat && e.key === 'Enter') e.preventDefault();
    });
  }
  // Enter on a picked answer tests it, as Test it would.
  optionsEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) testBtn.click();
  });
  optionsEl.addEventListener('change', () => {
    verdictEl.textContent = ''; // "Pick an answer first." is done with
  });
  nextBtn.addEventListener('click', () => {
    const i = questions.findIndex((x) => x.id === asked);
    asked = questions[(i + 1) % questions.length]?.id ?? null;
    showQuestion();
    tellHost();
  });
  disagreeBtn.addEventListener('click', () => {
    $('tutor').open = true;
    $('tutor-text').focus();
  });

  // ---- Arguing with the tutor -------------------------------------------------------------------------------

  // What the student is looking at, compact, for the model: the numbers the page shows, and the question in play.
  function snapshot() {
    const q = test?.q ?? questions.find((x) => x.id === asked);
    const outcome = test?.done && { picked: optionText(q, test.choice), answer: optionText(q, q.answer), held: test.choice === q.answer, explain: q.explain };
    return {
      template: view.template,
      params: view.params,
      time: clockText(), // as the page shows it
      playing: clock.playing,
      live: Object.fromEntries(liveRows(view.template, view.track.at(clock.t), view.scales)),
      results: Object.fromEntries(resultRows(view.template, view.summary)),
      question: q ? { ask: q.ask, about: q.about, changes: q.changes, ...outcome } : null,
    };
  }

  // A host's message and model-context capabilities list the kinds of content they take (an empty list: any kind).
  // The page sends only text.
  const takesText = (cap) => Boolean(cap) && (Object.keys(cap).length === 0 || Boolean(cap.text));

  // Keeps the host's model context on what the student sees: a new scene, a slider or graph let go, play, a pause,
  // Reset, the next question, a test, its result and Put it back; never once a frame, and not twice the same. Each
  // update replaces the last, so a failed one is mended by the next. With no scene shown it says only that: the reason
  // can be a tool's own text.
  let lastTold = null;
  function tellHost() {
    if (!takesText(host?.getHostCapabilities()?.updateModelContext)) return;
    const text = view ? `What the student sees now (JSON): ${JSON.stringify(snapshot())}` : 'No scene is shown.';
    if (text === lastTold) return;
    lastTold = text;
    host.updateModelContext({ content: [{ type: 'text', text }] }).catch(() => {
      if (lastTold === text) lastTold = null; // so the same text, sent again, mends it
    });
  }

  // A slider let go tells the host once. Each key press steps a slider and fires change, and a held key repeats, so
  // the steps of a key are told once, when it comes up. A pointer dragged away and back fires no change, but the moves
  // between can end a test, so its release tells as well.
  function tellOnRelease(input) {
    let key = false; // a key is down on the slider
    let moved = false; // and it has stepped the slider
    let dragged = false; // a pointer has moved the slider since it was pressed
    const done = () => {
      if (moved) tellHost();
      key = moved = false;
    };
    input.addEventListener('keydown', () => (key = true));
    input.addEventListener('keyup', done);
    input.addEventListener('blur', done);
    input.addEventListener('input', () => {
      if (!key) dragged = true;
    });
    for (const type of ['pointerup', 'pointercancel']) {
      input.addEventListener(type, () => {
        if (dragged) tellHost();
        dragged = false;
      });
    }
    input.addEventListener('change', () => {
      if (key) moved = true;
      else tellHost();
    });
  }

  const tutorNote = (text) => {
    $('tutor-note').textContent = text;
    say(text);
  };
  // The text to copy and its note belong to the scene they were made for; the student's own words stay.
  const clearCopy = () => {
    $('copy').hidden = true;
    $('copy-text').value = '';
    $('tutor-note').textContent = '';
  };
  // Without a host that takes messages, the message is shown to copy into the chat by hand.
  function offerCopy(content, why) {
    $('copy-text').value = content.map((c) => c.text).join('\n\n');
    $('copy').hidden = false;
    tutorNote(`${why} Copy the text below into the chat instead.`);
    $('copy-text').focus();
    $('copy-text').select();
    $('copy-text').scrollTop = 0; // select() scrolls to the end; the student's own words are at the top
  }
  let sending = false;
  $('send').addEventListener('click', async () => {
    if (!view || sending) return;
    const words = $('tutor-text').value.trim();
    if (!words) {
      tutorNote('Write what you think first.');
      $('tutor-text').focus();
      return;
    }
    // The student's words go as plain text, and what they see as data after them.
    const content = [
      { type: 'text', text: words },
      { type: 'text', text: `What I am looking at (JSON): ${JSON.stringify(snapshot())}` },
    ];
    if (!takesText(host?.getHostCapabilities()?.message)) return offerCopy(content, 'This page cannot post to the chat here.');
    sending = true;
    $('send').setAttribute('aria-disabled', 'true');
    tutorNote('Sending…');
    try {
      const result = await host.sendMessage({ role: 'user', content });
      if (result?.isError) throw new Error('the chat turned it down');
      if ($('tutor-text').value.trim() === words) $('tutor-text').value = ''; // words typed while it sent stay
      $('copy').hidden = true;
      tutorNote('Sent to the chat. The tutor answers there.');
    } catch (err) {
      offerCopy(content, `It could not be sent (${err.message}).`);
    } finally {
      sending = false;
      $('send').removeAttribute('aria-disabled');
    }
  });

  // ---- Where the scene comes from ---------------------------------------------------------------------------

  // Everything from the host waits for the font and then runs in the order it came, so a refusal that follows a
  // tool input is shown after that input, never overwritten by it. A step that throws says why, and the steps after
  // it still run.
  let queue = loadFont(font);
  const later = (fn) => {
    queue = queue.then(fn).catch((err) => showMessage(`Could not show this scene: ${err.message}`, { gone: true }));
  };

  if (window.__PARAMS__) {
    later(() => openScene(window.__PARAMS__));
  } else {
    const app = new ExtApps.App({ name: 'Mechanics scene', version: '0.1.0' }, { availableDisplayModes: ['inline', 'fullscreen'] });
    host = app;
    const full = $('full');
    let fullOn = false;
    // Fullscreen only when the host offers it. mode: the mode the host says it set, else the one in its context.
    const syncFull = (mode) => {
      const ctx = app.getHostContext();
      full.hidden = !ctx?.availableDisplayModes?.includes('fullscreen');
      fullOn = (mode ?? ctx?.displayMode) === 'fullscreen';
      full.querySelector('.label-text').textContent = fullOn ? 'Back to the chat' : 'Full page';
    };
    full.addEventListener('click', () => {
      app.requestDisplayMode({ mode: fullOn ? 'inline' : 'fullscreen' }).then(
        (result) => syncFull(result.mode),
        () => syncFull(),
      );
    });
    app.addEventListener('hostcontextchanged', () => syncFull());
    app.addEventListener('toolinput', (input) => later(() => openScene(input?.arguments)));
    app.addEventListener('toolresult', (result) => {
      if (!result?.isError) return;
      const why = (result.content ?? []).map((c) => c.text ?? '').join(' ').trim();
      later(() => showMessage(`The tool call failed${why ? `: ${why}` : '.'}`, { gone: true }));
    });
    app.addEventListener('toolcancelled', (p) => later(() => showMessage(`The tool call was cancelled${p?.reason ? ` (${p.reason})` : ''}, so there is no scene to show.`, { gone: true })));
    app.onteardown = () => {
      clearView();
      return {};
    };
    app.connect().then(
      () => {
        syncFull();
        if (view) tellHost(); // a scene opened before the host answered
      },
      (err) => showMessage(`No MCP Apps host answered (${err.message}). Open the scene file from the visualize result instead.`),
    );
  }
}
