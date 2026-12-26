// Puts the chosen subject in the box, and what one could ask about it above it. The words, the buttons and each subject's page of the textbook are there before this arrives, and without it.
const SCENES = { biology: 'cell', cs: 'sort', chemistry: 'sn2', maths: 'area', physics: 'motor' };   // hero/scenes/<name>.js, and its page hero/book/<name>.svg and hero/book/<name>-phone.svg
const box = document.querySelector('.hero-card'), row = document.querySelector('.subjects'), tabs = [...row.children], question = document.querySelector('.question'), calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 700px)');

/* ---- The question of the chosen subject, above the box ---- */
const ask = (words) => { if (question.textContent === words) return; question.textContent = words; question.animate({ opacity: [0, 1] }, { duration: 320, easing: 'ease-out' }); };

/* ---- What is drawn at the sides of the box (hero.css, “The margins”) goes with the chosen subject. Once there is time the others come too ---- */
const PARTS = { sides: ['left', 'right'], foot: ['foot'] }, kept = new Map();   // held on to, or the browser lets them go and has to ask again
const ahead = () => { for (const part of PARTS[getComputedStyle(box.parentElement).getPropertyValue('--where').trim()] ?? []) for (const { dataset: { subject } } of tabs) { const file = `margins/${subject}-${part}.svg`; if (!kept.has(file)) { kept.set(file, new Image()); kept.get(file).src = new URL(file, import.meta.url); } } };

/* ---- One frame for each subject, with its page, and in the open one the 3D at the right of the line. There is only ever one of those: it is made when its subject is asked for, and gone when another one is ---- */
let chosen = 'biology', live = null, lost = false, seen = false, times = 0;   // `lost`: the 3D has not come; then the page of the book stays, and the button of its subject tries again
const type = () => Promise.race([document.fonts.ready, new Promise((go) => setTimeout(go, 3000))]);   // the names are measured in the page's own type; but no longer than this does the 3D wait for it
const run = () => live?.[seen && !document.hidden ? 'play' : 'pause']();
async function show(subject, at) {
  const time = ++times, page = document.documentElement; live?.off(); live = null; lost = false; delete page.dataset.ready; chosen = subject;
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.subject === subject); for (const frame of box.children) frame.hidden = frame.dataset.of !== subject;
  try {
    const [{ picture }, { default: scene }] = await Promise.all([import('./picture.js'), import(`./scenes/${SCENES[subject]}.js`), type()]); if (time !== times) return;
    if (getComputedStyle(box).position === 'static') return;   // hero.css has not come. Nothing holds the 3D in its box then: each would make the other one larger, without end
    live = picture(box.querySelector(`[data-of=${subject}]`), scene, { calm, phone: small.matches, at }); run(); await live.ready;
  } catch (error) { if (time === times) { live?.off(); live = null; lost = true; box.querySelector('.hero-stage')?.remove(); } console.error(error); }
  if (time !== times || lost) return;
  page.dataset.ready = subject; for (const one of box.querySelectorAll('.book img')) one.loading = 'eager'; ahead();   // now there is time for the other subjects' pages and drawings, so that each is there at once when one asks for it
}
for (const tab of tabs) tab.addEventListener('click', () => { if (tab.dataset.subject === chosen && !lost) return; show(tab.dataset.subject); ask(tab.dataset.asks); });
const fit = () => live?.resize(), sharpen = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { fit(); sharpen(); }, { once: true });   // `sharpen`: the browser's zoom, or another screen, gives a pixel more dots or fewer
new ResizeObserver(fit).observe(box); sharpen();
new IntersectionObserver((all) => { seen = all.at(-1).intersectionRatio > .3; run(); }, { threshold: [0, .3, .31] }).observe(box); document.addEventListener('visibilitychange', run);
small.addEventListener('change', () => show(chosen, live?.at));   // on a small screen it is another picture; a story goes on in it where it was
addEventListener('resize', () => { if (document.documentElement.dataset.ready) ahead(); });   // a wider window shows others
row.classList.add('live'); show(chosen);
