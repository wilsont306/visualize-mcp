// A thing in the box, and a line through it: at the left of the line lies the page of a textbook, at the right the thing stands there in 3D. One can move the line; and in 3D, only there, one can go up to each part.
import { FAR, T, V, clamp, mix } from './sheets.js';
import { along, clear, turns, under } from './clear.js';
import { leaf } from './leaf.js';
import { LOW, ROW, slider } from './slider.js';
import { slip } from './slip.js';
import { studio } from './studio.js';

const WAIT = 600;                       // how long the whole page lies there before the line sets out
const THERE = 1050, ON = 850;           // how long the way up to a part takes, and from one to the next
const FOOT = 60;                        // in a wide box a story leaves so many pixels free at the foot, for what is said
const QUICK = 2.5, TURNS = 12, SLOWS = .35;   // so many times as fast a story goes back, and on to where the next step begins, and the farther it is the faster; by how much its pace may change in a second; and over how long it slows down where it comes to rest
const STEP = 120;                       // so many milliseconds of it may one picture take, that one sees a movement and no jumps, however late it is; a slow computer takes longer on the way
const SMOOTH = 14, LEAST = .35;         // while something moves a picture gets only so many of its dots that it is drawn in as many milliseconds, but at least this part of them across and down
const LATE = 30, TIMELY = 18;           // one that takes longer than this gets fewer dots, and if none took longer than that they get more the next time
const AGAIN = 3;                        // so many pixels further back goes the line before a name gives its place back to the letter, so that they do not take turns under a hand that trembles
const FIRM = 5;                         // a hand that goes further than this many pixels while it is down has not clicked
const BESIDE = 16, END = 9;             // what moves in a story is hard to hit: a click so many pixels beside it still counts; and so far around the dot at the end of a name's line one means that name
const FRESH = 400;                      // so long after something else has come up nothing there can be pressed, and on the way up to a part until one is there: a second press in that time was meant for what stood there before
const ease = (u) => 1 - (1 - u) ** 3 * (1 + 3 * u), html = (tag, name) => Object.assign(document.createElement(tag), { className: name }), svg = (tag, use) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in use) e.setAttribute(k, use[k]); return e; };

