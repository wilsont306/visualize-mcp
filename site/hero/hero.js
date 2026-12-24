// Puts the chosen subject on the desk. The words, the buttons and a still picture are there before this arrives, and without it.
const SCENES = { biology: ['cell', 'Biology'], cs: ['sort', 'Computer science'], chemistry: ['salt', 'Chemistry'], maths: ['area', 'Maths'], history: ['pyramid', 'History'] }, ALL = Object.keys(SCENES);
const stage = document.querySelector('.hero-stage'), show = document.querySelector('.hero-show'), picture = stage.querySelector('img'), question = show.querySelector('.ask'), act = show.querySelector('.act'), say = show.querySelector('.say'), turns = [...show.querySelectorAll('[data-turn]')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let desk, line, chosen = 'biology', seen = true;

const run = () => { if (!desk) return; if (seen && !document.hidden && !calm.matches) desk.play(); else desk.pause(); };
const beside = (turn) => ALL[(ALL.indexOf(chosen) + +turn.dataset.turn + ALL.length) % ALL.length];
async function open(subject) {
  chosen = subject; for (const turn of turns) { turn.querySelector('span').textContent = SCENES[beside(turn)][1]; turn.setAttribute('aria-label', `${turn.dataset.turn > 0 ? 'Next' : 'Previous'} question: ${SCENES[beside(turn)][1]}`); }
  const file = SCENES[subject][0];
  const [kit, { default: scene }, { default: book }, { slider }] = await Promise.all([import('./desk.js'), import(`./scenes/${file}.js`), import(`./books/${file}.js`), import('./slider.js'), document.fonts.ready]); if (chosen !== subject) return;
  if (!desk) {
    desk = kit.desk(stage, { still: calm.matches }); desk.onsay = (text) => { say.textContent = text ?? ''; }; desk.onbutton = (text) => { act.textContent = text; };
    line = slider(stage, desk, calm); new ResizeObserver(() => { desk.resize(); line.draw(); }).observe(stage); new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }).observe(stage); document.addEventListener('visibilitychange', run); calm.addEventListener('change', () => { desk.still = calm.matches; run(); });
  }
  question.textContent = scene.question; say.textContent = ''; act.textContent = scene.action; desk.show(scene); line.open(book); picture.hidden = true; document.documentElement.dataset.ready = subject; run();
}
for (const turn of turns) turn.addEventListener('click', () => open(beside(turn)));
act.addEventListener('click', () => { line?.clear(); desk?.act(); });
for (const button of [act, ...turns]) button.hidden = false; open(chosen);
