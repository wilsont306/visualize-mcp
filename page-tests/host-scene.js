// A picture in 3D in a lesson, as a student meets it (docs/design/system.md, Pictures in 3D): a question beside the flat
// page of a textbook, then the answer, seen in 3D before the page says how it went. With three of the pictures in
// src/pictures: the lock, whose first step proves the answer, the Roman bath, where the 3D itself does, and the
// cone, whose last step does. SHOTS=<a folder of your own> saves what a student sees of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { useHost, load, openHost, results, until, now, primary, press, label, goTo, went, said, steady, setWidth, claude, CHATS, paintChat, show, lowContrast, checkAs, SHOTS, snap, saveSheet } from './harness.js';
import { model } from '../src/scene/model.js';
import { letters } from '../src/scene/names.js';
import { asSentence } from '../src/scene/sentence.js';
import { LOOKS } from '../src/scene/look.js';

useHost(['quicksort']);

// Six of them, for what has to fit into a window.
const EVERY = ['lock', 'cone', 'plant-cell', 'geyser', 'roman-bath', 'speaker'];
const HEART = JSON.parse(await readFile(new URL('../src/pictures/heart.json', import.meta.url), 'utf8')); // the most names, so the most work
const TITLES = { lock: 'What the key does', 'roman-bath': 'Under the floor', cone: 'The cone and the can' };
// By another id than their own they have no model, so that this is the 3D of every picture that has none; the models are
// host-solid.js's.
const PICTURES = Object.fromEntries(await Promise.all(EVERY.map(async (name) => [name, { ...JSON.parse(await readFile(new URL(`../src/pictures/${name}.json`, import.meta.url), 'utf8')), id: `plain-${name}` }])));
const block = (name, more = {}) => ({ id: name, type: 'scene', title: TITLES[name] ?? 'A guess', picture: PICTURES[name], sources: [1], ...more });
const note = (id) => ({ id, type: 'note', title: `Note ${id}`, text: 'A few words between the pictures.', sources: [1] });

// A lesson of these blocks in Claude's chat, past its opening card: { tab, frame, seen, … }. Under 600px it is a phone's,
// touched. moves: the student has not asked for less motion. errors: what the page is to report. dots: of the
// screen to a pixel (openHost). high: how tall the window is, the student's screen; full: the lesson fills it, as wide as it is. Closed
// after use.
async function lessonIn({ theme = 'light', width = 717, high = null, full = false, blocks, moves = false, errors = [], dots }, use) {
  const touch = width < 600;
  const host = await openHost(
    { updateModelContext: { text: {} }, message: { text: {} } },
    { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) },
    { width, touch, dots },
  );
  host.tab.setDefaultTimeout(10000);
  try {
    if (moves) await host.tab.emulateMedia({ reducedMotion: 'no-preference' });
    if (high) await host.tab.setViewportSize({ width: full || touch ? width : 800, height: high });
    if (full) host.setContext({ displayMode: 'fullscreen' });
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
// nothing; side: the word that is chosen on the switch between the page and 3D, or nothing where there is no switch; told:
// what the step did; said: the comments; buttons: those at the foot, the main one last.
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
    caption: read(cell.querySelector('.scene ~ .caption, .foot > .caption')),
    letters: all('.letter', scene).map((letter) => letter.textContent).sort().join(''),
    names: all('.scene-name', scene).map(read).sort(),
    lit: all('[data-lit="true"] .letter, .scene-name[data-lit="true"]', scene).map((name) => name.textContent.replace('\n', ' ')).sort(),
    list: all('.scene-list .part').map(read),
    near: read(scene.querySelector('.scene-slip')),
    side: read(scene.querySelector('.scene-sides .seg:has(:checked)')),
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

// What a picture's texts and names are on the card, before the answer (lettered) and after it (named; bare without the
// letters), and in the chat and the lists, as a sentence has them (plain); and which parts are there at a stage, by
// letter, by name and as the list under a narrow picture has them.
function wordsOf(name) {
  const picture = PICTURES[name];
  const m = model(picture);
  const byLetter = letters(m);
  const names = new Map(picture.parts.map((part) => [part.id, part.name]));
  const put = (text, each) => text.replace(/\{(\w+)\}/g, (_, id) => each(byLetter.get(id), names.get(id)));
  const there = (stage) => [...byLetter].filter(([id]) => m.at(stage).some((piece) => piece.id === id && !piece.hidden && piece.level !== 0)); // level 0: all poured out
  return {
    lettered: (text) => put(text, (letter) => `(${letter})`),
    named: (text) => put(text, (letter, part) => `(${letter}) ${part}`),
    bare: (text) => put(text, (_, part) => part),
    plain: (text) => asSentence(text, names),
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
  await scene.evaluate(over);
  return look(frame);
}
// In the page: over once nothing in the picture fades or moves any more.
const over = (scene) => Promise.allSettled(scene.getAnimations({ subtree: true }).map((fade) => fade.finished));

// The card once the picture shows this side, Textbook or 3D, and nothing of the other; and after a press on that word of the switch.
const sideOf = (frame, word) => now(frame).locator('.scene-sides .seg').filter({ hasText: word });
async function shows(frame, word) {
  const scene = now(frame).locator('.scene');
  await until(() => scene.evaluate(({ dataset }) => dataset.side), (side) => side === { Textbook: 'page', '3D': 'solid' }[word], `the picture to show ${word}`);
  await scene.evaluate(over);
  return look(frame);
}
async function turnTo(frame, word) {
  await sideOf(frame, word).click();
  return shows(frame, word);
}

// Every mark of a result on the page, wherever it is: on the card, in the outline, in the bar.
const marks = (frame) => frame.evaluate(() => [...document.querySelectorAll('.disc:is(.right, .wrong, .unsure)')].map((disc) => disc.className));

// ---- From the question to Continue ---------------------------------------------------------------------------------------
// Plays the open card from its question to its last step, back one step and on again, and checks what it shows at each.
// way: the student answers right, wrong and sure of it, right but not sure, or presses Show me. first: it is the first
// picture of the lesson, which says from the 3D on that a part can be pressed. review: it is a review card, which ends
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
    side: '',
    told: '',
    said: [],
    buttons: ['Show me', 'Check in 3D'],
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
    is(state, { question: words.named(guess.q), answers: given, caption: pressable, ...parts(stage), side: '3D', told: [then, more].filter(Boolean).join(' '), said: [], buttons: [stages[stage].do], off: '' }, `step ${stage}, before the proof`);
    assert.deepEqual(await marks(frame), before, 'nothing on the page is marked yet');
    assert.ok(!(await now(frame).textContent()).includes(words.bare(guess.because).slice(0, 24)), 'the reason is not on the card yet');
    await keep(stage ? `step ${stage}` : 'in 3D');
    // The button says at the press what comes after the next step. A review ends with the proof.
    await new Promise((done) => setTimeout(done, 450)); // a press of its own, not the second of two
    const next = await primary(frame).evaluate((go) => {
      go.click();
      return go.querySelector('.go-label').textContent;
    });
    assert.equal(next, (review && stage + 1 === proof ? null : stages[stage + 1]?.do) ?? 'Continue', `${name}, ${way}: what the button says on the way to step ${stage + 1}`);
  }

  // The proof: what it shows, and what it says of the answer.
  const proved = await at(frame, proof);
  const on = review || proof === stages.length ? 'Continue' : stages[proof].do;
  const why = words.named(guess.because);
  const back = review || way === 'right' ? '' : ' This question comes back at the end.';
  const source = 'Source 1';
  const right = `right: ${words.named(guess.options[guess.answer])}`;
  is(proved, { question: words.named(guess.q), caption: pressable, ...parts(proof), side: '3D', told: stages[proof - 1]?.then ?? '', off: way === 'unsure' ? 'Write why first' : '' }, 'the proof');
  if (way === 'right') is(proved, { answers: [right], said: [`Correct Why? ${why} ${source}`], buttons: [on] }, 'the proof');
  if (way === 'seen') is(proved, { answers: [`${right} Answer`], said: [`The answer ${words.named(guess.options[guess.answer])} Why? ${why}${back} ${source}`], buttons: [on] }, 'the proof');
  if (way === 'wrong') {
    const rows = [[order.indexOf(guess.answer), `${right} Answer`], [order.indexOf(picked), `wrong: ${words.named(guess.options[picked])}`]];
    is(proved, { answers: rows.sort((a, b) => a[0] - b[0]).map(([, row]) => row), said: [`Not quite, and you were sure Why? ${why}${back} ${source}`], buttons: [on] }, 'the proof');
  }
  if (way === 'unsure') {
    is(proved, { answers: [right.replace('right', 'unsure')], said: ['Correct, but you weren’t sure Explain why it is right, in a few words'], buttons: ['Skip', 'Explain'] }, 'the proof');
    await now(frame).locator('.explain').fill('I saw it.');
    await press(frame);
    is(await look(frame), { said: [`Correct, but you weren’t sure You said “I saw it.” Why is it right? ${why}${back} ${source}`], buttons: ['Ask Claude to check it', on] }, 'the reason given');
  }
  assert.ok((await marks(frame)).length > before.length, 'now it is marked');
  await keep('proof');
  if (review) return;

  // The steps after the proof, one back from each and on again: their words stand in the place of the answer.
  for (let stage = proof + 1; stage <= stages.length; stage++) {
    const wanted = { caption: pressable, answers: [], ...parts(stage), side: '3D', told: [stages[stage - 1].then, stages[stage - 1].say].filter(Boolean).join(' '), said: [], buttons: ['Back', stages[stage]?.do ?? 'Continue'] };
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
        const { low } = await lowContrast(frame, '.step[data-state="now"] .cell :is(.cell-h, .q, .scene-sides, .caption, .scene-list, .answers, .scene-told, .band, .acts)', CHATS[theme]);
        assert.deepEqual(low, [], `${name}, ${state}: every text round the drawing can be read`);
        if (pictured.includes(state)) await picture(name, state);
      };
      for (const name of names) {
        await play(host, name, how.get(name), { first: name === names[0], keep: keep(name, ['question', 'proof', `step ${PICTURES[name].stages.length}`]) });
        // The page of the textbook shows the last step too, and nothing else on the card is any different.
        const solid = await look(frame);
        assert.deepEqual(await turnTo(frame, 'Textbook'), { ...solid, side: 'Textbook' });
        await picture(name, 'the same on the page');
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
        assert.match(await went(frame, `step-${name}`), / · 1 right in review$/);
      }
    });
    if (SHOTS) await saveSheet(width < 600 ? `scene-phone-${theme}` : `scene-${theme}`, [...shots.values()], width < 600 ? width : 560);
  });
}

