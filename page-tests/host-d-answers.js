// A question and what it says back, measured against docs/design/system.md (section 4: Answer options, How sure, The
// comment, Ask's list, The review card): every kind of question in every state a student meets, on a phone, in Claude's
// side panel, in a chat and in full screen, in Claude's dark and light looks. What the numbers cannot say, the
// pictures show: SHOTS=<a folder> saves a sheet of the states in each look and in greys, the missed question and
// Ask's list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost, until, now, primary, press, label, goTo, blockOf, steady, fitted, claude, CHATS, paintChat, show, lowContrast, checkAs, SHOTS, snap, saveSheet } from './harness.js';
import { LIMITS } from '../src/lesson/check.js';

useHost(['quicksort', 'balisong-y2k']);

// A lesson in Claude's chat, or in full screen, at this width, on a screen of this height: { tab, frame, seen … }. Under
// 600px it is a phone's, touched. Closed after use.
async function lessonIn({ theme = 'dark', width = 717, height = 1000, full = false, touch = width < 600, example = 'quicksort', lesson }, use) {
  const host = await openHost(
    { updateModelContext: { text: {} }, message: { text: {} } },
    { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) },
    { width, touch },
  );
  host.tab.setDefaultTimeout(10000);
  try {
    await host.tab.setViewportSize({ width: full ? width : 800, height });
    await paintChat(host.tab, theme);
    await show(host, { example, lesson });
    if (full) {
      await host.frame.locator('#full-btn').click();
      await until(() => host.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    }
    await use(host);
    assert.deepEqual(host.seen.errors, []);
  } finally {
    await host.tab.close();
  }
}

// On the open question: its k-th option, and the button of this name beside the main one.
const option = (frame, k) => now(frame).locator('.opt').nth(k);
const beside = (frame, name) => now(frame).locator('.acts .sec').getByRole('button', { name, exact: true });

