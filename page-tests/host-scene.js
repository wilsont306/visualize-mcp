// A picture in 3D in a lesson, as a student meets it (docs/design/system.md, Pictures in 3D): a question beside the flat
// page of a textbook, then the answer, seen in 3D before the page says how it went. With three of the pictures in
// docs/examples/scenes: the lock, whose first step proves the answer, the Roman bath, where the 3D itself does, and the
// cone, whose last step does. SHOTS=docs/screenshots saves what a student sees of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { useHost, load, openHost, until, now, primary, press, label, goTo, went, said, steady, setWidth, claude, CHATS, paintChat, show, lowContrast, checkAs, SHOTS, snap, saveSheet } from './harness.js';
import { model } from '../src/scene/model.js';
import { letters } from '../src/scene/names.js';
import { LOOKS } from '../src/scene/look.js';

useHost(['quicksort']);

const TITLES = { lock: 'What the key does', 'roman-bath': 'Under the floor', cone: 'The cone and the can' };
const PICTURES = Object.fromEntries(await Promise.all(Object.keys(TITLES).map(async (name) => [name, await load(`scenes/${name}`)])));
const block = (name, more = {}) => ({ id: name, type: 'scene', title: TITLES[name], picture: PICTURES[name], sources: [1], ...more });
const note = (id) => ({ id, type: 'note', title: `Note ${id}`, text: 'A few words between the pictures.', sources: [1] });

// A lesson of these blocks in Claude's chat, past its opening card: { tab, frame, seen, … }. Under 600px it is a phone's,
// touched. moves: the student has not asked for less motion. errors: what the page is to report. Closed after use.
async function lessonIn({ theme = 'light', width = 717, blocks, moves = false, errors = [] }, use) {
  const touch = width < 600;
  const host = await openHost(
    { updateModelContext: { text: {} }, message: { text: {} } },
    { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) },
    { width, touch },
  );
  host.tab.setDefaultTimeout(10000);
  try {
    if (moves) await host.tab.emulateMedia({ reducedMotion: 'no-preference' });
    await paintChat(host.tab, theme);
    await show(host, { lesson: { blocks } });
    await press(host.frame);
    await use({ ...host, phone: touch });
    assert.deepEqual(host.seen.errors, errors);
  } catch (err) {
    // A fault on the page explains more than what the test then waited for in vain.
    if (host.seen.errors.length > errors.length) err.message += `\nOn the page: ${host.seen.errors.join('\n')}`;
    throw err;
  } finally {
    await host.tab.close();
  }
}

// ---- What the card shows ------------------------------------------------------------------------------------------------
// In the page: what a student sees of the open card, in words. A part in a text is its letter in a ring, "(B)", with its
// name after it where that shows. answers: the rows, each with its number or its mark; letters and names: those on the
// picture, and lit, those in yellow; list: the names under it; near: what the slip says of the part one is near, or
// nothing; line: how far from the left it is, of the width, or null where there is none; told: what the step did; said:
// the comments; buttons: those at the foot, the main one last.
function onCard() {
  const cell = document.querySelector('.step[data-state="now"] .cell');
  const shown = (e) => Boolean(e?.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  const words = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.data;
    if (node.nodeType !== Node.ELEMENT_NODE || !shown(node) || node.matches('.sr-only')) return '';
    const inside = [...node.childNodes].map(words).join('');
    if (node.matches('.part')) return `(${node.dataset.letter})${inside && ` ${inside}`}`;
    return getComputedStyle(node).display === 'inline' ? inside : ` ${inside} `;
  };
  const read = (node) => (node ? words(node).replace(/\s+/g, ' ').trim() : '');
  const all = (selector, from = cell) => [...from.querySelectorAll(selector)].filter(shown);
  const sign = (disc) => ['right', 'wrong', 'unsure'].find((kind) => disc.matches(`.${kind}`));
  const scene = cell.querySelector('.scene') ?? new DocumentFragment(); // none once it couldn't be drawn
  return {
    question: read(cell.querySelector('.q')),
    answers: all('.opt').map((row) => {
      const [key, ...rest] = [...row.children].filter((part) => !part.matches('input'));
      return `${key.firstElementChild ? sign(key.firstElementChild) : read(key)}: ${rest.map(read).filter(Boolean).join(' ')}`;
    }),
    caption: read(cell.querySelector('.caption')),
    letters: all('.letter', scene).map((letter) => letter.textContent).sort().join(''),
    names: all('.scene-name', scene).map(read).sort(),
    lit: all('[data-lit="true"] .letter, .scene-name[data-lit="true"]', scene).map((name) => name.textContent.replace('\n', ' ')).sort(),
    list: all('.scene-list .part').map(read),
    near: read(scene.querySelector('.scene-slip')),
    line: all('.scene-grip', scene).length ? parseFloat(scene.style.getPropertyValue('--scene-x')) / scene.clientWidth : null,
    told: read(cell.querySelector('.scene-told')),
    said: all('.band > .comment').map(read),
    buttons: all('.acts :is(.sec button, [data-primary])').map(read),
    off: read(cell.querySelector('.why-off')),
  };
}
const look = (frame) => frame.evaluate(onCard);
// The same, once the picture stands there sharp at this stage, and the main button can be pressed.
async function at(frame, stage) {
  await until(() => frame.evaluate(() => document.querySelector('.step[data-state="now"] .scene')?.dataset.sharp), (sharp) => sharp === String(stage), `the picture to be drawn at stage ${stage}`);
  await until(() => primary(frame).getAttribute('aria-busy'), (busy) => busy === null, 'the main button to be free');
  return look(frame);
}

// What a picture's texts and names are on the card, before the answer (lettered) and after it (named), and in the chat
// (plain); and which parts are there at a stage, by letter, by name and as the list under a narrow picture has them.
function wordsOf(name) {
  const picture = PICTURES[name];
  const m = model(picture);
  const byLetter = letters(m);
  const names = new Map(picture.parts.map((part) => [part.id, part.name]));
  const put = (text, each) => text.replace(/\{(\w+)\}/g, (_, id) => each(byLetter.get(id), names.get(id)));
  const there = (stage) => [...byLetter].filter(([id]) => m.at(stage).some((piece) => piece.id === id && !piece.hidden));
  return {
    lettered: (text) => put(text, (letter) => `(${letter})`),
    named: (text) => put(text, (letter, part) => `(${letter}) ${part}`),
    plain: (text) => put(text, (_, part) => part),
    letters: (stage) => there(stage).map(([, letter]) => letter).sort().join(''),
    names: (stage) => there(stage).map(([id]) => names.get(id)).sort(),
    list: (stage) => there(stage).map(([id, letter]) => `(${letter}) ${names.get(id)}`),
  };
}

// From near a part: what its slip says, where its name is to press, on the picture or under it, and the card once the
// picture is at rest, sharp from near or whole.
const HINT = 'Press a part to go nearer.';
const slipOf = (name, id) => {
  const { name: called, small, about } = PICTURES[name].parts.find((part) => part.id === id);
  return `${called ?? small} ${about}`;
};
const nameOf = (frame, id) => now(frame).locator(`:is(.scene-name, .scene-list .part)[data-id="${id}"]`);
async function rests(frame, near) {
  const wanted = near ? 'sharp' : undefined;
  const scene = now(frame).locator('.scene');
  await until(() => scene.evaluate(({ dataset }) => ({ near: dataset.near, moving: dataset.moving })), (state) => state.near === wanted && state.moving === undefined, near ? 'the part from near' : 'the whole picture');
  await scene.evaluate((e) => Promise.allSettled(e.getAnimations({ subtree: true }).map((fade) => fade.finished)));
  return look(frame);
}

// Every mark of a result on the page, wherever it is: on the card, in the outline, in the bar.
const marks = (frame) => frame.evaluate(() => [...document.querySelectorAll('.disc:is(.right, .wrong, .unsure)')].map((disc) => disc.className));

