// node --test page-tests/host-fix-input.js
//
// Keys, focus, and answers typed on a phone. Each key does one thing, where the student expects it: the page's own keys
// (Enter for the main button, A to H, Alt+← →) work from the open card or the page itself, and a key pressed in a
// control anywhere else acts on that control only. Esc closes the innermost open layer and gives the keyboard back to
// what opened it. A held key acts once. When the page moves or hides what has the keyboard, the keyboard lands on the
// step, or on the button that is left. The outline is one Tab stop, with the arrows inside it. Nothing is said twice.
// A right answer typed on a phone keyboard is marked right, and the boxes it is typed in are big enough that an iPhone
// doesn't zoom in on them.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, client, load, openHost as open, until, now, press, opened, shoot, setWidth, back, SHOTS } from './harness.js';

useHost();

// python-basics, for its code steps and practice; the harness teaches the other two.
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  const taught = await client.callTool({ name: 'teach', arguments: args });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  results['python-basics'] = { args, result: taught };
});

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const BOTH = ['inline', 'fullscreen'];
// Claude's dark look, as it passes it to a view.
const DARK = {
  theme: 'dark',
  styles: { variables: { '--color-background-primary': '#30302E', '--color-background-secondary': '#262624', '--color-text-primary': '#FAF9F5', '--color-text-secondary': '#C2C0B6', '--color-border-primary': 'rgba(222, 220, 209, 0.4)', '--color-border-tertiary': 'rgba(222, 220, 209, 0.15)', '--color-ring-primary': 'rgba(250, 249, 245, 0.7)' } },
};
const LIGHT = {
  theme: 'light',
  styles: { variables: { '--color-background-primary': '#FFFFFF', '--color-background-secondary': '#F5F4ED', '--color-text-primary': '#141413', '--color-text-secondary': '#3D3D3A', '--color-border-primary': 'rgba(31, 30, 29, 0.4)', '--color-border-tertiary': 'rgba(31, 30, 29, 0.15)', '--color-ring-primary': 'rgba(20, 20, 19, 0.7)' } },
};
const CHAT = { dark: '#262624', light: '#FAF9F5' };
// In the chat, this wide, under the chat's height cap where one is given; or filling a window (full screen, or the
// side panel, which Claude reports as fullscreen too).
const inChat = (width, maxHeight = 0, look = DARK) => ({ ...look, displayMode: 'inline', availableDisplayModes: BOTH, containerDimensions: maxHeight ? { width, maxHeight } : { width } });
const filled = (width, height, look = DARK) => ({ ...look, displayMode: 'fullscreen', availableDisplayModes: BOTH, containerDimensions: { width, height } });

// Opens the stand-in host on a lesson (or a lesson made from one), in a chat of Claude's colour. A full-screen view gets
// a window of its height. Python is not fetched here: the code steps say it didn't load, which none of these tests
// mind.
async function lessonIn(name, context, { width = context.containerDimensions?.width ?? 760, height = 900, touch = false, lesson = null } = {}) {
  const host = await open(CAPS, context, { width, touch });
  host.tab.setDefaultTimeout(10000);
  await host.tab.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  await host.tab.evaluate(([bg, scheme]) => {
    document.body.style.background = bg;
    document.documentElement.style.colorScheme = scheme;
  }, [CHAT[context.theme], context.theme]);
  if (context.displayMode === 'fullscreen') {
    await host.tab.setViewportSize({ width: width + 40, height });
    host.setContext({});
  }
  const { args, result } = results[name];
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult(lesson ? { ...result, structuredContent: { ...result.structuredContent, lesson } } : result);
  await opened(host.frame);
  return host;
}
const lessonOf = (name) => results[name].result.structuredContent.lesson;
// Python's failure to load (the CDN is blocked here) is the only error these lessons may log.
const errorsOf = (seen) => seen.errors.filter((e) => !/jsdelivr|pyodide|Failed to load resource/i.test(e));
// Two frames drawn and a little more: long enough for a key's effects, the ones that should not happen included.
const settle = (frame, ms = 150) => frame.evaluate((t) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, t)))), ms);

// What has the keyboard: where it is on the page, and what it is.
const focusOf = (frame) =>
  frame.evaluate(() => {
    const f = document.activeElement;
    if (!f || f === document.body || f === document.documentElement) return 'page';
    const where = f.closest('#settings') ? 'settings' : f.closest('#outline') ? 'outline' : f.closest('.ask-list') ? 'ask list' : f.closest('#bar, .title-row') ? 'bar' : f.closest('#room') ? 'room' : f.closest('.step') ? f.closest('.step').id : 'elsewhere';
    const radio = f.type === 'radio' ? `${f.name}=${f.value}${f.checked ? ' checked' : ''}` : '';
    const name = (f.getAttribute('aria-label') ?? (radio || f.textContent)).trim().replace(/\s+/g, ' ').slice(0, 50);
    return `${where}: ${f.tagName.toLowerCase()}${f.id ? `#${f.id}` : ''} ${radio ? `(${radio})` : JSON.stringify(name)}`;
  });
// Where the lesson is, as the student sees it: the open step, the answer picked there and what its band says, what is
// open over or beside it, the view and its display mode, and the choices in the settings.
const state = (frame) =>
  frame.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const card = document.querySelector('.nb:not(.whole) .step[data-state="now"]');
    const opts = [...(card?.querySelectorAll('.opt') ?? [])];
    return {
      step: card?.id ?? null,
      picked: 'ABCDEFGH'[opts.findIndex((o) => o.querySelector('input').checked)] ?? '',
      band: card?.querySelector('.band:not([hidden]) .band-h')?.textContent.trim() ?? '',
      settings: !$('settings').hidden,
      rows: !$('step-map').hidden,
      ask: [...document.querySelectorAll('.ask-list')].some((l) => !l.hidden),
      display: document.documentElement.dataset.display,
      whole: $('nb').classList.contains('whole'),
      view: document.querySelector('input[name="view"]:checked')?.value ?? null,
      look: document.querySelector('input[name="look"]:checked')?.value ?? null,
      text: document.documentElement.dataset.text,
    };
  });

