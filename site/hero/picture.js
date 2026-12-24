// A drawing in the box, and a line through it: at the left of the line it is printed as in a textbook, at the right it stands there in 3D. One can move the line, and go up to each part.
import { FAR, V, clamp, mix, smooth } from './sheets.js';
import { slider } from './slider.js';
import { slip } from './slip.js';
import { studio } from './studio.js';

const THERE = 820, ON = 640;            // how long the way up to a part takes, and from one to the next
const FIRM = 5;                         // a hand that goes further than this many pixels while it is down has not clicked
const BESIDE = 16;                      // what moves in a story is hard to hit: a click so many pixels beside it still counts
const CLEAR = [26, 52];                 // how many pixels the handle of the line, and what stands at its foot, need beside the button: on a phone, and else
const ease = (u) => smooth(0, 1, u), html = (tag, name) => Object.assign(document.createElement(tag), { className: name }), svg = (tag, use) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in use) e.setAttribute(k, use[k]); return e; };

// `scene`, for example scenes/cell.js: what is in the picture, and all that one can say of it. `calm`: whether the reader wants less movement. `phone`: a small screen.
//   name, and with it scenes/<name>-parts.js, which cuts the parts · ground(phone): the page under them, as studio.js asks for it
//   parts: { part: [what it is called, what it does] } · own: { a small part: the larger one that it counts as from far }
//   layout(phone): where the reader stands (eye, fit), where the line comes to rest (rest, and grip: how many pixels its handle stands above the lower edge), the names from far (names, over), and
//     near(part, place): what one sees when one goes up to a part. What the layout says of the things above goes before what the scene says.
//   story(phone), action: what happens in it, and what its button says; without them there is no button. A story is
//     { end, steps: [{ from, says, still }] }: when it is over, and when each step begins, what is said, and the moment that shows it best, in seconds
//     put(light, t): puts everything that moves where it is at `t`, and without a time where it is when nothing is told
//     view(t): where one looks from: { at, r, rise, turn } as in near(), and `whole`, from 0 to 1, how much of the way back to the whole picture; or nothing: at the whole picture
//     names(t): the names that are there meanwhile, [{ part, says, lit, at, to }]: what is not said of one is as it is from far
export function picture(frame, scene, { calm, phone }) {
  const { parts, own, names, near, eye, fit, rest, grip = phone ? 44 : 63, over } = { ...scene, ...scene.layout(phone) }, gone = new AbortController(), { signal } = gone;
  const stage = frame.appendChild(html('div', 'hero-stage drawn')), light = studio({ ...scene.ground(phone), fine: !phone }), { camera, renderer } = light, canvas = renderer?.domElement ?? html('canvas', ''), marks = stage.appendChild(svg('svg', { class: 'marks', 'aria-hidden': 'true' }));
  const line = slider(stage, { calm, page: 'Textbook', rest: () => .5 + rest * k / W, grip: `calc(100% - ${grip}px)`, moved(at) { light.line = at; tell?.classList.toggle('covered', !tale && at * W > tell.offsetLeft - CLEAR[+!phone]); cut = true; wake(); }, through: (e) => press(e) });
  const about = slip(stage, () => leave()), layer = stage.appendChild(html('div', 'names')), tell = scene.story && stage.appendChild(html('div', 'tell covered')); let told = null;   // `tell`: the button of the story and what is said; `told`: the story itself
  let W = 0, H = 0, k = 1, on = false, built = false, begun = false, stale = true, cut = false, asked = 0, last = 0, slow = 0; const full = Math.min(2, devicePixelRatio); let dots = full;   // `stale`: the picture has to be drawn again; `cut`: only the line has moved

  /* ---- Where the reader stands: what he looks at, how far off, how steeply, from which side, and how far aside of the middle that is shown ---- */
  const whole = { at: eye.at, far: FAR, rise: eye.rise, turn: 0, aside: [0, 0] }; let view = whole, glide = null, close = null, home = null;   // `close`: what one has gone up to; `home`: the name that gets the focus back
  const look = () => {
    const a = view.rise * Math.PI / 180, { at: [x, y, z], far, turn } = view; camera.position.set(x + Math.sin(turn) * Math.cos(a) * far, y + Math.sin(a) * far, z + Math.cos(turn) * Math.cos(a) * far); camera.lookAt(x, y, z);
    camera.near = Math.max(.2, far - 9); camera.far = far + 14; camera.setViewOffset(W, H, -view.aside[0] * W, -view.aside[1] * H, W, H); camera.updateMatrixWorld(); stale = true;
  };
  const scale = () => k * FAR / view.far;   // pixels to a unit, there where one looks
  // Up close, `r` units around the middle of a part fill this many pixels, beside the slip that tells about it.
  const room = () => (phone ? Math.min(H * .36, W * .42) : Math.min(H * .43, W * .27)), beside = ({ at, r, rise, turn }) => ({ at, far: FAR * k * r / room(), rise, turn, aside: phone ? [0, -.07] : tale ? [0, 0] : [.11, 0] });
  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight; k = Math.min(H / fit.tall, (W - fit.words) / fit.wide); camera.aspect = W / H; camera.fov = 2 * Math.atan(H / k / 2 / FAR) * 180 / Math.PI; light.resize(W, H, dots); glide = null; view = tale ? watch(tale.t) : close ? beside(close) : whole; look(); line.resize();
  };
  // Part of the way from one view to another, so that one comes nearer at an even pace and what one goes up to stays before one.
  const toward = (from, to, u) => {
    const far = Math.exp(mix(Math.log(from.far), Math.log(to.far), u)), v = Math.abs(from.far - to.far) < .05 * to.far ? u : (far - from.far) / (to.far - from.far), all = (a, b) => a.map((c, i) => mix(c, b[i], v));
    return { at: all(from.at, to.at), far, rise: mix(from.rise, to.rise, u), turn: mix(from.turn, to.turn, u), aside: all(from.aside, to.aside) };
  };
  const fly = (ms) => { glide.t = Math.min(1, glide.t + ms / glide.long); view = toward(glide.from, glide.to, ease(glide.t)); look(); if (glide.t === 1) { glide = null; show(); } };
  const go = (to, long) => { if (calm.matches) { glide = null; view = to; look(); show(); } else { glide = { from: view, to, t: 0, long }; hide(); } wake(); };
  // Near by all is in 3D: the line goes out of the way, and comes back when one goes back.
  function visit(part, place) {
    const to = near(part, place); if (!to || (part === close?.part && V(...to.at).distanceTo(V(...close.at)) < to.r / 2)) return leave();
    begin(true); stop(); const long = close ? ON : THERE; about.tell(...parts[part], layer); for (const { b, g } of named.splice(names.length)) { b.remove(); g.remove(); } close = { ...to, part }; for (const n of to.inner) named.push(name(...n, true)); point(null); line.aside(); go(beside(to), long);
  }
  function leave() { if (!close && !tale) return; stop(); close = null; home = about.close(); point(null); line.back(); go(whole, THERE); }

  /* ---- Names: real buttons, each with a line to a dot on its part ---- */
  // `at`: the place its line goes to; `to`: where it stands, counted from the middle of what one looks at: in units from far, and up close, for `inner` names, in parts of what one sees
  const name = (part, at, to, inner = false, told = false) => {
    const b = layer.appendChild(html('button', inner ? 'name inner' : 'name')), g = marks.appendChild(svg('g', {})), under = g.appendChild(svg('path', { class: 'under' })), over = g.appendChild(svg('path', {})), dot = g.appendChild(svg('circle', { r: 3.4 }));
    b.type = 'button'; b.textContent = parts[part][0]; b.addEventListener('click', () => visit(part, at)); for (const o of ['pointerenter', 'focus']) b.addEventListener(o, () => point(part)); for (const o of ['pointerleave', 'blur']) b.addEventListener(o, () => point(null));
    return { part, at: V(...at), to, inner, told, b, g, under, over, dot };
  };
  let named = names.map((n) => name(...n));   // those from far, and after them those of what one has gone up to
  const seen = (n, here) => { n.b.hidden = !here; n.g.classList.toggle('off', !here); }, hide = () => { for (const n of named) if (!n.told) seen(n, false); };
  function show() { for (const n of named) if (!n.told) seen(n, !tale && n.inner === !!close); lay(); if (home) { if (document.activeElement === document.body) home.focus({ preventScroll: true }); home = null; } }
  function lay() {
    const cx = W * (.5 + view.aside[0]), cy = H * (.5 + view.aside[1]);
    for (const n of named) {
      if (n.b.hidden) continue; const v = n.at.clone().project(camera), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, w = n.wide ||= n.b.offsetWidth, s = n.inner ? room() : scale(), tx = cx + n.to[0] * s, ty = clamp(cy + n.to[1] * s, 16, H - 16), above = over && !n.inner, right = tx > x;   // on which side of its part it stands
      const at = clamp(above ? tx - w / 2 : right ? tx : tx - w, n.inner && !phone ? about.wide + 34 : 8, W - 8 - w), from = right ? at - 5 : at + w + 5, d = `${above ? `M${(at + w / 2).toFixed(1)} ${(ty + 12).toFixed(1)}V${(ty + 20).toFixed(1)}` : `M${from.toFixed(1)} ${ty.toFixed(1)}H${(from + (right ? -14 : 14)).toFixed(1)}`}L${x.toFixed(1)} ${y.toFixed(1)}`;
      n.b.style.transform = `translate(${at.toFixed(1)}px, ${ty.toFixed(1)}px) translateY(-50%)`; n.b.classList.toggle('before', !right); n.under.setAttribute('d', d); n.over.setAttribute('d', d); n.dot.setAttribute('cx', x.toFixed(1)); n.dot.setAttribute('cy', y.toFixed(1));
    }
  }

  /* ---- What happens in it, told in steps (`story` of the scene): one button low at the right, there as long as the page does not lie over its place, and beside it what is said. Where one looks from goes along ---- */
  let tale = null, times = 0;   // `tale`: { t: the moment, step, goes: whether it plays }; `times`: how often it was told
  const watch = (t) => { const to = told.view?.(t); return !to ? whole : to.whole ? toward(beside(to), whole, to.whole) : beside(to); };
  // The names of a story. A name whose text changes keeps the width of the longest it has had, and its place.
  function call(t) {
    const list = told.names?.(t) ?? []; for (const n of named) if (n.told) seen(n, list.some(({ part }) => part === n.part));
    for (const { part, says = parts[part][0], lit = false, ...it } of list) {
      const [, at, to] = names.find(([p]) => p === part) ?? []; let n = named.find((n) => n.told && n.part === part); if (!n) named.push(n = name(part, it.at ?? at, it.to ?? to, false, true));
      if (it.at) n.at.set(...it.at); if (it.to) n.to = it.to; if (n.lit !== lit) n.b.classList.toggle('on', n.lit = lit); if (n.b.textContent !== says || !n.wide) { n.b.textContent = says; n.b.style.minWidth = `${n.wide = Math.max(n.wide ?? 0, n.b.offsetWidth)}px`; }
    }
  }
  const says = html('p', ''), act = html('button', ''), word = (text, label = 'Pause') => { if (text !== null) says.textContent = Array.isArray(text) ? text[times % text.length] : text; act.lastChild.textContent = label; act.classList.toggle('goes', label === 'Pause'); };
  function start() { begin(true); close = null; point(null); about.back(); line.aside(); tale = { t: 0, step: -1, goes: !calm.matches }; stage.classList.add('telling'); hide(); if (calm.matches) return next(); word(null); go(watch(0), THERE); }
  function stop() {
    if (!tale) return; tale = null; stage.classList.remove('telling'); for (const part in light.parts) light.mark(part); told.put(light); word('', scene.action);
    named = named.filter((n) => { if (n.told) { n.b.remove(); n.g.remove(); } return !n.told; });
  }
  // Without movement: one step after the other, each at the moment that shows it best.
  function next() { const step = told.steps[++tale.step]; if (!step) return end(); tale.t = step.still; told.put(light, tale.t); call(tale.t); view = watch(tale.t); look(); word(step.says, told.steps[tale.step + 1] ? 'Next' : 'Back'); wake(); }
  function end() { times++; leave(); }
  function play(ms) {
    tale.t += ms / 1000; if (tale.t >= told.end) return end(); told.put(light, tale.t); call(tale.t); const step = told.steps.findLastIndex(({ from }) => tale.t >= from), to = watch(tale.t); if (step !== tale.step) word(told.steps[tale.step = step].says);
    if (glide) glide.to = to; else { view = to; look(); }
  }
  tell?.append(says, act); act.type = 'button'; says.setAttribute('role', 'status'); act.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6L12.6 8z"/><path d="M5 3.5v9M11 3.5v9"/></svg><span></span>'; word('', scene.action);
  act.addEventListener('click', () => { if (!tale) start(); else if (calm.matches) next(); else { tale.goes = !tale.goes; word(null, tale.goes ? 'Pause' : 'Go on'); wake(); } });

  /* ---- Pointing: a part and its name light up, the others go a little paler ---- */
  let lit = null, aim = null, down = null; const pale = {};
  function point(part) { if (part === lit) return; lit = part; stage.classList.toggle('aim', !!part); for (const n of named) { const it = n.part === part; n.b.classList.toggle('on', it || !!n.lit); for (const e of [n.b, n.g]) e.classList.toggle('dim', !!part && !it); } wake(); }
  // The part at a place in the box, and where on it that is. A small part counts as the one it belongs to, until one is near enough to see it. `story` is what moves in a story.
  const found = ([x, y]) => { const { part: id, at } = light.pick(x / W * 2 - 1, 1 - y / H * 2) ?? {}, part = close && (id === close.part || close.inner.some(([part]) => part === id)) ? id : own[id] ?? id; return parts[part] || id === 'story' ? { part, at } : null; };
  const fade = (ms) => {
    let busy = false; for (const [id, { faint }] of Object.entries(light.parts)) { const to = !lit || id === lit || own[id] === lit || own[lit] === id ? 0 : .34, v = pale[id] ?? 0; if (v === to) continue; const now = calm.matches || Math.abs(to - v) < .01 ? to : mix(v, to, 1 - Math.exp(-ms / 70)); faint.value = pale[id] = now; busy ||= now !== to; stale = true; } return busy;
  };
  const place = (e) => { const { left, top } = stage.getBoundingClientRect(); return [e.clientX - left, e.clientY - top]; };
  // While a story is told, a click on what it is about, or beside everything, is one on its button.
  const press = (e) => {
    aim = null; const [x, y] = place(e), it = found([x, y]), around = () => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => found([x + BESIDE * Math.cos(i * Math.PI / 4), y + BESIDE * Math.sin(i * Math.PI / 4)])?.part === 'story');
    if (tale && (!it || it.part === 'story' || around())) act.click(); else if (it) visit(it.part, it.at); else leave();
  };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { aim = place(e); wake(); } }, { signal }); canvas.addEventListener('pointerleave', () => { aim = null; point(null); }, { signal });
  canvas.addEventListener('pointerdown', (e) => { down = place(e); }, { signal }); canvas.addEventListener('click', (e) => { const [x, y] = place(e); if (e.detail < 2 && (!down || Math.hypot(x - down[0], y - down[1]) <= FIRM)) press(e); }, { signal }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); }, { signal });

  /* ---- Drawing: only while something moves. A computer that cannot keep up gets a softer picture until everything stands still again. ---- */
  const draw = () => { stale = cut = false; if (glide || tale) lay(); light.draw(scale()); };
  function wake() { if (!asked && built) asked = requestAnimationFrame(turn); }
  function turn(t) {
    asked = 0; const gap = last ? t - last : 16, ms = Math.min(250, gap); last = t; if (aim && !glide && !tale) { const it = found(aim); point(it && it.part !== close?.part ? it.part : null); aim = null; }
    const crossing = line.turn(ms), coming = light.settle(calm.matches ? Infinity : ms), plays = !!tale?.goes && on; if (plays) play(ms); if (glide) fly(ms); const moving = fade(ms) || !!glide || plays; if (moving) slow = mix(slow, gap, .1);
    const sharp = !moving ? full : slow > 26 && dots > 1 ? Math.max(1, dots - .5) : dots; if (sharp !== dots) { dots = sharp; slow = 0; light.resize(W, H, dots); stale = true; }
    if (stale) draw(); else if (cut || coming) { cut = false; light.join(); } if (crossing || coming || moving) wake(); else last = 0;
  }
  // The line sets out when the picture is there and someone looks at it.
  const begin = (now) => { if (built && !begun && (on || now || calm.matches)) { begun = true; line.open(); } };
  const still = (yes) => { layer.inert = yes; if (tell) tell.inert = yes; }; size(); show(); still(true);
  // Until now one sees the still picture, with the names on it, and without 3D that is all. The parts come one by one from the worker, which cuts them beside the page; then all of it is lit, once, and drawn.
  let worker = null; const ready = new Promise((done, fail) => {
    if (!renderer) return done(); worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' }); worker.onerror = fail; worker.onmessage = async ({ data }) => { if (data) { light.add(data); return; } worker.terminate(); told = scene.story?.(phone); await prepare(); if (signal.aborted) return; still(false); stage.prepend(canvas); begin(); done(); };
    worker.postMessage({ scene: scene.name, phone });
  });
  async function prepare() { built = false; told?.put(light); await light.prepare(); if (signal.aborted) return; if (tale) told.put(light, tale.t); built = true; draw(); }
  canvas.addEventListener('webglcontextrestored', prepare, { signal });
  return {
    ready, play() { on = true; begin(); if (tale) wake(); }, pause() { on = false; }, resize() { if (stage.clientWidth) { size(); show(); if (built) draw(); } },
    calm() { if (tale) leave(); else if (calm.matches && glide) go(glide.to); begin(); }, off() { gone.abort(); worker?.terminate(); cancelAnimationFrame(asked); light.off(); canvas.remove(); stage.remove(); },
  };
}