// ---- From the question to Continue ---------------------------------------------------------------------------------------
// Plays the open card from its question to its last step, back one step and on again, and checks what it shows at each.
// way: the student answers right, wrong and sure of it, right but not sure, or presses Show me. first: it is the first
// picture of the lesson, which says from its proof on that a part can be pressed. review: it is a review card, which ends
// with the proof. keep(state): called at each state. Leaves the main button at Continue.
async function play({ frame, seen, phone }, name, way, { first = false, review = false, keep = async () => {} } = {}) {
  const { guess, caption, simplified, stages = [] } = PICTURES[name];
  const words = wordsOf(name);
  const proof = guess.after ?? 0;
  const about = [caption, simplified].filter(Boolean).join(' ');
  const pressable = first ? `${about} ${HINT}` : about;
  const parts = (stage) => (phone ? { letters: words.letters(stage), names: [], list: words.list(stage) } : { letters: '', names: words.names(stage), list: [] });
  const is = (state, wanted, when) => assert.deepEqual(Object.fromEntries(Object.keys(wanted).map((key) => [key, state[key]])), wanted, `${name}, ${way}: ${when}`);

  // The question: the page with its letters, and nothing that gives a name or the answer away.
  const asked = await at(frame, 0);
  const order = guess.options.map((_, i) => i).sort((a, b) => asked.answers.findIndex((row) => row.endsWith(words.lettered(guess.options[a]))) - asked.answers.findIndex((row) => row.endsWith(words.lettered(guess.options[b]))));
  is(asked, {
    question: words.lettered(guess.q),
    answers: order.map((option, i) => `${i + 1}: ${words.lettered(guess.options[option])}`),
    caption,
    letters: words.letters(0),
    names: [],
    lit: [],
    list: [],
    line: null,
    told: '',
    said: [],
    buttons: ['Show me', 'Check'],
    off: 'Pick an answer first',
  }, 'the question');
  if (!review) assert.deepEqual(order, guess.options.map((_, i) => i), 'the answers are in the order the lesson gives');
  if (simplified) assert.ok(!(await now(frame).textContent()).includes(simplified), 'what is simplified is not on the card yet');
  await keep('question');

  // The answer is given. Until the proof, no word and no mark says how it went, on the card or round it.
  const before = await marks(frame);
  const picked = way === 'seen' ? null : way === 'wrong' ? guess.options.findIndex((_, i) => i !== guess.answer) : guess.answer;
  if (way === 'seen') await now(frame).getByRole('button', { name: 'Show me', exact: true }).click();
  else {
    await now(frame).locator('.opt').nth(order.indexOf(picked)).click();
    await checkAs(frame, { right: 'Think so', wrong: 'Sure', unsure: 'Not sure' }[way]);
  }
  const given = picked === null ? [] : [`${order.indexOf(picked) + 1}: ${words.named(guess.options[picked])}`];
  for (let stage = 0; stage < proof; stage++) {
    const { then = '', say: more = '' } = stages[stage - 1] ?? {};
    const state = await at(frame, stage);
    is(state, { question: words.named(guess.q), answers: given, caption: about, ...parts(stage), told: [then, more].filter(Boolean).join(' '), said: [], buttons: [stages[stage].do], off: '' }, `step ${stage}, before the proof`);
    assert.ok(state.line > 0 && state.line < 0.45, `the line rests left of the thing: ${state.line}`);
    assert.deepEqual(await marks(frame), before, 'nothing on the page is marked yet');
    assert.ok(!(await now(frame).textContent()).includes(words.plain(guess.because).slice(0, 24)), 'the reason is not on the card yet');
    await keep(stage ? `step ${stage}` : 'in 3D');
    await press(frame);
  }

  // The proof: what it shows, and what it says of the answer.
  const proved = await at(frame, proof);
  const on = review || proof === stages.length ? 'Continue' : stages[proof].do;
  const why = words.named(guess.because);
  const back = review || way === 'right' ? '' : ' It comes back at the end.';
  const source = 'Source 1';
  const right = `right: ${words.named(guess.options[guess.answer])}`;
  is(proved, { question: words.named(guess.q), caption: pressable, ...parts(proof), told: stages[proof - 1]?.then ?? '', off: way === 'unsure' ? 'Write why first' : '' }, 'the proof');
  if (way === 'right') is(proved, { answers: [right], said: [`Correct Why: ${why} ${source}`], buttons: [on] }, 'the proof');
  if (way === 'seen') is(proved, { answers: [`${right} Answer`], said: [`The answer ${words.named(guess.options[guess.answer])} Why: ${why}${back} ${source}`], buttons: [on] }, 'the proof');
  if (way === 'wrong') {
    const rows = [[order.indexOf(guess.answer), `${right} Answer`], [order.indexOf(picked), `wrong: ${words.named(guess.options[picked])}`]];
    is(proved, { answers: rows.sort((a, b) => a[0] - b[0]).map(([, row]) => row), said: [`Not quite, and you were sure Why: ${why}${back} ${source}`], buttons: [on] }, 'the proof');
  }
  if (way === 'unsure') {
    is(proved, { answers: [right.replace('right', 'unsure')], said: ['Correct, but you weren’t sure Explain why it is right, in a few words:'], buttons: ['Skip', 'Explain'] }, 'the proof');
    await now(frame).locator('.explain').fill('I saw it.');
    await press(frame);
    is(await look(frame), { said: [`Correct, but you weren’t sure Your reason: “I saw it.” Why it is right: ${why}${back} ${source}`], buttons: ['Ask the tutor to check it', on] }, 'the reason given');
  }
  assert.ok((await marks(frame)).length > before.length, 'now it is marked');
  await keep('proof');
  if (review) return;

  // The steps after the proof, one back from each and on again: their words stand in the place of the answer.
  for (let stage = proof + 1; stage <= stages.length; stage++) {
    const wanted = { caption: pressable, answers: [], ...parts(stage), told: [stages[stage - 1].then, stages[stage - 1].say].filter(Boolean).join(' '), said: [], buttons: ['Back', stages[stage]?.do ?? 'Continue'] };
    await press(frame);
    is(await at(frame, stage), wanted, `step ${stage}`);
    await now(frame).getByRole('button', { name: 'Back', exact: true }).click();
    const again = await at(frame, stage - 1);
    if (stage - 1 === proof) is(again, { answers: proved.answers, said: again.said, told: proved.told, buttons: [on] }, 'back at the proof');
    assert.equal(again.said.length, stage - 1 === proof ? 1 : 0, 'the comment stands at the proof only');
    await press(frame);
    is(await at(frame, stage), wanted, `step ${stage}, again`);
    await keep(`step ${stage}`);
  }
  // What the chat hears of it has the parts' names.
  const { now: told } = JSON.parse(seen.context.at(-1).replace(/^[^{]*/, ''));
  if (picked !== null) assert.deepEqual([told.q, told.answered, told.answer], [guess.q, guess.options[picked], guess.options[guess.answer]].map(words.plain), 'what the chat hears');
}

for (const [k, [theme, width]] of [['light', 717], ['dark', 390], ['dark', 717], ['light', 390]].entries()) {
  test(`the picture shows how the answer went before the page says it, goes on step by step, and comes back when it was missed: ${theme}, ${width}px`, { timeout: 120000 }, async () => {
    const names = Object.keys(TITLES);
    const shots = new Map(names.map((name) => [name, []]));
    await lessonIn({ theme, width, blocks: names.map((name) => block(name)) }, async (host) => {
      const { tab, frame } = host;
      const how = new Map(names.map((name, j) => [name, ['right', 'wrong', 'unsure', 'seen'][(j + k) % 4]]));
      const results = { right: '1 of 1 right first time', wrong: '0 of 1 right first time · 1 back in Review', unsure: '1 of 1 right first time · 1 back in Review', seen: '1 skipped · 1 back in Review' };
      const picture = async (name, state) => SHOTS && shots.get(name).push({ name: `${name}, ${state}`, png: await snap(tab, frame) });
      const keep = (name, pictured = []) => async (state) => {
        await steady(frame);
        const { low } = await lowContrast(frame, '.step[data-state="now"] .cell :is(.cell-h, .q, .scene-tag, .caption, .scene-list, .answers, .scene-told, .band, .acts)', CHATS[theme]);
        assert.deepEqual(low, [], `${name}, ${state}: every text round the drawing can be read`);
        if (pictured.includes(state)) await picture(name, state);
      };
      for (const name of names) {
        await play(host, name, how.get(name), { first: name === names[0], keep: keep(name, ['question', 'proof', `step ${PICTURES[name].stages.length}`]) });
        await now(frame).locator('.scene-range').fill('50');
        await picture(name, 'the line in the middle');
        assert.equal(await label(frame), 'Continue');
        await press(frame);
        assert.equal(await went(frame, `step-${name}`), results[how.get(name)]);
      }
      // Then the review: those that were not right and sure, flat again and with the answers in another order.
      for (const name of names.filter((n) => how.get(n) !== 'right')) {
        await play(host, name, 'right', { review: true, keep: keep(name) });
        // From near a part of it the review goes on as well.
        const { parts } = PICTURES[name];
        const [part] = parts.filter((p) => p.name && wordsOf(name).names(PICTURES[name].guess.after ?? 0).includes(p.name));
        await nameOf(frame, part.id).click();
        assert.equal((await rests(frame, true)).near, slipOf(name, part.id));
        await press(frame);
        assert.match(await went(frame, `step-${name}-0-review`), /^right this time/);
      }
    });
    if (SHOTS) await saveSheet(width < 600 ? `scene-phone-${theme}` : `scene-${theme}`, [...shots.values()], width < 600 ? width : 560);
  });
}

// ---- With the keys, and with movement --------------------------------------------------------------------------------------
// In the page, from here on: how often something was drawn; where the line was in each frame; and at each press of a key
// what the main button, the words of the step and the slip say in the very next frame, and how much was drawn by then.
function watch() {
  const seen = (window.__seen = { drawn: 0, line: [], presses: [] });
  const { putImageData } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.putImageData = function (...given) {
    seen.drawn += 1;
    return putImageData.apply(this, given);
  };
  const card = () => document.querySelector('.step[data-state="now"] .cell');
  addEventListener('keydown', () => {
    const before = seen.drawn;
    requestAnimationFrame(() => {
      const words = (selector) => card().querySelector(`${selector}:not([hidden])`)?.textContent ?? '';
      seen.presses.push({ button: words('.go-label'), told: words('.scene-told'), near: words('.scene-slip'), drawn: seen.drawn - before });
    });
  }, true);
  const each = () => {
    const x = parseFloat(card().querySelector('.scene')?.style.getPropertyValue('--scene-x'));
    if (x !== seen.line.at(-1)) seen.line.push(x);
    requestAnimationFrame(each);
  };
  each();
}
const watched = (frame) => frame.evaluate(() => window.__seen);

test('the keys alone go from the question to Continue: 1 to 3 pick, a letter picks nothing, and at every press the words are there before anything is drawn', { timeout: 60000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock'), note('after')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    await frame.evaluate(watch);
    const key = async (name) => {
      await tab.keyboard.press(name);
      await frame.evaluate(() => new Promise((shown) => requestAnimationFrame(shown)));
    };
    const picked = () => now(frame).locator('.opt input').evaluateAll((all) => all.findIndex((radio) => radio.checked));
    for (const letter of ['b', 'a', 'h', '4']) {
      await key(letter);
      assert.equal(await picked(), -1, `${letter} picks nothing: the parts have the letters, and there are three answers`);
    }
    for (const [name, k] of [['3', 2], ['2', 1], ['1', 0]]) {
      await key(name);
      assert.equal(await picked(), k, `${name} picks the answer with that number`);
    }
    await frame.evaluate(() => (window.__seen.presses = []));
    await key('Enter'); // Check
    // While the line crosses, the button says what comes next, keeps the keyboard and waits.
    await key('Enter');
    await key('Enter');
    const { stages } = PICTURES.lock;
    assert.deepEqual(await primary(frame).evaluate((go) => [go.getAttribute('aria-busy'), go === document.activeElement, go.querySelector('.go-label').textContent]), ['true', true, stages[0].do]);
    assert.equal((await at(frame, 0)).told, '', 'Enter did nothing while the line crossed');
    await key('Enter');
    await at(frame, 1);
    await key('Enter');
    await at(frame, 2);
    const { presses, line } = await watched(frame);
    const waits = { button: stages[0].do, told: '', near: '', drawn: 0 };
    assert.deepEqual(presses, [waits, waits, waits, { ...waits, button: stages[1].do, told: stages[0].then }, { ...waits, button: 'Continue', told: stages[1].then + stages[1].say }], 'what each press changed by the next frame');
    // The line crossed once, from the right edge to its place left of the thing, and stayed there.
    assert.ok(line.length > 5 && line.every((x, i) => !i || x < line[i - 1]), `the line went from the right to the left: ${line.map(Math.round)}`);
    await key('Enter');
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-after', 'Continue to open the next step');
  });
});