// Presses a key and checks that it did what is expected and nothing more: each field of expect (a value, a regular
// expression or a test) is what the key changes, and every other field of the lesson's state, the keyboard's place,
// the display modes asked for and the messages sent stay as they were. Returns the state after.
async function key(host, k, expect = {}, why = k) {
  const { tab, frame, seen } = host;
  const read = async () => ({ ...(await state(frame)), focus: await focusOf(frame), modes: seen.modes.join(','), sent: seen.messages.length });
  const was = await read();
  const meets = (field, v) => {
    const want = expect[field];
    if (want instanceof RegExp) return want.test(String(v));
    if (typeof want === 'function') return want(v, was[field]);
    return v === want;
  };
  await tab.keyboard.press(k);
  const after = await until(read, (s) => Object.keys(expect).every((f) => meets(f, s[f])), `${why}: ${JSON.stringify(expect, (_, v) => (v instanceof RegExp ? String(v) : v))}`).catch(async (err) => {
    throw new Error(`${err.message}\n  before: ${JSON.stringify(was)}`);
  });
  await settle(frame);
  const settled = await read();
  for (const f of Object.keys(settled)) {
    if (f in expect) assert.ok(meets(f, settled[f]), `${why}: ${f} is ${JSON.stringify(settled[f])}`);
    else assert.deepEqual(settled[f], was[f], `${why}: ${f} should not change (was ${JSON.stringify(was[f])}, now ${JSON.stringify(settled[f])})`);
  }
  return settled;
}

// What a screen reader is given for an element: its role, name and description, from Chromium's accessibility tree.
// The frame has a session of its own where Chromium runs it in a process of its own; else it is found in the tab's.
async function ax(host, selector) {
  const { tab, frame } = host;
  let session = await tab.context().newCDPSession(frame).catch(() => null);
  let doc;
  if (session) {
    await session.send('DOM.enable');
    ({ root: doc } = await session.send('DOM.getDocument', { depth: 0 }));
  } else {
    session = await tab.context().newCDPSession(tab);
    await session.send('DOM.enable');
    const { frameTree } = await session.send('Page.getFrameTree');
    const id = frameTree.childFrames.find((f) => f.frame.url === frame.url()).frame.id;
    const { root } = await session.send('DOM.getDocument', { depth: -1, pierce: true });
    const find = (n) => (n.frameId === id && n.contentDocument ? n.contentDocument : [...(n.children ?? []), ...(n.contentDocument ? [n.contentDocument] : [])].map(find).find(Boolean));
    doc = find(root);
  }
  try {
    await session.send('Accessibility.enable');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: doc.nodeId, selector });
    assert.ok(nodeId, `nothing matches ${selector}`);
    const { nodes } = await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    const n = nodes[0];
    return { role: n.role?.value ?? '', name: n.name?.value ?? '', description: n.description?.value ?? '' };
  } finally {
    await session.detach().catch(() => {});
  }
}
// Everything said aloud from here on: what #announce says and what each live region (role=status, aria-live) shows,
// once per change.
const listen = (frame) =>
  frame.evaluate(() => {
    window.__said = [];
    const live = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest('#announce, [role="status"], [aria-live]:not([aria-live="off"])');
    new MutationObserver((list) => {
      for (const region of new Set(list.map((m) => live(m.target)).filter(Boolean))) {
        const text = region.textContent.trim().replace(/\s+/g, ' ');
        if (text) window.__said.push({ region: region.id || region.className, text });
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
const said = (frame) => frame.evaluate(() => window.__said.splice(0));

// The lesson's own steps by keyboard: Show me step 1 from the page itself, then Continue from each heading.
const start = async (host) => {
  await pageHasKeys(host.frame);
  const first = await host.frame.evaluate(() => document.querySelectorAll('#steps > .step')[1].id);
  // The outline comes with the first step, open where the frame is wide.
  await key(host, 'Enter', { step: first, focus: new RegExp(`^${first}: h2`), rows: () => true }, 'Enter on the opening card');
};
// The keyboard in the lesson's frame, on the page itself (nothing in it focused), as after a click on its text.
const pageHasKeys = async (frame) => {
  await frame.locator('.step[data-state="now"] [data-primary]').focus();
  await frame.evaluate(() => document.activeElement.blur());
};
// Goes straight to a step by its place in the outline (the goal is 0), with a click, as a student would point at it.
const toStep = async (frame, k) => {
  await frame.locator('#chips .chip, #map-list .map-row').filter({ visible: true }).nth(k).click();
  const open = () => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].indexOf(document.querySelector('.step[data-state="now"]')));
  await until(open, (at) => at === k, `step ${k} to open`);
};

test('keys-1: Enter or Ctrl+Enter on a settings choice, or in About’s copy box, acts there only: no check, no step change', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame, seen } = host;
  try {
    const blocks = lessonOf('quicksort').blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await start(host);
    await toStep(frame, quiz + 1);
    // An answer picked, not checked yet.
    await now(frame).locator('.opt').nth(1).click();
    await frame.locator('#settings-btn').click();
    await frame.locator('input[name="text"][value="normal"]').focus();
    await key(host, 'Enter', {}, 'Enter on the Text choice "Normal"');
    await key(host, 'Control+Enter', {}, 'Ctrl+Enter on the Text choice "Normal"');
    // Enter on a choice that is not picked yet picks it, as Space does.
    await frame.locator('input[name="look"][value="paper"]').focus();
    await key(host, 'Enter', { look: 'paper', focus: 'settings: input (look=paper checked)' }, 'Enter on the Mode choice "Light"');
    await frame.locator('input[name="look"][value="auto"]').check();

    // On a reading step, Enter and Ctrl+Enter on a Font choice leave the step where it is.
    await toStep(frame, 1);
    await frame.locator('input[name="font"][value="plain"]').focus();
    await key(host, 'Enter', {}, 'Enter on the Font choice "Plain"');
    await key(host, 'Control+Enter', {}, 'Ctrl+Enter on the Font choice "Plain"');
    // About this view's copy box (the frame may not write to the clipboard, so the text shows to copy).
    await frame.locator('#about > summary').click();
    await frame.locator('#about-copy').click();
    await until(() => frame.evaluate(() => document.activeElement?.id), (id) => id === 'about-text', 'the copy box');
    await key(host, 'Control+Enter', {}, 'Ctrl+Enter in About’s copy box');
    await key(host, 'Enter', {}, 'Enter in About’s copy box');

    // From the page itself and from the card, Enter still presses the card's main button.
    await frame.evaluate(() => document.activeElement.blur());
    await key(host, 'Enter', { step: `step-${blocks[1].id}`, focus: new RegExp(`^step-${blocks[1].id}: h2`) }, 'Enter on the page itself');
    assert.deepEqual(errorsOf(seen), []);
  } finally {
    await host.tab.close();
  }
});

test('keys-3: Esc closes the innermost open layer and gives the keyboard back to what opened it; in full screen with nothing open it goes back to the chat', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame } = host;
  try {
    await start(host);
    // The outline over the card: Esc folds it, and the keyboard is back on its button.
    await frame.locator('#map-btn').focus();
    await key(host, 'Enter', { rows: true, focus: /^outline: button "1\. / }, 'Enter on the Steps button');
    await key(host, 'Escape', { rows: false, focus: 'outline: button#map-btn "Steps"' }, 'Esc in the outline');

    // The settings: Esc closes them from a choice inside, and the keyboard is back on the Settings button.
    await frame.locator('#settings-btn').focus();
    await key(host, 'Enter', { settings: true }, 'Enter on Settings');
    await key(host, 'Tab', { focus: 'settings: input (view=steps checked)' }, 'Tab into the settings');
    await key(host, 'Escape', { settings: false, focus: 'bar: button#settings-btn "Settings"' }, 'Esc in the settings');
    assert.equal(await frame.locator('#settings-btn').getAttribute('aria-expanded'), 'false');

    // Both open: the outline over the card, then the settings. Esc in the settings folds the outline (the inner layer)
    // and leaves the keyboard where it is; the next Esc closes the settings. (Where opening the settings folds the
    // outline itself, the first Esc closes the settings.)
    await frame.locator('#map-btn').click();
    await frame.locator('#settings-btn').click();
    await frame.locator('input[name="text"][value="normal"]').focus();
    if (await frame.locator('#step-map').isVisible()) await key(host, 'Escape', { rows: false }, 'Esc in the settings, with the outline over the card');
    await key(host, 'Escape', { settings: false, focus: 'bar: button#settings-btn "Settings"' }, 'Esc in the settings, with nothing else open');

    // Ask's list and the settings: Esc closes the list first, then the settings, and leaves the keyboard on Ask.
    await frame.locator('#settings-btn').click();
    await now(frame).locator('.ask').focus();
    await key(host, 'Enter', { ask: true, focus: /^ask list: button/ }, 'Enter on Ask');
    await key(host, 'Escape', { ask: false, focus: /^step-idea: button/ }, 'Esc in Ask’s list');
    await key(host, 'Escape', { settings: false }, 'Esc on Ask, with the settings open');
  } finally {
    await host.tab.close();
  }

  // Full screen: Esc with nothing open goes back to the chat; with the settings open, it only closes them; in a text box
  // it is the box's.
  const full = await lessonIn('quicksort', filled(1200, 800), { width: 1200, height: 800 });
  try {
    const { frame: f } = full;
    await start(full);
    await f.locator('#settings-btn').click();
    await f.locator('input[name="text"][value="normal"]').focus();
    await key(full, 'Escape', { settings: false, focus: 'bar: button#settings-btn "Settings"' }, 'Esc in the settings, full screen');
    const practice = lessonOf('quicksort').blocks.findIndex((b) => b.type === 'practice');
    await toStep(f, practice + 1);
    await now(f).locator('input.answer').focus();
    await key(full, 'Escape', {}, 'Esc in an answer box, full screen');
    await f.evaluate(() => document.querySelector('.step[data-state="now"] h2').focus());
    await key(full, 'Escape', { display: 'inline', modes: 'inline' }, 'Esc on the card, full screen, nothing open');
  } finally {
    await full.tab.close();
  }
});

test('keys-6: arrowing through the Show choices asks the host for nothing; Space on The whole lesson does', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame, seen } = host;
  try {
    await start(host);
    await frame.locator('#settings-btn').click();
    await frame.locator('input[name="view"][value="steps"]').focus();
    await key(host, 'ArrowDown', { focus: 'settings: input (view=whole)' }, 'ArrowDown in Show');
    await key(host, 'ArrowUp', { focus: 'settings: input (view=steps checked)' }, 'ArrowUp in Show');
    await key(host, 'ArrowRight', { focus: 'settings: input (view=whole)' }, 'ArrowRight in Show');
    assert.deepEqual(seen.modes, [], 'no display mode asked for');
    // A deliberate press: Space picks it, and the whole lesson opens in full screen.
    await host.tab.keyboard.press('Space');
    await until(() => seen.modes, (m) => m.length === 1, 'the full screen request');
    assert.deepEqual(seen.modes, ['fullscreen']);
    await until(() => state(frame), (s) => s.whole && s.display === 'fullscreen', 'the whole lesson in full screen');
  } finally {
    await host.tab.close();
  }
});

