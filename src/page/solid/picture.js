// A ready-made picture with a 3D model of its own (src/pictures/models/). Until the answer it is the page of a textbook, as scene.js
// draws it. Then the model grows out of that page, and a switch goes from one to the other. The model is fetched while the student
// reads: it is large, and only a lesson with such a picture needs it. Where it can't be had or drawn, scene.js draws the 3D side too,
// so what this gives has the same handles as scenePicture.
import { backTo, calm, dress, el, painted, scenePicture, sidesOf } from '../scene.js';
import { stageOf } from './stage.js';
import { MODELS, unpack } from './unpack.js';

const WAIT = 1500; // so many milliseconds after the answer a model that is still on its way is waited for
const RISE = 1300; // from the page to 3D, with the answer
const TURN = 350; // and by the switch
const AWAKE = 1; // so many of a page's pictures hold a drawing of the graphics card at a time, beside those in view: a phone has room for few
const AHEAD = '600px'; // how far from the view one is got ready

const kept = new Map(); // of each picture's name the promise of its model
/** load(id): fetches a model. Kept, for a picture can come again in the review. */
export function modelOf(id, load) {
  if (!kept.has(id)) {
    const it = load(id).then(unpack);
    kept.set(id, it);
    it.catch(() => kept.delete(id)); // the next picture may ask again
  }
  return kept.get(id);
}
/** Whether a model is of this picture: a lesson can be older than it, or newer. */
const fits = (model, given) => model.steps === (given.stages ?? []).length && [...model.names, ...model.small].every(({ id }) => given.parts.some((p) => p.id === id && (p.name ?? p.small)));

const awake = []; // the pictures that hold a drawing, the last one seen first

