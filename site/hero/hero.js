// Puts the chosen subject in the box, and what one could ask about it in the headline. The words, the buttons and a still picture of each subject are there before this arrives, and without it.
const SCENES = { biology: 'cell', cs: 'sort', chemistry: 'salt', maths: 'area', history: 'pyramid' };   // hero/scenes/<name>.js, and its still pictures hero/<name>.webp and hero/<name>-phone.webp
const box = document.querySelector('.hero-card'), row = document.querySelector('.subjects'), tabs = [...row.children], asks = document.querySelector('.asks'), quiet = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 700px)');
const calm = { matches: quiet.matches };   // whether the visitor wants less movement. Pictures ask for this in every frame, and never `quiet` itself: a browser tells of no change that somebody has already seen.
const ANYTHING = 1100;                  // how long the headline says "anything", before it says what is in the box

/* ---- The question stands in the headline, in the marked words. Only this function knows that. ---- */
async function ask(words) {
  if (asks.textContent === words) return; const line = asks.parentElement, places = () => [line, asks].map((e) => e.getBoundingClientRect()), [from, short] = places(); if (calm.matches) { asks.textContent = words; return; }
  const fade = asks.animate({ color: ['var(--ink)', '#0000'] }, { duration: 160, fill: 'forwards' }); await fade.finished; asks.textContent = words; fade.cancel();
  // The first word goes over to its new place, and the marker grows under the new words while they come.
  const [to, long] = places(), glide = { duration: 560, easing: 'cubic-bezier(.3, .1, .2, 1)' }; line.animate({ transform: [`translateX(${from.left - to.left}px)`, 'none'] }, glide); asks.animate({ color: ['#0000', '#0000', 'var(--ink)'], backgroundSize: [`${short.width}px 34%`, `${long.width}px 34%`] }, glide);
}

/* ---- One frame for each subject, with its still picture, and in the open one the picture that moves. There is only ever one of those: it is made when its subject is asked for, and gone when another one is ---- */
let chosen = 'biology', live = null, seen = false, times = 0;
const run = () => live?.[seen && !document.hidden ? 'play' : 'pause']();
async function show(subject) {
  const time = ++times, page = document.documentElement; live?.off(); live = null; delete page.dataset.ready; chosen = subject;
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.subject === subject); for (const frame of box.children) frame.hidden = frame.dataset.of !== subject;
  const [{ picture }, { default: scene }] = await Promise.all([import('./picture.js'), import(`./scenes/${SCENES[subject]}.js`), document.fonts.ready]); if (time !== times) return;
  live = picture(box.querySelector(`[data-of=${subject}]`), scene, { calm, phone: small.matches }); run(); await live.ready; if (time === times) page.dataset.ready = subject;
}
const words = () => tabs.find((tab) => tab.dataset.subject === chosen).dataset.asks;
for (const tab of tabs) tab.addEventListener('click', () => { if (tab.dataset.subject === chosen) return; show(tab.dataset.subject); ask(words()); });
const fit = () => live?.resize(); new ResizeObserver(fit).observe(box); addEventListener('resize', fit);   // the window also when one makes the page larger, and the box stays as it is
new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio > .3; run(); }, { threshold: [0, .3, .31] }).observe(box); document.addEventListener('visibilitychange', run);
quiet.addEventListener('change', () => { calm.matches = quiet.matches; live?.calm(); run(); }); small.addEventListener('change', () => show(chosen));   // on a small screen it is another picture
row.classList.add('live'); show(chosen); setTimeout(() => ask(words()), ANYTHING);
