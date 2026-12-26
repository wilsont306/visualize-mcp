// The textbook page over the 3D. index.html has it, printed by tools/book.mjs, and it lies in the box from the first sight on; here it is cut off at the line, lets its letters go one by one, and goes along while the reader goes nearer. Nothing on it can be pressed.
export const ACROSS = 24, DOWN = 10;    // how many units of the scene its drawing shows, which is more than any box has: `.book img` in hero.css is as large
const BESIDE = 14, HANDLE = 36, SIGN = 17;   // how far from the line the middle of a letter stays that is pushed along by it, how far where the handle is, and how far from the next letter
const STRIP = 72;                       // under so many pixels it is only a strip

export function leaf(frame) {
  const book = frame.querySelector('.book'), paper = book.firstElementChild, drawing = book.querySelector('img'); let letters = [], middle = 0, unit = 1, grip = [0, 0];
  const set = (one, x) => { if (one.x === x) return; one.x = x; const at = `${(((x - middle) / ACROSS / unit + .5) * 100).toFixed(3)}%`; one.sign.setAttribute('x', at); one.lead.setAttribute('x1', at); };
  return {
    // The box has another size: `u` pixels to a unit. `handle`: from where to where down the box the line has its handle
    resize({ W, u, phone, handle }) {
      for (const one of letters) set(one, one.home); middle = W / 2; unit = u; grip = handle; const { offsetTop: top, offsetHeight: high } = drawing;   // these also hold while it lies askew, or its letters are gone
      letters = [...book.querySelectorAll(`.${phone ? 'phone' : 'wide'} > [data-part]`)].map((g) => { const sign = g.querySelector(':scope > text'), home = middle + (parseFloat(sign.getAttribute('x')) / 100 - .5) * ACROSS * u; return { g, sign, lead: g.querySelector('line'), part: g.dataset.part, home, x: home, y: top + parseFloat(sign.getAttribute('y')) / 100 * high }; }).sort((a, b) => b.home - a.home);
    },
    // so many pixels of it are left. A strip has no page number: at the foot of a low box the handle is in its place then.
    cut(x) { book.style.width = `${x.toFixed(2)}px`; book.classList.toggle('strip', x < STRIP); },
    // `gone`: a function that says whether the letter of a part has given way to a name. The line stands at `x`, and pushes along the letters whose lines still end in the book, and these each other.
    push(x, gone) {
      const there = []; for (const one of letters) one.g.classList.toggle('off', gone(one.part)) || there.push(one);
      there.forEach((one, i) => { const near = one.y > grip[0] - 10 && one.y < grip[1] + 10 ? HANDLE : BESIDE, right = there.slice(0, i).filter((other) => Math.abs(other.y - one.y) < SIGN); set(one, Math.min(one.home, x - near, ...right.map((other) => other.x - SIGN))); });
    },
    // As the reader sees it who has left his place: a sheet on the ground of the scene. `to`: the sixteen numbers of the matrix that says where a place of the box has gone; or nothing.
    lie(to) { paper.style.transform = to ? `matrix3d(${to.map((v) => +(v / to[15]).toPrecision(8)).join()})` : ''; },
    // whole again, as it was at first sight
    off() { for (const one of letters) { set(one, one.home); one.g.classList.remove('off'); } book.classList.remove('strip'); book.style.width = paper.style.transform = ''; },
  };
}