// ---- The open question, as it is drawn ----------------------------------------------------------------------------------
// In the page: rows, each row of its answers in words: the letter or number in its ring ("filled" once it is picked) or
// "field" for a box to type in, the mark, the rule at the row's side, and what its words say; comments, the word at the
// head of each and its colour; sure, the segments of How sure, the picked one in brackets; and off, what is not where
// the system puts it, not its size, or not its colour, a line each. least: the smallest a control may be; k: how many
// times Normal the text is.
function drawn({ phone, least, k: scale = 1 }) {
  const card = document.querySelector('.step[data-state="now"] .cell');
  const box = (e) => e.getBoundingClientRect();
  const shown = (e) => Boolean(e?.checkVisibility({ visibilityProperty: true }) && box(e).width > 1);
  const middle = (r) => r.top + r.height / 2;
  // Colours, by the system's names for them.
  const probe = document.body.appendChild(document.createElement('i'));
  const names = new Map(['text', 'text-2', 'control', 'hair', 'right', 'wrong', 'unsure', 'help', 'on-mark'].map((name) => {
    probe.style.color = `var(--ds-${name})`;
    return [getComputedStyle(probe).color, name];
  }));
  probe.remove();
  const named = (colour) => names.get(colour) ?? (/, 0\)$/.test(colour) ? 'none' : colour);
  const line = (style, side) => (parseFloat(style[`border${side}Width`]) ? `${style[`border${side}Width`]} ${named(style[`border${side}Color`])}` : 'none');

  const off = [];
  const is = (what, seen, wanted) => (typeof wanted === 'number' ? Math.abs(seen - wanted) <= 1 : seen === wanted) || off.push(`${what}: ${typeof seen === 'number' ? Math.round(seen * 10) / 10 : seen}, not ${wanted}`);
  // The card's text runs from left to right; its rows and its rules reach 12px past it.
  const edge = parseFloat(getComputedStyle(card).borderLeftWidth) + parseFloat(getComputedStyle(card).paddingLeft);
  const [left, right] = [box(card).left + edge, box(card).right - edge];
  // The answers' own edge: the card's, or their column's where they stand beside a drawing.
  const column = [...card.querySelectorAll('.with-look > *')].map(box);
  const start = column.length && column[1].left >= column[0].right ? column[1].left : left;
  // The lines of the words in node, which are all it holds.
  const lines = (node) => {
    const words = document.createRange();
    words.selectNodeContents(node);
    return [...words.getClientRects()].filter((r) => r.width > 1);
  };
  const firstLine = (node) => lines(node)[0] ?? new DOMRect(); // no words, no place: nothing is level with it
  // How long these words are on one line, in this part's font.
  const pen = document.createElement('canvas').getContext('2d');
  const long = (words, part) => {
    pen.font = getComputedStyle(part).font;
    return pen.measureText(words).width;
  };

  // What is typed shows whole, beside its mark once it has one, unless its box is full, which a note under it says. The
  // box is as wide as its row lets it, from 600px half the measure at most. A number's unit stands after the box where that
  // leaves it room for ten digits and the mark, on a line under it where it would have less than eight: all of it in its
  // row, and no word broken that fits on a line.
  const typedWhole = (row, field, what) => {
    const style = getComputedStyle(field);
    const sides = ['borderLeftWidth', 'paddingLeft', 'paddingRight', 'borderRightWidth'].reduce((sum, side) => sum + parseFloat(style[side]), 0);
    const note = row.nextElementSibling;
    if (shown(note)) is(`the note under ${what}`, box(note).top - box(row).bottom, 8);
    else if (long(field.value, field) > box(field).width - sides) off.push(`"${field.value}" is cut in the box of ${what}`);
    const unit = row.querySelector('.unit');
    const after = Boolean(unit) && box(unit).top < box(field).bottom; // the unit is after its box, not under it
    const beside = unit && right - left - 8 - long(unit.textContent, unit); // the room for a box with the unit after it
    is(`the box of ${what}, across`, box(field).width, Math.min(after ? beside : right - left, phone ? Infinity : 17 * parseFloat(style.fontSize)));
    if (!unit) return;
    const about = `the unit "${unit.textContent}"`;
    // How many digits a box this wide has room for beside the mark: its edges, its padding and the mark take 54px.
    const digits = (width) => Math.round(((width - 54) / long('0', field)) * 10) / 10;
    if (after) {
      is(`${about}, from its box`, box(unit).left - box(field).right, 8);
      is(`${about}, level with its box`, middle(box(unit)), middle(box(field)));
      if (digits(box(field).width) < 8) off.push(`${about} leaves its box room for ${digits(box(field).width)} digits, not 8`);
    } else {
      is(`${about}, under its box`, box(unit).top - box(field).bottom, 8);
      is(`${about}, from the text's edge`, box(unit).left, left);
      if (digits(beside) > 10) off.push(`${about} is under its box, which would have room for ${digits(beside)} digits beside it`);
    }
    if (lines(unit).some((r) => r.right > right + 1) || box(unit).bottom > box(row).bottom + 1) off.push(`${about} runs out of its row`);
    const word = document.createRange();
    for (const { 0: letters, index } of unit.textContent.matchAll(/\S+/g)) {
      word.setStart(unit.firstChild, index);
      word.setEnd(unit.firstChild, index + letters.length);
      if (new Set([...word.getClientRects()].map((r) => r.top)).size > 1 && long(letters, unit) <= right - left) off.push(`${about} has a word broken: "${letters}"`);
    }
  };

  // An eyebrow's icon stands beside its words, level with the first line, however many they take.
  for (const sign of [...card.querySelectorAll('.eyebrow > .ic')].filter(shown)) {
    is('the eyebrow’s icon, level with its first line', middle(box(sign)), middle(firstLine(sign.nextSibling)));
    for (const [k, words] of lines(sign.nextSibling).entries()) is(`line ${k + 1} of the eyebrow, from its icon`, words.left - box(sign).right, 8);
  }

  // The answers.
  const signs = {};
  const markOf = (disc) => {
    const kind = named(getComputedStyle(disc).backgroundColor);
    signs[kind] = disc.querySelector('svg').innerHTML;
    is(`the ${kind} mark`, [box(disc).width, box(disc).height].join('x'), '24x24');
    is(`the sign of the ${kind} mark`, named(getComputedStyle(disc).color), 'on-mark');
    return { right: '✓', wrong: '✗', unsure: '?' }[kind] ?? kind;
  };
  const list = card.querySelector('.answers');
  if (list) {
    is('over the answers', box(list).top - box(list.previousElementSibling).bottom, 16);
    is('the line over the answers', line(getComputedStyle(list), 'Top'), '1px hair');
  }
  const rows = [...card.querySelectorAll('.answers > *, .typed')].map((row, k) => {
    const what = `row ${k + 1}`;
    const [style, side] = [getComputedStyle(row), getComputedStyle(row, '::before')];
    const [key, disc, tag, field] = ['.key', '.disc', '.tag', 'select:not([hidden]), input.answer'].map((part) => row.querySelector(part));
    // What stands after its ring, if not a field: a part's name as text, or the option's or the item's words.
    const name = field ? null : row.querySelector('.name');
    const words = field ? null : name ?? row.querySelector('.key + span');
    is(`${what}, from the text's edge`, start - box(row).left, 12);
    is(`${what}, past the text's end`, box(row).right - right, 12);
    // The last row leaves it to the foot's line, 16px on, while nothing stands between them.
    const ends = list && row === list.lastElementChild && ![...card.querySelectorAll('.comment, .foot > *')].some(shown);
    if (list) is(`the line under ${what}`, line(style, 'Bottom'), ends ? '1px none' : '1px hair');
    is(`the sides of ${what}`, `${line(style, 'Left')}, ${line(style, 'Right')}, ${named(style.backgroundColor)}`, 'none, none, none');
    if (box(row).height < 44) off.push(`${what} is ${box(row).height}px tall`);
    const said = [];
    if (key) {
      const ring = getComputedStyle(key);
      const marked = key.contains(disc);
      const filled = named(ring.backgroundColor) === 'text';
      said.push(marked ? markOf(disc) : `${key.textContent}${filled ? ' filled' : ''}${name ? ` “${name.textContent}”` : ''}`);
      if (marked) is(`behind the mark of ${what}`, `${line(ring, 'Left')}, ${named(ring.backgroundColor)}`, 'none, none');
      else is(`the ring of ${what}`, `${line(ring, 'Left')}, ${named(ring.color)}`, filled ? '1px text, on-mark' : '1px control, text-2');
      is(`the ring of ${what}, across`, box(key).width, /^\d/.test(key.textContent) ? 24 * scale : 24); // a number's grows with the text
      is(`the ring of ${what}, from the text's edge`, box(key).left, start);
      is(`the ring of ${what}, level with its words`, middle(box(key)), middle(field ? box(field) : firstLine(words)));
      is(`the words of ${what}, from their ring`, box(field ?? words).left - box(key).right, 12);
    } else said.push('field');
    if (disc && !key?.contains(disc)) {
      said[0] += ` ${markOf(disc)}`;
      is(`the mark of ${what}, level with its answer`, middle(box(disc)), middle(field ? box(field) : firstLine(words)));
    }
    if (side.content !== 'none') {
      const [width, colour] = line(side, 'Left').split(' ');
      said.push(`${colour} rule`);
      is(`the rule of ${what}`, `${width}, ${side.left}, ${side.top}`, '3px, 0px, 0px');
      is(`the rule of ${what}, down`, parseFloat(side.height), row.clientHeight);
    }
    if (words && getComputedStyle(words).textDecorationLine === 'line-through') {
      said.push('struck out');
      is(`the words of ${what}`, named(getComputedStyle(words).color), 'text-2');
    }
    if (shown(tag) && tag.innerText) said.push(tag.innerText.trim());
    // As tall as a line of the text, its padding and its edges; the browser gives a list's line no more than its letters take.
    const tall = Math.max(44, 26 * scale + 18);
    if (field) is(`the box of ${what}, down`, box(field).height, field.matches('select') ? Math.min(tall, Math.max(44, box(field).height)) : tall);
    if (field?.matches('select')) is(`the tooltip of ${what}`, field.title, field.value); // a list may have no room for all of a name
    if (words && (words.scrollWidth > words.clientWidth || box(words).bottom > box(row).bottom)) off.push(`the words of ${what} run out of it`);
    if (field?.matches('input')) typedWhole(row, field, what);
    return said.join(', ');
  });

  // The comments, straight under the body.
  let above = box(card.querySelector('.body').querySelector('.answers, .typed')).bottom;
  const comments = [...card.querySelectorAll('.comment')].filter(shown).map((comment, k) => {
    const head = comment.querySelector('.band-h');
    const [colour, mark, rest] = [named(getComputedStyle(head).color), head.firstElementChild, [...comment.children].filter(shown)];
    const what = `"${head.textContent}"`;
    is(`over ${what}`, box(comment).top - above, k ? 12 : 16);
    above = box(comment).bottom;
    is(`the rule of ${what}`, line(getComputedStyle(comment), 'Left'), `3px ${colour}`);
    is(`the rule of ${what}, from the text's edge`, left - box(comment).left, 12);
    is(`the mark of ${what}`, `${box(mark).width}x${box(mark).height}`, '24x24');
    is(`the mark of ${what}, from the text's edge`, box(mark).left, left);
    is(`the mark of ${what}, level with it`, middle(box(mark)), middle(firstLine(head.lastChild)));
    if (mark.matches('.disc')) is(`the mark of ${what} is its colour`, named(getComputedStyle(mark).backgroundColor), colour);
    for (const [j, part] of rest.entries()) {
      if (box(part).right > right + 1) off.push(`${what} runs past the text's end`);
      if (j) is(`line ${j + 1} of ${what}, under the last`, box(part).top - box(rest[j - 1]).bottom, 4);
    }
    // Where it says it comes back, that is the last thing it says.
    const said = [...comment.querySelectorAll(':scope > p')].map((p) => p.innerText.trim()).join(' ');
    if (/comes back at the end\.(?!$)/.test(said)) off.push(`${what} goes on after "This … comes back at the end."`);
    return `${head.textContent} (${colour})`;
  });
  if ((card.innerText.match(/Not quite/g) ?? []).length > 1) off.push('"Not quite" is there twice');

  // The foot: How sure at the text's edge, beside the main button, or on a phone in a row of its own over it.
  const [acts, main] = [card.querySelector('.acts'), card.querySelector('[data-primary]')];
  const group = acts.querySelector('.sure');
  let sure = null;
  if (shown(group)) {
    const segments = [...group.querySelectorAll('.seg')];
    sure = segments.map((s) => (s.querySelector('input').checked ? `[${s.textContent}]` : s.textContent)).join(' ');
    const all = box(group.querySelector('.seg-group'));
    is('How sure, from the text’s edge', box(group).left, left);
    is('its segments, down', all.height, least);
    if (phone) {
      is('its segments, to the text’s end', all.right, right);
      is('the main button under them', box(main).top - all.bottom, 8);
    } else is('its segments, level with the main button', middle(all), middle(box(main)));
  }
  is('the main button, at the text’s end', box(main).right, right);
  if (acts.querySelectorAll('.btn').length > 2) off.push('more than two buttons at the foot');

  // Every control in it can be hit, by a finger on a phone. The radios are inside the rows and segments that are pressed.
  for (const control of card.querySelectorAll('button, summary, select, textarea, input.answer, .opt, .seg')) {
    if (!shown(control)) continue;
    const { width, height } = box(control);
    if (width < least - 0.5 || height < least - 0.5) off.push(`"${(control.textContent || control.getAttribute('aria-label') || control.className).trim().slice(0, 30)}" is ${Math.round(width)}x${Math.round(height)}px to press`);
  }
  return { rows, comments, sure, signs, off };
}

