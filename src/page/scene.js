// A picture in 3D in a lesson. The flat page, as a textbook prints it, lies as a sheet over the finished drawing in 3D, and
// the line is the sheet's edge: moving it draws nothing. A press on a part goes near it: the drawing is moved and enlarged,
// and drawn again for that place meanwhile. Drawing is done in short pieces, one picture after another, so that a press never
// waits for it. What a picture shows is worked out in src/scene/; the question round it is in lesson.js.
import { drawing, printing, rgb as channels, whole } from '../scene/draw.js';
import { INK, LOOKS, NOW, OVER, TYPE } from '../scene/look.js';
import { inked, model } from '../scene/model.js';
import { CELL, frame, placing } from '../scene/names.js';
import { BEND, itself, nearby, pressed, stand, survey } from '../scene/near.js';
import { arrow, horizon, squares } from '../scene/paper.js';
import { mix } from '../scene/shape.js';
import { scaled } from '../scene/view.js';

const PIECE = 8; // the page can answer a press after this many milliseconds of drawing
const WAIT = 600; // before the line starts to cross, and how long it takes: as on the website
const CROSS = 1600;
const STEP = 700; // from one stage to the next
const SLOW = 50; // where a frame of that takes longer than this, the next stage is there at once
const GO = 700; // to a part, on to another, and back
const QUICK = 260; // back, when a step waits for it
const FADE = 200; // of a drawing from near, in or out
const TWICE = 300; // two presses within so many milliseconds, and no further apart than this many pixels, are one: a double tap
const BESIDE = 24;
const HELD = 5; // a hand that moved less, in pixels, has pressed; one that moved more has moved the line, or the page
const REACH = { mouse: 2, touch: 5 }; // how many cells beside a part a press on it can be
const EDGE = 0.07; // how much of the height stays free round a part from near
const AHEAD = '400px'; // how far from the view a picture is drawn already
const SQUARE = 28; // of the paper, in pixels
const WHOLE = { x: 0, y: 0, times: 1 }; // where one sees the whole picture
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
const button = (className, id, ...inside) => {
  const node = Object.assign(el('button', className, ...inside), { type: 'button' });
  node.dataset.id = id;
  return node;
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const reading = document.createElement('canvas').getContext('2d'); // to measure names with
let made = 0; // sheets of squared paper so far: each fades out in a gradient of its own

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

/** Runs long work in pieces. Gives { value, took }: what came of it and its milliseconds; or nothing in it, once it is no longer wanted. */
async function inPieces(make, wanted) {
  if (!wanted()) return {}; // then what it would be made from can be gone too: the picture has another size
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
}
let queue = Promise.resolve();
/** The same in its turn, after what the other pictures are drawing. */
function inTurn(make, wanted) {
  const mine = queue.then(() => inPieces(make, wanted));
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

// ---- Places: { x, y, times }, the corner of what one sees of the picture, in its pixels, and how many times larger it is.
/** What was drawn for the place `base`, moved and enlarged so that one sees it from another. */
const seenFrom = (to, base) => `translate(${(base.x - to.x) * to.times}px, ${(base.y - to.y) * to.times}px) scale(${to.times / base.times})`;
/** A place on the way from one to another. Things grow by the same share in each moment, as when one walks up to them. */
function between(a, b, t) {
  const times = a.times * (b.times / a.times) ** t;
  const u = Math.abs(b.times - a.times) < 0.01 ? t : (times - a.times) / (b.times - a.times);
  const [x, y] = ['x', 'y'].map((k) => mix(a[k] * a.times, b[k] * b.times, u) / times);
  return { x, y, times };
}

/**
 * given: the picture, as the lesson has it. style(): how the page looks now: { dark, text: how much larger than usual its
 * text is, family: its font, loaded: whether that font is there }. onNear(part): the student has gone near a part, or, with
 * null, back. onFault(error): it can't be drawn, and from then on it does nothing.
 */
export function scenePicture(given, { style, onNear = () => {}, onFault = () => {} }) {
  const m = model(given);
  let fine = null; // the same with more points on its curves, for the drawings from near
  const ground = svg('svg');
  const solid = el('canvas', '');
  const page = el('canvas', '');
  const prints = { solid: svg('svg', { class: 'scene-prints' }), page: svg('svg', { class: 'scene-prints' }) }; // the words on the parts themselves
  const arrows = svg('svg');
  const behind = el('div', 'scene-world', ground, solid, prints.solid);
  const printed = el('div', 'scene-world', page, prints.page);
  const flat = el('div', 'scene-flat', printed); // it stays where it is while the sheet's edge moves
  const sheet = el('div', 'scene-sheet', flat);
  const over = el('div', 'scene-world', arrows);
  const veil = el('canvas', 'scene-veil'); // lies over all but the part a hand points at
  const marks = svg('svg', { class: 'scene-marks' });
  const back = button('btn compact scene-back', '', svg('svg', { viewBox: '0 0 16 16', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: 'M10 3.5L5.5 8l4.5 4.5' })), 'Whole picture');
  const names = el('div', 'scene-names');
  const slip = el('p', 'scene-slip'); // what the part is that one has gone near
  const tags = [el('span', 'scene-tag', 'Textbook'), el('span', 'scene-tag', '3D')];
  const grip = el('span', 'scene-grip', svg('svg', { viewBox: '0 0 20 14', width: 20, height: 14 }, svg('path', { d: 'M6 2L1 7l5 5M14 2l5 5-5 5' })));
  const line = el('div', 'scene-line', tags[0], grip, tags[1]);
  // The line for the keyboard and for a screen reader. A hand takes the line itself, and the drawing says nothing aloud.
  const range = Object.assign(el('input', 'scene-range'), { type: 'range', min: 0, max: 100, step: 1, disabled: true });
  range.setAttribute('aria-label', 'Line between the textbook page and 3D');
  for (const drawn of [behind, sheet, over, veil, marks, line]) drawn.setAttribute('aria-hidden', 'true');
  const node = el('div', 'scene', behind, sheet, over, veil, marks, back, slip, names, line, range);
  const list = el('div', 'scene-list'); // for under a small picture: the names it has no room for, each with its letter
  node.dataset.open = false;
  back.hidden = slip.hidden = true;
  names.inert = list.inert = true; // no part can be pressed yet

  let l = null; // the size and the eye; once they are placed the names too, and stage: the one that the names there are for
  let now = {}; // the page's look, when it was last given its size
  let look = null; // the colours of the sheet
  let n = 0; // the stage it shows
  let goal = 0; // the one it is asked for: it may first have to go back from a part
  let open = false; // the line has been let in: names instead of letters, and what is new is lit
  let woken = false; // a press on a part goes near it
  let x = 0; // where the line is, in pixels
  let share = 1; // and as a share of the width where it belongs: null for just left of the thing
  let taken = false; // the student has moved it: from then on it moves only by hand
  let near = null; // the part one is near: { p, g } as in near.js, spot: the place on it that was pressed, size: what l was then, and what nearby() gave
  let left = null; // the id of the name the keyboard went near by
  let drawn = {}; // whose each dot is, in what is drawn: page, solid, near
  let inView = false; // or nearly
  let due = false; // it has changed since it was last drawn
  let round = 0; // goes up when what is being drawn of the whole picture is no longer wanted
  let drew = 0; // what it was when draw() last began: while the two are the same, the whole picture is there or on its way
  let visits = 0; // when what is being drawn from near is not
  let trip = 0; // and when the line is no longer to move by itself
  let failed = false;
  let begun;
  const first = new Promise((go) => (begun = go)); // a first drawing in 3D is there

  function fail(err) {
    if (failed) return;
    failed = true;
    near = null;
    round++;
    visits++;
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

  const letters = () => !open || l.small;
  const lit = () => open && n > 0;
  const dots = () => Math.min(2, Math.max(1, devicePixelRatio)); // for each pixel of a sharp drawing

  // ---- The names
  const measure = (words) => {
    reading.font = `${TYPE.weight} ${TYPE.size}px ${now.family}`;
    const lines = broken(words);
    return { wide: Math.max(...lines.map((t) => reading.measureText(t).width)) * now.text + 8, lines: lines.length };
  };
  /** How large a name is on its scrap of paper, near. */
  const scrap = (p) => {
    const { wide, lines } = measure(p.name ?? p.small);
    return { wide: wide + 10, high: lines * TYPE.row * now.text + 8 };
  };
  /** The line of a name, from its end, straight on (way: 1 to the left, -1 to the right, 0 not at all) and then to a dot on the part. */
  function lead([a, b], way, to, on) {
    const d = `M${a} ${b}h${-BEND * way}L${to[0]} ${to[1]}`;
    return svg('g', on ? { 'data-on': on } : {}, svg('path', { d, class: 'under' }), svg('path', { d, class: 'lead' }), svg('circle', { cx: to[0], cy: to[1], r: 2.7, class: 'tip' }));
  }
  /** A letter in its ring. Larger text grows as far as the rings don't touch. */
  const ringed = (q, cx, cy) => [svg('circle', { cx, cy, r: Math.min(11.5 * now.text, 13.5), class: 'ring' }), svg('text', { x: cx, y: cy, class: 'letter', 'font-size': Math.min(TYPE.size * now.text, 17) }, q.letter)];
  /** A name as a button. Its near end is at a, and its middle at the height b. */
  function label({ id, name, side, end: [a, b] }, className = 'scene-name') {
    const it = button(side ? className : `${className} left`, id, broken(name).join('\n'));
    Object.assign(it.style, { top: `${b}px`, [side ? 'left' : 'right']: `${side ? a : l.W - a}px` });
    return it;
  }
  /** Puts new buttons in the place of the old ones. The one the keyboard is on keeps it. */
  function fill(box, buttons) {
    const id = box.contains(document.activeElement) && document.activeElement.dataset.id;
    box.replaceChildren(...buttons);
    if (id) buttons.find((it) => it.dataset.id === id)?.focus({ preventScroll: true });
  }
  const here = () => (l.names ?? []).filter((q) => q.tips[n]);
  const shines = (q) => lit() && m.at(n).some((g) => g.id === q.id && g.lit);
  function listNames() {
    const entry = (q) => {
      const it = button('part', q.id, q.name);
      Object.assign(it.dataset, { letter: q.letter, lit: shines(q) });
      return it;
    };
    fill(list, open && l.small ? here().map(entry) : []);
  }
  /** The names, or their letters, with their lines: they stay where they are on both sides of the line. A part that shows
   *  on one side only has its name only there. */
  function name() {
    const all = here();
    const inOrder = [...all].sort((a, b) => a.side - b.side || a.end[1] - b.end[1]);
    const told = (it, q) => {
      const { page: p, solid: s } = q.tips[n];
      Object.assign(it.dataset, { id: q.id, lit: shines(q), at: (p ?? s)[0] });
      if (!p || !s) it.dataset.only = p ? 'page' : 'solid';
      return it;
    };
    marks.replaceChildren(
      ...all.map((q) => {
        const { page: p, solid: s } = q.tips[n];
        const way = q.side ? 1 : -1;
        const both = p && s && p[0] === s[0] && p[1] === s[1];
        const leads = both ? [lead(q.end, way, p)] : [p && lead(q.end, way, p, 'page'), s && lead(q.end, way, s, 'solid')].filter(Boolean);
        return told(svg('g', { class: 'mark' }, ...leads, ...(letters() ? ringed(q, q.end[0] + 12 * way, q.end[1]) : [])), q);
      }),
    );
    fill(names, letters() ? [] : inOrder.map((q) => told(label(q), q)));
    listNames();
    arrows.replaceChildren(...drawArrows(l.v));
    for (const side of ['page', 'solid']) prints[side].replaceChildren(...drawPrints(side, WHOLE));
    follow();
  }
  const drawArrows = (v) =>
    m
      .at(n)
      .filter((g) => inked(g) && !g.hidden)
      .flatMap((g) => {
        const { line: d, head } = arrow(g, v);
        return [svg('path', { d, class: 'run under' }), svg('path', { d: head, class: 'head under' }), svg('path', { d, class: 'run' }), svg('path', { d: head, class: 'head' })];
      });
  const drawPrints = (side, { x: x0, y: y0, times }) => l.words[n].filter((w) => w[side]).map(({ text, [side]: [a, b, size] }) => svg('text', { x: (a - x0) * times, y: (b - y0) * times, 'font-size': size * times }, text));

  // ---- The line
  const rest = () => Math.max(26, l.v.px(l.v.edge[0], 0)[0] - 14);
  /** Where it belongs. Near a part it is out of the picture meanwhile. */
  const home = () => (share === null ? rest() : share * l.W);
  function put(to) {
    x = to;
    follow();
  }
  function pull(to) {
    share = Math.min(1, Math.max(0, to / l.W));
    put(home());
  }
  function settle() {
    share = null;
    put(home());
  }
  /** What hangs on where the line is. */
  function follow() {
    node.style.setProperty('--scene-x', `${x}px`);
    if (near) return;
    for (const it of [...marks.children, ...names.children]) it.dataset.side = Number(it.dataset.at) < x ? 'page' : 'solid';
    const paper = Math.round((x / l.W) * 100);
    range.value = paper;
    range.setAttribute('aria-valuetext', paper <= 2 ? 'All 3D' : paper >= 98 ? 'All textbook' : `${paper}% textbook, ${100 - paper}% 3D`);
    tags[0].hidden = open && x < l.tags[0] + 26;
    tags[1].hidden = !open || l.W - x < l.tags[1] + 26;
  }

  // ---- Size and drawing
  /** The squared paper under the picture, as one sees it in a view. It fades out into the distance. */
  function lay(ground, v, square) {
    const [from, to] = horizon(v);
    const id = `scene-fade-${++made}`;
    const fade = svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: from, y2: to }, svg('stop', { offset: 0, 'stop-color': look.paper }), svg('stop', { offset: 1, 'stop-color': look.paper, 'stop-opacity': 0 }));
    ground.replaceChildren(fade, svg('path', { d: squares(v, square), stroke: look.rule, fill: 'none' }), svg('rect', { y: from - 2, width: l.W, height: Math.max(0, to - from), fill: `url(#${id})` }));
  }
  const box = () => ({ viewBox: `0 0 ${l.W} ${l.H}` });
  /** The size is known at once from the width, so nothing jumps when the drawing comes. */
  function size(W) {
    point(null); // what a hand rests on may lie elsewhere now,
    drawn = {}; // and nothing can be pointed at before it is drawn again
    now = style();
    look = LOOKS[now.dark ? 'dark' : 'light'];
    l = { ...frame(m, W, measure, now.text), tags: tags.map((tag) => measure(tag.textContent).wide + 8), far: [] };
    const colours = Object.entries({ paper: look.paper, ink: look.ink, under: look.under, edge: INK, now: NOW });
    for (const it of [node, list]) for (const [key, value] of colours) it.style.setProperty(`--scene-${key}`, value);
    for (const [key, value] of Object.entries(OVER)) node.style.setProperty(`--scene-${key}`, `${value}px`);
    Object.assign(node.style, { height: `${l.H}px`, fontWeight: TYPE.weight, fontSize: `${TYPE.size * now.text}px`, lineHeight: `${TYPE.row * now.text}px` });
    node.classList.toggle('small', l.small);
    for (const s of [ground, prints.solid, prints.page, arrows, marks]) for (const [key, value] of Object.entries(box())) s.setAttribute(key, value);
    lay(ground, l.v, SQUARE);
    for (const old of [prints.solid, prints.page, arrows]) old.replaceChildren(); // they stood at the old size
    node.dataset.moving = true; // and so did the names: they show again once they have their places
    if (near) visits++; // what is being drawn from there has the old size
    else put(home());
    due = true;
    if (inView) draw();
  }

  const drawing3D = (pieces, k, quick) => drawing(pieces, scaled(l.v, k), { look, lit: lit(), quick });
  const drawingPage = (pieces, k) => printing(pieces, scaled(l.v, k), { look, lit: lit() });
  /** Draws what there is to see now. Over when a rough drawing is there; a sharp one follows by itself. */
  const draw = guarded(async () => {
    const mine = (drew = ++round);
    const to = l;
    const wanted = () => mine === round && inView;
    due = false;
    delete node.dataset.sharp;
    const make = async (work) => {
      const done = await inTurn(work, wanted);
      if (mine === round && !inView) due = true; // the student has gone on: it is drawn when they are back
      return wanted() ? done : {};
    };
    // Where the names go is the same at every stage: it is worked out once for each size.
    await make(function* () {
      if (!to.names) Object.assign(to, yield* placing(m, to));
    });
    if (!wanted()) return;
    l.stage = n;
    if (near) {
      if (near.size !== l) await visit(near, 0);
    } else {
      if (passed() === 1) delete node.dataset.moving; // else the way back does that, once it is over
      name();
    }
    const pieces = m.at(n);
    const flatPage = await make(() => drawingPage(pieces, dots()));
    if (flatPage.value) show2D(flatPage.value);
    const rough = await make(() => drawing3D(pieces, 1, true));
    if (!rough.value) return;
    show3D(rough.value);
    begun();
    sharpen(make, pieces, n);
  });
  const sharpen = guarded(async (make, pieces, stage) => {
    const { value } = await make(() => drawing3D(pieces, dots(), false));
    if (!value) return;
    show3D(value);
    far(); // looked up now, so that no press has to wait for it
    node.dataset.sharp = stage;
  });
  const show2D = (value) => {
    paint(page, value);
    drawn.page = value;
  };
  const show3D = (value) => {
    paint(solid, value);
    drawn.solid = value;
  };
  /** The movement from one stage to the one beside it, each frame drawn at once. The first is drawn in pieces, to see how long one takes. */
  async function move(from, to, wanted) {
    const at = (t) => m.at(Math.max(from, to), to < from ? 1 - t : t);
    const { value, took } = await inTurn(() => drawing3D(at(0), 1, true), wanted);
    if (!value || took > SLOW) return;
    await run(STEP, (t) => {
      if (!wanted()) return false;
      const pieces = at(t);
      paint(solid, whole(drawing3D(pieces, 1, true)));
      if (x > rest() + 1) paint(page, whole(drawingPage(pieces, 1)));
    });
  }

  // ---- Near a part: a piece of the same picture, larger
  const layers = [behind, printed, over].map((it) => ({ it, base: WHOLE })); // what is moved and enlarged, and the place it was drawn from
  // The way from one place to another, and that of the line meanwhile. The browser moves it all by itself, whatever is being drawn.
  let way = { from: WHOLE, to: WHOLE, line: [0, 0], ms: 0, since: 0 };
  let glides = []; // what moves on it
  const passed = () => (way.ms ? ease(Math.min(1, (document.timeline.currentTime - way.since) / way.ms)) : 1);
  /** Moves something along it. at(t): how it is transformed a share t of the way. */
  function along(it, at) {
    const glide = it.animate(Array.from({ length: 25 }, (_, i) => ({ transform: at(ease(i / 24)) })), way.ms);
    glide.startTime = way.since;
    glides.push(glide);
    return glide.finished;
  }
  /** Takes a layer along on the way there is. */
  function join({ it, base }) {
    it.style.transform = seenFrom(way.to, base);
    return passed() < 1 && along(it, (t) => seenFrom(between(way.from, way.to, t), base));
  }
  /** To another place, with the line to another place too; over when they are there. */
  function go(to, ms, till) {
    const t = passed();
    way = { from: between(way.from, way.to, t), to, line: [t < 1 ? mix(...way.line, t) : x, till], ms: calm() ? 0 : ms, since: document.timeline.currentTime };
    for (const glide of glides.splice(0)) glide.cancel();
    put(till);
    const all = layers.map(join);
    if (way.ms) for (const [it, at] of [[sheet, (q) => q - l.W], [flat, (q) => l.W - q], [line, (q) => q]]) all.push(along(it, (k) => `translateX(${at(mix(...way.line, k))}px)`));
    return Promise.all(all).catch(() => {}); // called off: they are on another way already
  }
  /** The drawing from near, over the enlarged one. It comes in while that still moves. */
  function lift({ to, v }, value) {
    const canvas = el('canvas', '');
    const desk = svg('svg', box());
    lay(desk, v, SQUARE * to.times);
    paint(canvas, value);
    canvas.addEventListener('contextrestored', () => paint(canvas, value));
    const it = el('div', 'scene-world scene-close', desk, canvas, svg('svg', { ...box(), class: 'scene-prints' }, ...drawPrints('solid', to), ...drawArrows(v)));
    it.setAttribute('aria-hidden', 'true');
    veil.before(it);
    layers.push({ it, base: to });
    join(layers.at(-1));
    if (!calm()) it.animate({ opacity: [0, 1] }, FADE);
  }
  /** Takes the drawings from near away again, all of them or all but the last. */
  function drop(keep = 0) {
    for (const { it } of layers.splice(3, layers.length - 3 - keep)) {
      const gone = () => it.remove();
      if (calm()) gone();
      else it.animate({ opacity: [1, 0] }, { duration: FADE, fill: 'forwards' }).finished.then(gone, gone);
    }
  }
  const boxOf = (it) => [it.offsetLeft, it.offsetTop, it.offsetLeft + it.offsetWidth, it.offsetTop + it.offsetHeight];
  /** What is where in the whole picture. */
  const far = () => (l.far[n] ??= survey(m, n, l.seen[n]));

  /** Goes near a part. A place on it that was pressed stays in view. ms: 0 to stand there again, once the picture has another size. */
  const visit = guarded(async ({ p, g, spot }, ms = GO) => {
    const mine = ++visits;
    const wanted = () => mine === visits;
    const at = document.activeElement;
    const byName = [names, list, back].some((it) => it.contains(at));
    if (!near) left = byName ? at.dataset.id : null;
    point(null);
    slip.replaceChildren(el('b', '', p.name ?? p.small), p.about ? ` ${p.about}` : '');
    back.hidden = slip.hidden = false;
    node.dataset.near = node.dataset.moving = true;
    if (ms) {
      if (node.dataset.sharp !== String(n)) round++; // the whole picture can wait: it is finished once this one is there
      if (byName) back.focus({ preventScroll: true });
    }
    for (const it of list.children) it.setAttribute('aria-current', it.dataset.id === p.id);
    // The part gets the room beside the slip or above it, where it is larger. On a small picture the slip takes the whole foot.
    const [foot, exit] = [boxOf(slip), boxOf(back)];
    const edge = EDGE * l.H;
    const above = [edge, l.small ? edge : exit[3], l.W - edge, foot[1] - edge];
    const beside = [Math.max(foot[2], exit[2]) + edge, edge, l.W - edge, l.H - edge];
    const to = stand(m, n, { p, g }, far(), l.v, l.small ? [above] : [beside, above], spot && l.v.px(...spot));
    near = { p, g, spot, to, size: l };
    drawn.near = null;
    if (!ms) for (const it of layers.slice(3)) it.base = to; // what is there still fills the box, until the new drawing is
    const arrived = go(to, ms, 0);
    if (ms) {
      drop();
      onNear(p);
    }
    await painted();
    const { value } = await inPieces(() => nearby(m, n, near, to, { far: far(), view: l.v, slip: foot, back: exit, sizes: scrap }), wanted);
    if (!value) return;
    Object.assign(near, value);
    const sharp = guarded(async () => {
      fine ??= model(given, 4);
      const done = await inPieces(() => drawing(fine.at(n), scaled(value.v, dots()), { look, lit: lit() }), wanted);
      if (!done.value) return;
      drawn.near = done.value;
      lift(near, done.value);
      drop(1);
    })();
    await arrived;
    if (!wanted()) return;
    // The names come when nothing moves any more: those of what else is in view, and small ones that only show here.
    const { names: inSight, from, tip } = value;
    marks.replaceChildren(...inSight.map((q) => svg('g', { class: 'mark', 'data-id': q.id }, lead(q.end, q.side ? 1 : -1, q.tip))), ...(tip ? [svg('g', { class: 'mark' }, lead(from, from[1] === foot[1] ? 0 : -1, tip))] : []));
    fill(names, inSight.sort((a, b) => a.end[1] - b.end[1]).map((q) => label(q, 'scene-name scrap')));
    delete node.dataset.moving;
    await sharp;
    if (!wanted()) return;
    node.dataset.near = 'sharp';
    if (drew !== round) draw();
  });
  /** Back to the whole picture; over when it is there. The keyboard goes back to the name it left. Who is on the way back
   *  already is there sooner where a step waits for it. */
  const leave = guarded(async (ms = GO) => {
    if (!near && passed() === 1) return;
    const mine = ++visits;
    const was = near;
    const byName = [names, back].some((it) => it.contains(document.activeElement));
    near = drawn.near = null;
    const arrived = go(WHOLE, ms, home());
    if (was) {
      point(null);
      node.dataset.moving = true;
      delete node.dataset.near;
      back.hidden = slip.hidden = true;
      drop();
      if (l.names) name(); // else draw() does, once they have their places at this size
      if (byName) [...names.children, ...list.children].find((it) => it.dataset.id === left)?.focus({ preventScroll: true });
      onNear(null);
      if (drew !== round && goal === n) draw();
    }
    await arrived;
    if (mine === visits && l.names) delete node.dataset.moving;
  });

  // ---- What a hand is at
  const cellAt = ([a, b]) => [Math.floor(a / CELL), Math.floor(b / CELL)];
  /** What the name of a part stands for: the one of its copies that is lit, else the one its line points at. */
  function named(id) {
    const by = near?.names?.find((q) => q.id === id);
    if (by) return by.it;
    const { s, whose } = far();
    const all = whose.filter((q, i) => q && m.at(n)[i] === q.g && q.g.id === id);
    const lit = all.filter(({ g }) => g.lit);
    const { page: flatTip, solid: tip } = l.names.find((q) => q.id === id).tips[n];
    const [i, j] = cellAt(tip ?? flatTip);
    const it = whose[s.solid[j * s.W + i] - 1];
    return it?.p.id === id && !(lit.length && lit.length < all.length) ? it : (lit[0] ?? all[0]);
  }
  /** The part at a place in the box, with that place on the flat page (spot); or nothing. reach: so many cells beside it still count. */
  function found(place, reach) {
    const { s, whose, v } = near ?? { ...far(), v: l.v };
    const ring = l.small && !near && here().find(({ end: [a, b], side }) => Math.hypot(a + (side ? 12 : -12) - place[0], b - place[1]) < 20);
    if (ring) return named(ring.id);
    const side = near || place[0] > x ? 'solid' : 'page';
    const ends = near ? [...near.names, { tip: near.tip, it: near }] : here().map((q) => ({ tip: q.tips[n][side], it: named(q.id) }));
    const it = pressed(s, s[side], whose, place, reach, ends);
    return it && { p: it.p, g: it.g, spot: v.page(...place) };
  }
  let aimed = null;
  /** Marks a part, or all that go by its name where only that is given; null for none. The others go a little paler. */
  const point = guarded((it) => {
    const sides = near ? [[drawn.near, 0, l.W]] : [[drawn.page, 0, x], [drawn.solid, x, l?.W]];
    const at = it && sides.every(([picture]) => picture) ? `${it.p.id} ${it.g?.key}` : null;
    if (at === aimed) return;
    aimed = at;
    node.dataset.aim = Boolean(at);
    for (const mark of [...names.children, ...list.children, ...marks.children]) mark.classList.toggle('on', Boolean(at) && mark.dataset.id === it.p.id);
    if (!at) return;
    const { whose } = near ?? far();
    const things = whose.flatMap((q) => (q?.p === it.p && (!it.g || q.g === it.g) ? [itself(m.at(n), whose, q.g)] : []));
    const mine = whose.map((_, i) => things.some((own) => own[i]));
    const { W, H } = l;
    const [r, g, b] = channels(look.paper);
    const pale = new Uint32Array(W * H).fill(((255 * look.pale) << 24) | (b << 16) | (g << 8) | r);
    for (const [picture, from, till] of sides) {
      const k = picture.W / W;
      for (let j = 0; j < H; j++) for (let i = Math.round(from); i < till; i++) if (mine[picture.who[Math.floor(j * k) * picture.W + Math.floor(i * k)] - 1]) pale[j * W + i] = 0;
    }
    paint(veil, { W, H, rgba: pale });
  });

  const awake = () => woken && l.stage === goal; // while a step waits or moves nothing takes a press, the names under the picture neither
  const ready = () => awake() && node.dataset.moving === undefined;
  const NO_PART = 'button, .scene-slip, .scene-grip, .scene-tag'; // what no part shows through
  const place = (e) => {
    const { left: x0, top: y0 } = node.getBoundingClientRect();
    return [e.clientX - x0 - node.clientLeft, e.clientY - y0 - node.clientTop];
  };
  /** The part whose name a hand or the keyboard is on. */
  const nameAt = (e) => {
    const id = e.target.closest('button')?.dataset.id;
    return id ? { p: m.scene.parts.find((p) => p.id === id) } : null;
  };
  let down = null; // where a finger or the mouse came down on the picture, and whether it has moved since; until its press
  const downAt = (e, on) => ({ from: place(e), on, moved: false });
  node.addEventListener('pointerdown', (e) => (down = { reach: REACH[e.pointerType] ?? REACH.mouse, ...downAt(e, e.target) }), true);
  // A browser gives the press of a finger to a button close by. The touch itself says where the finger was, and that counts here.
  node.addEventListener('touchstart', ({ changedTouches: [e] }) => down && Object.assign(down, downAt(e, document.elementFromPoint(e.clientX, e.clientY) ?? node)), { capture: true, passive: true });
  let last = null; // the last press
  /** Whether a press counts. The second of two in one place doesn't: what it meets there has only just come up under it. */
  function counts(e) {
    const twice = e.detail > 1 || (last && e.timeStamp - last.timeStamp < TWICE && Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) < BESIDE);
    last = e;
    return !twice;
  }
  for (const area of [node, list]) {
    area.addEventListener('pointermove', (e) => {
      const to = place(e);
      if (down && Math.hypot(to[0] - down.from[0], to[1] - down.from[1]) >= HELD) down.moved = true;
      if (e.pointerType === 'touch' || !(e.movementX || e.movementY)) return; // a name can come to stand under a hand that rests
      let it = null;
      if (ready() && !e.buttons) it = e.target.closest('button') ? nameAt(e) : area === node && !e.target.closest(NO_PART) && found(to, REACH.mouse);
      point(it && (it.g ? it.g !== near?.g : it.p !== near?.p) ? it : null);
    });
    area.addEventListener('pointerleave', () => point(null));
    area.addEventListener('focusin', (e) => point(ready() && e.target.matches(':focus-visible') ? nameAt(e) : null));
    area.addEventListener('focusout', () => point(null));
    area.addEventListener('click', (e) => {
      const on = e.target.closest('button');
      const press = e.detail && area === node ? down : null; // the keyboard has none, nor have the names under the picture
      down = null;
      if (!counts(e)) return;
      if (press && !press.moved && ready() && !press.on.closest(NO_PART)) {
        const it = found(press.from, press.reach);
        if (it && (it.g !== near?.g || !near.to.whole)) visit(it);
        else if (!it && !on) leave();
        if (it || !on) return;
      }
      const id = on?.dataset.id;
      if (on === back || (id && near?.p.id === id)) leave();
      // The names under the picture can be pressed on the way too, those on it are not there then.
      else if (id && (area === list ? awake() : ready())) visit(named(id));
    });
  }

  let hand = null; // the finger or the mouse that holds the line
  line.addEventListener('pointerdown', (e) => {
    hand = { id: e.pointerId, from: e.clientX, x, moved: false };
    line.setPointerCapture(e.pointerId);
  });
  line.addEventListener('pointermove', (e) => {
    if (hand?.id !== e.pointerId || (!hand.moved && Math.abs(e.clientX - hand.from) < HELD)) return;
    hand.moved = taken = true;
    pull(hand.x + e.clientX - hand.from);
  });
  for (const type of ['pointerup', 'pointercancel']) line.addEventListener(type, () => (hand = null));
  range.addEventListener('input', () => {
    taken = true;
    pull((range.value / 100) * l.W);
  });
  solid.addEventListener('contextrestored', () => draw());

  /** The line is let in: from here on it can be moved, and the parts have their names. */
  function letIn() {
    open = true;
    node.dataset.open = true;
    range.disabled = false;
    if (l?.names) name(); // else draw() does
  }
  // Its size goes by the width it gets, and it is drawn once it comes near the view.
  const fit = guarded(() => {
    const W = node.clientWidth;
    if (W && W !== l?.W) size(W);
  });
  const watch = guarded((entries) => {
    inView = entries.at(-1).isIntersecting;
    if (inView && due) draw();
  });
  new ResizeObserver(fit).observe(node);
  new IntersectionObserver(watch, { rootMargin: AHEAD }).observe(node);

  return {
    node,
    list,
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
      if (!calm()) await run(CROSS, (t) => !taken && mine === trip && pull(l.W + (rest() - l.W) * t), WAIT);
      if (!taken && mine === trip) settle();
    }),
    /** From here on a press on a part goes near it. */
    wake() {
      woken = true;
      names.inert = list.inert = false;
      node.dataset.awake = true;
    },
    /** To a stage, forwards or back; over when the movement is. The line stays where it is. From near a part it goes back first. */
    show: guarded(async (to) => {
      goal = to;
      await leave(QUICK);
      if (failed || goal !== to) return;
      const was = n;
      const mine = ++round;
      n = to;
      drawn = {}; // no hand can point at anything in the new stage before it is drawn
      node.dataset.moving = true;
      listNames();
      await painted();
      if (!calm() && Math.abs(to - was) === 1) await move(was, to, () => mine === round);
      if (mine === round) await draw();
    }),
    /** To a stage at once, with the line in its place: for a card that is left half-way. */
    jump: guarded((to) => {
      trip++;
      n = goal = to;
      if (!taken) share = null;
      begun();
      letIn();
      if (!l) return;
      put(home());
      due = true;
      if (inView) draw();
    }),
    leave,
    get near() {
      return Boolean(near);
    },
    get stage() {
      return goal;
    },
    get failed() {
      return failed;
    },
  };
}