// `scene`, for example scenes/cell.js: what is in the picture, and all that one can say of it. `calm`: whether the reader wants less movement: then nothing moves by itself, only what he has clicked on. `phone`: a small screen.
//   name, and with it scenes/<name>-parts.js, which cuts the parts · ground(phone): the page under them, as studio.js asks for it
//   parts: { part: [what it is called, what it does] } · own: { a small part: the larger one that it counts as from far }
//   layout(phone): where the reader stands (eye, fit), where the line comes to rest (rest, and grip: how many pixels its handle stands above the lower edge), the names from far (names, over), and
//     near(part, place): what one sees when one goes up to a part. What the layout says of the things above goes before what the scene says.
//   Its page in the book is printed beforehand out of hero/book/<name>.js.
//   story(phone), action: what happens in it, and what its button says; without them there is no button. A story is
//     { end, steps: [{ from, says, still }] }: when each step begins, in seconds, what is said (of several, another one each time), and the moment that shows it best, where it waits for the reader; and when all is over, and everything lies where it does when nothing is told
//     put(light, t): puts everything that moves where it is at `t`, and without a time where it is when nothing is told
//     face(light, turn, shows): turns signs that one shall read from wherever one stands, as the reader has gone round them (`turn` as in near()), and puts there what one sees only up at some parts: `shows` is 1 at those whose near() says so, 0 at all others, and in between on the way; a story without either has none
//     view(t): where one looks from: { at, r, rise, turn } as in near(), and `whole`, from 0 to 1, how much of the way back to the whole picture; or nothing: at the whole picture. With { farther, aside } that is seen from so many
//       times as far off, and moved aside, across and down, in parts of the box, so that the way back and what is said lie over nothing. With { wide, words } one never stands nearer than the box is wide enough for: so many units, and beside them so many pixels for the names, as in `fit`
//     names(t): the names that are there meanwhile, [{ part, says, lit, at, to, ring, free }]: what is not said of one is as it is from far, and one that is `free` stands beside its part, not in the row over the picture
// A name is [part, at, to, ring]: the place its line goes to; where it stands, counted from the middle of what one looks at, in units from far and in parts of what one sees up close; and for a small thing, how large the ring
// around it is, in units: without that its line ends in a dot. Names keep clear of each other, of the line and of the buttons by themselves.
// `at`: the step at which the story goes on, if it was being told when another picture had to take the place of this one.
export function picture(frame, scene, { calm, phone, at: later }) {
  const { parts, own, names, near, eye, fit, rest, grip = phone ? 44 : 63, over } = { ...scene, ...scene.layout(phone) }, gone = new AbortController(), { signal } = gone, book = leaf(frame);
  const stage = frame.appendChild(html('div', 'hero-stage')), light = studio({ ...scene.ground(phone), fine: !phone }), { camera, renderer } = light, canvas = renderer?.domElement ?? html('canvas', ''), marks = stage.appendChild(svg('svg', { class: 'marks', 'aria-hidden': 'true' }));
  const line = slider(stage, { calm, page: 'Textbook', corner: () => (W < 960 ? 14 : 56), rest: () => .5 + rest * k / W, grip, moved(at) { here = at; book.cut(at * W); if (!close && !tale) follow((glide ? line.goal : at) * W); tell?.classList.toggle('covered', !tale && at * W > tell.offsetLeft - (phone ? 26 : line.foot.aside)); wake(); }, through: (e) => press(e) });
  const about = slip(stage, () => leave()), layer = stage.appendChild(html('div', 'names')), tell = scene.story && stage.appendChild(html('div', 'tell covered')), strip = scene.story && stage.appendChild(html('div', 'steps')); let told = null;   // `tell`: the button that begins the story; `strip`: what is said in it, between a button back and one on; `told`: the story itself
  let here = 1, W = 0, H = 0, k = 1, dots = 0, on = false, built = false, tried = false, begun = false, came = 0, stale = true, asked = 0, last = 0;   // `here`: where the line is; `dots`: how many the screen has to a pixel; `built`, `tried`: what is there can be drawn, and all of it has been once; `came`: when it was drawn first; `stale`: it has to be drawn again
  let share = 1, best = 1, slow = 0;    // which part of its dots a picture gets, across and down: now, and at best while something moves; and how long a picture took lately

  /* ---- Where the reader stands: what he looks at, how far off, how steeply, from which side, and how far aside of the middle that is shown ---- */
  const whole = { at: eye.at, far: FAR, rise: eye.rise, turn: 0, shows: 0, aside: [0, 0] }; let view = whole, glide = null, close = null, door = null, home = null;   // `close`: what one has gone up to; `door`: the name or the button by which one went there; `home`: that it gets the focus back, and whether one sees it
  const look = () => {
    const a = view.rise * Math.PI / 180, { at: [x, y, z], far, turn, shows } = view; camera.position.set(x + Math.sin(turn) * Math.cos(a) * far, y + Math.sin(a) * far, z + Math.cos(turn) * Math.cos(a) * far); camera.lookAt(x, y, z);
    camera.near = Math.max(.2, far - 9); camera.far = far + 14; camera.setViewOffset(W, H, -view.aside[0] * W, -view.aside[1] * H, W, H); camera.updateMatrixWorld(); told?.face?.(light, turn, shows); stale = true;
  };
  const scale = () => k * FAR / view.far;   // pixels to a unit, there where one looks
  // Up close, `r` units around the middle of a part fill this many pixels, beside the slip that tells about it.
  const room = () => (phone ? Math.min(H * .36, W * .42) : Math.min(tale ? (H - FOOT) * .46 : H * .43, W * .27)), beside = ({ at, r, rise, turn, shows = 0 }) => ({ at, far: FAR * k * r / room(), rise, turn, shows, aside: phone ? [0, -.07] : tale ? [0, -FOOT / 2 / H] : [.11, 0] });
  // Where a place on the ground of the scene is in the box, as a matrix; and `laid`: the way back from there, for the whole picture. So the book knows how to lie when one has left that.
  const ground = () => { const [a, b, , d, , , , , i, j, , l, m, n, , p] = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements, w = W / 2, h = H / 2; return new T.Matrix4().set((a + d) * w, (i + l) * w, 0, (m + p) * w, (d - b) * h, (l - j) * h, 0, (p - n) * h, 0, 0, 1, 0, d, l, 0, p); }; let laid = null;
  // The drawing has whole dots of the screen, else all its lines would be a little blurred: the rest of the last one is cut off by the box. Says whether it had another size before.
  const size = () => {
    const dot = devicePixelRatio, sharp = Math.min(2, dot), { width, height } = stage.getBoundingClientRect(), [w, h] = [width, height].map((v) => Math.ceil(v * dot - .05) / dot); if (!w || (w === W && h === H && sharp === dots)) return false;
    W = w; H = h; dots = sharp; const foot = H < LOW ? ROW : 0; whole.aside = [0, -foot / 2 / H]; k = Math.min((H - foot) / fit.tall, (W - fit.words) / fit.wide); camera.aspect = W / H; camera.fov = 2 * Math.atan(H / k / 2 / FAR) * 180 / Math.PI; light.resize(W, H, dots); glide = null; arrange(); view = tale ? watch(tale.t) : close ? beside(close) : whole; look(); line.resize(); return true;
  };
  // Part of the way from one view to another, so that one comes nearer at an even pace and what one goes up to stays before one.
  const toward = (from, to, u) => {
    const far = Math.exp(mix(Math.log(from.far), Math.log(to.far), u)), v = Math.abs(from.far - to.far) < .05 * to.far ? u : (far - from.far) / (to.far - from.far), all = (a, b) => a.map((c, i) => mix(c, b[i], v));
    return { at: all(from.at, to.at), far, rise: mix(from.rise, to.rise, u), turn: mix(from.turn, to.turn, u), shows: mix(from.shows, to.shows, u), aside: all(from.aside, to.aside) };
  };
  const fly = (ms) => { const { from, to, long, t } = glide; glide.t = Math.min(1, t + ms / long); view = glide.t < 1 ? toward(from, to, ease(glide.t)) : to; look(); if (view === to) { glide = null; show(); } };
  const go = (to, long) => { glide = { from: view, to, t: 0, long }; stage.classList.add('flies'); wake(); };
  let fresh = 0, soon; const renew = (long = FRESH) => { fresh = performance.now() + long; stage.classList.add('fresh'); clearTimeout(soon); soon = setTimeout(() => stage.classList.remove('fresh'), long); };   // `fresh`: until when that is so
  // Near by all is in 3D: the line goes out of the way, and comes back when one goes back.
  function visit(part, place) {
    const to = near(part, place); if (!to || (part === close?.part && V(...to.at).distanceTo(V(...close.at)) < to.r / 2)) return leave();
    const long = close ? ON : THERE, at = document.activeElement; if (!close && !tale) door = layer.contains(at) ? at : null; renew(long); begin(true); stop(); about.tell(...parts[part]); past.push(...named.splice(names.length)); close = { ...to, part }; for (const n of to.inner) named.push(name(n, true)); point(null); line.aside(); go(beside(to), long);
  }
  // Back to the whole picture. `over`: after the last step of a story; then what has moved in it goes where it belongs on the way.
  function leave(over = false) {
    if (!close && !tale) return; const at = document.activeElement, { t } = tale ?? {}; if (stage.contains(at)) { home = door && { to: door, focusVisible: at.matches(':focus-visible') }; at.blur(); }
    renew(over ? THERE : FRESH); stop(); if (over) after = { t, fast: (told.end - t) / THERE }; close = null; about.close(); point(null); line.back(); follow(line.goal * W); go(whole, THERE);
  }

  /* ---- Names: real buttons, each with a line to a dot on its part ---- */
  // `inner`: one of those that are there up close; `told`: one of a story
  const name = ([part, at, to, ring = 0], inner = false, told = false) => {
    const b = layer.appendChild(html('button', inner ? 'name inner' : told ? 'name told' : 'name')), g = marks.appendChild(svg('g', { class: told ? 'told' : 'off' })), lines = [svg('path', { class: 'under' }), svg('path', {})], dot = svg('circle', { r: 3.4 }); g.append(...lines, dot);
    b.type = 'button'; b.hidden = !told; b.textContent = parts[part][0]; b.addEventListener('click', () => visit(part, at)); b.addEventListener('pointerenter', () => point(part)); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) point(part); }); for (const o of ['pointerleave', 'blur']) b.addEventListener(o, () => point(null));
    return { part, at: V(...at), to, ring, inner, told, b, g, lines, dot };
  };
  let named = names.map((n) => name(n)), past = [], blocks = []; const far = named.slice();   // `far`: those of the whole picture, and after them in `named` those of what one has gone up to; `past`: those that are fading away; `blocks`: what else stands in the box
  const seen = (n, yes) => { n.b.hidden = !yes; n.g.classList.toggle('off', !yes); };
  const block = () => { blocks = [...about.there, ...(tale ? [strip] : [])].map((e) => [e.offsetLeft - 4, e.offsetTop - 4, e.offsetLeft + e.offsetWidth + 4, e.offsetTop + e.offsetHeight + 4]); };
  function show() {
    if (after) stop(); for (const { b, g } of past.splice(0)) { b.remove(); g.remove(); } for (const n of named) if (!n.told) seen(n, !tale && (close ? n.inner : !n.inner && n.on)); if (close || tale) { block(); lay(); } else follow(here * W);
    stage.classList.remove('flies'); if (home) { const { to, focusVisible } = home; if (document.activeElement === document.body) to.focus({ preventScroll: true, focusVisible }); home = null; }
  }
  // Where its part is in the box, and where it would like to stand. `right`: on which side of its part that is
  const stand = (n) => {
    const v = n.at.clone().project(camera), s = n.inner ? room() : scale(), x = W * (.5 + view.aside[0]) + n.to[0] * s; n.wide ||= n.b.offsetWidth; n.px = (v.x + 1) / 2 * W; n.py = (1 - v.y) / 2 * H; n.r = n.ring && Math.max(6, n.ring * scale());
    n.left = close && !phone ? about.wide + 34 : 8; n.row = over && !n.inner && !n.free; n.right = x > n.px; n.x = n.row ? x - n.wide / 2 : n.right ? x : x - n.wide; n.y = H * (.5 + view.aside[1]) + n.to[1] * s;
  };
  // Puts a name there, and draws its line: from its side to its part, or straight from its border, if the part lies over or under it, or another name stands at that side.
  const tie = (n, there) => {
    const { px, py, x, y, r } = n, say = (...at) => at.map((v) => v.toFixed(1)).join(' '), upon = clamp(px, x + 6, x + n.wide - 6), right = px < x + n.wide / 2, from = right ? x - 5 : x + n.wide + 5, beside = clamp(px, x - 19, x + n.wide + 19), over = there.some((m) => Math.abs(m.y - y) < 24 && beside > m.x - 5 && beside < m.x + m.wide + 5), down = py > y ? 12 : -12;
    const way = n.row ? under(n, there) : over ? [upon, y + down] : [beside, y], long = Math.hypot(px - way[0], py - way[1]) || 1, rim = (a, b) => b + (a - b) * Math.min(1, r / long), start = n.row ? `${say(way[0], y + 12)}V${say(way[1])}` : over ? say(...way) : `${say(from, y)}H${say(way[0])}`;
    const d = `M${start}L${say(rim(way[0], px), rim(way[1], py))}${r ? `M${say(px - r, py)}a${say(r, r)} 0 1 0 ${say(2 * r, 0)}a${say(r, r)} 0 1 0 ${say(-2 * r, 0)}` : ''}`;
    n.b.style.transform = `translate(${say(x)}px, ${say(y)}px) translateY(-50%)`; n.b.classList.toggle('before', !n.right); for (const l of n.lines) l.setAttribute('d', d); n.dot.setAttribute('cx', say(px)); n.dot.setAttribute('cy', say(py)); n.dot.classList.toggle('off', !!r);
  };
  // The names up close and those of a story: clear of each other, and of what else stands there
  function lay() { const there = named.filter((n) => !n.b.hidden && (n.inner || n.told)); there.forEach(stand); clear(there, blocks, W, H); for (const n of there) tie(n, there); }
  // Those of the whole picture: worked out once for a size, clear of each other and of the foot of the box, where the handle can go. With them the book, whose letters they take over from
  function arrange() {
    view = whole; look(); laid = ground().invert(); const { high, handle } = line.foot; book.resize({ W, u: k, phone, handle: handle.map((up) => H - up) });
    for (const n of far) { const { hidden } = n.b; n.b.hidden = false; n.wide = n.b.offsetWidth; n.b.hidden = hidden; stand(n); } clear(far, [[0, H - high, W, H]], W, H); for (const n of far) Object.assign(n, { home: n.x, level: n.y }); turns(far, W); for (const n of far) n.on = here * W < n.turn;
  }
  // The line stands at `x`. As soon as it has passed a part the letter in the book gives way to the name in 3D.
  function follow(x) {
    for (const n of far) { const yes = x < n.turn + (n.on ? AGAIN : -AGAIN); if (yes !== n.on) seen(n, n.on = yes); }
    book.push(x, (part) => far.some((n) => n.on && n.part === part)); along(far, x); const there = far.filter((n) => n.on); for (const n of there) tie(n, there);
  }

  /* ---- What happens in it, told in steps (`story` of the scene). Its button stands low at the right as long as the page does not lie over its place; then what is said stands low in the middle, between a button back and one on. Each step plays up to the moment that shows it best, and waits there for the reader. Where one looks from goes along ---- */
  let tale = null, after = null, times = 0;   // `tale`: { t: the moment, step: the one that is said, goes: whether it plays, pace: how many seconds of it go by in one, and on the way back less than none }; `after`: { t, fast }: what is still on its way home when all is over; `times`: how often it was told
  const watch = (t) => { const to = told.view?.(t) ?? {}, { wide = 0, words = 0 } = to, near = to.at && beside({ ...to, r: Math.max(to.r, room() * wide / (W - words)) }); return near ? (to.whole ? toward(near, withdrawn(to), to.whole) : near) : withdrawn(to); }, withdrawn = ({ farther = 1, aside: [x, y] = [0, 0] }) => ({ ...whole, far: whole.far * (phone ? farther : Math.max(farther, H / (H - FOOT))), aside: [x, phone ? whole.aside[1] + y : Math.min(whole.aside[1] + y, -FOOT / 2 / H)] });
  // The names of a story. A name whose text changes keeps the width of the longest it has had, and its place.
  function call(t) {
    const list = told.names?.(t) ?? []; for (const n of named) if (n.told) seen(n, list.some(({ part }) => part === n.part));
    for (const { part, says = parts[part][0], lit = false, ...it } of list) {
      const [, at, to, ring] = names.find(([p]) => p === part) ?? []; let n = named.find((n) => n.told && n.part === part); if (!n) named.push(n = name([part, it.at ?? at, it.to ?? to, it.ring ?? ring], false, true));
      if (it.at) n.at.set(...it.at); if (it.to) n.to = it.to; n.free = it.free; if (it.ring !== undefined) n.ring = it.ring; if (n.lit !== lit) n.b.classList.toggle('on', n.lit = lit); if (n.b.textContent !== says || !n.wide) { n.b.textContent = says; n.b.style.minWidth = `${n.wide = Math.max(n.wide ?? 0, n.b.offsetWidth)}px`; }
    }
  }
  const says = html('p', ''), act = html('button', ''), [prev, next] = [['prev', 'Back'], ['next', 'Next']].map(([name, what]) => { const b = html('button', name); b.type = 'button'; b.setAttribute('aria-label', what); return b; }), final = () => told.steps.length - 1;
  const word = () => { const all = [told.steps[tale.step].says].flat(), last = tale.step === final(); says.textContent = all[times % all.length]; prev.setAttribute('aria-disabled', !tale.step); strip.classList.toggle('done', last); next.setAttribute('aria-label', last ? 'Whole picture' : 'Next'); block(); };
  // `step`: the one it begins with; if that is not the first one, at the moment where it comes to rest.
  function start(step = 0) {
    renew(); begin(true); stop(); close = null; door = act; point(null); about.back(); line.aside(); tale = { t: step ? told.steps[step].still : 0, step, goes: true, pace: 0 }; stage.classList.add('telling');
    next.focus({ preventScroll: true, focusVisible: document.activeElement.matches(':focus-visible') }); word(); go(watch(tale.t), THERE);
  }
  // One step on or back, also while the one before still goes on. After the last one one is back at the whole picture.
  function step(by) { if (!tale || tale.step + by < 0) return; if (tale.step + by > final()) { times++; return leave(true); } tale.step += by; tale.goes = true; word(); wake(); }
  function stop() {
    if (!tale && !after) return; tale = after = null; stage.classList.remove('telling'); says.textContent = ''; for (const part in light.parts) light.mark(part); told.put(light);
    named = named.filter((n) => { if (n.told) { n.b.remove(); n.g.remove(); } return !n.told; });
  }
  // A step goes at its own pace, back it goes quicker, and also on to where it begins. Wherever one presses, it changes its pace, turns round and comes to rest without a jerk.
  function play(ms) {
    const { from, still } = told.steps[tale.step], s = ms / 1000, left = still - tale.t, far = left < 0 ? -left : from - tale.t, fast = far > 0 ? Math.max(QUICK, far) : 1;
    const change = Math.sign(left) * Math.min(fast, .15 * fast + Math.abs(left) / SLOWS) - tale.pace, most = TURNS * s, by = (tale.pace += clamp(change, -most, most)) * s;
    if (by * left >= left * left && Math.abs(change) <= most) Object.assign(tale, { t: still, goes: false, pace: 0 }); else tale.t += by;   // one who is still too fast there goes past it and comes back
    told.put(light, tale.t); call(tale.t); const there = watch(tale.t); if (glide) glide.to = there; else { view = there; look(); }
  }
  const settle = (ms) => { after.t = Math.min(told.end, after.t + ms * after.fast); told.put(light, after.t); };
  if (tell) {
    const icon = (...lines) => `<svg viewBox="0 0 16 16" aria-hidden="true">${lines.map((d) => `<path d="${d}"/>`).join('')}</svg>`;
    tell.append(act); act.type = 'button'; act.innerHTML = `${icon('M5 3.2v9.6L12.6 8z')}<span></span>`; act.lastChild.textContent = scene.action; act.addEventListener('click', () => start());
    strip.append(prev, says, next); strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', scene.action); says.setAttribute('role', 'status'); prev.innerHTML = icon('M13 8H3.5M7.5 3.5 3 8l4.5 4.5'); next.innerHTML = icon('M3 8h9.5M8.5 3.5 13 8l-4.5 4.5', 'M3 8.5 6.5 12 13 4.5'); prev.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  }

  /* ---- Pointing: a part and its name light up, the others go a little paler ---- */
  let lit = null, aim = null, down = null; const pale = {};
  function point(part) { if (part === lit) return; lit = part; stage.classList.toggle('aim', !!part); for (const n of named) { const it = n.part === part; n.b.classList.toggle('on', it || !!n.lit); for (const e of [n.b, n.g]) e.classList.toggle('dim', !!part && !it); } wake(); }
  // The part at a place in the box, and where on it that is: at the end of a name's line, or in its ring, the part with that name. A small part counts as the one it belongs to, until one is near enough to see it. `story` is what moves in a story.
  // `now`: it has to be known at once; otherwise the answer may be that nobody knows yet.
  const found = ([x, y], now = true) => {
    const n = !tale && !glide && named.find((n) => !n.b.hidden && Math.hypot(n.px - x, n.py - y) < Math.max(END, n.r)); if (n) return { part: n.part, at: n.at.toArray() };
    const it = light.pick(x / W * 2 - 1, 1 - y / H * 2, now); if (it === undefined) return; const { part: id, at } = it ?? {}, part = close && (id === close.part || close.inner.some(([part]) => part === id)) ? id : own[id] ?? id; return parts[part] || id === 'story' ? { part, at } : null;
  };
  const fade = (ms) => {
    let busy = false; for (const [id, { faint }] of Object.entries(light.parts)) { const to = !lit || id === lit || own[id] === lit || own[lit] === id ? 0 : .34, v = pale[id] ?? 0; if (v === to) continue; const now = best < .7 || Math.abs(to - v) < .01 ? to : mix(v, to, 1 - Math.exp(-ms / 70)); faint.value = pale[id] = now; busy ||= now !== to; stale = true; } return busy;
  };
  const place = (e) => { const { left, top } = stage.getBoundingClientRect(); return [e.clientX - left, e.clientY - top]; };
  // In the book nothing can be pressed. While a story is told, a click on what it is about, or beside everything, is one on its button.
  const press = (e) => {
    aim = null; if (place(e)[0] < here * W) return; const [x, y] = place(e), it = found([x, y]), around = () => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => found([x + BESIDE * Math.cos(i * Math.PI / 4), y + BESIDE * Math.sin(i * Math.PI / 4)])?.part === 'story');
    if (tale && (!it || it.part === 'story' || around())) step(1); else if (it) visit(it.part, it.at); else leave();
  };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { aim = place(e); wake(); } }, { signal }); canvas.addEventListener('pointerleave', () => { aim = null; point(null); }, { signal });
  canvas.addEventListener('pointerdown', (e) => { down = place(e); }, { signal }); canvas.addEventListener('click', (e) => { const [x, y] = place(e), from = down ?? [x, y]; down = null; if (Math.hypot(x - from[0], y - from[1]) <= FIRM) press(e); }, { signal }); 
  // The arrow keys go from step to step too, unless something else on the page has the keyboard.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') leave(); const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key], at = document.activeElement; if (!tale || !by || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !(at === document.body ? on : stage.contains(at))) return;
    e.preventDefault(); if (!e.repeat) step(by);
  }, { signal });
  // A press made too soon does nothing at all, also where a slow computer hears of it later: it marks no words and takes no focus. Nor does the second one of a double click, however slow, or a key that is held down; only from step to step one may press as fast as one likes.
  for (const type of ['pointerdown', 'mousedown', 'click']) stage.addEventListener(type, (e) => { if ((e.detail || type === 'pointerdown') && (e.timeStamp < fresh || (e.detail > 1 && !strip?.contains(e.target)))) { e.preventDefault(); e.stopPropagation(); } }, true);
  stage.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); });

  /* ---- Drawing: only while something moves, and not for the line, which only cuts the book. A computer that cannot keep up gets a softer picture until everything stands still again ---- */
  const draw = () => { stale = false; book.lie(view === whole ? null : ground().multiply(laid).elements); if (tale) lay(); light.draw(scale(), share); };
  function wake() { if (!asked && built) asked = requestAnimationFrame(turn); }
  function turn(t) {
    asked = 0; const gap = last ? t - last : 16, ms = Math.min(gap, STEP); last = t; if (aim && !glide && !tale) { const it = found(aim, false); if (it !== undefined) { point(it && it.part !== close?.part ? it.part : null); aim = null; } }
    const crossing = line.turn(ms), plays = !!tale?.goes; if (plays) play(ms); if (after) settle(ms); if (glide) fly(ms); const goes = !!glide || plays, fades = fade(ms);
    if (goes) { slow = mix(slow || gap, gap, .15); if (slow > LATE && best > LEAST) { best = Math.max(LEAST, best * .8); slow = 0; } } else { if (slow && slow < TIMELY) best = Math.min(1, best * 1.25); slow = 0; }
    if (share !== (goes ? best : 1)) { share = goes ? best : 1; stale = true; }
    if (stale) draw(); if (crossing || goes || fades) wake(); else { last = 0; light.look()?.then(() => { if (aim) wake(); }); }
  }
  // The line sets out when the picture is there and someone looks at it.
  const begin = (now) => { if (tried && !begun && (on || now)) { begun = true; line.open(Math.max(0, WAIT - performance.now() + came)); } };
  const still = (yes) => { for (const e of [layer, tell]) if (e) e.inert = yes; }; size(); show(); still(true);
  // Until now one sees the page in the book, and without 3D that is all. The parts come one by one from the worker, which cuts them beside the page; then all of it is lit, once, and drawn, under the page.
  let worker = null; const ready = new Promise((done, fail) => {
    if (!renderer) return done(); worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' }); worker.onerror = ({ message }) => fail(new Error(message ?? 'hero/worker.js did not load'));
    worker.onmessage = async ({ data }) => {
      if (data) { light.add(data); return; }
      try { worker.terminate(); told = scene.story?.(phone); await prepare(); if (signal.aborted) return; still(false); stage.prepend(canvas); came = performance.now(); } catch (error) { return fail(error); }   // nobody else would hear of it
      done(); await rehearse();
    };
    worker.postMessage({ scene: scene.name, phone });
  });
  async function prepare() { built = false; told?.put(light); await light.prepare(); if (signal.aborted) return; if (tale) told.put(light, tale.t); built = true; draw(); }
  // While the page still lies there: all that one would otherwise wait for when one goes near for the first time.
  async function rehearse() { near(...names[0]); const long = await light.rehearse(scale()); if (signal.aborted) return; best = clamp(Math.sqrt(SMOOTH / long), LEAST, 1); tried = true; begin(); wake(); if (later !== undefined) start(later); later = undefined; }
  canvas.addEventListener('webglcontextrestored', async () => { await prepare(); if (!signal.aborted) rehearse(); }, { signal });
  return {
    ready, get at() { return tale?.step ?? later; }, play() { on = true; begin(); }, pause() { on = false; }, resize() { if (size()) { show(); if (built) draw(); } },
    off() { gone.abort(); worker?.terminate(); cancelAnimationFrame(asked); light.off(); canvas.remove(); stage.remove(); book.off(); },
  };
}