// ---- Every kind of question, every way it can go ------------------------------------------------------------------------
// A lesson that asks each kind of question once for each way it can go: options, an order and a drawing's names, missed,
// right, and right but not sure, and the names skipped too; to practise, a number with its unit and words to type, missed
// to the worked solution, and right, and options, missed twice. The questions are the examples' own; the first has no hint
// of its own, so its hint rules an option out.
const PICK = () => ({ ...blockOf('quicksort', 'quiz').questions[0], hint: undefined });
const [NUMBER, WORDS] = [0, 1].map((k) => () => ({ ...blockOf('quicksort', 'practice').problems[k], ...(k ? {} : { unit: 'comparisons with a pivot' }) }));
const TRIED = () => {
  const { q, options, answer, why } = PICK();
  return { kind: 'choice', q, options, answer, why, solution: ['Each partition compares every other item in its range with the pivot: 7, then 6, and so on.', '7 + 6 + 5 + 4 + 3 + 2 + 1 = 28.'] };
};
function everyKind() {
  const { blocks } = results['balisong-y2k'].result.structuredContent.lesson;
  const quiz = blockOf('balisong-y2k', 'quiz');
  const [, order, names] = quiz.questions;
  const practice = { ...blockOf('quicksort', 'practice'), sources: quiz.sources, problems: [NUMBER(), NUMBER(), WORDS(), WORDS(), TRIED()] };
  return { blocks: [...blocks.filter((b) => ['note', 'diagram'].includes(b.type)), { ...quiz, questions: [PICK(), PICK(), PICK(), order, order, order, names, names, names, names] }, practice] };
}
const LETTERS = ['A', 'B', 'C', 'D'];
// Goes through them all. look(kind, state, rows, comments, sure) is called at each state, with what the card should show
// there: a row's words as drawn() gives them, each comment's, and the segments of How sure where it is asked.
async function everyState({ frame }, look) {
  const card = now(frame);
  const ASKED = 'Not sure [Think so] Sure';
  const [WRONG, RIGHT, HINT, ANSWER] = ['Not quite (wrong)', 'Correct (right)', 'Hint (help)', 'The answer (right)'];
  await press(frame); // Start
  await goTo(frame, 'check');

  // Options: 28 is right; 8, then 64 are not, and the hint rules out 17.
  const { answer } = PICK();
  const letters = (changed) => LETTERS.map((letter, k) => changed[k] ?? letter);
  const [first, struck, second] = [0, 1, 3];
  await look('options', 'open', LETTERS, []);
  await option(frame, first).click();
  await look('options', 'picked', letters({ [first]: 'A filled, text rule' }), [], ASKED);
  await press(frame); // Check
  await look('options', 'missed', letters({ [first]: '✗, wrong rule' }), [WRONG]);
  await beside(frame, 'Need a hint?').click();
  await look('options', 'a hint', letters({ [first]: '✗, wrong rule', [struck]: 'B, struck out' }), [WRONG, HINT]);
  await press(frame); // Try again
  await look('options', 'another try', letters({ [struck]: 'B, struck out' }), [HINT]);
  await option(frame, second).click();
  await press(frame); // Check
  await look('options', 'missed twice', letters({ [answer]: '✓, right rule, Answer', [struck]: 'B, struck out', [second]: '✗, wrong rule' }), [WRONG, ANSWER]);
  await press(frame); // Next question
  await option(frame, answer).click();
  await checkAs(frame, 'Sure');
  await look('options', 'right', letters({ [answer]: '✓, right rule' }), [RIGHT]);
  await press(frame);
  await option(frame, answer).click();
  await checkAs(frame, 'Not sure');
  const UNSURE = 'Correct, but you weren’t sure (unsure)';
  await look('options', 'right, not sure', letters({ [answer]: '?, unsure rule' }), [UNSURE]);
  await card.locator('.explain').fill('Each partition only peels off the pivot.');
  await press(frame); // Explain
  await look('options', 'explained', letters({ [answer]: '?, unsure rule' }), [UNSURE]);
  await press(frame);

  // An order, one step of it moved, then put right.
  const { items } = blockOf('balisong-y2k', 'quiz').questions[1];
  const places = items.map((_, k) => String(k + 1));
  const order = () => card.locator('.order-list .item').evaluateAll((all) => all.map((e) => e.textContent.replace(/^\d+\. |, [a-z ]+$/g, '')));
  const move = (k, way) => card.locator('.order-list > li').nth(k).locator('.moves > button').nth(way === 'up' ? 0 : 1).click();
  const marked = async () => (await order()).map((item, k) => (item === items[k] ? '✓, right rule' : '✗, wrong rule'));
  await look('order', 'open', places, []);
  await move(0, 'down');
  await look('order', 'moved', places, [], ASKED);
  await checkAs(frame, 'Not sure'); // which changes no mark of an order that is wrong
  await look('order', 'missed', await marked(), [WRONG]);
  await beside(frame, 'Show answer').click();
  await look('order', 'the answer', await marked(), [WRONG, ANSWER]);
  await press(frame);
  const putRight = async () => {
    for (const [k, item] of items.entries()) for (let from = (await order()).indexOf(item); from > k; from--) await move(from, 'up');
  };
  await putRight();
  await press(frame);
  await look('order', 'right', places.map(() => '✓, right rule'), [RIGHT]);
  await press(frame);
  await putRight();
  await checkAs(frame, 'Not sure');
  await look('order', 'right, not sure', places.map(() => '?, unsure rule'), [UNSURE]);
  await beside(frame, 'Skip').click();
  await look('order', 'not explained', places.map(() => '?, unsure rule'), [UNSURE]);
  await press(frame);

  // The names of a drawing's parts: the same one for all of them, so one is right and stays; then each its own. Once
  // checked, or skipped, each name stands in its list's place as text.
  const { targets } = blockOf('balisong-y2k', 'quiz').questions[2];
  const { labels } = blockOf('balisong-y2k', 'diagram');
  const parts = targets.map((on) => labels.find((l) => l.on === on).text);
  const all = await card.locator('.label-picks select').first().locator('option').allTextContents();
  const same = all[1];
  const names = (wrong) => parts.map((part, k) => `${k + 1}${part === same ? ` “${same}” ✓, right rule` : wrong(part)}`);
  const choose = async (named) => {
    for (const [k, pick] of (await card.locator('.label-picks select').all()).entries()) if (await pick.isEnabled()) await pick.selectOption({ label: named(k) });
  };
  await look('names', 'open', places.slice(0, parts.length), []);
  await choose(() => same);
  await look('names', 'chosen', places.slice(0, parts.length), [], ASKED);
  await press(frame);
  await look('names', 'missed', names(() => ` “${same}” ✗, wrong rule`), [WRONG]);
  await press(frame); // Try again
  await look('names', 'another try', names(() => ''), []);
  // The name in place is in no other list, so now each gets the next one's.
  const open = parts.filter((part) => part !== same);
  const next = (part) => open[(open.indexOf(part) + 1) % open.length];
  assert.deepEqual((await card.locator('.label-picks select:enabled').first().locator('option').allTextContents()).slice(1).sort(), [...open].sort());
  await choose((k) => next(parts[k]));
  await press(frame);
  await look('names', 'missed twice', names((part) => ` “${next(part)}” ✗, wrong rule`), [WRONG]);
  // The lesson's hint goes under that; the answer names the rest.
  await beside(frame, 'Need a hint?').click();
  await look('names', 'a hint', names((part) => ` “${next(part)}” ✗, wrong rule`), [WRONG, HINT]);
  await beside(frame, 'Show answer').click();
  await look('names', 'the answer', names((part) => ` “${next(part)}” ✗, wrong rule, Answer: ${part}`), [WRONG, ANSWER]);
  await press(frame);
  await choose((k) => parts[k]);
  await press(frame);
  await look('names', 'right', parts.map((part, k) => `${k + 1} “${part}” ✓, right rule`), [RIGHT]);
  await press(frame);
  await choose((k) => parts[k]);
  await checkAs(frame, 'Not sure');
  await look('names', 'right, not sure', parts.map((part, k) => `${k + 1} “${part}” ?, unsure rule`), [UNSURE]);
  await beside(frame, 'Skip').click();
  await look('names', 'not explained', parts.map((part, k) => `${k + 1} “${part}” ?, unsure rule`), [UNSURE]);
  await press(frame);
  await beside(frame, 'Skip').click(); // the last question: on to the next step
  await frame.locator('body').press('Alt+ArrowLeft');
  await look('names', 'skipped', parts.map((_, k) => `${k + 1} “Not named”`), []);

  // A number, and words, to type.
  await goTo(frame, 'practice');
  for (const [kind, problem, wrongs] of [['a number', NUMBER(), ['14', '16']], ['words', WORDS(), ['half', 'most of them']]]) {
    const field = card.locator('.answer');
    await look(kind, 'open', ['field'], []);
    await field.fill('x'.repeat(200));
    await look('a long answer', 'the box is full', ['field'], []);
    await field.fill(wrongs[0]);
    await press(frame); // Check
    await look(kind, 'missed', ['field ✗, wrong rule'], [WRONG]);
    await beside(frame, 'Need a hint?').click();
    await field.fill(wrongs[1]);
    await look(kind, 'another try', ['field'], [WRONG, HINT]);
    await press(frame);
    await beside(frame, 'Show solution').click();
    await look(kind, 'the solution', ['field ✗, wrong rule'], [WRONG, 'Worked solution (help)']);
    await press(frame);
    await field.fill(String(problem.answer ?? problem.accept[0]));
    await press(frame);
    await look(kind, 'right', ['field ✓, right rule'], [RIGHT]);
    await press(frame);
  }

  // Options to practise: they stay open after a miss, and each one tried keeps its mark. How sure is not asked.
  await option(frame, first).click();
  await look('practice options', 'picked', letters({ [first]: 'A filled, text rule' }), []);
  await press(frame); // Check
  await look('practice options', 'missed', letters({ [first]: '✗, wrong rule' }), [WRONG]);
  await option(frame, second).click();
  await look('practice options', 'another try', letters({ [first]: '✗, wrong rule', [second]: 'D filled, text rule' }), [WRONG]);
  await press(frame);
  await look('practice options', 'missed twice', letters({ [first]: '✗, wrong rule', [second]: '✗, wrong rule' }), [WRONG]);
  await option(frame, first).click();
  await look('practice options', 'one tried picked again', letters({ [first]: 'A filled, text rule', [second]: '✗, wrong rule' }), [WRONG]);
  await beside(frame, 'Show solution').click();
  await look('practice options', 'the solution', letters({ [first]: '✗, wrong rule', [answer]: '✓, right rule, Answer', [second]: '✗, wrong rule' }), [WRONG, 'Worked solution (help)']);
}

