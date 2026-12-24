// The book that lies over a desk, up to the line: a printed page whose things can be touched. What the line uncovers stands up on the desk.
import { slider } from '../slider.js';

const WAVE = .42;                       // how far behind the line, in halves of the desk, things are still rising at most

// `print`: one of the books beside this file, which draws the page and says where the line rests
export function book(stage, d, print, calm) {
  const page = document.createElement('div'); page.className = 'book'; let at = 1, wave = 0, asked = 0, last = 0;
  const lay = () => { page.style.clipPath = `inset(0 ${((1 - at) * d.W).toFixed(1)}px 0 0)`; page.inert = at < .001; d.names.inert = at > .97; stage.classList.toggle('split', at >= .001); d.part(at * d.W, wave); };
  // One loop for the line's own way and for the wave that dies down behind it.
  const wake = () => { asked ||= requestAnimationFrame(turn); };
  function turn(t) {
    asked = 0; const ms = last ? Math.min(50, t - last) : 16, going = line.turn(ms); last = t; if (!going) wave = wave < .004 ? 0 : wave * Math.exp(-ms / 170); lay();
    if (going || wave) wake(); else if (!asked) { last = 0; d.shade(); d.wake(); }
  }
  const moved = (to) => { wave = calm.matches ? 0 : Math.min(WAVE, wave + Math.abs(to - at) * 3); at = to; lay(); wake(); };
  // What is printed can be touched. The line can be taken a little beside itself: a touch there that does not move it is meant for what lies under it.
  const touch = (id) => { d.now.leave?.(); print.touch(d, id); draw(); };
  const through = (e) => { const [part, button] = ['[data-part]', '.names button'].map((what) => document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest(what)).find((el) => el && stage.contains(el))); if (e.clientX < stage.getBoundingClientRect().left + at * d.W && part) touch(part.dataset.part); else button?.click(); };
  page.addEventListener('click', (e) => { const part = e.target.closest('[data-part]'); if (part) touch(part.dataset.part); });
  page.addEventListener('keydown', (e) => { const part = e.target.closest('[data-part]'); if (part && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); touch(part.dataset.part); } });

  stage.append(page); const line = slider(stage, { calm, page: print.kind, rest: () => print.rest(d), grip: print.grip, moved, through });
  const draw = () => { const on = page.contains(document.activeElement) && document.activeElement.dataset.part; page.innerHTML = print.draw(d); if (on) page.querySelector(`[data-part="${on}"]`)?.focus({ preventScroll: true }); };
  d.onchange = draw; d.onzoom = (near) => { if (near) line.aside(); d.say(near ? 'Tap beside it to go back' : 'Tap any part to go up close'); };
  return { open() { draw(); line.open(); }, resize() { draw(); line.resize(); }, clear: line.aside };
}
