// A code block: Python the student reads, runs and writes, run in the page (python.js). Four tasks, after PRIMM
// (Predict, Run, Investigate, Modify, Make), which has learners read code before they write it:
//   predict  guess what the code prints, then run it to check; then it opens up to change and run again
//   run      run it and play with it
//   modify   change it to do what the prompt asks
//   make     write it from the prompt (and any start)
// Attempts are marked against real output: a prediction against what the code prints, an attempt against what the
// block's solution prints, so nothing here trusts an expected output someone wrote. A guess comes before Run, and
// help fades in as it is needed: a hint, then the worked solution after the hint or two misses.
import { CODE_ASKS, HOLDS, changedAsks, clip, closed, quoted, coded, fenced, sentences } from './asks.js';
import { holds } from './holds.js';
import { asTyped, joints, sameOutput, samePrediction } from './answers.js';
import { LIMITS } from '../lesson/check.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

// An editor: a textarea that keeps indentation (Tab indents, Shift+Tab outdents, Enter keeps the line's indent) and
// runs on Ctrl+Enter or Cmd+Enter, once however long it is held. Esc, then Tab or Shift+Tab, moves focus on as usual,
// so the keyboard can always leave it; keys names a note that says so. A phone types into it as it is (asTyped).
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta']);
function editor(code, { readOnly = false, onRun, label, keys }) {
  const ta = asTyped(el('textarea', { className: 'code-edit', value: code, readOnly, autocomplete: 'off', ariaLabel: label }));
  ta.setAttribute('wrap', 'off');
  if (keys) ta.setAttribute('aria-describedby', keys);
  const fit = () => (ta.rows = Math.min(24, Math.max(2, ta.value.split('\n').length)));
  fit();
  ta.addEventListener('input', fit);
  const changed = () => ta.dispatchEvent(new Event('input')); // setRangeText sends none
  let leaving = false; // Esc was pressed: the next Tab moves focus instead of indenting
  ta.addEventListener('blur', () => (leaving = false));
  ta.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // a key that ends a composition (an IME, some phone keyboards) only ends it
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) onRun?.();
      return;
    }
    if (e.key === 'Escape') {
      leaving = true;
      return;
    }
    if (MODIFIERS.has(e.key)) return;
    const leave = leaving;
    leaving = false;
    if (ta.readOnly || (leave && e.key === 'Tab')) return;
    const { selectionStart: a, selectionEnd: b, value } = ta;
    const lineStart = value.lastIndexOf('\n', a - 1) + 1;
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (e.shiftKey) {
        const cut = value.slice(lineStart, lineStart + 4).match(/^ {1,4}/)?.[0].length ?? 0;
        ta.setRangeText('', lineStart, lineStart + cut, 'end');
        ta.setSelectionRange(Math.max(lineStart, a - cut), Math.max(lineStart, b - cut));
      } else ta.setRangeText('    ', a, b, 'end');
      changed();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const indent = value.slice(lineStart, a).match(/^\s*/)[0] + (/:\s*$/.test(value.slice(lineStart, a)) ? '    ' : '');
      ta.setRangeText(`\n${indent}`, a, b, 'end');
      changed();
    }
  });
  return ta;
}

// Code wider than its box: a fade at the right edge while more is out of sight (on the wrap, since a textarea can't
// hold one), and a note under it. Where the bar that scrolls it takes room, that is made for it (--code-bar), or the box
// would scroll up and down as well, away from its line numbers. Checked when the box changes size (it first shows, a tab
// opens, the frame or the text size changes), when the code changes and when it scrolls.
function moreCue(box, wrap, note) {
  const check = () => {
    const wide = box.scrollWidth > box.clientWidth + 1;
    note.hidden = !wide;
    wrap.classList.toggle('more', wide && box.scrollLeft + box.clientWidth < box.scrollWidth - 1);
    wrap.style.setProperty('--code-bar', `${box.offsetHeight - box.clientHeight}px`);
  };
  box.addEventListener('scroll', check);
  box.addEventListener('input', check);
  if (typeof ResizeObserver === 'function') new ResizeObserver(check).observe(box);
}
const moreNote = () => el('p', { className: 'small-note code-more', hidden: true }, 'Scroll the code sideways to see the rest.');
// A program to read, in a block as the code to run is, beside its line numbers where it has them. The keyboard gets to it,
// to scroll it. language: null where it isn't known. The code, its block, and the note under it.
// parts: the code as it is set, where it is more than its text.
function toRead(code, { className, language = 'Python', numbers = null, parts = code }) {
  const lines = code.split('\n').length;
  const pre = el('pre', { className, tabIndex: 0, ariaLabel: `${language ? `${language} code` : 'Code'}, ${lines} line${lines === 1 ? '' : 's'}` }, parts);
  const block = el('div', { className: 'code-wrap' }, numbers, pre);
  const more = moreNote();
  moreCue(pre, block, more);
  return { pre, block, more };
}
// The numbers of its lines, to look at.
const numbersOf = (code) => el('div', { className: 'code-gutter', ariaHidden: 'true' }, ...code.split('\n').map((_, i) => el('span', { className: 'ln' }, String(i + 1))));
// One by itself: a worked solution, the program a review asks about. numbered: with the numbers of its lines, where what is
// said of it goes by them.
export function codeShown(code, language = 'Python', { numbered = false } = {}) {
  const { block, more } = toRead(code, { className: 'code-show', language, numbers: numbered ? numbersOf(code) : null });
  return el('div', {}, block, more);
}
// A program to follow line by line, beside the steps that go through it: light(lines) marks the ones a step is about. One longer
// than its box (CSS: .code-follow) scrolls there, by itself to the lines lit, so its numbers go along; where those stand too
// far apart for the box, a line under it names the ones further down.
export function codeToFollow(code, language = 'Python') {
  const numbers = numbersOf(code);
  const rows = code.split(/(?<=\n)/).map((line) => el('span', { className: 'line' }, line));
  const { pre, block, more } = toRead(code, { className: 'code-show', language, numbers, parts: el('span', { className: 'lines' }, ...rows) });
  const label = pre.ariaLabel;
  const far = el('p', { className: 'small-note code-far', hidden: true });
  const named = (lines) => `${lines.length > 1 ? 'lines' : 'line'} ${[lines.slice(0, -1).join(', '), lines.at(-1)].filter(Boolean).join(' and ')}`;
  let lit = [];
  const bring = () => {
    far.hidden = true;
    if (!lit.length || pre.scrollHeight <= pre.clientHeight) return;
    const [first, last] = [rows[lit[0] - 1], rows[lit.at(-1) - 1]].map((row) => row.getBoundingClientRect());
    const box = pre.getBoundingClientRect();
    // Both in view, in its middle; or where there is no room for that, from the first on.
    if (first.top < box.top || last.bottom > box.bottom) pre.scrollTop += first.top - box.top - Math.max(0, (box.height - (last.bottom - first.top)) / 2);
    const below = lit.filter((k) => rows[k - 1].getBoundingClientRect().bottom > box.top + pre.clientHeight + 1);
    far.hidden = !below.length;
    if (below.length) far.textContent = `Further down, ${named(below)} ${below.length > 1 ? 'are' : 'is'} marked too.`;
  };
  pre.addEventListener('scroll', () => (numbers.scrollTop = pre.scrollTop));
  if (typeof ResizeObserver === 'function') new ResizeObserver(bring).observe(pre);
  function light(lines) {
    lit = [...new Set(lines)].sort((x, y) => x - y);
    for (const list of [rows, [...numbers.children]]) list.forEach((row, i) => row.classList.toggle('on', lines.includes(i + 1)));
    pre.ariaLabel = [label, lit.length && `${named(lit)} marked`].filter(Boolean).join(', ');
    bring();
  }
  return { node: el('div', { className: 'code-follow' }, block, far), more, light };
}