// The sheet of them that SHOTS saves: a column for each kind, two for the options, which have the most states; the ones to
// practise go under what is typed.
const COLUMNS = [/^options: (open|picked|missed|a hint|another try)$/, /^options: (missed twice|right|explained)/, /^order: (?!not explained)/, /^names: (?!not explained)/, /^a number|^practice options: (picked|missed|another try)$/, /^words|^practice options: (missed twice|one tried picked again|the solution)$/];
const onSheet = (shots) => COLUMNS.map((column) => [...shots].filter(([name]) => column.test(name)).map(([name, png]) => ({ name, png })));
// The lesson as it is without colour.
const inGreys = (tab, on) => tab.evaluate((on) => (document.getElementById('f').style.filter = on ? 'grayscale(1)' : ''), on);

for (const { place, width, full = false } of [{ place: 'phone', width: 390 }, { place: 'panel', width: 620, full: true }, { place: 'chat', width: 717 }, { place: 'full', width: 1280, full: true }]) {
  for (const theme of ['dark', 'light']) {
    test(`every kind of question in Claude's ${theme} look at ${width}px: ruled rows, a mark for each result, the comments under them, and nothing said twice or hard to read or press`, { timeout: 120000 }, async () => {
      const [wrong, off] = [[], new Map()];
      const signs = {};
      const [shots, greys] = [new Map(), new Map()];
      await lessonIn({ theme, width, full, example: 'balisong-y2k', lesson: everyKind() }, async (host) => {
        const { tab, frame, seen } = host;
        await everyState(host, async (kind, state, rows, comments, sure = null) => {
          const name = `${kind}: ${state}`;
          await (full ? steady(frame) : fitted(tab, frame, seen));
          await tab.mouse.move(0, 0); // off the row that was pressed, which is filled under the pointer
          const card = await frame.evaluate(drawn, { phone: width < 600, least: width < 600 ? 44 : 36 });
          for (const [what, is, wanted] of [['answers', card.rows, rows], ['comments', card.comments, comments], ['How sure', card.sure, sure]]) if (JSON.stringify(is) !== JSON.stringify(wanted)) wrong.push([name, what, is, wanted]);
          for (const [mark, sign] of Object.entries(card.signs)) assert.equal(sign, (signs[mark] ??= sign), `${name}: a ${mark} mark has one sign`);
          const { low } = await lowContrast(frame, '.step[data-state="now"] .cell', CHATS[theme]);
          for (const what of [...card.off, ...low]) if (!off.has(what)) off.set(what, `${name}: ${what}`);
          if (!SHOTS || !(place === 'chat' || (place === 'phone' && theme === 'light'))) return;
          const shoot = () => now(frame).locator('.cell').screenshot();
          shots.set(name, await shoot());
          if (place !== 'chat' || theme !== 'dark') return;
          await inGreys(tab, true);
          greys.set(name, await shoot());
          await inGreys(tab, false);
        });
      });
      assert.deepEqual(wrong, []);
      assert.deepEqual([...off.values()], []);
      assert.deepEqual([Object.keys(signs).sort(), new Set(Object.values(signs)).size], [['right', 'unsure', 'wrong'], 3], 'each mark has a sign of its own');
      if (shots.size) await saveSheet(place === 'chat' ? `d-answers-${theme}` : 'd-answers-phone', onSheet(shots), place === 'chat' ? 420 : 280);
      if (greys.size) await saveSheet('d-answers-grey', onSheet(greys), 420);
    });
  }
}