test('a student who asked for less motion sees the line in its place and each step done at once', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame }) => {
    await at(frame, 0);
    await frame.evaluate(watch);
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    const { line } = await at(frame, 0);
    await press(frame);
    await at(frame, 1);
    const seen = await watched(frame);
    const wide = await now(frame).locator('.scene').evaluate((scene) => scene.clientWidth);
    assert.deepEqual(seen.line, [wide, line * wide], 'the line was never on its way');
    assert.equal(seen.drawn, 3, 'the step was drawn once: its page, roughly in 3D, and sharp');
  });
});

// ---- For a screen reader ---------------------------------------------------------------------------------------------------
test('a screen reader hears the question with the names of the parts, then what is in 3D, what each step did, and how the answer went, in that order', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    const { guess, caption, simplified, stages } = PICTURES.lock;
    const { plain } = wordsOf('lock');
    const answers = now(frame).getByRole('radiogroup', { name: guess.q, exact: true });
    assert.equal(await answers.evaluate((group) => document.getElementById(group.getAttribute('aria-describedby')).textContent), caption, 'the caption is read with the answers');
    for (const option of guess.options) assert.equal(await answers.getByRole('radio', { name: plain(option), exact: true }).count(), 1, `an answer is read as “${plain(option)}”`);
    const read = await now(frame).locator('.body').ariaSnapshot();
    assert.doesNotMatch(read, /slider|img|text: [A-F]\b|Textbook/, 'the drawing and its letters are not read, and there is no line yet');

    await frame.evaluate(() => {
      window.__heard = [];
      const aloud = document.getElementById('announce');
      new MutationObserver(() => aloud.textContent && window.__heard.push(aloud.textContent)).observe(aloud, { childList: true, characterData: true, subtree: true });
    });
    await answers.getByRole('radio').nth(1).check();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    await press(frame);
    await at(frame, 1);
    await press(frame);
    await at(frame, 2);
    const heard = (await frame.evaluate(() => window.__heard)).join(' ');
    const order = [simplified, 'Now in 3D: Body, Plug, Lower pin, Upper pin, Spring.', stages[0].then, 'Not quite', `Why: ${plain(guess.because)}`, stages[1].then, stages[1].say];
    let from = 0;
    for (const words of order) {
      const place = heard.indexOf(words, from);
      assert.ok(place >= 0, `"${words}" comes after what was said before it: ${heard}`);
      from = place + words.length;
    }
    const line = now(frame).getByRole('slider', { name: 'Line between the textbook page and 3D' });
    assert.match(await line.getAttribute('aria-valuetext'), /^\d+% textbook, \d+% 3D$/);
  });
});

// ---- What changes while a picture is shown -------------------------------------------------------------------------------------
// What the picture looks like, in short: its colours' name, its size and that of its names, where the line is, and its dots.
const drawing = (frame) =>
  frame.evaluate(() => {
    const scene = document.querySelector('.step[data-state="now"] .scene');
    const box = scene.getBoundingClientRect();
    const dots = [...scene.querySelectorAll('canvas:not(.scene-veil)')].map((canvas) => {
      let sum = 7;
      for (const dot of new Uint32Array(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.buffer)) sum = (Math.imul(sum, 31) + dot) | 0;
      return `${canvas.width}x${canvas.height}:${sum}`;
    });
    const names = [...scene.querySelectorAll('.scene-name')].map((name) => name.getBoundingClientRect());
    return {
      paper: scene.style.getPropertyValue('--scene-paper'),
      wide: scene.clientWidth,
      high: scene.clientHeight,
      fits: Math.round(box.width) === Math.round(scene.parentElement.getBoundingClientRect().width),
      inside: names.every((name) => name.left >= box.left && name.right <= box.right && name.top >= box.top && name.bottom <= box.bottom),
      apart: names.every((a, i) => names.every((b, j) => i >= j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 2 || b.bottom <= a.top + 2)),
      named: names.length,
      size: parseFloat(getComputedStyle(scene).fontSize),
      line: parseFloat(scene.style.getPropertyValue('--scene-x')) / scene.clientWidth,
      dots: dots.join(' '),
    };
  });

test('a picture keeps its step, its line and its names when the theme, the width or the text size changes', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame, setContext }) => {
    // Another look, and what the picture is like once it is drawn in it.
    const after = async (stage, change, ok, what) => {
      await change();
      await until(() => drawing(frame), ok, what);
      const state = await at(frame, stage);
      const seen = await drawing(frame);
      assert.ok(seen.fits && seen.inside && seen.apart, `${what}: every name is on the picture and clear of the others: ${JSON.stringify(seen)}`);
      return { ...seen, state };
    };
    await at(frame, 0);
    const asked = await drawing(frame);
    const dark = await after(0, () => setContext(claude('dark')), (d) => d.paper === LOOKS.dark.paper, 'dark, before the answer');
    assert.ok(dark.dots !== asked.dots && dark.high === asked.high, 'the page is drawn in the other colours, as high as before');
    const light = await after(0, () => setContext(claude('light')), (d) => d.paper === LOOKS.light.paper, 'light again');
    assert.deepEqual([light.dots, light.high], [asked.dots, asked.high], 'and back as it was');

    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    await press(frame);
    const step = await at(frame, 1);
    const rests = await drawing(frame);
    const shots = [];
    for (const [change, ok, what] of [
      [() => setContext(claude('dark')), (d) => d.paper === LOOKS.dark.paper, 'dark, after the answer'],
      [() => setWidth(tab, frame, 640), (d) => d.wide < rests.wide, 'narrower'],
      [() => choose(frame, 'Larger'), (d) => d.size > rests.size * 1.2, 'larger text'],
      [() => setWidth(tab, frame, 380), (d) => d.named === 0, 'as narrow as a phone'],
    ]) {
      const { state, line } = await after(1, change, ok, what);
      assert.deepEqual([state.told, state.said, state.buttons], [step.told, step.said, step.buttons], `${what}: the step is the same`);
      assert.ok(line > 0 && line < 0.3, `${what}: the line still rests left of the thing: ${line}`);
      if (SHOTS) shots.push([{ name: `lock, ${what}`, png: await snap(tab, frame) }]);
    }
    if (SHOTS) await saveSheet('scene-large', shots.slice(2), 640); // the two in larger text
    assert.deepEqual((await look(frame)).list, wordsOf('lock').list(1), 'its names stand under it now');
    await choose(frame, 'Normal');
    await setWidth(tab, frame, 717);
    await setContext(claude('light'));
    const back = await after(1, () => {}, (d) => d.paper === LOOKS.light.paper && d.wide === rests.wide && d.size === rests.size, 'as at first');
    assert.deepEqual([back.dots, back.high, back.line], [rests.dots, rests.high, rests.line], 'the same picture as before all that');
    // A line the student has moved keeps its share of the width.
    await now(frame).locator('.scene-range').fill('50');
    const half = await after(1, () => setWidth(tab, frame, 640), (d) => d.wide < rests.wide, 'narrower, with the line in the middle');
    assert.ok(Math.abs(half.line - 0.5) < 0.01, `the line is still in the middle: ${half.line}`);
  });
});
// Picks something in the settings, by its words there.
async function choose(frame, words) {
  const open = frame.locator('#settings-btn:visible');
  await open.click();
  await frame.locator('#settings').getByRole('radio', { name: words, exact: true }).check();
  await open.click();
  await steady(frame);
}

