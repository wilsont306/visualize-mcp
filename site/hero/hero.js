// Puts the chosen subject in the box, and what one could ask about it above it. The words, the buttons and each subject's page of the textbook are there before this arrives, and without it.
import { turner } from './turn.js';

const SCENES = { biology: 'cell', cs: 'sort', chemistry: 'sn2', maths: 'area', physics: 'motor' };   // hero/scenes/<name>.js, and its page hero/book/<name>.svg and hero/book/<name>-phone.svg
const box = document.querySelector('.hero-card'), row = document.querySelector('.subjects'), tabs = [...row.children], small = matchMedia('(max-width: 700px)');

/* ---- What is drawn at the sides of the box (hero.css, “The margins”) goes with the chosen subject. Once there is time the others come too ---- */
const PARTS = { sides: ['left', 'right'], foot: ['foot'] }, kept = new Map();   // held on to, or the browser lets them go and has to ask again
const ahead = () => { for (const part of PARTS[getComputedStyle(box.parentElement).getPropertyValue('--where').trim()] ?? []) for (const { dataset: { subject } } of tabs) { const file = `margins/${subject}-${part}.svg`; if (!kept.has(file)) { kept.set(file, new Image()); kept.get(file).src = new URL(file, import.meta.url); } } };

/* ---- One frame for each subject, with its page, and in the open one the 3D at the right of the line. There is only ever one of those: it is made when its subject is asked for, and gone when another one stands in its place ---- */
const FIRST = 600, LATER = 250;         // how long a page lies there, once its 3D is ready, before the line sets out: when one comes to the site, and when one has chosen a subject oneself
let chosen = 'biology', live = null, lost = false, seen = false, times = 0;   // `lost`: the 3D has not come; then the page of the book stays, and the button of its subject tries again
const made = new Map(), drop = (subject) => { made.get(subject)?.off(); made.delete(subject); };   // the 3D of the chosen subject, and as long as one still sees them that of those before
const turn = turner(box, tabs, document.querySelector('.question')); let moving; const stands = async () => { let now; do await (now = moving); while (now !== moving); };   // `stands`: until the box stands still, whatever is chosen meanwhile
const type = () => Promise.race([document.fonts.ready, new Promise((go) => setTimeout(go, 3000))]);   // the names are measured in the page's own type; but no longer than this does the 3D wait for it
const run = () => live?.[seen && !document.hidden ? 'play' : 'pause']();
async function show(subject, at) {
  const time = ++times, page = document.documentElement, frame = box.querySelector(`[data-of=${subject}]`), wait = time > 1 ? LATER : FIRST; live?.pause(); live = null; lost = false; delete page.dataset.ready; chosen = subject;
  moving = Promise.resolve(turn(subject)).then(() => { if (time === times) for (const one of [...made.keys()]) if (one !== subject) drop(one); });
  try {
    const [{ picture }, { default: scene }] = await Promise.all([import('./picture.js'), import(`./scenes/${SCENES[subject]}.js`), type()]); if (time !== times) return;
    if (getComputedStyle(box).position === 'static') return;   // hero.css has not come. Nothing holds the 3D in its box then: each would make the other one larger, without end
    if (!made.has(subject)) made.set(subject, picture(frame, scene, { phone: small.matches, at, wait, stands })); live = made.get(subject); live.resize(); run(); await Promise.all([live.ready, moving]);
  } catch (error) { if (time === times) { drop(subject); live = null; lost = true; frame.querySelector('.hero-stage')?.remove(); } console.error(error); }
  if (time !== times || lost) return;
  page.dataset.ready = subject; for (const one of box.querySelectorAll('.book img')) one.loading = 'eager'; ahead();   // now there is time for the other subjects' pages and drawings, so that each is there at once when one asks for it
}
for (const tab of tabs) tab.addEventListener('click', () => { if (tab.dataset.subject !== chosen || lost) show(tab.dataset.subject); });
const fit = () => { for (const one of made.values()) one.resize(); }, sharpen = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { fit(); sharpen(); }, { once: true });   // `sharpen`: the browser's zoom, or another screen, gives a pixel more dots or fewer
new ResizeObserver(fit).observe(box); sharpen();
new IntersectionObserver((all) => { seen = all.at(-1).intersectionRatio > .3; run(); }, { threshold: [0, .3, .31] }).observe(box); document.addEventListener('visibilitychange', run);
small.addEventListener('change', () => { const at = live?.at; for (const one of [...made.keys()]) drop(one); show(chosen, at); });   // on a small screen it is another picture; a story goes on in it where it was
addEventListener('resize', () => { if (document.documentElement.dataset.ready) ahead(); });   // a wider window shows others
row.classList.add('live'); show(chosen);