// ---- With the keys, and with movement --------------------------------------------------------------------------------------
// In the page, from here on: how often something was drawn, and how often on what shows; how often the page asked for another
// frame; how far the thing had grown out of the page in each frame, from 0 to 1; and at each press of a key what the main
// button, the words of the step and the slip say in the very next frame, and how much was drawn by then.
function watch() {
  const seen = (window.__seen = { drawn: 0, moved: 0, asked: 0, grown: [], presses: [] });
  const { putImageData } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.putImageData = function (...given) {
    seen.drawn += 1;
    if (this.canvas.checkVisibility({ opacityProperty: true })) seen.moved += 1;
    return putImageData.apply(this, given);
  };
  const next = requestAnimationFrame;
  window.requestAnimationFrame = (what) => {
    seen.asked += 1;
    return next(what);
  };
  const card = () => document.querySelector('.step[data-state="now"] .cell');
  addEventListener('keydown', () => {
    const before = seen.drawn;
    next(() => {
      const words = (selector) => card().querySelector(`${selector}:not([hidden])`)?.textContent ?? '';
      seen.presses.push({ button: words('.go-label'), told: words('.scene-told'), near: words('.scene-slip'), drawn: seen.drawn - before });
    });
  }, true);
  const each = () => {
    const grown = Number(card().querySelector('.scene')?.style.getPropertyValue('--scene-grown') ?? 0);
    if (grown !== seen.grown.at(-1)) seen.grown.push(grown);
    next(each);
  };
  each();
}
const watched = (frame) => frame.evaluate(() => window.__seen);

test('the keys alone go from the question to Continue: 1 to 3 pick, a letter picks nothing, and at every press the words are there before anything is drawn', { timeout: 60000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock'), note('after')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    await tab.clock.install();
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
    // Check in 3D. While the thing grows out of the page, the button says what comes next, keeps the keyboard and waits. The page's
    // time stands still and goes on by two frames a press, so that the thing still grows then however busy the machine is.
    await tab.clock.pauseAt(Date.now() + 60000);
    for (let i = 0; i < 3; i++) {
      await tab.keyboard.press('Enter');
      await tab.clock.runFor(32);
    }
    const { stages } = PICTURES.lock;
    assert.deepEqual(await primary(frame).evaluate((go) => [go.getAttribute('aria-busy'), go === document.activeElement, go.querySelector('.go-label').textContent]), ['true', true, stages[0].do]);
    await tab.clock.resume();
    assert.equal((await at(frame, 0)).told, '', 'Enter did nothing while it grew');
    await key('Enter');
    await at(frame, 1);
    await key('Enter');
    await at(frame, 2);
    const { presses, grown } = await watched(frame);
    const waits = { button: stages[0].do, told: '', near: '', drawn: 0 };
    // While the thing grows, a frame of that is drawn each time, whether a key is pressed or not.
    const grows = presses.splice(1, 2);
    for (const { drawn, ...rest } of grows) assert.deepEqual({ ...rest, drawn: Math.max(0, drawn - 1) }, waits, 'a press that comes while it grows changes nothing');
    assert.deepEqual(presses, [waits, { ...waits, button: stages[1].do, told: stages[0].then }, { ...waits, button: 'Continue', told: stages[1].then + stages[1].say }], 'what each other press changed by the next frame');
    // It grew once, from the page to all its depth, and stayed there.
    assert.ok(grown.length > 5 && grown[0] === 0 && grown.at(-1) === 1 && grown.every((share, i) => !i || share > grown[i - 1]), `it grew from 0 to 1: ${grown}`);
    await key('Enter');
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-after', 'Continue to open the next step');
  });
});

test('a student who asked for less motion sees the thing in 3D, the page again and each step at once', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame }) => {
    await at(frame, 0);
    await frame.evaluate(watch);
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    assert.equal((await at(frame, 0)).side, '3D');
    await turnTo(frame, 'Textbook');
    await turnTo(frame, '3D');
    // How far it has grown is noted once a frame, so what the last press did is seen with the next one.
    await frame.evaluate(() => new Promise((shown) => requestAnimationFrame(shown)));
    const turned = await watched(frame);
    assert.deepEqual([turned.grown, turned.drawn], [[0, 1, 0, 1], 0], 'it was never on its way from one to the other, and nothing had to be drawn');
    await press(frame);
    await at(frame, 1);
    const stepped = await watched(frame);
    assert.deepEqual([stepped.grown, stepped.drawn], [turned.grown, 3], 'the step was drawn once: its page, roughly in 3D, and sharp');
  });
});

// ---- What is in view ----------------------------------------------------------------------------------------------------------
for (const slow of [1, 4]) {
  test(`on a phone the picture stays in view as the verdict comes${slow > 1 ? `, on a device ${slow} times as slow too` : ''}`, { timeout: 90000 }, async () => {
    for (const [name, way] of [['lock', 'wrong'], ['cone', 'unsure']]) {
      await lessonIn({ width: 390, high: 664, moves: true, blocks: [block(name)] }, async ({ tab, frame }) => {
        const { guess } = PICTURES[name];
        await at(frame, 0);
        await (await tab.context().newCDPSession(tab)).send('Emulation.setCPUThrottlingRate', { rate: slow });
        // In the page: how much of the picture is on the screen, in each frame from the verdict on.
        await frame.evaluate(() => {
          const card = document.querySelector('.step[data-state="now"] .cell');
          let share = null;
          window.__share = [];
          new IntersectionObserver((all) => (share = all.at(-1).intersectionRatio), { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(card.querySelector('.scene'));
          const each = () => {
            if (card.querySelector('.band > .comment')) window.__share.push(share);
            requestAnimationFrame(each);
          };
          each();
        });
        await now(frame).locator('.opt').nth(way === 'wrong' ? guess.options.length - 1 : guess.answer).click();
        await checkAs(frame, way === 'wrong' ? 'Think so' : 'Not sure');
        for (let stage = 0; stage < guess.after; stage++) {
          await at(frame, stage);
          await press(frame);
        }
        await at(frame, guess.after);
        const shares = await until(() => frame.evaluate(() => window.__share), (all) => all.length > 20, 'twenty frames with the verdict', 20000);
        assert.ok(Math.min(...shares) > 0.94, `${name}, ${way}: the share of the picture in view: ${shares.map((share) => share.toFixed(2))}`);
        assert.equal((await look(frame)).said.length, 1);
      });
    }
  });
}

// In the page: that all of these are in view, over the foot, or what of them is not.
const hidden = (frame, parts) =>
  now(frame).locator('.cell').evaluate((cell, parts) => {
    const foot = cell.querySelector(':scope > .acts').getBoundingClientRect().top;
    return [...cell.querySelectorAll(parts)].filter((part) => part.checkVisibility()).map((part) => [part.className, part.getBoundingClientRect()]).filter(([, { top, bottom }]) => top < 0 || bottom > foot).map(([name, { top, bottom }]) => `${name}, ${Math.round(top)} to ${Math.round(bottom)} of ${Math.round(foot)}`);
  }, parts);

for (const [width, high] of [[1280, 700], [620, 700]]) {
  test(`in a low window every answer can be seen with the question, and what each step did with the picture: ${width} by ${high}`, { timeout: 120000 }, async () => {
    await lessonIn({ width, high, full: true, blocks: EVERY.map((name) => block(name)) }, async ({ tab, frame, setContext }) => {
      const sheet = [];
      const keep = async (name, state) => SHOTS && ['lock', 'geyser'].includes(name) && sheet.push([{ name: `${name}, ${state}`, png: await tab.screenshot() }]);
      for (const name of EVERY) {
        const { guess, stages } = PICTURES[name];
        await goTo(frame, name);
        const asked = await at(frame, 0);
        await steady(frame);
        assert.equal(asked.answers.length, guess.options.length);
        assert.deepEqual(await hidden(frame, '.q, .scene, .opt'), [], `${name}: the question, the picture and every answer`);
        await keep(name, 'question');
        await now(frame).locator('.opt').last().click();
        const [sure, go] = await Promise.all([now(frame).locator('.sure'), primary(frame)].map((part) => part.boundingBox()));
        assert.ok(go.y < sure.y + sure.height, `${name}: the main button is beside How sure, not under it`);
        await checkAs(frame, 'Think so');
        for (let stage = 1; stage <= stages.length; stage++) {
          await at(frame, stage - 1);
          await press(frame);
          assert.ok((await at(frame, stage)).told, `${name}, step ${stage} says what it did`);
          await steady(frame);
          assert.deepEqual(await hidden(frame, '.scene, .scene-told'), [], `${name}, step ${stage}: the picture and what the step did`);
          if (stage === guess.after) await keep(name, 'proof');
        }
        const { fits, inside, apart } = await drawing(frame);
        assert.ok(fits && inside && apart, `${name}: every name is on the picture and clear of the others`);
      }
      if (SHOTS) await saveSheet(`scene-low-${width}`, sheet, width);
      // A taller window has a taller picture, at the same step.
      const low = await drawing(frame);
      const state = await look(frame);
      await tab.setViewportSize({ width, height: 1000 });
      setContext({ displayMode: 'fullscreen' }); // the host gives the frame the new height
      await until(() => drawing(frame), (picture) => picture.high > low.high + 50, 'the picture to be taller');
      assert.deepEqual(await at(frame, PICTURES[EVERY.at(-1)].stages.length), state);
    });
  });
}

// The heart has four answers and the most names.
const heart = { ...block('heart'), title: 'Look inside', picture: HEART };
test('at 1280 by 800 all four answers are in sight with the picture, also in the review; in a lower window the rule over the buttons says how many are still under it', { timeout: 90000 }, async () => {
  await lessonIn({ width: 1280, high: 800, full: true, blocks: [heart] }, async ({ tab, frame, setContext }) => {
    const below = () => now(frame).locator('.acts').evaluate((acts) => (getComputedStyle(acts, '::after').content === 'none' ? '' : acts.dataset.below));
    await at(frame, 0);
    await steady(frame);
    assert.deepEqual([await hidden(frame, '.q, .scene, .opt'), await below()], [[], ''], 'the question');
    await now(frame).locator('.opt').first().click(); // the wrong one
    await checkAs(frame, 'Think so');
    for (let stage = 0; stage < HEART.stages.length; stage++) {
      await at(frame, stage);
      await press(frame);
    }
    await at(frame, HEART.stages.length);
    await goTo(frame, 'heart-0-review');
    await at(frame, 0);
    await steady(frame);
    assert.deepEqual([await hidden(frame, '.q, .scene, .opt'), await below()], [[], ''], 'the review');
    await tab.setViewportSize({ width: 1280, height: 620 });
    setContext({ displayMode: 'fullscreen' });
    const said = await until(below, Boolean, 'the rule to say that there is more');
    const [, n] = said.match(/^(\d) more answers? below$/);
    assert.ok(Number(n) === (await hidden(frame, '.opt')).length || Number(n) === (await hidden(frame, '.opt')).length - 1, `${said}: one that is in sight for more than half counts as in sight`);
    await now(frame).locator('.opt').last().scrollIntoViewIfNeeded();
    await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await until(below, (left) => !left, 'nothing to be said once all of them are in sight');
    assert.deepEqual(await hidden(frame, '.opt'), []);
  });
});

test('in a low window on a phone the answer just picked is whole over the foot, which grows by “How sure?”, and clear of what that says is still below', { timeout: 60000 }, async () => {
  await lessonIn({ width: 390, high: 640, full: true, blocks: [heart] }, async ({ frame }) => {
    await at(frame, 0);
    await steady(frame);
    const row = now(frame).locator('.opt').first();
    // It is in sight as it is picked, down to the foot as that is before.
    await row.evaluate((e) => scrollBy(0, e.getBoundingClientRect().bottom - e.closest('.cell').querySelector('.acts').getBoundingClientRect().top + 2));
    await steady(frame);
    const foot = () => now(frame).locator('.acts').evaluate((acts) => acts.offsetHeight);
    const before = await foot();
    await row.locator('input').evaluate((radio) => radio.click());
    await now(frame).locator('.acts .sure').waitFor();
    await steady(frame);
    assert.ok((await foot()) > before + 10, 'the foot is higher now');
    const [words, sign, of, end] = await row.evaluate((e) => {
      const acts = e.closest('.cell').querySelector('.acts');
      const rule = acts.getBoundingClientRect().top;
      return [e.children[2].getBoundingClientRect().bottom, rule - parseFloat(getComputedStyle(acts, '::after').height) / 2, e.getBoundingClientRect().bottom, rule];
    });
    assert.ok(of <= end, `the row ends at ${of}, the foot begins at ${end}`);
    assert.ok(words <= sign, `its words end at ${words}, the sign begins at ${sign}`);
  });
});

test('on a phone how the answer went and why, and later what each step did, are in sight with the picture over the button that goes on: the names come after them', { timeout: 90000 }, async () => {
  await lessonIn({ width: 390, high: 844, full: true, blocks: [heart] }, async ({ frame }) => {
    await at(frame, 0);
    await now(frame).locator('.opt').nth(HEART.guess.answer).click();
    await checkAs(frame, 'Think so');
    for (let stage = 0; stage <= HEART.stages.length; stage++) {
      const { told, list } = await at(frame, stage);
      await steady(frame);
      if (stage) {
        assert.ok(told, `step ${stage} says what it did`);
        assert.deepEqual(await hidden(frame, `.scene, .scene-told, .band > .comment > p`), [], `step ${stage}`);
      }
      assert.ok(list.length > 4, 'the names are there too');
      const order = await now(frame).locator('.cell').evaluate((cell) => ['.scene', '.scene-told', '.scene-list', '.foot > .caption'].map((part) => cell.querySelector(part)).filter((part) => part?.checkVisibility()).map((part) => part.getBoundingClientRect().top));
      assert.deepEqual(order, order.toSorted((a, b) => a - b), `step ${stage}: the picture, what the step did, the names, what is simplified`);
      if (stage < HEART.stages.length) await press(frame);
    }
  });
});

// ---- For a screen reader ---------------------------------------------------------------------------------------------------
test('a screen reader hears the question with the names of the parts, then what is in 3D, what each step did, and how the answer went, in that order', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    const { guess, caption, simplified, stages } = PICTURES.lock;
    const { bare } = wordsOf('lock');
    const answers = now(frame).getByRole('radiogroup', { name: guess.q, exact: true });
    assert.equal(await answers.evaluate((group) => document.getElementById(group.getAttribute('aria-describedby')).textContent), caption, 'the caption is read with the answers');
    for (const option of guess.options) assert.equal(await answers.getByRole('radio', { name: bare(option), exact: true }).count(), 1, `an answer is read as “${bare(option)}”`);
    const read = await now(frame).locator('.body').ariaSnapshot();
    assert.doesNotMatch(read, /img|text: [A-F]\b|Textbook|3D/, 'the drawing and its letters are not read, and nothing says yet that it can be seen in 3D');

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
    const order = [simplified, 'Now in 3D you see Body, Plug, Lower pin, Upper pin, Spring.', stages[0].then, 'Not quite', `Why? ${bare(guess.because)}`, stages[1].then, stages[1].say];
    let from = 0;
    for (const words of order) {
      const place = heard.indexOf(words, from);
      assert.ok(place >= 0, `"${words}" comes after what was said before it: ${heard}`);
      from = place + words.length;
    }
    // The switch is a choice of two. The browser itself says which is chosen, so the page says nothing about it.
    const sides = now(frame).getByRole('radiogroup', { name: 'Show the picture as', exact: true });
    assert.match(await sides.ariaSnapshot(), /radio "Textbook page"[^]*radio "3D" \[checked\]/);
    const before = await frame.evaluate(() => window.__heard.length);
    await sides.getByRole('radio', { name: 'Textbook page', exact: true }).check();
    await shows(frame, 'Textbook');
    await steady(frame);
    assert.equal(await frame.evaluate(() => window.__heard.length), before);
  });
});

