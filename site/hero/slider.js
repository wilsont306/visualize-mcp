// The line between the book and the desk: the same thing as a flat page on its left, and standing on the desk on its right.
// It crosses once by itself when a subject opens, then belongs to the visitor: mouse, finger or arrow keys.
import { clamp, ease, mix } from './desk.js';

const HOLD = 600, CROSS = 1600, WAVE = .42;

export function slider(stage, d, calm) {
  const add = (tag, name) => { const el = document.createElement(tag); el.className = name; stage.append(el); return el; };
  const page = add('div', 'book'), seam = add('div', 'seam'), range = add('input', 'seam-range'); page.setAttribute('aria-hidden', 'true');
  seam.innerHTML = '<b class="seam-from"></b><b class="seam-to">In 3D</b><i><svg viewBox="0 0 22 14" aria-hidden="true"><path d="M6 2 1.5 7 6 12M16 2l4.5 5-4.5 5"/></svg></i>'; Object.assign(range, { type: 'range', min: 0, max: 100, step: 1 }); range.setAttribute('aria-label', 'From the page to 3D');
  let at = 1, wave = 0, book, way = null, held = null, asked = 0, last = 0, moved = 0;

  // While the book covers part of the desk, nothing under it can be reached; a touch on the desk slides the book away first.
  const split = () => at > .001;
  // The handle stays in reach at either edge; on a phone it is a tab half out of the way.
  const tuck = (x) => { const room = d.phone ? 2 : 26; return Math.max(0, room - x) - Math.max(0, room - (d.W - x)); };
  const set = (to) => {
    at = clamp(to); const x = at * d.W; page.style.clipPath = `inset(0 ${(d.W - x).toFixed(1)}px 0 0)`; seam.style.transform = `translateX(${x.toFixed(1)}px)`; seam.style.setProperty('--tuck', `${tuck(x).toFixed(1)}px`);
    d.names.inert = split(); stage.classList.toggle('split', split()); seam.classList.toggle('parked', !split()); seam.classList.toggle('at-start', at < .16); seam.classList.toggle('at-end', at > .84); range.value = Math.round(100 - at * 100); range.setAttribute('aria-valuetext', at < .1 ? 'All in 3D' : at > .95 ? 'All in the book' : `${Math.round(100 - at * 100)} per cent in 3D`); d.part(x, wave);
  };
  // One loop for the crossing and for the wave that dies down behind the line.
  const turn = (t) => {
    asked = 0; const dt = last ? Math.min(50, t - last) : 16; last = t;
    if (way) { way.t += dt; const u = clamp((way.t - way.hold) / way.long); if (way.t > way.hold) wave = Math.min(WAVE, wave + dt / 500); set(mix(way.from, way.to, ease(u))); if (u === 1) way = null; }
    else { if (!held || t - moved > 90) wave = wave < .004 ? 0 : wave * Math.exp(-dt / 170); set(at); }
    if (way || wave || held) asked = requestAnimationFrame(turn); else { last = 0; d.shade(); d.wake(); }
  };
  const run = () => { if (!asked) { last = 0; asked = requestAnimationFrame(turn); } };
  const go = (to, long, hold = 0) => { if (calm.matches) { way = null; wave = 0; set(to); return; } way = { from: at, to, long, hold, t: 0 }; run(); };
  const take = (to) => { way = null; if (!calm.matches) { wave = Math.min(WAVE, wave + Math.abs(to - at) * 3); moved = performance.now(); run(); } set(to); };

  const where = (e) => (e.clientX - stage.getBoundingClientRect().left) / d.W;
  seam.addEventListener('pointerdown', (e) => { if (e.button) return; held = { id: e.pointerId, off: at - where(e) }; seam.setPointerCapture(e.pointerId); seam.classList.add('held', 'by-hand'); range.focus({ preventScroll: true }); e.preventDefault(); });
  seam.addEventListener('pointermove', (e) => { if (held?.id === e.pointerId) take(where(e) + held.off); });
  for (const end of ['pointerup', 'pointercancel']) seam.addEventListener(end, (e) => { if (held?.id === e.pointerId) { held = null; seam.classList.remove('held'); } });
  stage.addEventListener('pointerdown', (e) => { if (split() && !e.button && e.target.closest('canvas, .names')) { e.stopImmediatePropagation(); clear(); } }, true);
  range.addEventListener('keydown', () => seam.classList.remove('by-hand'));
  range.addEventListener('input', () => take(1 - range.value / 100));

  const clear = () => { if (split()) go(0, 700); };
  const draw = () => { if (!book) return; stage.style.setProperty('--fold', `${d.F - 9}px`); stage.style.setProperty('--foot', `${d.bar.offsetHeight}px`); page.innerHTML = book.draw(d); set(at); };
  return {
    draw,
    open(next) { book = next; seam.firstChild.textContent = next.kind; at = 1; wave = 0; draw(); go(next.rest, CROSS, HOLD); },
    // out of the way, when the scene is played
    clear,
  };
}