test('keys-7: after Open full screen on the more-room line, the keyboard is on the step, not the page', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717, 700));
  const { frame, seen } = host;
  try {
    const run = lessonOf('quicksort').blocks.find((b) => b.type === 'algorithm');
    await start(host);
    await toStep(frame, 2);
    await until(() => frame.locator('#room').isVisible(), Boolean, 'the more-room line');
    await frame.locator('#room-btn').focus();
    await host.tab.keyboard.press('Enter');
    await until(() => state(frame), (s) => s.display === 'fullscreen', 'full screen');
    assert.deepEqual(seen.modes, ['fullscreen']);
    await until(() => focusOf(frame), (f) => f.startsWith(`step-${run.id}: h2`), 'the keyboard on the run’s heading');
  } finally {
    await host.tab.close();
  }
});

test('keys-8: in the whole lesson, a step picked in the outline takes the keyboard to its heading and says its name', { timeout: 90000 }, async () => {
  for (const [width, list] of [[1200, '#map-list .map-row'], [620, '#chips .chip']]) {
    const host = await lessonIn('quicksort', filled(width, 800), { width, height: 800 });
    const { frame } = host;
    try {
      const blocks = lessonOf('quicksort').blocks;
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
      await until(() => state(frame), (s) => s.whole, 'the whole lesson');
      await frame.locator('#settings-btn').click();
      await listen(frame);
      await frame.locator(list).nth(4).focus();
      await host.tab.keyboard.press('Enter');
      await until(() => focusOf(frame), (f) => f.startsWith(`step-${blocks[3].id}: h2`), `at ${width}px, the keyboard on step 4’s heading`);
      await until(() => said(frame), (s) => s.some((x) => x.text.startsWith(`Step 4 of ${blocks.length}`) && x.text.includes(blocks[3].title)), `at ${width}px, step 4 named`);
    } finally {
      await host.tab.close();
    }
  }
});

test('keys-9: a held Enter acts once: on Continue it goes one step, and on Think so it checks without moving on', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { tab, frame, seen } = host;
  const hold = async (times = 9) => {
    for (let k = 0; k < times; k++) {
      await tab.keyboard.down('Enter');
      await settle(frame, 30);
    }
    await tab.keyboard.up('Enter');
    await settle(frame, 300);
  };
  try {
    const blocks = lessonOf('quicksort').blocks;
    await start(host);
    await now(frame).locator('[data-primary]').focus();
    await hold();
    assert.equal((await state(frame)).step, `step-${blocks[1].id}`, 'one step on, not two');

    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await toStep(frame, quiz + 1);
    await now(frame).locator('.opt').nth(blocks[quiz].questions[0].answer).click();
    await now(frame).locator('[data-primary]').focus();
    await hold();
    const s = await state(frame);
    assert.equal(s.step, `step-${blocks[quiz].id}`, 'still on the question');
    assert.equal(s.band, 'Correct', 'checked, with its feedback in view');

    // Ctrl+Enter held in the recap's box sends it once.
    await toStep(frame, blocks.length + 1);
    await now(frame).locator('.explain-back > summary').click();
    await frame.locator('#explain-text').fill('It compares every item with the pivot each time.');
    for (let k = 0; k < 9; k++) {
      await tab.keyboard.down('Control');
      await tab.keyboard.down('Enter');
      await settle(frame, 30);
    }
    await tab.keyboard.up('Enter');
    await tab.keyboard.up('Control');
    await settle(frame, 300);
    assert.equal(seen.messages.length, 1, 'one message');
  } finally {
    await host.tab.close();
  }
});