// ---- What changes while a picture is shown -------------------------------------------------------------------------------------
// What the picture looks like, in short: its colours' name, its size and that of its names, the side it shows, and the dots
// one sees.
const drawing = (frame) =>
  frame.evaluate(() => {
    const scene = document.querySelector('.step[data-state="now"] .scene');
    const box = scene.getBoundingClientRect();
    const seen = [...scene.querySelectorAll('canvas:not(.scene-veil)')].filter((canvas) => canvas.checkVisibility({ opacityProperty: true }));
    const dots = seen.map((canvas) => {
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
      side: scene.dataset.side,
      dots: dots.join(' '),
    };
  });

test('a picture keeps its step, its side and its names when the theme, the width or the text size changes', { timeout: 60000 }, async () => {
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
      const { state } = await after(1, change, ok, what);
      assert.deepEqual([state.told, state.said, state.buttons, state.side], [step.told, step.said, step.buttons, '3D'], `${what}: the step is the same`);
      if (SHOTS) shots.push([{ name: `lock, ${what}`, png: await snap(tab, frame) }]);
    }
    if (SHOTS) await saveSheet('scene-large', shots.slice(2), 640); // the two in larger text
    assert.deepEqual((await look(frame)).list, wordsOf('lock').list(1), 'its names stand under it now');
    await choose(frame, 'Normal');
    await setWidth(tab, frame, 717);
    await setContext(claude('light'));
    const back = await after(1, () => {}, (d) => d.paper === LOOKS.light.paper && d.wide === rests.wide && d.size === rests.size, 'as at first');
    assert.deepEqual([back.dots, back.high], [rests.dots, rests.high], 'the same picture as before all that');
    // And so with the page, where the student has gone back to it.
    await turnTo(frame, 'Textbook');
    const page = await drawing(frame);
    assert.notEqual(page.dots, rests.dots);
    for (const [change, ok, what] of [
      [() => setContext(claude('dark')), (d) => d.paper === LOOKS.dark.paper, 'the page, dark'],
      [() => setWidth(tab, frame, 380), (d) => d.named === 0, 'the page, as narrow as a phone'],
    ]) assert.equal((await after(1, change, ok, what)).state.side, 'Textbook', what);
    await setWidth(tab, frame, 717);
    await setContext(claude('light'));
    const again = await after(1, () => {}, (d) => d.paper === LOOKS.light.paper && d.wide === rests.wide, 'the page as at first');
    assert.deepEqual([again.dots, again.side], [page.dots, 'page']);
  });
});
test('a picture has the chat’s mode when that changed while the short test had the page', { timeout: 60000 }, async () => {
  const sum = (n) => ({ kind: 'choice', q: `What is ${n} + 1?`, options: [String(n + 1), String(n)], answer: 0, why: [null, 'That is the number itself.'], because: 'One more.' });
  const sums = { id: 'sums', type: 'quiz', title: 'One more', questions: [1, 2, 3, 4].map((n) => ({ ...sum(n), again: sum(n + 10) })), sources: [1] };
  await lessonIn({ blocks: [block('lock'), sums] }, async ({ frame, setContext }) => {
    await now(frame).locator('.opt').nth(PICTURES.lock.guess.answer).click();
    await checkAs(frame, 'Sure');
    await until(() => label(frame), (words) => words !== 'Check in 3D', 'the picture in 3D');
    await until(() => drawing(frame), (d) => d.paper === LOOKS.light.paper, 'the picture, light');
    await goTo(frame, 'sums');
    for (const {} of sums.questions) {
      await now(frame).locator('.opt').first().click();
      await press(frame);
      await press(frame);
    }
    await until(() => label(frame), (words) => words === 'Test me', 'the last card');
    await press(frame);
    await setContext(claude('dark'));
    await until(() => frame.evaluate(() => document.documentElement.dataset.theme), (theme) => theme === 'dark', 'the page in the dark');
    await now(frame).getByRole('button', { name: 'Back to the lesson', exact: true }).click();
    await frame.locator('#chips [data-step="lock"]').click();
    await until(() => drawing(frame), (d) => d.paper === LOOKS.dark.paper, 'the picture, dark');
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
    await checkAs(frame, 'Think so'); // and off, while the thing grows out of the page
    await frame.locator('body').press('Alt+ArrowRight');
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-after', 'the next step');
    assert.equal(await went(frame, 'step-lock'), '0 of 1 right first time · 1 back in Review');
    assert.doesNotMatch(await said(frame), /Not quite|Why/, 'how it went is not read out on the way to another step');
    await frame.locator('body').press('Alt+ArrowLeft');
    const state = await at(frame, 1);
    assert.deepEqual([state.answers, state.told, state.said, state.buttons, state.side], [
      [`right: ${named(guess.options[0])} Answer`, `wrong: ${named(guess.options[1])}`],
      stages[0].then,
      [`Not quite Why? ${named(guess.because)} This question comes back at the end. Source 1`],
      [stages[1].do],
      '3D',
    ]);
  });
});