/** As scenePicture, and load(id), which fetches a model. letters(model): the letter of each name, by its id. onSide(): it is known now which 3D side it has. */
export function solidPicture(given, { load, letters, ...hooks }) {
  if (!MODELS.includes(given.id)) return scenePicture(given, hooks);
  const { style, onNear = () => {}, onSize = () => {}, onFault = () => {}, onSide = () => {} } = hooks;
  let model = null; // unpacked
  let ours = null; // whether the 3D side is the model's: known once the answer is given
  let small = false;
  let stage = null; // the drawing, while it has one
  let side = 'page';
  let open = false;
  let busy = false; // it is on the way from one side to the other
  let goal = 0;
  let seen = false; // it is in view, or nearly

  const page = scenePicture(given, {
    ...hooks,
    onSize: (is) => ((small = is), onSize(is)),
    flat: () => ours ?? Boolean(model),
    onPart: (id) => open && !busy && turnTo('solid').then(() => stage?.visit(id)),
    onNear: (part) => !ours && onNear(part),
  });
  const by = letters(page.model);
  const parts = new Map(given.parts.map((p) => [p.id, p]));
  const solid = el('div', 'solid-side');
  const back = backTo();
  const slip = el('p', 'scene-slip');
  const sides = sidesOf();
  const box = el('div', 'solid', page.node, solid, back, slip, sides);
  const list = el('div', 'solid-list', page.list);
  back.hidden = slip.hidden = sides.hidden = solid.hidden = true;
  let left = null; // the name the keyboard went near by

  const arriving = modelOf(given.id, load).then((it) => {
    if (!fits(it, given)) throw new Error(`the model of ${given.id} is of another picture`);
    model = it;
    if (seen) ready().catch(giveUp);
  }).catch((err) => console.warn('The picture keeps its plain 3D side.', err));

  /** The model can't be drawn: from here on the plain drawing is there, at the same step. */
  function giveUp(err) {
    if (err) console.warn('The picture goes back to its plain 3D side.', err);
    if (ours === false) return;
    const was = ours;
    ours = false;
    model = null;
    sleep();
    box.classList.remove('on', 'full');
    box.style.height = '';
    back.hidden = slip.hidden = sides.hidden = solid.hidden = true;
    delete box.dataset.near;
    if (!was) return;
    onSide();
    page.whole();
    page.jump(goal);
  }

  // ---- Its size: the page's width, and taller than that is, for the thing is worth it
  const tallest = () => parseFloat(getComputedStyle(box).maxHeight);
  function high() {
    const { W, H } = page.page;
    return Math.round(Math.min(tallest(), Math.max(H, small ? 0.98 * W : 0.66 * W)));
  }
  /** Where something stands in the picture at its full height: what hangs at the foot goes down with it. */
  const corner = (it, H, low) => {
    const top = it.offsetTop + (low ? H - box.clientHeight : 0);
    return [it.offsetLeft, top, it.offsetLeft + it.offsetWidth, top + it.offsetHeight];
  };
  let sized = '';
  function measure() {
    if (!stage || !page.page?.W) return;
    const { W } = page.page;
    const H = high();
    if (!(H > 0)) return; // it is not in the page yet
    box.classList.toggle('small', small); // first: the slip lies in another corner then
    const was = [sides.hidden, back.hidden];
    sides.hidden = false;
    const taken = box.dataset.near ? [corner(back, H), corner(slip, H, true)] : [corner(sides, H, true)];
    [sides.hidden, back.hidden] = was;
    if (open) box.style.height = `${H}px`;
    solid.style.height = `${H}px`;
    const now = [W, H, small, taken.join()].join();
    if (now === sized) return;
    sized = now;
    stage.size(W, H, small, taken);
  }

  // ---- The drawing: made when the picture comes near the view, and given back when others need the room
  async function ready() {
    if (stage || !model || ours === false) return;
    const mine = model;
    await painted();
    if (stage || model !== mine || !page.page?.W) return;
    const made = stageOf(mine, { parts, letters: by, onNear: toldNear, onFault: giveUp });
    if (!made) return giveUp(new Error('no WebGL'));
    stage = made;
    sized = '';
    solid.replaceChildren(stage.node);
    stage.say(`${given.caption.replace(/[{}]/g, '')} Drag it or use the arrow keys to turn it.`);
    dress([box], style().dark);
    stage.look(style().dark);
    measure();
    awake.unshift(handle);
    for (const other of awake.splice(AWAKE)) other.sleep();
    if (solid.hidden && !open) {
      // The first picture takes long: it is drawn once before anybody waits for it.
      await painted();
      await stage?.warm();
    } else stage.show(goal, about(goal), { ms: 0 });
  }
  function sleep() {
    stage?.free();
    stage = null;
    solid.replaceChildren();
    if (awake.includes(handle)) awake.splice(awake.indexOf(handle), 1);
  }
  const handle = { sleep: () => (seen ? awake.push(handle) : sleep()) };

  /** The parts a step is about. */
  const about = (k) => (k ? page.model.at(k).filter((g) => g.lit).flatMap((g) => [g.id, g.key]) : []);

  // ---- The two sides
  function show(which) {
    side = which;
    sides.querySelector(`[value=${side}]`).checked = true;
    box.dataset.side = side;
  }
  async function turnTo(which, ms = TURN) {
    if (which === side && !busy) return;
    show(which);
    if (which === 'solid') {
      await ready();
      if (!stage) return;
      solid.hidden = false;
    } else await stage?.leave(0);
    if (ms && !calm()) {
      busy = true;
      const to = which === 'solid' ? 1 : 0;
      await solid.animate({ opacity: [1 - to, to] }, ms).finished.catch(() => {});
      busy = false;
    }
    if (side === 'page') solid.hidden = true;
    page.node.inert = side === 'solid';
  }
  sides.addEventListener('change', (e) => turnTo(e.target.value));

  // ---- Near a part
  function toldNear(part) {
    const byName = [solid, list, back].some((it) => it.contains(document.activeElement)) && document.activeElement;
    if (part) {
      if (byName && byName !== back) left = byName.dataset.id ?? null;
      slip.replaceChildren(el('b', '', part.name ?? part.small), part.about ? ` ${part.about}` : '');
      box.dataset.near = part.id;
    } else delete box.dataset.near;
    back.hidden = slip.hidden = !part;
    sides.hidden = Boolean(part);
    measure();
    if (byName && part) back.focus({ preventScroll: true });
    if (byName && !part) settle = () => [...solid.querySelectorAll('button'), ...list.querySelectorAll('button')].find((it) => it.dataset.id === left)?.focus({ preventScroll: true });
    for (const it of page.list.children) it.setAttribute('aria-current', it.dataset.id === part?.id);
    onNear(part);
  }
  let settle = null; // gives the keyboard back its place, once the names are there again
  async function leave(ms) {
    await stage?.leave(ms);
    if (stage?.near) return;
    settle?.();
    settle = null;
  }
  back.addEventListener('click', () => leave());
  // The names under a small picture are the page's: here they go near a part of the model.
  list.addEventListener('click', (e) => {
    const id = e.target.closest('button')?.dataset.id;
    if (!ours || !id) return;
    e.stopPropagation();
    if (stage?.near?.id === id) leave();
    else turnTo('solid').then(() => stage?.visit(id));
  }, true);

  function begin() {
    open = ours = true;
    box.classList.add('on');
    onSide();
    sides.hidden = false;
  }
  new IntersectionObserver((all) => {
    seen = all.at(-1).isIntersecting;
    if (seen) ready().catch(giveUp);
  }, { rootMargin: AHEAD }).observe(box);
  new ResizeObserver(() => measure()).observe(page.node);

  return {
    node: box,
    list,
    model: page.model,
    /** What is simplified in what it shows: the model leaves out other things than the drawing. */
    get simplified() {
      return (ours !== false && model?.simplified) || given.simplified;
    },
    size: page.size,
    fit() {
      page.fit();
      measure();
    },
    draw: page.draw,
    repaint() {
      page.repaint();
      dress([box], style().dark);
      stage?.look(style().dark);
    },
    async enter() {
      // What is still on its way is waited for a moment.
      if (!model) await Promise.race([arriving, new Promise((go) => setTimeout(go, WAIT))]);
      if (model) await ready().catch(giveUp);
      if (!stage) {
        ours = false;
        onSide();
        return page.enter();
      }
      page.enter();
      begin();
      show('solid');
      measure();
      busy = true;
      solid.hidden = false;
      page.node.inert = true;
      const { s, x, y, H } = page.page;
      const ms = calm() ? 0 : RISE;
      if (ms) solid.animate({ opacity: [0, 1] }, { duration: 0.35 * ms, easing: 'ease-in-out' });
      await stage.rise({ s, x, y: y + (high() - H) / 2 }, ms);
      busy = false;
    },
    async show(to) {
      if (!ours) return page.show(to);
      const from = goal;
      goal = to;
      await stage?.leave(200);
      if (goal !== to || !ours) return;
      if (side === 'page') {
        stage?.show(to, about(to), { ms: 0 });
        return page.show(to);
      }
      await ready();
      await stage?.show(to, about(to), { from });
      if (goal === to && ours) page.jump(to);
    },
    jump(to) {
      goal = to;
      if (ours === null && !model) ours = false;
      if (!ours && ours !== null) return page.jump(to);
      if (!open) {
        begin();
        show('solid');
        solid.hidden = false;
        page.node.inert = true;
      }
      page.jump(to);
      ready().then(() => {
        measure();
        stage?.leave(0);
        stage?.show(to, about(to), { ms: 0 });
      }).catch(giveUp);
    },
    leave: (ms) => (ours ? leave(ms) : page.leave(ms)),
    get near() {
      return ours ? Boolean(stage?.near) : page.near;
    },
    get stage() {
      return ours ? goal : page.stage;
    },
    get failed() {
      return page.failed;
    },
  };
}
