// The line in the box: at its left a page out of a book, at its right the same thing in 3D. It comes in by itself once, then a mouse, a finger or the arrow keys move it.
// What either side looks like is not its business: `moved` is told where the line is, from 0 at the left edge to 1 at the right one, and sees to it that `turn` is called with every frame while the line goes somewhere by itself.
const WAIT = 600, CROSS = 1600, ASIDE = 560;   // how long the whole page lies there at first, how long the line then takes to its place, and out of the way
export const LOW = 360, ROW = 32;       // in a box lower than this the handle and what stands beside it are one row at the foot, and so many pixels there are left free for it
const ease = (u) => u * u * (3 - 2 * u), NEAR = 4;   // a hand that has moved less than this many pixels has not moved the line

// `page`: what the left side is called; `rest`: a function that says where the line comes to rest; `grip`: how many pixels its handle stands above the lower edge; `through`: gets a click on what lies under the line
export function slider(stage, { calm, page, rest, grip, moved, through }) {
  const seam = stage.appendChild(document.createElement('div')), range = stage.appendChild(document.createElement('input')); seam.className = 'seam'; range.className = 'seam-range'; seam.hidden = range.hidden = true; seam.style.setProperty('--grip', `calc(100% - ${grip}px)`);
  seam.innerHTML = '<b class="seam-page"></b><b class="seam-solid">3D</b><i><svg viewBox="0 0 22 14" aria-hidden="true"><path d="M6 2 1.5 7 6 12M16 2l4.5 5-4.5 5"/></svg></i>'; seam.firstChild.textContent = page;
  Object.assign(range, { type: 'range', min: 0, max: 100, step: 1 }); range.setAttribute('aria-label', `Line between the ${page.toLowerCase()} and 3D`);
  let at = 1, way = null, held = null, home = null, own = false, low = false;   // `way`: where the line is going by itself; `home`: where it comes back to when it has gone out of the way; `own`: the visitor has put it somewhere

  const set = (to) => {
    at = Math.min(1, Math.max(0, to)); const wide = stage.clientWidth, x = at * wide, shown = Math.round(at * 100); seam.style.setProperty('--at', at.toFixed(5));
    seam.classList.toggle('no-page', x < (low ? 128 : 104)); seam.classList.toggle('no-solid', wide - x < (low ? 82 : 60)); seam.classList.toggle('parked', at < .001); range.value = shown; range.setAttribute('aria-valuetext', shown > 99 ? `All ${page.toLowerCase()}` : shown < 1 ? 'All 3D' : `${shown}% ${page.toLowerCase()}, ${100 - shown}% 3D`); moved(at);
  };
  const go = (to, long, wait = 0, then = null) => { way = { from: at, to, long, wait, then, t: 0 }; if (calm.matches) turn(0); else moved(at); };
  // One frame of the line's own way; true as long as there is more of it.
  function turn(ms) {
    if (!way) return false; way.t += ms; const { from, to, long, wait, then, t } = way, u = calm.matches ? 1 : Math.min(1, (t - wait) / long); if (u < 0) return true;
    if (u === 1) way = null; set(from + (to - from) * ease(u)); if (u === 1) then?.(); return !!way;
  }
  const take = (to) => { way = home = null; own = true; set(to); };

  /* ---- By hand ---- */
  const where = (e) => { const { left, width } = stage.getBoundingClientRect(); return (e.clientX - left) / width; };
  seam.addEventListener('pointerdown', (e) => { if (e.button) return; held = { id: e.pointerId, off: at - where(e), from: e.clientX, still: !e.target.closest('i') }; seam.setPointerCapture(e.pointerId); seam.classList.add('by-hand'); range.focus({ preventScroll: true }); e.preventDefault(); });
  seam.addEventListener('pointermove', (e) => { if (held?.id !== e.pointerId || (held.still && Math.abs(e.clientX - held.from) < NEAR)) return; held.still = false; take(where(e) + held.off); });
  for (const end of ['pointerup', 'pointercancel']) seam.addEventListener(end, (e) => { if (held?.id !== e.pointerId) return; const { still } = held; held = null; if (still && end === 'pointerup') through(e); });
  range.addEventListener('keydown', () => seam.classList.remove('by-hand')); range.addEventListener('input', () => take(range.value / 100));

  return {
    turn, get foot() { return low ? { high: 47, aside: 75 } : { high: grip + 20, aside: 52 }; },   // how many pixels what stands at its foot needs: up from the lower edge, and at its right
    // Shows the whole page, then comes in. `then` is called when it has come to rest.
    open(then) { seam.hidden = range.hidden = false; own = false; home = null; set(1); go(rest(), CROSS, WAIT, then); },
    // out of the way, to the left, so that all is in 3D; and back to where it stood
    aside() { if (seam.hidden) return; home ??= way ? way.to : at; go(0, ASIDE); }, back() { if (home === null) return; go(own ? home : rest(), ASIDE); home = null; },
    // The box has another size: a line nobody has touched stays at its place in the picture.
    resize() { low = stage.clientHeight < LOW; seam.classList.toggle('low', low); if (own || home !== null) set(at); else if (way) way.to = rest(); else set(seam.hidden ? 1 : rest()); },
  };
}