// On a phone Contents takes the card's place, as Settings does; where the rail stands, the steps' names lie over the card.
for (const width of [717, 390]) {
  test(`Settings and the list of steps, opened before the proof, leave the picture as it was: nothing says yet how the answer went, and the way to the proof goes on: ${width}px`, { timeout: 60000 }, async () => {
    await lessonIn({ width, blocks: [block('lock')] }, async ({ tab, frame }) => {
      const { stages } = PICTURES.lock;
      await answered(frame);
      const before = await marks(frame);
      const stood = await look(frame);
      for (const [button, over] of [['#settings-btn', false], width < 600 ? ['#segs', false] : ['#map-btn', true]]) {
        await frame.locator(button).click();
        if (over) {
          await until(() => frame.locator('#nb').getAttribute('data-outline'), (outline) => outline === 'over', 'the names to come out');
          const above = await frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] .scene-name, .step[data-state="now"] .scene-sides')].filter((name) => {
            const [r, list] = [name, document.querySelector('#chips')].map((e) => e.getBoundingClientRect());
            const x = r.left + 4;
            const y = r.top + r.height / 2;
            return x > list.left && x < list.right - 8 && y > list.top && y < list.bottom && name.contains(document.elementFromPoint(x, y));
          }).map((name) => name.textContent));
          assert.deepEqual(above, [], 'nothing of the picture stands over the list');
          assert.deepEqual(await look(frame), stood, 'the card under the names is as it was');
        } else await until(() => now(frame).isVisible(), (seen) => !seen, `${button} to take the card's place`);
        assert.deepEqual(await marks(frame), before, `${button}: nothing is marked`);
        await tab.keyboard.press('Escape');
        assert.deepEqual(await at(frame, 0), stood, `${button}: the card is as it was`);
      }
      await press(frame);
      const proved = await at(frame, 1);
      assert.deepEqual([proved.told, proved.said.length], [stages[0].then, 1]);
    });
  });
}

test('Settings, opened while the page turns into the 3D that is itself the proof: how the answer went is said once the card is back', { timeout: 60000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('roman-bath')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    await now(frame).locator('.opt').nth(PICTURES['roman-bath'].guess.answer).click();
    const before = await marks(frame);
    await checkAs(frame, 'Think so');
    // Pressed from inside the page: on a busy machine a press from out here can come when the change is over.
    assert.equal(
      await frame.evaluate(() => {
        document.getElementById('settings-btn').click();
        return document.querySelector('.step[data-state="now"] .scene').dataset.side ?? null;
      }),
      null,
      'it is on its way',
    );
    await until(() => frame.evaluate(() => document.querySelector('.step[data-state="now"] .scene').dataset.side), (side) => side === 'solid', 'the thing to stand in 3D');
    await steady(frame);
    assert.deepEqual(await marks(frame), before, 'nothing is marked yet');
    assert.doesNotMatch(await frame.locator('#announce').textContent(), /Correct/, 'nor said');
    await tab.keyboard.press('Escape');
    await until(async () => (await look(frame)).said, ([verdict]) => /^Correct/.test(verdict), 'the verdict');
    assert.match(await said(frame), /Correct/);
  });
});

test('a picture that is left and opened again shows the side and the step it was on', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock'), note('after')] }, async ({ frame }) => {
    await toProof(frame);
    await turnTo(frame, 'Textbook');
    await press(frame);
    const left = await at(frame, 2);
    assert.equal(left.side, 'Textbook');
    await frame.locator('body').press('Alt+ArrowRight');
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-after', 'the next step');
    await frame.locator('body').press('Alt+ArrowLeft');
    await until(() => now(frame).getAttribute('id'), (id) => id === 'step-lock', 'the picture again');
    assert.deepEqual(await at(frame, 2), left);
    assert.equal((await turnTo(frame, '3D')).told, left.told);
  });
});

// ---- From the page to 3D and back ----------------------------------------------------------------------------------------------
// Answers the lock right: the page turns into 3D.
async function answered(frame) {
  await at(frame, 0);
  await now(frame).locator('.opt').first().click();
  await checkAs(frame, 'Think so');
  return at(frame, 0);
}
// How much of two screenshots of a picture is different, by more than that, of 255, in one of the colours: the share of
// its pixels, but for the strip at its foot where the switch comes.
const differs = (tab, one, other, more) =>
  tab.evaluate(
    async ([pngs, more]) => {
      const [a, b] = await Promise.all(
        pngs.map(async (png) => {
          const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
          const [wide, high] = [image.width, image.height].map((dots) => dots / devicePixelRatio);
          const pen = new OffscreenCanvas(wide, high - 44).getContext('2d');
          pen.drawImage(image, 0, 0, wide, high);
          return pen.getImageData(0, 0, wide, high - 44).data;
        }),
      );
      const other = (p) => [0, 1, 2].some((c) => Math.abs(a[p + c] - b[p + c]) > more);
      return Array.from({ length: a.length / 4 }, (_, o) => o * 4).filter(other).length / (a.length / 4);
    },
    [[one, other].map((png) => png.toString('base64')), more],
  );

for (const [theme, width] of [['light', 717], ['dark', 390], ...(SHOTS ? [['dark', 717], ['light', 390]] : [])]) {
  test(`the thing grows out of the page it was, and back into it; pressed on the way it turns round where it is, and then all is still: ${theme}, ${width}px`, { timeout: 120000 }, async () => {
    // How much changes from picture to picture is counted at one dot to a pixel, with SHOTS too.
    await lessonIn({ theme, width, moves: true, blocks: [block('lock')], dots: 1 }, async ({ tab, frame }) => {
      const scene = now(frame).locator('.scene');
      const side = () => scene.evaluate(({ dataset }) => dataset.side ?? null);
      const shot = () => scene.screenshot({ animations: 'allow' });
      await at(frame, 0);
      const asked = await drawing(frame);
      await now(frame).locator('.opt').first().click();
      await tab.mouse.move(0, 0);
      // From here on the page's time stands still, and goes on by a frame when it is told to.
      await tab.clock.install();
      await tab.clock.pauseAt(Date.now() + 60000);
      await frame.evaluate(watch);
      const frames = (n) => tab.clock.runFor(16 * n);
      // What was seen until now, this frame too.
      const seen = async () => {
        await frames(1);
        return watched(frame);
      };
      const settle = async (stage) => {
        await until(
          async () => {
            await frames(4); // all four are run; one at a time, a busy machine needs longer than this waits
            return scene.evaluate(({ dataset }) => [dataset.side, dataset.sharp, dataset.moving].join());
          },
          (state) => /^(page|solid),\d,$/.test(state) && state.includes(`,${stage},`),
          'the picture to be at rest',
        );
        await scene.evaluate(over);
      };

      // For the sheet, out of the pictures taken here anyway: one more of the whole page would move what is compared.
      const sheet = [];
      const keep = (name, png) => sheet.push([{ name: `lock, ${name}`, png }]);

      // The press: the first frame is the page itself, each next one is close to the one before, and the last is the picture in 3D.
      const shots = [await shot()];
      keep('answered', shots[0]);
      await press(frame);
      while ((await side()) !== 'solid') {
        await frames(2);
        shots.push(await shot());
        if ((await watched(frame)).grown.at(-1) > sheet.length / 3 - 0.02 && sheet.length < 3) keep(`${sheet.length} of 3 on the way to 3D`, shots.at(-1));
      }
      const { grown } = await seen();
      assert.ok(grown.length >= 60 && grown.length <= 72, `1.1 seconds of 60 frames: ${grown.length}`);
      assert.ok(grown[0] === 0 && grown.at(-1) === 1 && grown.every((share, i) => !i || share > grown[i - 1]), `from the page to all its depth: ${grown}`);
      const steps = [];
      for (let i = 1; i < shots.length; i++) steps.push(await differs(tab, shots[i - 1], shots[i], 40));
      const most = Math.max(...steps);
      const ends = Math.max(...steps.slice(0, 7), ...steps.slice(-6));
      const parts = steps.map((part) => part.toFixed(4)).join();
      assert.ok(most > 0.005 && most < 0.08, `between two pictures no more than a few of a hundred dots change at a stroke: ${parts}`);
      assert.ok(ends < 0.0035, `and next to none at either end, where the sharp drawing takes over: ${parts}`);
      assert.ok((await differs(tab, shots[0], shots[1], 3)) < 0.0005, 'it begins at the page');
      await settle(0);
      const solid = await shot();
      assert.ok((await differs(tab, shots.at(-1), solid, 40)) < 0.0005, 'it ends at what stands there');
      keep('in 3D', solid);
      if (SHOTS) await saveSheet(`scene-change-${width < 600 ? 'phone-' : ''}${theme}`, sheet, width);

      // Back to the page, which is the page it was. It takes half as long.
      await frame.evaluate(() => (window.__seen.grown = [1]));
      await sideOf(frame, 'Textbook').click();
      await settle(0);
      const { grown: less } = await seen();
      assert.ok(less.length >= 25 && less.length <= 34 && less.at(-1) === 0 && less.every((share, i) => !i || share < less[i - 1]), `half a second, back to nothing: ${less}`);
      assert.deepEqual([await side(), (await drawing(frame)).dots], ['page', asked.dots]);

      // Pressed on the way, twice: it turns round where it is.
      await frame.evaluate(() => (window.__seen.grown = [0]));
      const until3D = async (share) => {
        for (let i = 0; i < 60; i++) {
          await frames(1);
          if (share((await watched(frame)).grown.at(-1))) return;
        }
        assert.fail(`never there: ${(await watched(frame)).grown}`);
      };
      await sideOf(frame, '3D').click();
      await until3D((share) => share > 0.4);
      await sideOf(frame, 'Textbook').click();
      await until3D((share) => share < 0.2);
      await sideOf(frame, '3D').click();
      await settle(0);
      const { grown: way } = await seen();
      const turns = way.filter((share, i) => i && i + 1 < way.length && Math.sign(way[i + 1] - share) !== Math.sign(share - way[i - 1]));
      assert.ok(turns.length === 2 && turns[0] > 0.4 && turns[0] < 0.6 && turns[1] > 0 && turns[1] < 0.2 && way.at(-1) === 1, `up, down and up: ${way}`);
      const jump = Math.max(...way.map((share, i) => (i ? Math.abs(share - way[i - 1]) : 0)));
      assert.ok(jump < 0.12, `it never jumps: ${jump}`);
      // But for a step or two of 255, by which the browser rounds a thin line differently now and then: one of the squared paper, or the rim of a name's ring.
      assert.equal(await differs(tab, solid, await shot(), 2), 0, 'and it is the same picture again');

      // A step moves what shows, and the other side has it too.
      for (const word of ['3D', 'Textbook']) {
        await sideOf(frame, word).click();
        await settle(word === '3D' ? 0 : 1);
        const { moved, grown: before } = await seen();
        await press(frame);
        await settle(word === '3D' ? 1 : 2);
        const after = await seen();
        assert.ok(after.moved - moved > 30, `${word}: the step moved: ${after.moved - moved} frames of it`);
        assert.deepEqual([(await look(frame)).side, after.grown], [word, before], `${word}: on that side alone`);
      }
      // And then nothing runs any more.
      const rest = await seen();
      await tab.clock.runFor(2000);
      const later = await watched(frame);
      assert.deepEqual([later.asked, later.drawn], [rest.asked, rest.drawn], 'no frame is asked for, and nothing is drawn');
      assert.equal(await frame.evaluate(() => document.getAnimations().length), 0);
    });
  });
}

