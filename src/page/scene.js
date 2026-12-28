// A picture in 3D in a lesson. Until the answer it is the page of a textbook. Then the thing grows out of that page, and from there
// on a switch on the picture goes from one to the other. A press on a part goes near it: the drawing is moved and enlarged, and drawn
// again for that place meanwhile. Drawing is done in short pieces, one picture after another, so that a press never waits for it.
// What a picture shows is worked out in src/scene/; the question round it is in lesson.js.
import { counter } from './presses.js';
import { drawing, growing, printing, rgb as channels, stepTime } from '../scene/draw.js';
import { INK, LOOKS, NOW, OVER, TYPE } from '../scene/look.js';
import { inked, modelling, whole } from '../scene/model.js';
import { CELL, frame, lead as leading, placing } from '../scene/names.js';
import { itself, nearby, pressed, stand, survey } from '../scene/near.js';
import { arrow, horizon, squares } from '../scene/paper.js';
import { mix } from '../scene/shape.js';
import { measured, scaled } from '../scene/view.js';

const PIECE = 8; // the page can answer a press after this many milliseconds of drawing
const GROW = 1100; // from the page to 3D, with the answer
const TURN = 500; // and from one to the other by the switch
const CLOSE = 0.025; // so close to either end the sharp drawing there takes over from the frames, for a frame is coarser
const GO = 700; // to a part, on to another, and back
const QUICK = 260; // back, when a step waits for it
const FADE = 200; // of a drawing from near, in or out
const HELD = 5; // a hand that moved less, in pixels, has pressed; one that moved more has moved the page
const REACH = { mouse: 2, touch: 5 }; // how many cells beside a part a press on it can be
const EDGE = 0.07; // how much of the height stays free round a part from near
const AHEAD = '400px'; // how far from the view a picture is drawn already
const SQUARE = 28; // of the paper, in pixels
const WHOLE = { x: 0, y: 0, times: 1 }; // where one sees the whole picture
const NS = 'http://www.w3.org/2000/svg';

export const svg = (tag, attributes = {}, ...inside) => {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...inside);
  return node;
};
export const el = (tag, className, ...inside) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...inside);
  return node;
};
export const button = (className, id, ...inside) => {
  const node = Object.assign(el('button', className, ...inside), { type: 'button' });
  node.dataset.id = id;
  return node;
};
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FILM = [6, 3, 9, 12, 1, 8, 4, 10, 2, 7, 5, 11]; // the frames of a movement that is drawn ahead, of twelve: whatever is there of them is spread over the way
const FEW = 4; // so many of them show a movement
const PLAY = 1000; // how long that takes
const FAST = 40; // a frame that takes less than this is drawn as it is shown
/** The frame of those drawn ahead that is nearest to a share t of the way. */
const nearest = (frames, t) => frames.reduce((best, it) => (Math.abs(it.t - t) < Math.abs(best.t - t) ? it : best)).value;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const reading = document.createElement('canvas').getContext('2d'); // to measure names with
let made = 0; // what has a name of its own on the page so far: a sheet of squared paper its gradient, a switch its two sides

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
export const painted = () => new Promise((go) => requestAnimationFrame(() => pause().then(go)));

let still = Promise.resolve(); // over when nothing moves any more
/** Something that needs all the time there is, a movement or what one has to wait for: what is drawn in its turn stands still meanwhile. */
function alone(work) {
  still = Promise.allSettled([still, work]);
  return work;
}
/** Runs long work in pieces. Gives { value, took }: what came of it and its milliseconds; or nothing in it, once it is no longer wanted.
 *  after(): what it gives way to. */
async function inPieces(make, wanted, after = null) {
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
    if (after) await after();
  }
  work.return();
  return {};
}
let queue = Promise.resolve();
/** The same in its turn, after what the other pictures are drawing. */
function inTurn(make, wanted) {
  const mine = queue.then(() => inPieces(make, wanted, () => still));
  queue = mine.catch(() => {}); // a fault is its own picture's: the next one is drawn all the same
  return mine;
}

const models = new WeakMap(); // of each picture { work, m }: what builds its model, and the model once that is over
const building = (given) => models.get(given) ?? models.set(given, { work: modelling(given) }).get(given);
/** The model of a picture. What isn't built yet is built at once. */
function modelOf(given) {
  const it = building(given);
  return (it.m ??= whole(it.work));
}