// Quicksort with these questions in its quiz.
const asking = (questions) => ({ blocks: results.quicksort.result.structuredContent.lesson.blocks.map((b) => (b.type === 'quiz' ? { ...b, questions } : b)) });

test('in greys, where the three marks have much the same ground, their signs still tell them apart', { timeout: 60000 }, async () => {
  for (const theme of ['dark', 'light']) {
    await lessonIn({ theme, lesson: asking([PICK(), PICK(), PICK()]) }, async ({ tab, frame }) => {
      const { answer } = PICK();
      const discs = {};
      const shoot = async (mark) => (discs[mark] = (await now(frame).locator('.band-h .disc').screenshot()).toString('base64'));
      await press(frame);
      await goTo(frame, 'check');
      await inGreys(tab, true);
      await option(frame, 0).click();
      await press(frame); // Check
      await shoot('✗');
      await press(frame); // Try again
      await option(frame, answer).click();
      await press(frame);
      await press(frame); // Next question
      await option(frame, answer).click();
      await press(frame);
      await shoot('✓');
      await press(frame);
      await option(frame, answer).click();
      await checkAs(frame, 'Not sure');
      await shoot('?');
      // How much of a disc differs from another by a quarter of the way from black to white, or more.
      const differ = await tab.evaluate(async (discs) => {
        const pixels = async (png) => {
          const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
          const pen = Object.assign(document.createElement('canvas'), { width: 24, height: 24 }).getContext('2d');
          pen.drawImage(img, 0, 0, 24, 24);
          return pen.getImageData(0, 0, 24, 24).data.filter((_, i) => i % 4 === 0);
        };
        const all = await Promise.all(Object.entries(discs).map(async ([mark, png]) => [mark, await pixels(png)]));
        return all.flatMap(([a, x], i) => all.slice(i + 1).map(([b, y]) => [`${a} ${b}`, x.filter((v, k) => Math.abs(v - y[k]) >= 64).length / (Math.PI * 12 ** 2)]));
      }, discs);
      assert.equal(differ.length, 3);
      for (const [pair, share] of differ) assert.ok(share >= 0.05, `${theme}, ${pair}: ${Math.round(share * 100)}% of the disc`); // a sign's own strokes are about a tenth
    });
  }
});

// ---- A missed question ----------------------------------------------------------------------------------------------------
// The one in the design's drawing: a question of two lines, three options, a reason of two lines, and a hint to ask for.
const DRAWN = () => ({
  kind: 'predict',
  q: 'You run Lomuto quicksort on a list that is already in order. Compared with a shuffled list of the same size, it takes…',
  options: ['far more comparisons', 'about the same', 'fewer comparisons'],
  answer: 0,
  why: [null, 'The pivot is always the largest item, so each partition only peels off one item.', 'A list in order is the slowest case for a last-item pivot, not the fastest.'],
  because: 'Each partition only peels off the pivot, so there are far more of them.',
  hint: 'Which item is the pivot when the list is in order?',
});

test('a missed question like the drawing’s ends by 560px in Claude’s chat; its result shows on the answer, in the comment and in the rail, once in words', { timeout: 60000 }, async (t) => {
  const shots = [];
  for (const [theme, lesson, most] of [['dark', asking([DRAWN()]), 560], ['light', asking([DRAWN()]), 560], ['dark', undefined, 630]]) {
    await lessonIn({ theme, lesson }, async ({ tab, frame, seen }) => {
      await press(frame);
      await goTo(frame, 'check');
      await option(frame, lesson ? 1 : 0).click();
      await press(frame); // Check, as Think so
      await fitted(tab, frame, seen);
      const foot = await primary(frame).evaluate((e) => e.getBoundingClientRect().bottom + scrollY);
      t.diagnostic(`${lesson ? 'the drawing’s question' : 'the example’s, with an option and two lines more'}, ${theme}: the main button ends at ${foot}px`);
      assert.ok(foot <= most, `${foot}px`);
      // The mark, on the answer, in the comment and by the step's number: the same sign, in the same colour.
      const marks = await frame.evaluate(() => ['.step[data-state="now"] .opt .disc', '.step[data-state="now"] .comment .disc', '#chips li:has([aria-current="step"]) .disc'].map((part) => [...document.querySelectorAll(part)].map((e) => [getComputedStyle(e).backgroundColor, e.querySelector('svg').innerHTML].join())));
      assert.deepEqual(marks.map((all) => all.length), [1, 1, 1], 'one mark in each place');
      assert.equal(new Set(marks.flat()).size, 1, 'the same one');
      assert.equal(await label(frame), 'Try again');
      assert.equal((await now(frame).innerText()).match(/Not quite/g).length, 1, 'said once');
      assert.match(await frame.locator('#chips [aria-current="step"]').getAttribute('aria-label'), /, not quite$/);
      assert.equal(await now(frame).locator('.cites').count(), 0, 'the sources wait for the answer');
      if (SHOTS && lesson) shots.push([{ name: `a missed question, ${theme}`, png: await snap(tab, frame) }]);
    });
  }
  if (SHOTS) await saveSheet('d-answers-miss', shots, 717);
});

