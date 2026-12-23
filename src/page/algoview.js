// The algorithm block, watch first and then try: the engine's real run as bars the student steps through or plays,
// with the state that matters in view (the pivot, the boundary i, a key to the colours), each move in plain words and
// the pseudocode line in play. Practice on a fresh array opens once the run reaches its end, or on "Try one
// yourself", last in the cell like any question, so the band and Check answer right under its box: one Try again
// before the answer shows, and the first result is the step's (ctx.record). More controls can run the same numbers in
// order or largest first, and the comparisons each order took show side by side: the best and worst cases, seen.
import { ALGORITHMS, PRACTICE, trace, freshArray, practiceProblem, checkAnswer, answerShape } from '../engines/algorithms.js';
import { rng } from './sketch/random.js';
import { MOVE_ASKS, HOLDS, checkAsks } from './asks.js';
import { holds } from './holds.js';
import { asTyped } from './answers.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const button = (text, props = {}) => {
  const b = el('button', { type: 'button', ...props }, el('span', { className: 'label-text' }, text));
  b.dataset.sketch = 'box';
  return b;
};
// A button beside the cell's main one; one in its output band keeps its outline, so it reads as a button.
const quiet = (text) => el('button', { type: 'button', className: 'btn quiet' }, text);
const outlined = (text) => el('button', { type: 'button', className: 'btn' }, text);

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
// The orders of the same numbers a run can show, in the order the comparisons line lists them: as they came (named
// for what they are), smallest first, largest first.
const ORDERS = ['shuffled', 'in order', 'reversed'];
const ascending = (a) => [...a].sort((x, y) => x - y);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const orderOf = (a) => (same(a, ascending(a)) ? 'in order' : same(a, ascending(a).reverse()) ? 'reversed' : 'shuffled');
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
  if (problem.kind === 'lands') return `Not position ${x}: it lands further ${x < problem.answer ? 'right' : 'left'}.`;
  return `Not ${x}: it is ${x < problem.answer ? 'more' : 'fewer'} than that.`;
}

// One practice problem as a view, in the shape lesson.js asks its questions with (see typedView there): the question,
// an answer box, and grade() against the engine's answer. A missed problem can come back in the review as a fresh one
// of the same kind: practiceView(practiceProblem(name, rand, { kind })), asked with its hint and solution.
export function practiceView(problem) {
  const id = `algo-answer-${Math.random().toString(36).slice(2, 8)}`;
  const list = Array.isArray(problem.answer);
  // A position or a count is never negative: the digits keyboard has all it needs.
  const field = asTyped(el('input', { type: 'text', className: 'answer', id, autocomplete: 'off', inputMode: list ? 'text' : 'numeric' }));
  const truth = list ? problem.answer.join(', ') : String(problem.answer);
  const v = {
    q: problem.q,
    node: el('div', {}, el('p', { className: 'q' }, problem.q), el('label', { className: 'field-label', htmlFor: id }, 'Your answer'), field, el('p', { className: 'small-note' }, `Answer with ${problem.format}.`)),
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
    mark: () => {},
    reveal: () => {},
    reset: () => field.select(),
    lock: () => (field.readOnly = true),
    unlock: () => (field.readOnly = false),
    focus: () => field.focus(),
    extras: () => [],
    onChange: null,
  };
  field.after(holds(field, HOLDS.answer));
  field.addEventListener('input', () => v.onChange?.());
  return v;
}