test('the switch goes to the page and back under a mouse, a finger and the keys, and a finger on the picture itself scrolls the page', { timeout: 90000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    const asked = await drawing(frame);
    const solid = await answered(frame);
    assert.deepEqual(await turnTo(frame, 'Textbook'), { ...solid, side: 'Textbook' }, 'the page has the same names');
    assert.equal((await drawing(frame)).dots, asked.dots, 'and is the one there was');
    assert.deepEqual(await turnTo(frame, '3D'), solid);
    // The keys: one stop on the way through the card, and from one side to the other with the arrows.
    const chosen = () => frame.evaluate(() => document.activeElement.closest('.scene-sides .seg')?.textContent ?? null);
    await primary(frame).focus();
    for (let i = 0; i < 20 && !(await chosen()); i++) await tab.keyboard.press('Shift+Tab');
    assert.equal(await chosen(), '3D');
    const ring = await sideOf(frame, '3D').evaluate((seg) => [parseFloat(getComputedStyle(seg).outlineWidth), getComputedStyle(seg).outlineColor, getComputedStyle(seg.closest('.scene')).color]);
    assert.ok(ring[0] >= 2 && ring[1] === ring[2], `it shows where the keyboard is, in the ink of the picture: ${ring}`);
    for (const [key, word] of [['ArrowLeft', 'Textbook'], ['ArrowRight', '3D'], ['ArrowUp', 'Textbook'], ['ArrowDown', '3D']]) {
      await tab.keyboard.press(key);
      assert.equal((await shows(frame, word)).side, word, key);
      assert.equal(await chosen(), word, `${key}: the keyboard goes along`);
    }
    await tab.keyboard.press('Shift+Tab');
    assert.equal(await chosen(), null, 'the other side is no stop of its own');
    // Each side has the step the other is at.
    await press(frame);
    await at(frame, 1);
    const solidStep = await drawing(frame);
    await turnTo(frame, 'Textbook');
    const pageStep = await drawing(frame);
    await press(frame);
    assert.equal((await at(frame, 2)).side, 'Textbook');
    assert.notEqual((await drawing(frame)).dots, pageStep.dots, 'the step is on the page');
    await now(frame).getByRole('button', { name: 'Back', exact: true }).click();
    await at(frame, 1);
    assert.equal((await drawing(frame)).dots, pageStep.dots);
    await turnTo(frame, '3D');
    assert.equal((await drawing(frame)).dots, solidStep.dots);
  });

  await lessonIn({ width: 390, theme: 'dark', blocks: [block('lock')] }, async ({ tab, frame, setContext }) => {
    const solid = await answered(frame);
    const scene = now(frame).locator('.scene');
    await scene.scrollIntoViewIfNeeded();
    // To a finger each side is as high as a main button, from the foot of the picture up.
    for (const word of ['Textbook', '3D']) {
      const { x, top, foot } = await sideOf(frame, word).evaluate((seg) => {
        const { left, right, top, bottom } = seg.getBoundingClientRect();
        const x = (left + right) / 2;
        const till = (y, step) => {
          while (document.elementFromPoint(x, y + step)?.closest('.seg') === seg) y += step;
          return y;
        };
        const middle = (top + bottom) / 2;
        return { x, top: till(middle, -0.25), foot: till(middle, 0.25) };
      });
      assert.ok(foot - top >= 43.5, `${word}: ${foot - top} pixels high`);
      const chat = await tab.locator('#f').boundingBox();
      for (const y of [top + 1, foot - 1]) {
        await tab.touchscreen.tap(chat.x + x, chat.y + y);
        assert.equal((await shows(frame, word)).side, word);
      }
    }
    assert.deepEqual(await look(frame), solid);
    // In a chat that keeps the frame shorter than the page, a finger that goes up over the picture scrolls it, and no more.
    const cdp = await tab.context().newCDPSession(tab);
    const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    setContext({ containerDimensions: { maxHeight: 560 } });
    await until(() => frame.evaluate(() => innerHeight), (high) => high === 560, 'the frame to be short');
    await frame.evaluate(() => scrollTo(0, 0));
    const box = await scene.boundingBox();
    const [x, y] = [box.x + box.width * 0.75, box.y + box.height / 2];
    assert.ok(y < 560, `the middle of the picture is in the frame: ${y}`);
    await finger('touchStart', x, y);
    for (let up = 12; up <= 120; up += 12) await finger('touchMove', x, y - up);
    await finger('touchEnd');
    await until(() => frame.evaluate(() => scrollY), (down) => down > 40, 'the page to scroll');
    assert.deepEqual(await look(frame), solid, 'the picture is as it was');
  });
});

// ---- Near a part ---------------------------------------------------------------------------------------------------------------
// Answers the lock right, and goes to its proof.
async function toProof(frame) {
  await answered(frame);
  await press(frame);
  return at(frame, 1);
}
// Where a part is in the window: the dot that the line of its name ends in, or, for the one that one is near, that of the slip.
async function dotOf(frame, id) {
  const { x, y, width, height } = await now(frame).locator(`.mark${id ? `[data-id="${id}"]` : ':not([data-id])'} .tip:visible`).boundingBox();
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
  test(`from the 3D on a press on a part goes near it, on to another and back again: ${theme}, ${width}px`, { timeout: 120000 }, async () => {
    await lessonIn({ theme, width, moves: true, blocks: [block('lock')] }, async ({ tab, frame, phone }) => {
      const hit = ([x, y]) => (phone ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y));
      const names = PICTURES.lock.parts.map((part) => part.name ?? part.small);
      const whole = await toProof(frame);
      const seen = async (id, what) => {
        const card = await rests(frame, true);
        assert.equal(card.near, slipOf('lock', id), what);
        const { times, inside, apart } = await fromNear(frame);
        assert.ok(times >= 1.7 && times <= 6 && inside && apart, `${what}: ${JSON.stringify({ times, inside, apart })}`);
        assert.ok(card.names.length >= 2 && card.names.every((name) => names.includes(name) && !card.near.startsWith(name)), `${what}: what else is in view has its name: ${card.names}`);
        assert.deepEqual({ ...card, near: '', names: whole.names, letters: whole.letters, lit: whole.lit, side: whole.side }, whole, `${what}: the rest of the card is as it was`);
        assert.equal(card.side, '', `${what}: the switch is out of the way`);
        const { low } = await lowContrast(frame, '.step[data-state="now"] :is(.scene-name, .scene-slip, .scene-back)', CHATS[theme]);
        assert.deepEqual(low, [], what);
      };
      const back = async (what) => assert.deepEqual(await rests(frame, false), whole, `${what}: the whole picture again`);

      // On the part itself, and once more on it, then on another that is in view, then on a name there.
      await hit(await dotOf(frame, 'upper'));
      await seen('upper', 'a press on a part');
      await hit(await dotOf(frame));
      await back('a second press on it');
      await hit(await dotOf(frame, 'upper'));
      await seen('upper', 'near it again');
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
        // Near a part that is not itself beside the way back: a press on the part one is near would lead back as well.
        await nameOf(frame, 'spring').last().tap();
        await seen('spring', 'near another');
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

test('the hand with the minus keeps its word: a second press on the thing itself goes back, and only farther along one that is cut off it goes on there', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ tab, frame }) => {
    await toProof(frame);
    const whole = await rests(frame, false);
    const scene = now(frame).locator('.scene');
    const hit = async ([x, y]) => {
      await tab.mouse.move(x, y);
      await tab.mouse.move(x + 1, y);
      assert.equal(await scene.evaluate((it) => getComputedStyle(it).cursor), 'zoom-out', `the hand at ${x}, ${y}`);
      await tab.mouse.click(x + 1, y);
    };
    const near = async (id) => {
      await nameOf(frame, id).click();
      assert.equal((await rests(frame, true)).near, slipOf('lock', id));
    };
    await near('upper');
    await hit(await dotOf(frame));
    assert.deepEqual(await rests(frame, false), whole, 'a pin, seen whole: back');

    // The body is cut off on both sides. Its left end: the farthest place there with the colour that it has where the slip's line ends.
    await near('body');
    const [x0, y0] = await dotOf(frame);
    const chat = await tab.locator('#f').boundingBox();
    const [x, y] = await scene.evaluate(
      (it, [x0, y0]) => {
        const canvas = it.querySelector('.scene-close canvas');
        const { left, top, width, height } = canvas.getBoundingClientRect();
        const k = canvas.width / width;
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        const colour = (x, y) => [0, 1, 2].map((c) => data[(Math.round((y - top) * k) * canvas.width + Math.round((x - left) * k)) * 4 + c]);
        const own = colour(x0, y0);
        for (let x = left + 8; x < left + width; x += 4)
          for (let y = top + 24; y < top + height - 24; y += 8)
            if (colour(x, y).every((c, i) => Math.abs(c - own[i]) < 3) && !document.elementFromPoint(x, y).closest('button, .scene-slip')) return [x, y];
        return null;
      },
      [x0 - chat.x, y0 - chat.y],
    );
    const from = () =>
      scene.locator('.scene-world').first().evaluate((world) => {
        const { e, f } = new DOMMatrix(world.style.transform);
        return [e, f];
      });
    const first = await from();
    const end = [chat.x + x, chat.y + y];
    await hit(end);
    assert.equal((await rests(frame, true)).near, slipOf('lock', 'body'), 'the body, pressed at its end: still near it');
    const then = await from();
    const by = then.map((e, i) => e - first[i]);
    assert.ok(by[0] > 80, `one goes on to that end: ${by}`);
    await hit(end.map((e, i) => e + by[i]));
    assert.deepEqual(await rests(frame, false), whole, 'the same place again: back');
  });
});