test('a hint, the answer and a worked solution come under what was said of the try, which stays as it was, and the hint goes with the answer; the sources come with the answer, on the line of the fold', { timeout: 60000 }, async () => {
  await lessonIn({}, async ({ frame }) => {
    const card = now(frame);
    // What the comments say, and where each starts in the card.
    const said = () => card.locator('.comment').evaluateAll((all) => all.map((c) => [c.innerText.trim(), Math.round(c.getBoundingClientRect().top - c.closest('.cell').getBoundingClientRect().top)]));
    const helped = async (...asks) => {
      let before = await said();
      assert.equal(before.length, 1);
      for (const [name, head] of asks) {
        assert.equal(await card.locator('.cites').count(), 0, 'no sources before the answer');
        await beside(frame, name).click();
        const after = await said();
        assert.deepEqual(after.slice(0, -1), name === 'Need a hint?' ? before : before.slice(0, 1), `${name}: what was said of the try stays, and the hint goes once the answer is there`);
        assert.ok(after.at(-1)[0].startsWith(head), after.at(-1)[0]);
        before = after;
      }
      assert.equal(await card.locator('.cites').count(), 1);
    };
    await press(frame);
    await goTo(frame, 'check');
    await option(frame, 0).click();
    await press(frame);
    await helped(['Need a hint?', 'Hint'], ['Show answer', 'The answer']);
    const line = await card.locator('.comment-more').evaluate((e) => [...e.children].map((part) => (part.querySelector('summary') ?? part)).map((part) => [part.innerText, part.getBoundingClientRect().top + part.getBoundingClientRect().height / 2]));
    assert.deepEqual(line.map(([words]) => words), ['Notes on the wrong answers', 'Sources 2, 4']);
    assert.ok(Math.abs(line[0][1] - line[1][1]) <= 1, 'side by side');
    await goTo(frame, 'practice');
    await card.locator('.answer').fill('1');
    await press(frame);
    await helped(['Need a hint?', 'Hint'], ['Show solution', 'Worked solution']);
  });
});

// ---- How sure -------------------------------------------------------------------------------------------------------------
test('a pick and Enter check as Think so; the three choices work by mouse, by touch and by the keys, and none of them checks by itself', { timeout: 120000 }, async () => {
  const { answer } = PICK();
  const HEADS = { guess: 'Correct, but you weren’t sure', think: 'Correct', sure: 'Correct' };
  const segment = (frame, name) => now(frame).locator('.seg', { hasText: new RegExp(`^${name}$`) });
  // Each way to answer a question, and to say how sure: which value it is checked with.
  const pick = async ({ frame }) => frame.locator('body').press(LETTERS[answer]);
  const keys = async ({ frame }, ...all) => {
    for (const key of all) await frame.locator(':focus').press(key);
  };
  const WAYS = {
    keys: [
      ['think', async (host) => (await pick(host), await keys(host, 'Enter'))],
      ['guess', async (host) => (await pick(host), await keys(host, 'Tab', 'ArrowLeft', 'Enter'))],
      ['think', async (host) => (await pick(host), await keys(host, 'Tab', 'Enter'))],
      ['sure', async (host) => (await pick(host), await keys(host, 'Tab', 'ArrowRight', 'Enter'))],
    ],
    mouse: [['guess', 'Not sure'], ['think', 'Think so'], ['sure', 'Sure']].map(([value, name]) => [value, async ({ frame }) => (await option(frame, answer).click(), await segment(frame, name).click(), await press(frame))]),
    touch: [['guess', 'Not sure'], ['think', 'Think so'], ['sure', 'Sure']].map(([value, name]) => [value, async ({ frame }) => (await option(frame, answer).tap(), await segment(frame, name).tap(), await primary(frame).tap())]),
  };
  for (const [way, runs] of Object.entries(WAYS)) {
    await lessonIn({ width: way === 'touch' ? 390 : 717, lesson: asking(runs.map(PICK)) }, async (host) => {
      const { frame, seen } = host;
      const card = now(frame);
      await press(frame);
      await goTo(frame, 'check');
      for (const [k, [value, act]] of runs.entries()) {
        assert.equal(await card.locator('.sure').count(), 0, 'not asked before there is an answer');
        await act(host);
        const told = await until(() => seen.context.find((text) => text.includes(`"question":${k + 1}`)), Boolean, `question ${k + 1} to be told`);
        assert.match(told, new RegExp(`"sure":"${{ guess: 'not sure', think: 'think so', sure: 'sure' }[value]}"`), `${way}, ${value}`);
        assert.equal(await card.locator('.band-h').innerText(), HEADS[value]);
        if (value === 'guess') await beside(frame, 'Skip').click();
        await press(frame); // Next question
      }
    });
  }
  // A choice is a choice: Check alone checks. Think so is the one picked, and the group is named by its question.
  await lessonIn({}, async ({ frame }) => {
    await press(frame);
    await goTo(frame, 'check');
    await option(frame, 0).click();
    const group = now(frame).getByRole('radiogroup', { name: 'How sure?' });
    const picked = () => group.getByRole('radio').evaluateAll((all) => all.map((r) => [r.parentElement.textContent, r.checked]));
    assert.deepEqual(await picked(), [['Not sure', false], ['Think so', true], ['Sure', false]]);
    await segment(frame, 'Sure').click();
    assert.deepEqual([await picked(), await now(frame).locator('.comment').count(), await label(frame)], [[['Not sure', false], ['Think so', false], ['Sure', true]], 0, 'Check']);
  });
});