/** How large a name is, as the page looks now: its pixels in width and its lines. */
const measuring = ({ family, text }) => (words) => {
  reading.font = `${TYPE.weight} ${TYPE.size}px ${family}`;
  const lines = broken(words);
  return { wide: Math.max(...lines.map((t) => reading.measureText(t).width)) * text + 8, lines: lines.length };
};
/** How tall a picture may be, by the page's own rule: a low window needs room for the answers too, and for four more than for three. */
const tallest = (node) => parseFloat(getComputedStyle(node).maxHeight);
const asks = (node, { guess }) => node.style.setProperty('--answers', guess.options.length);

const laid = new WeakMap(); // of each model, for the last sizes, what places its names there: { key, work, places }
const SIZES = 2;
/** What works out where the names go in a frame, or has done so. */
function layingOf(m, { v, W, H, small, tall, rim }) {
  const all = laid.get(m) ?? laid.set(m, []).get(m);
  const key = JSON.stringify([W, H, small, rim, [...tall]]);
  let it = all.find((other) => other.key === key);
  if (!it) {
    it = { key, work: placing(m, { v, W, H, small, tall, rim }), places: null };
    all.unshift(it);
    all.length = Math.min(all.length, SIZES);
  }
  return it;
}
/** The names' places in a frame: goes on from where that was left, for a card can be reached while it is done ahead. */
function* laying(m, f) {
  const it = layingOf(m, f);
  while (!it.places) {
    let step;
    try {
      step = it.work.next();
    } catch (err) {
      laid.delete(m); // whoever needs them begins again
      throw err;
    }
    if (step.done) {
      const { seen, words, cramped, names, faults, hidden } = step.value;
      it.places = { seen, words, cramped, names, faults, hidden };
    } else yield;
  }
  return it.places;
}

let ahead = null; // the pictures of the lesson that is open
const SETTLED = 300; // the window has its new size once it has kept it for so many milliseconds
/** Builds the models of a lesson's pictures one after another while nothing else is drawn, and then finds the places of their names, so that
 *  no card has to wait for its own. style(): as for scenePicture. card(): the card that shows: the pictures will be as wide as it lets them. */
export async function buildAhead(pictures, { style, card }) {
  ahead = pictures;
  await painted();
  const wanted = () => ahead === pictures;
  const first = () => queue.then(() => still); // what is drawn goes before
  const built = [];
  for (const given of pictures) {
    const it = building(given);
    const { value } = await inPieces(() => it.work, () => wanted() && !it.m, first).catch(() => ({})); // a fault is told by its card
    if (value) it.m = value;
    else if (!it.m) models.delete(given); // the work on it is over: whoever needs it begins again
    if (it.m) built.push(it.m);
  }
  let size = null; // the one the names are placed for
  const place = async () => {
    await document.fonts.ready;
    const probe = wanted() && card()?.appendChild(el('div', 'scene'));
    if (!probe) return;
    const W = probe.clientWidth;
    const highs = built.map((m) => (asks(probe, m.scene), tallest(probe)));
    probe.remove();
    const look = style();
    const mine = [W, ...highs, look.text, look.family].join();
    if (!W || mine === size) return;
    size = mine;
    for (const [i, m] of built.entries()) {
      const names = function* () {
        yield* measured(m);
        return yield* laying(m, frame(m, W, measuring(look), look.text, highs[i]));
      };
      await inPieces(names, () => wanted() && size === mine, first).catch(() => {});
    }
  };
  let waits = 0;
  const resized = () => {
    clearTimeout(waits);
    if (wanted()) waits = setTimeout(place, SETTLED);
    else removeEventListener('resize', resized);
  };
  if (built.length) addEventListener('resize', resized);
  await place();
}