test('from the page a press on a part goes near it in 3D, and Whole picture brings the page back', { timeout: 90000 }, async () => {
  for (const width of [717, 390]) {
    await lessonIn({ width, moves: true, blocks: [block('lock')] }, async ({ tab, frame, phone }) => {
      const hit = ([x, y]) => (phone ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y));
      await toProof(frame);
      const page = await turnTo(frame, 'Textbook');
      const before = await drawing(frame);
      const back = async (what) => {
        assert.deepEqual(await rests(frame, false), page, what);
        const after = await drawing(frame);
        assert.deepEqual([after.side, after.dots], ['page', before.dots], what);
      };
      await hit(await dotOf(frame, 'upper'));
      const near = await rests(frame, true);
      assert.deepEqual([near.near, near.side], [slipOf('lock', 'upper'), ''], 'what the part is, and no switch');
      assert.equal((await drawing(frame)).side, 'solid', 'near is always in 3D');
      await now(frame).getByRole('button', { name: 'Whole picture' }).click();
      await back('Whole picture');
      await nameOf(frame, 'spring').click();
      assert.equal((await rests(frame, true)).near, slipOf('lock', 'spring'));
      await tab.keyboard.press('Escape');
      await back('Escape');
      // From near a part the next step is done on the page as well.
      await nameOf(frame, 'upper').click();
      await rests(frame, true);
      await press(frame);
      const last = await at(frame, 2);
      assert.deepEqual([last.near, last.side, last.told], ['', 'Textbook', `${PICTURES.lock.stages[1].then} ${PICTURES.lock.stages[1].say}`]);
    });
  }
});

test('a mouse that points at a part or a name marks both; a press that moved, one on the switch, and the second of two go nowhere', { timeout: 60000 }, async () => {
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
    // Nor does one on the switch go near what lies under it, or beside it as far as a finger reaches.
    const { left, right, top } = await now(frame).locator('.scene-sides').evaluate((sides) => sides.getBoundingClientRect());
    const chat = await tab.locator('#f').boundingBox();
    for (const x of [left + 12, right - 12]) await tab.mouse.click(chat.x + x, chat.y + top - 4);
    await shows(frame, '3D');
    assert.deepEqual(await rests(frame, false), whole, 'nor has one that took the switch');
    await tab.mouse.dblclick(x, y);
    assert.equal((await rests(frame, true)).near, slipOf('lock', 'plug'), 'pressed twice, it goes near once');
    await now(frame).getByRole('button', { name: 'Whole picture' }).click();
    assert.deepEqual(await rests(frame, false), whole);
    await nameOf(frame, 'plug').evaluate((name) => [name, name.closest('.scene').querySelector('.scene-back')].forEach((it) => it.click()));
    assert.equal((await rests(frame, true)).near, slipOf('lock', 'plug'), 'also where the way back comes up under the second press');
  });
});

// A press before the answer does nothing, and as soon as the thing stands in 3D it goes near, before the page has said how
// the answer went.
for (const [theme, width] of [['light', 717], ['dark', 390]]) {
  test(`before the answer a press on a part does nothing; before the proof it goes near and gives nothing away, and the main button goes on to the proof with the picture whole: ${theme}, ${width}px`, { timeout: 60000 }, async () => {
    await lessonIn({ theme, width, moves: true, blocks: [block('lock'), block('cone'), note('after')] }, async ({ tab, frame, phone }) => {
      const hit = ([x, y]) => (phone ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y));
      const { guess, stages } = PICTURES.lock;
      const asked = await at(frame, 0);
      await hit(await dotOf(frame, 'upper'));
      assert.deepEqual(await look(frame), asked);
      assert.equal(await now(frame).locator('.scene').evaluate((scene) => scene.dataset.near ?? scene.dataset.moving ?? null), null);
      assert.ok(!asked.caption.includes(HINT));

      const before = await marks(frame);
      const solid = await answered(frame);
      assert.ok(solid.caption.endsWith(HINT), solid.caption);
      const near = async (go) => {
        await go();
        const card = await rests(frame, true);
        assert.deepEqual({ ...card, names: solid.names, letters: solid.letters }, { ...solid, near: slipOf('lock', 'upper'), side: '' }, 'near, and the rest of the card is as it was');
        assert.deepEqual([card.said, card.buttons, await marks(frame)], [[], [stages[0].do], before], 'nothing says how the answer went');
      };
      await near(async () => hit(await dotOf(frame, 'upper')));
      await now(frame).getByRole('button', { name: 'Whole picture' }).click();
      assert.deepEqual(await rests(frame, false), solid);
      await near(() => nameOf(frame, 'upper').click());
      await press(frame);
      const proved = await at(frame, 1);
      assert.deepEqual([proved.near, proved.side, proved.told, proved.answers, proved.said.length], ['', '3D', stages[0].then, [`right: ${wordsOf('lock').named(guess.options[0])}`], 1], 'the proof, in the whole picture');
      assert.deepEqual(phone ? proved.list : proved.names, phone ? wordsOf('lock').list(1) : wordsOf('lock').names(1));

      // The next picture is left while the student is near a part of it: it counts, and is whole and at its proof when they are back.
      await goTo(frame, 'cone');
      await at(frame, 0);
      await now(frame).locator('.opt').first().click();
      await checkAs(frame, 'Think so');
      assert.ok(!(await at(frame, 0)).caption.includes(HINT), 'only the first picture says that a part can be pressed');
      await nameOf(frame, 'cone').click();
      assert.equal((await rests(frame, true)).near, slipOf('cone', 'cone'));
      await goTo(frame, 'after');
      assert.equal(await went(frame, 'step-cone'), '0 of 1 right first time · 1 back in Review');
      await frame.locator('body').press('Alt+ArrowLeft');
      const back = await at(frame, 2);
      assert.deepEqual([back.near, back.side, back.told, back.buttons, back.said.length], ['', '3D', PICTURES.cone.stages[1].then, ['Continue'], 1]);
      await nameOf(frame, 'can').click();
      assert.equal((await rests(frame, true)).near, slipOf('cone', 'can'), 'and its parts can be pressed');
    });
  });
}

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
      // The switch is one stop: it comes after the names on the picture. Those under it come after how the answer went, with its
      // source.
      if (await names.first().evaluate((name) => !name.matches('.scene-name'))) {
        await names.first().focus();
        await tab.keyboard.press('Shift+Tab');
        assert.ok(await frame.evaluate(() => document.activeElement.matches('.comment .cites a')), 'the source of how it went');
        await tab.keyboard.press('Shift+Tab');
      }
      assert.ok(await frame.evaluate(() => document.activeElement.matches('.scene-sides input:checked')), 'then the switch');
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
    await choose(frame, 'Whole lesson');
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
    await answered(frame);
    assert.equal(await reached(), wordsOf('lock').names(0).length, 'all of them once the thing stands in 3D');
    await press(frame);
    await at(frame, 1);
    const names = wordsOf('lock').names(1);
    assert.equal(await reached(), names.length);
    assert.deepEqual((await buttons()).sort(), names);
    assert.match(await read(), /radiogroup "Show the picture as"/);

    const { name, about } = PICTURES.lock.parts.find((part) => part.id === 'upper');
    await nameOf(frame, 'upper').focus();
    await tab.keyboard.press('Enter');
    const near = await rests(frame, true);
    assert.equal(await said(frame), `${name}. ${about}`);
    const [first, ...others] = await buttons();
    assert.deepEqual([first, ...others.sort()], ['Whole picture', ...near.names], 'the way back comes first, then what else is in view');
    const aloud = await read();
    assert.ok(aloud.includes(name) && aloud.includes(about), aloud);
    assert.doesNotMatch(aloud, /radio|img/, 'the switch is out of the way, and the drawing itself is not read');
  });
});

test('a name that only the page or only the 3D can point at shows on that side alone', { timeout: 60000 }, async () => {
  // In 3D the ball bulges out of the page, before the coin that lies under it.
  const parts = [{ id: 'ball', name: 'Ball', shape: 'oval', at: [0, 6], size: [10, 10], tone: 'red' }, { id: 'coin', name: 'Coin', shape: 'box', at: [0, 0.8], size: [1.6, 0.35], tone: 'grey' }];
  const picture = { v: 1, id: 'ball', caption: 'A ball on a coin.', guess: { q: 'Is {ball} whole?', options: ['Yes', 'No'], answer: 0, because: 'It is a ball.' }, parts };
  await lessonIn({ blocks: [block('lock', { picture })] }, async ({ tab, frame }) => {
    assert.deepEqual((await answered(frame)).names, ['Ball']);
    assert.deepEqual((await turnTo(frame, 'Textbook')).names, ['Ball', 'Coin']);
    assert.deepEqual((await turnTo(frame, '3D')).names, ['Ball']);
    assert.deepEqual(await now(frame).locator('.mark[data-id="coin"]').evaluate((mark) => [...mark.querySelectorAll('path, circle')].map((e) => getComputedStyle(e).visibility)), ['hidden', 'hidden', 'hidden'], 'nor is there a line to it');
  });
});

test('a sign on a part is light on the dark page and dark on the colours of the 3D', { timeout: 60000 }, async () => {
  const parts = [{ id: 'ion', name: 'Ion', shape: 'oval', at: [0, 5], size: [10, 10], tone: 'grey', print: '2+' }];
  const picture = { v: 1, id: 'ion', caption: 'An ion.', guess: { q: 'Is {ion} round?', options: ['Yes', 'No'], answer: 0, because: 'It is a ball.' }, parts };
  await lessonIn({ theme: 'dark', blocks: [block('lock', { picture })] }, async ({ frame }) => {
    const light = () => now(frame).locator('.scene-prints text').evaluateAll((all) => all.filter((t) => t.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((t) => [t.textContent, Number(getComputedStyle(t).fill.match(/\d+/)[0]) > 128]));
    await until(light, (signs) => signs.length, 'the sign on the page');
    assert.deepEqual(await light(), [['2+', true]], 'on the page of the question');
    await answered(frame);
    assert.deepEqual(await light(), [['2+', false]], 'in 3D');
    await turnTo(frame, 'Textbook');
    assert.deepEqual(await light(), [['2+', true]], 'on the page again');
  });
});

test('the page of a textbook is there before its letters are: they take longer', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [note('before'), block('lock')] }, async ({ frame }) => {
    // Whether the letters were there when something was first drawn on the page.
    await frame.evaluate(() => {
      const put = CanvasRenderingContext2D.prototype.putImageData;
      CanvasRenderingContext2D.prototype.putImageData = function (...all) {
        const scene = this.canvas.closest('.scene');
        if (scene) window.lettersFirst ??= scene.dataset.moving === undefined;
        return put.apply(this, all);
      };
    });
    await primary(frame).click();
    assert.equal(await until(() => frame.evaluate(() => window.lettersFirst), (first) => first !== undefined, 'the page to be drawn'), false);
    await until(() => now(frame).locator('.scene').evaluate(({ dataset }) => dataset.sharp), (stage) => stage === '0', 'the letters and all the rest');
  });
});

