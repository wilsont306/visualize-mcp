// A drawing in the box. It opens as a flat page with its names, rises into 3D a moment after it is seen, and lets one go up to each of its parts.
import { T, V, clamp, mix, smooth } from './sheets.js';
import { slip } from './slip.js';
import { studio } from './studio.js';

const FAR = 14.6;                       // how far off the reader stands from the whole picture
const HOLD = 1500, UP = 1200, DOWN = 900, THERE = 820, ON = 640;   // how long the page lies still at first, rises, lies down again; how long the way up to a part takes, and from one to the next
const ease = (u) => smooth(0, 1, u), html = (tag, name) => Object.assign(document.createElement(tag), { className: name }), svg = (tag, use) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in use) e.setAttribute(k, use[k]); return e; };

// `scene`: scenes/cell.js says what it has to hold. `calm`: whether the reader wants less movement. `phone`: a small screen.
export function picture(frame, scene, { calm, phone }) {
  const { parts, own, names, near, eye, fit } = scene.layout(phone), hop = scene.hop ?? {}, gone = new AbortController(), { signal } = gone;
  const stage = frame.appendChild(html('div', 'hero-stage drawn')), light = studio({ ...scene.ground(phone), fine: !phone }), { camera, renderer } = light, canvas = stage.appendChild(renderer.domElement);
  const marks = stage.appendChild(svg('svg', { class: 'marks', 'aria-hidden': 'true' })), layer = stage.appendChild(html('div', 'names'));
  let W = 0, H = 0, k = 1, on = false, built = false, stale = true, asked = 0, last = 0, slow = 0, still = calm.matches; const full = Math.min(2, devicePixelRatio); let dots = full;

  /* ---- Where the reader stands: what he looks at, how far off, how steeply, from which side, and how far aside of the middle that is shown ---- */
  const whole = { at: eye.at, far: FAR, rise: eye.rise, turn: 0, aside: [0, 0] }; let view = whole, glide = null, close = null, home = null;   // `close`: the part one has gone up to; `home`: the name that gets the focus back
  const look = () => {
    const a = view.rise * Math.PI / 180, { at: [x, y, z], far, turn } = view; camera.position.set(x + Math.sin(turn) * Math.cos(a) * far, y + Math.sin(a) * far, z + Math.cos(turn) * Math.cos(a) * far); camera.lookAt(x, y, z);
    camera.near = Math.max(.2, far - 9); camera.far = far + 14; camera.setViewOffset(W, H, -view.aside[0] * W, -view.aside[1] * H, W, H); camera.updateMatrixWorld();
  };
  const scale = () => k * FAR / view.far;   // pixels to a unit, there where one looks
  // so that `r` units around a part fill the room beside the slip that tells about it
  const beside = (part) => { const { at, r, rise = 52, turn = 0 } = near[part], room = phone ? Math.min(H * .36, W * .42) : Math.min(H * .43, W * .27); return { at, far: FAR * k * r / room, rise, turn, aside: phone ? [0, -.07] : [.11, 0] }; };
  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight; k = Math.min(H / fit.tall, (W - fit.words) / fit.wide); camera.aspect = W / H; camera.fov = 2 * Math.atan(H / k / 2 / FAR) * 180 / Math.PI; light.resize(W, H, dots); glide = null; view = close ? beside(close) : whole; look();
  };
  const fly = (ms) => {
    const { from, to, long } = glide, u = ease(glide.t = Math.min(1, glide.t + ms / long)), far = Math.exp(mix(Math.log(from.far), Math.log(to.far), u)), v = Math.abs(from.far - to.far) < .05 * to.far ? u : (far - from.far) / (to.far - from.far), all = (a, b) => a.map((c, i) => mix(c, b[i], v));
    view = { at: all(from.at, to.at), far, rise: mix(from.rise, to.rise, u), turn: mix(from.turn, to.turn, u), aside: all(from.aside, to.aside) }; look(); if (glide.t === 1) { glide = null; show(); }
  };
  const go = (to, long) => { if (still) { glide = null; view = to; look(); show(); } else { glide = { from: view, to, t: 0, long }; hide(); } wake(); };
  function visit(part) { if (!near[part] || part === close) return leave(); const long = close ? ON : THERE; close = part; point(null); about.tell(...parts[part], layer); go(beside(part), long); }
  function leave() { if (!close) return; close = null; home = about.close(); point(null); go(whole, THERE); }

  /* ---- Names: real buttons, each with a line to a dot on its part ---- */
  // `at`: the place its line goes to; `to`: where it stands, counted from the middle of what one looks at, in the measure of the picture; `inside`: only shown when one has gone up to that part
  const name = (part, at, to, inside) => {
    const b = layer.appendChild(html('button', inside ? 'name inner' : 'name')), line = marks.appendChild(svg('g', {})), under = line.appendChild(svg('path', { class: 'under' })), over = line.appendChild(svg('path', {})), dot = line.appendChild(svg('circle', { r: 3.4 }));
    b.type = 'button'; b.textContent = parts[part][0]; b.addEventListener('click', () => visit(part)); for (const o of ['pointerenter', 'focus']) b.addEventListener(o, () => point(part)); for (const o of ['pointerleave', 'blur']) b.addEventListener(o, () => point(null));
    return { part, at: V(...at), to, inside, b, line, under, over, dot };
  };
  const named = [...names.map((n) => name(...n, null)), ...Object.entries(near).flatMap(([part, { inner = [] }]) => inner.map((n) => name(...n, part)))];
  const seen = (n, here) => { n.b.hidden = !here; n.line.classList.toggle('off', !here); }, hide = () => { for (const n of named) seen(n, false); };
  function show() { for (const n of named) seen(n, n.inside === close); stale = true; if (home) { if (document.activeElement === document.body) home.focus({ preventScroll: true }); home = null; } }
  function lay() {
    const s = scale(), cx = W * (.5 + view.aside[0]), cy = H * (.5 + view.aside[1]);
    for (const n of named) {
      if (n.b.hidden) continue; const v = light.now(n.at.clone(), hop[own[n.part] ?? n.part]).project(camera), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, w = n.wide ||= n.b.offsetWidth, tx = cx + n.to[0] * s, ty = clamp(cy + n.to[1] * s, 16, H - 16), right = tx > x;   // on which side of its part it stands
      const at = clamp(right ? tx : tx - w, n.inside && !phone ? about.wide + 34 : 8, W - 8 - w), from = right ? at - 5 : at + w + 5, d = `M${from.toFixed(1)} ${ty.toFixed(1)}H${(from + (right ? -14 : 14)).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`;
      n.b.style.transform = `translate(${at.toFixed(1)}px, ${ty.toFixed(1)}px) translateY(-50%)`; n.under.setAttribute('d', d); n.over.setAttribute('d', d); n.dot.setAttribute('cx', x.toFixed(1)); n.dot.setAttribute('cy', y.toFixed(1));
    }
  }

  /* ---- Rising out of the page, and lying down in it again ---- */
  const as = stage.appendChild(html('div', 'as')), ways = ['Textbook', '3D'].map((text, i) => { const b = as.appendChild(html('button', '')); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => raise(i)); return b; });
  as.setAttribute('role', 'group'); as.setAttribute('aria-label', 'Show it as'); let rising = null, first = true; const press = (to) => ways.forEach((b, i) => b.setAttribute('aria-pressed', i === to)); press(0);
  function raise(to, wait = 0) { first = false; rising = { from: light.rise, to, t: -wait, long: to ? UP : DOWN }; if (still) grow(1e4); if (!wait) press(to); wake(); }
  function grow(ms) { const was = rising.t; rising.t += ms; if (rising.t < 0) return; if (was < 0) press(rising.to); const u = Math.min(1, rising.t / rising.long); light.rise = mix(rising.from, rising.to, u); stale = true; if (u === 1) rising = null; }
  const begin = () => { if (on && built && first) raise(1, still ? 0 : HOLD); };

  const about = slip(stage, () => leave());

  /* ---- Pointing: a part and its name light up, the others go a little paler ---- */
  let lit = null, aim = null; const pale = {};
  function point(part) { if (part === lit) return; lit = part; stage.classList.toggle('aim', !!part); for (const n of named) { const it = n.part === part; n.b.classList.toggle('on', it); for (const e of [n.b, n.line]) e.classList.toggle('dim', !!part && !it); } wake(); }
  // from far a small part counts as the one it belongs to
  const found = ([x, y]) => { const id = light.pick(x / W * 2 - 1, 1 - y / H * 2); return !id ? null : close && near[close].inner?.some(([part]) => part === id) ? id : own[id] ?? (parts[id] ? id : null); };
  const fade = (ms) => {
    let busy = false; for (const [id, { own: u }] of Object.entries(light.parts)) { const to = !lit || id === lit || own[id] === lit || own[lit] === id ? 0 : .34, v = pale[id] ?? 0; if (v === to) continue; const now = still || Math.abs(to - v) < .01 ? to : mix(v, to, 1 - Math.exp(-ms / 70)); u.pale.value = pale[id] = now; busy ||= now !== to; stale = true; } return busy;
  };
  const place = (e) => { const { left, top } = stage.getBoundingClientRect(); return [e.clientX - left, e.clientY - top]; };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { aim = place(e); wake(); } }); canvas.addEventListener('pointerleave', () => { aim = null; point(null); });
  canvas.addEventListener('click', (e) => { aim = null; const part = found(place(e)); if (part) visit(part); else leave(); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); }, { signal });

  /* ---- Drawing: only while something moves. A computer that cannot keep up gets a softer picture until everything stands still again. ---- */
  const draw = () => { stale = false; lay(); light.draw(scale()); };
  function wake() { if (!asked && built) asked = requestAnimationFrame(turn); }
  function turn(t) {
    asked = 0; const gap = last ? t - last : 16, ms = Math.min(50, gap); slow = mix(slow, gap, .1); last = t;
    if (aim && !glide) { point(found(aim)); aim = null; } if (rising && on) grow(ms); if (glide) { fly(ms); stale = true; } const fading = fade(ms), moving = (rising && on) || glide || fading;
    const sharp = !moving ? full : slow > 26 && dots > 1 ? Math.max(1, dots - .5) : dots; if (sharp !== dots) { dots = sharp; slow = 0; light.resize(W, H, dots); stale = true; }
    if (stale) draw(); if (moving) wake(); else last = 0;
  }
  size(); hide();
  // The parts come one by one from the worker, which cuts them beside the page; then all of it is lit, once, and drawn.
  const worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' }), ready = new Promise((done, fail) => {
    worker.onerror = fail; worker.onmessage = async ({ data }) => { if (data) { light.add(data); return; } worker.terminate(); for (const id in hop) if (light.parts[id]) light.parts[id].own.hop.value = hop[id]; await light.bake(); if (signal.aborted) return; built = true; show(); draw(); begin(); done(); };
    worker.postMessage({ scene: scene.name, phone });
  });
  canvas.addEventListener('webglcontextrestored', async () => { await light.bake(); draw(); });
  return {
    ready, light, play() { on = true; begin(); wake(); }, pause() { on = false; }, resize() { if (stage.clientWidth) { size(); if (built) { show(); draw(); } } },
    calm() { still = calm.matches; if (still && glide) go(glide.to); if (still && rising && on) raise(rising.to); }, off() { gone.abort(); worker.terminate(); cancelAnimationFrame(asked); light.off(); stage.remove(); },
  };
}