test('keys-10: Ctrl, Cmd or Alt with a letter never picks an answer; a plain letter does', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame } = host;
  try {
    const blocks = lessonOf('quicksort').blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await start(host);
    await toStep(frame, quiz + 1);
    await now(frame).locator('.opt').nth(0).click();
    await now(frame).locator('.opt input').nth(0).focus();
    for (const k of ['Control+c', 'Control+b', 'Meta+b', 'Alt+c', 'Control+Shift+b']) await key(host, k, {}, `${k} on an option`);
    await key(host, 'b', { picked: 'B', focus: `step-${blocks[quiz].id}: input (${blocks[quiz].id}-0=1 checked)` }, 'a plain b');
  } finally {
    await host.tab.close();
  }
});

test('keys-13: each thing is said once; a row and a number are described by what the step is for; Ask’s note is read with its list', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame } = host;
  try {
    const blocks = lessonOf('quicksort').blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await start(host);
    await listen(frame);
    // Copy in About this view: its note says so, once.
    await frame.locator('#settings-btn').click();
    await frame.locator('#about > summary').click();
    await frame.locator('#about-copy').click();
    await until(() => frame.locator('#about-note').textContent(), (t) => t.length > 0, 'the note under Copy');
    await settle(frame, 200);
    const copied = (await said(frame)).filter((x) => /^Cop/.test(x.text));
    assert.equal(copied.length, 1, `said once: ${JSON.stringify(copied)}`);
    await frame.locator('#settings-btn').click();

    // A check's result: said once.
    await toStep(frame, quiz + 1);
    const wrong = blocks[quiz].questions[0].answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await settle(frame);
    await said(frame);
    await now(frame).getByRole('button', { name: 'Think so' }).click();
    await until(() => state(frame), (s) => s.band !== '', 'the result');
    await settle(frame, 200);
    const result = (await said(frame)).filter((x) => /^Not quite/.test(x.text));
    assert.equal(result.length, 1, `said once: ${JSON.stringify(result)}`);

    // A number in the strip: named for its step and how it went, described by what the step is for.
    const chip = await ax(host, '#chips .chip[aria-current="step"]');
    assert.equal(chip.name, `Step ${quiz + 1}: ${blocks[quiz].title}`);
    assert.equal(chip.description, blocks[quiz].summary, 'described by its summary, not its name again');
    const done = await ax(host, '#chips li:nth-child(2) .chip');
    assert.equal(done.description, blocks[0].summary);

    // Ask's list: the note on where Claude answers is read with it; a question sent says what happened, aloud.
    await now(frame).locator('.ask').click();
    const group = await ax(host, '.step[data-state="now"] .ask-list');
    assert.equal(group.role, 'group');
    assert.equal(group.description, (await now(frame).locator('.ask-list .small-note').textContent()).trim());
    await said(frame);
    await host.tab.keyboard.press('Enter');
    await until(() => said(frame), (s) => s.some((x) => x.region === 'announce' && /^Check the chat/.test(x.text)), 'the sent note, aloud');
  } finally {
    await host.tab.close();
  }

  // The open outline: a row is named with how its step went, and described by what it is for, with nothing twice.
  const full = await lessonIn('quicksort', filled(1200, 800), { width: 1200, height: 800 });
  try {
    const blocks = lessonOf('quicksort').blocks;
    await start(full);
    const here = await ax(full, '#map-list .map-row[aria-current="step"]');
    assert.equal(here.name, `1. ${blocks[0].title}, you are here`);
    assert.equal(here.description, blocks[0].summary);
    const goal = await ax(full, '#map-list li:first-child .map-row');
    assert.ok(goal.name.includes(lessonOf('quicksort').goal), goal.name);
    assert.ok(!goal.description.includes(lessonOf('quicksort').goal), `the goal said once: ${goal.description}`);
  } finally {
    await full.tab.close();
  }
});

// The steps in the outline, and which has the keyboard: -1 when none does.
const outlineFocus = (frame, list) => frame.evaluate((sel) => [...document.querySelectorAll(sel)].indexOf(document.activeElement), list);

