// Puts the chosen subject on the desk. The words, the buttons and a still picture are there before this arrives, and without it.
const SCENES = { biology: 'cell', cs: 'sort', chemistry: 'salt', maths: 'area', history: 'pyramid' };
const stage = document.querySelector('.hero-stage'), bar = document.querySelector('.hero-bar'), picture = stage.querySelector('img'), question = bar.querySelector('.ask'), act = bar.querySelector('.act'), tabs = [...bar.querySelectorAll('[data-subject]')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let desk, line, chosen = 'biology', seen = true;

const run = () => { if (!desk) return; if (seen && !document.hidden && !calm.matches) desk.play(); else desk.pause(); };
async function show(subject) {
  chosen = subject; for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.subject === subject);
  const [kit, { default: scene }, { default: book }, { slider }] = await Promise.all([import('./desk.js'), import(`./scenes/${SCENES[subject]}.js`), import(`./books/${SCENES[subject]}.js`), import('./slider.js'), document.fonts.ready]); if (chosen !== subject) return;
  if (!desk) {
    desk = kit.desk(stage, { still: calm.matches }); desk.words = document.querySelector('.hero-words'); desk.bar = bar; desk.onsay = (text) => { question.textContent = text ?? question.dataset.ask; }; desk.onbutton = (text) => { act.textContent = text; };
    line = slider(stage, desk, calm); new ResizeObserver(() => { desk.resize(); line.draw(); }).observe(stage); new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }).observe(stage); document.addEventListener('visibilitychange', run); calm.addEventListener('change', () => { desk.still = calm.matches; run(); });
  }
  question.dataset.ask = question.textContent = scene.question; act.textContent = scene.action; desk.show(scene); line.open(book); picture.hidden = true; document.documentElement.dataset.ready = subject; run();
}
for (const tab of tabs) tab.addEventListener('click', () => show(tab.dataset.subject));
act.addEventListener('click', () => { line?.clear(); desk?.act(); });
bar.classList.add('live'); show(chosen);