test('an answer that is checked while the picture is being drawn in another look still gets its 3D', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame }) => {
    await at(frame, 0);
    await now(frame).locator('.opt').first().click();
    // Larger text and then Check, with nothing drawn in between.
    await frame.evaluate(() => {
      document.querySelector('#settings [name="text"][value="larger"]').click();
      document.querySelector('.step[data-state="now"] [data-primary]').click();
    });
    const state = await at(frame, 0);
    assert.deepEqual([state.names, state.buttons], [wordsOf('lock').names(0), [PICTURES.lock.stages[0].do]]);
  });
});

test('an answer that is left before its proof counts as it was given, says nothing more, and shows its proof when the student is back', { timeout: 60000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock'), note('after')] }, async ({ frame }) => {
    const { guess, stages } = PICTURES.lock;
    const { named } = wordsOf('lock');
    await at(frame, 0);
    await now(frame).locator('.opt').nth(1).click();
    await checkAs(frame, 'Think so'); // and off, while the line crosses
    await frame.locator('body').press('Alt+ArrowRight');
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-after', 'the next step');
    assert.equal(await went(frame, 'step-lock'), '0 of 1 right first time · 1 back in Review');
    assert.doesNotMatch(await said(frame), /Not quite|Why/, 'how it went is not read out on the way to another step');
    await frame.locator('body').press('Alt+ArrowLeft');
    const state = await at(frame, 1);
    assert.deepEqual([state.answers, state.told, state.said, state.buttons], [
      [`right: ${named(guess.options[0])} Answer`, `wrong: ${named(guess.options[1])}`],
      stages[0].then,
      [`Not quite Why: ${named(guess.because)} It comes back at the end. Source 1`],
      [stages[1].do],
    ]);
    assert.ok(state.line > 0 && state.line < 0.3, `the line is in its place: ${state.line}`);
  });
});

// ---- The line ----------------------------------------------------------------------------------------------------------------
test('the line goes to both ends under a mouse, a finger and the arrow keys, and a finger on the picture itself scrolls the page', { timeout: 90000 }, async () => {
  const answered = async (host) => {
    await at(host.frame, 0);
    await now(host.frame).locator('.opt').first().click();
    await checkAs(host.frame, 'Think so');
    await at(host.frame, 0);
    const scene = now(host.frame).locator('.scene');
    await scene.scrollIntoViewIfNeeded();
    const place = async () => {
      const box = await scene.boundingBox();
      const { line } = await look(host.frame);
      return { box, x: box.x + line * box.width, y: box.y + box.height / 2, line };
    };
    const says = () => scene.locator('.scene-range').getAttribute('aria-valuetext');
    const tags = () => scene.locator('.scene-tag').evaluateAll((all) => all.filter((tag) => !tag.hidden).map((tag) => tag.textContent).join(' | '));
    return { scene, place, says, tags };
  };
  // Pulls the line to the right end, past it, to the left end, and a little back: what it says there, and the words beside it.
  const pulled = async ({ place, says, tags }, hand) => {
    const { box, x, y, line } = await place();
    await hand('down', x, y);
    await hand('move', x + 2, y);
    assert.equal((await place()).line, line, 'a hand that hardly moved has not moved the line');
    for (const [to, words, beside] of [[box.x + box.width + 40, 'All textbook', 'Textbook'], [box.x - 40, 'All 3D', '3D'], [box.x + box.width / 2, '50% textbook, 50% 3D', 'Textbook | 3D']]) {
      await hand('move', to, y);
      await until(says, (now) => now === words, `the line to say “${words}”`);
      assert.equal(await tags(), beside);
    }
    await hand('up', box.x + box.width / 2, y);
    await hand('move', box.x + 10, y);
    assert.equal(await says(), '50% textbook, 50% 3D', 'let go, it stays where it is');
  };

  await lessonIn({ blocks: [block('lock')] }, async (host) => {
    const { tab, frame } = host;
    const line = await answered(host);
    await pulled(line, async (what, x, y) => (what === 'move' ? tab.mouse.move(x, y) : what === 'down' ? tab.mouse.move(x, y).then(() => tab.mouse.down()) : tab.mouse.up()));
    // A step leaves a line that was moved where it is.
    await press(frame);
    assert.equal(Math.round((await at(frame, 1)).line * 100), 50);
    const range = line.scene.locator('.scene-range');
    await range.focus();
    assert.ok(await line.scene.locator('.scene-grip').evaluate((grip) => parseFloat(getComputedStyle(grip).outlineWidth)) >= 2, 'the grip shows where the keyboard is');
    for (const [name, words] of [['ArrowRight', '51% textbook, 49% 3D'], ['ArrowLeft', '50% textbook, 50% 3D'], ['End', 'All textbook'], ['Home', 'All 3D']]) {
      await tab.keyboard.press(name);
      assert.equal(await line.says(), words, name);
    }
  });

  await lessonIn({ width: 390, theme: 'dark', blocks: [block('lock')] }, async (host) => {
    const { tab, frame, setContext } = host;
    const line = await answered(host);
    const cdp = await tab.context().newCDPSession(tab);
    const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await pulled(line, async (what, x, y) => (what === 'move' && !line.down ? null : ((line.down = what !== 'up'), finger({ down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[what], x, y))));
    // In a chat that keeps the frame shorter than the page, a finger that goes up over the picture scrolls it, and no more.
    setContext({ containerDimensions: { maxHeight: 560 } });
    await until(() => frame.evaluate(() => innerHeight), (high) => high === 560, 'the frame to be short');
    await frame.evaluate(() => scrollTo(0, 0));
    const { box, y } = await line.place();
    assert.ok(y < 560, `the middle of the picture is in the frame: ${y}`);
    const x = box.x + box.width * 0.75;
    await finger('touchStart', x, y);
    for (let up = 12; up <= 120; up += 12) await finger('touchMove', x, y - up);
    await finger('touchEnd');
    await until(() => frame.evaluate(() => scrollY), (down) => down > 40, 'the page to scroll');
    assert.equal(await line.says(), '50% textbook, 50% 3D', 'the line has not moved');
  });
});

// ---- Near a part ---------------------------------------------------------------------------------------------------------------
// Answers the lock right, and goes to its proof. From there on its parts can be pressed.
async function toProof(frame) {
  await at(frame, 0);
  await now(frame).locator('.opt').first().click();
  await checkAs(frame, 'Think so');
  await at(frame, 0);
  await press(frame);
  return at(frame, 1);
}
// Where a part is in the window: the dot that the line of its name ends in.
async function dotOf(frame, id) {
  const { x, y, width, height } = await now(frame).locator(`.mark[data-id="${id}"] .tip:visible`).boundingBox();
  return [x + width / 2, y + height / 2];
}
// A place in the window where the picture from near shows nothing but its paper, for as far as a mouse can miss a part.
async function beside(tab, frame) {
  const [x, y] = await now(frame).locator('.scene').evaluate((scene) => {
    const canvas = scene.querySelector('.scene-close canvas');
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const k = canvas.width / width;
    const pen = canvas.getContext('2d');
    for (let y = 24; y < height - 24; y += 8)
      for (let x = 24; x < width - 24; x += 8) {
        const dots = pen.getImageData((x - 9) * k, (y - 9) * k, 18 * k, 18 * k).data;
        const free = dots.every((value, i) => i % 4 !== 3 || !value);
        if (free && !document.elementFromPoint(left + x, top + y).closest('button, .scene-slip')) return [left + x, top + y];
      }
    return null;
  });
  const chat = await tab.locator('#f').boundingBox();
  return [chat.x + x, chat.y + y];
}
// A place in the window on what is drawn from near, so close to the way back that a browser gives a finger's press there to that.
async function nextToBack(tab, frame) {
  const [x, y] = await now(frame).locator('.scene').evaluate((scene) => {
    const canvas = scene.querySelector('.scene-close canvas');
    const { left, top, width } = canvas.getBoundingClientRect();
    const back = scene.querySelector('.scene-back').getBoundingClientRect();
    const k = canvas.width / width;
    const right = Array.from({ length: 8 }, (_, i) => [back.right + 6, back.top + ((i + 0.5) / 8) * back.height]);
    const below = Array.from({ length: 24 }, (_, i) => [back.left + ((i + 0.5) / 24) * back.width, back.bottom + 6]);
    return [...below, ...right].find(([x, y]) => canvas.getContext('2d').getImageData((x - left) * k, (y - top) * k, 1, 1).data[3] === 255);
  });
  const chat = await tab.locator('#f').boundingBox();
  return [chat.x + x, chat.y + y];
}
// How much larger than in the whole picture things are, and whether every name, the slip and the way back are on the
// picture and clear of each other.
const fromNear = (frame) =>
  now(frame).locator('.scene').evaluate((scene) => {
    const all = [...scene.querySelectorAll('.scene-name, .scene-slip, .scene-back')].map((e) => e.getBoundingClientRect());
    const box = scene.getBoundingClientRect();
    return {
      times: new DOMMatrix(scene.querySelector('.scene-world').style.transform).a,
      inside: all.every((e) => e.left >= box.left && e.right <= box.right && e.top >= box.top && e.bottom <= box.bottom),
      apart: all.every((a, i) => all.every((b, j) => i >= j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)),
    };
  });

for (const [theme, width] of [['light', 717], ['dark', 390]]) {
  test(`from the proof on a press on a part goes near it, on to another and back again, and before that it does nothing: ${theme}, ${width}px`, { timeout: 120000 }, async () => {
    await lessonIn({ theme, width, moves: true, blocks: [block('lock')] }, async ({ tab, frame, phone }) => {
      const hit = ([x, y]) => (phone ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y));
      const names = PICTURES.lock.parts.map((part) => part.name ?? part.small);
      // Before the answer, and before the proof.
      const nothing = async (stage, when) => {
        const before = await at(frame, stage);
        await hit(await dotOf(frame, 'upper'));
        assert.deepEqual(await look(frame), before, `a press does nothing ${when}`);
        assert.equal(await now(frame).locator('.scene').evaluate((scene) => scene.dataset.near ?? scene.dataset.moving ?? null), null, when);
      };
      await nothing(0, 'before the answer');
      await now(frame).locator('.opt').first().click();
      await checkAs(frame, 'Think so');
      await nothing(0, 'before the proof');
      await press(frame);
      const whole = await at(frame, 1);
      assert.ok(whole.caption.endsWith(HINT));
      const seen = async (id, what) => {
        const card = await rests(frame, true);
        assert.equal(card.near, slipOf('lock', id), what);
        const { times, inside, apart } = await fromNear(frame);
        assert.ok(times >= 1.7 && times <= 6 && inside && apart, `${what}: ${JSON.stringify({ times, inside, apart })}`);
        assert.ok(card.names.length >= 2 && card.names.every((name) => names.includes(name) && !card.near.startsWith(name)), `${what}: what else is in view has its name: ${card.names}`);
        assert.deepEqual({ ...card, near: '', names: whole.names, letters: whole.letters, lit: whole.lit, line: whole.line }, whole, `${what}: the rest of the card is as it was`);
        assert.equal(card.line, null, `${what}: the line is out of the way`);
        const { low } = await lowContrast(frame, '.step[data-state="now"] :is(.scene-name, .scene-slip, .scene-back)', CHATS[theme]);
        assert.deepEqual(low, [], what);
      };
      const back = async (what) => assert.deepEqual(await rests(frame, false), whole, `${what}: the whole picture again, with its line where it was`);

      // On the part itself, then on another that is in view, then on a name there.
      await hit(await dotOf(frame, 'upper'));
      await seen('upper', 'a press on a part');
      const inView = await now(frame).locator('.scene-name').evaluateAll((all) => all.map((name) => name.dataset.id));
      const another = inView.find((id) => PICTURES.lock.parts.find((part) => part.id === id).name);
      await hit(await dotOf(frame, another));
      await seen(another, 'on to another');
      const name = now(frame).locator('.scene-name').last();
      const next = await name.getAttribute('data-id');
      await (phone ? name.tap() : name.click());
      await seen(next, 'and by a name there');
      await now(frame).getByRole('button', { name: 'Whole picture' }).click();
      await back('Whole picture');
      // By a name of the whole picture: under it on a phone, where a finger needs more room.
      const spring = nameOf(frame, 'spring');
      if (phone) {
        const { height } = await spring.boundingBox();
        assert.ok(height >= 44, `a name under the picture is as high as a finger needs: ${height}`);
        await spring.tap();
      } else await spring.click();
      await seen('spring', 'a press on a name');
      await tab.keyboard.press('Escape');
      await back('Escape');
      if (phone) {
        // The letters are pressed as the parts are; and the name of the part one is near leads back.
        const { x, y } = await now(frame).locator('.mark[data-id="body"] .ring').boundingBox();
        await hit([x + 8, y + 8]);
        await seen('body', 'a press on a letter');
        assert.equal(await nameOf(frame, 'body').last().getAttribute('aria-current'), 'true');
        await nameOf(frame, 'body').last().tap();
        await back('its own name again');
        await nameOf(frame, 'body').last().tap();
        await seen('body', 'and once more');
        await hit(await nextToBack(tab, frame));
        assert.ok((await rests(frame, true)).near, 'a finger on a part beside the way back has pressed the part');
      } else {
        await hit(await dotOf(frame, 'plug'));
        await seen('plug', 'near once more');
        await hit(await beside(tab, frame));
        await back('a press beside the thing');
      }
    });
  });
}

