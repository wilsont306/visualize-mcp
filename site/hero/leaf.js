// The textbook page over the 3D. index.html has it, printed by tools/book.mjs, and it lies in the box from the first sight on; here it is cut off at the line, lets its letters go one by one, and goes along while the reader goes nearer. Nothing on it can be pressed.
export const ACROSS = 24, DOWN = 10;    // how many units of the scene its drawing shows, which is more than any box has: `.book img` in hero.css is as large
const BESIDE = 14, HANDLE = 36;         // how far from the line the middle of a letter stays that is pushed along by it, and how far where the handle is

export function leaf(frame) {
  const book = frame.querySelector('.book'), paper = book.firstElementChild; let letters = [], middle = 0, unit = 1, grip = [0, 0];
  const set = (one, x) => { if (one.x === x) return; one.x = x; const at = `${(((x - middle) / ACROSS / unit + .5) * 100).toFixed(3)}%`; one.sign.setAttribute('x', at); one.lead.setAttribute('x1', at); };
  return {
    // The box has another size: `u` pixels to a unit. `handle`: from where to where down the box the line has its handle
    resize({ W, u, phone, handle }) {
      for (const one of letters) set(one, one.home); middle = W / 2; unit = u; grip = handle;
      letters = [...book.querySelectorAll(`.${phone ? 'phone' : 'wide'} > [data-part]`)].map((g) => { const sign = g.querySelector(':scope > text'), home = middle + (parseFloat(sign.getAttribute('x')) / 100 - .5) * ACROSS * u, { top, height } = sign.getBoundingClientRect(); return { g, sign, lead: g.querySelector('line'), part: g.dataset.part, home, x: home, y: top + height / 2 - frame.getBoundingClientRect().top }; });
    },
    // so many pixels of it are left
    cut(x) { book.style.width = `${x.toFixed(2)}px`; },
    // `gone`: a function that says whether the letter of a part has given way to a name. The line stands at `x`, and pushes along the letters whose lines still end in the book.
    push(x, gone) { for (const one of letters) { const off = gone(one.part), near = one.y > grip[0] - 10 && one.y < grip[1] + 10 ? HANDLE : BESIDE; one.g.classList.toggle('off', off); if (!off) set(one, Math.min(one.home, x - near)); } },
    // As the reader sees it who has left his place: a sheet that lies where the scene stands on the ground. Nine numbers, row by row, that say where a place of the box has gone; or nothing.
    lie(to) { paper.style.transform = to ? `matrix3d(${[to[0], to[3], 0, to[6], to[1], to[4], 0, to[7], 0, 0, 1, 0, to[2], to[5], 0, to[8]].map((v) => +(v / to[8]).toPrecision(8)).join()})` : ''; },
    // whole again, as it was at first sight
    off() { for (const one of letters) { set(one, one.home); one.g.classList.remove('off'); } book.style.width = paper.style.transform = ''; },
  };
}