for (const width of [null, 420]) {
  test(`the letters have their places before the student comes to the picture${width ? ', at a new width too' : ''}`, { timeout: 90000 }, async () => {
    await lessonIn({ blocks: [note('before'), { id: 'heart', type: 'scene', title: 'A guess', picture: HEART, sources: [1] }] }, async ({ tab, frame }) => {
      // Long work goes on in pieces, with a pause after each: once there are no more, all is done that is done ahead.
      await frame.evaluate(() => {
        const Channel = MessageChannel;
        window.pauses = 0;
        window.last = performance.now();
        window.MessageChannel = function () {
          window.pauses++;
          window.last = performance.now();
          return new Channel();
        };
      });
      await until(() => frame.evaluate(() => performance.now() - window.last), (quiet) => quiet > 1500, 'nothing more to do ahead', 60000);
      if (width) {
        await setWidth(tab, frame, width);
        const before = await frame.evaluate(() => window.pauses);
        await until(() => frame.evaluate(() => window.pauses), (n) => n > before + 5, 'the work for the new width', 20000);
        await until(() => frame.evaluate(() => performance.now() - window.last), (quiet) => quiet > 1500, 'nothing more to do ahead', 60000);
      }
      const between = frame.evaluate(
        () =>
          new Promise((over) => {
            const put = CanvasRenderingContext2D.prototype.putImageData;
            let from = null;
            CanvasRenderingContext2D.prototype.putImageData = function (...all) {
              const scene = this.canvas.closest('.scene');
              if (scene && from === null) {
                from = window.pauses;
                new MutationObserver(() => scene.dataset.moving === undefined && over(window.pauses - from)).observe(scene, { attributes: true });
              }
              return put.apply(this, all);
            };
          }),
      );
      await primary(frame).click();
      const pieces = await between;
      assert.ok(pieces <= 5, `after the drawing the letters took ${pieces} pieces of work more`);
    });
  });
}

test('back on the page before the letters are there, the student gets the page first', { timeout: 90000 }, async () => {
  await lessonIn({ blocks: [{ id: 'heart', type: 'scene', title: 'A guess', picture: HEART, sources: [1] }] }, async ({ tab, frame }) => {
    const scene = now(frame).locator('.scene');
    const data = () => scene.evaluate(({ dataset }) => ({ ...dataset }));
    await until(data, (d) => d.sharp === '0', 'the picture', 30000);
    await now(frame).locator('.opt').first().click();
    await primary(frame).click();
    await until(data, (d) => d.side === 'solid' && d.sharp !== undefined && d.moving === undefined && d.turning === undefined, 'the 3D', 30000);
    await scene.locator('.scene-sides .seg').first().click();
    await until(data, (d) => d.side === 'page' && d.moving === undefined, 'the page again', 30000);
    await scene.locator('.scene-name').first().click();
    await until(data, (d) => d.near === 'sharp', 'the part from near', 30000);
    // At another width all is drawn again. As soon as that has begun, the student goes back.
    await scene.evaluate((node) => {
      const put = CanvasRenderingContext2D.prototype.putImageData;
      window.sides = [];
      window.early = null;
      const [page, solid] = node.querySelectorAll('.scene-world:not(.scene-close) .scene-drawn > canvas');
      CanvasRenderingContext2D.prototype.putImageData = function (...all) {
        if (this.canvas === page) window.sides.push('page');
        if (this.canvas === solid) window.sides.push('solid');
        if (window.early === null && window.sides.length) {
          window.early = node.dataset.moving !== undefined;
          node.querySelector('.scene-back').click();
        }
        return put.apply(this, all);
      };
    });
    await setWidth(tab, frame, 640);
    await until(data, (d) => d.sharp !== undefined && d.near === undefined && d.moving === undefined, 'all of it at the new width', 40000);
    const { sides, early } = await frame.evaluate(() => ({ sides: window.sides, early: window.early }));
    assert.equal(early, true, 'the letters were there already');
    assert.deepEqual(sides, ['solid', 'page', 'solid']); // a rough 3D, begun while the student was near; then what they see
  });
});

/** From now on: how many pictures are drawn while the picture card has this mark, and how many different ones are shown. A picture is
 *  begun with an empty sheet of dots. Counts work and not time, so a busy machine changes nothing. */
const drawnWhile = (scene, mark) =>
  scene.evaluate((node, mark) => {
    const [Dots, put] = [Uint8ClampedArray, CanvasRenderingContext2D.prototype.putImageData];
    window.seen = { drawn: 0, shown: new Set() };
    window.Uint8ClampedArray = class extends Dots {
      constructor(...from) {
        super(...from);
        if (node.dataset[mark] && typeof from[0] === 'number') window.seen.drawn++;
      }
    };
    CanvasRenderingContext2D.prototype.putImageData = function (image, ...at) {
      if (node.dataset[mark]) window.seen.shown.add(image.data.reduce((sum, c, i) => (i % 97 ? sum : sum + c), 0));
      return put.call(this, image, ...at);
    };
  }, mark);
const slowed = async (tab) => (await tab.context().newCDPSession(tab)).send('Emulation.setCPUThrottlingRate', { rate: 12 });

test('on a slow device the next step is drawn ahead, so that it moves all the same when it is asked for', { timeout: 90000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock')] }, async ({ tab, frame }) => {
    await answered(frame, 0);
    await slowed(tab);
    const scene = now(frame).locator('.scene');
    await until(() => scene.evaluate(({ dataset }) => dataset.ahead), (ahead) => ahead === '0', 'the next step to be drawn ahead', 60000);
    await drawnWhile(scene, 'stepping');
    await primary(frame).click();
    await until(() => scene.evaluate(({ dataset }) => dataset.sharp), (stage) => stage === '1', 'the step to be over', 60000);
    const { drawn, shown } = await frame.evaluate(() => ({ drawn: window.seen.drawn, shown: window.seen.shown.size }));
    assert.ok(!drawn && shown > 1, `on the way ${drawn} pictures were drawn and ${shown} shown`);
  });
});

test('on a slow device the thing grows out of the page in pictures that were drawn while the student read the question', { timeout: 90000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock')] }, async ({ tab, frame }) => {
    await at(frame, 0);
    await slowed(tab);
    const scene = now(frame).locator('.scene');
    await until(() => scene.evaluate(({ dataset }) => dataset.grows), (grows) => grows === '0', 'the change to be drawn ahead', 60000);
    await drawnWhile(scene, 'turning');
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    await until(() => scene.evaluate(({ dataset }) => dataset.side), (side) => side === 'solid', 'the thing to stand there', 60000);
    const { drawn, shown } = await frame.evaluate(() => ({ drawn: window.seen.drawn, shown: window.seen.shown.size }));
    assert.ok(!drawn && shown > 1, `on the way ${drawn} pictures were drawn and ${shown} shown`);
  });
});

/** From now on: the empty sheets for a frame of a movement or a rough drawing, all of one size, that are begun in the picture card. */
const roughOnes = (scene) =>
  scene.evaluate((node) => {
    const Dots = Uint8ClampedArray;
    window.rough = 0;
    window.Uint8ClampedArray = class extends Dots {
      constructor(...from) {
        super(...from);
        if (from[0] === node.clientWidth * node.clientHeight * 4) window.rough++;
      }
    };
  });
const roughSoFar = (frame) => frame.evaluate(() => window.rough);

test('a step that is pressed as soon as the picture is sharp does not wait for frames that are drawn ahead', { timeout: 90000 }, async () => {
  const battery = JSON.parse(await readFile(new URL('../src/pictures/battery.json', import.meta.url), 'utf8'));
  await lessonIn({ moves: true, blocks: [block('battery', { picture: battery })] }, async ({ tab, frame }) => {
    await answered(frame, 0);
    await slowed(tab);
    const scene = now(frame).locator('.scene');
    await until(() => scene.evaluate(({ dataset }) => dataset.sharp), (stage) => stage === '0', 'the thing to be sharp', 60000);
    await roughOnes(scene);
    // The second step is pressed in the moment in which the first is sharp: the change to the other side is being got ready then.
    const between = await scene.evaluate(async (node) => {
      const button = node.closest('.step').querySelector('[data-primary]');
      const sharp = (stage) => new Promise((go) => new MutationObserver((_, it) => node.dataset.sharp === stage && (it.disconnect(), go())).observe(node, { attributes: true }));
      const one = sharp('1');
      button.click();
      await one;
      const [from, two] = [window.rough, sharp('2')];
      button.click();
      await two;
      return window.rough - from;
    });
    assert.ok(between <= 4, `${between} rough pictures were drawn before the step was there: its first frame, itself, and two of the change that was being got ready`);
  });
});

test('what is drawn ahead stands still while the student goes near a part', { timeout: 90000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock')] }, async ({ tab, frame }) => {
    await answered(frame, 0);
    await slowed(tab);
    const scene = now(frame).locator('.scene');
    await until(() => scene.evaluate(({ dataset }) => dataset.sharp), (stage) => stage === '0', 'the thing to be sharp', 60000);
    await roughOnes(scene);
    await until(() => roughSoFar(frame), (n) => n > 1, 'frames to be drawn ahead', 60000);
    const between = await scene.evaluate(async (node) => {
      const from = window.rough;
      const there = new Promise((go) => new MutationObserver((_, it) => node.dataset.near === 'sharp' && (it.disconnect(), go())).observe(node, { attributes: true }));
      node.querySelector('.scene-name').click();
      await there;
      return window.rough - from;
    });
    assert.ok(between <= 2, `${between} frames were drawn ahead meanwhile`);
  });
});

test('where a frame turns out to be quick the step is drawn as it is shown, not played from the few frames there are', { timeout: 90000 }, async () => {
  await lessonIn({ moves: true, blocks: [block('lock')] }, async ({ tab, frame }) => {
    await answered(frame, 0);
    await slowed(tab);
    const scene = now(frame).locator('.scene');
    await until(() => scene.evaluate(({ dataset }) => dataset.sharp), (stage) => stage === '0', 'the thing to be sharp', 60000);
    await roughOnes(scene);
    // From the sixth frame on the clock stands still: it takes no time.
    await until(() => roughSoFar(frame), (n) => n > 5, 'six frames to be drawn ahead', 60000);
    await frame.evaluate(() => {
      const [clock, still] = [performance.now.bind(performance), performance.now()];
      performance.now = () => still;
      window.goOn = () => (performance.now = clock);
    });
    await tab.waitForTimeout(4000);
    await frame.evaluate(() => window.goOn());
    await drawnWhile(scene, 'stepping');
    await primary(frame).click();
    await until(() => scene.evaluate(({ dataset }) => dataset.sharp), (stage) => stage === '1', 'the step to be over', 60000);
    assert.ok((await frame.evaluate(() => window.seen.drawn)) > 0, 'the step was played from the frames drawn ahead');
  });
});