test('keys-15, wide-5: the outline is one Tab stop; the arrows, Home and End move in it, and Enter opens the step', { timeout: 120000 }, async () => {
  for (const [context, width, height, list] of [[inChat(717), 717, 900, '#chips .chip'], [filled(1200, 800), 1200, 800, '#map-list .map-row'], [inChat(390), 390, 900, '#map-list .map-row']]) {
    const host = await lessonIn('python-basics', context, { width, height });
    const { frame } = host;
    try {
      const blocks = lessonOf('python-basics').blocks;
      const at = `at ${width}px`;
      await start(host);
      const phone = width < 600;
      if (!phone) {
        // From Settings to the open card: the Steps button, the step you are on, then the card.
        await frame.locator('#settings-btn').focus();
        const stops = [];
        for (let k = 0; k < 4; k++) {
          await host.tab.keyboard.press('Tab');
          stops.push(await focusOf(frame));
          if (stops.at(-1).startsWith('step-')) break;
        }
        assert.equal(stops.length, 3, `${at}, three Tabs from Settings to the card: ${JSON.stringify(stops)}`);
        assert.equal(stops[0], 'outline: button#map-btn "Steps"');
        assert.ok(stops[1].includes(blocks[0].title), `${at}, the second stop is the step you are on: ${stops[1]}`);
        // And back.
        await host.tab.keyboard.press('Shift+Tab');
        assert.equal(await outlineFocus(frame, `${list}[aria-current="step"]`), 0);
        await host.tab.keyboard.press('Shift+Tab');
        assert.equal(await focusOf(frame), 'outline: button#map-btn "Steps"');
        await frame.locator(`${list}[aria-current="step"]`).focus();
      } else {
        // On a phone the bar's segments open the rows in place of the card, with the keyboard on the step you are on.
        await frame.locator('#segs').focus();
        await key(host, 'Enter', { rows: true, focus: /^outline: button "1\. / }, 'Enter on the segments');
      }
      const moved = (f, was) => f !== was && f.startsWith('outline: button');
      await key(host, 'ArrowDown', { focus: moved }, 'ArrowDown');
      assert.equal(await outlineFocus(frame, list), 2, `${at}, ArrowDown goes to the next step`);
      await key(host, 'ArrowUp', { focus: moved }, 'ArrowUp');
      assert.equal(await outlineFocus(frame, list), 1);
      await key(host, 'End', { focus: moved }, 'End');
      assert.equal(await outlineFocus(frame, list), blocks.length + 1, `${at}, End goes to the recap`);
      await key(host, 'Home', { focus: moved }, 'Home');
      assert.equal(await outlineFocus(frame, list), 0, `${at}, Home goes to the goal`);
      await key(host, 'ArrowDown', { focus: moved }, 'ArrowDown');
      await key(host, 'ArrowDown', { focus: moved }, 'ArrowDown');
      // Tab leaves the list from where the arrows took it, and Shift+Tab comes back there.
      if (!phone) {
        await host.tab.keyboard.press('Tab');
        assert.match(await focusOf(frame), /^step-/, `${at}, Tab goes on to the card`);
        await host.tab.keyboard.press('Shift+Tab');
        assert.equal(await outlineFocus(frame, list), 2, `${at}, Shift+Tab comes back to the step the arrows were on`);
      }
      await key(host, 'Enter', { step: `step-${blocks[1].id}`, focus: new RegExp(`^step-${blocks[1].id}: h2`), rows: (r) => (phone ? r === false : true) }, 'Enter on step 2');
    } finally {
      await host.tab.close();
    }
  }
});

test('panel-8: when the outline folds or opens by itself, the keyboard stays on the same step', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', filled(1100, 800), { width: 1100, height: 800 });
  const { tab, frame } = host;
  try {
    const mode = () => frame.evaluate(() => document.getElementById('nb').dataset.outline ?? null);
    await start(host);
    await frame.locator('#map-list .map-row').nth(3).focus();
    await setWidth(tab, frame, 747);
    await until(mode, (m) => m === 'strip', 'the strip at 747px');
    assert.equal(await outlineFocus(frame, '#chips .chip'), 3, 'folded: on the same step’s number');
    await setWidth(tab, frame, 1100);
    await until(mode, (m) => m === 'side', 'the rows at 1100px');
    assert.equal(await outlineFocus(frame, '#map-list .map-row'), 3, 'open: on the same step’s row');
    await setWidth(tab, frame, 390);
    await until(mode, (m) => m === null, 'no outline at 390px');
    assert.equal(await focusOf(frame), 'bar: button#segs "Steps"', 'on a phone: on the button that opens the steps');

    // Opened over the card, then widened past 1050px and back.
    await setWidth(tab, frame, 700);
    await until(mode, (m) => m === 'strip', 'the strip at 700px');
    await frame.locator('#map-btn').click();
    await frame.locator('#map-list .map-row').nth(2).focus();
    await setWidth(tab, frame, 1100);
    await until(mode, (m) => m === 'side', 'the rows beside the card');
    assert.equal(await outlineFocus(frame, '#map-list .map-row'), 2);
    await setWidth(tab, frame, 1049);
    await until(mode, (m) => m === 'strip', 'the strip at 1049px');
    assert.equal(await outlineFocus(frame, '#chips .chip'), 2, 'folded: on the same step’s number');
  } finally {
    await host.tab.close();
  }
});

// A lesson of one practice step, its problems answered by typing.
const typedLesson = (problems) => {
  const lesson = lessonOf('quicksort');
  const practice = lesson.blocks.find((b) => b.type === 'practice');
  return { ...lesson, blocks: [{ ...practice, id: 'typed', title: 'Typed answers', summary: 'Answers as a phone types them.', problems }] };
};
// The attributes that keep a phone from changing what is typed.
const typing = (field) => field.evaluate((f) => ({ autocapitalize: f.getAttribute('autocapitalize'), autocorrect: f.getAttribute('autocorrect'), spellcheck: f.spellcheck }));
const PLAIN_TYPING = { autocapitalize: 'off', autocorrect: 'off', spellcheck: false };

test('phone-4, phone-13: a right answer typed on a phone is right: no capitals or corrections, curly quotes, a comma for the point, a minus', { timeout: 90000 }, async () => {
  const solution = ['Read it off the question.'];
  const problems = [
    { kind: 'number', q: 'Half of 5?', answer: 2.5, solution },
    { kind: 'number', q: 'Ten hundreds?', answer: 1000, solution },
    { kind: 'text', q: "fruits[1:3] of ['fig', 'kiwi', 'lime', 'pear']?", accept: ["['kiwi', 'lime']"], solution },
    { kind: 'text', q: 'The word in quotes?', accept: ['"gold"'], solution },
    { kind: 'number', q: '3 - 5?', answer: -2, solution },
  ];
  const host = await lessonIn('quicksort', inChat(390), { width: 390, touch: true, lesson: typedLesson(problems) });
  const { frame } = host;
  try {
    await press(frame);
    for (const [k, typed] of ['2,5', '1,000', '[‘kiwi’, ‘lime’]', '“gold”', '−2'].entries()) {
      const field = now(frame).locator('input.answer');
      assert.deepEqual(await typing(field), PLAIN_TYPING, `problem ${k + 1}: no capitals, corrections or spelling marks`);
      // A number box has a keyboard with a minus key: the same for every number, so it says nothing of the answer.
      if (problems[k].kind === 'number') assert.equal(await field.evaluate((f) => f.inputMode), 'text', `problem ${k + 1}: a keyboard with a minus key`);
      await field.fill(typed);
      await press(frame);
      await until(() => state(frame), (s) => s.band !== '', `problem ${k + 1} checked`);
      assert.equal((await state(frame)).band, 'Correct', `“${typed}” is right for problem ${k + 1}`);
      await press(frame);
    }
  } finally {
    await host.tab.close();
  }

  // The prediction box and the code editor, on a phone.
  const py = await lessonIn('python-basics', inChat(390), { width: 390, touch: true });
  try {
    const blocks = lessonOf('python-basics').blocks;
    await press(py.frame);
    await toStepByChips(py.frame, blocks.findIndex((b) => b.id === 'predict-list') + 1);
    assert.deepEqual(await typing(now(py.frame).locator('.code-guess')), PLAIN_TYPING, 'the prediction box');
    assert.deepEqual(await typing(now(py.frame).locator('.code-edit')), PLAIN_TYPING, 'the code editor');
  } finally {
    await py.tab.close();
  }

  // The page's own number boxes, whose answers can't be negative, keep the digits keyboard.
  const run = await lessonIn('quicksort', inChat(390), { width: 390, touch: true });
  try {
    await press(run.frame);
    await toStepByChips(run.frame, 2);
    await now(run.frame).getByRole('button', { name: 'Try one yourself' }).click();
    assert.match(await now(run.frame).locator('.algo-practice input').evaluate((f) => f.inputMode), /^(numeric|text)$/);
    assert.deepEqual(await typing(now(run.frame).locator('.algo-practice input')), PLAIN_TYPING, 'the run’s practice box');
  } finally {
    await run.tab.close();
  }
});
// On a phone, through the bar's list of steps.
const toStepByChips = async (frame, k) => {
  if (await frame.locator('#segs').isVisible()) {
    await frame.locator('#segs').click();
    await frame.locator('#map-list .map-row').nth(k).click();
  } else await frame.locator('#chips .chip, #map-list .map-row').filter({ visible: true }).nth(k).click();
  const open = () => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].indexOf(document.querySelector('.step[data-state="now"]')));
  await until(open, (at) => at === k, `step ${k} to open`);
};

