// The lessons on the home page: which one the page speaks of, its opening as a picture, and the lesson itself in a frame once someone starts it.
import LESSONS from './lessons.js';

const part = document.querySelector('.taken'), box = part.querySelector('[data-lesson]'), first = box.querySelector('.first'), tests = box.querySelector('.tests'), bar = document.querySelector('.top');
const fact = (name) => part.querySelector(`[data-fact=${name}]`), starts = [...part.querySelectorAll('[data-start]')], alone = part.querySelector('[data-alone]');
const phone = matchMedia('(max-width: 700px)'), LINE = 28, TALL = 24 * LINE + 1; // the frame reaches from line to line of the sheet (style.css), and the lesson's card fills it (around.css)
const frames = {}; let shown; // the lessons that were started, by subject: each frame has `runs`, and how `tall` it is to be

/* ---- What the page says about a lesson, and its picture ---- */
const element = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
function tell(subject) {
  if (subject === shown) return;
  if (frames[shown] && !frames[shown].runs) drop(shown); // one that is still on its way is given up
  const lesson = LESSONS[subject]; shown = subject; cue('start');
  for (const name of ['ask', 'steps', 'minutes']) fact(name).textContent = lesson[name];
  fact('ask').replaceWith(fact('ask').cloneNode(true)); // a new one, so it comes in as the first did
  const [source, image] = first.querySelector('picture').children; source.srcset = lesson.small; image.src = lesson.picture; image.alt = `The opening of the lesson “${lesson.title}”, with its goal and its steps`;
  for (const link of starts) link.href = lesson.page + (link === tests ? '#test' : '#go');
  alone.href = lesson.page;
  for (const tab of which.children) tab.setAttribute('aria-pressed', tab.dataset.lesson === subject);
  for (const [name, frame] of Object.entries(frames)) frame.hidden = name !== subject;
  settle();
}
// Before a lesson runs there is its picture, and the button that starts it in the margin; while it runs, the way to get Visualize and to its own page.
function settle() {
  const frame = frames[shown], runs = Boolean(frame?.runs);
  first.hidden = tests.hidden = part.querySelector('.go').hidden = runs; part.querySelector('.own').hidden = !runs; box.style.height = runs ? `${frame.tall}px` : '';
}
function drop(subject) { frames[subject].remove(); delete frames[subject]; settle(); }
// The plate on the picture and the button in the margin say how it goes, also to who can't see them.
const CUES = { start: 'Start the lesson', loads: 'Loading the lesson…', lost: 'It did not load. Try again' };
function cue(now) { first.dataset.now = now; for (const words of [first.querySelector('.cue span'), part.querySelector('.go .btn')]) words.textContent = CUES[now]; document.getElementById('heard').textContent = now === 'start' ? '' : CUES[now]; }

