// The line between the book and the desk: the same thing as a flat page on its left, and standing on the desk on its right.
// It crosses once by itself when a subject opens, then belongs to the visitor: mouse, finger or arrow keys.
import { clamp, ease, mix } from './desk.js';

const HOLD = 600, CROSS = 1600, WAVE = .42;

export function slider(stage, d, calm) {
  const add = (tag, name) => { const el = document.createElement(tag); el.className = name; stage.append(el); return el; };
  const page = add('div', 'book'), seam = add('div', 'seam'), range = add('input', 'seam-range');
  seam.innerHTML = '<b class="seam-from"></b><b class="seam-to">In 3D</b><i><svg viewBox="0 0 22 14" aria-hidden="true"><path d="M6 2 1.5 7 6 12M16 2l4.5 5-4.5 5"/></svg></i>'; Object.assign(range, { type: 'range', min: 0, max: 100, step: 1 }); range.setAttribute('aria-label', 'From the page to 3D');
  let at = 1, wave = 0, book, way = null, held = null, asked = 0, last = 0, moved = 0;

  const split = () => at > .001;
  // The handle stays in reach at either edge; on a phone it is a tab half out of the way.
  const tuck = (x) => { const room = d.phone ? 2 : 26; return Math.max(0, room - x) - Math.max(0, room - (d.W - x)); };
  const set = (to) => {
    at = clamp(to); const x = at * d.W; page.style.clipPath = `inset(0 ${(d.W - x).toFixed(1)}px 0 0)`; seam.style.transform = `translateX(${x.toFixed(1)}px)`; seam.style.setProperty('--tuck', `${tuck(x).toFixed(1)}px`);
    d.names.inert = at > .97; page.inert = !split(); stage.classList.toggle('split', split()); seam.classList.toggle('parked', !split()); seam.classList.toggle('at-start', at < .16); seam.classList.toggle('at-end', at > .84); range.value = Math.round(100 - at * 100); range.setAttribute('aria-valuetext', at < .1 ? 'All in 3D' : at > .95 ? 'All in the book' : `${Math.round(100 - at * 100)} per cent in 3D`); d.part(x, wave);
  };
  // One loop for the crossing and for the wave that dies down behind the line.
  const turn = (t) => {
    asked = 0; const dt = last ? Math.min(50, t - last) : 16; last = t;
    if (way) { way.t += dt; const u = clamp((way.t - way.hold) / way.long); if (way.t > way.hold) wave = Math.min(WAVE, wave + dt / 500); set(mix(way.from, way.to, ease(u))); if (u === 1) { const { then } = way; way = null; then?.(); } }
    else { if (!held || t - moved > 90) wave = wave < .004 ? 0 : wave * Math.exp(-dt / 170); set(at); }
    if (way || wave || held) asked = requestAnimationFrame(turn); else { last = 0; d.shade(); d.wake(); }
  };
  const run = () => { if (!asked) { last = 0; asked = requestAnimationFrame(turn); } };
  const go = (to, long, hold = 0, then) => { if (calm.matches) { way = null; wave = 0; set(to); then?.(); return; } way = { from: at, to, long, hold, then, t: 0 }; run(); };
  const take = (to) => { way = null; if (!calm.matches) { wave = Math.min(WAVE, wave + Math.abs(to - at) * 3); moved = performance.now(); run(); } set(to); };

  const where = (e) => (e.clientX - stage.getBoundingClientRect().left) / d.W;
  seam.addEventListener('pointerdown', (e) => { if (e.button) return; held = { id: e.pointerId, off: at - where(e), from: e.clientX, still: !e.target.closest('i') }; seam.setPointerCapture(e.pointerId); seam.classList.add('held', 'by-hand'); range.focus({ preventScroll: true }); e.preventDefault(); });
  seam.addEventListener('pointermove', (e) => { if (held?.id !== e.pointerId || (held.still && Math.abs(e.clientX - held.from) < 4)) return; held.still = false; take(where(e) + held.off); });
  for (const end of ['pointerup', 'pointercancel']) seam.addEventListener(end, (e) => { if (held?.id !== e.pointerId) return; const { still } = held; held = null; seam.classList.remove('held'); if (still && end === 'pointerup') press(e); });
  // The line can be taken a little beside itself. A touch there that does not move it is meant for what lies under it.
  const press = (e) => { const [part, button] = ['[data-part]', '.names button'].map((what) => document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest(what)).find((el) => el && stage.contains(el))); if (e.clientX < seam.getBoundingClientRect().left + 22 && part) touch(part.dataset.part); else button?.click(); };
  // what is printed can be touched; a click beside it brings the line there
  const touch = (id) => { d.now.leave?.(); book.touch(d, id); draw(); };
  page.addEventListener('click', (e) => { const part = e.target.closest('[data-part]'); if (part) touch(part.dataset.part); else go(where(e), 500); });
  page.addEventListener('keydown', (e) => { const part = e.target.closest('[data-part]'); if (part && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); touch(part.dataset.part); } });
  range.addEventListener('keydown', () => seam.classList.remove('by-hand'));
  range.addEventListener('input', () => take(1 - range.value / 100));

  const clear = () => { if (split()) go(0, 700); };
  const draw = () => { if (!book) return; const on = page.contains(document.activeElement) && document.activeElement.dataset.part; page.innerHTML = book.draw(d); set(at); if (on) page.querySelector(`[data-part="${on}"]`)?.focus({ preventScroll: true }); };
  d.onchange = draw; d.onzoom = (near) => { if (near) clear(); d.say(near ? 'Tap beside it to go back' : 'Tap any part to go up close'); };
  return {
    draw,
    open(next) { book = next; seam.firstChild.textContent = next.kind; at = 1; wave = 0; next.start?.(d); draw(); seam.style.setProperty('--grip', next.grip ?? .5); go(typeof next.rest === 'function' ? next.rest(d) : next.rest, CROSS, HOLD, () => { if (next.first && book === next) { touch(next.first); d.say(); } }); },
    // out of the way, when the scene is played
    clear,
  };
}