// The boxes text is typed in, and the menus, as shown: their font size in pixels. A slider, a tick box or a choice is
// not typed in, and a touch screen doesn't zoom in on one.
const typedSizes = (frame) =>
  frame.evaluate(() =>
    [...document.querySelectorAll('input, textarea, select')]
      .filter((f) => (f.tagName !== 'INPUT' || ['text', 'number', 'search', 'email', 'tel', 'url', 'password'].includes(f.type)) && f.getClientRects().length > 0)
      .map((f) => ({ what: `${f.tagName.toLowerCase()}${f.id ? `#${f.id}` : ''}.${f.className}`, px: parseFloat(getComputedStyle(f).fontSize) })),
  );

// A one-second clip recorded in the browser, as Film my try records one, as bytes (as host-skill.js makes one).
const recordClip = async (tab) =>
  Buffer.from(
    await tab.evaluate(async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
      const g = canvas.getContext('2d');
      const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const stopped = new Promise((resolve) => (recorder.onstop = resolve));
      recorder.start();
      const t0 = performance.now();
      await new Promise((resolve) => {
        const frame = () => {
          const k = (performance.now() - t0) / 1000;
          g.fillStyle = '#fff';
          g.fillRect(0, 0, 160, 120);
          g.fillStyle = '#d9733c';
          g.fillRect(20 + 100 * Math.min(1, k), 40, 20, 40);
          if (k < 1) requestAnimationFrame(frame);
          else resolve();
        };
        frame();
      });
      recorder.stop();
      await stopped;
      const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    }),
    'base64',
  );

test('phone-6: on a touch screen the code editor, the guess and answer boxes and About’s box are 16px or more, in the chat, full screen and a wider chat, so an iPhone does not zoom', { timeout: 90000 }, async () => {
  for (const [context, width] of [[inChat(390), 390], [filled(390, 800), 390], [inChat(760), 760]]) {
    const host = await lessonIn('python-basics', context, { width, height: 800, touch: true });
    const { frame } = host;
    try {
      const blocks = lessonOf('python-basics').blocks;
      await press(frame);
      const seenSizes = [];
      for (const id of ['predict-list', 'squares', 'practice']) {
        await toStepByChips(frame, blocks.findIndex((b) => b.id === id) + 1);
        seenSizes.push(...(await typedSizes(frame)));
      }
      await frame.locator('#settings-btn').click();
      await frame.locator('#about > summary').click();
      await frame.locator('#about-copy').click();
      await until(() => frame.locator('#about-text').isVisible(), Boolean, 'the copy box');
      seenSizes.push(...(await typedSizes(frame)));
      assert.ok(seenSizes.some((s) => s.what.includes('code-edit')), 'the code editor was measured');
      const small = seenSizes.filter((s) => s.px < 16);
      assert.deepEqual(small, [], `${context.displayMode} at ${width}px: boxes under 16px`);
    } finally {
      await host.tab.close();
    }
  }
});

test('phone-6: on a phone, every box to type in on every step of each lesson is 16px or more, the footage step’s From and To boxes too', { timeout: 120000 }, async () => {
  for (const name of ['python-basics', 'quicksort', 'balisong-y2k']) {
    const host = await lessonIn(name, inChat(390), { width: 390, touch: true });
    const { tab, frame } = host;
    try {
      await press(frame);
      const seenSizes = [];
      const steps = await frame.locator('#steps > .step').count();
      let footage = 0;
      for (let k = 1; k < steps; k++) {
        await toStepByChips(frame, k);
        const card = now(frame);
        const tryOne = card.getByRole('button', { name: 'Try one yourself' });
        if (await tryOne.isVisible()) await tryOne.click();
        // The footage step: the From and To boxes come with a clip, filmed or loaded. On a phone it is loaded, or
        // filmed through Load my clip.
        const loadClip = card.getByRole('button', { name: 'Load my clip' });
        if (await loadClip.isVisible()) {
          const clip = await recordClip(tab);
          const [chooser] = await Promise.all([tab.waitForEvent('filechooser'), loadClip.click()]);
          await chooser.setFiles({ name: 'my-try.webm', mimeType: 'video/webm', buffer: clip });
          await until(() => card.locator('.clip-slot .count').first().textContent(), (t) => /^my-try\.webm: \d+\.\d s\.$/.test(t), 'your clip, with its length');
          footage = k;
        }
        seenSizes.push(...(await typedSizes(frame)));
      }
      if (name === 'balisong-y2k') assert.equal(seenSizes.filter((s) => s.what === 'input.secs').length, 2, 'the From and To boxes were measured');
      const small = seenSizes.filter((s) => s.px < 16);
      assert.deepEqual(small, [], `${name}: boxes under 16px`);
      // The screenshot: the footage step whole, in a window as tall as the frame. A full-page shot of a frame that goes
      // on past the window is drawn with a fine pointer (so with 14px boxes), and leaves the tab with one.
      if (footage && SHOTS) {
        await toStepByChips(frame, footage);
        await until(() => frame.evaluate(() => innerHeight >= document.documentElement.scrollHeight), Boolean, 'the frame to show the whole step');
        await tab.setViewportSize({ width: 800, height: Math.ceil((await tab.locator('#f').boundingBox()).height) + 40 });
        await shoot(tab, frame, 'fix-input-footage');
      }
    } finally {
      await tab.close();
    }
  }
});

test('wide-6, wide-11: a review card names its question in brackets, and its line wraps inside the card', { timeout: 90000 }, async () => {
  const lesson = structuredClone(lessonOf('quicksort'));
  const quiz = lesson.blocks.findIndex((b) => b.type === 'quiz');
  const long = 'Sortedinputfasterorslower'.repeat(4);
  lesson.blocks[quiz].title = long;
  for (const width of [1280, 390]) {
    const host = await lessonIn('quicksort', width < 600 ? inChat(width) : filled(width, 800), { width, height: 800, lesson });
    const { frame } = host;
    try {
      await press(frame);
      await toStepByChips(frame, quiz + 1);
      await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
      // The review card of the skipped question comes just before the recap.
      await frame.locator('#chips .chip, #map-list .map-row, #segs').filter({ visible: true }).last().click();
      if (await frame.locator('#segs').isVisible()) await frame.locator('#map-list .map-row').last().click();
      await until(() => state(frame), (st) => st.step === 'step-recap', 'the recap');
      await back(frame);
      await until(() => frame.locator('.step[data-state="now"][id$="-review"]').count(), (n) => n === 1, 'the review card');
      const card = now(frame);
      assert.equal(await card.count(), 1);
      const fits = await card.evaluate((step) => {
        const cell = step.querySelector('.cell').getBoundingClientRect();
        const ask = step.querySelector('.ask').getBoundingClientRect();
        const words = document.createRange();
        words.selectNodeContents(step.querySelector('.kind .sub:not(.narrow-only):not(:empty)'));
        const lines = [...words.getClientRects()];
        return { right: Math.max(...lines.map((l) => l.right)), cell: cell.right, underAsk: lines.some((l) => l.right > ask.left + 0.5 && l.bottom > ask.top + 0.5 && l.top < ask.bottom - 0.5) };
      });
      assert.ok(fits.right <= fits.cell, `at ${width}px the line stays in the card: ${JSON.stringify(fits)}`);
      assert.ok(!fits.underAsk, `at ${width}px the line keeps clear of Ask: ${JSON.stringify(fits)}`);
      const named = await frame.locator('#chips .chip[aria-current="step"], #map-list .map-row[aria-current="step"]').first().getAttribute('aria-label');
      assert.match(named, new RegExp(`${long} \\(question 1\\)`), named);
      if (width === 390) await shoot(host.tab, frame, 'fix-input-review');
    } finally {
      await host.tab.close();
    }
  }
});

test('wide-10: in the whole lesson, a card with nothing to press keeps room under its last line', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', filled(1200, 800), { width: 1200, height: 800 });
  const { frame } = host;
  try {
    const blocks = lessonOf('quicksort').blocks;
    await press(frame);
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
    await until(() => state(frame), (s) => s.whole, 'the whole lesson');
    await frame.locator('#settings-btn').click();
    for (const b of blocks.filter((x) => x.type === 'note' || x.type === 'compare')) {
      const room = await frame.locator(`#cell-${b.id}`).evaluate((cell) => {
        const inner = cell.getBoundingClientRect().bottom - parseFloat(getComputedStyle(cell).borderBottomWidth);
        const last = Math.max(...[...cell.children].filter((c) => c.getClientRects().length).map((c) => c.getBoundingClientRect().bottom));
        return inner - last;
      });
      assert.ok(room >= 12, `${b.id}: ${room}px under its last line`);
    }
    await frame.locator(`#step-${blocks[0].id}`).scrollIntoViewIfNeeded();
    await shoot(host.tab, frame, 'fix-input-whole');
  } finally {
    await host.tab.close();
  }
});

test('tests-11: at Larger text in a 320px panel, the guess box shows its whole hint', { timeout: 90000 }, async () => {
  for (const style of ['playful', 'comic', 'terminal']) {
    const host = await lessonIn('python-basics', filled(320, 800, LIGHT), { width: 320, height: 800 });
    const { frame } = host;
    try {
      const blocks = lessonOf('python-basics').blocks;
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: 'Larger' }).click();
      await frame.locator('#style-pick').selectOption(style);
      await frame.locator('#settings-btn').click();
      for (const id of ['predict-list', 'predict-copy']) {
        await toStepByChips(frame, blocks.findIndex((b) => b.id === id) + 1);
        const box = now(frame).locator('.code-guess');
        const fit = await box.evaluate((t) => ({ client: t.clientHeight, scroll: t.scrollHeight, rows: t.rows }));
        assert.ok(fit.scroll <= fit.client, `${style}, ${id}: the hint shows whole: ${JSON.stringify(fit)}`);
        // Typing a long guess grows it the same way, and emptying it brings the hint back whole.
        await box.fill('5 pear and then a long line of words that wraps at this width');
        const typed = await box.evaluate((t) => ({ client: t.clientHeight, scroll: t.scrollHeight }));
        assert.ok(typed.scroll <= typed.client, `${style}, ${id}: a long guess shows whole: ${JSON.stringify(typed)}`);
        await box.fill('');
        const empty = await box.evaluate((t) => ({ client: t.clientHeight, scroll: t.scrollHeight }));
        assert.ok(empty.scroll <= empty.client && empty.client <= fit.client + 1, `${style}, ${id}: back to the hint: ${JSON.stringify(empty)}`);
      }
      if (style === 'playful') await shoot(host.tab, frame, 'fix-input-guess');
    } finally {
      await host.tab.close();
    }
  }
});

