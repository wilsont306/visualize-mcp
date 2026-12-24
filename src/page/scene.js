// A picture in 3D in a lesson. The flat page, as a textbook prints it, lies as a sheet over the finished drawing in 3D, and
// the line is the sheet's edge: moving it draws nothing. The drawing is done in short pieces, one picture after another, so
// that a press never waits for it. What a picture shows is worked out in src/scene/; the question round it is in lesson.js.
import { drawing, printing, whole } from '../scene/draw.js';
import { INK, LOOKS, NOW, OVER, TYPE } from '../scene/look.js';
import { model } from '../scene/model.js';
import { frame, placing } from '../scene/names.js';
import { arrow, horizon, squares } from '../scene/paper.js';
import { scaled } from '../scene/view.js';

const PIECE = 8; // the page can answer a press after this many milliseconds of drawing
const WAIT = 600; // before the line starts to cross, and how long it takes: as on the website
const CROSS = 1600;
const STEP = 700; // from one stage to the next
const HELD = 4; // a hand that moved less, in pixels, has not moved the line
const SLOW = 50; // where a frame of that takes longer than this, the next stage is there at once
const AHEAD = '400px'; // how far from the view a picture is drawn already
const NS = 'http://www.w3.org/2000/svg';

const svg = (tag, attributes = {}, ...inside) => {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...inside);
  return node;
};
const el = (tag, className, ...inside) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...inside);
  return node;
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const reading = document.createElement('canvas').getContext('2d'); // to measure names with
let made = 0; // pictures so far: each has a gradient of its own

/** A name in one line or two, as even as its words allow. */
function broken(name) {
  const words = name.split(' ');
  if (name.length <= 13 || words.length < 2) return [name];
  const longest = (lines) => Math.max(...lines.map((line) => line.length));
  return words
    .slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
    .reduce((best, lines) => (longest(lines) < longest(best) ? lines : best));
}

const pause = () =>
  new Promise((go) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      go();
    };
    port2.postMessage(0);
  });
/** After the page has shown what just changed. */
const painted = () => new Promise((go) => requestAnimationFrame(() => pause().then(go)));

let queue = Promise.resolve();
/** Runs long work in its turn and in pieces. Gives { value, took }: what came of it and its milliseconds; or nothing in it, once it is no longer wanted. */
function inTurn(make, wanted) {
  const mine = queue.then(async () => {
    const work = make();
    let took = 0;
    while (wanted()) {
      const from = performance.now();
      let step = work.next();
      while (!step.done && performance.now() - from < PIECE) step = work.next();
      took += performance.now() - from;
      if (step.done) return { value: step.value, took };
      await pause();
    }
    work.return();
    return {};
  });
  queue = mine.catch(() => {}); // a fault is its own picture's: the next one is drawn all the same
  return mine;
}

/** A movement of so many milliseconds, after a wait. each(t), from 0 to 1, draws it; false ends it. */
const run = (ms, each, wait = 0) =>
  new Promise((over, fault) => {
    const from = performance.now() + wait;
    const next = (now) => {
      const t = Math.min(1, Math.max(0, now - from) / ms);
      try {
        if (each(ease(t)) === false || t === 1) over();
        else requestAnimationFrame(next);
      } catch (err) {
        fault(err);
      }
    };
    requestAnimationFrame(next);
  });

function paint(canvas, { W, H, rgba }) {
  if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength), W, H), 0, 0);
}

/**
 * given: the picture, as the lesson has it. style(): how the page looks now: { dark, text: how much larger than usual its
 * text is, family: its font, loaded: whether that font is there }. onNames(): the names that belong under it may have
 * changed (key). onFault(error): it can't be drawn, and from then on it does nothing.
 */
