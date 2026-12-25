// Puts the chosen subject in the box, and what one could ask about it in the headline. The words, the buttons and each subject's page of the textbook are there before this arrives, and without it.
const SCENES = { biology: 'cell', cs: 'sort', chemistry: 'salt', maths: 'area', history: 'pyramid' };   // hero/scenes/<name>.js, and its page hero/book/<name>.svg and hero/book/<name>-phone.svg
const box = document.querySelector('.hero-card'), row = document.querySelector('.subjects'), tabs = [...row.children], asks = document.querySelector('.asks'), quiet = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 700px)');
const calm = { matches: quiet.matches };   // whether the visitor wants less movement. Pictures ask for this in every frame, and never `quiet` itself: a browser tells of no change that somebody has already seen.
const ANYTHING = 1100;                  // how long the headline says "anything", before it says what is in the box

/* ---- The question stands in the headline, in the marked words. Only this function knows that. ---- */
let asked = asks.textContent, going = false;   // what was asked for last; and whether the words that stand there are on their way out
async function ask(words) {
  if (asked === words) return; asked = words; if (going) return; const line = asks.parentElement, place = () => asks.getBoundingClientRect();
  if (!calm.matches) { going = true; await asks.animate({ color: '#0000', backgroundSize: `${place().width}px 34%` }, { duration: 160, fill: 'forwards' }).finished; going = false; }
  const from = place(); for (const one of [line, asks]) for (const way of one.getAnimations()) way.cancel(); asks.textContent = asked; if (calm.matches) return;
  // The first word goes over to its new place, and the marker grows under the new words while they come.
  const to = place(), glide = { duration: 560, easing: 'cubic-bezier(.3, .1, .2, 1)' }; line.animate({ transform: [`translateX(${from.left - to.left}px)`, 'none'] }, glide); asks.animate({ color: ['#0000', '#0000', 'var(--ink)'], backgroundSize: [`${from.width}px 34%`, `${to.width}px 34%`] }, glide);
}

/* ---- One frame for each subject, with its page, and in the open one the 3D at the right of the line. There is only ever one of those: it is made when its subject is asked for, and gone when another one is ---- */
let chosen = 'biology', live = null, seen = false, times = 0;
const run = () => live?.[seen && !document.hidden ? 'play' : 'pause']();
async function show(subject) {
  const time = ++times, page = document.documentElement; live?.off(); live = null; delete page.dataset.ready; chosen = subject;
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.subject === subject); for (const frame of box.children) frame.hidden = frame.dataset.of !== subject;
  const [{ picture }, { default: scene }] = await Promise.all([import('./picture.js'), import(`./scenes/${SCENES[subject]}.js`), document.fonts.ready]); if (time !== times) return;
  live = picture(box.querySelector(`[data-of=${subject}]`), scene, { calm, phone: small.matches }); run(); await live.ready; if (time !== times) return;
  page.dataset.ready = subject; for (const one of box.querySelectorAll('.book img')) one.loading = 'eager';   // now there is time for the other subjects' pages, so that each is there at once when one asks for it
}
const words = () => tabs.find((tab) => tab.dataset.subject === chosen).dataset.asks;
for (const tab of tabs) tab.addEventListener('click', () => { if (tab.dataset.subject === chosen) return; show(tab.dataset.subject); ask(words()); });
const fit = () => live?.resize(), sharpen = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { fit(); sharpen(); }, { once: true });   // `sharpen`: the browser's zoom, or another screen, gives a pixel more dots or fewer
new ResizeObserver(fit).observe(box); sharpen();
new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio > .3; run(); }, { threshold: [0, .3, .31] }).observe(box); document.addEventListener('visibilitychange', run);
quiet.addEventListener('change', () => { calm.matches = quiet.matches; live?.calm(); run(); }); small.addEventListener('change', () => show(chosen));   // on a small screen it is another picture
row.classList.add('live'); show(chosen); setTimeout(() => ask(words()), ANYTHING);
