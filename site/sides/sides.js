// The pages below the first screen, each beside the same thing one can move. Every one is drawn when it is nearly in sight, and nothing in them moves unless a visitor moves it.
import { way } from './way.js';
import { again, paper } from './wire.js';
import { slices } from './slices.js';

const once = (root, make) => { if (!root) return; const watch = new IntersectionObserver(([{ isIntersecting }]) => { if (!isIntersecting) return; watch.disconnect(); make(root); root.classList.add('made'); }, { rootMargin: '900px 0px' }); watch.observe(root); };
const back = document.querySelector('.again'), later = again(back);
once(document.querySelector('.spread'), way);
const drawing = document.querySelector('.drawing'), sight = new IntersectionObserver(([{ isIntersecting }]) => { if (isIntersecting) { sight.disconnect(); drawing.closest('.spread').classList.add('seen'); } }, { threshold: .6 }); sight.observe(drawing);   // then its handle lights up once
once(document.querySelector('.test'), (root) => paper(root, later));
once(document.querySelector('.definite'), slices);
for (const num of document.querySelectorAll('.spread .num')) num.addEventListener('click', () => num.setAttribute('aria-expanded', num.parentElement.classList.toggle('open')));