export function scenePicture(given, { style, onNames = () => {}, onFault = () => {} }) {
  const m = model(given);
  const id = `scene-fade-${++made}`;
  const ground = svg('svg');
  const solid = el('canvas', '');
  const page = el('canvas', '');
  const prints = { solid: svg('svg', { class: 'scene-prints' }), page: svg('svg', { class: 'scene-prints' }) }; // the words on the parts themselves
  const sheet = el('div', 'scene-sheet', page, prints.page);
  const marks = svg('svg', { class: 'scene-marks' });
  const tags = [el('span', 'scene-tag', 'Textbook'), el('span', 'scene-tag', '3D')];
  const grip = el('span', 'scene-grip', svg('svg', { viewBox: '0 0 20 14', width: 20, height: 14 }, svg('path', { d: 'M6 2L1 7l5 5M14 2l5 5-5 5' })));
  const line = el('div', 'scene-line', tags[0], grip, tags[1]);
  // The line for the keyboard and for a screen reader. A hand takes the line itself, and the drawing says nothing aloud.
  const range = Object.assign(el('input', 'scene-range'), { type: 'range', min: 0, max: 100, step: 1, disabled: true });
  range.setAttribute('aria-label', 'Line between the textbook page and 3D');
  for (const drawn of [ground, solid, prints.solid, sheet, marks, line]) drawn.setAttribute('aria-hidden', 'true');
  const node = el('div', 'scene', ground, solid, prints.solid, sheet, marks, line, range);
  node.dataset.open = false;

  let l = null; // the size, the eye and the places of the names
  let now = {}; // the page's look, when it was last given its size
  let look = null; // the colours of the sheet
  let n = 0; // the stage it shows
  let open = false; // the line has been let in: names instead of letters, and what is new is lit
  let x = 0; // where the line is, in pixels, and as a share of the width: null while it rests just left of the thing
  let share = 1;
  let taken = false; // the student has moved it: from then on it moves only by hand
  let near = false; // the picture is in view, or nearly
  let due = false; // it has changed since it was last drawn
  let round = 0; // goes up when what is being drawn is no longer wanted
  let trip = 0; // and when the line is no longer to move by itself
  let failed = false;
  let begun;
  const first = new Promise((go) => (begun = go)); // a first drawing in 3D is there

  function fail(err) {
    if (failed) return;
    failed = true;
    round++;
    begun();
    onFault(err);
  }
  /** Something the picture does, until its first fault: then it does nothing more. */
  const guarded = (work) => async (...told) => {
    if (failed) return;
    try {
      await work(...told);
    } catch (err) {
      fail(err);
    }
  };

  const rest = () => Math.max(26, l.v.px(l.v.edge[0], 0)[0] - 14);
  const letters = () => !open || l.small;
  const lit = () => open && n > 0;
  const dots = () => Math.min(2, Math.max(1, devicePixelRatio)); // for each pixel of a sharp drawing

  /** The names, or their letters, with their lines: they stay where they are on both sides of the line. */
  function name() {
    const pieces = m.at(n);
    const list = l.names.flatMap((q) => {
      const tip = q.tips[n];
      if (!tip) return [];
      const [a, b] = q.end;
      const way = q.side ? 1 : -1;
      const shines = lit() && pieces.some((g) => g.id === q.id && g.lit);
      const lead = (to, on) => {
        const d = `M${a} ${b}h${-9 * way}L${to[0]} ${to[1]}`;
        return svg('g', on ? { 'data-on': on } : {}, svg('path', { d, class: 'under' }), svg('path', { d, class: 'lead' }), svg('circle', { cx: to[0], cy: to[1], r: 2.7, class: 'tip' }));
      };
      const both = tip.page && tip.solid && tip.page[0] === tip.solid[0] && tip.page[1] === tip.solid[1];
      const leads = both ? [lead(tip.page)] : ['page', 'solid'].filter((side) => tip[side]).map((side) => lead(tip[side], side));
      return [svg('g', { class: 'mark', 'data-lit': shines, 'data-at': (tip.page ?? tip.solid)[0] }, ...leads, ...(letters() ? ringed(q, a + 12 * way, b) : written(q, a, b, way, shines)))];
    });
    const arrows = pieces
      .filter((g) => g.shape === 'arrow' && !g.hidden)
      .flatMap((g) => {
        const { line: d, head } = arrow(g, l.v);
        return [svg('path', { d, class: 'run under' }), svg('path', { d: head, class: 'head under' }), svg('path', { d, class: 'run' }), svg('path', { d: head, class: 'head' })];
      });
    marks.replaceChildren(...arrows, ...list);
    for (const side of ['page', 'solid']) prints[side].replaceChildren(...l.words[n].filter((w) => w[side]).map((w) => svg('text', { x: w[side][0], y: w[side][1], 'font-size': w[side][2] }, w.text)));
    follow();
    onNames();
  }
  /** A letter in its ring. Larger text grows as far as the rings don't touch. */
  const ringed = (q, cx, cy) => [svg('circle', { cx, cy, r: Math.min(11.5 * now.text, 13.5), class: 'ring' }), svg('text', { x: cx, y: cy, class: 'letter', 'font-size': Math.min(TYPE.size * now.text, 17) }, q.letter)];
  function written(q, a, b, way, shines) {
    const lines = broken(q.name);
    const row = TYPE.row * now.text;
    const wide = l.wide.get(q.id);
    const words = lines.map((t, i) => svg('text', { x: a + 5 * way, y: b + (i - (lines.length - 1) / 2) * row, class: way > 0 ? 'name' : 'name end' }, t));
    return shines ? [svg('rect', { x: way > 0 ? a + 1 : a - wide - 1, y: b - 3 - (lines.length * row) / 2, width: wide, height: lines.length * row + 6, rx: 4, class: 'now' }), ...words] : words;
  }

  /** What hangs on where the line is. */
  function follow() {
    node.style.setProperty('--scene-x', `${x}px`);
    for (const g of marks.querySelectorAll('.mark')) g.dataset.side = Number(g.dataset.at) < x ? 'page' : 'solid';
    const flat = Math.round((x / l.W) * 100);
    range.value = flat;
    range.setAttribute('aria-valuetext', flat <= 2 ? 'All 3D' : flat >= 98 ? 'All textbook' : `${flat}% textbook, ${100 - flat}% 3D`);
    tags[0].hidden = open && x < l.tags[0] + 26;
    tags[1].hidden = !open || l.W - x < l.tags[1] + 26;
  }
  function put(to) {
    x = Math.min(l.W, Math.max(0, to));
    share = x / l.W;
    follow();
  }
  function settle() {
    put(rest());
    share = null;
  }

  /** The size is known at once from the width, so nothing jumps when the drawing comes. */
  function size(W) {
    now = style();
    look = LOOKS[now.dark ? 'dark' : 'light'];
    const measure = (words) => {
      reading.font = `${TYPE.weight} ${TYPE.size}px ${now.family}`;
      const lines = broken(words);
      return { wide: Math.max(...lines.map((t) => reading.measureText(t).width)) * now.text + 8, lines: lines.length };
    };
    l = { ...frame(m, W, measure, now.text), tags: tags.map((tag) => measure(tag.textContent).wide + 8) };
    for (const [key, value] of Object.entries({ paper: look.paper, ink: look.ink, under: look.under, edge: INK, now: NOW })) node.style.setProperty(`--scene-${key}`, value);
    for (const [key, value] of Object.entries(OVER)) node.style.setProperty(`--scene-${key}`, `${value}px`);
    Object.assign(node.style, { height: `${l.H}px`, fontWeight: TYPE.weight, fontSize: `${TYPE.size * now.text}px`, lineHeight: TYPE.high });
    for (const s of [ground, prints.solid, prints.page, marks]) s.setAttribute('viewBox', `0 0 ${l.W} ${l.H}`);
    const [from, to] = horizon(l.v);
    const fade = svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: from, y2: to }, svg('stop', { offset: 0, 'stop-color': look.paper }), svg('stop', { offset: 1, 'stop-color': look.paper, 'stop-opacity': 0 }));
    ground.replaceChildren(fade, svg('path', { d: squares(l.v), stroke: look.rule, fill: 'none' }), svg('rect', { y: from - 2, width: l.W, height: Math.max(0, to - from), fill: `url(#${id})` }));
    for (const names of [marks, prints.solid, prints.page]) names.replaceChildren(); // they stood at the old size
    if (share === null) settle();
    else put(share * l.W);
    due = true;
    if (near) draw();
  }

  const drawn = (pieces, k, quick) => drawing(pieces, scaled(l.v, k), { look, lit: lit(), quick });
  const printed = (pieces, k) => printing(pieces, scaled(l.v, k), { look, lit: lit() });
  /** Draws what there is to see now. Over when a rough drawing is there; a sharp one follows by itself. */
  const draw = guarded(async () => {
    const mine = ++round;
    const to = l;
    const wanted = () => mine === round && near;
    due = false;
    delete node.dataset.sharp;
    const inPieces = async (make) => {
      const done = await inTurn(make, wanted);
      if (mine === round && !near) due = true; // the student has gone on: it is drawn when they are back
      return wanted() ? done : {};
    };
    // Where the names go is the same at every stage: it is worked out once for each size.
    await inPieces(function* () {
      if (!to.names) Object.assign(to, yield* placing(m, to));
    });
    if (!wanted()) return;
    delete node.dataset.moving;
    name();
    const pieces = m.at(n);
    const flat = await inPieces(() => printed(pieces, dots()));
    if (flat.value) paint(page, flat.value);
    const rough = await inPieces(() => drawn(pieces, 1, true));
    if (!rough.value) return;
    paint(solid, rough.value);
    begun();
    sharpen(inPieces, pieces, n);
  });
  const sharpen = guarded(async (inPieces, pieces, stage) => {
    const { value } = await inPieces(() => drawn(pieces, dots(), false));
    if (!value) return;
    paint(solid, value);
    node.dataset.sharp = stage;
  });
  /** The movement from one stage to the one beside it, each frame drawn at once. The first is drawn in pieces, to see how long one takes. */
  async function move(from, to, wanted) {
    const at = (t) => m.at(Math.max(from, to), to < from ? 1 - t : t);
    const { value, took } = await inTurn(() => drawn(at(0), 1, true), wanted);
    if (!value || took > SLOW) return;
    await run(STEP, (t) => {
      if (!wanted()) return false;
      const pieces = at(t);
      paint(solid, whole(drawn(pieces, 1, true)));
      if (x > rest() + 1) paint(page, whole(printed(pieces, 1)));
    });
  }

  /** The line is let in: from here on it can be moved. */
  function letIn() {
    open = true;
    node.dataset.open = true;
    range.disabled = false;
  }
  let hand = null; // the finger or the mouse that holds the line
  line.addEventListener('pointerdown', (e) => {
    hand = { id: e.pointerId, from: e.clientX, x, moved: false };
    line.setPointerCapture(e.pointerId);
  });
  line.addEventListener('pointermove', (e) => {
    if (hand?.id !== e.pointerId || (!hand.moved && Math.abs(e.clientX - hand.from) < HELD)) return;
    hand.moved = taken = true;
    put(hand.x + e.clientX - hand.from);
  });
  for (const over of ['pointerup', 'pointercancel']) line.addEventListener(over, () => (hand = null));
  range.addEventListener('input', () => {
    taken = true;
    put((range.value / 100) * l.W);
  });
  solid.addEventListener('contextrestored', () => draw());

  // Its size goes by the width it gets, and it is drawn once it comes near the view.
  const fit = guarded(() => {
    const W = node.clientWidth;
    if (W && W !== l?.W) size(W);
  });
  const watch = guarded((entries) => {
    near = entries.at(-1).isIntersecting;
    if (near && due) draw();
  });
  new ResizeObserver(fit).observe(node);
  new IntersectionObserver(watch, { rootMargin: AHEAD }).observe(node);

  return {
    node,
    model: m,
    size,
    draw,
    /** The same again, once the page has another look. */
    repaint: guarded(() => {
      const next = style();
      if (l && Object.keys(next).some((key) => next[key] !== now[key])) size(l.W);
    }),
    /** The line crosses once and rests just left of the thing. */
    enter: guarded(async () => {
      letIn();
      const mine = ++trip;
      await first;
      if (failed || mine !== trip) return;
      if (l.names) name(); // else it is being drawn for another width or look, and they come with that
      if (!calm()) await run(CROSS, (t) => !taken && mine === trip && put(l.W + (rest() - l.W) * t), WAIT);
      if (!taken && mine === trip) settle();
    }),
    /** To a stage, forwards or back; over when the movement is. The line stays where it is. */
    show: guarded(async (to) => {
      const was = n;
      const mine = ++round;
      n = to;
      node.dataset.moving = true;
      onNames();
      await painted();
      if (!calm() && Math.abs(to - was) === 1) await move(was, to, () => mine === round);
      if (mine === round) await draw();
    }),
    /** To a stage at once, with the line in its place: for a card that is left half-way. */
    jump: guarded((to) => {
      trip++;
      n = to;
      letIn();
      begun();
      if (!taken) share = null;
      if (!l) return;
      if (!taken) settle();
      due = true;
      if (near) draw();
    }),
    get stage() {
      return n;
    },
    get failed() {
      return failed;
    },
    /** The names of a small picture, each with its letter, for a list under it: those of the parts that are there now. */
    key: () => (l?.small && l.names ? l.names.filter((q) => q.tips[n]).map((q) => [q.letter, q.name]) : []),
  };
}
