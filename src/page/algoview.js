// The algorithm block: the engine's real run, shown as bars that the student steps through or plays, with the
// pseudocode line in play, counts of comparisons and writes, questions that ask them to predict each comparison's
// outcome before they see it, and practice on fresh arrays that never runs out.
import { ALGORITHMS, trace, freshArray, practiceProblem, checkAnswer } from '../engines/algorithms.js';
import { rng } from './sketch/random.js';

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

// The question a comparison asks, its two options, and which is right, all read from the run.
export function predictionFor(name, steps, k) {
  const s = steps[k];
  if (s?.op !== 'compare') return null;
  const a = s.array;
  const next = steps[k + 1];
  const [x, y] = [a[s.i], a[s.j]];
  switch (name) {
    case 'bubble':
      return { q: `Comparing ${x} and ${y}. What happens?`, options: ['They swap', 'They stay'], answer: x > y ? 0 : 1 };
    case 'insertion':
      return { q: `Is ${x} bigger than the key?`, options: [`Yes: shift ${x} right`, 'No: the key goes after it'], answer: next?.line === 3 ? 0 : 1 };
    case 'selection':
      return { q: `Is ${x} smaller than the smallest so far, ${y}?`, options: ['Yes: a new smallest', 'No'], answer: x < y ? 0 : 1 };
    case 'quick':
      return { q: `Is ${x} smaller than the pivot, ${y}?`, options: ['Yes: it goes to the left part', 'No: it stays'], answer: x < y ? 0 : 1 };
    case 'heap':
      return { q: `Is the child ${x} bigger than ${y}?`, options: ['Yes', 'No'], answer: x > y ? 0 : 1 };
    case 'merge':
      return { q: `Merging: ${x} (left half) or ${y} (right half) — which goes next?`, options: [`${x}`, `${y}`], answer: x <= y ? 0 : 1 };
    default:
      return null;
  }
}