test('a mouse that points at a part or a name marks both; a press that moved, one on the grip of the line, and the second of two go nowhere', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame, setContext }) => {
    const whole = await toProof(frame);
    const marked = () => now(frame).locator('.scene').evaluate((scene) => [scene.dataset.aim === 'true', [...scene.querySelectorAll('.scene-name.on')].map((name) => name.textContent).join()]);
    const [x, y] = await dotOf(frame, 'plug');
    await tab.mouse.move(x, y);
    await tab.mouse.move(x + 1, y);
    assert.deepEqual(await marked(), [true, 'Plug'], 'the part');
    for (const look of ['dark', 'light']) {
      await setContext(claude(look));
      await until(() => drawing(frame), ({ paper }) => paper === LOOKS[look].paper, `the picture to be ${look}`);
      await at(frame, 1);
      assert.deepEqual(await marked(), [false, ''], `drawn again, ${look}, it has no marks of before under a hand that rests`);
      await tab.mouse.move(x, y);
      await tab.mouse.move(x + 1, y);
      assert.deepEqual(await marked(), [true, 'Plug'], 'and has them once the hand moves');
    }
    await nameOf(frame, 'spring').hover();
    assert.deepEqual(await marked(), [true, 'Spring'], 'the name');
    await now(frame).locator('.caption').hover();
    assert.deepEqual(await marked(), [false, '']);

    await tab.mouse.move(x, y);
    await tab.mouse.down();
    await tab.mouse.move(x + 12, y + 3);
    await tab.mouse.up();
    assert.deepEqual(await rests(frame, false), whole, 'a hand that moved has not pressed');
    await now(frame).locator('.scene-grip').click();
    assert.deepEqual(await rests(frame, false), whole, 'nor has one that took the line');
    await tab.mouse.dblclick(x, y);
    assert.equal((await rests(frame, true)).near, slipOf('lock', 'plug'), 'pressed twice, it goes near once');
    await now(frame).getByRole('button', { name: 'Whole picture' }).click();
    assert.deepEqual(await rests(frame, false), whole);
    await nameOf(frame, 'plug').evaluate((name) => [name, name.closest('.scene').querySelector('.scene-back')].forEach((it) => it.click()));
    assert.equal((await rests(frame, true)).near, slipOf('lock', 'plug'), 'also where the way back comes up under the second press');
  });
});

for (const width of [717, 390]) {
  test(`with the keys: the names in their order, Enter goes near, Escape comes back to the name, and the words are there first: ${width}px`, { timeout: 60000 }, async () => {
    await lessonIn({ width, moves: true, blocks: [block('lock')] }, async ({ tab, frame }) => {
      const whole = await toProof(frame);
      const names = now(frame).locator('.scene-name, .scene-list .part');
      const places = await names.evaluateAll((all) => all.map((name) => ({ name: name.textContent, column: name.matches('.left') ? 0 : 1, top: name.getBoundingClientRect().top })));
      if (width === 717) assert.deepEqual(places, [...places].sort((a, b) => a.column - b.column || a.top - b.top), 'down the left side, then down the right');
      const focused = () => frame.evaluate(() => document.activeElement.textContent.trim());
      await names.first().focus();
      for (const { name } of places) {
        assert.equal(await focused(), name);
        await tab.keyboard.press('Tab');
      }
      const upper = nameOf(frame, 'upper');
      await upper.focus();
      await frame.evaluate(watch);
      const key = async (name) => {
        await tab.keyboard.press(name);
        await frame.evaluate(() => new Promise((shown) => requestAnimationFrame(shown)));
      };
      await key('Enter');
      const [first] = (await watched(frame)).presses;
      assert.deepEqual([first.near, first.drawn], [slipOf('lock', 'upper'), 0], 'what the part is stands there in the next frame, before anything is drawn');
      assert.equal(await focused(), 'Whole picture');
      const near = await rests(frame, true);
      // On to what else is in view, each by its name.
      await key('Tab');
      const next = await focused();
      assert.ok(near.names.includes(next), `after the way back come the names in view: ${next}`);
      await key('Enter');
      assert.ok((await rests(frame, true)).near.startsWith(next));
      assert.equal(await focused(), 'Whole picture');
      await key('Escape');
      assert.equal(await focused(), 'Upper pin', 'the keyboard is back on the name it left from');
      assert.deepEqual(await rests(frame, false), whole);
      await key('Enter');
      await rests(frame, true);
      await key('Enter'); // on Whole picture
      assert.deepEqual(await rests(frame, false), whole);
      assert.equal(await focused(), 'Upper pin');
    });
  });
}

