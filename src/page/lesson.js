// The lesson page: a lesson the model in the chat built from its research, on any topic, drawn as a notebook page.
// Diagrams are drawn by hand (doodle.js); a 3D rig plays a move (rigview.js); the algorithm engine runs for real
// (algoview.js); footage of the student is tracked and compared with a pro's (footage.js); flashcards are dealt until
// each is learnt; quizzes and practice are marked here. Every written block shows the research sources it came from.
// What the student does is kept in the host's model context, and their questions go to the chat with a snapshot of
// where they are. ExtApps is the inlined MCP Apps bundle and THREE the inlined three.js (classic scripts before this).
import { checkLesson } from '../lesson/check.js';
import { drawDiagram } from './doodle.js';
import { algorithmBlock } from './algoview.js';
import { rigBlock } from './rigview.js';
import { footageBlock, atTime } from './footage.js';
import { codeBlock } from './codeview.js';
import { createRunner } from './python.js';
import { PALETTE, srgb } from './palette.js';
import { createChrome } from './chrome.js';
import { createPaper } from './paper.js';
import { loadFont } from './font.js';
import { rng, hashSeed } from './sketch/random.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
// Text with code in backticks, the way the model writes it: the code shown as code.
function rich(text) {
  const frag = document.createDocumentFragment();
  String(text)
    .split(/`([^`\n]+)`/)
    .forEach((part, i) => part && frag.append(i % 2 ? el('code', {}, part) : part));
  return frag;
}
const sketched = (node, kind) => {
  node.dataset.sketch = kind;
  return node;
};
const button = (text, props = {}) => sketched(el('button', { type: 'button', ...props }, text), 'box');

// The items in an order other than the one given (unless there is only one way), the same on every load.
export function shuffle(items, seed) {
  const rand = rng(hashSeed(seed));
  const idx = items.map((_, i) => i);
  for (let tries = 0; tries < 10; tries++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (idx.some((v, i) => v !== i)) break;
  }
  return idx;
}

export function start({ font }) {
  createPaper($('paper'), Object.fromEntries(Object.keys(PALETTE).map((n) => [n, srgb(n)])));
  const chrome = createChrome();
  chrome.scan(document.body);

  let host = null;
  let lesson = null;
  let brief = null;
  const rigs = new Map(); // rig block id -> { seek }
  let seed = '';
  const diagrams = new Map(); // id -> the diagram block
  // Where the student is, for the model: the block in play and what they last did, and the quiz scores.
  let focus = null;
  const scores = new Map(); // quiz id -> Map(question index -> first answer right?)
  // Every question, problem and code exercise the student met, by "block:index", with whether they got it right the
  // first time: for the review at the end of a stepped lesson and the recap.
  const outcomes = new Map();
  const noteOutcome = (b, i, kind, right) => {
    const key = `${b.id}:${i}`;
    if (!outcomes.has(key)) outcomes.set(key, { block: b.id, i, kind, right });
  };
  let runPython = null; // made the first time a code block runs

  const say = (text) => {
    $('announce').textContent = '';
    requestAnimationFrame(() => ($('announce').textContent = text));
  };

  const draw = (diagramId, opts = {}) => {
    const { svg, highlight } = drawDiagram(diagrams.get(diagramId), { seed, ...opts });
    svg.classList.add('fresh');
    return { svg, highlight };
  };

  // ---- Blocks ---------------------------------------------------------------------------------------------------

  function diagramBlock(b) {
    const { svg } = draw(b.id);
    return [el('figure', { className: 'figure', style: 'margin:0' }, svg)];
  }

  function stepsBlock(b) {
    const fig = b.diagram ? draw(b.diagram) : null;
    let at = 0;
    const items = b.items.map((s, i) => {
      const extra = el(
        'div',
        { className: 'step-extra', hidden: true },
        s.tip && el('p', { className: 'aside-tip' }, 'Tip: ', rich(s.tip)),
        s.mistake && el('p', { className: 'aside-mistake' }, 'Common mistake: ', rich(s.mistake)),
        s.why && el('p', { className: 'aside-why' }, 'Why: ', rich(s.why)),
      );
      const btn = el('button', { type: 'button' }, el('span', {}, rich(s.text)));
      btn.addEventListener('click', () => go(i));
      return { li: el('li', {}, btn, extra.childElementCount ? extra : null), btn, extra };
    });
    const prev = button('Back');
    const next = button('Next step');
    const count = el('span', { className: 'count' });
    function go(i, { quiet = false } = {}) {
      at = i;
      items.forEach((it, k) => {
        if (k === i) it.btn.setAttribute('aria-current', 'step');
        else it.btn.removeAttribute('aria-current');
        it.extra.hidden = k !== i;
      });
      fig?.highlight(b.items[i].highlight ?? []);
      if (!quiet && b.items[i].rig) rigs.get(b.items[i].rig)?.seek(b.items[i].t);
      fig?.svg.classList.toggle('dim', Boolean(b.items[i].highlight?.length));
      prev.disabled = i === 0;
      next.disabled = i === b.items.length - 1;
      count.textContent = `Step ${i + 1} of ${b.items.length}`;
      if (!quiet) {
        say(`Step ${i + 1}: ${b.items[i].text}`);
        tell({ block: b.id, type: 'steps', step: i + 1, of: b.items.length, text: b.items[i].text });
      }
    }
    prev.addEventListener('click', () => go(Math.max(0, at - 1)));
    next.addEventListener('click', () => go(Math.min(b.items.length - 1, at + 1)));
    const list = el('ol', { className: 'step-list' }, ...items.map((it) => it.li));
    const body = el('div', { className: 'steps-body' }, fig && el('figure', { className: 'steps-figure', style: 'margin:0' }, fig.svg), el('div', {}, list, el('div', { className: 'actions' }, prev, next, count)));
    go(0, { quiet: true });
    return [body];
  }

  function cycleBlock(b) {
    const withDiagram = b.stages.find((s) => s.diagram)?.diagram;
    const fig = withDiagram ? draw(withDiagram) : null;
    const cards = [];
    const list = el('ol', { className: 'stages' });
    b.stages.forEach((s, i) => {
      const card = sketched(el('button', { type: 'button', className: 'stage-card' }, el('span', { className: 'name' }, `${i + 1}. ${s.name}`), el('span', { className: 'text' }, rich(s.text))), 'box');
      card.setAttribute('aria-pressed', 'false');
      card.addEventListener('click', () => {
        cards.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i)));
        if (fig && s.diagram === withDiagram) {
          fig.highlight(s.highlight ?? []);
          fig.svg.classList.toggle('dim', Boolean(s.highlight?.length));
        }
        tell({ block: b.id, type: 'cycle', stage: i + 1, name: s.name });
      });
      cards.push(card);
      list.append(el('li', {}, card, i < b.stages.length - 1 ? el('span', { className: 'arrow', ariaHidden: 'true' }, '→') : null));
    });
    return [list, b.loop ? el('p', { className: 'loop-note' }, `↻ After ${b.stages.at(-1).name}, it starts again at ${b.stages[0].name}.`) : null, fig && el('figure', { className: 'cycle-figure', style: 'margin:0' }, fig.svg)];
  }

  function compareBlock(b) {
    const table = el(
      'table',
      { className: 'compare' },
      el('thead', {}, el('tr', {}, el('td'), ...b.columns.map((c) => el('th', { scope: 'col' }, c)))),
      el('tbody', {}, ...b.rows.map((r) => el('tr', {}, el('th', { scope: 'row' }, r.aspect), ...r.cells.map((c) => el('td', {}, rich(c)))))),
    );
    return [el('div', { className: 'table-scroll' }, table)];
  }

  function flashcardsBlock(b) {
    let queue = b.cards.map((_, i) => i);
    let learnt = 0;
    let flipped = false;
    const side = el('p', { className: 'side' });
    const front = el('p', { className: 'front' });
    const back = el('p', { className: 'back', hidden: true });
    const figSlot = el('div');
    const face = sketched(el('div', { className: 'card-face', ariaLive: 'polite' }, side, front, back, figSlot), 'box');
    const flip = button('Show the back');
    const got = button('Got it');
    const again = button('Again');
    const restart = button('Start over');
    const count = el('span', { className: 'count' });
    function show() {
      const done = queue.length === 0;
      flip.hidden = done || flipped;
      got.hidden = again.hidden = done || !flipped;
      restart.hidden = !done;
      count.textContent = done ? '' : `${queue.length} to go · ${learnt} learnt`;
      figSlot.replaceChildren();
      if (done) {
        side.textContent = '';
        front.textContent = `All ${b.cards.length} learnt.`;
        back.hidden = true;
        return;
      }
      const c = b.cards[queue[0]];
      side.textContent = flipped ? 'Back' : 'Front';
      front.replaceChildren(rich(c.front));
      back.replaceChildren(rich(c.back));
      back.hidden = !flipped;
      if (flipped && c.diagram) figSlot.append(draw(c.diagram, { lit: c.highlight ?? [] }).svg);
    }
    flip.addEventListener('click', () => {
      flipped = true;
      show();
      got.focus();
    });
    const answer = (knew) => {
      const card = queue.shift();
      if (knew) learnt++;
      else queue.push(card);
      flipped = false;
      tell({ block: b.id, type: 'flashcards', card: b.cards[card].front, knewIt: knew, left: queue.length, learnt });
      show();
      (queue.length ? flip : restart).focus();
    };
    got.addEventListener('click', () => answer(true));
    again.addEventListener('click', () => answer(false));
    restart.addEventListener('click', () => {
      queue = b.cards.map((_, i) => i);
      learnt = 0;
      show();
      flip.focus();
    });
    show();
    return [face, el('div', { className: 'actions' }, flip, got, again, restart, count)];
  }

  function quizBlock(b) {
    const score = el('p', { className: 'quiz-score' });
    const results = new Map();
    scores.set(b.id, results);
    const tally = () => {
      const right = [...results.values()].filter(Boolean).length;
      score.textContent = `${right} of ${b.questions.length} right first time${results.size < b.questions.length ? ` · ${b.questions.length - results.size} to go` : ''}`;
    };
    const record = (i, q, right, detail) => {
      if (!results.has(i)) results.set(i, right);
      noteOutcome(b, i, 'quiz', right);
      tally();
      tell({ block: b.id, type: 'quiz', question: i + 1, kind: q.kind, q: q.q, right, ...detail, score: score.textContent });
    };
    const askAbout = (q, detail) => {
      $('tutor').open = true;
      $('tutor-text').value = `About the question "${q.q}": ${detail} Can you help me see why? A hint first, please.`;
      $('tutor-text').focus();
    };
    tally();
    return [score, ...b.questions.map((q, i) => QUESTIONS[q.kind](b, q, i, (right, detail) => record(i, q, right, detail), askAbout))];
  }

  const mark = (right) => sketched(el('span', { className: 'mark', ariaHidden: 'true' }), right ? 'tick' : 'cross');
  const KIND = { choice: '', predict: 'Predict', order: 'Put in order', label: 'Label the diagram' };
  const legend = (q) => el('legend', {}, KIND[q.kind] ? el('span', { className: 'kind' }, KIND[q.kind]) : null, rich(q.q));

  const QUESTIONS = {
    choice: optionQuestion,
    predict: optionQuestion,
    order(b, q, i, record, askAbout) {
      const order = shuffle(q.items, `${seed}:${b.id}:${i}`);
      const list = el('ol', { className: 'order-list' });
      const verdict = el('div', { className: 'verdict', ariaLive: 'polite' });
      const check = button('Check');
      const retry = button('Try again', { hidden: true });
      const ask = button('Ask the tutor', { hidden: true });
      let locked = false;
      function render(focusIdx = -1, dir = '') {
        list.replaceChildren(
          ...order.map((item, k) => {
            const up = el('button', { type: 'button', ariaLabel: `Move "${q.items[item]}" up`, disabled: locked || k === 0 }, '↑');
            const down = el('button', { type: 'button', ariaLabel: `Move "${q.items[item]}" down`, disabled: locked || k === order.length - 1 }, '↓');
            up.addEventListener('click', () => move(k, -1));
            down.addEventListener('click', () => move(k, 1));
            return el('li', {}, el('span', { className: 'item' }, `${k + 1}. ${q.items[item]}`), locked ? mark(item === k) : null, up, down);
          }),
        );
        chrome.scan(list);
        if (focusIdx >= 0) {
          const btns = list.children[focusIdx]?.querySelectorAll('button');
          const target = dir === 'up' ? btns?.[0] : btns?.[1];
          (target && !target.disabled ? target : btns?.[dir === 'up' ? 1 : 0])?.focus();
        }
      }
      function move(k, by) {
        [order[k], order[k + by]] = [order[k + by], order[k]];
        render(k + by, by < 0 ? 'up' : 'down');
        say(`${q.items[order[k + by]]} moved to place ${k + by + 1}.`);
      }
      check.addEventListener('click', () => {
        locked = true;
        const right = order.every((item, k) => item === k);
        render();
        verdict.replaceChildren(
          right ? el('p', { className: 'right' }, 'Right: that is the order.') : el('p', {}, el('span', { className: 'wrong' }, 'Not quite. '), `The order is: ${q.items.join(' → ')}.`),
        );
        check.hidden = true;
        retry.hidden = right;
        ask.hidden = false;
        record(right, { answered: order.map((k) => q.items[k]) });
        say(verdict.textContent);
      });
      retry.addEventListener('click', () => {
        locked = false;
        verdict.replaceChildren();
        check.hidden = false;
        retry.hidden = ask.hidden = true;
        render();
      });
      ask.addEventListener('click', () => askAbout(q, `I put them in this order: ${order.map((k) => q.items[k]).join(', ')}.`));
      render();
      return el('fieldset', { className: 'question' }, legend(q), list, el('div', { className: 'actions' }, check, retry, ask), verdict);
    },
    label(b, q, i, record, askAbout) {
      const d = diagrams.get(q.diagram);
      const fig = draw(q.diagram, { numbered: q.targets });
      const texts = q.targets.map((t) => d.labels.find((l) => l.on === t).text);
      const offered = shuffle(texts, `${seed}:${b.id}:${i}`).map((k) => texts[k]);
      const picks = q.targets.map((t, k) => {
        const select = el('select', {}, el('option', { value: '' }, 'Choose…'), ...offered.map((text) => el('option', { value: text }, text)));
        const slot = el('span');
        return { select, slot, row: el('label', {}, el('span', { className: 'num', ariaHidden: 'true' }, String(k + 1)), el('span', { className: 'sr-only' }, `Part ${k + 1}`), select, slot) };
      });
      const verdict = el('div', { className: 'verdict', ariaLive: 'polite' });
      const check = button('Check');
      const retry = button('Try again', { hidden: true });
      const ask = button('Ask the tutor', { hidden: true });
      check.addEventListener('click', () => {
        if (picks.some((p) => !p.select.value)) {
          verdict.replaceChildren(el('p', {}, 'Choose a name for every number first.'));
          say(verdict.textContent);
          return;
        }
        const each = picks.map((p, k) => p.select.value === texts[k]);
        picks.forEach((p, k) => {
          p.select.disabled = true;
          p.slot.replaceChildren(mark(each[k]), each[k] ? '' : el('span', { className: 'wrong' }, ` ${texts[k]}`));
          chrome.scan(p.slot);
        });
        const right = each.every(Boolean);
        verdict.replaceChildren(el('p', { className: right ? 'right' : '' }, right ? 'All named right.' : `${each.filter(Boolean).length} of ${each.length} right. The right names are shown beside the wrong ones.`));
        check.hidden = true;
        retry.hidden = right;
        ask.hidden = false;
        record(right, { answered: Object.fromEntries(picks.map((p, k) => [k + 1, p.select.value])) });
        say(verdict.textContent);
      });
      retry.addEventListener('click', () => {
        picks.forEach((p) => {
          p.select.disabled = false;
          p.select.value = '';
          p.slot.replaceChildren();
        });
        verdict.replaceChildren();
        check.hidden = false;
        retry.hidden = ask.hidden = true;
      });
      ask.addEventListener('click', () => askAbout(q, `I named them: ${picks.map((p, k) => `${k + 1} = ${p.select.value}`).join(', ')}.`));
      return el('fieldset', { className: 'question' }, legend(q), fig.svg, el('div', { className: 'label-picks' }, ...picks.map((p) => p.row)), el('div', { className: 'actions' }, check, retry, ask), verdict);
    },
  };

  function optionQuestion(b, q, i, record, askAbout) {
    const name = `${b.id}-q${i}`;
    const inputs = [];
    const choices = q.options.map((text, k) => {
      const input = el('input', { type: 'radio', name, value: String(k) });
      inputs.push(input);
      return sketched(el('label', { className: 'choice' }, input, el('span', {}, rich(text))), 'ring');
    });
    const verdict = el('div', { className: 'verdict', ariaLive: 'polite' });
    const reveal = el('div', { className: 'reveal' });
    const check = button(q.kind === 'predict' ? 'Check my prediction' : 'Check');
    const retry = button('Try again', { hidden: true });
    const ask = button('Ask the tutor', { hidden: true });
    let picked = -1;
    check.addEventListener('click', () => {
      picked = inputs.findIndex((x) => x.checked);
      if (picked < 0) {
        verdict.replaceChildren(el('p', {}, q.kind === 'predict' ? 'Make a prediction first.' : 'Pick an answer first.'));
        say(verdict.textContent);
        return;
      }
      const right = picked === q.answer;
      inputs.forEach((x) => (x.disabled = true));
      choices[q.answer].append(mark(true));
      if (!right) choices[picked].append(mark(false));
      chrome.scan(verdict.parentElement);
      const others = q.options.map((o, k) => [o, q.why[k]]).filter(([, y]) => y);
      verdict.replaceChildren(
        right
          ? el('p', {}, el('span', { className: 'right' }, 'Right.'))
          : el('p', {}, el('span', { className: 'wrong' }, 'Not quite. '), q.why[picked], ' ', el('span', {}, `The answer is: ${q.options[q.answer]}.`)),
        el('details', {}, el('summary', {}, right ? 'Why the others are wrong' : 'Why each wrong answer is wrong'), el('ul', {}, ...others.map(([o, y]) => el('li', {}, `${o}: ${y}`)))),
      );
      if (q.reveal) {
        const fig = draw(q.reveal.diagram, { lit: q.reveal.highlight ?? [] });
        fig.svg.classList.toggle('dim', Boolean(q.reveal.highlight?.length));
        reveal.replaceChildren(fig.svg);
      }
      check.hidden = true;
      retry.hidden = right;
      ask.hidden = false;
      record(right, { picked: q.options[picked], answer: q.options[q.answer] });
      say(verdict.querySelector('p').textContent);
    });
    retry.addEventListener('click', () => {
      inputs.forEach((x) => {
        x.disabled = false;
        x.checked = false;
      });
      for (const m of verdict.parentElement.querySelectorAll('.choice .mark')) m.remove();
      verdict.replaceChildren();
      reveal.replaceChildren();
      check.hidden = false;
      retry.hidden = ask.hidden = true;
      inputs[0].focus();
    });
    ask.addEventListener('click', () => askAbout(q, `I picked "${q.options[picked]}".`));
    return el('fieldset', { className: 'question' }, legend(q), el('div', { className: 'options' }, ...choices), el('div', { className: 'actions' }, check, retry, ask), verdict, reveal);
  }

  // Practice: problems answered by a number, words or a choice, each with a hint and a worked solution.
  const normal = (t) => String(t).toLowerCase().replace(/[\s]+/g, ' ').replace(/^[\s.,;:!?'"]+|[\s.,;:!?'"]+$/g, '');
  // One practice problem: answered by a number, words or a choice, with a hint and a worked solution. onResult(right)
  // hears each check; score is the block's score line, when there is one, for what the page tells the model.
  function practiceItem(b, q, i, { onResult, score = null }) {
    let input;
    let choices = [];
    if (q.kind === 'choice') {
      choices = q.options.map((o, k) => sketched(el('label', { className: 'choice' }, el('input', { type: 'radio', name: `${b.id}-p${i}`, value: String(k) }), el('span', {}, rich(o))), 'ring'));
      input = el('div', { className: 'options' }, ...choices);
    } else {
      input = el('input', { type: 'text', className: 'answer', ariaLabel: 'Your answer', autocomplete: 'off', inputMode: q.kind === 'number' ? 'decimal' : 'text' });
    }
    const verdict = el('div', { className: 'verdict', ariaLive: 'polite' });
    const hint = q.hint ? button('Show a hint') : null;
    const hintText = q.hint ? el('p', { className: 'aside-tip', hidden: true }, 'Hint: ', rich(q.hint)) : null;
    hint?.addEventListener('click', () => {
      hintText.hidden = false;
      hint.hidden = true;
      tell({ block: b.id, type: 'practice', problem: i + 1, hint: true });
    });
    const solution = el('details', { className: 'solution', hidden: true }, el('summary', {}, 'Worked solution'), el('ol', {}, ...q.solution.map((line) => el('li', {}, rich(line)))));
    const check = button('Check');
    const ask = button('Ask the tutor', { hidden: true });
    let typed = '';
    check.addEventListener('click', () => {
      let right;
      if (q.kind === 'choice') {
        const k = choices.findIndex((c) => c.querySelector('input').checked);
        if (k < 0) return say('Pick an answer first.');
        typed = q.options[k];
        right = k === q.answer;
      } else {
        typed = input.value.trim();
        if (!typed) return say('Type an answer first.');
        if (q.kind === 'number') {
          const x = Number(typed.replace(/,/g, '').match(/-?\d*\.?\d+(?:e-?\d+)?/i)?.[0]);
          right = Number.isFinite(x) && Math.abs(x - q.answer) <= (q.tolerance ?? 0) + 1e-9 * Math.max(1, Math.abs(q.answer));
        } else right = q.accept.some((a) => normal(a) === normal(typed));
      }
      onResult(right);
      const answer = q.kind === 'number' ? `${q.answer}${q.unit ? ` ${q.unit}` : ''}${q.tolerance ? ` (± ${q.tolerance})` : ''}` : q.kind === 'text' ? q.accept[0] : q.options[q.answer];
      verdict.replaceChildren(
        el('p', {}, el('span', { className: right ? 'right' : 'wrong' }, right ? 'Right. ' : 'Not quite. '), right ? '' : q.kind === 'choice' && q.why[q.options.indexOf(typed)] ? `${q.why[q.options.indexOf(typed)]} ` : '', right ? '' : `The answer is ${answer}.`),
      );
      solution.hidden = false;
      solution.open = !right;
      ask.hidden = false;
      say(verdict.textContent);
      tell({ block: b.id, type: 'practice', problem: i + 1, q: q.q, typed, right, ...(score ? { score: score.textContent } : {}) });
    });
    if (q.kind !== 'choice') input.addEventListener('keydown', (e) => e.key === 'Enter' && check.click());
    ask.addEventListener('click', () => {
      $('tutor').open = true;
      $('tutor-text').value = `About the practice problem "${q.q}": I answered "${typed}". Can you help me find where I went wrong? A hint first, please.`;
      $('tutor-text').focus();
    });
    return el('div', { className: 'question' }, el('p', { className: 'q' }, `${i + 1}. `, rich(q.q)), input, q.unit && q.kind === 'number' ? el('span', { className: 'count' }, ` ${q.unit}`) : null, el('div', { className: 'actions' }, check, hint, ask), hintText, verdict, solution);
  }

  function practiceBlock(b) {
    const results = new Map();
    const score = el('p', { className: 'quiz-score' });
    const tally = () => (score.textContent = `${[...results.values()].filter(Boolean).length} of ${b.problems.length} right first time`);
    tally();
    const items = b.problems.map((q, i) =>
      practiceItem(b, q, i, {
        score,
        onResult: (right) => {
          if (!results.has(i)) results.set(i, right);
          noteOutcome(b, i, 'practice', right);
          tally();
        },
      }),
    );
    const more = button('More problems like these');
    const note = el('p', { className: 'tutor-note' });
    more.addEventListener('click', () => post([{ type: 'text', text: `Please give me more practice on ${brief.topic}: new problems, different from these (use the practice tool). My score so far: ${score.textContent}.` }], note));
    return [score, ...items, el('div', { className: 'actions' }, more), note];
  }

  const ctx = () => ({ say, tell, chrome, brief, post, openLink: host?.openLink ? (url) => host.openLink({ url }).catch(() => window.open(url, '_blank', 'noopener')) : null });
  const algorithmView = (b) => algorithmBlock(b, ctx());
  function rigView(b) {
    const r = rigBlock(b, ctx());
    rigs.set(b.id, r);
    return r.nodes;
  }
  const footageView = (b) => footageBlock(b, ctx());
  const askTutor = (text) => {
    $('tutor').hidden = false;
    $('tutor').open = true;
    $('tutor-text').value = text;
    $('tutor-text').focus();
  };
  const codeView = (b) =>
    codeBlock(b, {
      ...ctx(),
      rich,
      askTutor,
      // __PYTHON_BASE__: tests serve Pyodide from a local copy; a lesson never sets it.
      run: (code) => (runPython ??= createRunner(globalThis.__PYTHON_BASE__ ? { base: globalThis.__PYTHON_BASE__ } : {}))(code),
      record: (right) => noteOutcome(b, 0, 'code', right),
    });

  const noteBlock = (b) => [el('p', { className: 'note' }, rich(b.text))];

  const BLOCKS = { diagram: diagramBlock, steps: stepsBlock, cycle: cycleBlock, compare: compareBlock, flashcards: flashcardsBlock, quiz: quizBlock, practice: practiceBlock, algorithm: algorithmView, rig: rigView, footage: footageView, note: noteBlock, code: codeView };
  const DEFAULT_TITLE = { diagram: '', steps: 'How to do it', cycle: 'In order', compare: 'Side by side', flashcards: 'Flashcards', quiz: 'Check yourself', practice: 'Practice', algorithm: 'Watch it run', rig: 'See the move', footage: 'You and the pro', note: '', code: 'Try it' };

  // A source as a link, opened through the host where it can.
  function sourceLink(s) {
    const a = el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title);
    a.addEventListener('click', (e) => {
      if (!host?.openLink) return;
      e.preventDefault();
      host.openLink({ url: s.url }).catch(() => window.open(s.url, '_blank', 'noopener'));
    });
    return a;
  }
  const cites = (ids) => el('p', { className: 'cites' }, 'Sources: ', ...ids.flatMap((id, k) => [k ? ', ' : '', el('a', { href: `#source-${id}` }, `[${id}]`)]));

  // ---- Step by step --------------------------------------------------------------------------------------------
  // A stepped lesson (the default) shows one block at a time, with one clear way on. After the last block, the
  // questions and problems missed or skipped come back for a second try (retrieval after a gap is what makes them
  // stick), then a recap: the scores, and a box to explain the topic in your own words for the tutor to check.

  let paced = true;
  let steps = []; // { section, kind: 'block' | 'review' | 'recap', title }
  let at = 0;
  let review = null; // the review's items, made the first time it is reached: null, or [] when nothing was missed
  const reviewed = new Map(); // "block:index" -> right in the review

  const stepLabel = (text) => ($('step-next').querySelector('.label-text').textContent = text);
  const blockSteps = () => steps.filter((s) => s.kind === 'block').length;

  function setUpSteps() {
    const sections = [...$('blocks').children];
    steps = sections.map((section, k) => ({ section, kind: 'block', title: lesson.blocks[k].title ?? DEFAULT_TITLE[lesson.blocks[k].type] ?? '' }));
    const reviewSection = el('section', { className: 'block block-review', id: 'step-review' });
    const recapSection = el('section', { className: 'block block-recap recap', id: 'step-recap' });
    reviewSection.setAttribute('aria-labelledby', 'step-review-title');
    recapSection.setAttribute('aria-labelledby', 'step-recap-title');
    $('blocks').append(reviewSection, recapSection);
    steps.push({ section: reviewSection, kind: 'review', title: 'Review' }, { section: recapSection, kind: 'recap', title: 'Recap' });
    $('step-dots').replaceChildren(...steps.filter((s) => s.kind === 'block').map(() => el('li')));
    at = 0;
    paced = (lesson.pace ?? 'steps') === 'steps';
    showPace();
  }

  function showPace() {
    $('stepnav').hidden = false;
    $('step-mode').querySelector('.label-text').textContent = paced ? 'Show the whole lesson' : 'Go step by step';
    $('stepper').hidden = !paced;
    $('step-back').hidden = $('step-next').hidden = !paced;
    if (paced) return go(at, { quiet: true });
    for (const s of steps) s.section.hidden = s.kind !== 'block';
    window.dispatchEvent(new Event('resize'));
  }

  // The missed and skipped questions and problems, asked again. Each is drawn afresh (as a copy of its block with
  // its own id, so its inputs do not share names with the first go). Returns whether there was anything to review.
  function buildReview(section) {
    const items = [];
    const again = (b, i) => {
      const o = outcomes.get(`${b.id}:${i}`);
      return !o || !o.right;
    };
    const mark = (b, i, kind) => (right) => {
      reviewed.set(`${b.id}:${i}`, right);
      tell({ type: 'review', block: b.id, item: i + 1, kind, right });
    };
    for (const b of lesson.blocks) {
      const copy = { ...b, id: `${b.id}-again` };
      if (b.type === 'quiz') {
        b.questions.forEach((q, i) => {
          if (again(b, i)) items.push(QUESTIONS[q.kind](copy, q, i, mark(b, i, 'quiz'), (qq, detail) => askTutor(`About the question "${qq.q}": ${detail} Can you help me see why? A hint first, please.`)));
        });
      }
      if (b.type === 'practice') {
        b.problems.forEach((q, i) => {
          if (again(b, i)) items.push(practiceItem(copy, q, i, { onResult: mark(b, i, 'practice') }));
        });
      }
    }
    if (!items.length) return false;
    section.replaceChildren(
      el('h2', { id: 'step-review-title', tabIndex: -1 }, 'Review'),
      el('p', { className: 'count' }, `${items.length === 1 ? 'One you missed or skipped' : `${items.length} you missed or skipped`}. Try again from memory before you look back: coming back to them after a gap is what makes them stick.`),
      ...items,
    );
    chrome.scan(section);
    return true;
  }

  function buildRecap(section) {
    const count = (kind) => {
      const total = kind === 'quiz' ? lesson.blocks.filter((b) => b.type === 'quiz').reduce((n, b) => n + b.questions.length, 0)
        : kind === 'practice' ? lesson.blocks.filter((b) => b.type === 'practice').reduce((n, b) => n + b.problems.length, 0)
        : lesson.blocks.filter((b) => b.type === 'code' && b.task !== 'run').length;
      const met = [...outcomes.values()].filter((o) => o.kind === kind);
      return { total, answered: met.length, right: met.filter((o) => o.right).length };
    };
    const LABEL = { quiz: 'Questions', practice: 'Practice problems', code: 'Code exercises' };
    const lines = Object.keys(LABEL)
      .map((kind) => [kind, count(kind)])
      .filter(([, c]) => c.total)
      .map(([kind, c]) => el('li', {}, `${LABEL[kind]}: ${c.right} of ${c.total} right first time${c.answered < c.total ? ` (${c.total - c.answered} skipped)` : ''}`));
    if (reviewed.size) lines.push(el('li', {}, `In the review: ${[...reviewed.values()].filter(Boolean).length} of ${reviewed.size} right`));
    const words = el('textarea', { id: 'explain-text', rows: 4, ariaLabel: 'Your explanation' });
    const note = el('p', { className: 'tutor-note' });
    const send = button('Check my explanation');
    send.addEventListener('click', () => {
      const text = words.value.trim();
      if (!text) return noteOn(note, 'Write a few sentences first: it is fine if they are rough.');
      post(
        [
          { type: 'text', text: `Here is my explanation of ${lesson.topic}, in my own words:\n\n${text}\n\nPlease check it against the sources: say what I got right and what is missing or wrong, then ask me one question that makes me think. Don't rewrite it for me.` },
          { type: 'text', text: `Where I am in the lesson (JSON): ${JSON.stringify(snapshot())}` },
        ],
        note,
      );
    });
    const more = button('More practice');
    more.addEventListener('click', () => post([{ type: 'text', text: `Please give me more practice on ${lesson.topic} (use the practice tool), aimed at what I got wrong. My results: ${lines.map((l) => l.textContent).join('; ') || 'none yet'}.` }], note));
    const restart = button('Go through it again');
    restart.addEventListener('click', () => go(0));
    section.replaceChildren(
      el('h2', { id: 'step-recap-title', tabIndex: -1 }, 'Recap'),
      lines.length ? el('ul', {}, ...lines) : el('p', {}, 'Nothing was marked this time: the questions and exercises are there whenever you want them.'),
      el('div', { className: 'explain' },
        el('label', { htmlFor: 'explain-text' }, `Explain ${lesson.topic} in your own words, as if to a friend. Writing it out shows you what you really understood.`),
        words,
        el('div', { className: 'actions' }, send, more, restart),
        note,
      ),
    );
    chrome.scan(section);
  }

  function go(k, { quiet = false } = {}) {
    if (!steps.length) return;
    k = Math.max(0, Math.min(steps.length - 1, k));
    const forward = k >= at;
    if (steps[k].kind === 'review') {
      if (review === null) review = buildReview(steps[k].section) ? [true] : [];
      if (!review.length) k = forward ? k + 1 : k - 1;
    }
    if (steps[k].kind === 'recap') buildRecap(steps[k].section);
    at = k;
    steps.forEach((s, j) => (s.section.hidden = j !== k));
    const step = steps[k];
    const n = blockSteps();
    const last = steps.findLastIndex((s) => s.kind === 'block');
    const missed = lesson.blocks.some((b) =>
      b.type === 'quiz' ? b.questions.some((_, i) => !outcomes.get(`${b.id}:${i}`)?.right) : b.type === 'practice' ? b.problems.some((_, i) => !outcomes.get(`${b.id}:${i}`)?.right) : false,
    );
    $('step-count').textContent = step.kind === 'block' ? `Step ${k + 1} of ${n}${step.title ? ` · ${step.title}` : ''}` : step.kind === 'review' ? 'Review' : 'Recap';
    [...$('step-dots').children].forEach((dot, j) => {
      dot.classList.toggle('done', j < k);
      if (j === k) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    $('step-back').disabled = k === 0;
    $('step-next').hidden = step.kind === 'recap';
    stepLabel(k === last ? (missed && review === null ? 'Review what you missed' : 'Finish') : step.kind === 'review' ? 'Finish' : 'Next');
    window.dispatchEvent(new Event('resize')); // a rig or canvas shown just now measures itself
    if (!quiet) {
      if ($('stepper').getBoundingClientRect().top < 0) $('stepper').scrollIntoView({ block: 'start' });
      (step.section.querySelector('h2') ?? step.section).focus?.({ preventScroll: true });
      say($('step-count').textContent);
      tell({ type: 'step', step: step.kind === 'block' ? `${k + 1} of ${n}` : step.kind, block: step.kind === 'block' ? lesson.blocks[k].id : null });
    }
  }

  $('step-next').addEventListener('click', () => go(at + 1));
  $('step-back').addEventListener('click', () => go(at - 1));
  $('step-mode').addEventListener('click', () => {
    paced = !paced;
    showPace();
  });

  // ---- Showing a lesson -----------------------------------------------------------------------------------------

  function clear() {
    for (const old of $('blocks').querySelectorAll('[data-sketch]')) chrome.remove(old);
    $('blocks').replaceChildren();
    $('sources').replaceChildren();
    $('safety').replaceChildren();
    rigs.clear();
    lesson = null;
    brief = null;
    focus = null;
    scores.clear();
    outcomes.clear();
    diagrams.clear();
    steps = [];
    review = null;
    reviewed.clear();
    $('stepper').hidden = $('stepnav').hidden = true;
  }

  const showMessage = (text) => {
    clear();
    $('msg').textContent = text;
    $('msg').hidden = false;
    $('tutor').hidden = true;
    $('title').textContent = 'Lesson';
    $('goal').textContent = $('meta').textContent = '';
    document.title = 'Lesson';
    document.documentElement.dataset.ready = 'true';
    tellHost();
  };

  const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  function open(input) {
    if (!isTable(input) || !isTable(input.brief) || !Array.isArray(input.brief.sources)) return showMessage('This page needs a lesson and the research it was built from.');
    const problems = checkLesson(input.lesson, { brief: input.brief });
    if (problems.length) return showMessage(`This lesson cannot be shown: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? `; and ${problems.length - 5} more` : ''}.`);
    clear();
    ({ lesson, brief } = input);
    seed = lesson.topic;
    for (const b of lesson.blocks) if (b.type === 'diagram') diagrams.set(b.id, b);
    $('title').textContent = lesson.topic;
    document.title = lesson.topic;
    $('goal').textContent = lesson.goal;
    $('meta').replaceChildren(
      lesson.level ? el('span', { className: 'level' }, `${lesson.level} · `) : '',
      `Built by the AI in your chat from ${brief.sources.length} sources it researched (listed at the end). The algorithm runs and the footage tracking are computed; the rest is written, so ask the tutor if something looks wrong.`,
    );
    if (brief.safety.length) {
      $('safety').replaceChildren(el('h2', {}, 'Practise safely'), el('ul', {}, ...brief.safety.map((x) => el('li', {}, x.text, ' ', el('span', { className: 'cites' }, x.sources.map((id) => `[${id}]`).join(' '))))));
    }
    $('blocks').replaceChildren(
      ...lesson.blocks.map((b) => {
        const heading = b.title ?? DEFAULT_TITLE[b.type];
        const id = `block-${b.id}`;
        const section = el('section', { className: `block block-${b.type}`, id }, heading ? el('h2', { id: `${id}-title`, tabIndex: -1 }, heading) : null, ...BLOCKS[b.type](b), b.sources ? cites(b.sources) : null);
        if (heading) section.setAttribute('aria-labelledby', `${id}-title`);
        else section.setAttribute('aria-label', b.type);
        return section;
      }),
    );
    $('sources').replaceChildren(
      el('h2', {}, 'Sources'),
      el('ol', {}, ...brief.sources.map((s) => {
        const li = el('li', { id: `source-${s.id}`, value: s.id }, sourceLink(s), el('span', { className: 'count' }, ` · ${s.type} · ${new URL(s.url).hostname.replace(/^www\./, '')}`), el('br'), el('span', { className: 'meta' }, s.note));
        return li;
      })),
    );
    setUpSteps();
    chrome.scan($('blocks'));
    chrome.scan($('safety'));
    $('msg').hidden = true;
    $('tutor').hidden = false;
    document.documentElement.dataset.ready = 'true';
    tellHost();
  }

  // ---- Talking to the chat --------------------------------------------------------------------------------------

  function snapshot() {
    return {
      lesson: lesson.topic,
      blocks: lesson.blocks.map((b) => `${b.type} "${b.id}"`),
      now: focus,
      quizzes: Object.fromEntries([...scores].map(([id, r]) => [id, { answered: r.size, rightFirstTime: [...r.values()].filter(Boolean).length }])),
      step: !paced ? 'whole lesson on one page' : steps[at] ? (steps[at].kind === 'block' ? `${at + 1} of ${blockSteps()}` : steps[at].kind) : null,
      missed: [...outcomes.values()].filter((o) => !o.right).map((o) => `${o.kind} in "${o.block}" #${o.i + 1}`),
    };
  }

  const takesText = (cap) => Boolean(cap) && (Object.keys(cap).length === 0 || Boolean(cap.text));

  let lastTold = null;
  function tellHost() {
    if (!takesText(host?.getHostCapabilities()?.updateModelContext)) return;
    const text = lesson ? `Where the student is in the lesson (JSON): ${JSON.stringify(snapshot())}` : 'No lesson is shown.';
    if (text === lastTold) return;
    lastTold = text;
    host.updateModelContext({ content: [{ type: 'text', text }] }).catch(() => {
      if (lastTold === text) lastTold = null;
    });
  }
  function tell(now) {
    focus = now;
    tellHost();
  }

  const noteOn = (node, text) => {
    node.textContent = text;
    say(text);
  };
  // Posts to the chat, or, with no host that takes messages, shows the text to copy in by hand.
  let sending = false;
  async function post(content, note) {
    const offerCopy = (why) => {
      $('copy-text').value = content.map((c) => c.text).join('\n\n');
      $('copy').hidden = false;
      $('tutor').hidden = false;
      $('tutor').open = true;
      noteOn(note, `${why} Copy the text in the tutor box into the chat instead.`);
      $('copy-text').focus();
      $('copy-text').select();
      $('copy-text').scrollTop = 0;
    };
    if (!takesText(host?.getHostCapabilities()?.message)) return offerCopy('This page cannot post to the chat here.');
    if (sending) return false;
    sending = true;
    noteOn(note, 'Sending…');
    try {
      const result = await host.sendMessage({ role: 'user', content });
      if (result?.isError) throw new Error('the chat turned it down');
      $('copy').hidden = true;
      noteOn(note, 'Sent to the chat. The tutor answers there.');
      return true;
    } catch (err) {
      offerCopy(`It could not be sent (${err.message}).`);
      return false;
    } finally {
      sending = false;
    }
  }

  $('send').addEventListener('click', async () => {
    if (!lesson || sending) return;
    const words = $('tutor-text').value.trim();
    if (!words) {
      noteOn($('tutor-note'), 'Write your question first.');
      $('tutor-text').focus();
      return;
    }
    $('send').setAttribute('aria-disabled', 'true');
    const sent = await post(
      [
        { type: 'text', text: words },
        { type: 'text', text: `Where I am in the lesson (JSON): ${JSON.stringify(snapshot())}` },
      ],
      $('tutor-note'),
    );
    $('send').removeAttribute('aria-disabled');
    if (sent && $('tutor-text').value.trim() === words) $('tutor-text').value = '';
  });

  // ---- Where the lesson comes from ------------------------------------------------------------------------------

  let queue = loadFont(font);
  const later = (fn) => {
    queue = queue.then(fn).catch((err) => showMessage(`Could not show this lesson: ${err.message}`));
  };

  if (window.__PARAMS__) {
    later(() => open(window.__PARAMS__));
  } else {
    const app = new ExtApps.App({ name: 'Lesson', version: '0.2.0' });
    host = app;
    // The lesson comes with the tool's result, which carries the research sources the arguments only name.
    app.addEventListener('toolinput', () => later(() => {
      if (!lesson) $('msg').textContent = 'Checking the lesson against the research…';
    }));
    app.addEventListener('toolresult', (result) => {
      if (!result?.isError && result?.structuredContent) return later(() => open(result.structuredContent));
      const why = (result?.content ?? []).map((c) => c.text ?? '').join(' ').trim();
      later(() => showMessage(`The tool call failed${why ? `: ${why}` : '.'}`));
    });
    app.addEventListener('toolcancelled', (p) => later(() => showMessage(`The tool call was cancelled${p?.reason ? ` (${p.reason})` : ''}, so there is no lesson to show.`)));
    app.onteardown = () => {
      clear();
      return {};
    };
    app.connect().then(
      () => tellHost(),
      (err) => showMessage(`No MCP Apps host answered (${err.message}). Open the lesson file from the teach result instead.`),
    );
  }
}