export function algorithmBlock(b, { say, tell, chrome }) {
  const info = ALGORITHMS[b.algorithm];
  const rand = rng((Math.random() * 2 ** 32) >>> 0);
  let run = trace(b.algorithm, b.input ?? freshArray(8, rand));
  let k = -1; // the step shown; -1 is the input
  let timer = null;
  let predicting = false;
  let tally = { right: 0, asked: 0 };

  const bars = el('div', { className: 'bars', role: 'img' });
  const note = el('p', { className: 'algo-note', ariaLive: 'polite' });
  const code = el('ol', { className: 'pseudo' }, ...info.pseudo.map((line) => el('li', {}, el('code', {}, line))));
  const counts = el('p', { className: 'count' });
  const back = button('Back');
  const stepBtn = button('Step');
  const play = button('Play');
  const reset = button('Start again');
  const fresh = button('New array');
  const speed = el('select', { ariaLabel: 'Speed' }, ...[['700', 'Slow'], ['300', 'Normal'], ['90', 'Fast']].map(([v, t]) => el('option', { value: v, selected: v === '300' }, t)));
  const predictBox = el('input', { type: 'checkbox' });
  const ask = el('div', { className: 'algo-ask', hidden: true });

  function draw() {
    const s = run.steps[k];
    const a = s ? s.array : run.input;
    const max = Math.max(...a);
    const done = new Set(run.steps.slice(0, k + 1).filter((x) => x.op === 'done').map((x) => x.i));
    const range = [...run.steps.slice(0, k + 1)].reverse().find((x) => x.op === 'range');
    bars.replaceChildren(
      ...a.map((v, i) => {
        const role = !s ? '' : (s.op === 'compare' && (i === s.i || i === s.j)) ? 'compare' : (s.op === 'swap' && (i === s.i || i === s.j)) || (s.op === 'write' && i === s.i) ? 'move' : s.op === 'pivot' && i === s.i ? 'pivot' : '';
        const bar = el('div', { className: `bar ${role}${done.has(i) ? ' done' : ''}${range && (i < range.i || i > range.j) && k < run.steps.length - 1 ? ' out' : ''}` }, el('span', { className: 'v' }, String(v)));
        bar.style.height = `${12 + (88 * v) / max}%`;
        return el('div', { className: 'slot' }, bar, el('span', { className: 'i' }, String(i)));
      }),
    );
    bars.setAttribute('aria-label', `Array: ${a.join(', ')}`);
    [...code.children].forEach((li, i) => li.classList.toggle('on', s?.line === i));
    const sofar = run.steps.slice(0, k + 1);
    counts.textContent = `Step ${k + 1} of ${run.steps.length} · ${sofar.filter((x) => x.op === 'compare').length} comparisons · ${sofar.reduce((n, x) => n + (x.op === 'swap' ? 2 : x.op === 'write' ? 1 : 0), 0)} writes${tally.asked ? ` · predictions ${tally.right}/${tally.asked}` : ''}`;
    note.textContent = s ? s.note : `Input: [${run.input.join(', ')}]. Press Step or Play.`;
    back.disabled = k < 0;
    stepBtn.disabled = play.disabled = k >= run.steps.length - 1;
    if (k === run.steps.length - 1) note.textContent = `Sorted: [${run.output.join(', ')}] in ${run.comparisons} comparisons and ${run.writes} writes.`;
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    play.querySelector('.label-text').textContent = 'Play';
  }
  // Moves one step on. With predicting on, a comparison waits for the student's prediction first.
  function forward() {
    if (k >= run.steps.length - 1) return stop();
    const p = predicting ? predictionFor(b.algorithm, run.steps, k + 1) : null;
    k++;
    draw();
    if (p) {
      stop();
      ask.hidden = false;
      const opts = p.options.map((o, n) => {
        const btn = button(o);
        btn.addEventListener('click', () => {
          const right = n === p.answer;
          tally = { right: tally.right + (right ? 1 : 0), asked: tally.asked + 1 };
          ask.replaceChildren(el('p', { className: right ? 'right' : 'wrong' }, right ? 'Right.' : `Not this time: ${p.options[p.answer]}.`));
          tell({ block: b.id, type: 'algorithm', algorithm: b.algorithm, predicted: o, right, predictions: tally });
          k++;
          draw();
          say(ask.textContent);
          stepBtn.focus();
        });
        return btn;
      });
      ask.replaceChildren(el('p', {}, p.q), el('div', { className: 'actions' }, ...opts));
      chrome.scan(ask);
      say(p.q);
      return;
    }
    ask.hidden = true;
    if (timer) timer = setTimeout(forward, Number(speed.value));
  }

  back.addEventListener('click', () => {
    stop();
    ask.hidden = true;
    k = Math.max(-1, k - 1);
    draw();
  });
  stepBtn.addEventListener('click', () => {
    stop();
    forward();
    say(note.textContent);
  });
  play.addEventListener('click', () => {
    if (timer) return stop();
    play.querySelector('.label-text').textContent = 'Pause';
    timer = setTimeout(forward, 0);
  });
  reset.addEventListener('click', () => {
    stop();
    ask.hidden = true;
    k = -1;
    draw();
  });
  fresh.addEventListener('click', () => {
    stop();
    ask.hidden = true;
    run = trace(b.algorithm, freshArray(run.input.length, rand));
    k = -1;
    draw();
    say(`New array: ${run.input.join(', ')}`);
  });
  predictBox.addEventListener('change', () => (predicting = predictBox.checked));

  // Practice on fresh arrays, answers from the engine.
  const pq = el('p', { className: 'q' });
  const pin = el('input', { type: 'text', className: 'answer', ariaLabel: 'Your answer', autocomplete: 'off' });
  const pfmt = el('span', { className: 'count' });
  const pcheck = button('Check');
  const pnext = button('New problem');
  const pverdict = el('div', { className: 'verdict', ariaLive: 'polite' });
  let problem;
  let solved = 0;
  let tried = 0;
  function newProblem() {
    problem = practiceProblem(b.algorithm, rand);
    pq.textContent = problem.q;
    pfmt.textContent = `Answer as ${problem.format}.`;
    pin.value = '';
    pverdict.replaceChildren();
  }
  pcheck.addEventListener('click', () => {
    if (!pin.value.trim()) return say('Type an answer first.');
    const right = checkAnswer(problem, pin.value);
    tried++;
    if (right) solved++;
    const answer = Array.isArray(problem.answer) ? problem.answer.join(', ') : String(problem.answer);
    const watch = button('Watch it run');
    watch.addEventListener('click', () => {
      stop();
      run = trace(b.algorithm, problem.input);
      k = -1;
      draw();
      bars.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    pverdict.replaceChildren(el('p', {}, el('span', { className: right ? 'right' : 'wrong' }, right ? 'Right. ' : 'Not quite. '), `The answer is ${answer}. (${solved} of ${tried} right)`), el('div', { className: 'actions' }, watch));
    chrome.scan(pverdict);
    say(pverdict.querySelector('p').textContent);
    tell({ block: b.id, type: 'algorithm practice', q: problem.q, typed: pin.value, right, score: `${solved}/${tried}` });
  });
  pin.addEventListener('keydown', (e) => e.key === 'Enter' && pcheck.click());
  pnext.addEventListener('click', newProblem);
  newProblem();
  draw();

  const facts = el(
    'p',
    { className: 'meta' },
    `${info.title}: time ${info.time.best} at best, ${info.time.average} on average, ${info.time.worst} at worst; extra space ${info.space}; ${info.stable ? 'stable' : 'not stable'}; ${info.inPlace ? 'in place' : 'not in place'}.`,
  );
  return [
    facts,
    el('div', { className: 'algo' }, el('div', { className: 'algo-main' }, bars, note, ask), el('div', { className: 'algo-code' }, el('h3', {}, 'Pseudocode'), code)),
    el('div', { className: 'actions' }, back, stepBtn, play, reset, fresh, el('label', { className: 'inline' }, 'Speed ', speed), el('label', { className: 'inline' }, predictBox, ' Predict each comparison')),
    counts,
    el('h3', {}, 'Practice on a fresh array'),
    el('div', { className: 'practice-one' }, pq, el('div', { className: 'actions' }, pin, pcheck, pnext), pfmt, pverdict),
  ];
}
