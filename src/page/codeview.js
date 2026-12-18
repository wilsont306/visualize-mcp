// A code block: Python the student reads, runs and writes, run in the page (python.js). Four tasks, after PRIMM
// (Predict, Run, Investigate, Modify, Make), which has learners read code before they write it:
//   predict  guess what the code prints, then run it to check; then it opens up to change and run again
//   run      run it and play with it
//   modify   change it to do what the prompt asks
//   make     write it from the prompt (and any start)
// Attempts are marked against real output: a prediction against what the code prints, an attempt against what the
// block's solution prints, so nothing here trusts an expected output someone wrote. Help fades in as it is needed:
// a hint after the first miss, then the worked solution after the second.
import { sameOutput, samePrediction } from './python.js';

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

const KIND = { predict: 'Predict, then run', run: 'Run it', modify: 'Change it', make: 'Write it' };

// An editor: a textarea that keeps indentation (Tab indents, Shift+Tab outdents, Enter keeps the line's indent) and
// runs on Ctrl+Enter or Cmd+Enter.
function editor(code, { readOnly = false, onRun, label }) {
  const ta = el('textarea', { className: 'code-edit', value: code, readOnly, spellcheck: false, autocomplete: 'off', ariaLabel: label });
  ta.setAttribute('autocapitalize', 'off');
  ta.setAttribute('wrap', 'off');
  const fit = () => (ta.rows = Math.min(24, Math.max(3, ta.value.split('\n').length + 1)));
  fit();
  ta.addEventListener('input', fit);
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun?.();
      return;
    }
    if (ta.readOnly) return;
    const { selectionStart: a, selectionEnd: b, value } = ta;
    const lineStart = value.lastIndexOf('\n', a - 1) + 1;
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (e.shiftKey) {
        const cut = value.slice(lineStart, lineStart + 4).match(/^ {1,4}/)?.[0].length ?? 0;
        ta.setRangeText('', lineStart, lineStart + cut, 'end');
        ta.setSelectionRange(Math.max(lineStart, a - cut), Math.max(lineStart, b - cut));
      } else ta.setRangeText('    ', a, b, 'end');
      fit();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const indent = value.slice(lineStart, a).match(/^\s*/)[0] + (/:\s*$/.test(value.slice(lineStart, a)) ? '    ' : '');
      ta.setRangeText(`\n${indent}`, a, b, 'end');
      fit();
    }
  });
  return ta;
}