/* ---- The lesson itself. On a phone the link simply goes to its page. ---- */
const inSight = (one) => { const { top, bottom } = one.getBoundingClientRect(); return bottom > bar.offsetHeight && top < innerHeight; };
// While something above it gets higher or lower, what one looks at stays where it is in the window. If it ends in the upper half of that, its end does.
function stays(one, change) {
  const edge = one.getBoundingClientRect().bottom < innerHeight / 2 ? 'bottom' : 'top', place = () => one.getBoundingClientRect()[edge], was = place();
  change(); const moved = place() - was; if (moved) scrollBy({ top: moved, behavior: 'instant' });
}
// It loads behind its picture, which stays until the lesson has opened (around.js says when), at its first step or, for "Test me first", at its first question.
function start(e) {
  if (phone.matches || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault();
  if (frames[shown]) return; // it is on its way
  const subject = shown, lesson = LESSONS[subject], frame = Object.assign(element('iframe', { src: lesson.page + e.currentTarget.hash, title: `The lesson “${lesson.title}”` }), { tall: TALL, runs: false });
  frames[subject] = frame; box.append(frame); cue('loads');
  const { top } = box.getBoundingClientRect(), pressed = document.activeElement; if (top < bar.offsetHeight || top > innerHeight / 2) box.scrollIntoView({ behavior: 'instant' });
  const lost = () => { if (frames[subject] === frame) { drop(subject); cue('lost'); } };
  frame.addEventListener('lost', lost);
  frame.addEventListener('load', () => { if (!frame.contentDocument?.documentElement.classList.contains('scripted')) lost(); }); // not even its page came
  frame.addEventListener('opened', () => {
    const on = document.activeElement, waits = on === pressed;
    stays(waits || on === document.body || !inSight(on) ? box : on, () => { frame.runs = true; settle(); cue('start'); follow(frame); }); // the row above it is another now, and it can be higher than its picture
    if (waits) (frame.contentDocument.querySelector('#nb:not(.whole) .step[data-state=now] h2') ?? frame).focus({ preventScroll: true }); // who has gone on to something else keeps the keyboard there
  });
}
// The frame is always as high as its lesson, so there is no scroll bar in it and no blank under it. That also means the lesson can't tell what of it is on the screen: what it opens, asks, answers or gives the keyboard comes into view from here, at once and with the page moving no more than that takes.
function follow(frame) {
  const page = frame.contentDocument, main = page.querySelector('main'), GAP = 14; let keys, pressed = 0;
  // The lesson holds the foot of its card at the window's end while the card goes on below it (holdFoot in src/page/lesson.js). For that it has to hear that this page scrolls, and what comes into view here stays clear of the foot.
  const tellIt = () => { if (!frame.hidden) frame.contentWindow.dispatchEvent(new Event('scroll')); }, footed = () => parseFloat(page.documentElement.style.getPropertyValue('--foot-h')) || 0;
  addEventListener('scroll', tellIt, { passive: true }); addEventListener('resize', tellIt); requestAnimationFrame(tellIt);
  // What a lesson does by itself, as a run that has played to its end, moves nothing here; nor does what comes once its reader has gone on to something else on this page.
  const press = () => { pressed = performance.now(); }, byHand = () => performance.now() - pressed < 700, isHere = () => inSight(frame) && (byHand() || page.hasFocus());
  page.addEventListener('click', press, true); for (const one of [page, document]) one.addEventListener('keydown', press, true); // the keyboard also comes in from here
  // Never lower than its picture, though. A lesson that is put away has no height at all: its frame keeps the one it had. Whoever has the keyboard somewhere else on the page keeps that where it is, and whoever is further down what they look at.
  const fit = () => {
    const tall = Math.max(TALL, Math.ceil((main.offsetHeight + 3) / LINE) * LINE + 1), on = document.activeElement; if (frame.hidden || tall === frame.tall) return;
    const grow = () => { frame.tall = tall; settle(); frame.contentWindow.scrollTo(0, 0); }; if (frame.getBoundingClientRect().bottom < bar.offsetHeight) stays(which, grow); else if (on !== frame && on !== document.body && inSight(on)) stays(on, grow); else grow();
  };
  // From the top of one part to the foot of another. Where that top is hidden, or close to it (what comes up still slides up a little), the page goes to `lead`, which can start above it. The foot that is held at the window's end hides nothing of it.
  const bring = (from, { to = from, lead = from } = {}) => {
    const at = frame.getBoundingClientRect(), under = bar.offsetHeight, over = to.matches('.step, .cell') || to.closest('.acts, .next') ? 0 : footed();
    const down = at.top + lead.getBoundingClientRect().top - under - GAP, foot = at.top + to.getBoundingClientRect().bottom + over + GAP - innerHeight;
    scrollBy({ top: at.top + from.getBoundingClientRect().top < under + GAP / 2 ? down : Math.max(0, Math.min(down, foot)), behavior: 'instant' });
  };
  fit(); new ResizeObserver(() => { const seen = inSight(frame); fit(); if (seen && !inSight(frame)) bring(page.activeElement); }).observe(main); // what gets much shorter while one looks at its end would leave the screen
  new MutationObserver((changes) => {
    if (!isHere()) return; // it is put away, or the reader is elsewhere on the page. Asked before the frame gets shorter: from the foot of a long step all of it would be out of sight.
    const added = changes.flatMap(({ addedNodes }) => [...addedNodes]), question = added.map((node) => node.querySelector?.('.q')).find(Boolean), answer = changes.find(({ target, addedNodes }) => target.matches('.band') && addedNodes.length)?.target;
    const set = (name, wanted) => changes.find(({ target, attributeName }) => attributeName === name && target.matches(wanted))?.target, part = set('aria-current', '[aria-current=step]'), sure = added.find((node) => node.matches?.('.sure'));
    if (changes.some(({ attributeName }) => attributeName === 'data-state')) { // steps opened and closed; the whole lesson on one page sees to itself
      const step = main.querySelector('.step[data-state=now]'), head = step.querySelector('.cell-h'); fit();
      if (!main.matches('.whole')) bring(head, { to: step, lead: step }); // down to its button, where the window has room for it
    } else if (question) {
      const step = question.closest('.step'); fit(); if (byHand()) bring(question, { lead: step.offsetHeight + GAP < innerHeight - bar.offsetHeight ? step : question }); // the whole card where the window has room for it
    } else if (answer) { fit(); bring(answer, { to: answer.closest('.cell') });
    } else if (part) { const step = part.closest('.step'); fit(); bring(part, { to: part.parentElement, lead: step.offsetHeight + GAP < innerHeight - bar.offsetHeight ? step : part });
    } else if (sure) { fit(); bring(sure); } else return;
    keys = null;
  }).observe(main.querySelector('#steps'), { subtree: true, childList: true, attributeFilter: ['data-state', 'aria-current'] });
  page.addEventListener('focusin', ({ target }) => {
    keys = target; requestAnimationFrame(() => { if (keys === target && inSight(frame) && byHand() && !target.matches(':active, [type=radio], .whole h2')) bring(target); }); // not what one presses oneself, nor a title that the whole lesson on one page goes to by itself
  });
  // Who closes a list from its end, with the keyboard, comes back to the line that opens it.
  page.addEventListener('toggle', ({ target }) => { const line = target.firstElementChild; if (!target.open && line === page.activeElement && inSight(frame)) { fit(); bring(line); } }, true);
  // The space bar turns the page too: a frame keeps it to itself, unlike the arrows and Page Down.
  page.addEventListener('keydown', (e) => {
    if (e.key !== ' ' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('button, input, select, textarea, summary')) return;
    e.preventDefault(); scrollBy({ top: (e.shiftKey ? -.875 : .875) * (innerHeight - bar.offsetHeight) });
  });
}
for (const link of starts) link.addEventListener('click', start);
// One further up goes to its own lesson: it starts here, or is shown if it runs already.
for (const link of document.querySelectorAll('.sides [data-start]')) link.addEventListener('click', (e) => { if (!phone.matches && !(e.ctrlKey || e.metaKey || e.shiftKey)) { tell(link.dataset.start); if (frames[shown]) box.scrollIntoView({ behavior: 'instant' }); } start(e); });

/* ---- All of them: a row of its own, and the first screen's row brings this one along ---- */
const which = part.querySelector('.which'), tabs = [...document.querySelectorAll('.subjects [data-subject]')].filter((tab) => LESSONS[tab.dataset.subject]);
which.append(...tabs.map((tab) => {
  const { subject } = tab.dataset, mine = element('button', { type: 'button' }, tab.textContent); mine.dataset.lesson = subject;
  for (const one of [mine, tab]) one.addEventListener('click', () => stays(one, () => tell(subject))); // the lesson before can be much higher than the picture of the next
  return mine;
}));
which.hidden = false; tell('biology');
