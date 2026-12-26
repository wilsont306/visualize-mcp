// The pages below the first screen, each beside the same thing one can move. How each looks before anyone touches it stands in index.html (tools/sides.mjs), so nothing is missing however fast one gets there; here it is drawn again, ready to be moved. Nothing in it moves unless a visitor moves it.
import { button } from './draw.js';
import { way } from './way.js';
import { again, paper } from './wire.js';
import { slices } from './slices.js';

const [spread, test, wire, definite] = ['.spread', '.test', '.again', '.definite'].map((one) => document.querySelector(one));
way(spread); paper(test, again(wire)); slices(definite);

// A small number opens the source it stands for, and puts it away again.
for (const [of, within] of [[spread.querySelector('.num'), '.out'], [definite.querySelector('.num'), '.newton']]) {
  const num = button(of, { 'aria-expanded': false, 'aria-label': `Source ${of.textContent}` }), leaf = num.closest(within);
  const set = (open) => { leaf.classList.toggle('open', open); num.setAttribute('aria-expanded', open); };
  num.addEventListener('click', () => set(!leaf.classList.contains('open')));
  leaf.addEventListener('keydown', (e) => { if (e.key === 'Escape' && leaf.classList.contains('open')) { set(false); num.focus(); } });
}
// The handle lights up once, when its drawing is in sight.
const drawing = spread.querySelector('.drawing'), sight = new IntersectionObserver(([{ isIntersecting }]) => { if (isIntersecting) { sight.disconnect(); spread.classList.add('seen'); } }, { threshold: .6 }); sight.observe(drawing);
