// A code block: Python the student reads, runs and writes, run in the page (python.js). Four tasks, after PRIMM
// (Predict, Run, Investigate, Modify, Make), which has learners read code before they write it:
//   predict  guess what the code prints, then run it to check; then it opens up to change and run again
//   run      run it and play with it
//   modify   change it to do what the prompt asks
//   make     write it from the prompt (and any start)
// Attempts are marked against real output: a prediction against what the code prints, an attempt against what the
// block's solution prints, so nothing here trusts an expected output someone wrote. A guess comes before Run, and
// help fades in as it is needed: a hint, then the worked solution after the hint or two misses.
import { sameOutput, samePrediction } from './python.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const btn = (text, cls = 'outline') => el('button', { type: 'button', className: `btn ${cls}` }, text);

// An editor: a textarea that keeps indentation (Tab indents, Shift+Tab outdents, Enter keeps the line's indent) and
// runs on Ctrl+Enter or Cmd+Enter.
function editor(code, { readOnly = false, onRun, label }) {
  const ta = el('textarea', { className: 'code-edit', value: code, readOnly, spellcheck: false, autocomplete: 'off', ariaLabel: label });
  ta.setAttribute('autocapitalize', 'off');
  ta.setAttribute('wrap', 'off');
  const fit = () => (ta.rows = Math.min(24, Math.max(2, ta.value.split('\n').length)));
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

// Your guess and what Python printed, with the words that differ marked.
export function diffRows(typed, printed) {
  const a = String(typed).trimEnd().split(/(\s+)/);
  const b = String(printed).trimEnd().split(/(\s+)/);
  const row = (parts, other) => {
    const span = el('span');
    let w = 0;
    for (const p of parts) {
      if (/^\s+$/.test(p) || !p) {
        span.append(p);
        continue;
      }
      const otherWords = other.filter((x) => x && !/^\s+$/.test(x));
      span.append(otherWords[w] === p ? p : el('mark', {}, p));
      w += 1;
    }
    return span;
  };
  return [row(a, b), row(b, a)];
}

// ctx: c (the cell: primary, gate, secondary, tell, clear, busy, setOutcome, askText, body), rich, icon, ready (a
// promise while Python loads, or null), next (the primary that moves on), run (code -> { out, error }),
// record(right, detail), say, tell.
export function codeBlock(b, ctx) {
  const { c, rich } = ctx;
  const predicting = b.task === 'predict';
  const kept = predicting ? 'Run to check' : b.task === 'run' ? 'Run' : 'Check';
  c.body.append(el('p', { className: 'q' }, rich(b.prompt)));
  const ed = editor(b.code, { readOnly: predicting, onRun: () => (predicting && !revealed ? c.press() : run()), label: 'Python code' });
  ed.setAttribute('aria-label', `Python code, ${b.code.split('\n').length} lines${predicting ? ', read only until you have guessed' : ''}`);
  c.body.append(ed);
  const out = el('pre', { className: 'code-out', ariaLive: 'polite', hidden: true });
  const status = el('p', { className: 'status', role: 'status' });
  const guessId = `guess-${b.id}`;
  const guess = predicting ? el('textarea', { className: 'code-guess', id: guessId, rows: 1, placeholder: 'Type the output, exactly as Python would show it' }) : null;
  if (predicting) c.body.append(el('label', { className: 'field-label', htmlFor: guessId }, 'Your prediction: what will it print?'), guess);
  c.body.append(status, out);
  const runBtn = btn(predicting ? 'Edit and run' : 'Run');
  const reset = btn('Start over', 'quiet');
  const hintBtn = b.hint ? btn('Need a hint?', 'quiet') : null;
  const solBtn = b.solution ? btn('Show solution', 'quiet') : null;
  const skip = btn('Skip', 'quiet'); // moves on; a skipped exercise shows as not done in the trail
  let revealed = !predicting;
  let misses = 0;
  let hinted = false;
  let recorded = false;
  let busy = false;
  let over = false;
  let loading = Boolean(ctx.ready);

  // While Python loads (it starts when the lesson opens), say so; a guess can be typed meanwhile.
  if (ctx.ready) {
    status.replaceChildren(el('span', { className: 'spinner', ariaHidden: 'true' }), predicting ? 'Getting Python ready… you can type your guess meanwhile.' : 'Getting Python ready…');
    ctx.ready.then(
      () => {
        loading = false;
        if (!busy) status.replaceChildren();
        gate();
      },
      (err) => {
        loading = false;
        status.textContent = `Python could not load here: ${err.message}`;
        gate();
      },
    );
  }

  const show = (res) => {
    out.hidden = false;
    out.classList.toggle('has-error', Boolean(res.error));
    out.textContent = (res.out || '') + (res.error ? `${res.out ? '\n' : ''}${res.error}` : '') || '(it printed nothing)';
  };
  async function exec(code, { keep = false } = {}) {
    if (busy) return null;
    busy = true;
    c.busy(true);
    if (!keep) out.hidden = true;
    status.replaceChildren(el('span', { className: 'spinner', ariaHidden: 'true' }), loading ? 'Getting Python ready, then running…' : 'Running…');
    try {
      const res = await ctx.run(code);
      status.replaceChildren();
      return res;
    } catch (err) {
      status.textContent = `Python could not run here: ${err.message}`;
      ctx.say(status.textContent);
      return null;
    } finally {
      busy = false;
      c.busy(false);
    }
  }
  const once = (right, detail) => {
    if (recorded) return;
    recorded = true;
    ctx.record(right, detail);
  };
  const short = (s) => {
    const one = String(s).trim().split('\n');
    const text = one[0].length > 28 ? `${one[0].slice(0, 26)}…` : one[0];
    return one.length > 1 ? `${text} …` : text;
  };

  function gate() {
    if (over) return;
    if (predicting && !revealed) c.gate(guess.value.trim() ? '' : 'Type a guess first');
    else c.gate('');
  }
  const secondaries = () => {
    if (predicting) return c.secondary(revealed ? runBtn : skip, revealed ? reset : null);
    if (b.task === 'run') return c.secondary(over ? runBtn : null, reset);
    c.secondary(runBtn, reset, !over && hintBtn && !hinted ? hintBtn : null, !over && solBtn && (hinted || misses >= 2) ? solBtn : null, !over ? skip : null);
  };
  const finish = (label = 'Continue') => {
    over = true;
    c.gate('');
    c.primary(label, ctx.next);
    secondaries();
  };

  async function run() {
    const res = await exec(ed.value);
    if (!res) return;
    show(res);
    reset.hidden = ed.value === b.code;
    ctx.say(res.error ? 'It stopped with an error.' : 'Ran.');
    ctx.tell({ block: b.id, type: 'code', task: b.task, ran: ed.value, printed: res.out, error: res.error ?? null });
    if (b.task === 'run' && !over) {
      once(true, { said: null, truth: null });
      c.setOutcome('ran it');
      runBtn.textContent = 'Run again';
      finish();
    }
  }

  async function predict() {
    const typed = guess.value;
    const res = await exec(b.code);
    if (!res) return;
    const right = !res.error && samePrediction(typed, res.out);
    const printed = res.error ? `${res.out ? `${res.out}\n` : ''}${res.error}` : res.out;
    const [you, python] = diffRows(typed, printed);
    if (right) {
      for (const m of python.querySelectorAll('mark')) m.replaceWith(m.textContent);
      python.replaceChildren(el('mark', { className: 'ok' }, python.textContent));
      c.tell('right', 'Your prediction matched', el('div', { className: 'diff' }, el('span', { className: 'lab' }, 'Output'), python));
    } else {
      c.tell('notyet', "Not yet, and that's a useful miss", el('div', { className: 'diff' }, el('span', { className: 'lab' }, 'You'), you, el('span', { className: 'lab' }, 'Python'), python), 'Change the code and run it again to see why: Edit and run.');
    }
    revealed = true;
    guess.readOnly = true;
    ed.readOnly = false;
    ed.setAttribute('aria-label', `Python code, ${b.code.split('\n').length} lines`);
    once(right, { said: typed.trim(), truth: printed.trim() });
    c.setOutcome(right ? `you said \`${short(typed)}\` · matched` : `you said \`${short(typed)}\` · Python said \`${short(printed)}\``, right ? 'ok' : 'miss');
    ctx.tell({ block: b.id, type: 'code', task: 'predict', predicted: typed, printed: res.out, right });
    finish();
  }

  // modify or make: run theirs and the solution, and compare what they print.
  async function check() {
    const mine = await exec(ed.value);
    if (!mine) return;
    show(mine);
    const target = await exec(b.solution, { keep: true });
    if (!target) return;
    if (target.error) {
      c.tell('notyet', 'This exercise has a mistake', 'Its own solution does not run. Ask the tutor to fix it.');
      return finish();
    }
    const right = !mine.error && sameOutput(mine.out, target.out);
    once(right, { said: mine.error ? 'an error' : mine.out.trim(), truth: target.out.trim() });
    if (right) {
      c.tell('right', 'Right: it prints what was asked', b.solution ? el('details', {}, el('summary', {}, 'Compare with the worked solution'), el('pre', { className: 'code-show' }, b.solution)) : null);
      c.setOutcome(misses ? `output matched after ${misses + 1} tries` : 'output matched', misses ? 'miss' : 'ok');
      finish();
    } else {
      misses += 1;
      c.tell(
        'notyet',
        'Not yet',
        mine.error ? 'It stopped with an error (shown above).' : 'It prints something different. It should print:',
        mine.error ? null : el('pre', { className: 'code-show' }, target.out || '(nothing)'),
        misses === 1 ? (hintBtn ? 'Try once more, or take a hint.' : 'Try once more.') : solBtn ? 'The worked solution is there when you want it.' : null,
      );
      c.setOutcome(`not yet · ${misses} ${misses === 1 ? 'try' : 'tries'}`, 'miss');
      secondaries();
    }
    ctx.tell({ block: b.id, type: 'code', task: b.task, attempt: ed.value, printed: mine.out, error: mine.error ?? null, right, tries: misses + (right ? 1 : 0) });
  }

  runBtn.addEventListener('click', run);
  skip.addEventListener('click', () => {
    ctx.tell({ block: b.id, type: 'code', task: b.task, skipped: true });
    c.next();
  });
  hintBtn?.addEventListener('click', () => {
    hinted = true;
    c.tell('hint', 'Hint', b.hint);
    secondaries();
    ctx.tell({ block: b.id, type: 'code', hint: true });
  });
  solBtn?.addEventListener('click', () => {
    c.tell('hint', 'Worked solution', el('pre', { className: 'code-show' }, b.solution), 'Read it, then try writing it yourself without looking.');
    once(false, { said: null, truth: null });
    if (!misses) c.setOutcome('solution seen', 'miss');
    finish();
  });
  reset.addEventListener('click', () => {
    ed.value = b.code;
    ed.dispatchEvent(new Event('input'));
    reset.hidden = true;
    ed.focus();
  });
  reset.hidden = true;
  ed.addEventListener('input', () => (reset.hidden = ed.readOnly || ed.value === b.code));
  guess?.addEventListener('input', gate);
  guess?.addEventListener('keydown', (e) => {
    // Enter checks a one-line guess; Shift+Enter adds a line for output over several lines.
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      c.press();
    }
  });
  guess?.addEventListener('input', () => (guess.rows = Math.min(8, Math.max(1, guess.value.split('\n').length))));
  c.askText = () =>
    predicting
      ? revealed
        ? `About the code exercise "${b.prompt}": I predicted ${JSON.stringify(guess.value)} and it printed something else. Can you help me see why?`
        : `About the code exercise "${b.prompt}": `
      : `About the code exercise "${b.prompt}": here is my code:\n${ed.value}\n${out.hidden ? '' : `It printed: ${out.textContent}\n`}Can you give me a hint, without the full answer?`;

  c.setOutcome(predicting || b.task !== 'run' ? 'skipped' : 'seen', predicting || b.task !== 'run' ? 'miss' : 'ok');
  c.primary(kept, predicting ? predict : b.task === 'run' ? run : check);
  gate();
  secondaries();
}
