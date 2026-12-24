// Puts the chosen subject in the box, and what one could ask about it in the headline. The words, the buttons and a still picture are there before this arrives, and without it.
const SCENES = { biology: ['drawn', 'cell'], cs: ['desk', 'sort'], chemistry: ['desk', 'salt'], maths: ['desk', 'area'], history: ['desk', 'pyramid'] };
const box = document.querySelector('.hero-card'), row = document.querySelector('.subjects'), tabs = [...row.children], asks = document.querySelector('.asks'), quiet = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 700px)');
const calm = { matches: quiet.matches };   // whether the visitor wants less movement. Pictures ask for this in every frame, and never `quiet` itself: a browser tells of no change that somebody has already seen.
const ANYTHING = 1100;                  // how long the headline says "anything", before it says what is in the box
const element = (tag, name) => Object.assign(document.createElement(tag), { className: name });

/* ---- The question stands in the headline, in the marked words. Only this function knows that. ---- */
let asked = asks.textContent, going = false;   // what was asked for last; and whether the words that stand there are on their way out
async function ask(words) {
  if (asked === words) return; asked = words; if (going) return; const line = asks.parentElement, place = () => asks.getBoundingClientRect();
  if (!calm.matches) { going = true; await asks.animate({ color: '#0000', backgroundSize: `${place().width}px 34%` }, { duration: 160, fill: 'forwards' }).finished; going = false; }
  const from = place(); for (const one of [line, asks]) for (const way of one.getAnimations()) way.cancel(); asks.textContent = asked; if (calm.matches) return;
  // The first word goes over to its new place, and the marker grows under the new words while they come.
  const to = place(), glide = { duration: 560, easing: 'cubic-bezier(.3, .1, .2, 1)' }; line.animate({ transform: [`translateX(${from.left - to.left}px)`, 'none'] }, glide); asks.animate({ color: ['#0000', '#0000', 'var(--ink)'], backgroundSize: [`${from.width}px 34%`, `${to.width}px 34%`] }, glide);
}

/* ---- The two ways a picture is made. Each fetches what it needs and gives a function that fills a frame. ---- */
const kits = {
  // a drawing: at the left of a line as a textbook prints it, at its right in 3D
  async drawn(name) {
    const [{ picture }, { default: scene }] = await Promise.all([import('./picture.js'), import(`./scenes/${name}.js`), document.fonts.ready]); return (frame) => picture(frame, scene, { calm, phone: small.matches });
  },
  // things on a desk, and over them a book that a line pulls away; what it says and its button have a bar of their own
  async desk(name) {
    const [{ desk }, { book }, { default: scene }, { default: print }] = await Promise.all([import('./desk.js'), import('./books/book.js'), import(`./scenes/${name}.js`), import(`./books/${name}.js`), document.fonts.ready]);
    return (frame) => {
      const stage = element('div', 'hero-stage'), d = desk(stage, { still: calm.matches }), bar = element('div', 'hero-bar'), act = bar.appendChild(element('button', 'act')), say = bar.appendChild(element('p', 'say')); frame.append(stage, bar); const over = book(stage, d, print, calm); act.type = 'button'; say.setAttribute('role', 'status');
      d.onsay = (text) => { say.textContent = text ?? print.hint ?? ''; }; d.onbutton = (text) => { act.textContent = text; }; act.addEventListener('click', () => { over.clear(); d.act(); }); d.onsay(); d.onbutton(scene.action); d.show(scene); over.open();
      return { play() { if (!calm.matches) d.play(); }, pause: d.pause, resize() { d.resize(); over.resize(); }, calm() { d.still = calm.matches; if (calm.matches) d.pause(); } };
    };
  },
};

/* ---- One frame for each subject, made when it is first asked for. A picture that cannot be made, for want of 3D, leaves what was there; and there is no choice before the first one could be. ---- */
const made = {}; let chosen = 'biology', seen = false;
const run = () => { for (const [subject, one] of Object.entries(made)) one[subject === chosen && seen && !document.hidden ? 'play' : 'pause'](); };
async function show(subject) {
  chosen = subject; for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.subject === subject);
  const [kit, name] = SCENES[subject], fill = await kits[kit](name); if (chosen !== subject) return; const was = [...box.children].find((one) => !one.hidden), frame = box.querySelector(`[data-of=${subject}]`) ?? box.appendChild(element('div', 'hero-frame')), turn = (to) => { for (const one of box.children) one.hidden = one !== to; }; frame.dataset.of = subject; turn(frame);
  if (made[subject]) made[subject].resize(); else try { made[subject] = fill(frame); } catch (none) { turn(was); throw none; } row.classList.add('live'); run(); await made[subject].ready; document.documentElement.dataset.ready = subject;
}
const words = () => tabs.find((tab) => tab.dataset.subject === chosen).dataset.asks;
for (const tab of tabs) tab.addEventListener('click', () => { show(tab.dataset.subject); ask(words()); });
const fit = () => made[chosen]?.resize(), sharpen = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { fit(); sharpen(); }, { once: true });   // `sharpen`: the browser's zoom, or another screen, gives a pixel more dots or fewer
new ResizeObserver(fit).observe(box); sharpen(); new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio > .3; run(); }, { threshold: [0, .3, .31] }).observe(box); document.addEventListener('visibilitychange', run);
quiet.addEventListener('change', () => { calm.matches = quiet.matches; for (const one of Object.values(made)) one.calm(); run(); }); small.addEventListener('change', () => { for (const [subject, [kit]] of Object.entries(SCENES)) if (kit === 'drawn') { made[subject]?.off(); delete made[subject]; } show(chosen); });
show(chosen); setTimeout(() => ask(words()), ANYTHING);