// ---- Ask's list -------------------------------------------------------------------------------------------------------------
test('Ask’s list opens under what was said and over the buttons, and moves nothing above it; Ask says Close, as wide as it was', { timeout: 60000 }, async () => {
  const shots = [];
  for (const [theme, width] of [['dark', 717], ['light', 390], ['light', 1280]]) {
    const [touch, full] = [width < 600, width === 1280];
    await lessonIn({ theme, width, full, lesson: asking([DRAWN()]) }, async ({ tab, frame, seen }) => {
      await press(frame);
      await goTo(frame, 'check');
      await option(frame, 1).click();
      await press(frame);
      const card = now(frame);
      const button = frame.locator('#ask-btn');
      const places = () =>
        frame.evaluate(() => {
          const card = document.querySelector('.step[data-state="now"]');
          const parts = [document.getElementById('ask-btn'), document.getElementById('title'), ...['h2', '.q', '.answers', '.comment'].map((part) => card.querySelector(part))];
          return parts.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.top + scrollY, r.width, r.height].map((v) => Math.round(v * 10) / 10));
        });
      const face = async () => [(await button.innerText()).trim(), await button.getAttribute('aria-label'), await button.getAttribute('aria-expanded')];
      const [closed, stood] = [await face(), await places()];
      assert.deepEqual(closed, ['Ask', 'Ask about this step', 'false']);
      await (touch ? button.tap() : button.click());
      await (full ? steady(frame) : fitted(tab, frame, seen));
      assert.deepEqual(await face(), ['Close', 'Close the questions', 'true']);
      assert.deepEqual(await places(), stood, 'Ask, the title beside it, the heading, the question and the comment are where they were');
      const list = await card.evaluate((step) => {
        const box = (e) => e.getBoundingClientRect();
        const [list, cell] = [step.querySelector('.ask-list'), step.querySelector('.cell')];
        const edge = parseFloat(getComputedStyle(cell).borderLeftWidth) + parseFloat(getComputedStyle(cell).paddingLeft);
        const rows = [...list.querySelectorAll('.btn-row')];
        const round = (v) => Math.round(v);
        return {
          over: round(box(list.querySelector('.eyebrow')).top - box(step.querySelector('.comment')).bottom),
          under: round(box(step.querySelector('.acts')).top - box(list.lastElementChild).bottom),
          said: [...list.children].map((part) => part.innerText.trim()),
          rows: [...new Set(rows.map((row) => [box(row).height >= 44, round(box(cell).left + edge - box(row).left), round(box(row).right - box(cell).right + edge), round(box(row.firstElementChild).left - box(cell).left - edge), getComputedStyle(row).borderBottomWidth, getComputedStyle(row).fontSize, round(box(row.lastElementChild).width), round(box(row).right - box(row.lastElementChild).right)].join(' ')))],
          other: step.querySelectorAll('.ask-list :is(.key, .disc, input, textarea)').length,
          enter: [...step.querySelectorAll('.kbd')].filter((e) => e.checkVisibility()).length,
          first: document.activeElement === rows[0],
        };
      });
      assert.deepEqual(list, {
        over: 16,
        under: 16,
        said: ['Ask', 'Why is my answer wrong?', 'Can you show me a similar example?', 'Which idea do I need here?', 'The answer comes in the chat. Ask anything else there.'],
        rows: ['true 12 12 0 1px 17px 16 12'], // 44px or more, 12px into the margins, words on the text's edge, a hairline, body text, an arrow of 16px at the end
        other: 0, // it does not look like an answer, and is no box to type in
        enter: 0,
        first: true,
      });
      if (SHOTS && !full) shots.push([{ name: `Ask’s list, ${theme}, ${width}px`, png: await snap(tab, frame) }]);
      await frame.locator(':focus').press('Escape');
      assert.deepEqual([await face(), await places(), await card.locator('.ask-list').isVisible()], [closed, stood, false], 'closed, as it was');
      assert.ok(await button.evaluate((e) => e === document.activeElement), 'the keyboard is back on Ask');
    });
  }
  if (SHOTS) await saveSheet('d-answers-ask', shots, 717);
});

// ---- In sight -------------------------------------------------------------------------------------------------------------
test('what a press brings up is in sight with the main button, wherever on the screen the press was: How sure, each comment, Ask’s list, what became of a question', { timeout: 120000 }, async () => {
  const out = [];
  const lesson = asking([DRAWN(), blockOf('balisong-y2k', 'quiz').questions[2], PICK(), PICK()]);
  lesson.blocks.push(blockOf('balisong-y2k', 'diagram')); // the drawing whose parts it names
  for (const [width, full] of [[717, false], [390, false], [620, true], [390, true]]) {
    await lessonIn({ width, height: 560, full, lesson }, async ({ tab, frame, seen }) => {
      const card = now(frame);
      const [foot, touch] = [tab.viewportSize().height, width < 600];
      // In a chat there are messages over the lesson and under it.
      if (!full) await tab.evaluate((px) => (document.body.style.paddingBlock = `${px}px`), foot);
      // At rest: a chat has fitted the frame to the page, and the page has brought back into view what that moved.
      const settled = async () => {
        if (!full) await fitted(tab, frame, seen);
        await steady(frame);
      };
      // Full screen the card's foot lies over what comes before it in the card.
      const see = async (after, ...parts) => {
        await settled();
        for (const part of parts) {
          const shown = (part.startsWith('#') ? frame : card).locator(part).last();
          const box = await shown.boundingBox();
          const covered = full && (await card.locator('.cell > .acts').evaluate((acts, e) => acts.compareDocumentPosition(e) === Node.DOCUMENT_POSITION_PRECEDING, await shown.elementHandle()));
          const end = covered ? (await card.locator('.cell > .acts').boundingBox()).y : foot;
          if (!box || box.y < -0.5 || box.y + box.height > end + 0.5) out.push(`${width}px, after ${after}: ${part} ${box ? `is at ${Math.round(box.y)} to ${Math.round(box.y + box.height)}` : 'is not there'}, of ${Math.round(end)}`);
        }
      };
      // Presses a control where it stands at the foot of the screen, or at its top, or as near it as the page scrolls.
      const pressed = async (what, control, parts, { top = false } = {}) => {
        await settled();
        const from = await control.boundingBox();
        await (full ? frame : tab).evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), top ? from.y : from.y + from.height - foot);
        const box = await control.boundingBox();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await (touch ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y));
        await see(what, ...parts);
      };
      const main = '[data-primary]';
      await press(frame);
      await goTo(frame, 'check');
      await pressed('a pick', option(frame, 1), ['.sure', main]);
      await pressed('Check', primary(frame), ['.comment.wrong', main]);
      await pressed('Need a hint?', beside(frame, 'Need a hint?'), ['.comment.hint', main]);
      await pressed('Ask', frame.locator('#ask-btn'), ['.ask-list', '.acts']);
      await pressed('a question', card.locator('.ask-list button').last(), ['.tutor', main], { top: true });
      await pressed('Ask again', frame.locator('#ask-btn'), ['.ask-list', '.acts']);
      await frame.locator(':focus').press('Escape');
      await see('Esc', '#ask-btn');
      await pressed('Show answer', beside(frame, 'Show answer'), ['.comment.right', main]);
      // What a press changes besides the comment counts too: long names take more room as text than in their lists did, and
      // the foot gets other buttons, or a line that says what Check waits for.
      await press(frame);
      for (const list of await card.locator('.label-picks select').all()) await list.selectOption({ label: 'safe handle (on the back of the blade)' });
      await pressed('Check, of names', primary(frame), ['.comment.wrong', main]);
      await pressed('Need a hint?, of names', beside(frame, 'Need a hint?'), ['.comment.hint', main]);
      await pressed('Try again, of names', primary(frame), ['.comment.hint', main]);
      await beside(frame, 'Show answer').click();
      await press(frame);
      // Another button's question: what became of it, below its row.
      await option(frame, PICK().answer).click();
      await checkAs(frame, 'Not sure');
      await card.locator('.explain').fill('The pivot is always the largest.');
      await press(frame);
      await pressed('Ask Claude to check it', beside(frame, 'Ask Claude to check it'), ['.tutor', main]);
      await press(frame);
      // Try again as soon as it counts as a press of its own: with the comment gone, there is nothing to bring into view, and
      // no error (lessonIn).
      await option(frame, 0).click();
      await primary(frame).evaluate((go) => { go.click(); return new Promise((done) => setTimeout(() => done(go.click()), 310)); });
      await see('Try again', main);
      await goTo(frame, 'practice');
      await card.locator('.answer').fill('1');
      await pressed('Check, in practice', primary(frame), ['.comment.wrong', main]);
      await pressed('Need a hint?, in practice', beside(frame, 'Need a hint?'), ['.comment.hint', main]);
      await pressed('Show solution', beside(frame, 'Show solution'), ['.comment.hint', main]);
      await press(frame);
      await card.locator('.answer').fill(WORDS().accept[0]);
      await pressed('Check, of the last problem', primary(frame), ['.comment.right', main]);
    });
  }
  assert.deepEqual(out, []);
});