/** A movement of so many milliseconds. each(t), from 0 to 1, draws it; false ends it. */
function run(ms, each) {
  const mine = new Promise((over, fault) => {
    const from = performance.now();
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
  return alone(mine);
}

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

/** The switch between the two sides, and the way back from a part. */
export function sidesOf() {
  const picks = [['page', 'Textbook', 'Textbook page'], ['solid', '3D', '3D']].map(([value, word, name]) => {
    const pick = Object.assign(el('input', ''), { type: 'radio', value });
    pick.setAttribute('aria-label', name);
    return el('label', 'seg', pick, word);
  });
  const sides = el('div', 'seg-group scene-sides', ...picks);
  sides.setAttribute('role', 'radiogroup');
  sides.setAttribute('aria-label', 'Show the picture as');
  made++;
  for (const pick of sides.querySelectorAll('input')) pick.name = `scene-side-${made}`;
  return sides;
}
export const backTo = () => button('btn compact scene-back', '', svg('svg', { viewBox: '0 0 16 16', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: 'M10 3.5L5.5 8l4.5 4.5' })), 'Whole picture');
/** The colours and measures of the picture's sheet, for its styles. */
export function dress(nodes, dark) {
  const look = LOOKS[dark ? 'dark' : 'light'];
  for (const it of nodes) {
    for (const [key, value] of Object.entries({ paper: look.paper, ink: look.ink, under: look.under, edge: INK, now: NOW })) it.style.setProperty(`--scene-${key}`, value);
    for (const [key, value] of Object.entries(OVER)) it.style.setProperty(`--scene-${key}`, `${value}px`);
  }
}

/**
 * given: the picture, as the lesson has it. style(): how the page looks now: { dark, text: how much larger than usual its
 * text is, family: its font, loaded: whether that font is there }. onNear(part): the student has gone near a part, or, with
 * null, back. onSize(small): it has a size, small where only letters have room on it and the names are a list. onFault(error): it can't
 * be drawn, and from then on it does nothing. flat(): whether its 3D side is drawn by a model of its own (solid/picture.js): then this is
 * the textbook page alone, before and after the answer, and onPart(id) is told which part was pressed on it. again: it is asked again in the review, where more stands over it.
 */
export function scenePicture(given, { style, again = false, onNear = () => {}, onSize = () => {}, onFault = () => {}, flat = () => false, onPart = () => {} }) {
  const m = modelOf(given);
  let fine = null; // the same with more points on its curves, for the drawings from near
  const ground = svg('svg', { class: 'scene-ground' });
  // The two sides: the page, and the thing in 3D. Each lies there drawn, and only the one that shows is seen. A third shows the frames
  // from one to the other.
  const canvas = { page: el('canvas', ''), solid: el('canvas', ''), frames: el('canvas', '') };
  const prints = { page: svg('svg', { class: 'scene-prints', 'data-on': 'page' }), solid: svg('svg', { class: 'scene-prints', 'data-on': 'solid' }) }; // the words on the parts themselves
  const arrows = svg('svg');
  const world = el('div', 'scene-world', ground, el('div', 'scene-drawn', ...Object.values(canvas)), prints.page, prints.solid, arrows);
  const veil = el('canvas', 'scene-veil'); // lies over all but the part a hand points at
  const marks = svg('svg', { class: 'scene-marks' });
  const back = backTo();
  const names = el('div', 'scene-names');
  const slip = el('p', 'scene-slip'); // what the part is that one has gone near
  const sides = sidesOf(); // the switch
  for (const drawn of [world, veil, marks]) drawn.setAttribute('aria-hidden', 'true');
  const node = el('div', again ? 'scene asked-again' : 'scene', world, veil, marks, back, slip, names, sides);
  asks(node, given);
  const list = el('div', 'scene-list'); // for under a small picture: the names it has no room for, each with its letter
  back.hidden = slip.hidden = true;

  let l = null; // the size and the eye; once they are placed the names too, and stage: the one that the names there are for
  let now = {}; // the page's look, when it was last given its size
  let look = null; // the colours of the sheet
  let n = 0; // the stage it shows
  let goal = 0; // the one it is asked for: it may first have to go back from a part
  let open = false; // the answer is given: names instead of letters, and what is new is lit
  let naming = false; // the letters are turning into the names, while the thing grows out of the page for the first time
  let side = 'page'; // what it is to show: the page, or the thing in 3D (solid)
  let grown = 0; // how far the thing has grown out of the page: 0 is the page, 1 is 3D
  let turning = false; // it is on the way from one to the other
  let near = null; // the part one is near: { p, g } as in near.js, spot: the place on it that was pressed, size: what l was then, and what nearby() gave
  let left = null; // the id of the name the keyboard went near by
  let drawn = {}; // what there is of this stage: page, solid and near, each with whose every dot is; and change: at(), the frames between page and solid, or making: what works it out; and grows: those frames that are drawn ahead
  let film = null; // the step after this stage, drawn ahead: { size, which, from, frames }, each frame { t, value }
  let inView = false; // or nearly
  let due = false; // it has changed since it was last drawn
  let round = 0; // goes up when what is being drawn of the whole picture is no longer wanted
  let drew = 0; // what it was when draw() last began: while the two are the same, the whole picture is there or on its way
  let visits = 0; // when what is being drawn from near is not
  let turns = 0; // and when a change to the other side is not
  let moves = Promise.resolve(); // over when the last step or change that was asked for is
  let failed = false;

  function fail(err) {
    if (failed) return;
    failed = true;
    near = null;
    round++;
    visits++;
    turns++;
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

  const lit = () => open && n > 0;
  /** The side that shows. Near a part all is in 3D. */
  const shown = () => (near || grown === 1 ? 'solid' : 'page');
  const dots = () => Math.min(2, Math.max(1, devicePixelRatio)); // for each pixel of a sharp drawing

  // ---- The names
  const measure = (words) => measuring(now)(words);
  /** How large a name is on its scrap of paper, near. */
  const scrap = (p) => {
    const { wide, lines } = measure(p.name ?? p.small);
    return { wide: wide + 10, high: lines * TYPE.row * now.text + 8 };
  };
  /** The line of a name, as names.js says it runs. */
  function lead(end, way, to) {
    const { d, dot } = leading(end, way, to);
    return svg('g', {}, svg('path', { d, class: 'under' }), svg('path', { d, class: 'lead' }), ...(dot ? [svg('circle', { cx: dot[0], cy: dot[1], r: 2.7, class: 'tip' })] : []));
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
  /** The names, or their letters, with their lines: they stay where they are when the page turns into 3D. What belongs to one side
   *  only says so (data-on): a line whose dot lies elsewhere on the other side, the name of a part that doesn't show there, and while
   *  they turn into each other the letters and the names. */
  function name() {
    const all = here();
    const inOrder = [...all].sort((a, b) => a.side - b.side || a.end[1] - b.end[1]);
    const only = ({ tips }) => (tips[n].page && tips[n].solid ? null : tips[n].page ? 'page' : 'solid');
    const on = (it, which) => {
      if (which) it.dataset.on = which;
      return it;
    };
    const lettered = l.small || !open || naming;
    const told = (it, q) => Object.assign(it.dataset, { id: q.id, lit: shines(q) }) && it;
    marks.replaceChildren(
      ...all.map((q) => {
        const { page: p, solid: s } = q.tips[n];
        const way = q.side ? 1 : -1;
        const both = p && s && p[0] === s[0] && p[1] === s[1];
        const leads = both ? [lead(q.end, way, p)] : [p && on(lead(q.end, way, p), 'page'), s && on(lead(q.end, way, s), 'solid')].filter(Boolean);
        const ring = lettered ? [on(svg('g', { class: 'ringed' }, ...ringed(q, q.end[0] + 12 * way, q.end[1])), only(q) ?? (naming && !l.small && 'page'))] : [];
        return told(svg('g', { class: 'mark' }, ...leads, ...ring), q);
      }),
    );
    const named = l.small || !open ? [] : naming ? inOrder.filter((q) => only(q) !== 'page') : inOrder;
    fill(names, named.map((q) => on(told(label(q), q), naming ? 'solid' : only(q))));
    listNames();
    arrows.replaceChildren(...drawArrows(l.v));
    for (const which of ['page', 'solid']) prints[which].replaceChildren(...drawPrints(which, WHOLE));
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

  // ---- The page or 3D
  /** Shows the thing so far grown out of the page. The three drawings add up to one picture. */
  function mixed(share) {
    const flat = Math.max(0, 1 - share / CLOSE);
    const deep = Math.max(0, 1 - (1 - share) / CLOSE);
    for (const [it, part] of [[canvas.page, flat], [canvas.solid, deep], [canvas.frames, 1 - flat - deep]]) it.style.opacity = part;
    node.style.setProperty('--scene-grown', share);
  }
  /** Shows the side one is on, near a part 3D. Until that is drawn the page stays under the drawing that comes from there. */
  function settled() {
    node.dataset.side = shown();
    mixed(near && drawn.solid ? 1 : grown);
  }
  const end = () => (side === 'page' ? 0 : 1);
  function choose(which) {
    side = which;
    sides.querySelector(`[value=${side}]`).checked = true;
  }
  /** The side that is asked for is there and the change is over, however far it was. */
  function arrive() {
    turns++;
    grown = end();
    turning = false;
    delete node.dataset.turning;
    settled();
    // Once the answer is given and the thing stands there, it has its switch, and a press on a part goes near it.
    names.inert = list.inert = !open;
    sides.hidden = !open || flat();
    node.toggleAttribute('data-awake', open);
    if (naming) {
      naming = false;
      if (l?.names) name();
    }
  }
  /** Goes over to the side that is asked for: the thing grows out of the page, or back into it. ms: for the whole way. When the other
   *  side is asked for meanwhile, it turns round where it is. */
  const turn = guarded(async (ms) => {
    if (grown === end()) return;
    const mine = ++turns;
    const wanted = () => mine === turns;
    turning = true;
    point(null);
    delete node.dataset.side;
    node.dataset.turning = true;
    await painted(); // the press first
    if (inView && !(calm() && drawn[side])) {
      const { value: at } = await alone(inPieces(() => prepare(drawn), wanted));
      while (wanted() && grown !== end()) {
        const [from, to] = [grown, end()];
        if (!drawn[side]) put(side, at(to)); // its sharp drawing isn't ready yet
        if (calm()) break;
        const grows = drawn.grows ?? [];
        let shows = null;
        await run(ms * Math.abs(to - from), (t) => {
          if (!wanted() || to !== end()) return false;
          grown = mix(from, to, t);
          const next = grows.length < FEW ? at(grown) : nearest(grows, grown);
          if (next !== shows) paint(canvas.frames, (shows = next));
          mixed(grown);
        });
      }
    }
    if (!wanted()) return;
    arrive();
    filmAhead();
  });
  /** One movement after another: a change to the other side waits for a step that still moves, and a step for a change. */
  const oneByOne = (work) => (moves = moves.then(work));
  function turnTo(which, ms) {
    choose(which);
    return turning ? moves : oneByOne(() => turn(ms));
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
  /** The size is known at once from the width and the window's height, so nothing jumps when the drawing comes. */
  function size(W) {
    point(null); // what a hand rests on may lie elsewhere now,
    drawn = {}; // and nothing can be pointed at before it is drawn again
    now = style();
    look = LOOKS[now.dark ? 'dark' : 'light'];
    const high = tallest(node);
    l = { ...frame(m, W, measure, now.text, high), tallest: high, far: [] };
    dress([node, list], now.dark);
    Object.assign(node.style, { height: `${l.H}px`, fontWeight: TYPE.weight, fontSize: `${TYPE.size * now.text}px`, lineHeight: `${TYPE.row * now.text}px` });
    node.classList.toggle('small', l.small);
    onSize(l.small);
    for (const drawing of [ground, prints.solid, prints.page, arrows, marks]) for (const [key, value] of Object.entries(box())) drawing.setAttribute(key, value);
    lay(ground, l.v, SQUARE);
    for (const old of [prints.solid, prints.page, arrows]) old.replaceChildren(); // they stood at the old size
    node.dataset.moving = true; // and so did the names: they show again once they have their places
    if (near) visits++; // what is being drawn from there has the old size, and so have the frames of a change
    if (turning) arrive();
    due = true;
    if (inView) draw();
  }

  const drawing3D = (pieces, k, quick) => drawing(pieces, scaled(l.v, k), { look, lit: lit(), quick });
  const drawingPage = (pieces, k) => printing(pieces, scaled(l.v, k), { look, lit: lit() });
  /** Gets the change to the other side ready, on from where it was left: a press can come while that is being done ahead. */
  function* prepare(mine) {
    mine.making ??= growing(m.at(n), scaled(l.v, 1), { look, lit: lit() });
    for (;;) {
      const { done, value } = mine.making.next();
      if (done) return (mine.change ??= value);
      yield;
    }
  }
  const put = (which, value) => {
    paint(canvas[which], value);
    drawn[which] = value;
  };
  /** Draws what there is to see now. Over when the side that shows is there, in 3D a rough drawing of it; what is sharp, and the other
   *  side behind it, follow by themselves. */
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
    const pieces = m.at(n);
    const flat = () => drawingPage(pieces, dots());
    const deep = () => drawing3D(pieces, dots(), false);
    const first = shown();
    /** The side that shows; false once it is no longer wanted. */
    const show = async () => {
      const { value } = await make(first === 'page' ? flat : () => drawing3D(pieces, 1, true));
      if (value) put(first, value);
      return Boolean(value);
    };
    // At a new size the names take longer than the drawing, and the student has something to look at meanwhile.
    const early = !to.names;
    if (early && !(await show())) return;
    // Where the names go is the same at every stage: it is worked out once for each size.
    await make(function* () {
      if (!to.names) Object.assign(to, yield* laying(m, to));
    });
    if (!wanted()) return;
    l.stage = n;
    if (near) {
      if (near.size !== l) await visit(near, 0);
    } else {
      if (passed() === 1) delete node.dataset.moving; // else the way back does that, once it is over
      name();
    }
    delete node.dataset.stepping; // each word lies on its part again
    if (!early && !(await show())) return;
    // Near a part it began with the 3D; the student can be back on the page by now, and then that is what they wait for.
    sharpen(make, n, first === 'page' ? { solid: deep } : shown() === 'page' ? { page: flat, solid: deep } : { solid: deep, page: flat });
  });
  const sharpen = guarded(async (make, stage, sharp) => {
    if (flat()) delete sharp.solid;
    for (const [which, work] of Object.entries(sharp)) {
      const { value } = await make(work);
      if (!value) return;
      put(which, value);
    }
    // Two things are got ready, so that no press has to wait for them: what is where, and the change to the other side.
    far();
    node.dataset.sharp = stage;
    const mine = drawn;
    if (!calm() && !flat()) await make(() => prepare(mine));
    if (drawn === mine) filmAhead(); // else a step was pressed: it comes first
  });
  /** Where a frame takes long, those of the next step are drawn ahead, each in pieces and in its turn, so that the press only has to show them. */
  const drawAhead = guarded(async () => {
    const which = shown();
    if (calm() || !open || turning || !inView || !l?.names || n === m.count || (film?.size === l && film.which === which && film.from === n)) return;
    const mine = (film = { size: l, which, from: n, frames: [] });
    const wanted = () => film === mine && l === mine.size && n === mine.from && shown() === which && inView;
    const view = scaled(l.v, 1);
    const how = { look, lit: true, quick: true };
    for (const i of FILM) {
      const t = ease(i / FILM.length);
      const { value, took } = await inTurn(() => (which === 'page' ? printing : drawing)(m.at(mine.from + 1, t), view, how), wanted);
      if (!value) {
        if (film === mine && mine.frames.length < FEW) film = null; // it is begun again when it is wanted again
        return;
      }
      if (took < FAST) return void (mine.frames.length = 0); // it can be drawn as it is shown, and then it shows more of the way
      mine.frames.push({ t, value });
    }
    node.dataset.ahead = mine.from;
  });
  /** The same for the change to the other side. A press stops it; what is there then is shown, and the rest follows after. */
  let growths = 0; // how often that was begun: only the last one goes on
  const growAhead = guarded(async () => {
    const mine = drawn;
    const time = ++growths;
    const wanted = () => drawn === mine && time === growths && inView && !turning;
    if (calm() || flat() || !mine.change || !wanted()) return;
    const grows = (mine.grows ??= []);
    for (const i of FILM.slice(grows.length)) {
      const t = ease(i / FILM.length);
      const { value, took } = await inTurn(() => mine.change.pieces(t), wanted);
      if (!value) return;
      if (took < FAST) return void (grows.length = 0);
      grows.push({ t, value });
    }
    node.dataset.grows = n;
  });
  const filmAhead = async () => {
    await drawAhead();
    await growAhead();
  };
  /** The movement from one stage to the one beside it, on the side that shows: as it was drawn ahead, or each frame drawn at once. The first of those is drawn in pieces, to see how long one takes. */
  async function move(from, to, wanted) {
    const which = shown();
    const { frames = [] } = film?.size === l && film.which === which && film.from === from && to > from ? film : {};
    if (frames.length >= FEW) {
      let shows = null;
      await run(PLAY, (t) => {
        if (!wanted()) return false;
        const next = nearest(frames, t);
        if (next !== shows) paint(canvas[which], (shows = next));
      });
      film = null;
      return;
    }
    const at = (t) => m.at(Math.max(from, to), to < from ? 1 - t : t);
    const frame = (t) => (which === 'page' ? drawingPage(at(t), 1) : drawing3D(at(t), 1, true));
    const { value, took } = await inTurn(() => frame(0), wanted);
    const ms = stepTime(took);
    if (!value || !ms) return;
    await run(ms, (t) => wanted() && paint(canvas[which], whole(frame(t))));
  }

  // ---- Near a part: a piece of the same picture, larger
  const layers = [{ it: world, base: WHOLE }]; // what is moved and enlarged, and the place it was drawn from
  // The way from one place to another. The browser moves it all by itself, whatever is being drawn.
  let way = { from: WHOLE, to: WHOLE, ms: 0, since: 0 };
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
  /** To another place; over when it is there. */
  function go(to, ms) {
    way = { from: between(way.from, way.to, passed()), to, ms: calm() ? 0 : ms, since: document.timeline.currentTime };
    for (const glide of glides.splice(0)) glide.cancel();
    return Promise.all(layers.map(join)).catch(() => {}); // called off: they are on another way already
  }
  /** The drawing from near, over the enlarged one. It comes in while that still moves. */
  function lift({ to, v }, value) {
    const drawing = el('canvas', '');
    const desk = svg('svg', box());
    lay(desk, v, SQUARE * to.times);
    paint(drawing, value);
    drawing.addEventListener('contextrestored', () => paint(drawing, value));
    const it = el('div', 'scene-world scene-close', desk, drawing, svg('svg', { ...box(), class: 'scene-prints' }, ...drawPrints('solid', to), ...drawArrows(v)));
    it.setAttribute('aria-hidden', 'true');
    veil.before(it);
    layers.push({ it, base: to });
    join(layers.at(-1));
    if (!calm()) it.animate({ opacity: [0, 1] }, FADE);
  }
  /** Takes the drawings from near away again, all of them or all but the last. */
  function drop(keep = 0) {
    for (const { it } of layers.splice(1, layers.length - 1 - keep)) {
      const gone = () => it.remove();
      if (calm()) gone();
      else it.animate({ opacity: [1, 0] }, { duration: FADE, fill: 'forwards' }).finished.then(gone, gone);
    }
  }
  const boxOf = (it) => [it.offsetLeft, it.offsetTop, it.offsetLeft + it.offsetWidth, it.offsetTop + it.offsetHeight];
  /** What is where in the whole picture. */
  const far = () => (l.far[n] ??= survey(m, n, l.seen[n]));

  /** Where to stand to see a part. It gets the room beside the slip or above it, where it is larger. On a small picture the slip takes
   *  the whole foot. spot: a place on it that stays in view. */
  function placeFor({ p, g, spot }) {
    const [foot, exit] = [boxOf(slip), boxOf(back)];
    const edge = EDGE * l.H;
    const above = [edge, l.small ? edge : exit[3], l.W - edge, foot[1] - edge];
    const beside = [Math.max(foot[2], exit[2]) + edge, edge, l.W - edge, l.H - edge];
    return stand(m, n, { p, g }, far(), l.v, l.small ? [above] : [beside, above], spot && l.v.px(...spot));
  }
  /** Whether that is about where one stands already: the part is seen whole, or less than a quarter of what one sees would change. */
  const there = (it) => {
    if (it.g !== near?.g) return false;
    const { x, y, times } = placeFor(it);
    return near.to.whole || Math.hypot(x - near.to.x, y - near.to.y) * times < l.H / 4;
  };
  /** Goes near a part. A place on it that was pressed stays in view. ms: 0 to stand there again, once the picture has another size. */
  const visit = guarded(async ({ p, g, spot }, ms = GO) => {
    if (flat()) return void onPart(p.id);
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
    const to = placeFor({ p, g, spot });
    near = { p, g, spot, to, size: l };
    drawn.near = null;
    if (!ms) for (const it of layers.slice(1)) it.base = to; // what is there still fills the box, until the new drawing is
    settled();
    const arrived = go(to, ms);
    if (ms) {
      drop();
      onNear(p);
    }
    await painted();
    const foot = boxOf(slip);
    const { value } = await alone(inPieces(() => nearby(m, n, near, to, { far: far(), view: l.v, slip: foot, back: boxOf(back), sizes: scrap }), wanted));
    if (!value) return;
    Object.assign(near, value);
    const sharp = alone(guarded(async () => {
      fine ??= (await inPieces(() => modelling(given, 4), wanted)).value;
      if (!fine) return;
      const done = await inPieces(() => drawing(fine.at(n), scaled(value.v, dots()), { look, lit: lit() }), wanted);
      if (!done.value) return;
      drawn.near = done.value;
      lift(near, done.value);
      drop(1);
    })());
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
  /** Back to the whole picture, on the side one was on; over when it is there. The keyboard goes back to the name it left. Who is on the
   *  way back already is there sooner where a step waits for it. */
  const leave = guarded(async (ms = GO) => {
    if (!near && passed() === 1) return;
    const mine = ++visits;
    const was = near;
    const byName = [names, back].some((it) => it.contains(document.activeElement));
    near = drawn.near = null;
    const arrived = go(WHOLE, ms);
    if (was) {
      settled();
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
    const which = shown();
    const ends = near ? [...near.names, { tip: near.tip, it: near }] : here().map((q) => ({ tip: q.tips[n][which], it: named(q.id) }));
    const it = pressed(s, s[which], whose, place, reach, ends);
    return it && { p: it.p, g: it.g, spot: v.page(...place) };
  }
  let aimed = null;
  /** Marks a part, or all that go by its name where only that is given; null for none. The others go a little paler. */
  const point = guarded((it) => {
    const picture = near ? drawn.near : drawn[shown()];
    const at = it && picture ? `${it.p.id} ${it.g?.key}` : null;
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
    const k = picture.W / W;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (mine[picture.who[Math.floor(j * k) * picture.W + Math.floor(i * k)] - 1]) pale[j * W + i] = 0;
    paint(veil, { W, H, rgba: pale });
  });

  const awake = () => !names.inert && !turning && l.stage === goal; // while it changes nothing takes a press, the names under the picture neither
  const ready = () => awake() && node.dataset.moving === undefined;
  const NO_PART = 'button, .scene-slip, .scene-sides'; // what no part shows through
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
  const counts = counter();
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
        // A press on what one is near already goes back, as one beside it does. Farther along a long thing it goes on there.
        if (it && !there(it)) visit(it);
        else if (it || !on) leave();
        if (it || !on) return;
      }
      const id = on?.dataset.id;
      if (on === back || (id && near?.p.id === id)) leave();
      // The names under the picture can be pressed on the way too, those on it are not there then.
      else if (id && (area === list ? awake() : ready())) visit(named(id));
    });
  }

  sides.addEventListener('change', (e) => turnTo(e.target.value, TURN));
  for (const it of Object.values(canvas)) it.addEventListener('contextrestored', () => draw());

  const step = guarded(async (to) => {
    if (goal !== to) return;
    const was = n;
    const mine = ++round;
    n = to;
    drawn = {}; // no hand can point at anything in the new stage before it is drawn
    node.dataset.moving = node.dataset.stepping = true;
    listNames();
    await painted();
    if (!calm() && Math.abs(to - was) === 1) await move(was, to, () => mine === round);
    if (mine === round) await draw();
  });
  // Its size goes by the width it gets and by how tall it may be, and it is drawn once it comes near the view.
  const fit = guarded(() => {
    const W = node.clientWidth;
    if (W && (W !== l?.W || tallest(node) !== l.tallest)) size(W);
  });
  const watch = guarded((entries) => {
    inView = entries.at(-1).isIntersecting;
    if (!inView) film = drawn.grows = null; // a lesson can have many pictures, and these are large
    else if (due) draw();
    else filmAhead();
  });
  choose(side);
  arrive();
  new ResizeObserver(fit).observe(node);
  new IntersectionObserver(watch, { rootMargin: AHEAD }).observe(node);

  return {
    node,
    list,
    model: m,
    size,
    fit,
    draw,
    /** The same again, once the page has another look. */
    repaint: guarded(() => {
      const next = style();
      if (l && Object.keys(next).some((key) => next[key] !== now[key])) size(l.W);
    }),
    /** The answer is given: the thing grows out of the page, and the letters turn into names. Over when it stands there, and its parts can be pressed. */
    enter: guarded(async () => {
      open = true;
      if (flat()) {
        if (l?.names) name();
        return arrive();
      }
      naming = true;
      if (l?.names) name(); // else draw() does
      await turnTo('solid', GROW);
    }),
    /** To a stage, forwards or back, on the side that shows; over when the movement is. From near a part it goes back first. */
    show: guarded(async (to) => {
      goal = to;
      round++; // a step that still moves ends where it is
      await leave(QUICK);
      await oneByOne(() => step(to));
    }),
    /** To a stage at once, whole and on the side that was asked for last: for a card that is left half-way. */
    jump: guarded((to) => {
      leave(0);
      n = goal = to;
      drawn = {};
      if (!open && !flat()) choose('solid');
      open = true;
      arrive();
      due = true;
      if (inView) draw();
    }),
    leave,
    /** It is to draw its 3D side itself after all. */
    whole() {
      choose('solid');
      arrive();
    },
    /** The flat page's measure: { W, H, s, x, y }, its pixels to a unit, and where the middle of the thing's own measure lies on it. */
    get page() {
      if (!l) return null;
      const [x, y] = l.v.px(0, 0);
      return { W: l.W, H: l.H, s: l.v.px(1, 0)[0] - x, x, y };
    },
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