test('Escape closes what lies over the card, then goes back from a part, then to the chat; in the whole lesson first in the picture the student is in', { timeout: 90000 }, async () => {
  await lessonIn({ blocks: [block('lock'), block('roman-bath')] }, async ({ tab, frame }) => {
    await tab.setViewportSize({ width: 860, height: 700 });
    await frame.locator('#full-btn:visible, #full-top:visible').click();
    const display = () => frame.evaluate(() => document.documentElement.dataset.display);
    await until(display, (d) => d === 'fullscreen', 'full screen');
    await toProof(frame);
    await nameOf(frame, 'plug').click();
    const near = await rests(frame, true);
    await frame.locator('#settings-btn:visible').click();
    await tab.keyboard.press('Escape');
    assert.ok(await frame.locator('#settings').isHidden(), 'the settings are closed');
    assert.deepEqual(await rests(frame, true), near, 'and the part is still there');
    await tab.keyboard.press('Escape');
    assert.equal((await rests(frame, false)).near, '');
    assert.equal(await display(), 'fullscreen');
    await tab.keyboard.press('Escape');
    await until(display, (d) => d !== 'fullscreen', 'the chat');

    // Two pictures on one page, a part of each from near.
    await frame.locator('#full-btn:visible, #full-top:visible').click();
    await until(display, (d) => d === 'fullscreen', 'full screen');
    await choose(frame, 'The whole lesson');
    const scene = (name) => frame.locator(`#step-${name} .scene`);
    const state = async () => Object.fromEntries(await Promise.all(['lock', 'roman-bath'].map(async (name) => [name, await scene(name).evaluate(({ dataset }) => dataset.near ?? dataset.moving ?? 'whole')])));
    const bath = frame.locator('#step-roman-bath');
    await bath.locator('.opt').first().click();
    await bath.locator('[data-primary]').click();
    await until(() => bath.locator('.band').isVisible(), Boolean, 'the proof of the bath');
    const bothNear = async () => {
      for (const [name, id] of [['lock', 'plug'], ['roman-bath', 'floor']]) await scene(name).locator(`.scene-name[data-id="${id}"]`).click();
      await until(state, (all) => all.lock === 'sharp' && all['roman-bath'] === 'sharp', 'both from near');
    };
    const escapes = async (first, then) => {
      await tab.keyboard.press('Escape');
      await until(state, (all) => all[first] === 'whole', `${first}, whole`);
      assert.equal((await state())[then], 'sharp', `${then} is left as it was`);
      await tab.keyboard.press('Escape');
      await until(state, (all) => all[then] === 'whole', `then ${then}`);
    };
    await bothNear();
    await escapes('roman-bath', 'lock'); // the one gone near last
    await bothNear();
    await scene('lock').locator('.scene-back').focus();
    await escapes('lock', 'roman-bath'); // the one that the keyboard is in
    assert.equal(await display(), 'fullscreen');
  });
});

test('for a screen reader the parts are buttons once they can be pressed, and near one it hears its name and what it does', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame }) => {
    const read = () => now(frame).locator('.scene').ariaSnapshot();
    const buttons = async () => [...(await read()).matchAll(/- button "([^"]+)"/g)].map(([, name]) => name);
    // The names that can be reached at all: what is inert can't be, by the keyboard or by a screen reader.
    const reached = () =>
      now(frame).locator('.scene-name').evaluateAll((all) =>
        all.filter((name) => {
          name.focus();
          return document.activeElement === name;
        }).length,
      );
    await at(frame, 0);
    assert.equal(await reached(), 0, 'none at the question');
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    assert.equal(await reached(), 0, 'nor before the proof');
    await press(frame);
    await at(frame, 1);
    const names = wordsOf('lock').names(1);
    assert.equal(await reached(), names.length);
    assert.deepEqual((await buttons()).sort(), names);
    assert.match(await read(), /slider "Line between the textbook page and 3D"/);

    const { name, about } = PICTURES.lock.parts.find((part) => part.id === 'upper');
    await nameOf(frame, 'upper').focus();
    await tab.keyboard.press('Enter');
    const near = await rests(frame, true);
    assert.equal(await said(frame), `${name}. ${about}`);
    const [first, ...others] = await buttons();
    assert.deepEqual([first, ...others.sort()], ['Whole picture', ...near.names], 'the way back comes first, then what else is in view');
    const aloud = await read();
    assert.ok(aloud.includes(name) && aloud.includes(about), aloud);
    assert.doesNotMatch(aloud, /slider|img/, 'the line is out of the way, and the drawing itself is not read');
  });
});

test('a name that only the page or only the 3D can point at shows on that side of the line alone', { timeout: 60000 }, async () => {
  // In 3D the ball bulges out of the page, before the coin that lies under it.
  const parts = [{ id: 'ball', name: 'Ball', shape: 'oval', at: [0, 6], size: [10, 10], tone: 'red' }, { id: 'coin', name: 'Coin', shape: 'box', at: [0, 0.8], size: [1.6, 0.35], tone: 'grey' }];
  const picture = { v: 1, id: 'ball', caption: 'A ball on a coin.', guess: { q: 'Is {ball} whole?', options: ['Yes', 'No'], answer: 0, because: 'It is a ball.' }, parts };
  await lessonIn({ blocks: [block('lock', { picture })] }, async ({ tab, frame }) => {
    await at(frame, 0);
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    const range = now(frame).locator('.scene-range');
    for (const [key, names] of [['End', ['Ball', 'Coin']], ['Home', ['Ball']]]) {
      await range.press(key);
      assert.deepEqual((await look(frame)).names, names, key);
    }
    assert.equal(await now(frame).locator('.mark[data-id="coin"]').evaluate((mark) => getComputedStyle(mark).visibility), 'hidden', 'nor is there a line to it');
  });
});

test('the next step and Back go from a part to the whole picture first, and Continue leaves nothing behind', { timeout: 60000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock'), note('after')] }, async ({ tab, frame }) => {
    const { stages } = PICTURES.lock;
    const whole = await toProof(frame);
    const near = async (id) => {
      await nameOf(frame, id).click();
      return rests(frame, true);
    };
    await near('upper');
    await frame.evaluate(watch);
    await primary(frame).focus();
    await tab.keyboard.press('Enter');
    await frame.evaluate(() => new Promise((shown) => requestAnimationFrame(shown)));
    assert.deepEqual((await watched(frame)).presses, [{ button: 'Continue', told: stages[1].then + stages[1].say, near: '', drawn: 0 }], 'the words of the step are there in the next frame');
    const last = await at(frame, 2);
    assert.deepEqual([last.near, last.names, last.line], ['', wordsOf('lock').names(2), whole.line], 'the step, in the whole picture');
    await near('plug');
    await now(frame).getByRole('button', { name: 'Back', exact: true }).click();
    assert.deepEqual(await at(frame, 1), whole, 'and back');
    await press(frame);
    await at(frame, 2);
    await near('key');
    await press(frame);
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-after', 'Continue to open the next step');
    await frame.locator('body').press('Alt+ArrowLeft');
    await at(frame, 2);
    assert.deepEqual(await rests(frame, false), last, 'the picture is whole when the student is back');
  });

  // On a phone the names can be pressed at any moment. One that is pressed while a step waits for the way back goes nowhere.
  await lessonIn({ width: 390, moves: true, blocks: [block('lock')] }, async ({ frame }) => {
    await toProof(frame);
    await nameOf(frame, 'upper').click();
    await rests(frame, true);
    await now(frame).evaluate((card) => ['[data-primary]', '.scene-list .part[data-id="plug"]'].forEach((it) => card.querySelector(it).click()));
    const last = await at(frame, 2);
    const { then, say } = PICTURES.lock.stages[1];
    assert.deepEqual([last.near, last.told], ['', `${then} ${say}`]);
  });
});