// Python's error in plain words: the line it happened on (the last line of the student's own code in the traceback)
// and what it means, for the errors beginners meet most. text is null for one this does not know.
const a = (type) => `${/^[aeiou]/i.test(type) ? 'an' : 'a'} ${type}`; // an int, a list
const A = (type) => a(type).replace('a', 'A');
const PLAIN = [
  [/^NameError: name '(.+)' is not defined/, (m) => `Python doesn't know the name \`${m[1]}\`. It may be spelt differently above, or used before it is given a value.`],
  [/^UnboundLocalError: .*'(\w+)'/, (m) => `\`${m[1]}\` is changed inside the function, so Python treats it as new there, and it has no value yet at this line.`],
  [/^TypeError: can only concatenate str \(not "(\w+)"\) to str/, (m) => `You joined text and ${a(m[1])} with +. Turn the ${m[1]} into text first with str(...), or use an f-string.`],
  [/^TypeError: unsupported operand type\(s\) for (.+?): '(\w+)' and '(\w+)'/, (m) => `You used ${m[1]} on ${a(m[2])} and ${a(m[3])}, which don't go together.`],
  [/^TypeError: '(\w+)' object is not callable/, (m) => `You used ${a(m[1])} as if it were a function, with brackets after it.`],
  [/^TypeError: '(\w+)' object is not subscriptable/, (m) => `${A(m[1])} can't be read with \`[ ]\`. Only lists, strings, tuples and dictionaries can.`],
  [/^TypeError: (\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:was|were) given/, (m) => `${m[1]}() takes ${m[2]} values in its brackets, but got ${m[3]}.`],
  [/^TypeError: (\w+)\(\) missing (\d+) required positional arguments?/, (m) => `${m[1]}() needs ${m[2]} more value${m[2] === '1' ? '' : 's'} in its brackets.`],
  [/^AttributeError: 'NoneType' object has no attribute '(\w+)'/, (m) => `Something here is None, so it has no .${m[1]}. Often a method like .sort() or .append() changed a list in place and gave back None.`],
  [/^AttributeError: '(\w+)' object has no attribute '(\w+)'/, (m) => `${A(m[1])} has no .${m[2]}. Check the spelling, or what kind of value this is.`],
  [/^IndexError: (list|string|tuple) index out of range/, (m) => `You asked for a position past the end of the ${m[1]}. Positions start at 0, so the last one is len(...) - 1.`],
  [/^KeyError: (.+)/, (m) => `The dictionary has no key ${m[1]}. Check the spelling, or add the key first.`],
  [/^ZeroDivisionError/, () => 'You divided by zero.'],
  [/^ValueError: invalid literal for int\(\) with base 10: (.+)/, (m) => `int() can only turn whole-number text into a number, not ${m[1]}.`],
  [/^RecursionError/, () => 'A function called itself about 1,000 times, and Python stopped it. Either no call ever reaches a case that ends it, or there are too many calls.'],
  [/^IndentationError: expected an indented block/, () => 'A line ending in `:` needs the lines under it indented, usually by 4 spaces.'],
  [/^IndentationError: unexpected indent/, () => "This line is indented, but nothing above it opens a block. Move it back to line up with the line above."],
  [/^IndentationError: unindent does not match/, () => "This line's indent doesn't line up with any line above it."],
  [/^SyntaxError: invalid character '([‘’‚‛“”„‟])'/, (m) => `This line has a curly quote, \`${m[1]}\`, as phones and word processors type it. Python needs a straight one, \`'\` or \`"\`.`],
  [/^SyntaxError: invalid character '(.+)' \(U\+/, (m) => `Python can't read \`${m[1]}\` on this line. Phones and pasted text bring in characters like it. Type it again from the keyboard.`],
  [/^SyntaxError: invalid non-printable character/, () => "This line has a hidden character Python can't read, often from pasted text. Delete the spaces round it and type them again."],
  [/^SyntaxError: expected ':'/, () => 'A line starting with if, for, while, def or else needs a `:` at the end.'],
  [/^SyntaxError: '(.)' was never closed/, (m) => `A bracket ${m[1]} was opened and never closed.`],
  [/^SyntaxError: unterminated string literal/, () => 'A quote was opened and never closed on this line.'],
  [/^SyntaxError: invalid syntax\. Perhaps you forgot a comma/, () => 'Python expected a comma here, between two values.'],
  [/^SyntaxError: invalid syntax/, () => "Python can't read this line. Look for a missing bracket, quote, colon or comma."],
  [/^ModuleNotFoundError: No module named '(.+)'/, (m) => `The module ${m[1]} isn't available here.`],
];
export function plainError(error) {
  const lines = String(error ?? '').trimEnd().split('\n');
  const at = [...String(error ?? '').matchAll(/File "<exec>", line (\d+)/g)].at(-1);
  const last = lines.at(-1)?.trim() ?? '';
  const hit = PLAIN.find(([re]) => re.test(last));
  return { line: at ? Number(at[1]) : null, text: hit ? hit[1](last.match(hit[0])) : null };
}

// The lines of a program to read about: a column of numbers beside the code (node), lined up with its rows, each a button
// that opens its line. On touch only the ones with something to read are, and the others are labels: a row of code is low
// for a finger. There those lines have a larger button each, too, in a row under the code (notes), which opens the line and,
// pressed again, closes it.
// what() gives the lines as they are now: how many (count), those with something to read (told), and what stands out
// (marks): 'noted' has a note, 'differs' behaves differently from the Python, 'err' is where the error was.
const SAID = { noted: ', has a note', differs: ', differs from Python', err: ', the error is here' };
function codeLines({ btn, touch, mayAsk }, what, open, close) {
  const node = el('div', { className: 'code-gutter' });
  const notes = el('div', { className: 'line-notes', ariaLabel: 'Line notes' });
  notes.setAttribute('role', 'group');
  let at = null; // the line the open card is about
  const button = (b, k, mark) => {
    b.setAttribute('aria-label', `Line ${k}${SAID[mark] ?? ''}`);
    b.addEventListener('click', () => (at === k ? close() : open(k)));
    return b;
  };
  function on(k) {
    at = k;
    for (const line of node.children) line.classList.toggle('on', line.textContent === String(k));
    for (const list of [node, notes]) for (const b of list.querySelectorAll('button')) b.setAttribute('aria-expanded', String(b.textContent === String(k)));
  }
  function draw() {
    const { count, marks, told } = what();
    const number = (_, i) => {
      const k = i + 1;
      const props = { className: `ln ${marks.get(k) ?? ''}`.trim() };
      return (touch() || !mayAsk) && !told.includes(k) ? el('span', { ariaHidden: 'true', ...props }, String(k)) : button(el('button', { type: 'button', ...props }, String(k)), k, marks.get(k));
    };
    node.replaceChildren(...Array.from({ length: count }, number));
    // A group to pick from, as long as there is a line to pick.
    for (const [name, value] of [['role', 'group'], ['aria-label', 'Pick a line to read about it']]) node.querySelector('button') ? node.setAttribute(name, value) : node.removeAttribute(name);
    notes.hidden = !touch() || !told.length;
    notes.replaceChildren(el('span', { ariaHidden: 'true' }, 'Line notes'), ...told.map((k) => button(btn(String(k), 'compact'), k, marks.get(k))));
    on(at);
  }
  // The keyboard on line k's button, or on the last there is if the code no longer has line k. False where there is none: on
  // show, once the lines with a note were changed.
  function focus(k) {
    const buttons = [...(touch() ? notes : node).querySelectorAll('button')];
    const to = buttons.find((b) => b.textContent === String(k)) ?? buttons.at(-1);
    to?.focus();
    return Boolean(to);
  }
  draw();
  return { node, notes, draw, on, focus };
}

// What two lists share, in order, as pairs of places: the same start, the same end, and between them the longest run.
const MOST = 250000; // pairs compared at most: past that, all of the part that differs counts as different
function shared(x, y) {
  const pairs = [];
  let s = 0;
  while (s < x.length && s < y.length && x[s] === y[s]) pairs.push([s, s++]);
  let [m, n] = [x.length, y.length];
  while (m > s && n > s && x[m - 1] === y[n - 1]) pairs.push([--m, --n]);
  const w = n - s + 1;
  if (m === s || n === s || (m - s) * (n - s) > MOST) return pairs;
  // run[(i - s) * w + j - s]: the longest run the parts from x[i] and from y[j] on share.
  const run = new Uint32Array((m - s + 1) * w);
  const from = (i, j) => (i - s) * w + j - s;
  for (let i = m - 1; i >= s; i--) {
    for (let j = n - 1; j >= s; j--) run[from(i, j)] = x[i] === y[j] ? run[from(i + 1, j + 1)] + 1 : Math.max(run[from(i + 1, j)], run[from(i, j + 1)]);
  }
  for (let i = s, j = s; i < m && j < n; ) {
    if (x[i] === y[j]) pairs.push([i++, j++]);
    else if (run[from(i + 1, j)] >= run[from(i, j + 1)]) i++;
    else j++;
  }
  return pairs;
}

// The lines of a program that are still there once it was changed: the number each has now, by the one it had.
const moved = (before, now) => new Map(shared(before, now).map(([i, j]) => [i + 1, j + 1]));

// Your guess and what Python printed, each as runs of text with the words that differ marked. A word is a number, a
// name or one sign of punctuation. The words the two share in order (the longest such run) stay plain, so one missing
// 90 marks that 90, not every word after it, and a line too many is marked as that line. Spacing is kept, and marked
// only between two marked words; what the student put between the values to have them on one line (joints) is spacing, too.
const TOKEN = /\s+|\d+(?:\.\d+)?|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu;
export function diffWords(typed, printed) {
  const [guess, output] = [typed, printed].map((text) => String(text).trimEnd());
  const between = new Set(); // which words of a are spacing though they are signs
  const a = [];
  let from = 0;
  for (const [start, end] of joints(guess, output)) {
    a.push(...(guess.slice(from, start).match(TOKEN) ?? []));
    between.add(a.length);
    a.push(guess.slice(start, end));
    from = end;
  }
  a.push(...(guess.slice(from).match(TOKEN) ?? []));
  const b = output.match(TOKEN) ?? [];
  const space = (tokens, i) => /^\s/.test(tokens[i]) || (tokens === a && between.has(i));
  const words = (tokens) => tokens.flatMap((_, i) => (space(tokens, i) ? [] : [i]));
  const [wa, wb] = [words(a), words(b)];
  const keepA = new Set();
  const keepB = new Set();
  for (const [i, j] of shared(wa.map((k) => a[k]), wb.map((k) => b[k]))) {
    keepA.add(wa[i]);
    keepB.add(wb[j]);
  }
  // Where lines start alike, what is left over can begin inside a line: of "row 0" over "row 1", the 0 and the next
  // "row". Where the same words are there from the start of that line, they are marked there: "row 0".
  const toLines = (tokens, at, kept) => {
    const opens = (n) => n === 0 || tokens[at[n] - 1].includes('\n');
    for (let from = 0, to; from < at.length; from = to) {
      to = from + 1;
      if (kept.has(at[from])) continue;
      while (to < at.length && !kept.has(at[to])) to++;
      let back = 0;
      while (!opens(from - back) && kept.has(at[from - back - 1]) && tokens[at[from - back - 1]] === tokens[at[to - back - 1]]) back++;
      if (!opens(from - back)) continue;
      for (let k = 1; k <= back; k++) {
        kept.add(at[to - k]);
        kept.delete(at[from - k]);
      }
    }
  };
  toLines(a, wa, keepA);
  toLines(b, wb, keepB);
  const runs = (tokens, kept) => {
    const marked = (i) => i >= 0 && i < tokens.length && !space(tokens, i) && !kept.has(i);
    const out = [];
    tokens.forEach((t, i) => {
      const mark = space(tokens, i) ? marked(i - 1) && marked(i + 1) : marked(i);
      if (out.at(-1)?.mark === mark) out.at(-1).text += t;
      else out.push({ text: t, mark });
    });
    return out;
  };
  return [runs(a, keepA), runs(b, keepB)];
}
// Of two rows with more lines than most, those round the first that differs. A guess typed on fewer lines stays whole.
const linesOf = (parts) => {
  const lines = [[]];
  for (const { text, mark } of parts) {
    for (const [i, line] of text.split('\n').entries()) {
      if (i) lines.push([]);
      if (line) lines.at(-1).push({ text: line, mark });
    }
  }
  return lines;
};
export function cutTo(most, rows) {
  const all = rows.map(linesOf);
  const longest = Math.max(...all.map((lines) => lines.length));
  if (longest <= most) return rows;
  const first = Math.min(longest, ...all.map((lines) => lines.findIndex((line) => line.some((part) => part.mark))).filter((i) => i >= 0));
  const from = Math.max(0, Math.min(first - 2, longest - most));
  const more = [{ text: '…', mark: false }];
  return all.map((lines) => {
    const start = lines.length > from ? from : 0;
    const shown = [start && more, ...lines.slice(start, start + most), lines.length > start + most && more].filter(Boolean);
    return shown.flatMap((line, i) => [i && { text: '\n', mark: false }, ...line].filter(Boolean));
  });
}
// The two as rows to show, the words that differ in <mark>. most: how many lines of each at most.
export function diffRows(typed, printed, most = Infinity) {
  return cutTo(most, diffWords(typed, printed)).map((parts) => el('span', {}, ...(parts.length ? parts.map((p) => (p.mark ? el('mark', {}, p.text) : p.text)) : ['(nothing)'])));
}

// ctx: c (the cell: primary, gate, secondary, tell, clear, busy, setOutcome, asks, body), rich, own, icon, btn and tool
// (a button, and an icon as one), ready (a promise while Python loads, or null), reload(failed) (Python didn't load: a
// promise for loading it again, given the one that failed), next (the primary that moves on), run (code -> { out,
// error }; it rejects when Python can't load, or with crashed when Python breaks under the code), live() (false once the
// lesson was started over: what comes then is for nobody), record(right, detail)
// for the first try, skip({ sent }) when the student skips it, or without Python has Claude check it (sent: whether the
// chat took the message), post(content, note) (which says so), say, tell, inView(show) and showInTurn(...parts) (see
// algorithmBlock in algoview.js), askTutor(request, button) (sends the student's request to the chat in one press, so it
// is a whole question, not an opening for them to finish; what happened to it shows by the button), mayAsk (whether there
// is anyone to ask: without, no button and no word says so).
const EDIT = 'Edit and run';
const AGAIN = 'It ran again. What it printed is below.';
export function codeBlock(b, ctx) {
  const { c, rich, own, btn, tool, mayAsk } = ctx;
  // Beside a button that sends to Claude, where that is in another tab (a lesson on a page of its own).
  const leaves = () => (ctx.leaves ? [el('p', { className: 'small-note' }, ctx.leaves)] : []);
  const predicting = b.task === 'predict';
  c.body.append(el('p', { className: 'q' }, rich(b.prompt)));
  // How to leave the box and run it by the keyboard, while the box has it (CSS). It has no place on the card before.
  const keys = el('p', { className: 'code-keys', id: `${b.id}-keys`, hidden: true }, 'Esc, then Tab, leaves the code. Ctrl+Enter runs it.');
  const ed = editor(b.code, { readOnly: predicting, onRun: () => (predicting && !revealed ? c.press() : run()), label: 'Python code', keys: keys.id });
  ed.setAttribute('aria-label', `Python code, ${b.code.split('\n').length} lines${predicting ? ', read only until you have guessed' : ''}`);
  ed.addEventListener('focus', () => (keys.hidden = false), { once: true });
  const start = ed.value; // the lesson's code as the box holds it (its line ends all one kind), to tell when it was changed

  // Tap a line number: its note, and Ask about this line. On a predict block, before the guess, a note waits for it
  // (the Python's, and another language's on how it differs, which can tell what the Python prints), and Ask about
  // this line asks not to be told what the code prints.
  const notes = new Map((b.notes ?? []).map((n) => [n.line, n.text]));
  const original = start.split('\n');
  let noted = notes; // the same by the numbers their lines have now: a line that was changed has none
  let errLine = null;
  let errAt = null; // and the number of the line with the error
  const lineCard = el('div', { className: 'line-card', hidden: true });
  lineCard.setAttribute('role', 'region');
  lineCard.setAttribute('aria-label', 'About this line');
  let shownLine = null; // the open card's line: { of, k, again }, to show afresh once the guess is in: again(quiet)
  const closeCard = () => {
    lineCard.hidden = true;
    shownLine = null;
    for (const p of programs) p.on(null);
  };
  const guessing = () => predicting && !revealed;
  // A line's note, or before the guess, a line that says it waits.
  const noteOf = (text, prefix = '') => (!text ? { note: null, waits: [] } : guessing() ? { note: null, waits: [el('p', { className: 'small-note' }, 'Its note opens after your guess.')] } : { note: `${prefix}${text}`, waits: [] });
  // quiet: an update of the open card, not one the student asked for, so nothing is read out and nothing scrolls. again:
  // shows it afresh.
  function showLine(k, { lang = 'Python', text, note = null, extra = [], of, quiet = false, again }) {
    const code = String(text ?? '').trim();
    const ask = btn('Ask about this line', 'compact');
    const unguessed = guessing() ? ' I haven’t made my guess yet, so please don’t tell me what it prints. A hint first, please.' : '';
    ask.addEventListener('click', () => ctx.askTutor?.(`Can you explain line ${k} of the ${lang} code${code ? `, ${coded(clip(code, 200))}` : ''}?${unguessed}`, ask));
    const close = tool('Close', 'x');
    close.addEventListener('click', () => {
      closeCard();
      if (!of.focus(k)) c.refocus(); // back to the line's button, which opened the card
    });
    const said = note ? el('p', {}, rich(note)) : null;
    lineCard.replaceChildren(
      ...[el('p', { className: 'lc-h' }, el('span', {}, `${lang === 'Python' && !b.also?.length ? '' : `${lang} `}line ${k}`), code ? el('code', {}, code) : null, close), said, ...extra, mayAsk && el('div', { className: 'lc-acts' }, ask, ...leaves())].filter(Boolean),
    );
    lineCard.hidden = false;
    shownLine = { of, k, again };
    for (const p of programs) p.on(p === of ? k : null);
    if (quiet) return;
    ctx.inView(() => ctx.showInTurn(lineCard));
    ctx.say(`Line ${k}${said ? `. ${said.textContent}` : ''}`);
  }
  const pyMarks = () => {
    const m = new Map([...noted.keys()].map((k) => [k, 'noted']));
    if (errAt) m.set(errAt, 'err');
    return m;
  };
  const pythonLine = (k, { quiet = false } = {}) => {
    const { note, waits } = noteOf(noted.get(k));
    const extra = [...waits];
    if (k === errAt && lastPlain?.text) extra.push(el('p', {}, rich(lastPlain.text)));
    showLine(k, { text: ed.value.split('\n')[k - 1], note, extra, of: python, quiet, again: (q) => pythonLine(k, { quiet: q }) });
  };
  const lineCount = () => ed.value.split('\n').length;
  const python = codeLines(ctx, () => ({ count: lineCount(), marks: pyMarks(), told: [...noted.keys()].sort((x, y) => x - y) }), (k) => pythonLine(k), closeCard);
  const programs = [python]; // and each other language's, below
  // As the code is changed the marks go along with their lines, and so does the open card. (A line with an error keeps its mark
  // while it is mended.)
  let before = original;
  const follow = () => {
    const now = ed.value.split('\n');
    const [places, ranOn] = [moved(original, now), ran?.code.split('\n') ?? []];
    noted = new Map([...notes].flatMap(([k, text]) => (places.has(k) ? [[places.get(k), text]] : [])));
    errAt = errLine && (now.length === ranOn.length ? errLine : moved(ranOn, now).get(errLine) ?? null);
    python.draw();
    const [open, was] = [shownLine?.of === python ? shownLine.k : null, before];
    before = now;
    if (!open || now.length === was.length) return;
    const to = moved(was, now).get(open);
    if (!to) closeCard();
    else if (to !== open) pythonLine(to, { quiet: true });
  };
  ed.addEventListener('input', follow);
  ed.addEventListener('scroll', () => (python.node.scrollTop = ed.scrollTop));
  const wrap = el('div', { className: `code-wrap${predicting ? '' : ' edit'}` }, python.node, ed);

  // The same program in other languages, in tabs: shown to compare, with the lines that look alike but behave
  // differently marked. Only the Python runs.
  const more = moreNote();
  moreCue(ed, wrap, more);
  // Under the code: what there is to do with it by itself, beside how to leave it. The step's own actions are at the
  // card's foot.
  const attempt = b.task === 'modify' || b.task === 'make'; // the student's own code, to check
  const runBtn = btn(predicting ? EDIT : 'Run', attempt ? 'compact' : '');
  const reset = btn('Reset code', 'compact');
  const under = el('div', { className: 'code-acts' }, attempt ? runBtn : null, reset, keys);
  const panels = [el('div', { className: 'lang-panel' }, wrap, holds(ed, HOLDS.code), more, python.notes, under)];
  for (const a of b.also ?? []) {
    const differs = new Map((a.differs ?? []).map((d) => [d.line, d.text]));
    const lines = a.code.split('\n');
    const otherLine = (k, { quiet = false } = {}) => {
      const { note, waits } = noteOf(differs.get(k), 'Not like Python. ');
      const extra = [];
      for (const m of (a.match ?? []).filter((x) => x.line === k)) extra.push(el('p', { className: 'small-note' }, `Does the job of Python line ${m.python}, `, el('code', {}, (original[m.python - 1] ?? '').trim())));
      showLine(k, { lang: a.language, text: lines[k - 1], note, extra: [...extra, ...waits], of: other, quiet, again: (q) => otherLine(k, { quiet: q }) });
    };
    const told = [...new Set([...differs.keys(), ...(a.match ?? []).map((x) => x.line)])].sort((x, y) => x - y);
    const other = codeLines(ctx, () => ({ count: lines.length, marks: new Map([...differs.keys()].map((k) => [k, 'differs'])), told }), (k) => otherLine(k), closeCard);
    programs.push(other);
    const alt = toRead(a.code, { className: 'code-alt', language: a.language, numbers: other.node });
    alt.pre.addEventListener('scroll', () => (other.node.scrollTop = alt.pre.scrollTop));
    panels.push(el('div', { className: 'lang-panel', hidden: true }, alt.block, alt.more, el('p', { className: 'alt-note' }, `The same program in ${a.language}, to compare. Only the Python runs here.`), other.notes));
  }
  if (panels.length > 1) {
    const names = ['Python', ...b.also.map((a) => a.language)];
    const tabs = el('div', { className: 'seg-group' });
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Languages');
    const tabBtns = names.map((name, i) => {
      const t = el('button', { type: 'button', className: 'seg', id: `${b.id}-tab-${i}` }, name);
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', String(i === 0));
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', () => {
        tabBtns.forEach((x, j) => x.setAttribute('aria-selected', String(j === i)));
        panels.forEach((p, j) => (p.hidden = j !== i));
        closeCard();
        ctx.tell?.({ block: b.id, type: 'code', language: name });
      });
      return t;
    });
    tabs.append(...tabBtns);
    c.body.append(tabs);
  }
  c.body.append(...panels, lineCard);
  const errCard = el('div', { className: 'err-card wrong', hidden: true });
  let lastPlain = null;
  const out = el('pre', { className: 'code-out', hidden: true });
  const status = el('p', { className: 'status', role: 'status' });
  const guessId = `guess-${b.id}`;
  const guess = predicting ? asTyped(el('textarea', { className: 'code-guess', id: guessId, rows: 1, placeholder: 'Line by line, as Python prints it', autocomplete: 'off' })) : null;
  const guessLabel = predicting ? el('label', { className: 'field-label', htmlFor: guessId }, 'Your prediction') : null;
  // A hint comes before the guess, which there is only one of.
  const hintBtn = b.hint ? btn('Need a hint?', predicting ? 'compact' : '') : null;
  const guessActs = predicting && hintBtn ? el('div', { className: 'code-acts' }, hintBtn) : null;
  if (predicting) c.body.append(...[guessLabel, guess, holds(guess, HOLDS.guess), guessActs].filter(Boolean));
  // The guess box is as tall as what is typed in it, or as its hint while it is empty (a narrow panel at a larger text
  // size wraps the hint), up to 8 lines. Its label takes the box's width and the text size, but not its height: when the
  // label changes size, the box is fitted again.
  const growGuess = () => {
    guess.rows = 1;
    while (guess.rows < 8 && guess.scrollHeight > guess.clientHeight) guess.rows += 1;
  };
  if (predicting && typeof ResizeObserver === 'function') new ResizeObserver(growGuess).observe(guessLabel);
  // Python that didn't load (a blocked CDN, a network blip): what there is to do instead, which the main button does
  // (atFoot), and a way to try again. What the browser said is folded away.
  const instead = el('p');
  const sent = el('p', { role: 'status' }); // what happened to a message for Claude, in the place of instead
  const tryAgain = btn('Try again', 'compact');
  const why = el('p', { className: 'msg-detail' });
  const down = el(
    'div',
    { className: 'py-down', hidden: true },
    el('p', { className: 'band-h' }, "Python didn't load."),
    instead,
    sent,
    el('div', { className: 'py-down-acts' }, tryAgain, el('details', {}, el('summary', {}, 'Details'), why)),
  );
  // The output is read aloud as it comes: from a box that is there before it, since one that comes with its words is
  // often not read.
  c.body.append(status, down, el('div', { ariaLive: 'polite' }, out), errCard);
  let ran = null; // the code the output box shows the run of, and what it shows: { code, text }
  const solBtn = b.solution ? btn('Show solution') : null;
  const skip = btn('Skip'); // moves on; a skipped exercise is marked skipped, and comes back in the review
  let revealed = !predicting;
  let misses = 0;
  let hinted = false;
  let recorded = false;
  let busy = false;
  let over = false;
  let solved = false; // the attempt matched
  let broken = false; // the lesson's own solution does not run
  let predicted = null; // the prediction, once it was run: { right, said, truth }
  // The code the exercise was over with, and what it printed if it was run (text), so that how it went is said of that
  // code and no other: the lesson's own for a prediction, the attempt that matched, or the code there when the solution
  // was shown.
  let settled = null;
  let loading = false;
  let ready = null; // the load this step waits on, or waited on last
  let failed = false; // Python didn't load: nothing runs until it does
  let retried = false;
  let asked = false; // without Python, Claude was asked to check the guess or the code

  // While Python loads (it starts when the lesson opens), say so; a guess can be typed meanwhile.
  function watch(load) {
    ready = load;
    loading = true;
    status.replaceChildren(ctx.icon('busy', 'busy'), predicting && !revealed ? 'Loading Python… type your guess meanwhile.' : 'Loading Python…');
    load.then(
      () => {
        if (ready !== load) return;
        loading = false;
        if (!busy) status.replaceChildren();
        if (retried) ctx.say('Python is ready.');
      },
      (err) => {
        if (ready === load) fail(err);
      },
    );
  }
  function fail(err) {
    if (failed) return; // a run and the load it waited on fail together
    loading = false;
    failed = true;
    status.replaceChildren();
    why.textContent = err?.message ?? String(err);
    sent.textContent = '';
    // Once Claude was asked, or the step is over, there is nothing left to check.
    instead.textContent = over || asked ? '' : b.task === 'run' || !mayAsk ? 'Read the code, then go on.' : `Claude can check your answer${ctx.leaves ? ', in a new tab' : ' in the chat'}.`;
    down.hidden = false;
    const pressed = document.activeElement === runBtn; // it goes while Python is not there
    atFoot();
    const shows = down.getClientRects().length > 0; // not on another card
    if (shows) ctx.say(`${down.firstChild.textContent} ${instead.textContent}`.trim());
    // From Try again or Run, the keyboard goes to Try again, unless the student is typing meanwhile, here or outside this page.
    const goes = document.hasFocus() && (pressed || (retried && ![guess, ed].includes(document.activeElement)));
    if (goes) tryAgain.focus({ preventScroll: true });
    // A run or a check that waited for Python ends with this: what to do instead, in view with the button for it.
    if (shows && (busy || goes)) ctx.inView(() => ctx.showInTurn(down, c.acts));
  }
  if (ctx.ready) watch(ctx.ready);

  // What a run of code printed, in the output box: not where the same stands under the verdict on the guess (told).
  const printedBy = (res) => (res.out || '') + (res.error ? `${res.out ? '\n' : ''}${res.error}` : '');
  const show = (res, code, told = false) => {
    const text = printedBy(res) || '(it printed nothing)';
    out.hidden = told;
    out.classList.toggle('has-error', Boolean(res.error));
    out.textContent = told ? '' : text;
    ran = { code, text };
    if (told) status.textContent = AGAIN;
    // The error in plain words, and its line marked.
    lastPlain = res.error && !res.timedOut ? plainError(res.error) : null;
    errLine = lastPlain?.line && lastPlain.line <= code.split('\n').length ? lastPlain.line : null;
    follow();
    errCard.hidden = !lastPlain?.text;
    if (lastPlain?.text) {
      const ask = btn(errLine ? 'Ask about this line' : 'Ask about this error', 'compact');
      ask.addEventListener('click', () => ctx.askTutor?.(`My code stopped with an error${errLine ? ` on line ${errLine}, ${coded(clip(code.split('\n')[errLine - 1] ?? '', 200))}` : ''}. Python says ${coded(clip(res.error.trim().split('\n').at(-1), 300))}. Can you help me see why? A hint first, please.`, ask));
      errCard.replaceChildren(el('p', { className: 'band-h' }, errLine ? `What went wrong on line ${errLine}` : 'What went wrong'), el('p', {}, rich(lastPlain.text)), ...(mayAsk ? [el('div', { className: 'lc-acts' }, ask, ...leaves())] : []));
    }
  };
  // Runs code. keep: a run of the page's own (the lesson's solution, to compare with), after the student's: what theirs
  // printed stays, and nothing says it runs.
  async function exec(code, { keep = false } = {}) {
    if (busy) return null;
    if (failed) {
      ctx.say("Python isn't loaded");
      tryAgain.focus();
      return null;
    }
    busy = true;
    c.busy(true);
    if (!keep) {
      out.hidden = true;
      status.replaceChildren(ctx.icon('busy', 'busy'), loading ? 'Loading Python, then running…' : 'Running…');
    }
    try {
      if (loading) await ready; // it ends with the load it waits on
      const res = await ctx.run(code);
      if (!ctx.live()) return null; // the lesson was started over meanwhile
      status.replaceChildren();
      return res;
    } catch (err) {
      if (!ctx.live()) return null;
      // Python stopped under the code (it was not the code's doing): say so, mark nothing, and let it run again.
      if (err.crashed) {
        status.replaceChildren(err.message); // the status line is read out as it changes
        return null;
      }
      fail(err); // otherwise run rejects only when Python can't load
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
    return text ? `\`${text}${one.length > 1 ? ' …' : ''}\`` : 'nothing';
  };

  // The main button while the step is still to do: its own check, or without Python the same check by Claude in the chat,
  // and once Claude was asked (or there is nothing to check, or nobody to ask) the way on. A guess comes before a check.
  const goesOn = () => failed && (asked || b.task === 'run');
  const gate = () => !over && !(failed && !mayAsk) && !goesOn() && c.gate(predicting && !guess.value.trim() ? 'Type a guess first' : '');
  function atFoot() {
    if (over) return secondaries();
    if (goesOn()) c.primary('Continue', ctx.next);
    else if (failed && !mayAsk) c.primary('Continue', () => (unchecked(false), c.next()));
    else if (failed) c.primary('Check without running', checkInChat);
    else if (predicting) c.primary('Run to check', predict);
    else if (b.task === 'run') c.primary('Run', run);
    else c.primary('Check', check);
    gate();
    secondaries();
  }
  // Beside the main button, one more at a time: Skip before a check, then a hint, then the worked solution; and to run
  // code that was there to read, once it has been run. No button to run anything while Python is not there.
  const secondaries = () => {
    runBtn.hidden = failed;
    if (failed && (over || !mayAsk || goesOn())) return c.secondary();
    if (predicting) return c.secondary(revealed ? runBtn : skip);
    if (b.task === 'run') return c.secondary(over ? runBtn : null);
    c.secondary(over ? null : misses && hintBtn && !hinted ? hintBtn : solBtn && (hinted || misses >= 2) ? solBtn : skip);
  };
  const finish = (label = 'Continue') => {
    over = true;
    c.gate('');
    c.primary(label, ctx.next);
    secondaries();
  };

  // What was said of the guess is about the lesson's own program. Once another has run, that one's output stands there, so it
  // goes into a fold that says what it is about, and comes out again with the lesson's program.
  let aside = null;
  function setAside(on) {
    if (!predicted || on === Boolean(aside)) return;
    guessLabel.hidden = guess.hidden = on;
    if (on) {
      aside = el('details', { className: 'set-aside' }, el('summary', {}, 'Your guess, for the code as it was'), ...c.band.childNodes);
      return c.band.append(aside);
    }
    aside.firstChild.remove();
    aside.replaceWith(...aside.childNodes);
    aside = null;
  }
  // The code to change, with the cursor at its end; from then on the button beside the main one runs it.
  const mayRun = () => (runBtn.textContent = 'Run');
  function edit() {
    mayRun();
    ed.focus();
    const end = ed.value.trimEnd().length;
    ed.setSelectionRange(end, end);
  }

  async function run() {
    const code = ed.value;
    const res = await exec(code);
    if (!res) return;
    setAside(code !== start);
    const told = code === start && predicted?.truth === printedBy(res).trim();
    show(res, code, told);
    reset.hidden = ed.value === b.code;
    if (!told) ctx.say(res.error ? 'It stopped with an error.' : 'Ran.');
    ctx.tell({ block: b.id, type: 'code', task: b.task, ran: code, printed: res.out, error: res.error ?? null });
    if (b.task === 'run' && !over) {
      once(true, { said: null, truth: null });
      c.setOutcome('ran it');
      runBtn.textContent = 'Run again';
      finish();
    }
    // What it printed comes into view with the main button, and what went wrong under it.
    ctx.inView(() => (told ? ctx.showInTurn(c.acts, c.band, status) : ctx.showInTurn(c.acts, out, errCard)));
  }

  // Why the code prints what it does: the lesson's reason, then the notes on its lines, a line each, in line order. A lesson with
  // no such reason has only the notes to say why: the first of them asks it (why).
  const because = () => (b.because ? c.reason(b.because, { lead: 'Why?' }) : null);
  const noteLines = (why) => [...notes].sort(([x], [y]) => x - y).map(([k, text], i) => el('p', {}, el('b', {}, `${why && !i ? 'Why? ' : ''}Line ${k}. `), own(text)));

  async function predict() {
    const typed = guess.value;
    const res = await exec(b.code);
    if (!res) return;
    const right = !res.error && samePrediction(typed, res.out);
    const printed = printedBy(res);
    const [you, python] = diffRows(typed, printed);
    const lines = noteLines(!right && !b.because);
    if (guessActs) guessActs.hidden = true;
    c.clear(); // the hint was for the guess
    if (right) {
      for (const m of python.querySelectorAll('mark')) m.replaceWith(m.textContent);
      python.replaceChildren(el('mark', { className: 'ok' }, python.textContent));
      // Right: the reason, and the notes on the lines to check the thinking against, folded.
      c.tell('right', 'Correct', el('div', { className: 'diff' }, el('span', { className: 'lab' }, 'Output'), python), because(), lines.length ? el('details', {}, el('summary', {}, b.because ? 'What its lines do' : 'Why it prints this'), ...lines) : null);
    } else {
      c.tell('wrong', 'Not quite', el('div', { className: 'diff' }, el('span', { className: 'lab' }, 'You'), you, el('span', { className: 'lab' }, 'Python'), python), because(), ...lines, c.reason('', { back: ctx.comesBack }));
    }
    revealed = true;
    // A line card open since before the guess now shows the line's note, in any language. After a wrong guess the notes of
    // the Python's lines are all in the comment, so its card goes rather than say one of them again.
    if (!right && lines.length && !panels[0].hidden) closeCard();
    else shownLine?.again(true);
    const typing = document.activeElement === guess;
    guess.readOnly = true;
    ed.readOnly = false;
    wrap.classList.add('edit');
    ed.setAttribute('aria-label', `Python code, ${b.code.split('\n').length} lines`);
    predicted = { right, said: typed.trim(), truth: printed.trim() };
    settled = { code: start };
    once(right, predicted);
    c.setOutcome(right ? `you said ${short(typed)} · matched` : `you said ${short(typed)} · Python said ${short(printed)}`, right ? 'ok' : 'miss');
    ctx.tell({ block: b.id, type: 'code', task: 'predict', predicted: typed, printed: res.out, right });
    finish();
    if (typing) guess.blur(); // sent by the keyboard, which goes on to the main button
    c.refocus();
  }

  // modify or make: run theirs and the solution, and compare what they print. The code as they got it is no try yet: it runs,
  // as the exercise may ask them to do first, and a note says that it is still to change.
  const asGiven = (says) => {
    for (const note of c.band.querySelectorAll(':scope > .note')) note.remove();
    c.band.hidden = !c.band.childElementCount;
    if (says) c.tell('note', 'Nothing changed yet', says);
  };
  async function check() {
    const code = ed.value;
    const mine = await exec(code);
    if (!mine) return;
    show(mine, code);
    asGiven();
    const target = await exec(b.solution, { keep: true });
    if (!target) return;
    if (target.error) {
      broken = true;
      c.tell('note', 'This exercise has a mistake', `Its own solution does not run.${mayAsk ? ' Ask Claude to fix it.' : ''}`);
      return finish();
    }
    const right = !mine.error && sameOutput(mine.out, target.out);
    if (!right && code === start) {
      asGiven('It ran as you got it. Change the code, then check it again.');
      return ctx.tell({ block: b.id, type: 'code', task: b.task, ran: code, printed: mine.out, error: mine.error ?? null });
    }
    once(right, { said: mine.out.trim(), truth: target.out.trim(), stopped: mine.timedOut ? 'time' : mine.error ? 'error' : null });
    if (right) {
      solved = true;
      settled = ran; // the attempt, which the student may have changed while it was checked
      c.tell('right', 'Correct', b.solution ? el('details', {}, el('summary', {}, 'Compare with the worked solution'), codeShown(b.solution)) : null);
      c.setOutcome(misses ? `output matched after ${misses + 1} tries` : 'output matched', misses ? 'miss' : 'ok');
      finish();
    } else {
      misses += 1;
      c.tell(
        'wrong',
        'Not quite',
        mine.error ? 'It stopped with an error (shown above).' : 'It prints something different. It should print this.',
        mine.error ? null : el('div', { className: 'code-wrap' }, el('pre', { className: 'code-target' }, target.out || '(nothing)')),
        misses === 1 || (hintBtn && !hinted) ? c.reason(hintBtn && !hinted ? 'Try once more, or take a hint.' : 'Try once more.', { back: misses === 1 && ctx.comesBack }) : solBtn ? 'The worked solution is there when you want it.' : null,
      );
      c.setOutcome(`not yet · ${misses} ${misses === 1 ? 'try' : 'tries'}`, 'miss');
      secondaries();
    }
    ctx.tell({ block: b.id, type: 'code', task: b.task, attempt: code, printed: mine.out, error: mine.error ?? null, right, tries: misses + (right ? 1 : 0) });
  }

  // predict, modify or make without Python: the lesson's code and what the student wrote go to Claude, each in a fence
  // nothing in it can close and held to the size its box takes, so the message stays as Claude takes one. The page does
  // not hear what Claude makes of it: the step is marked not sure, and comes back in the review as a skipped one does.
  // Where the chat did not take the message, its text is there to copy, and the step says it was not checked.
  async function checkInChat() {
    const text = predicting
      ? `Python didn't load in the lesson, so I can't run this code. Can you check my guess at what it prints?\n${fenced(b.code, LIMITS.code, 'python')}\nThis is my guess at what it prints.${fenced(guess.value, HOLDS.guess)}`
      : `Python didn't load in the lesson, so I can't run my code. The task is ${closed(quoted(b.prompt))}\nCan you check whether my code does it?\n${fenced(ed.value, HOLDS.code, 'python')}`;
    const took = await ctx.post([{ type: 'text', text }], sent);
    if (took === null || !ctx.live()) return; // another message is still on its way
    unchecked(took);
  }
  // On without a check of its own (took: whether it went to Claude).
  function unchecked(took) {
    asked = true;
    if (guessActs) guessActs.hidden = true;
    instead.textContent = '';
    ctx.skip?.({ sent: took });
    c.setOutcome(took ? 'sent to Claude to check' : 'not checked', 'unsure');
    ctx.tell({ block: b.id, type: 'code', task: b.task, sentToCheck: took });
    atFoot();
  }

  // Python is there after all (another code step loaded it again).
  c.pythonUp = () => {
    if (!failed) return;
    const held = down.contains(document.activeElement);
    failed = false;
    down.hidden = true;
    atFoot();
    if (held) c.refocus();
  };
  tryAgain.addEventListener('click', () => {
    retried = true;
    failed = false;
    down.hidden = true;
    watch(ctx.reload(ready));
    atFoot();
    c.refocus(); // Try again goes with its message: the keyboard goes on to the main button
  });
  runBtn.addEventListener('click', () => (runBtn.textContent === EDIT ? edit() : run()));
  if (predicting) ed.addEventListener('input', mayRun);
  ed.addEventListener('input', () => status.textContent === AGAIN && status.replaceChildren());
  skip.addEventListener('click', () => {
    ctx.skip?.();
    c.setOutcome('skipped', 'unsure');
    ctx.tell({ block: b.id, type: 'code', task: b.task, skipped: true });
    c.next();
  });
  hintBtn?.addEventListener('click', () => {
    hinted = true;
    c.tell('hint', 'Hint', b.hint);
    if (guessActs) {
      guessActs.hidden = true;
      c.refocus();
    }
    secondaries();
    ctx.tell({ block: b.id, type: 'code', hint: true });
  });
  solBtn?.addEventListener('click', () => {
    c.tell('solution', 'Worked solution', codeShown(b.solution), 'Read it, then write it yourself without looking.');
    once(false, { said: null, truth: null });
    if (!misses) c.setOutcome('solution seen', 'miss');
    settled = ran?.code === ed.value ? ran : { code: ed.value };
    finish();
  });
  reset.addEventListener('click', () => {
    ed.value = b.code;
    // The error of the code that has gone goes with it, and so does what it printed, unless a verdict speaks of that.
    if (ran && ran.code !== start) {
      errLine = null;
      if (!attempt) out.hidden = errCard.hidden = true;
    }
    ed.dispatchEvent(new Event('input'));
    closeCard();
    setAside(false);
    reset.hidden = true;
    ed.focus();
  });
  reset.hidden = true;
  ed.addEventListener('input', () => (reset.hidden = ed.readOnly || ed.value === b.code));
  guess?.addEventListener('input', gate);
  guess?.addEventListener('input', growGuess);
  // What Ask offers: about the exercise and the student's prediction or code, by how far they are with it. While an
  // answer is still to give (the prediction not run; the attempt not matched, nor the solution shown), a hint comes
  // first and the lesson's own questions wait. The code goes as it is on screen, with what it printed when it was last
  // run, or that it was changed or reset since. Once the exercise is over, the message says how it went; code changed
  // after that is the student's to play with, and the message says so rather than calling it right.
  c.asks = () => {
    const what = `The code exercise is ${closed(quoted(b.prompt))}`;
    // Once the exercise is over, an emptied box leaves the code it was over with to ask about.
    const now = settled && !ed.value.trim() ? settled.code : ed.value;
    const here = (whose) => `Here is ${whose}.${fenced(now, LIMITS.code, 'python')}`;
    const printed = [ran, settled].find((run) => run?.code === now)?.text; // what it printed, if it was run as it is now
    const did = now === start ? 'reset' : 'changed';
    const lastRun = printed !== undefined ? `It printed this.${fenced(printed, 600)}` : ran || settled ? `I haven’t run it since I ${did} it.` : '';
    if (b.task === 'run') return { about: sentences(what, here(now === start ? 'the code' : 'my code'), lastRun), list: CODE_ASKS.play };
    if (broken) return { about: sentences(what, here('my code'), lastRun, 'The lesson’s own solution does not run.'), list: CODE_ASKS.broken };
    if (!over) {
      if (predicting) return { about: sentences(what, here('the code'), 'I haven’t run it yet.'), list: CODE_ASKS.guess, sealed: true };
      return { about: sentences(what, here('my code'), lastRun), list: CODE_ASKS.open, sealed: true };
    }
    const shown = !predicting && !solved; // the worked solution was shown
    // Changed since. Under the worked solution it is the student's own go at it, as the card asks; with the lesson's
    // code put back to start from, there is no go of theirs yet, and the solution is still what there is to ask about.
    if (now !== settled.code && !(shown && now === start)) {
      const how = predicting
        ? `My prediction for the lesson’s code was ${predicted.right ? 'right' : 'wrong'}. Then I changed the code.`
        : shown
          ? 'I’ve seen the worked solution. Then I changed my code.'
          : `My code was right. Then I ${did} it.`;
      return { about: sentences(what, how, here('my code now'), lastRun), list: changedAsks(printed !== undefined, shown) };
    }
    if (predicting) {
      const truth = fenced(predicted.truth, 600);
      return { about: sentences(what, here('the code'), predicted.right ? `I predicted what it printed.${truth}` : `I predicted this.${fenced(predicted.said, 400)}It printed this.${truth}`), list: CODE_ASKS.ran };
    }
    return { about: sentences(what, here('my code'), lastRun, shown ? 'I’ve seen the worked solution.' : 'It was right.'), list: shown ? CODE_ASKS.shown : CODE_ASKS.right };
  };

  // Which lines are buttons is another matter on touch: drawn again when that changes.
  let touch = ctx.touch();
  c.seat = () => {
    if (touch === ctx.touch()) return;
    touch = ctx.touch();
    for (const p of programs) p.draw();
  };
  c.setOutcome('not tried', 'todo');
  atFoot();
}