// The lesson by keyboard alone, step by step: Enter on each card, the right letter and Enter on a question, the answer
// typed and Enter on a problem. Every key is checked to do one thing (see key). Returns the steps it opened.
async function walkLesson(host) {
  const { tab, frame } = host;
  const blocks = lessonOf('quicksort').blocks;
  const id = (k) => (k < blocks.length ? `step-${blocks[k].id}` : 'step-recap');
  const heading = (k) => new RegExp(`^${id(k)}: (h2|span)`);
  const reached = [];
  await pageHasKeys(frame);
  reached.push((await key(host, 'Enter', { step: id(0), focus: heading(0), rows: () => true }, 'Enter on the opening card: Show me step 1')).step);
  for (const [k, b] of blocks.entries()) {
    const next = { step: id(k + 1), focus: heading(k + 1), band: '', picked: '' };
    if (b.type === 'quiz') {
      for (const [i, q] of b.questions.entries()) {
        assert.ok(q.kind === 'choice' || q.kind === 'predict', `the walk answers choice and predict questions: ${q.kind}`);
        const letter = 'ABCDEFGH'[q.answer];
        await key(host, letter.toLowerCase(), { picked: letter, focus: new RegExp(`^${id(k)}: input \\(${b.id}-${i}=${q.answer} checked\\)`) }, `${letter} on question ${i + 1} of ${b.id}`);
        await key(host, 'Enter', { band: 'Correct', focus: new RegExp(`^${id(k)}: button`) }, `Enter: Think so on question ${i + 1}`);
        const last = i === b.questions.length - 1;
        reached.push((await key(host, 'Enter', last ? next : { band: '', picked: '', focus: new RegExp(`^${id(k)}: input`) }, last ? 'Enter: Continue' : 'Enter: Next question')).step);
      }
    } else if (b.type === 'practice') {
      for (const [i, p] of b.problems.entries()) {
        assert.ok(p.kind === 'number' || p.kind === 'text', `the walk types number and text answers: ${p.kind}`);
        if (i === 0) await key(host, 'Tab', { focus: new RegExp(`^${id(k)}: input`) }, 'Tab to the answer box');
        await tab.keyboard.type(p.kind === 'number' ? String(p.answer) : p.accept[0]);
        await key(host, 'Enter', { band: 'Correct' }, `Enter: Check on problem ${i + 1}`);
        const last = i === b.problems.length - 1;
        reached.push((await key(host, 'Enter', last ? next : { band: '', focus: new RegExp(`^${id(k)}: input`) }, last ? 'Enter: Continue' : 'Enter: Next problem')).step);
      }
    } else reached.push((await key(host, 'Enter', next, `Enter: Continue from ${b.id}`)).step);
  }
  return [...new Set(reached)];
}
// Tab or Shift+Tab, until the keyboard is where wanted, each press moving only the keyboard.
async function tabTo(host, want, back = false) {
  for (let k = 0; k < 12; k++) {
    if (want.test(await focusOf(host.frame))) return;
    await key(host, back ? 'Shift+Tab' : 'Tab', { focus: (f, was) => f !== was }, back ? 'Shift+Tab' : 'Tab');
  }
  assert.match(await focusOf(host.frame), want);
}