test('a student who asked for less motion is there at once', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame }) => {
    const whole = await toProof(frame);
    const switched = (selector) =>
      frame.evaluate((to) => {
        const scene = document.querySelector('.step[data-state="now"] .scene');
        const pressed = scene.querySelector(to);
        const { x: clientX, y: clientY } = pressed.getBoundingClientRect();
        pressed.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
        return new Promise((shown) => requestAnimationFrame(() => shown([document.getAnimations().length, new DOMMatrix(getComputedStyle(scene.querySelector('.scene-world')).transform).a])));
      }, selector);
    const [glides, times] = await switched('.scene-name[data-id="upper"]');
    assert.ok(!glides && times >= 2, `nothing moves, and it is ${times} times larger in the next frame`);
    await rests(frame, true);
    assert.deepEqual(await switched('.scene-back'), [0, 1]);
    assert.deepEqual(await rests(frame, false), whole);
  });
});

test('from near a part the picture follows a change of theme, width and text size, and going near ten times leaves nothing behind', { timeout: 90000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame, setContext }) => {
    const whole = await toProof(frame);
    const first = await drawing(frame);
    await nameOf(frame, 'upper').click();
    const { near } = await rests(frame, true);
    const shots = new Map();
    const picture = async (what) => SHOTS && shots.set(what, { name: `lock, near a part, ${what}`, png: await snap(tab, frame) });
    await picture('light');
    for (const [change, ok, what] of [
      [() => setContext(claude('dark')), (d) => d.paper === LOOKS.dark.paper, 'dark'],
      [() => setWidth(tab, frame, 640), (d) => d.wide < first.wide, 'narrower'],
      [() => setWidth(tab, frame, 390), (d) => d.wide < 400, 'as narrow as a phone'],
      [() => choose(frame, 'Larger'), (d) => d.size > first.size * 1.2, 'larger text'],
      [() => setWidth(tab, frame, 717), (d) => d.wide === first.wide, 'wide again'],
    ]) {
      await change();
      await until(() => drawing(frame), ok, what);
      const card = await rests(frame, true);
      const { times, inside, apart } = await fromNear(frame);
      assert.ok(card.near === near && times >= 2 && inside && apart, `${what}: still near the same part: ${JSON.stringify({ near: card.near, times, inside, apart })}`);
      await picture(what);
    }
    if (SHOTS) await saveSheet('scene-near', [['light', 'dark'], ['as narrow as a phone']].map((column) => column.map((what) => shots.get(what))), 560);
    await choose(frame, 'Normal');
    await setContext(claude('light'));
    await until(() => drawing(frame), (d) => d.paper === LOOKS.light.paper && d.size === first.size, 'as at first');
    await rests(frame, true);
    await now(frame).getByRole('button', { name: 'Whole picture' }).click();
    assert.deepEqual(await rests(frame, false), whole);
    await at(frame, 1);
    const left = () => frame.evaluate(() => ({ nodes: document.querySelectorAll('.step[data-state="now"] *').length, moving: document.getAnimations().length }));
    const before = await left();
    for (let i = 0; i < 10; i++) {
      await nameOf(frame, i % 2 ? 'key' : 'body').click();
      await rests(frame, true);
      await now(frame).getByRole('button', { name: 'Whole picture' }).click();
      await rests(frame, false);
    }
    assert.deepEqual(await left(), before);
    const again = await drawing(frame);
    assert.deepEqual([again.dots, again.high, again.line], [first.dots, first.high, first.line], 'the same picture as before all that');
  });
});

test('a change that comes while a part is still being drawn from near is followed, at whatever moment it comes', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame }) => {
    await toProof(frame);
    // Goes near a part, and so many milliseconds later gives the text this size. Gives how long it took until the part was there, sharp.
    const near = (size, after) =>
      frame.evaluate(
        async ([size, after]) => {
          const scene = document.querySelector('.step[data-state="now"] .scene');
          const from = performance.now();
          scene.querySelector('.scene-name[data-id="upper"]').click();
          if (size) setTimeout(() => document.querySelector(`#settings [name="text"][value="${size}"]`).click(), after);
          while (scene.isConnected && scene.dataset.near !== 'sharp') await new Promise(requestAnimationFrame);
          return performance.now() - from;
        },
        [size, after],
      );
    const back = () => now(frame).getByRole('button', { name: 'Whole picture' }).click();
    const took = await near();
    const shares = [0, ...Array.from({ length: 11 }, (_, i) => 0.2 + 0.08 * i)]; // 0: before any of that drawing has begun
    for (const share of shares) {
      await rests(frame, true);
      await back();
      await rests(frame, false);
      const size = (await drawing(frame)).size;
      await near(size > 14 ? 'normal' : 'larger', took * share);
      await until(() => drawing(frame), (d) => d.size !== size, 'the text to change');
      assert.equal((await rests(frame, true)).near, slipOf('lock', 'upper'));
    }
  });
});

// Changes and presses in no order, many of them while the page is still busy with the last: the same ones each time, by a
// row of numbers that only looks like chance.
test('whatever comes on top of what, the picture stays, comes to rest, and is at last the same as before', { timeout: 90000 }, async () => {
  await lessonIn({ blocks: [block('lock')], moves: true }, async ({ tab, frame, setContext }) => {
    await toProof(frame);
    const before = await drawing(frame);
    let number = 11;
    const pick = (...of) => of[(number = (number * 48271) % 2147483647) % of.length];
    const theme = (name) => setContext(claude(name));
    const text = (size) => frame.evaluate((size) => document.querySelector(`#settings [name="text"][value="${size}"]`).click(), size);
    const wide = (px) => tab.evaluate((px) => (document.getElementById('f').style.width = `${px}px`), px);
    // Presses the last of these that can be seen, if there is one: of the buttons at the foot one of these words.
    const pressed = (what, ...words) =>
      frame.evaluate(
        ([what, words]) =>
          [...document.querySelectorAll(`.step[data-state="now"] ${what}`)]
            .filter((it) => it.checkVisibility({ visibilityProperty: true }) && (!words.length || words.includes(it.textContent)))
            .at(-1)
            ?.click(),
        [what, words],
      );
    const back = () => pressed('.acts button', 'Back');
    const things = [
      () => theme(pick('light', 'dark')),
      () => text(pick('normal', 'large', 'larger')),
      () => wide(pick(390, 640, 717)),
      () => pressed(pick('.scene-name', '.scene-list .part')),
      () => pressed('.scene-back'),
      () => pressed('.acts button', ...PICTURES.lock.stages.map((stage) => stage.do)),
      back,
    ];
    const rest = () =>
      until(
        () => now(frame).locator('.scene').evaluate(({ dataset }) => ({ ...dataset })),
        ({ sharp, near, moving }) => sharp && near !== 'true' && !moving,
        'the picture to come to rest',
      );
    for (let turn = 0; turn < 15; turn++) {
      for (let more = pick(1, 2, 3, 4); more > 0; more--) {
        await pick(...things)();
        await new Promise((go) => setTimeout(go, pick(0, 5, 20, 60, 150, 400)));
      }
      await rest();
    }
    await theme('light');
    await text('normal');
    await wide(717);
    await pressed('.scene-back');
    while ((await rest()).sharp !== '1') await back();
    assert.deepEqual(await until(() => drawing(frame), ({ dots }) => dots === before.dots, 'the picture to be as at first'), before);
  });
});

// ---- Its size, and a drawing that can't be made --------------------------------------------------------------------------------
test('nothing jumps when the drawing comes: the card is as high from its first frame as when the picture is there', { timeout: 60000 }, async () => {
  for (const width of [717, 390]) {
    await lessonIn({ width, blocks: [note('before'), block('lock')] }, async ({ frame }) => {
      await frame.evaluate(() => {
        window.__high = [];
        const each = () => {
          const scene = document.querySelector('.step[data-state="now"] .scene');
          // After the frame is laid out and shown: the picture's height and the card's.
          if (scene) setTimeout(() => window.__high.push(`${scene.offsetHeight} ${scene.closest('.cell').offsetHeight}`));
          requestAnimationFrame(each);
        };
        each();
      });
      await press(frame);
      await at(frame, 0);
      const high = await frame.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(() => done([...new Set(window.__high)])))));
      assert.equal(high.length, 1, `one height from the first frame on, at ${width}px: ${high}`);
      assert.ok(parseInt(high[0]) > 200, high[0]);
    });
  }
});

