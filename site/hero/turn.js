// On to another subject: its question, and the box, come in at one side while what was there goes out at the other, and the drawings in the margins fade over to its own. What stands further on in the row comes from the right.
// All of it moves for everyone, also for who has asked for less movement, as the way up to a part does: it was their click that began it.
const SLIDE = { duration: 650, easing: 'cubic-bezier(.45, .05, .2, 1)' };
const STEPS = [0, .125, .25, .375, .5, .625, .75, .875, 1];
const TURNS = .4, AWAY = 36;            // when, of all that time, the drawings in the margins are the other ones; and how many pixels they go along

// `box`: with one frame for each subject; `tabs`: their buttons, in the same order; `question`: the words over the box
export function turner(box, tabs, question) {
  const first = box.parentElement, frames = [...box.children], gone = new Map(); let going = [], stands, open = frames.findIndex((frame) => !frame.hidden);   // `gone`: the questions that are on their way out, each with its frame; `stands`: when nothing moves any more
  const margins = () => getComputedStyle(first, '::before'), spot = (frame) => new DOMMatrixReadOnly(getComputedStyle(frame).transform).m41 / box.clientWidth;   // `spot`: where a frame is on its way, counted in boxes from its place
  const rest = () => { for (const frame of frames) { frame.hidden = frame !== frames[open]; frame.inert = false; } for (const one of gone.values()) one.remove(); gone.clear(); box.classList.remove('turning'); };
  // The question that was there goes on as a picture of itself, and the new one is said at once.
  const ask = (words, last) => {
    const was = question.cloneNode(true); was.removeAttribute('id'); was.removeAttribute('aria-live'); was.setAttribute('aria-hidden', true); was.classList.add('gone'); was.style.top = `${question.offsetTop}px`; question.after(was); gone.set(last, was); question.textContent = words;
  };
  const fade = (by, { backgroundImage: was, opacity, transform }) => {
    const [to, from] = [-by, by].map((way) => `translateX(${way * AWAY}px)`), on = { pseudoElement: '::before' };
    return [first.animate([{ opacity, transform }, { opacity: 0, transform: to, offset: TURNS }, { opacity: 0, transform: from, offset: TURNS }, { opacity: 1, transform: 'none' }], { ...on, duration: SLIDE.duration }), first.animate({ backgroundImage: [was, was] }, { ...on, duration: SLIDE.duration * TURNS })];
  };
  // Who chooses again before the box stands still goes on from where it is; until then nothing in it can be pressed. The answer comes when nothing moves any more, or something else has been chosen.
  return function turn(subject) {
    const next = tabs.findIndex((tab) => tab.dataset.subject === subject), last = frames[open], into = frames[next], by = Math.sign(next - open), { backgroundImage, opacity, transform } = margins();
    open = next; for (const tab of tabs) tab.setAttribute('aria-pressed', tab === tabs[next]); if (into === last) return stands;
    if (getComputedStyle(box).position === 'static') { question.textContent = tabs[next].dataset.asks; return rest(); }   // hero.css has not come
    // What one still sees keeps moving; the new one comes in beside all of that.
    const there = frames.filter((frame) => !frame.hidden && frame !== into).map((frame) => [frame, spot(frame)]).filter(([, at]) => Math.abs(at) < .999), from = into.hidden ? Math[by > 0 ? 'max' : 'min'](...there.map(([, at]) => at)) + by : spot(into);
    ask(tabs[next].dataset.asks, last); for (const frame of frames) { frame.inert = true; frame.hidden = frame !== into && !there.some(([one]) => one === frame); if (frame.hidden || frame === into) { gone.get(frame)?.remove(); gone.delete(frame); } } box.classList.add('turning');
    const wide = box.clientWidth, before = going, slide = (one, at, words) => { const way = STEPS.map((u) => at - from * u); return one.animate({ transform: way.map((x) => `translateX(${x * wide}px)`), ...(words && { opacity: way.map((x) => Math.max(0, 1 - 2 * Math.abs(x))) }) }, SLIDE); };   // a question is gone where the box ends
    const mine = going = [slide(into, from), slide(question, from, true), ...there.flatMap(([frame, at]) => [slide(frame, at), slide(gone.get(frame), at, true)])];
    mine.push(...fade(by, { backgroundImage, opacity, transform })); for (const one of before) one.cancel();
    return stands = Promise.allSettled(mine.map((one) => one.finished)).then(() => { if (going === mine) rest(); });
  };
}