// ---- The review card ----------------------------------------------------------------------------------------------------------
test('a review card says in small print where they were asked and what they said, in quotes, then asks as any question does', { timeout: 60000 }, async () => {
  for (const [theme, width] of [['dark', 717], ['light', 390]]) {
    await lessonIn({ theme, width }, async ({ tab, frame, seen }) => {
      const card = now(frame);
      await press(frame);
      await goTo(frame, 'check');
      await option(frame, 0).click();
      await press(frame);
      await goTo(frame, 'practice');
      await card.locator('.answer').fill('14');
      await press(frame);
      await goTo(frame, 'recap');
      await press(frame); // Review the 2 I missed
      const look = async (rows) => {
        await fitted(tab, frame, seen);
        const { off, ...is } = await frame.evaluate(drawn, { phone: width < 600, least: width < 600 ? 44 : 36 });
        assert.deepEqual([is.rows, is.comments, off], [rows, [], []]);
        const was = card.locator('.was');
        const [lines, ...small] = await was.evaluate((e) => [Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), getComputedStyle(e).fontSize, getComputedStyle(e).color === getComputedStyle(e.closest('.cell').querySelector('.card-title .eyebrow')).color, e.querySelectorAll('code').length]);
        assert.deepEqual(small, ['14px', true, 0], 'a caption with no code in it');
        assert.ok(lines <= (width < 600 ? 3 : 2), `of ${lines} lines`);
        return [await card.locator('.card-title').innerText(), await was.innerText()].map((words) => words.replace(/\s+/g, ' '));
      };
      // Over a new case, the step's number; the name of the first case is with what they said there.
      assert.deepEqual(await look(LETTERS), ['Review 1 of 2 · Predict 3 The same idea, another case', 'In “Sorted input: how many comparisons?” you said “8”. Try it on a new case.']);
      await goTo(frame, 'practice-0-review');
      assert.deepEqual(await look(['field']), ['Review 2 of 2 5 The same idea, another case', 'In “Count the cost of a sorted list” (problem 1) you said “14”. Try it on a new case.']);
    });
  }
});

test('on a narrow phone a long name is whole once it is checked, and the words over its review card wrap beside their icon', { timeout: 120000 }, async () => {
  const lines = [];
  for (const [width, size, k] of [[320, 'Larger', 1.25], [320, 'Normal', 1], [340, 'Normal', 1], [390, 'Normal', 1], [430, 'Normal', 1]]) {
    const what = `${width}px, ${size}`;
    const quiz = blockOf('balisong-y2k', 'quiz');
    const { blocks } = results['balisong-y2k'].result.structuredContent.lesson;
    await lessonIn({ theme: 'light', width, example: 'balisong-y2k', lesson: { blocks: blocks.map((b) => (b === quiz ? { ...b, questions: [b.questions[2]] } : b)) } }, async ({ tab, frame, seen }) => {
      const card = now(frame);
      const drawnNow = async () => (await fitted(tab, frame, seen), frame.evaluate(drawn, { phone: true, least: 44, k }));
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: new RegExp(`^${size}$`) }).click();
      await frame.locator('#settings-btn').click();
      await goTo(frame, 'check');
      const picks = card.locator('.label-picks select');
      const longest = (await picks.first().locator('option').allTextContents()).reduce((a, b) => (b.length > a.length ? b : a));
      for (const pick of await picks.all()) await pick.selectOption({ label: longest });
      // The list has no room for it, which is why its tooltip and the text say it in full.
      const over = await picks.first().evaluate((list) => {
        const style = getComputedStyle(list);
        const pen = Object.assign(document.createElement('canvas').getContext('2d'), { font: style.font });
        return pen.measureText(list.value).width - (list.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
      });
      assert.ok(over > 0, `${what}: "${longest}" is longer than its list`);
      await press(frame); // Check
      const checked = await drawnNow();
      assert.deepEqual([checked.rows.map((row) => row.match(/“(.*)”/)[1]), checked.off], [[longest, longest, longest], []], what);
      await goTo(frame, 'check-0-review');
      assert.match(await card.locator('.card-title .eyebrow').innerText(), /^Review 1 of 1 · Label the diagram$/);
      assert.deepEqual((await drawnNow()).off, [], `${what}, the review card`);
      lines.push(await card.locator('.card-title .eyebrow').evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))));
    });
  }
  assert.deepEqual([lines[0], lines.at(-1)], [2, 1], 'two lines on the narrowest, one where there is room');
});

test('a number is whole in its box beside a unit of any length, as it is typed and once it is marked, in practice and on its review card', { timeout: 180000 }, async () => {
  // Three words, six, a long one, and all the format takes, in words and in one.
  const UNITS = ['kilometres per second', 'grams of carbon dioxide per kilometre', 'misclassifications', 'milligrams of paracetamol per kilogram of body weight over the whole of each day', 'x'.repeat(LIMITS.short)];
  assert.equal(UNITS.at(-2).length, LIMITS.short);
  const off = [];
  for (const width of [320, 390]) {
    for (const [size, k] of [['Normal', 1], ['Larger', 1.25]]) {
      const lesson = { blocks: results.quicksort.result.structuredContent.lesson.blocks.map((b) => (b.type === 'practice' ? { ...b, problems: UNITS.map((unit) => ({ ...NUMBER(), unit, again: undefined })) } : b)) };
      await lessonIn({ width, lesson }, async ({ tab, frame, seen }) => {
        const card = now(frame);
        const look = async (state, rows, comments) => {
          await fitted(tab, frame, seen);
          const is = await frame.evaluate(drawn, { phone: true, least: 44, k });
          assert.deepEqual([is.rows, is.comments], [rows, comments], state);
          off.push(...is.off.map((what) => `${width}px, ${size}, ${state}: ${what}`));
        };
        const missed = async (where) => {
          await card.locator('.answer').fill('250000');
          await look(`${where}, typed`, ['field'], []);
          await press(frame); // Check
          await look(`${where}, missed`, ['field ✗, wrong rule'], ['Not quite (wrong)']);
        };
        await press(frame);
        await frame.locator('#settings-btn').click();
        await frame.locator('label.seg', { hasText: new RegExp(`^${size}$`) }).click();
        await frame.locator('#settings-btn').click();
        await goTo(frame, 'practice');
        for (const unit of UNITS) {
          await missed(unit);
          await beside(frame, 'Need a hint?').click();
          await beside(frame, 'Show solution').click();
          await press(frame); // Next problem
        }
        for (const [n, unit] of UNITS.entries()) {
          await goTo(frame, `practice-${n}-review`);
          assert.equal(await card.locator('.unit').innerText(), unit);
          await missed(`the review of ${unit}`);
        }
      });
    }
  }
  assert.deepEqual(off, []);
});
