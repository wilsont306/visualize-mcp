// The algorithm block, watch first and then try: the engine's real run as a figure the student steps through or plays.
// Its bars have the state that matters in view (the pivot, the boundary i), what this move does is the caption right
// under them, in plain words, and then come a key to the colours and the pseudocode line in play. The run's own move is
// the card's main button, with Play beside it. Practice on a fresh array opens once the run reaches its end, or on "Try
// one yourself", last in the cell like any question, so the band and Check answer right under its box: one Try again
// before the answer shows, and the first result is the step's (ctx.record). More controls can run the same numbers in
// order or largest first, and the comparisons each order took show side by side: the best and worst cases, seen.
import { ALGORITHMS, PRACTICE, trace, freshArray, practiceProblem, checkAnswer, answerShape } from '../engines/algorithms.js';
import { rng } from './sketch/random.js';
import { MOVE_ASKS, HOLDS, checkAsks } from './asks.js';
import { holds } from './holds.js';
import { typedRow } from './typed.js';
import { asTyped } from './answers.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const boxOf = (node) => node.getBoundingClientRect();
// Whether one box hides part of another. Boxes whose edges only meet do not.
const covers = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

// What the colours on the bars mean, named for each algorithm: [the bar's role, its words].
const KEY = {
  bubble: [['compare', 'compared'], ['move', 'swapped'], ['done', 'in place']],
  insertion: [['pivot', 'the key'], ['compare', 'compared with the key'], ['move', 'shifted or placed'], ['done', 'in place']],
  selection: [['pivot', 'smallest so far'], ['compare', 'compared with it'], ['move', 'swapped'], ['done', 'in place']],
  merge: [['compare', 'compared'], ['move', 'copied back'], ['out', 'not in this merge'], ['done', 'in place']],
  quick: [['pivot', 'pivot'], ['compare', 'checked against the pivot'], ['move', 'swapped'], ['done', 'in place'], ['out', 'not in this part']],
  heap: [['compare', 'compared'], ['move', 'swapped'], ['done', 'in place']],
};
// The pseudocode's index variables, drawn under the bars, and what each one marks.
const POINTERS = { quick: [['i', 'where the next smaller number goes']] };
// Words that wrap as a whole where they fit on a line (CSS): what a move says of an index variable (i = 3), each
// clause of a line of pseudocode after its first, and each of several counts, with the dot after it, so that no line
// starts with a dot.
const moveWords = (text) => text.split(/(\(?\bi = \d+[).,]*)/).map((part, i) => (i % 2 ? el('span', {}, part) : part));
const codeWords = (line) => line.split(/((?<=[;:]) | {3}(?=\())/).map((part, i) => (i && i % 2 === 0 ? el('span', {}, part) : part));
const dotted = (counts) => counts.flatMap((words, i) => [i ? ' ' : '', el('span', {}, ...words, counts[i + 1] ? ' ·' : '')]);
// The orders of the same numbers a run can show, in the order the comparisons line lists them: as they came (named
// for what they are), smallest first, largest first.
const ORDERS = ['shuffled', 'in order', 'reversed'];
const ascending = (a) => [...a].sort((x, y) => x - y);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const orderOf = (a) => (same(a, ascending(a)) ? 'in order' : same(a, ascending(a).reverse()) ? 'reversed' : 'shuffled');
// What the caption says before the first move: with the run's buttons at the foot, and with the practice's.
const START = 'Press Next move to see the first move, or Play to watch them all.';
const WAITING = 'Press Back to the run to see how these numbers are sorted.';
// What Predict asks, once per round after the first.
const PREDICT = {
  bubble: 'Predict what each pass carries to the end',
  insertion: 'Predict where each key goes',
  selection: 'Predict what each pass puts in place',
  merge: 'Predict where each merge puts its first number',
  quick: 'Predict where each pivot lands',
  heap: 'Predict what each round moves to the end',
};

// What is right about a wrong answer, without giving it away: how many numbers are in place, or which way to go.
function nudge(problem, typed) {
  const nums = String(typed).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (Array.isArray(problem.answer)) {
    const placed = problem.answer.filter((v, i) => nums[i] === v).length;
    return placed ? `${placed} of ${problem.answer.length} numbers ${placed === 1 ? 'is' : 'are'} in the right place.` : 'None of the numbers is in the right place yet.';
  }
  const [x] = nums;
  if (problem.kind === 'lands') return `Not position ${x}. It lands further ${x < problem.answer ? 'right' : 'left'}.`;
  return `Not ${x}. It is ${x < problem.answer ? 'more' : 'fewer'} than that.`;
}

// One practice problem as a view, in the shape lesson.js asks its questions with (see typedView there): the question,
// an answer box, and grade() against the engine's answer. A missed problem can come back in the review as a fresh one
// of the same kind: practiceView(practiceProblem(name, rand, { kind }), disc), asked with its hint and solution. disc
// draws the mark by the answer (lesson.js).
export function practiceView(problem, disc) {
  const id = `algo-answer-${Math.random().toString(36).slice(2, 8)}`;
  const list = Array.isArray(problem.answer);
  // A position or a count is never negative: the digits keyboard has all it needs.
  const field = asTyped(el('input', { type: 'text', className: 'answer', id, autocomplete: 'off', inputMode: list ? 'text' : 'numeric' }));
  const truth = list ? problem.answer.join(', ') : String(problem.answer);
  const typed = typedRow(field, disc);
  const v = {
    q: problem.q,
    kind: '',
    node: el('div', {}, el('p', { className: 'q' }, problem.q), el('label', { className: 'field-label', htmlFor: id }, 'Your answer'), typed.row, el('p', { className: 'small-note' }, `Answer with ${problem.format}.`)),
    box: field,
    // What to type before it can be checked: the right count of numbers.
    get needs() {
      return answerShape(problem, field.value) || 'Type an answer first';
    },
    ready: () => !answerShape(problem, field.value),
    grade() {
      const said = field.value.trim();
      const right = checkAnswer(problem, said);
      return { right, said, truth, why: right ? '' : nudge(problem, said), because: problem.why };
    },
    mark: typed.mark,
    reveal: () => {},
    reset: typed.reset,
    lock: () => (field.readOnly = true),
    unlock: () => (field.readOnly = false),
    focus: () => field.focus(),
    onChange: null,
  };
  typed.row.after(holds(field, HOLDS.answer));
  field.addEventListener('input', () => v.onChange?.());
  return v;
}

// ctx: level (the lesson's), c (the cell: primary, gate, secondary, tell, clear, setOutcome, asks), next (the primary
// that moves on), record(right, { said, truth, problem }) (the step's result: the first check of the first problem),
// skip() (the first problem skipped: it comes back in the review), inView(show) (scrolls, and again once the frame has
// grown), showInTurn(...parts) (what show calls to bring parts into view: where they don't all fit, the last wins), say,
// tell, tall (the lesson is in a frame as tall as it is, on another page), and btn, player, choice and icon, the buttons and signs every card has. It sets c.onTest, which the page calls
// when the test path opens the step.
export function algorithmBlock(b, ctx) {
  const { c, level, say, tell, btn, player, choice, icon, inView, showInTurn, tall } = ctx;
  const info = ALGORITHMS[b.algorithm];
  const rand = rng((Math.random() * 2 ** 32) >>> 0);
  let run = trace(b.algorithm, b.input ?? freshArray(8, rand));
  // The numbers as they came (the lesson's, a new array's or a practice problem's), which In order and Reversed sort,
  // and how many comparisons each order of them took: the order they came in from the start, as the one to compare
  // with, and the others once their run reaches its end.
  let given = run.input;
  const took = new Map([[orderOf(given), run.comparisons]]);
  const counted = () => ORDERS.filter((o) => took.has(o)).map((o) => [o, took.get(o)]);
  const reordered = () => orderOf(run.input) !== orderOf(given); // the bars show them in another order
  let k = -1; // the move shown; -1 is the input
  let timer = null;
  let moved = false; // the student has made a move, on any array
  let reachedEnd = false;
  const answered = new Set(); // the moves whose round question was answered, in this run
  let posed = null; // the round question last asked, while it shows: for Ask
  let predictions = { right: 0, asked: 0 };

  const bars = el('div', { className: 'bars', role: 'img' });
  const pointers = POINTERS[b.algorithm] ?? [];
  // The new list a merge builds, its numbers under the positions they go back to, so that those written over in the bars
  // are still in sight.
  const merged = b.algorithm === 'merge' ? el('div', { className: 'merged', ariaHidden: 'true' }) : null;
  const key = el(
    'ul',
    { className: 'algo-key', ariaLabel: 'What the colours mean' },
    ...KEY[b.algorithm].map(([role, words]) => el('li', {}, el('i', { className: `sw ${role}`, ariaHidden: 'true' }), words)),
    ...pointers.map(([name, words]) => el('li', {}, el('b', { className: 'ptr' }, name), ` ${words}`)),
  );
  const note = el('p', { className: 'algo-note' });
  const caption = el('div', { className: 'algo-caption' });
  const ask = el('div', { className: 'algo-ask', hidden: true });
  const count = el('span', { className: 'count' });
  const tally = el('div', { className: 'algo-tally' });
  const back = btn('', 'compact');
  back.append(icon('left'), 'Back');
  const controls = el('div', { className: 'algo-controls', role: 'group', ariaLabel: 'The run' }, tally, back);
  const play = player(['Play']);
  // The comparisons each order of these numbers took, side by side, once they have been put in another order.
  const runs = el('p', { className: 'algo-runs', tabIndex: -1, hidden: true });
  // The pseudocode, each line hung from its own indent. Folded, it is the line in play, and on a phone its heading (CSS).
  const code = el('ol', { className: 'pseudo', id: `${b.id}-pseudo` }, ...info.pseudo.map((line) => el('li', {}, el('code', {}, ...codeWords(line)))));
  [...code.children].forEach((li, i) => li.style.setProperty('--in', info.pseudo[i].search(/\S/)));
  const allLines = el('details', { className: 'algo-lines' }, el('summary', {}, `All ${info.pseudo.length} lines`));
  allLines.firstChild.setAttribute('aria-controls', code.id);
  // In the widest frames all of it stands open beside the bars, but folded for a beginner, until the student folds or
  // opens it. The page widens under a run: a lesson opened in full screen.
  const widest = matchMedia('(min-width: 1050px)');
  const unfold = () => (allLines.open = widest.matches && level !== 'beginner');
  allLines.firstChild.addEventListener('click', () => widest.removeEventListener('change', unfold), { once: true });
  widest.addEventListener('change', unfold);
  unfold();
  const reset = btn('Start again', 'compact');
  const fresh = btn('New array', 'compact');
  const inOrder = btn('In order', 'compact');
  const reversed = btn('Reversed', 'compact');
  const sameId = `algo-same-${Math.random().toString(36).slice(2, 8)}`;
  const sameNumbers = el('span', { className: 'choice', role: 'group' }, el('span', { id: sameId }, 'Same numbers'), inOrder, reversed);
  sameNumbers.setAttribute('aria-labelledby', sameId);
  const speed = choice('Speed', [['700', 'Slow'], ['300', 'Normal'], ['90', 'Fast']], '300'); // the time between moves, in ms
  const predictBox = el('input', { type: 'checkbox' });
  // Enter switches Predict, as Space does, rather than pressing the cell's main button and leaving the step; once,
  // however long it is held.
  predictBox.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) predictBox.click();
  });
  const practice = el('section', { className: 'algo-practice', hidden: true, ariaLabel: 'Try one yourself' });

  function draw() {
    const s = run.steps[k];
    const a = s ? s.array : run.input;
    const max = Math.max(...run.input); // one scale for the whole run: while a merge copies back, its largest may be out
    const sofar = run.steps.slice(0, k + 1);
    const done = new Set(sofar.flatMap((x) => (x.op === 'done' ? x.all ?? [x.i] : [])));
    const range = [...sofar].reverse().find((x) => x.op === 'range');
    const end = k === run.steps.length - 1;
    bars.replaceChildren(
      ...a.map((v, i) => {
        // The pivot keeps its own colour and its tag while it is compared; the number checked against it is lit.
        const tagged = s?.tag?.at === i;
        const moving = s && ((s.op === 'swap' && (i === s.i || i === s.j)) || (s.op === 'write' && i === s.i));
        const role = moving ? 'move' : s?.op === 'compare' && (i === s.i || i === s.j) && !tagged ? 'compare' : tagged || (s?.op === 'pivot' && i === s.i) ? 'pivot' : '';
        const out = range && !end && !done.has(i) && (i < range.i || i > range.j);
        const bar = el('div', { className: ['bar', role, done.has(i) && 'done', out && 'out'].filter(Boolean).join(' ') }, el('span', { className: 'v' }, String(v)));
        const here = Object.entries(s?.ptr ?? {}).filter(([, at]) => at === i);
        const slot = el('div', { className: 'slot' }, bar, tagged ? el('span', { className: 'tag' }, s.tag.text) : null, el('span', { className: 'i' }, String(i)), here.length ? el('span', { className: 'ptrs' }, ...here.map(([name]) => el('b', { className: 'ptr' }, name))) : null);
        slot.style.setProperty('--h', `${12 + (88 * v) / max}%`);
        return slot;
      }),
    );
    seatTag();
    const { lo, hi, list } = s?.merged ?? { lo: 0, hi: -1, list: [] };
    merged?.classList.toggle('idle', hi < 0);
    merged?.replaceChildren(el('p', { className: 'small-note' }, 'The new list'), el('div', {}, ...a.map((_, i) => el('span', { className: i < lo || i > hi ? 'off' : '' }, String(list[i - lo] ?? '')))));
    const tag = s?.tag ? ` The ${s.tag.text}, ${a[s.tag.at]}, is at position ${s.tag.at}.` : '';
    const ptr = s?.ptr ? ` ${Object.entries(s.ptr).map(([name, at]) => `${name} = ${at}`).join(', ')}.` : '';
    bars.setAttribute('aria-label', `The numbers are ${a.join(', ')}.${list.length ? ` The new list is ${list.join(', ')}.` : ''}${tag}${ptr}`);
    [...code.children].forEach((li, i) => li.classList.toggle('on', s?.line === i));
    const writes = sofar.reduce((n, x) => n + (x.op === 'swap' ? 2 : x.op === 'write' ? 1 : 0), 0);
    const compares = sofar.filter((x) => x.op === 'compare').length;
    count.replaceChildren(...counts(k + 1, compares, writes));
    if (s) note.replaceChildren(...moveWords(end ? `${s.note} Sorted, in ${run.comparisons} comparisons and ${run.writes} writes.` : s.note));
    back.disabled = k < 0;
    turnTo();
    runs.hidden = took.size < 2 && !reordered();
    runs.replaceChildren(...dotted(counted().map(([o, n], i) => [el('b', {}, String(n)), `${i ? '' : ' comparisons when'} ${o}`])));
  }

  // The tag stands on its own bar. A word wider than the bar keeps within the run, and while it covers the number of
  // another bar it goes above that bar too, with a line down to its own (CSS).
  function seatTag() {
    const tag = bars.querySelector('.tag');
    if (!tag) return;
    const own = tag.parentElement;
    const [run, at, wide] = [boxOf(bars), boxOf(own), tag.offsetWidth];
    tag.style.left = `${Math.min(Math.max((at.width - wide) / 2, run.left - at.left), run.right - at.left - wide)}px`;
    let under = own;
    do {
      own.style.setProperty('--over', under.style.getPropertyValue('--h'));
      under = [...bars.children].find((slot) => slot !== own && covers(boxOf(tag), boxOf(slot.querySelector('.v'))));
    } while (under);
  }
  new ResizeObserver(seatTag).observe(bars);

  // How far the run is: "Move 6 of 37 · 4 comparisons · 0 writes", and how the predictions went once there are some.
  function counts(at, compares, writes) {
    const all = [`Move ${at} of ${run.steps.length}`, `${compares} ${compares === 1 ? 'comparison' : 'comparisons'}`, `${writes} ${writes === 1 ? 'write' : 'writes'}`, predictions.asked && `predictions ${predictions.right} of ${predictions.asked} right`];
    return dotted(all.filter(Boolean).map((words) => [words]));
  }

  // The caption's box and the count's are as tall as the longest thing they say in this run (each caption is in its box,
  // unseen, and the last count in its own), so what is under them stays where it is from move to move. The last move's
  // totals are left out of the caption: the practice comes up with them.
  const unseen = (tag, words) => el(tag, { className: 'sizer', ariaHidden: 'true' }, ...words);
  function hold() {
    caption.replaceChildren(note, ...[...new Set([START, WAITING, ...run.steps.map((s) => s.note)])].map((words) => unseen('p', moveWords(words))));
    tally.replaceChildren(count, unseen('span', counts(run.steps.length, run.comparisons, run.writes)));
  }

  // ---- The card's foot: the run's, or the practice's ----
  // While there is a move to make the foot is the run's: Next move is the main button, Play stands beside it, and the
  // step can be left as it is (the Next line). The practice has it from the run's end, or from "Try one yourself" on. A
  // press on any of the run's controls gives it back to the run, and the practice waits as it was, with its band (CSS),
  // until it is asked for again or the run ends.
  const main = () => c.step.cell.querySelector('[data-primary]');
  const turn = btn('Try one yourself', 'compact');
  let practising = null; // whether the practice has the foot; null before anything has
  function toRun() {
    if (practising === false) return;
    practising = false;
    practice.hidden = true;
    c.free = true;
    c.secondary(play);
    c.primary('Next move', nextMove, '', { often: true });
    turnTo();
  }
  // What the button under the run turns the foot to. At the run's end there is no move to go back to. Before the first
  // move the caption names the button that leads to it, which is this one while the practice has the foot.
  function turnTo() {
    turn.textContent = practising ? 'Back to the run' : problem ? 'Back to the practice' : 'Try one yourself';
    turn.hidden = Boolean(practising) && k === run.steps.length - 1;
    if (k < 0) note.textContent = practising ? WAITING : START;
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    play.playing(false);
  }
  // One move on. With Predict on, a round after the first stops for its question; the last move opens practice.
  function forward() {
    if (k >= run.steps.length - 1) return stop();
    // Whether the student is still at the run's buttons: the focus is on one of them, or on nothing nearer, as Safari and
    // Claude's iPhone app focus no button that is pressed. While it plays they may have gone on to write to Claude.
    const on = document.activeElement;
    const held = (!timer || document.hasFocus()) && (c.acts.contains(on) || on.contains(c.acts));
    // In a frame as tall as the lesson (tall) the whole page around it would move, and the bars go off it just as they are sorted:
    // there a run that got to its end by itself opens the practice under it and moves nothing.
    const stays = Boolean(timer) && tall;
    k++;
    moved = true;
    ask.hidden = true;
    const end = k === run.steps.length - 1;
    if (end) took.set(orderOf(run.input), run.comparisons);
    draw();
    const x = predictBox.checked ? run.asks.find((q) => q.at === k && !answered.has(k)) : null;
    if (x) {
      stop();
      question(x);
    } else if (end) {
      stop();
      reachedEnd = true;
      openPractice();
      // The foot is the practice's now. Focus goes on from the run's buttons to the practice they lead to, which comes
      // into view under the run, down to Check: where that doesn't all fit, its question before the run's last words, and
      // those before the box to answer in. On the numbers put in another order the comparisons take the focus, and come
      // before all that: they say how this order went against the others.
      if (reordered()) {
        tell({ block: b.id, type: 'algorithm', algorithm: b.algorithm, watched: orderOf(run.input), comparisons: Object.fromEntries(counted()) });
        if (held) {
          runs.focus({ preventScroll: true });
          if (!stays) inView(() => showInTurn(c.acts, runs));
        }
      } else if (held) {
        heading.focus({ preventScroll: true });
        if (!stays) inView(() => showInTurn(c.acts, practice, note, practice.querySelector('.q')));
      }
    } else if (timer) timer = setTimeout(forward, Number(speed.value));
    outcome();
  }

  // The question for the round about to run: pick one, and the answer says why.
  function question(x) {
    posed = x;
    ask.hidden = false;
    ask.classList.remove('right', 'wrong');
    const options = x.options.map((o) => {
      const pick = btn(o.text, 'compact');
      pick.addEventListener('click', () => {
        const right = o.value === x.answer;
        answered.add(x.at);
        predictions = { right: predictions.right + (right ? 1 : 0), asked: predictions.asked + 1 };
        ask.classList.add(right ? 'right' : 'wrong');
        ask.replaceChildren(el('p', {}, el('b', {}, right ? 'Right.' : 'Not quite.'), ` ${x.why}`));
        tell({ block: b.id, type: 'algorithm', algorithm: b.algorithm, q: x.q, predicted: o.text, right, predictions: `${predictions.right} of ${predictions.asked}` });
        hold();
        draw();
        say(ask.textContent);
        toRun();
        main().focus({ preventScroll: true });
        inView(() => showInTurn(c.acts, ask));
      });
      return pick;
    });
    ask.replaceChildren(el('p', {}, x.q), el('div', { className: 'actions', role: 'group', ariaLabel: x.q }, ...options));
    say(x.q);
  }

  // Another array in the bars, from its start: the same numbers, or (fresh) new ones, whose comparisons count afresh.
  function load(input, { fresh = false } = {}) {
    stop();
    ask.hidden = true;
    run = trace(b.algorithm, input);
    if (fresh) {
      given = run.input;
      took.clear();
      took.set(orderOf(given), run.comparisons);
    }
    k = -1;
    answered.clear();
    hold();
    draw();
    toRun();
  }
  // These numbers from the start, with Next move ready and the run in view.
  function rerun(input, words, opts) {
    load(input, opts);
    say(`${words} ${run.input.join(', ')}. Press Next move.`);
    backToRun();
  }
  // Next move with the keyboard on it, and the run in view, from the bars down to the foot. Where that does not all fit,
  // the foot and what fits over it: the caption names Next move.
  function backToRun() {
    toRun();
    main().focus({ preventScroll: true });
    inView(() => showInTurn(bars, c.acts));
  }

  back.addEventListener('click', () => {
    stop();
    ask.hidden = true;
    k = Math.max(-1, k - 1);
    draw();
    toRun();
    if (back.disabled) backToRun(); // at the start Back switches off: the keyboard goes on to Next move
    say(note.textContent);
  });
  function nextMove() {
    stop();
    forward();
    if (ask.hidden) say(note.textContent);
  }
  // As it starts to play the run comes into view: where it does not all fit, the bars before the button that stops them.
  // In a tall frame the bars go to the top of the window: nothing moves there as the run ends (forward), and so the
  // practice that opens under it has room above the foot.
  play.addEventListener('click', () => {
    if (timer) return stop();
    play.playing(true);
    timer = setTimeout(forward, 0);
    inView(() => (tall ? bars.scrollIntoView({ block: 'start', behavior: 'instant' }) : showInTurn(c.acts, bars)));
  });
  turn.addEventListener('click', () => {
    if (practising) return backToRun();
    stop();
    openPractice();
    if (!view.box.readOnly) return begin();
    heading.focus({ preventScroll: true }); // it waits on Try again, or is over
    reveal(heading);
  });
  reset.addEventListener('click', () => rerun(run.input, 'From the start with'));
  fresh.addEventListener('click', () => rerun(freshArray(run.input.length, rand), 'A new array,', { fresh: true }));
  inOrder.addEventListener('click', () => rerun(ascending(given), 'In order,'));
  reversed.addEventListener('click', () => rerun(ascending(given).reverse(), 'Reversed,'));

  // ---- Practice: a fresh array, the answer from the engine -------------------------------------------------------
  let problem = null;
  let view = null;
  let made = 0; // problems made so far: the next one is the next kind
  let tries = 0;
  let hinted = false;
  let first = null; // the first problem checked: its result is the step's
  let result = ''; // how the first problem went: 'right first time', 'right on the second try', 'not quite'
  let skipped = false;
  let missed = null; // the answer just marked wrong: another try needs another answer
  let answer = null; // the latest answer to the problem in play, as graded: for Ask
  let told = false; // its answer is out: it was right, or given
  const skip = btn('Skip');
  const hint = btn('Need a hint?');
  const another = btn('New problem');
  const heading = el('h3', { tabIndex: -1 }, 'Try one yourself');

  let foot = null; // draws the buttons the practice has at the foot now: again when the run gives the foot back
  const atFoot = (draw) => (foot = draw)();

  function openPractice() {
    if (practising) return;
    practising = true;
    practice.hidden = false;
    c.free = false;
    if (problem) foot();
    else pose();
    turnTo();
  }
  // The answer box focused, with the problem in view from its heading down to Check.
  function begin() {
    view.box.focus({ preventScroll: true });
    reveal(heading);
  }
  // The cell in view from top down to its primary, scrolling as little as it can (from top down, where that does not
  // all fit): the band a check shows, and the button after it, come into view under the answer box. The band, or the
  // problem's end, is named by itself: a foot that sticks to the view's end is in view already, over what is behind it.
  function reveal(top) {
    inView(() => showInTurn(c.acts, c.band.hidden ? practice : c.band, top));
  }
  function pose() {
    const kinds = PRACTICE[b.algorithm];
    problem = practiceProblem(b.algorithm, rand, { kind: kinds[made++ % kinds.length] });
    view = practiceView(problem, ctx.disc);
    view.onChange = gate;
    tries = 0;
    hinted = false;
    missed = null;
    answer = null;
    told = false;
    practice.replaceChildren(heading, view.node);
    c.clear();
    atFoot(() => {
      c.secondary(skip);
      c.primary('Check', check);
      gate();
    });
  }
  const gate = () => c.gate(!view.ready() ? view.needs : view.grade().said === missed ? 'Change your answer first' : '', view.box);
  function check() {
    const r = view.grade();
    tries++;
    answer = r;
    if (!first) {
      first = problem;
      ctx.record(r.right, { said: r.said, truth: r.truth, problem: problem.kind });
    }
    tell({ block: b.id, type: 'algorithm practice', q: problem.q, answered: r.said, right: r.right, try: tries });
    view.lock();
    view.mark(r);
    if (r.right) {
      c.tell('right', 'Correct', problem.why);
      return finish(tries === 1 ? 'right first time' : 'right on the second try');
    }
    if (tries === 1) {
      missed = r.said;
      c.tell('wrong', 'Not quite', c.reason(r.why, { back: problem === first }));
      atFoot(() => {
        c.primary('Try again', again);
        c.secondary(hinted ? null : hint);
      });
      if (problem === first) result = 'not quite';
      reveal(view.box);
      return outcome();
    }
    const moves = problem.solution.length ? el('details', {}, el('summary', {}, 'See each move'), el('ol', {}, ...problem.solution.map((line) => el('li', {}, line)))) : null;
    const watch = btn('Watch it on this array', 'compact');
    const input = problem.input;
    watch.addEventListener('click', () => rerun(input, 'The bars show', { fresh: true }));
    c.tell('wrong', 'Not quite', r.why);
    c.tell('answer', 'The answer', r.truth, c.reason(problem.why, { lead: 'Why?' }), moves, watch);
    finish('not quite');
  }
  // One more try: the answer box opens again, with the hint still in view if it was asked for.
  function again() {
    view.unlock();
    c.clear({ keepHint: true });
    atFoot(() => {
      c.primary('Check', check);
      gate();
      c.secondary(hinted ? null : hint);
    });
    view.reset();
    view.box.focus({ preventScroll: true });
    reveal(view.box);
  }
  function finish(how) {
    told = true;
    if (problem === first) result = how;
    atFoot(() => {
      c.primary('Continue', ctx.next);
      c.secondary(another);
    });
    reveal(view.box);
    outcome();
  }
  hint.addEventListener('click', () => {
    hinted = true;
    c.tell('hint', 'Hint', problem.hint);
    c.secondary();
    reveal(view.box);
    tell({ block: b.id, type: 'algorithm practice', q: problem.q, hint: true });
  });
  another.addEventListener('click', () => {
    pose();
    begin();
  });
  skip.addEventListener('click', () => {
    if (!first) {
      skipped = true;
      ctx.skip?.(); // it comes back in the review, as a skipped question does
    }
    tell({ block: b.id, type: 'algorithm practice', q: problem.q, skipped: true });
    outcome();
    c.next();
  });
  // The step's line and mark: the first practice problem when there was one, else how much of the run was watched. Set
  // when it changes, not on every move of a run that plays: the lines and the outline of steps are drawn from it.
  let said = '';
  function outcome() {
    const watched = reachedEnd ? 'watched to the end' : moved ? 'watched part of the run' : 'not run yet';
    const [text, state] = result ? [`${result} in practice`, result === 'right first time' ? 'ok' : 'miss'] : skipped ? [`${watched} · practice skipped`, 'unsure'] : [watched, moved ? 'ok' : 'todo'];
    if (said === `${state} ${text}`) return;
    said = `${state} ${text}`;
    c.setOutcome(text, state);
  }
  c.leave = () => timer && stop(); // left while it plays, the run stops where it is
  // What Ask offers: about the round question while it waits for an answer, which is a check like any other (a hint
  // first, and the lesson's own questions wait); about the practice problem and the student's latest answer to it,
  // named as the practice problem, since Ask is far above it at the top of the card; or the move on screen. Before the
  // run starts, the step's own questions.
  c.asks = () => {
    const move = k < 0 ? '' : `The ${info.short} run on ${run.input.join(', ')} is at move ${k + 1} of ${run.steps.length}. It says “${run.steps[k].note}”`;
    if (practising) return checkAsks(`The practice problem is “${problem.q}”`, answer, told, 'the practice problem');
    if (posed && !ask.hidden && !answered.has(posed.at)) return checkAsks(`${move} The run asks “${posed.q}”`.trim(), null, false);
    return move ? { about: move, list: MOVE_ASKS } : null;
  };
  outcome();
  hold();
  draw();
  toRun();
  // On the test path ("Test me first") the step is its practice: each time the path opens it, the problem
  // opens and comes into view, its answer box ready (the run stays above it).
  c.onTest = () => {
    openPractice();
    // A practice waiting on Try again, or over, keeps the keyboard on the step's heading.
    if (view.box.readOnly) reveal(heading);
    else begin();
  };

  const facts = el(
    'details',
    { className: 'algo-facts' },
    el('summary', {}, 'Time and memory'),
    el(
      'ul',
      {},
      el('li', {}, `${info.title}.`),
      el('li', {}, `It takes ${info.time.best} at best, ${info.time.average} on average, ${info.time.worst} at worst.`),
      el('li', {}, `It needs ${info.space} of extra memory. ${info.inPlace ? 'It sorts in place.' : 'It uses a second array.'}`),
      el('li', {}, info.stable ? 'It is stable. Equal numbers keep their order.' : 'It is not stable. Equal numbers can change order.'),
    ),
  );
  const more = el(
    'details',
    { className: 'algo-more' },
    el('summary', {}, 'More controls'),
    el('div', { className: 'actions' }, reset, fresh, sameNumbers, speed, el('label', { className: 'tick' }, predictBox, PREDICT[b.algorithm])),
  );
  // Practice comes last, so the band and the cell's primary answer right under its answer box.
  return [
    el(
      'div',
      { className: `algo${pointers.length ? ' has-ptr' : ''}` },
      el('div', { className: 'algo-main' }, bars, merged, caption, ask, key, controls, runs),
      el('div', { className: 'algo-code' }, el('div', { className: 'algo-code-h' }, el('h3', {}, 'Pseudocode'), allLines), code),
    ),
    el('div', { className: 'algo-folds' }, more, facts, turn),
    practice,
  ];
}