const part = (picture, id, more) => ({ ...picture, parts: picture.parts.map((p) => (p.id === id ? { ...p, ...more } : p)) });
const WRONG = {
  'a version the page does not know': (p) => ({ ...p, v: 2 }),
  'no picture': () => undefined,
  'no parts': (p) => ({ ...p, parts: undefined }),
  'a row of a million': (p) => part(p, 'shaft', { row: { n: 1e6, step: 2 } }),
  'a size made of words': (p) => part(p, 'body', { size: ['wide', 'high'] }),
  'a part in one that is not there': (p) => part(p, 'plug', { in: 'house' }),
};
test('a picture that is wrong is left out with a note where it was, and the lesson goes on; one that only looks odd is shown', { timeout: 90000 }, async () => {
  await lessonIn({ blocks: [note('before'), block('lock', { picture: WRONG['no picture']() }), note('after')] }, async (host) => {
    const { frame, seen } = host;
    for (const [what, wrong] of Object.entries(WRONG)) {
      seen.context.length = 0;
      await show(host, { lesson: { blocks: [note('before'), block('lock', { picture: wrong(PICTURES.lock) }), note('after')] } });
      await press(frame);
      assert.equal(await now(frame).getAttribute('id'), 'step-before', what);
      assert.equal(await now(frame).locator('.left-out').count(), 0, what);
      await press(frame);
      assert.equal(await now(frame).getAttribute('id'), 'step-after', `${what}: the lesson goes on`);
      assert.match(await now(frame).locator('.left-out').textContent(), /“What the key does” couldn’t be shown on this page/, what);
      await until(() => seen.context.at(-1) ?? '', (told) => /"leftOut":\["blocks\[1\]/.test(told), `the chat to hear what was left out: ${what}`);
    }
    // An id that every object in the page's language has a field of is as good as any other.
    const odd = JSON.parse(JSON.stringify(PICTURES.lock).replaceAll('"plug"', '"constructor"').replaceAll('{plug}', '{constructor}'));
    await show(host, { lesson: { blocks: [block('lock', { picture: odd })] } });
    await press(frame);
    assert.deepEqual((await at(frame, 0)).answers, PICTURES.lock.guess.options.map((option, i) => `${i + 1}: ${wordsOf('lock').lettered(option)}`));
  });
});

test('when a picture can’t be drawn the card says so in its place, and an answer that was given still gets its verdict', { timeout: 60000 }, async () => {
  // Whether the browser gives a drawing its dots.
  const draws = (frame, on) =>
    frame.evaluate((works) => {
      const canvas = CanvasRenderingContext2D.prototype;
      window.__put ??= canvas.putImageData;
      canvas.putImageData = works ? window.__put : () => { throw new Error('test: no dots'); };
    }, on);
  const sorry = 'This part couldn’t be shown on this page. Ask the tutor about it.';
  const errors = [];
  await lessonIn({ blocks: [note('before'), block('cone'), block('lock'), block('roman-bath'), block('lock', { id: 'near' }), block('lock', { id: 'pointed' }), note('after')], errors }, async ({ tab, frame, seen }) => {
    const fault = async (n, what) => {
      await until(() => seen.errors.length, (all) => all === n, what);
      assert.match(seen.errors.at(-1), /test: no dots/);
      assert.equal(await now(frame).locator('.left-out').textContent(), sorry, what);
      assert.equal(await now(frame).locator('.scene, .scene-list, .scene-told').count(), 0, `${what}: nothing is left of the picture`);
      await until(() => seen.context.at(-1) ?? '', (told) => told.split('test: no dots').length === n + 1, `${what}: the chat to hear of it`);
      assert.deepEqual((await look(frame)).buttons, ['Continue'], what);
      errors.push(seen.errors.at(-1));
    };
    // Before the answer: the note is all the card has. Nothing in it is left to answer.
    await draws(frame, false);
    await press(frame);
    await fault(1, 'at the question');
    assert.equal(await now(frame).locator('.q, .opt').count(), 0);
    await draws(frame, true);
    await press(frame);
    assert.equal(await went(frame, 'step-cone'), 'couldn’t be shown');

    // On the way to the proof: the note stands in the picture's place, and the verdict comes all the same.
    const { guess } = PICTURES.lock;
    const lock = wordsOf('lock');
    await at(frame, 0);
    await now(frame).locator('.opt').nth(1).click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    await draws(frame, false);
    await press(frame);
    await fault(2, 'before the proof');
    const verdict = { answers: [`right: ${lock.named(guess.options[0])} Answer`, `wrong: ${lock.named(guess.options[1])}`], said: [`Not quite Why: ${lock.named(guess.because)} It comes back at the end. Source 1`] };
    const { answers, said: comments } = await look(frame);
    assert.deepEqual({ answers, said: comments }, verdict);
    await draws(frame, true);
    await press(frame);
    assert.equal(await went(frame, 'step-lock'), '0 of 1 right first time · 1 back in Review');

    // At a step after the proof: what was said of the answer is back.
    await at(frame, 0);
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    const proved = await at(frame, 0);
    await draws(frame, false);
    await press(frame);
    await fault(3, 'after the proof');
    const last = await look(frame);
    assert.deepEqual([last.answers, last.said], [proved.answers, proved.said]);

    // From near a part, and where a mouse only points at one: the same.
    const pointAt = async (name) => {
      const { x, y } = await name.boundingBox();
      await tab.mouse.move(x + 4, y + 4);
      await tab.mouse.move(x + 5, y + 5);
    };
    for (const [n, what, does] of [[4, 'near a part', (name) => name.evaluate((e) => e.click())], [5, 'pointing at a part', pointAt]]) {
      await draws(frame, true);
      await press(frame);
      const whole = await toProof(frame);
      await draws(frame, false);
      await does(nameOf(frame, 'upper'));
      await fault(n, what);
      const rest = await look(frame);
      assert.deepEqual([rest.answers, rest.said], [whole.answers, whole.said], what);
    }
    await press(frame);
    assert.equal(await now(frame).getAttribute('id'), 'step-after');
  });
});

// ---- Beside the rest of the lesson ------------------------------------------------------------------------------------------------
test('in the whole lesson each picture has its own answer, and is drawn once the student comes near it', { timeout: 60000 }, async () => {
  const names = Object.keys(TITLES);
  await lessonIn({ blocks: names.map((name) => block(name)) }, async ({ tab, frame, setContext }) => {
    await tab.setViewportSize({ width: 860, height: 700 });
    await frame.locator('#full-btn:visible, #full-top:visible').click();
    await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    await choose(frame, 'The whole lesson');
    const card = (name) => frame.locator(`#step-${name}`);
    const drawn = () => frame.evaluate((all) => all.map((name) => document.querySelector(`#step-${name} .scene`).dataset.sharp ?? null), names);
    const high = () => card('cone').locator('.scene').evaluate((scene) => scene.offsetHeight);
    await card('lock').locator('.scene').scrollIntoViewIfNeeded();
    await until(drawn, ([lock]) => lock === '0', 'the first picture to be drawn');
    assert.equal((await drawn())[2], null, 'the last one, far down the page, is not drawn yet');
    const before = await high();
    await card('cone').locator('.scene').scrollIntoViewIfNeeded();
    await until(drawn, ([, , cone]) => cone === '0', 'the last picture, once it is near');
    assert.equal(await high(), before, 'and it had its height before');

    // The lock to its proof, then the cone to its first step: neither goes by the other.
    const go = async (name) => {
      await card(name).locator('[data-primary]').click();
      await until(() => card(name).locator('[data-primary]').getAttribute('aria-busy'), (busy) => busy === null, `${name} to be ready`);
    };
    for (const [name, k] of [['lock', 0], ['cone', 1]]) {
      await card(name).locator('.opt').nth(k).click();
      await go(name);
      await go(name);
      await until(drawn, (all) => all[names.indexOf(name)] === '1', `${name}, one step on`);
    }
    assert.match(await card('lock').locator('.band').textContent(), /^Correct/);
    assert.ok(await card('roman-bath').locator('.opt input').first().isEnabled(), 'the one between them still asks');
    assert.ok(await card('cone').locator('.band').isHidden(), 'the last has not reached its proof');
    if (!SHOTS) return;
    await tab.setViewportSize({ width: 860, height: 2900 });
    setContext({}); // the frame is as high as the screen
    await until(drawn, (all) => all.every(Boolean), 'all three to be drawn');
    await writeFile(join(SHOTS, 'scene-whole.png'), await snap(tab, frame));
  });
});

test('what the student asks about a picture has the parts by name', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame, seen }) => {
    const { guess } = PICTURES.lock;
    const { plain } = wordsOf('lock');
    await at(frame, 0);
    await now(frame).locator('.opt').nth(1).click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    await press(frame);
    await at(frame, 1);
    await now(frame).locator('.ask').click();
    await now(frame).locator('.ask-list button').first().click();
    const [message] = await until(() => seen.messages, (all) => all.length === 1, 'the question to reach the chat');
    for (const words of [guess.q, guess.options[1]]) assert.ok(message.includes(plain(words)), `“${plain(words)}” is in what is asked: ${message}`);
    assert.doesNotMatch(message, /[{}]|\([A-F]\)/);
  });
});

test('in the reader’s own colours a picture keeps its own, and the words round it are in theirs', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    await press(frame);
    await at(frame, 1);
    const colours = () =>
      frame.evaluate(() => {
        const of = (selector, name) => getComputedStyle(document.querySelector(`.step[data-state="now"] ${selector}`))[name];
        return { name: of('.scene-name[data-lit="false"]', 'color'), lit: of('.scene-name[data-lit="true"]', 'backgroundColor'), paper: of('.scene', 'backgroundColor'), grip: of('.scene-grip', 'backgroundColor'), tag: of('.scene-tag', 'color') };
      });
    const own = await colours();
    await tab.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    assert.deepEqual(await colours(), own);
    const { low } = await lowContrast(frame, '.step[data-state="now"] .cell :is(.q, .caption, .answers, .scene-told, .band)', ['#000000']);
    assert.deepEqual(low, []);
  });
});