test('while a step moves its parts no sign and no arrow stays behind, and at rest each is on its part again', { timeout: 60000 }, async () => {
  const parts = [{ id: 'ion', name: 'Ion', shape: 'oval', at: [0, 5], size: [6, 6], tone: 'grey', print: '2+' }, { id: 'ground', name: 'Ground', shape: 'box', at: [10, 1], size: [30, 1], tone: 'straw' }, { id: 'way', name: 'Way', shape: 'arrow', points: [[4, 10], [12, 10]] }];
  const picture = { v: 1, id: 'ion', caption: 'An ion.', guess: { q: 'Where does {ion} go?', options: ['Right', 'Left'], answer: 0, because: 'It goes right.', after: 1 }, parts, stages: [{ do: 'Let it go', then: 'It goes right', hide: ['way'], change: { ion: { at: [20, 5] } } }] };
  await lessonIn({ moves: true, blocks: [block('lock', { picture })] }, async ({ frame }) => {
    await answered(frame);
    const scene = now(frame).locator('.scene');
    const place = () => scene.evaluate((it) => [...it.querySelectorAll('.scene-prints text')].filter((t) => t.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((t) => Math.round(t.getBoundingClientRect().x)));
    const [before] = await place();
    assert.equal(await scene.locator('.run:not(.under)').count(), 1, 'the arrow is there at first');
    await scene.evaluate((it) => {
      const seen = (window.signs = []);
      const look = () => {
        if (it.dataset.stepping) seen.push([...it.querySelectorAll('.scene-prints, .run, .head')].some((p) => Number(getComputedStyle(p).opacity) > 0));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await primary(frame).click();
    const [after] = await until(place, (places) => places.length && places[0] !== before, 'the sign at its new place');
    assert.ok(after > before + 50, 'it has gone along');
    const seen = await frame.evaluate(() => window.signs);
    assert.ok(seen.length > 1 && !seen.includes(true), `a sign or an arrow showed in ${seen.filter(Boolean).length} of ${seen.length} frames of the way`);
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
    assert.deepEqual([last.near, last.names, last.side], ['', wordsOf('lock').names(2), '3D'], 'the step, in the whole picture');
    await near('plug');
    await now(frame).getByRole('button', { name: 'Back', exact: true }).click();
    assert.deepEqual(await at(frame, 1), whole, 'and back');
    await press(frame);
    await at(frame, 2);
    await near('key2');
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
      [() => setWidth(tab, frame, 717), (d) => d.named > 0 && d.wide > 480, 'wide again'], // the steps down the side take more room with larger text,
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
    await until(() => drawing(frame), (d) => d.paper === LOOKS.light.paper && d.size === first.size && d.wide === first.wide, 'as at first');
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
    assert.deepEqual([again.dots, again.high, again.side], [first.dots, first.high, first.side], 'the same picture as before all that');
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
      () => pressed('.scene-sides input:not(:checked)'),
      () => pressed('.acts button', ...PICTURES.lock.stages.map((stage) => stage.do)),
      back,
    ];
    const rest = () =>
      until(
        () => now(frame).locator('.scene').evaluate(({ dataset }) => ({ ...dataset })),
        ({ sharp, near, moving, turning }) => sharp && near !== 'true' && !moving && !turning,
        'the picture to come to rest',
      );
    for (let round = 0; round < 15; round++) {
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
    await rest();
    await pressed('.scene-sides input[value="solid"]');
    while ((await rest()).sharp !== '1') await back();
    assert.deepEqual(await until(() => drawing(frame), ({ dots }) => dots === before.dots, 'the picture to be as at first'), before);
  });
});

// ---- Its size, and a drawing that can't be made --------------------------------------------------------------------------------
test('nothing jumps: the card is as high from its first frame as when the picture is there, and from the answer on as when the thing stands in 3D', { timeout: 60000 }, async () => {
  const picture = { ...PICTURES.lock, simplified: undefined }; // so that on a phone the hint takes a line of its own under it
  for (const width of [717, 390]) {
    await lessonIn({ width, moves: true, blocks: [note('before'), block('lock', { picture })] }, async ({ frame }) => {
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
      const seen = () => frame.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(() => done(window.__high.splice(0).filter((high, i, all) => high !== all[i - 1]))))));
      await press(frame);
      await at(frame, 0);
      const high = await seen();
      assert.equal(high.length, 1, `one height from the first frame on, at ${width}px: ${high}`);
      assert.ok(parseInt(high[0]) > 200, high[0]);
      await now(frame).locator('.opt').first().click();
      await seen();
      await checkAs(frame, 'Think so');
      await at(frame, 0);
      const then = await seen();
      assert.ok(then.length <= 2, `with the answer the card has another height, and keeps it, at ${width}px: ${then}`);
      assert.equal(parseInt(then.at(-1)), parseInt(high[0]), 'the picture has the same all the time');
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
  const sorry = 'This part couldn’t be shown on this page. Ask Claude about it.';
  const errors = [];
  await lessonIn({ blocks: [note('before'), block('cone'), block('lock', { id: 'grows' }), block('lock'), block('roman-bath'), block('lock', { id: 'near' }), block('lock', { id: 'pointed' }), note('after')], errors }, async ({ tab, frame, seen }) => {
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

    // While the thing grows out of the page, and at a step on the way to the proof: the note stands in the picture's place, and
    // the verdict comes all the same.
    const { guess } = PICTURES.lock;
    const lock = wordsOf('lock');
    const verdict = { answers: [`right: ${lock.named(guess.options[0])} Answer`, `wrong: ${lock.named(guess.options[1])}`], said: [`Not quite Why? ${lock.named(guess.because)} This question comes back at the end. Source 1`] };
    for (const [n, id, what] of [[2, 'grows', 'while it grows'], [3, 'lock', 'before the proof']]) {
      await at(frame, 0);
      await now(frame).locator('.opt').nth(1).click();
      if (id === 'grows') await tab.emulateMedia({ reducedMotion: 'no-preference' });
      else {
        await checkAs(frame, 'Think so');
        await at(frame, 0);
      }
      await draws(frame, false);
      await press(frame);
      await fault(n, what);
      const { answers, said: comments } = await until(() => look(frame), (card) => card.said.length, `${what}: the verdict to have faded in`);
      assert.deepEqual({ answers, said: comments }, verdict, what);
      await tab.emulateMedia({ reducedMotion: 'reduce' });
      await draws(frame, true);
      await press(frame);
      assert.equal(await went(frame, `step-${id}`), '0 of 1 right first time · 1 back in Review');
    }

    // At a step after the proof: what was said of the answer is back.
    await at(frame, 0);
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    const proved = await at(frame, 0);
    await draws(frame, false);
    await press(frame);
    await fault(4, 'after the proof');
    const last = await look(frame);
    assert.deepEqual([last.answers, last.said], [proved.answers, proved.said]);

    // From near a part, and where a mouse only points at one: the same.
    const pointAt = async (name) => {
      const { x, y } = await name.boundingBox();
      await tab.mouse.move(x + 4, y + 4);
      await tab.mouse.move(x + 5, y + 5);
    };
    for (const [n, what, does] of [[5, 'near a part', (name) => name.evaluate((e) => e.click())], [6, 'pointing at a part', pointAt]]) {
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
    await choose(frame, 'Whole lesson');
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

test('while the server puts the picture in, the card lists its step with the others', { timeout: 60000 }, async () => {
  const host = await openHost({}, claude('light'));
  try {
    const { args } = results.quicksort;
    await host.bridge.sendToolInput({ arguments: { ...args, lesson: { ...args.lesson, blocks: [note('before'), { ...block('lock'), sources: undefined, picture: 'lock' }, note('after')] } } });
    await until(() => host.frame.locator('#wait-size').textContent(), (line) => line.startsWith('3 steps'), 'the size of the lesson');
    assert.deepEqual(await host.frame.locator('#wait-plan > li').allTextContents(), ['1Note before', `2${TITLES.lock}`, '3Note after']);
  } finally {
    await host.tab.close();
  }
});

test('a picture is built while the student is on a card before it, so that the press that opens it has none of that to do', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [note('before'), block('roman-bath')] }, async ({ frame }) => {
    // How much is worked out is seen by how often the page asks for a distance: a slow machine doesn't change that.
    await frame.evaluate(() => {
      const { hypot } = Math;
      window.asked = 0;
      Math.hypot = (...sides) => {
        window.asked++;
        return hypot(...sides);
      };
    });
    const rest = () => frame.evaluate(async () => {
      const before = window.asked;
      await new Promise((go) => setTimeout(go, 500));
      return window.asked - before;
    });
    await until(rest, (more) => more === 0, 'the picture to be built');
    const pressed = await frame.evaluate(() => {
      const before = window.asked;
      document.querySelector('.step[data-state="now"] [data-primary]').click();
      return window.asked - before;
    });
    assert.equal(await now(frame).getAttribute('id'), 'step-roman-bath');
    assert.ok(pressed < 200, `the press asked for ${pressed} distances`);
    assert.deepEqual((await at(frame, 0)).letters, wordsOf('roman-bath').letters(0));
  });
});

test('what the student asks about a picture, and what the recap says of their answer, have the parts by name, as a sentence does', { timeout: 60000 }, async () => {
  await lessonIn({ blocks: [block('lock')] }, async ({ frame, seen }) => {
    const { guess } = PICTURES.lock;
    const { plain } = wordsOf('lock');
    await at(frame, 0);
    await now(frame).locator('.opt').nth(1).click();
    await checkAs(frame, 'Think so');
    await at(frame, 0);
    await press(frame);
    await at(frame, 1);
    await frame.locator('#ask-btn').click();
    await now(frame).locator('.ask-list button').first().click();
    const [message] = await until(() => seen.messages, (all) => all.length === 1, 'the question to reach the chat');
    for (const words of [guess.q, guess.options[1]]) assert.ok(message.includes(plain(words)), `“${plain(words)}” is in what is asked: ${message}`);
    assert.doesNotMatch(message, /[{}]|\([A-F]\)/);
    assert.equal(plain(guess.options[1]), 'The plug turns, but with force');
    await goTo(frame, 'recap');
    assert.match(await now(frame).innerText(), /You said “The plug turns, but with force”\./);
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
        return { name: of('.scene-name[data-lit="false"]', 'color'), lit: of('.scene-name[data-lit="true"]', 'backgroundColor'), paper: of('.scene', 'backgroundColor'), chosen: of('.scene-sides .seg:has(:checked)', 'backgroundColor'), other: of('.scene-sides .seg:not(:has(:checked))', 'color') };
      });
    const own = await colours();
    await tab.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    assert.deepEqual(await colours(), own);
    const { low } = await lowContrast(frame, '.step[data-state="now"] .cell :is(.q, .caption, .answers, .scene-told, .band)', ['#000000']);
    assert.deepEqual(low, []);
  });
});