// ctx: c (the cell: primary, gate, secondary, tell, clear, setOutcome, asks), next (the primary that moves on),
// record(right, { said, truth, problem }) (the step's result: the first check of the first problem), skip() (the first
// problem skipped: it comes back in the review), inView(show) (scrolls, and again once the frame has grown), say, tell,
// chrome. It sets c.onTest, which the page calls when the test path opens the step.
export function algorithmBlock(b, ctx) {
  const { c, say, tell, chrome } = ctx;
  const inView = ctx.inView ?? ((show) => show());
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
  const key = el(
    'ul',
    { className: 'algo-key', ariaLabel: 'What the colours mean' },
    ...KEY[b.algorithm].map(([role, words]) => el('li', {}, el('i', { className: `sw ${role}`, ariaHidden: 'true' }), words)),
    ...pointers.map(([name, words]) => el('li', {}, el('b', { className: 'ptr' }, name), ` ${words}`)),
  );
  const note = el('p', { className: 'algo-note' });
  const ask = el('div', { className: 'algo-ask', hidden: true });
  const back = button('Back');
  const nextBtn = button('Next move');
  const play = button('Play');
  const count = el('span', { className: 'count' });
  const controls = el('div', { className: 'algo-controls actions', role: 'group', ariaLabel: 'The run' }, back, nextBtn, play, count);
  // The comparisons each order of these numbers took, side by side, once they have been put in another order.
  const runs = el('p', { className: 'algo-runs', tabIndex: -1, hidden: true });
  const code = el('ol', { className: 'pseudo' }, ...info.pseudo.map((line) => el('li', {}, el('code', {}, line))));
  const reset = button('Start again');
  const fresh = button('New array');
  const inOrder = button('In order');
  const reversed = button('Reversed');
  const sameId = `algo-same-${Math.random().toString(36).slice(2, 8)}`;
  const sameNumbers = el('span', { className: 'same-numbers', role: 'group' }, el('span', { id: sameId }, 'Same numbers:'), el('span', { className: 'pair' }, inOrder, reversed));
  sameNumbers.setAttribute('aria-labelledby', sameId);
  const speed = el('select', { ariaLabel: 'Speed' }, ...[['700', 'Slow'], ['300', 'Normal'], ['90', 'Fast']].map(([v, t]) => el('option', { value: v, selected: v === '300' }, t)));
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
    const max = Math.max(...a);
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
        const out = range && !end && (i < range.i || i > range.j);
        const bar = el('div', { className: ['bar', role, done.has(i) && 'done', out && 'out'].filter(Boolean).join(' ') }, el('span', { className: 'v' }, String(v)), tagged ? el('span', { className: 'tag' }, s.tag.text) : null);
        bar.style.height = `${12 + (88 * v) / max}%`;
        const here = Object.entries(s?.ptr ?? {}).filter(([, at]) => at === i);
        return el('div', { className: 'slot' }, bar, el('span', { className: 'i' }, String(i)), here.length ? el('span', { className: 'ptrs' }, ...here.map(([name]) => el('b', { className: 'ptr' }, name))) : null);
      }),
    );
    const tag = s?.tag ? ` The ${s.tag.text}, ${a[s.tag.at]}, is at position ${s.tag.at}.` : '';
    const ptr = s?.ptr ? ` ${Object.entries(s.ptr).map(([name, at]) => `${name} = ${at}`).join(', ')}.` : '';
    bars.setAttribute('aria-label', `Numbers: ${a.join(', ')}.${tag}${ptr}`);
    [...code.children].forEach((li, i) => li.classList.toggle('on', s?.line === i));
    const writes = sofar.reduce((n, x) => n + (x.op === 'swap' ? 2 : x.op === 'write' ? 1 : 0), 0);
    const compares = sofar.filter((x) => x.op === 'compare').length;
    count.textContent = `Move ${k + 1} of ${run.steps.length} · ${compares} ${compares === 1 ? 'comparison' : 'comparisons'} · ${writes} ${writes === 1 ? 'write' : 'writes'}${predictions.asked ? ` · predictions ${predictions.right} of ${predictions.asked} right` : ''}`;
    note.textContent = !s ? 'Press Next move to see the first move, or Play to watch them all.' : end ? `${s.note} Sorted, in ${run.comparisons} comparisons and ${run.writes} writes.` : s.note;
    back.disabled = k < 0;
    nextBtn.disabled = play.disabled = end;
    runs.hidden = took.size < 2 && !reordered();
    runs.replaceChildren('Comparisons: ', ...counted().flatMap(([o, n], i) => [i ? ' · ' : '', `${o} `, el('b', {}, String(n))]));
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    play.querySelector('.label-text').textContent = 'Play';
  }
  // One move on. With Predict on, a round after the first stops for its question; the last move opens practice.
  function forward() {
    if (k >= run.steps.length - 1) return stop();
    const leaving = document.activeElement;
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
      // The run's buttons switch off at the end. Focus goes on to the practice they lead to, and its question comes into
      // view under the run, which stays in view as far as it can. On the numbers put in another order, it goes to the
      // comparisons instead, which say how this order went against the others.
      if (reordered()) {
        tell({ block: b.id, type: 'algorithm', algorithm: b.algorithm, watched: orderOf(run.input), comparisons: Object.fromEntries(counted()) });
        if (leaving === nextBtn || leaving === play) {
          runs.focus({ preventScroll: true });
          inView(() => runs.scrollIntoView({ block: 'nearest' }));
        }
      } else if (leaving === nextBtn || leaving === play) {
        heading.focus({ preventScroll: true });
        inView(() => practice.querySelector('.q').scrollIntoView({ block: 'nearest' }));
      }
    } else if (timer) timer = setTimeout(forward, Number(speed.value));
    outcome();
  }

  // The question for the round about to run: pick one, and the answer says why.
  function question(x) {
    posed = x;
    ask.hidden = false;
    const options = x.options.map((o) => {
      const pick = button(o.text);
      pick.addEventListener('click', () => {
        const right = o.value === x.answer;
        answered.add(x.at);
        predictions = { right: predictions.right + (right ? 1 : 0), asked: predictions.asked + 1 };
        ask.replaceChildren(el('p', { className: right ? 'right' : 'wrong' }, `${right ? 'Right' : 'Not quite'}: ${x.why}`));
        tell({ block: b.id, type: 'algorithm', algorithm: b.algorithm, q: x.q, predicted: o.text, right, predictions: `${predictions.right} of ${predictions.asked}` });
        draw();
        say(ask.textContent);
        nextBtn.focus();
      });
      return pick;
    });
    ask.replaceChildren(el('p', {}, x.q), el('div', { className: 'actions', role: 'group', ariaLabel: x.q }, ...options));
    chrome.scan(ask);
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
    draw();
  }
  // The same numbers in order, or largest first (the best and worst cases of many sorts), from the start, with Next move
  // ready. Where the run is out of view, it comes into view from the bars down to the comparisons.
  function rerun(input, words) {
    load(input);
    say(`${words}: ${input.join(', ')}. Press Next move.`);
    nextBtn.focus({ preventScroll: true });
    inView(() => {
      const last = runs.hidden ? controls : runs;
      if (bars.getBoundingClientRect().top < 0 || last.getBoundingClientRect().bottom > innerHeight) last.scrollIntoView({ block: 'end' });
    });
  }

  back.addEventListener('click', () => {
    stop();
    ask.hidden = true;
    k = Math.max(-1, k - 1);
    draw();
    if (back.disabled) nextBtn.focus(); // at the start Back switches off: the keyboard goes on to Next move
    say(note.textContent);
  });
  nextBtn.addEventListener('click', () => {
    stop();
    forward();
    if (ask.hidden) say(note.textContent);
  });
  play.addEventListener('click', () => {
    if (timer) return stop();
    play.querySelector('.label-text').textContent = 'Pause';
    timer = setTimeout(forward, 0);
  });
  reset.addEventListener('click', () => load(run.input));
  fresh.addEventListener('click', () => {
    load(freshArray(run.input.length, rand), { fresh: true });
    say(`New array: ${run.input.join(', ')}.`);
  });
  inOrder.addEventListener('click', () => rerun(ascending(given), 'In order'));
  reversed.addEventListener('click', () => rerun(ascending(given).reverse(), 'Reversed'));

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
  const tryOne = quiet('Try one yourself');
  const skip = quiet('Skip');
  const hint = quiet('Need a hint?');
  const another = quiet('New problem');
  const heading = el('h3', { tabIndex: -1 }, 'Try one yourself');

  function openPractice() {
    if (!practice.hidden) return;
    practice.hidden = false;
    pose();
  }
  // The answer box focused, with the problem in view from its heading down to Check.
  function begin() {
    view.box.focus({ preventScroll: true });
    reveal(heading);
  }
  // The cell in view from top down to its primary, scrolling as little as it can (from top down, where that does not
  // all fit): the band a check shows, and the button after it, come into view under the answer box.
  function reveal(top) {
    inView(() => {
      c.step.cell.querySelector(':scope > .acts')?.scrollIntoView({ block: 'nearest' });
      top.scrollIntoView({ block: 'nearest' });
    });
  }
  function pose() {
    const kinds = PRACTICE[b.algorithm];
    problem = practiceProblem(b.algorithm, rand, { kind: kinds[made++ % kinds.length] });
    view = practiceView(problem);
    view.onChange = gate;
    tries = 0;
    hinted = false;
    missed = null;
    answer = null;
    told = false;
    practice.replaceChildren(heading, view.node);
    c.clear();
    c.primary('Check', check);
    gate();
    c.secondary(skip);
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
    if (r.right) {
      c.tell('right', 'Correct', problem.why);
      return finish(tries === 1 ? 'right first time' : 'right on the second try');
    }
    if (tries === 1) {
      missed = r.said;
      c.tell('wrong', 'Not quite', r.why);
      c.primary('Try again', again);
      c.secondary(hint);
      if (problem === first) result = 'not quite';
      reveal(view.box);
      return outcome();
    }
    const moves = problem.solution.length ? el('details', {}, el('summary', {}, 'See each move'), el('ol', {}, ...problem.solution.map((line) => el('li', {}, line)))) : null;
    const watch = outlined('Watch it on this array');
    const input = problem.input;
    watch.addEventListener('click', () => {
      load(input, { fresh: true });
      bars.scrollIntoView({ block: 'nearest' });
      say(`The bars show ${input.join(', ')}. Press Next move.`);
      nextBtn.focus();
    });
    c.tell('wrong', 'Not quite', `The answer is ${r.truth}.`, problem.why, moves, watch);
    finish('not quite');
  }
  // One more try: the answer box opens again, with the hint still in view if it was asked for.
  function again() {
    view.unlock();
    if (hinted) c.tell('hint', 'Hint', problem.hint);
    else c.clear();
    c.primary('Check', check);
    gate();
    c.secondary(hinted ? null : hint);
    view.reset();
    view.box.focus({ preventScroll: true });
    reveal(view.box);
  }
  function finish(how) {
    told = true;
    if (problem === first) result = how;
    c.primary('Continue', ctx.next);
    c.secondary(another);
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
  tryOne.addEventListener('click', () => {
    openPractice();
    begin();
  });

  // The step's line and mark: the first practice problem when there was one, else how much of the run was watched. Set
  // when it changes, not on every move of a run that plays: the lines and the outline of steps are drawn from it.
  let said = '';
  function outcome() {
    const watched = reachedEnd ? 'watched to the end' : moved ? 'watched part of the run' : 'not run yet';
    const [text, state] = result ? [`practice: ${result}`, result === 'right first time' ? 'ok' : 'miss'] : skipped ? [`${watched} · practice skipped`, 'unsure'] : [watched, moved ? 'ok' : 'todo'];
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
    const move = k < 0 ? '' : `In the ${info.short} run on ${run.input.join(', ')}, move ${k + 1} of ${run.steps.length}: “${run.steps[k].note}”`;
    if (posed && !ask.hidden && !answered.has(posed.at)) return checkAsks(`${move} The run asks: “${posed.q}”`.trim(), null, false);
    if (!practice.hidden && problem) return checkAsks(`The practice problem: “${problem.q}”`, answer, told, 'the practice problem');
    return move ? { about: move, list: MOVE_ASKS } : null;
  };
  c.secondary(tryOne);
  outcome();
  draw();
  // On the test path ("I can already: test me") the step is its practice: each time the path opens it, the problem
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
      el('li', {}, `Time: ${info.time.best} at best, ${info.time.average} on average, ${info.time.worst} at worst.`),
      el('li', {}, `Extra memory: ${info.space}. ${info.inPlace ? 'It sorts in place.' : 'It needs a second array.'}`),
      el('li', {}, info.stable ? 'Stable: equal numbers keep their order.' : 'Not stable: equal numbers can change order.'),
    ),
  );
  const more = el(
    'details',
    { className: 'algo-more' },
    el('summary', {}, 'More controls'),
    el('div', { className: 'actions' }, reset, fresh, sameNumbers, el('label', { className: 'inline' }, 'Speed ', speed), el('label', { className: 'inline' }, predictBox, ` ${PREDICT[b.algorithm]}`)),
  );
  // Practice comes last, so the band and the cell's primary answer right under its answer box.
  return [
    el('div', { className: `algo${pointers.length ? ' has-ptr' : ''}` }, el('div', { className: 'algo-main' }, bars, key, note, ask, controls, runs), el('div', { className: 'algo-code' }, el('h3', {}, 'Pseudocode'), code)),
    el('div', { className: 'algo-folds' }, more, facts),
    practice,
  ];
}