// ctx: say, tell, chrome, rich (text with `code` spans), run (code -> { out, error }), record(right, detail) for the
// lesson's scores and review, askTutor(text).
export function codeBlock(b, ctx) {
  // The kind of task, unless the block's title already says it.
  const prompt = el('p', { className: 'q' }, b.title === KIND[b.task] ? null : el('span', { className: 'kind' }, KIND[b.task]), ' ', ctx.rich(b.prompt));
  const predicting = b.task === 'predict';
  const ed = editor(b.code, { readOnly: predicting, onRun: () => (predicting && !revealed ? check.click() : runBtn.click()), label: 'Python code' });
  const out = el('pre', { className: 'code-out', ariaLive: 'polite', hidden: true });
  const status = el('p', { className: 'count code-status' });
  const verdict = el('div', { className: 'verdict', ariaLive: 'polite' });
  const guessId = `guess-${b.id}`;
  const guess = predicting ? el('textarea', { className: 'code-guess', id: guessId, rows: 2, placeholder: 'Type the output here' }) : null;
  const guessLabel = predicting ? el('label', { className: 'code-guess-label', htmlFor: guessId }, 'Your prediction: what will it print?') : null;
  const runBtn = button(predicting ? 'Run again' : 'Run', { hidden: predicting });
  const check = predicting ? button('Run it to check') : b.task === 'modify' || b.task === 'make' ? button('Check') : null;
  const reset = button('Start over', { hidden: true });
  const hintText = b.hint ? el('p', { className: 'aside-tip', hidden: true }, 'Hint: ', ctx.rich(b.hint)) : null;
  const hintBtn = b.hint ? button('Show a hint', { hidden: true }) : null;
  const solution = b.solution
    ? el('details', { className: 'solution', hidden: true }, el('summary', {}, 'Worked solution'), el('pre', { className: 'code-show' }, b.solution), el('p', { className: 'count' }, 'Read it, then try writing it yourself without looking.'))
    : null;
  const ask = button('Ask the tutor', { hidden: true });
  let revealed = !predicting;
  let misses = 0;
  let recorded = false;
  let busy = false;

  const show = (res) => {
    out.hidden = false;
    out.classList.toggle('has-error', Boolean(res.error));
    out.textContent = (res.out || '') + (res.error ? `${res.out ? '\n' : ''}${res.error}` : '') || '(it printed nothing)';
  };
  // keep: leave what is shown in place (running the solution to compare, behind the scenes).
  async function exec(code, { keep = false } = {}) {
    if (busy) return null;
    busy = true;
    for (const x of [runBtn, check]) x?.setAttribute('aria-disabled', 'true');
    if (!keep) out.hidden = true;
    status.textContent = 'Running… (the first run loads Python, which takes a few seconds)';
    try {
      const res = await ctx.run(code);
      status.textContent = '';
      return res;
    } catch (err) {
      status.textContent = `Python could not run here: ${err.message}`;
      ctx.say(status.textContent);
      return null;
    } finally {
      busy = false;
      for (const x of [runBtn, check]) x?.removeAttribute('aria-disabled');
    }
  }
  const once = (right, detail) => {
    if (recorded) return;
    recorded = true;
    ctx.record(right, detail);
  };

  runBtn.addEventListener('click', async () => {
    const res = await exec(ed.value);
    if (!res) return;
    show(res);
    reset.hidden = ed.value === b.code;
    ctx.say(res.error ? 'It stopped with an error.' : 'Ran.');
    ctx.tell({ block: b.id, type: 'code', task: b.task, ran: ed.value, printed: res.out, error: res.error ?? null });
    if (b.task === 'run') once(true, { ran: true });
  });

  check?.addEventListener('click', async () => {
    if (predicting) {
      const typed = guess.value;
      if (!typed.trim()) {
        verdict.replaceChildren(el('p', {}, 'Type what you think it prints first: a guess is fine.'));
        ctx.say(verdict.textContent);
        guess.focus();
        return;
      }
      const res = await exec(b.code);
      if (!res) return;
      show(res);
      const right = !res.error && samePrediction(typed, res.out);
      verdict.replaceChildren(
        el('p', {}, el('span', { className: right ? 'right' : 'wrong' }, right ? 'Right: that is what it prints. ' : 'Not quite: compare your guess with what it printed above. '), 'Now change the code and run it again to see what happens.'),
      );
      revealed = true;
      guess.readOnly = true;
      ed.readOnly = false;
      check.hidden = true;
      runBtn.hidden = false;
      ask.hidden = false;
      once(right, { predicted: typed, printed: res.out });
      ctx.tell({ block: b.id, type: 'code', task: 'predict', predicted: typed, printed: res.out, right });
      ctx.say(verdict.textContent);
      return;
    }
    // modify or make: run theirs and the solution, and compare what they print.
    const mine = await exec(ed.value);
    if (!mine) return;
    show(mine);
    const target = await exec(b.solution, { keep: true });
    if (!target) return;
    if (target.error) {
      verdict.replaceChildren(el('p', {}, el('span', { className: 'wrong' }, 'This exercise has a mistake: '), 'its own solution does not run. Ask the tutor to fix it.'));
      ask.hidden = false;
      return;
    }
    const right = !mine.error && sameOutput(mine.out, target.out);
    if (right) {
      verdict.replaceChildren(el('p', {}, el('span', { className: 'right' }, 'Right: it prints what was asked. '), solution ? 'Compare with the worked solution below if you like.' : ''));
      if (solution) solution.hidden = false;
    } else {
      misses += 1;
      const want = el('pre', { className: 'code-show' }, target.out || '(nothing)');
      verdict.replaceChildren(
        el('p', {}, el('span', { className: 'wrong' }, 'Not yet. '), mine.error ? 'It stopped with an error (shown above).' : 'It prints something different. It should print:'),
        mine.error ? null : want,
        el('p', { className: 'count' }, misses === 1 ? (hintBtn ? 'Try once more, or take a hint.' : 'Try once more.') : 'The worked solution is below when you want it.'),
      );
      if (hintBtn && misses >= 1 && hintText.hidden) hintBtn.hidden = false;
      if (solution && misses >= 2) solution.hidden = false;
    }
    ask.hidden = false;
    once(right, { attempt: ed.value, printed: mine.out });
    ctx.tell({ block: b.id, type: 'code', task: b.task, attempt: ed.value, printed: mine.out, error: mine.error ?? null, right, tries: misses + (right ? 1 : 0) });
    ctx.say(verdict.textContent);
  });

  hintBtn?.addEventListener('click', () => {
    hintText.hidden = false;
    hintBtn.hidden = true;
    ctx.tell({ block: b.id, type: 'code', hint: true });
  });
  reset.addEventListener('click', () => {
    ed.value = b.code;
    ed.dispatchEvent(new Event('input'));
    reset.hidden = true;
    ed.focus();
  });
  ed.addEventListener('input', () => (reset.hidden = ed.readOnly || ed.value === b.code));
  ask.addEventListener('click', () =>
    ctx.askTutor(
      predicting
        ? `About the code exercise "${b.prompt}": I predicted ${JSON.stringify(guess.value)} and it printed ${JSON.stringify(out.textContent)}. Can you help me see why?`
        : `About the code exercise "${b.prompt}": here is my code:\n${ed.value}\nIt printed: ${out.textContent}\nCan you give me a hint, without the full answer?`,
    ),
  );

  const actions = el('div', { className: 'actions' }, check, runBtn, reset, hintBtn, ask);
  return [prompt, ed, guessLabel, guess, actions, status, out, verdict, hintText, solution];
}
