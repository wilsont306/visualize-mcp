// The lessons on the home page: which one the page speaks of, its opening as a picture, and the lesson itself in a frame once someone starts it.
import LESSONS from './lessons.js';

const part = document.querySelector('.taken'), box = part.querySelector('[data-lesson]'), first = box.querySelector('.first');
const fact = (name) => part.querySelector(`[data-fact=${name}]`), starts = [...part.querySelectorAll('[data-start]')], alone = part.querySelector('[data-alone]');
const phone = matchMedia('(max-width: 700px)'), LINE = 28, TALL = 28 * LINE + 1, TALLEST = 50 * LINE + 1; // the frame reaches from line to line of the sheet (style.css)
const frames = {}; let shown = 'biology';

/* ---- What the page says about a lesson, and its picture ---- */
const element = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
function tell(subject) {
  const lesson = LESSONS[subject]; shown = subject;
  for (const name of ['ask', 'sources', 'sites', 'steps', 'minutes', 'size']) fact(name).textContent = lesson[name];
  fact('more').textContent = lesson.sources - lesson.read.length;
  for (const [i, link] of fact('read').querySelectorAll('a').entries()) {
    const source = lesson.read[i]; link.parentElement.hidden = !source;
    if (source) Object.assign(link, { href: source.url, title: source.title, textContent: source.title });
  }
  for (const name of ['ask', 'read']) fact(name).replaceWith(fact(name).cloneNode(true)); // new ones, so they come in as the first did
  const [source, image] = first.querySelector('picture').children; source.srcset = lesson.small; image.src = lesson.picture; image.alt = `The first step of the lesson “${lesson.title}”`;
  for (const link of starts) link.href = `${lesson.page}#go`;
  alone.href = lesson.page;
  for (const tab of which.children) tab.setAttribute('aria-pressed', tab.dataset.lesson === subject);
  for (const [name, frame] of Object.entries(frames)) frame.hidden = name !== subject;
  settle();
}
// Before a lesson runs the margin has the button that starts it; while it runs, what is for one's own chat.
function settle() { const frame = frames[shown]; first.hidden = Boolean(frame); part.querySelector('.go').hidden = Boolean(frame); part.querySelector('.own').hidden = !frame; box.style.height = frame ? `${frame.tall}px` : ''; }

/* ---- The lesson itself. On a phone the link simply goes to its page. ---- */
function start(e) {
  if (phone.matches || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault();
  const subject = shown, lesson = LESSONS[subject], frame = Object.assign(element('iframe', { src: `${lesson.page}#go`, title: `Lesson: ${lesson.title}` }), { tall: TALL }); frames[subject] = frame; box.append(frame); settle();
  const top = box.getBoundingClientRect().top; if (top < 62 || top > innerHeight / 2) box.scrollIntoView({ behavior: 'instant' }); // 62: the bar over the page. In one go, so that nothing still moves when the step's heading gets the focus (below)
  frame.addEventListener('load', () => {
    const page = frame.contentDocument, main = page.querySelector('main'); if (document.activeElement !== frame) frame.focus({ preventScroll: true });
    // The frame is as high as the step that is open, so a lesson has no scroll bar of its own: it grows with the step, and gets shorter only for a new one.
    const fit = () => { if (main.offsetHeight <= frame.clientHeight) return; frame.tall = Math.min(TALLEST, Math.ceil((main.offsetHeight + 3) / LINE) * LINE + 1); if (shown === subject) settle(); };
    new ResizeObserver(fit).observe(main);
    // That also means a lesson can't tell that the top of its next step is above the screen. A step that opens gives its heading the focus, and what gets the focus is brought into view from here.
    page.addEventListener('focusin', ({ target }) => {
      if (target.tabIndex < 0) { frame.tall = TALL; settle(); fit(); }
      new IntersectionObserver(([{ isIntersecting }], look) => { look.disconnect(); if (!isIntersecting) target.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }, { rootMargin: '-70px 0px 0px' }).observe(target);
    });
  });
}
for (const link of starts) link.addEventListener('click', start);

/* ---- The five of them: a row of its own, and the first screen's row brings this one along ---- */
const which = part.querySelector('.which'), tabs = [...document.querySelectorAll('.subjects [data-subject]')].filter((tab) => LESSONS[tab.dataset.subject]);
which.append(...tabs.map((tab) => { const mine = element('button', { type: 'button' }, tab.textContent); mine.dataset.lesson = tab.dataset.subject; mine.addEventListener('click', () => tell(mine.dataset.lesson)); tab.addEventListener('click', () => tell(tab.dataset.subject)); return mine; }));
which.hidden = false; tell(shown);