test('a keyboard-only walk of quicksort, in the chat at 717px and full screen at 1200px: every step, its answers, the outline, Ask and the settings, each key doing one thing', { timeout: 240000 }, async () => {
  for (const [context, width] of [[inChat(717, 700), 717], [filled(1200, 800), 1200]]) {
    const host = await lessonIn('quicksort', context, { width, height: 800 });
    const { frame, seen } = host;
    const full = context.displayMode === 'fullscreen';
    try {
      const blocks = lessonOf('quicksort').blocks;
      const reached = await walkLesson(host);
      assert.deepEqual(reached, [...blocks.map((b) => `step-${b.id}`), 'step-recap'], `at ${width}px every step, then the recap`);

      // The outline: its button, then the step you are on, by Shift+Tab from the recap's heading.
      await tabTo(host, /^outline: button#map-btn/, true);
      if (!full) {
        // In the chat it opens over the card, with the keyboard on the step you are on.
        await key(host, 'Enter', { rows: true, focus: /^outline: button "R/ }, 'Enter on Steps');
      } else {
        // Beside the card it is open: Enter folds it, with the keyboard kept on the button, and opens it again with the
        // keyboard on the step you are on.
        await key(host, 'Enter', { rows: false }, 'Enter on Steps: fold');
        await key(host, 'Enter', { rows: true, focus: /^outline: button "R/ }, 'Enter on Steps: open');
      }
      await key(host, 'Home', { focus: /^outline: button "G/ }, 'Home: the goal');
      await key(host, 'ArrowDown', { focus: /^outline: button "1\. / }, 'ArrowDown: step 1');
      await key(host, 'ArrowDown', { focus: /^outline: button "2\. / }, 'ArrowDown: step 2');
      // The screenshot: the keyboard on a row the arrows moved to, beside the recap.
      if (full) await shoot(host.tab, frame, 'fix-input');
      await key(host, 'Enter', { step: `step-${blocks[1].id}`, focus: new RegExp(`^step-${blocks[1].id}: h2`), rows: full }, 'Enter on step 2');
      if (!full) {
        await tabTo(host, /^outline: button#map-btn/, true);
        await key(host, 'Enter', { rows: true, focus: /^outline: button "2\. / }, 'Enter on Steps again');
        await key(host, 'Escape', { rows: false, focus: /^outline: button#map-btn/ }, 'Esc: the outline folds');
      }

      // Ask: its list opens with the keyboard on the first question, and Esc closes it, back on Ask.
      await tabTo(host, /^step-[\w-]+: button "Ask/);
      await key(host, 'Enter', { ask: true, focus: /^ask list: button/ }, 'Enter on Ask');
      await key(host, 'Escape', { ask: false, focus: /^step-[\w-]+: button "Ask/ }, 'Esc in Ask’s list');

      // The settings: open, into Show, the arrows look without asking for full screen, Enter on a choice does nothing
      // more, and Esc closes them, back on Settings.
      await tabTo(host, /^bar: button#settings-btn/, true);
      await key(host, 'Enter', { settings: true }, 'Enter on Settings');
      await key(host, 'Tab', { focus: 'settings: input (view=steps checked)' }, 'Tab into Show');
      if (!full) {
        await key(host, 'ArrowDown', { focus: 'settings: input (view=whole)' }, 'ArrowDown in Show');
        await key(host, 'ArrowUp', { focus: 'settings: input (view=steps checked)' }, 'ArrowUp in Show');
      }
      await key(host, 'Enter', {}, 'Enter on a picked choice');
      await key(host, 'Escape', { settings: false, focus: /^bar: button#settings-btn/ }, 'Esc: the settings close');
      if (full) {
        // Nothing open: Esc from the card goes back to the chat.
        await tabTo(host, /^step-[\w-]+: button "Ask/);
        await key(host, 'Escape', { display: 'inline', modes: 'inline' }, 'Esc: back to the chat');
      }
      assert.deepEqual(seen.messages, [], 'nothing was sent to the chat');
      assert.deepEqual(errorsOf(seen), []);
    } finally {
      await host.tab.close();
    }
  }
});

test('an Enter that ends a composition (an IME, some phone keyboards) only ends it: no check, no new line in the code', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame } = host;
  try {
    const blocks = lessonOf('quicksort').blocks;
    await start(host);
    await toStep(frame, blocks.findIndex((b) => b.type === 'practice') + 1);
    const box = now(frame).locator('input.answer');
    await box.fill('15');
    const composing = (sel) => frame.locator(sel).evaluate((t) => t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })));
    await composing('.step[data-state="now"] input.answer');
    await settle(frame);
    assert.equal((await state(frame)).band, '', 'nothing checked');
  } finally {
    await host.tab.close();
  }
  const py = await lessonIn('python-basics', inChat(717));
  try {
    const blocks = lessonOf('python-basics').blocks;
    await start(py);
    await toStep(py.frame, blocks.findIndex((b) => b.id === 'squares') + 1);
    const editor = now(py.frame).locator('.code-edit');
    const before = await editor.inputValue();
    await editor.evaluate((t) => {
      t.focus();
      t.setSelectionRange(t.value.length, t.value.length);
      t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
    });
    assert.equal(await editor.inputValue(), before, 'no new line from the code editor’s own Enter');
  } finally {
    await py.tab.close();
  }
});
