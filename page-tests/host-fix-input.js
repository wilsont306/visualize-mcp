// node --test page-tests/host-fix-input.js
//
// Keys, focus, and answers typed on a phone. Each key does one thing, where the student expects it: the page's own keys
// (Enter for the main button, A to H, Alt+← →) work from the open card or the page itself, and a key pressed in a
// control acts on that control only, in the card (a clip, the 3D model, a box the main button does not check) as in the
// settings and the outline. Esc closes the innermost open layer and gives the keyboard back to what opened it. A held
// key acts once. When the page moves or hides what has the keyboard, the keyboard lands on the step, or on the button
// that is left. The steps down the side are one Tab stop, with the arrows inside it. Nothing is said twice. A right answer typed on a
// phone keyboard is marked right, and the boxes it is typed in are big enough that an iPhone doesn't zoom in on them.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, client, load, openHost as open, until, now, press, opened, shoot, setWidth, steady, back, toStep as pickStep, PIXEL, SHOTS, checkAs, loadClip, trackHands } from './harness.js';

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
// a window of its height. Python is not fetched here: the code steps say it didn't load, which most of these tests don't
// mind. python: a stand-in for it, and how it answers (see PYTHON). photos: the lesson's Commons photos, by the key teach
// sends each under; the image host is answered with a small picture.
async function lessonIn(name, context, { width = context.containerDimensions?.width ?? 760, height = 900, touch = false, lesson = null, photos = null, python = null } = {}) {
  const host = await open(CAPS, context, { width, touch });
  host.tab.setDefaultTimeout(10000);
  await host.tab.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
  if (photos) await host.tab.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await host.tab.evaluate(([bg, scheme]) => {
    document.body.style.background = bg;
    document.documentElement.style.colorScheme = scheme;
  }, [CHAT[context.theme], context.theme]);
  if (context.displayMode === 'fullscreen') {
    await host.tab.setViewportSize({ width: width + 40, height });
    host.setContext({});
  }
  if (python) await host.frame.evaluate(PYTHON, python);
  const { args, result } = results[name];
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, ...(lesson && { lesson }), ...(photos && { media: photos }) } });
  await opened(host.frame);
  return host;
}
// A stand-in for Python, in place of the worker it runs in. How it answers is the frame's __python: 'up', it prints a
// line made from the code, so that two programs that differ print different lines; 'down', it fails to load; 'wait', it
// fails to load when the test calls __fail.
const PYTHON = (how) => {
  globalThis.__python = how;
  window.Worker = class {
    constructor() {
      setTimeout(() => this.onmessage({ data: { up: true } }));
    }
    postMessage({ id, load, code }) {
      const answer = (reply) => this.onmessage({ data: { id, ...reply } });
      const fail = () => answer({ fail: 'no network' });
      if (globalThis.__python === 'wait') globalThis.__fail = fail;
      else setTimeout(() => (globalThis.__python === 'down' ? fail() : answer(load ? { loaded: true } : { out: `${code.length} characters\n` })));
    }
    terminate() {}
  };
};
const lessonOf = (name) => results[name].result.structuredContent.lesson;
const plainText = (text) => text.replaceAll('`', ''); // a lesson's text as it reads, without its code marks
// Python's failure to load (the CDN is blocked here) is the only error these lessons may log.
const errorsOf = (seen) => seen.errors.filter((e) => !/jsdelivr|pyodide|Failed to load resource/i.test(e));
// Two frames drawn and a little more: long enough for a key's effects, the ones that should not happen included.
const settle = (frame, ms = 150) => frame.evaluate((t) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, t)))), ms);

// What has the keyboard: where it is on the page, and what it is.
const focusOf = (frame) =>
  frame.evaluate(() => {
    const f = document.activeElement;
    if (!f || f === document.body || f === document.documentElement) return 'page';
    const where = f.closest('#settings') ? 'settings' : f.closest('#step-map') ? 'contents' : f.closest('#outline') ? 'outline' : f.closest('.ask-list') ? 'ask list' : f.closest('#bar, .title-row') ? 'bar' : f.closest('#room') ? 'room' : f.closest('.step') ? f.closest('.step').id : 'elsewhere';
    const radio = f.type === 'radio' ? `${f.name}=${f.value}${f.checked ? ' checked' : ''}` : '';
    const name = (f.getAttribute('aria-label') ?? (radio || f.textContent)).trim().replace(/\s+/g, ' ').slice(0, 50);
    return `${where}: ${f.tagName.toLowerCase()}${f.id ? `#${f.id}` : ''} ${radio ? `(${radio})` : JSON.stringify(name)}`;
  });
// Where the lesson is, as the student sees it: the open step, the part of it in play (a how-to card's "2 of 4"), the
// answer picked there and what its comments say (their heads: "Not quite", or "Not quite, Hint"), what is open in its
// place (Contents: rows) or over it (the names of the steps: outline is 'over'), the view and its display mode, and the choices in the
// settings.
const state = (frame) =>
  frame.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const card = document.querySelector('.nb:not(.whole) .step[data-state="now"]');
    const opts = [...(card?.querySelectorAll('.opt') ?? [])];
    return {
      step: card?.id ?? null,
      part: card?.querySelector('.acts .count')?.textContent ?? '',
      picked: 'ABCDEFGH'[opts.findIndex((o) => o.querySelector('input').checked)] ?? '',
      band: [...(card?.querySelectorAll('.band:not([hidden]) .band-h') ?? [])].map((h) => h.textContent.trim()).join(', '),
      settings: !$('settings').hidden,
      rows: !$('step-map').hidden,
      outline: $('nb').dataset.outline ?? '',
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

// The lesson's own steps by keyboard: Start from the page itself, then Continue from each heading.
const start = async (host) => {
  await pageHasKeys(host.frame);
  const first = await host.frame.evaluate(() => document.querySelectorAll('#steps > .step')[1].id);
  await key(host, 'Enter', { step: first, focus: new RegExp(`^${first}: h2`) }, 'Enter on the opening card');
};
// The keyboard in the lesson's frame, on the page itself (nothing in it focused), as after a click on its text.
const pageHasKeys = async (frame) => {
  await frame.locator('.step[data-state="now"] [data-primary]').focus();
  await frame.evaluate(() => document.activeElement.blur());
};
// Goes straight to a step by its place in the list (the goal is 0).
const toStep = async (frame, k) => {
  await pickStep(frame, k);
  const open = () => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].indexOf(document.querySelector('.step[data-state="now"]')));
  await until(open, (at) => at === k, `step ${k} to open`);
};
// Opens a lesson in full screen with every card open: The whole lesson, picked in the settings, which are closed again.
async function wholeLesson(name, options = {}) {
  const host = await lessonIn(name, filled(1200, 800), { width: 1200, height: 800, ...options });
  const { frame } = host;
  await press(frame);
  await frame.locator('#settings-btn').click();
  await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
  await until(() => state(frame), (s) => s.whole, 'the whole lesson');
  await frame.locator('#settings-btn').click();
  return host;
}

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
    await frame.locator('#settings-btn').click();
    await frame.locator('input[name="font"][value="plain"]').focus();
    await key(host, 'Enter', {}, 'Enter on the Font choice "Plain"');
    await key(host, 'Control+Enter', {}, 'Ctrl+Enter on the Font choice "Plain"');
    // About this view's copy box (the frame may not write to the clipboard, so the text shows to copy).
    await frame.locator('#about > summary').click();
    await frame.locator('#about-copy').click();
    await until(() => frame.evaluate(() => document.activeElement?.id), (id) => id === 'about-text', 'the copy box');
    await key(host, 'Control+Enter', {}, 'Ctrl+Enter in About’s copy box');
    await key(host, 'Enter', {}, 'Enter in About’s copy box');

    // From the page itself, Enter presses the main button of what shows: Done, then the card's own.
    await frame.evaluate(() => document.activeElement.blur());
    await key(host, 'Enter', { settings: false, focus: new RegExp(`^step-${blocks[0].id}: h2`) }, 'Enter on the page itself, with the settings open');
    await frame.evaluate(() => document.activeElement.blur());
    await key(host, 'Enter', { step: `step-${blocks[1].id}`, focus: new RegExp(`^step-${blocks[1].id}: h2`) }, 'Enter on the page itself');
    assert.deepEqual(errorsOf(seen), []);
  } finally {
    await host.tab.close();
  }
});

test('keys-1: in the card, a key pressed in the footage step’s boxes, on its clip, on the 3D model, on another language’s code or on a wide table acts there only; Enter in an answer box still checks', { timeout: 120000 }, async () => {
  const host = await lessonIn('balisong-y2k', inChat(717));
  const { tab, frame, seen } = host;
  try {
    const blocks = lessonOf('balisong-y2k').blocks;
    const place = (type) => blocks.findIndex((b) => b.type === type) + 1;
    await press(frame);
    // The 3D model, on its own card and beside the how-to steps: the arrows turn it, and no key on it leaves the step or
    // goes on to the next part.
    for (const type of ['rig', 'steps']) {
      await toStep(frame, place(type));
      const model = now(frame).locator('canvas.rig-canvas');
      await model.focus();
      const before = await model.screenshot();
      await key(host, 'ArrowRight', {}, `→ on the 3D model (${type})`);
      assert.ok(!before.equals(await model.screenshot()), `→ turns the 3D model (${type})`);
      for (const k of ['Enter', 'Control+Enter', 'Alt+ArrowRight', 'Alt+ArrowLeft']) await key(host, k, {}, `${k} on the 3D model (${type})`);
    }

    // Try it, after the last part: its box is one the main button checks, and Enter checks it.
    const { items, tries } = blocks.find((b) => b.type === 'steps');
    for (let k = 0; k < items.length; k++) await press(frame);
    await now(frame).locator('input.answer').fill(String(tries.target));
    await key(host, 'Enter', { band: `${tries.target} of ${tries.count} worked` }, 'Enter in Try it’s box');

    // The footage step: From and To take a number, and Enter leaves it there.
    await toStep(frame, place('footage'));
    const card = now(frame);
    await loadClip(host);
    const [from, to] = [card.locator('input.secs').nth(0), card.locator('input.secs').nth(1)];
    await from.click();
    await tab.keyboard.press('Control+a');
    await tab.keyboard.type('0.2');
    await key(host, 'Enter', {}, 'Enter in From');
    assert.equal(await from.inputValue(), '0.2');
    await to.focus();
    await tab.keyboard.press('ArrowDown');
    const less = await to.inputValue();
    await key(host, 'Enter', {}, 'Enter in To');
    assert.equal(await to.inputValue(), less);

    // The clip, the next Tab stop after Load my clip: Alt+arrows leave the step where it is, and Enter plays the clip.
    await card.getByRole('button', { name: 'Load my clip' }).focus();
    await key(host, 'Tab', { focus: /: video / }, 'Tab from Load my clip');
    for (const k of ['Alt+ArrowRight', 'Alt+ArrowLeft']) await key(host, k, {}, `${k} on the clip`);
    const clip = card.locator('video');
    await clip.evaluate((v) => v.addEventListener('play', () => (v.dataset.played = Number(v.dataset.played ?? 0) + 1)));
    await key(host, 'Enter', {}, 'Enter on the clip');
    assert.equal(await clip.getAttribute('data-played'), '1', 'Enter plays the clip');
    assert.deepEqual(errorsOf(seen), []);
  } finally {
    await tab.close();
  }

  // The same program in another language: its code is a Tab stop, to scroll by the arrows. Enter there does not check a
  // guess typed above, and in the guess box it makes a new line; Ctrl+Enter there does check it (Python doesn't load here,
  // so Claude gets it to check).
  const py = await lessonIn('python-basics', inChat(717));
  try {
    const { frame: f } = py;
    const b = lessonOf('python-basics').blocks.find((x) => x.also);
    await press(f);
    await toStep(f, lessonOf('python-basics').blocks.indexOf(b) + 1);
    await until(() => now(f).locator('.py-down').isVisible(), Boolean, 'Python to fail to load');
    const guess = now(f).locator('.code-guess');
    await guess.fill('4 pear');
    await now(f).getByRole('tab', { name: b.also[0].language }).click();
    await now(f).locator('.code-alt').filter({ visible: true }).focus();
    await listen(f);
    await key(py, 'Enter', {}, `Enter on the ${b.also[0].language} code`);
    await key(py, 'Alt+ArrowRight', {}, `Alt+→ on the ${b.also[0].language} code`);
    assert.deepEqual([await said(f), py.seen.messages], [[], []], 'nothing checked');
    await guess.focus();
    await py.tab.keyboard.press('ControlOrMeta+End');
    await py.tab.keyboard.press('Enter');
    await py.tab.keyboard.type('so 5');
    assert.deepEqual([await guess.inputValue(), py.seen.messages], ['4 pear\nso 5', []], 'a new line, and nothing sent');
    await py.tab.keyboard.press('Control+Enter');
    await until(() => Promise.resolve(py.seen.messages), (m) => m.length === 1 && /This is my guess at what it prints\.\n```\n4 pear\nso 5\n```/.test(m[0]), 'Ctrl+Enter in the guess box to check it');
  } finally {
    await py.tab.close();
  }

  // A table wider than its card (on a phone, at a larger text size) is a Tab stop too, to scroll by the arrows. A click
  // on it leaves the keyboard on the page, where Enter goes on.
  const phone = await lessonIn('quicksort', inChat(390), { width: 390 });
  try {
    const { frame: f } = phone;
    const { blocks } = lessonOf('quicksort');
    const k = blocks.findIndex((b) => b.type === 'compare');
    await press(f);
    await f.locator('#settings-btn').click();
    await f.locator('label.seg', { hasText: 'Larger' }).click();
    await f.locator('#settings-btn').click();
    await toStepByChips(f, k + 1);
    const table = now(f).locator('.table-scroll');
    assert.ok(await table.evaluate((t) => t.scrollWidth > t.clientWidth), 'a table wider than its card');
    await f.locator('#settings-btn').focus();
    await key(phone, 'Tab', { focus: /: div / }, 'Tab from the head to the table');
    await key(phone, 'ArrowRight', {}, '→ on the table');
    assert.ok((await table.evaluate((t) => t.scrollLeft)) > 0, '→ scrolls the table');
    for (const stroke of ['Enter', 'Alt+ArrowRight', 'Alt+ArrowLeft']) await key(phone, stroke, {}, `${stroke} on the table`);
    await table.click({ position: { x: 30, y: 30 } });
    await key(phone, 'Enter', { step: `step-${blocks[k + 1].id}`, focus: /: h2/ }, 'Enter after a click on the table');
  } finally {
    await phone.tab.close();
  }
});

// Which keys the page takes from the Tab stops of the open card: Enter where it presses the main button though it should
// not (or does not though it should), and a letter or Alt+arrows where one picks an answer or leaves the step. The keys
// are events made here, so a control's own action is not set off, and presses of the main button are caught, so the card
// stays as it is. Returns how many stops there are, and the keys that did something they should not.
const keysTaken = (frame) =>
  frame.evaluate(() => {
    const open = () => document.querySelector('.step[data-state="now"]');
    const card = open();
    const stops = [...card.querySelectorAll('a[href], button, input, select, textarea, summary, video, [tabindex="0"]')].filter((s) => s.getClientRects().length && !s.disabled && !s.matches('[data-primary]'));
    const named = (s) => `${s.tagName.toLowerCase()}.${s.className} ${JSON.stringify((s.getAttribute('aria-label') ?? s.textContent).trim().slice(0, 40))}`;
    const send = (s, init) => s.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    const wrong = [];
    let pressed = false;
    const caught = (e) => {
      if (e.target.closest?.('[data-primary]')) pressed = true;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    addEventListener('click', caught, true);
    for (const s of stops) {
      const was = s.value;
      pressed = false;
      send(s, { key: 'Enter' });
      if (s.value !== was) s.value = was; // the code editor's new line
      if (pressed !== s.matches('.opt input, .sure input, .answer')) wrong.push(`Enter on ${named(s)} ${pressed ? 'presses' : 'does not press'} the main button`);
    }
    removeEventListener('click', caught, true);
    const picked = () => [...card.querySelectorAll('.opt input')].findIndex((r) => r.checked);
    for (const s of stops.filter((x) => !x.matches('.opt input, .sure input'))) {
      for (const init of [{ key: 'b' }, { key: 'ArrowRight', altKey: true }, { key: 'ArrowLeft', altKey: true }]) {
        const was = picked();
        send(s, init);
        if (picked() !== was) wrong.push(`${init.key} on ${named(s)} picks an answer`);
        if (open() === card) continue;
        wrong.push(`Alt+${init.key} on ${named(s)} leaves the step`);
        return { stops: stops.length, wrong };
      }
    }
    return { stops: stops.length, wrong };
  });

test('keys-1: on every card of each lesson, Enter presses the main button from an answer to pick or type in, or from how sure it is, and from no other Tab stop, and letters and Alt+arrows act from none', { timeout: 240000 }, async () => {
  const wrong = [];
  for (const name of ['quicksort', 'balisong-y2k', 'python-basics']) {
    const host = await lessonIn(name, inChat(760));
    const { tab, frame, seen } = host;
    try {
      await press(frame);
      const count = await frame.locator('#steps > .step').count();
      let stops = 0;
      for (let k = 1; k < count; k++) {
        await toStep(frame, k);
        const card = now(frame);
        // What the card holds back shows too: its folds, the run's practice, a clip, the other language's code. An
        // answer is picked, so that the question has its main button.
        await card.locator('details').evaluateAll((all) => all.forEach((d) => (d.open = true)));
        if (await card.getByRole('button', { name: 'Try one yourself' }).isVisible()) await card.getByRole('button', { name: 'Try one yourself' }).click();
        if (await card.getByRole('button', { name: 'Load my clip' }).isVisible()) await loadClip(host);
        if (await card.getByRole('tab').count()) await card.getByRole('tab').nth(1).click();
        if (await card.locator('.opt').count()) await card.locator('.opt').first().click();
        const taken = await keysTaken(frame);
        const id = await frame.evaluate((j) => document.querySelectorAll('#steps > .step')[j].id, k);
        wrong.push(...taken.wrong.map((w) => `${name}, ${id}: ${w}`));
        stops += taken.stops;
      }
      assert.ok(stops > 40, `${name}: ${stops} Tab stops tried`);
      assert.deepEqual(errorsOf(seen), []);
    } finally {
      await tab.close();
    }
  }
  assert.deepEqual(wrong, []);
});

test('keys-3: Esc closes the innermost open layer and gives the keyboard back to what opened it; in full screen with nothing open it goes back to the chat', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame } = host;
  try {
    await start(host);
    // The names of the steps, over the card: Esc puts them away, and the keyboard is on their button.
    await frame.locator('#map-btn').focus();
    await key(host, 'Enter', { outline: 'over' }, 'Enter on the Contents button');
    await key(host, 'Tab', { focus: /^outline: button "Step 1, / }, 'Tab to the step you are on');
    await key(host, 'Escape', { outline: 'strip', focus: 'outline: button#map-btn "Contents"' }, 'Esc in the names');
    // Contents, in the card's place on a phone: Esc closes it, and the keyboard is back on its button.
    await setWidth(host.tab, frame, 480);
    await frame.locator('#segs').focus();
    await key(host, 'Enter', { rows: true, focus: /^contents: button "Step 1, / }, 'Enter on the marks');
    await key(host, 'Escape', { rows: false, focus: 'bar: button#segs "Contents"' }, 'Esc in Contents');

    // The settings: Esc closes them from a choice inside, and the keyboard is back on the Settings button.
    await frame.locator('#settings-btn').focus();
    await key(host, 'Enter', { settings: true, focus: 'settings: h2#settings-h "Settings"' }, 'Enter on Settings');
    await key(host, 'Tab', { focus: 'settings: input (view=steps checked)' }, 'Tab into the settings');
    await key(host, 'Escape', { settings: false, focus: 'bar: button#settings-btn "Settings"' }, 'Esc in the settings');
    assert.equal(await frame.locator('#settings-btn').getAttribute('aria-expanded'), 'false');

    // One at a time: the settings take the place of Contents, and one Esc is back on the card.
    await frame.locator('#segs').click();
    await frame.locator('#settings-btn').focus();
    await key(host, 'Enter', { rows: false, settings: true, focus: 'settings: h2#settings-h "Settings"' }, 'Enter on Settings, with Contents open');
    await frame.locator('input[name="text"][value="normal"]').focus();
    await key(host, 'Escape', { settings: false, focus: 'bar: button#settings-btn "Settings"' }, 'Esc in the settings, with nothing else open');
    await setWidth(host.tab, frame, 717);

    // Over the settings the names are the one on top: the first Esc is theirs, the second the settings'.
    await frame.locator('#settings-btn').click();
    await frame.locator('#map-btn').focus();
    await key(host, 'Enter', { outline: 'over' }, 'the names, over the settings');
    await key(host, 'Escape', { outline: 'strip' }, 'Esc with both open');
    await key(host, 'Escape', { settings: false }, 'Esc again');

    // Ask is about the card, which comes back for it: Esc closes its list, with the keyboard on Ask.
    await frame.locator('#settings-btn').click();
    await frame.locator('#ask-btn').focus();
    await key(host, 'Enter', { ask: true, settings: false, focus: /^ask list: button/ }, 'Enter on Ask, with the settings open');
    await key(host, 'Escape', { ask: false, focus: 'bar: button#ask-btn "Ask about this step"' }, 'Esc in Ask’s list');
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

test('keys-3, keys-7: Esc in the whole lesson goes back to the chat on the card the keyboard is on, with the keyboard where it was', { timeout: 90000 }, async () => {
  const host = await wholeLesson('quicksort');
  const { frame } = host;
  try {
    const quiz = lessonOf('quicksort').blocks.find((b) => b.type === 'quiz');
    const [q] = quiz.questions;
    const wrong = q.answer === 0 ? 1 : 0;
    const card = frame.locator(`#step-${quiz.id}`);
    await card.locator('.opt input').nth(wrong).check();
    await checkAs(frame, 'Think so', card);
    await until(() => focusOf(frame), (f) => f.startsWith(`step-${quiz.id}: button "Try again`), 'the keyboard on Try again');
    await key(host, 'Escape', { whole: false, view: 'steps', display: 'inline', modes: 'inline', step: `step-${quiz.id}`, picked: 'ABCDEFGH'[wrong], band: 'Not quite' }, 'Esc after a wrong answer, in the whole lesson');
    // The next Enter is for that question, not the first step.
    await key(host, 'Enter', { band: '', picked: '', focus: new RegExp(`^step-${quiz.id}: input`) }, 'Enter on Try again, back in the chat');

    // From a row of the recap, the keyboard is on the same row still, though the rows are drawn again on the way.
    await frame.locator('#full-btn').click();
    await until(() => state(frame), (s) => s.whole && s.display === 'fullscreen', 'the whole lesson in full screen again');
    await frame.locator('#step-recap .look-again .btn-row').first().focus();
    const row = await focusOf(frame);
    assert.ok(row.startsWith('step-recap: button "') && row.includes(quiz.title), row);
    await key(host, 'Escape', { whole: false, view: 'steps', display: 'inline', modes: (m) => m.endsWith('inline'), step: 'step-recap', focus: row }, 'Esc on a row of the recap, in the whole lesson');
  } finally {
    await host.tab.close();
  }
});

test('keys-3, keys-7: Esc in the whole lesson, back to a chat that caps the view, brings what the keyboard is on into the window', { timeout: 60000 }, async () => {
  const host = await wholeLesson('quicksort');
  const { frame, bridge, seen, setContext } = host;
  bridge.onrequestdisplaymode = async ({ mode }) => {
    seen.modes.push(mode);
    setContext({ displayMode: mode, containerDimensions: { maxHeight: 480 } });
    return { mode };
  };
  try {
    const quiz = lessonOf('quicksort').blocks.find((b) => b.type === 'quiz');
    const wrong = quiz.questions[0].answer === 0 ? 1 : 0;
    const card = frame.locator(`#step-${quiz.id}`);
    await card.locator('.opt input').nth(wrong).check();
    await checkAs(frame, 'Think so', card);
    await until(() => focusOf(frame), (f) => f.startsWith(`step-${quiz.id}: button "Try again`), 'the keyboard on Try again');
    await key(host, 'Escape', { whole: false, view: 'steps', display: 'inline', modes: 'inline', step: `step-${quiz.id}`, picked: 'ABCDEFGH'[wrong], band: 'Not quite' }, 'Esc in the whole lesson');
    const tryAgain = () =>
      frame.evaluate(() => {
        const { top, bottom } = document.activeElement.getBoundingClientRect();
        return { top, bottom, window: innerHeight, has: document.activeElement.textContent.trim() };
      });
    const there = await until(tryAgain, (b) => b.window === 480 && inWindow(b), 'the button in the window, at its cap');
    assert.match(there.has, /^Try again/);
  } finally {
    await host.tab.close();
  }
});

// On a phone the 3D model of a how-to card is at the top of the card in full screen, and over the part in play in the
// chat. The opening card's photo is under the goal, and under the buttons where the chat caps the view.
const onPhone = (context) => ({ ...context, platform: 'mobile' });
const modelIn = (frame) => frame.evaluate(() => (document.querySelector('.steps-rig').parentElement.matches('.steps-body') ? 'the card' : 'the list'));
test('keys-3, keys-7: Esc in full screen on a phone leaves the keyboard on the part of the card it was on, though the page puts that part elsewhere in the chat: the 3D model, its Play button, the opening card’s photo credit', { timeout: 120000 }, async () => {
  const how = lessonOf('balisong-y2k').blocks.findIndex((b) => b.type === 'steps');
  const card = `step-${lessonOf('balisong-y2k').blocks[how].id}`;
  for (const whole of [false, true]) {
    const host = await lessonIn('balisong-y2k', onPhone(filled(390, 780)), { height: 780, touch: true });
    const { frame } = host;
    try {
      await start(host);
      await frame.locator('#segs').click();
      await frame.locator('#map-list .map-row').nth(how + 1).click();
      for (const [part, on] of [['.rig-canvas', /^step-[\w-]+: canvas/], ['.rig-acts button', `${card}: button "Play the move"`]]) {
        if ((await state(frame)).display === 'inline') await frame.locator('#full-btn').click();
        await until(() => state(frame), (s) => s.display === 'fullscreen', 'full screen');
        if (whole && !(await state(frame)).whole) {
          await frame.locator('#settings-btn').click();
          await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
          await until(() => state(frame), (s) => s.whole, 'the whole lesson');
          await frame.locator('#settings-btn').click();
        }
        assert.equal(await modelIn(frame), 'the card');
        await frame.locator(`#${card} ${part}`).focus();
        const from = whole ? 'the whole lesson' : 'full screen';
        await key(host, 'Escape', { display: 'inline', modes: (m) => m.endsWith('inline'), focus: on, ...(whole && { whole: false, view: 'steps', step: card, part: '1 of 4' }) }, `Esc on ${part}, in ${from}`);
        assert.equal(await modelIn(frame), 'the list');
        // The next Enter is for that part, and doesn't go on to the next one of the card.
        if (part === '.rig-canvas') await key(host, 'Enter', {}, 'Enter on the 3D model, back in the chat');
        else {
          await key(host, 'Enter', { focus: /: button "(Pause|Play the move)"$/ }, 'Enter on Play the move, back in the chat');
          await until(() => frame.locator(`#${card} .rig-stage`).getAttribute('data-t'), (t) => Number(t) > 0, 'the move to play');
        }
      }
      assert.deepEqual(errorsOf(host.seen), []);
    } finally {
      await host.tab.close();
    }
  }

  const photos = { lesson: { file: 'Bars.jpg', src: 'https://upload.wikimedia.org/x/Bars.jpg', page: 'https://commons.wikimedia.org/wiki/File:Bars.jpg', width: 1200, height: 900, author: 'Jane Doe', license: 'CC BY-SA 4.0', alt: 'Bars in a row', caption: null } };
  const host = await lessonIn('quicksort', onPhone(filled(390, 780)), { height: 780, touch: true, photos });
  const { frame, bridge, seen, setContext } = host;
  bridge.onrequestdisplaymode = async ({ mode }) => {
    seen.modes.push(mode);
    setContext({ displayMode: mode, containerDimensions: { maxHeight: 480 } });
    return { mode };
  };
  try {
    // The card's parts in order: the goal, its photo, the steps (folded to a line under the chat's cap) and the buttons.
    const order = () => frame.locator('#cell-goal :is(#goal-title, .photo, .plan, .plan-more, .acts)').evaluateAll((parts) => parts.filter((e) => e.checkVisibility()).map((e) => e.id || e.classList[0]));
    assert.deepEqual(await order(), ['goal-title', 'photo', 'plan', 'acts']);
    await frame.locator('#cell-goal .photo a').focus();
    await key(host, 'Escape', { display: 'inline', modes: 'inline' }, 'Esc on the photo’s credit, in full screen');
    assert.deepEqual(await order(), ['goal-title', 'plan-more', 'acts', 'photo']);
  } finally {
    await host.tab.close();
  }
});

test('keys-7: the 3D model takes the keyboard along to its new place as the host moves the lesson or changes its width by itself, and leaves it in the chat while the student writes there', { timeout: 90000 }, async () => {
  const how = lessonOf('balisong-y2k').blocks.findIndex((b) => b.type === 'steps');
  const host = await lessonIn('balisong-y2k', onPhone(filled(390, 780)), { height: 780, touch: true });
  const { tab, frame, setContext } = host;
  try {
    await start(host);
    await frame.locator('#segs').click();
    await frame.locator('#map-list .map-row').nth(how + 1).click();
    const speed = frame.locator('.rig-acts input:checked');
    await speed.focus();
    const has = await focusOf(frame);
    setContext({ displayMode: 'inline' });
    await until(() => modelIn(frame), (place) => place === 'the list', 'the model over the part in play');
    assert.equal(await focusOf(frame), has, 'back in the chat');
    for (const [width, place] of [[640, 'the card'], [390, 'the list']]) {
      await setWidth(tab, frame, width);
      assert.equal(await modelIn(frame), place);
      assert.equal(await focusOf(frame), has, `at ${width}px`);
    }
    // In the chat's own message box, the student goes on writing.
    await tab.evaluate(() => document.body.prepend(Object.assign(document.createElement('textarea'), { id: 'message' })));
    await tab.locator('#message').click();
    await tab.keyboard.type('What is ');
    await setWidth(tab, frame, 640);
    assert.equal(await modelIn(frame), 'the card');
    await tab.keyboard.type('a latch?');
    assert.equal(await tab.locator('#message').inputValue(), 'What is a latch?');
    assert.deepEqual(errorsOf(host.seen), []);
  } finally {
    await tab.close();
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

test('keys-7: after Expand on the more-room line, the keyboard is on the step, not the page', { timeout: 60000 }, async () => {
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

test('keys-7: after Back to the chat under a sent question, in full screen on a phone, the keyboard is on the step, not the page', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', { ...filled(390, 780), platform: 'mobile' }, { height: 780, touch: true });
  const { frame, seen } = host;
  try {
    await start(host);
    await frame.locator('#ask-btn').click();
    await now(frame).locator('.ask-list button').first().click();
    await until(() => seen.messages, (m) => m.length === 1, 'the question in the chat');
    await until(() => frame.locator('#tutor-back').isVisible(), Boolean, 'the way back to the chat');
    await frame.locator('#tutor-back').focus();
    await key(host, 'Enter', { display: 'inline', modes: 'inline', focus: /^step-[\w-]+: h2/ }, 'Enter on Back to the chat');
  } finally {
    await host.tab.close();
  }
});

test('keys-8: in the whole lesson, a step picked in the outline takes the keyboard to its heading and says its name', { timeout: 90000 }, async () => {
  for (const width of [1200, 620]) {
    const host = await lessonIn('quicksort', filled(width, 800), { width, height: 800 });
    const { frame } = host;
    try {
      const blocks = lessonOf('quicksort').blocks;
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
      await until(() => state(frame), (s) => s.whole, 'the whole lesson');
      await frame.locator('#settings-btn').click();
      await listen(frame);
      await frame.locator('#chips .chip').nth(4).focus();
      await host.tab.keyboard.press('Enter');
      await until(() => focusOf(frame), (f) => f.startsWith(`step-${blocks[3].id}: h2`), `at ${width}px, the keyboard on step 4’s heading`);
      await until(() => said(frame), (s) => s.some((x) => x.text.startsWith(`Step 4 of ${blocks.length}`) && x.text.includes(blocks[3].title)), `at ${width}px, step 4 named`);
    } finally {
      await host.tab.close();
    }
  }
});

test('keys-9: a held Enter acts once: on Continue it goes one step, and on Check it checks without moving on', { timeout: 90000 }, async () => {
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
    await settle(frame, 450); // a press of its own, not the second of two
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

test('keys-9: a held Esc closes one layer, without going on to leave full screen, and a held Alt+→ goes one step', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', filled(1200, 800), { width: 1200, height: 800 });
  const { tab, frame } = host;
  // Presses a key and keeps it down, as the system repeats it, then checks what changed: only what is expected.
  const held = async (k, expect, why) => {
    const was = await state(frame);
    const keys = k.split('+');
    for (const mod of keys.slice(0, -1)) await tab.keyboard.down(mod);
    for (let n = 0; n < 6; n++) {
      await tab.keyboard.down(keys.at(-1));
      await settle(frame, 30);
    }
    for (const up of keys.reverse()) await tab.keyboard.up(up);
    await settle(frame, 200);
    assert.deepEqual(await state(frame), { ...was, ...expect }, why);
  };
  try {
    const blocks = lessonOf('quicksort').blocks;
    await start(host);
    await frame.locator('#settings-btn').click();
    await frame.locator('input[name="text"][value="normal"]').focus();
    await held('Escape', { settings: false }, 'Esc held in the settings closes them and stays in full screen');
    await frame.locator('#ask-btn').click();
    await held('Escape', { ask: false }, 'Esc held in Ask’s list closes it and stays in full screen');
    await now(frame).locator('h2').focus();
    await held('Alt+ArrowRight', { step: `step-${blocks[1].id}` }, 'Alt+→ held on the card goes one step');
    await held('Alt+ArrowLeft', { step: `step-${blocks[0].id}` }, 'Alt+← held goes one back');
  } finally {
    await tab.close();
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
    // A step is named as it opens, and the goal in one word.
    await key(host, 'Alt+ArrowLeft', { step: 'step-goal', focus: /^step-goal: h2/ }, 'Alt+← to the goal');
    await key(host, 'Alt+ArrowRight', { step: `step-${blocks[0].id}`, focus: /: h2/ }, 'Alt+→ from the goal');
    assert.deepEqual((await said(frame)).map((x) => x.text), ['Goal', `Step 1 of ${blocks.length}, ${plainText(blocks[0].title)}`]);
    // Copy in About this view: its note says so, once.
    await frame.locator('#settings-btn').click();
    await frame.locator('#about > summary').click();
    await frame.locator('#about-copy').click();
    await until(() => frame.locator('#about-note').textContent(), (t) => t.length > 0, 'the note under Copy');
    await settle(frame, 200);
    const copied = (await said(frame)).filter((x) => /^Cop/.test(x.text));
    assert.equal(copied.length, 1, `said once: ${JSON.stringify(copied)}`);
    // Pressed again, the same words are said again, once.
    await frame.locator('#about-copy').click();
    await settle(frame, 200);
    assert.deepEqual((await said(frame)).map((x) => x.text), [copied[0].text], 'said once more');
    await frame.locator('#settings-btn').click();

    // A check's result: said once.
    await toStep(frame, quiz + 1);
    const wrong = blocks[quiz].questions[0].answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await settle(frame);
    await said(frame);
    await checkAs(frame, 'Think so');
    await until(() => state(frame), (s) => s.band !== '', 'the result');
    await settle(frame, 200);
    const result = (await said(frame)).filter((x) => /Not quite/.test(x.text));
    const { why, because } = blocks[quiz].questions[0];
    // Its lines are said as they show: each on its own, not run into the next.
    assert.deepEqual(result.map((x) => x.text), [`Not quite. ${plainText(why[wrong])} This question comes back at the end.`], 'said once');
    // Right the second time: the reason, and not the line under it (why each wrong answer is wrong, folded).
    await press(frame);
    await now(frame).locator('.opt').nth(blocks[quiz].questions[0].answer).click();
    await settle(frame);
    await said(frame);
    await press(frame);
    await until(() => state(frame), (s) => s.band === 'Correct', 'the second try');
    await settle(frame, 200);
    assert.deepEqual((await said(frame)).map((x) => x.text), [`Correct. Why? ${plainText(because)}`]);

    // A number in the rail: named for its step and how it went, described by what the step is for.
    const chip = await ax(host, '#chips .chip[aria-current="step"]');
    assert.equal(chip.name, `Step ${quiz + 1}, ${blocks[quiz].title}, not quite`, 'the first answer’s result, on the open step’s number too');
    assert.equal(chip.description, blocks[quiz].summary, 'described by its summary, not its name again');
    const done = await ax(host, '#chips li:nth-child(2) .chip');
    assert.equal(done.description, blocks[0].summary);

    // Ask's list: the note on where Claude answers is read with it; a question sent says what happened, aloud.
    await frame.locator('#ask-btn').click();
    const group = await ax(host, '.step[data-state="now"] .ask-list');
    assert.equal(group.role, 'group');
    assert.equal(group.description, (await now(frame).locator('.ask-list .small-note').textContent()).trim());
    await said(frame);
    await host.tab.keyboard.press('Enter');
    await until(() => said(frame), (s) => s.some((x) => x.region === 'announce' && /Check the chat/.test(x.text)), 'the sent note, aloud');
  } finally {
    await host.tab.close();
  }

  // The open outline: a row is named for its step, and described by what it is for, with nothing twice.
  const full = await lessonIn('quicksort', filled(1200, 800), { width: 1200, height: 800 });
  try {
    const blocks = lessonOf('quicksort').blocks;
    await start(full);
    const here = await ax(full, '#chips .chip[aria-current="step"]');
    assert.equal(here.name, `Step 1, ${blocks[0].title}`);
    assert.equal(here.description, blocks[0].summary);
    const goal = await ax(full, '#chips li:first-child .chip');
    assert.match(goal.name, /^Goal/);
    assert.equal(`${goal.name} ${goal.description}`.split(lessonOf('quicksort').goal).length, 2, `the goal said once: ${JSON.stringify(goal)}`);
  } finally {
    await full.tab.close();
  }

  // A button that shows only a sign has a tooltip in the words of its name, which are not read out again: Expand, and
  // an end of the rail, which counts the steps it leaves out.
  const long = await lessonIn('python-basics', inChat(717, 600));
  try {
    const { frame: page } = long;
    const once = async (selector, name) => {
      const said = await ax(long, selector);
      assert.match(said.name, name);
      assert.equal(await page.locator(selector).getAttribute('title'), said.name, 'the tooltip');
      assert.equal(said.description, '', `${selector} is said once: ${JSON.stringify(said)}`);
    };
    await once('#full-btn', /^Expand$/);
    await start(long);
    await once('#full-btn', /^Expand$/);
    await once('#more-down', /^\d+ more below$/);
  } finally {
    await long.tab.close();
  }
});

test('keys-13: a pose of the 3D model, a refused camera and a comparison of two clips are each said once', { timeout: 120000 }, async () => {
  const host = await lessonIn('balisong-y2k', inChat(760));
  const { tab, frame, seen } = host;
  // What is said by the time the page is quiet again, and that each of these is said once (words in two live regions at
  // once are said twice).
  const once = async (words, why) => {
    await settle(frame, 300);
    const all = (await said(frame)).map((x) => x.text);
    for (const w of [words].flat()) assert.equal(all.filter((t) => t.includes(w)).length, 1, `${why}: “${w}” once: ${JSON.stringify(all, null, 1)}`);
    return all;
  };
  try {
    const { blocks } = lessonOf('balisong-y2k');
    const place = (type) => blocks.findIndex((b) => b.type === type) + 1;
    const rig = blocks.find((b) => b.type === 'rig');
    await trackHands(tab);
    // A host that lets the page ask for the camera, and a student who refuses it.
    await frame.evaluate(() => {
      for (const policy of ['permissionsPolicy', 'featurePolicy']) Object.defineProperty(document, policy, { value: { allowsFeature: (f) => f === 'camera' } });
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Permission denied', 'NotAllowedError');
      };
    });
    await press(frame);

    // The 3D model: the caption of the pose it goes to, from each of its buttons and from the slider.
    await toStep(frame, place('rig'));
    await listen(frame);
    const card = now(frame);
    await card.getByRole('button', { name: 'Next pose' }).click();
    await once(rig.keyframes[1].caption, 'Next pose');
    await card.getByRole('button', { name: 'Next pose' }).click();
    await once(rig.keyframes[2].caption, 'Next pose again');
    await card.getByRole('button', { name: 'Previous pose' }).click();
    await once(rig.keyframes[1].caption, 'Previous pose');
    await card.locator('.rig-scrub input[type="range"]').focus();
    await tab.keyboard.press('End');
    await once(rig.keyframes.at(-1).caption, 'End on the slider');

    // The camera refused: the note says so.
    await toStep(frame, place('footage'));
    await settle(frame, 200);
    await said(frame);
    await card.getByRole('button', { name: 'Film my try' }).click();
    await until(() => card.locator('.try-note').textContent(), (t) => t.length > 0, 'the note on the camera');
    await once('The camera can’t be used here. Film your try on your phone, then press Load my clip.', 'a refused camera');

    // A comparison: what it is at, then how it ended. The tracker does not start; no hand is found; two clips compared.
    await loadClip(host);
    await card.locator('.pro-compare > summary').click();
    await loadClip(host, 'Load the pro clip');
    const compare = card.getByRole('button', { name: 'Track and compare' });
    const at = ['Loading the hand tracker…', 'Tracking the pro clip…', 'Tracking your clip…'];
    for (const [tracker, end, stages] of [
      ['down', 'The clips could not be tracked. The model did not load.', at.slice(0, 1)],
      ['none', 'had too few frames with a hand in view to compare.', at],
      ['hands', 'On average your joint angles are', at],
    ]) {
      await frame.evaluate((t) => (globalThis.__tracker = t), tracker);
      await compare.click();
      await until(() => card.locator('.report').innerText(), (t) => t.includes(end), `the comparison to end (${tracker})`, 40000);
      const all = await once([...stages, end], `the comparison (${tracker})`);
      assert.deepEqual(all.filter((t) => /^\d+% match/.test(t)).length, tracker === 'hands' ? 1 : 0, 'the match, once');
    }
    // A message sent from the report: what happened to it is said once too, now that the report is not read by itself.
    await card.getByRole('button', { name: 'Ask Claude about this', exact: true }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the message');
    await once('Check the chat. Send it there if Claude asks.', 'the note under the report');
    assert.deepEqual(errorsOf(seen), []);
  } finally {
    await tab.close();
  }
});

test('a message about a comparison of two clips leaves its text to copy under it; the next comparison takes its place, and later messages still have a place for theirs', { timeout: 90000 }, async () => {
  const host = await lessonIn('balisong-y2k', inChat(760));
  const { tab, frame, seen } = host;
  try {
    const footage = lessonOf('balisong-y2k').blocks.findIndex((b) => b.type === 'footage') + 1;
    await trackHands(tab);
    host.bridge.onmessage = async () => ({ isError: true }); // a chat that turns each message down
    await press(frame);
    await toStep(frame, footage);
    const card = now(frame);
    await loadClip(host);
    await card.locator('.pro-compare > summary').click();
    await loadClip(host, 'Load the pro clip');
    const compared = async (tracker, end) => {
      await frame.evaluate((t) => (globalThis.__tracker = t), tracker);
      await card.getByRole('button', { name: 'Track and compare' }).click();
      await until(() => card.locator('.report').innerText(), (t) => t.includes(end), `the comparison to end (${tracker})`, 40000);
    };
    await compared('hands', 'On average your joint angles are');
    await card.getByRole('button', { name: 'Ask Claude about this', exact: true }).click();
    await card.locator('.report #copy-text').waitFor();
    await compared('none', 'too few frames');
    assert.equal(await frame.locator('#copy-text').isVisible(), false);
    await toStep(frame, footage - 1);
    await frame.locator('#ask-btn').click();
    await card.locator('.ask-list .btn-row').first().click();
    await card.locator('#copy-text').waitFor();
    assert.deepEqual(errorsOf(seen), []);
  } finally {
    await tab.close();
  }
});

test('keys-7: when a button goes away or switches off as it is pressed, the keyboard goes on to the button that is left, not to the page', { timeout: 120000 }, async () => {
  // Presses the button named by keyboard, and checks where the keyboard is after (and what else the press changes).
  const pressed = async (host, name, focus, expect = {}) => {
    const button = now(host.frame).getByRole('button', { name, exact: true });
    await until(() => button.isEnabled(), Boolean, `${name} to be there`);
    await button.focus();
    await key(host, 'Enter', { ...expect, focus }, `Enter on ${name}`);
  };

  // The run: Back switches off at its start. The hint on its practice goes away as it opens.
  const quick = await lessonIn('quicksort', inChat(760));
  try {
    const { frame } = quick;
    await start(quick);
    await toStep(frame, lessonOf('quicksort').blocks.findIndex((b) => b.type === 'algorithm') + 1);
    await now(frame).getByRole('button', { name: 'Next move' }).click();
    await pressed(quick, 'Back', /: button "Next move"/);
    await now(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const box = now(frame).locator('input.answer');
    await box.fill('99');
    const need = (await now(frame).locator('.why-off').textContent()).match(/\d+/)?.[0];
    if (need) await box.fill(Array(Number(need)).fill(99).join(', '));
    await press(frame);
    await until(() => state(frame), (s) => s.band === 'Not quite', 'a wrong answer');
    await pressed(quick, 'Need a hint?', /: button "Try again/, { band: 'Not quite, Hint' });
  } finally {
    await quick.tab.close();
  }

  const py = await lessonIn('python-basics', inChat(760), { python: 'down' });
  try {
    const { frame } = py;
    const { blocks } = lessonOf('python-basics');
    const place = (test) => blocks.findIndex(test) + 1;
    await start(py);
    // Python that didn't load: Try again goes with its message, and takes the keyboard back if Python fails again,
    // unless the student is typing by then, as the page says to meanwhile.
    const down = () => now(frame).locator('.py-down').isVisible();
    await toStep(frame, place((b) => b.task === 'predict'));
    await until(down, Boolean, 'Python to fail to load');
    await frame.evaluate(() => (globalThis.__python = 'wait'));
    await pressed(py, 'Try again', /: button "Run to check/);
    await frame.evaluate(() => globalThis.__fail());
    await until(down, Boolean, 'Python to fail again');
    assert.match(await focusOf(frame), /: button "Try again"/, 'back on Try again');
    await pressed(py, 'Try again', /: button "Run to check/);
    await now(frame).locator('.code-guess').click();
    await py.tab.keyboard.type('4 pe');
    await frame.evaluate(() => globalThis.__fail());
    await until(down, Boolean, 'Python to fail a third time');
    await py.tab.keyboard.type('ar');
    assert.equal(await now(frame).locator('.code-guess').inputValue(), '4 pear', 'the typing goes on in the guess box');
    await toStep(frame, place((b) => b.task === 'modify'));
    await until(down, Boolean, 'Python to be down here too');
    await frame.evaluate(() => (globalThis.__python = 'up'));
    await pressed(py, 'Try again', /: button "Check/);
    // A miss, then its hint; a second, then the solution.
    await now(frame).locator('.code-edit').fill('print(1)');
    await press(frame);
    await until(() => state(frame), (s) => s.band === 'Not quite', 'a miss');
    await pressed(py, 'Need a hint?', /: button "Check/, { band: 'Not quite, Hint' });
    await pressed(py, 'Show solution', /: button "Continue/, { band: 'Not quite, Worked solution' });
    // The card on a line of code, for each language: closed with its ×, back on the line's number.
    const other = blocks.find((b) => b.also);
    await toStep(frame, blocks.indexOf(other) + 1);
    for (const language of ['Python', other.also[0].language]) {
      await now(frame).getByRole('tab', { name: language, exact: true }).click();
      await now(frame).locator('.code-gutter').filter({ visible: true }).locator('.ln').nth(1).click();
      await until(() => now(frame).locator('.line-card').isVisible(), Boolean, 'the card on line 2');
      await pressed(py, 'Close', /: button "Line 2/);
      assert.equal(await now(frame).locator('.line-card').isVisible(), false);
    }
    // The flashcards: Not yet, and Start over once all are learnt.
    await toStep(frame, place((b) => b.type === 'flashcards'));
    await press(frame);
    await pressed(py, 'Not yet', /: button "Show the back/);
    const last = now(frame).getByRole('button', { name: 'Start over' });
    for (let k = 0; k < 40 && !(await last.isVisible()); k++) await press(frame);
    await pressed(py, 'Start over', /: button "Show the back/);
  } finally {
    await py.tab.close();
  }

  // Track and compare waits while it runs, and keeps the keyboard. The goal of a lesson with safety notes takes the
  // keyboard on its first line, as any other does.
  const skill = await lessonIn('balisong-y2k', inChat(760));
  try {
    const { tab, frame } = skill;
    const { blocks } = lessonOf('balisong-y2k');
    await trackHands(tab);
    await start(skill);
    await key(skill, 'Alt+ArrowLeft', { step: 'step-goal', focus: /^step-goal: h2/ }, 'Alt+← to the goal');
    await key(skill, 'Alt+ArrowRight', { step: `step-${blocks[0].id}`, focus: new RegExp(`^step-${blocks[0].id}: h2`) }, 'Alt+→ from the goal');
    await toStep(frame, blocks.findIndex((b) => b.type === 'footage') + 1);
    const card = now(frame);
    await loadClip(skill);
    await card.locator('.pro-compare > summary').click();
    await loadClip(skill, 'Load the pro clip');
    await frame.evaluate(() => {
      globalThis.__hold = new Promise((go) => (globalThis.__go = go));
    });
    const compare = card.getByRole('button', { name: 'Track and compare' });
    await compare.focus();
    await key(skill, 'Enter', {}, 'Enter on Track and compare');
    // Pressed again while it runs, it does nothing.
    await key(skill, 'Enter', {}, 'Enter on Track and compare while it runs');
    assert.equal(await frame.evaluate(() => globalThis.__starts), 1, 'one comparison');
    await frame.evaluate(() => globalThis.__go());
    await until(() => card.locator('.report').innerText(), (t) => t.includes('% match'), 'the comparison', 40000);
    assert.match(await focusOf(frame), /: button "Track and compare"/, 'still on the button');
    assert.equal(await compare.isEnabled(), true, 'it can run again');
  } finally {
    await skill.tab.close();
  }
});

// By keyboard, on the lesson's how-to card: the Next line of the step before it, Next as far as part `from`, then
// Previous, which keeps the keyboard, or gives it to Next on the first part.
async function previousFrom(host, { blocks }, from, at) {
  const { frame } = host;
  const how = blocks.find((b) => b.type === 'steps');
  const part = (k) => `${k} of ${how.items.length}`;
  await press(frame);
  await toStep(frame, blocks.indexOf(how)); // the step before it, down to its Next line
  await frame.locator('.next').focus();
  await key(host, 'Enter', { step: `step-${how.id}`, part: part(1), focus: new RegExp(`^step-${how.id}: h2`) }, `Enter on the Next line, ${at}`);
  for (let k = 2; k <= from; k++) await key(host, 'Enter', { part: part(k) }, `Enter: Next, ${at}`);
  await tabTo(host, /: button "Previous"/);
  await key(host, 'Enter', { part: part(from - 1), focus: new RegExp(`: button "${from === 2 ? 'Next' : 'Previous'}`) }, `Enter on Previous, ${at}`);
}
// Where the button that has the keyboard and the words of the how-to card's part in play are, down the window.
const placed = (frame) =>
  frame.evaluate(() => {
    const place = (e) => {
      const { top, bottom } = e.getBoundingClientRect();
      return { top, bottom, window: innerHeight };
    };
    return { button: place(document.activeElement), words: place(document.querySelector('.step[data-state="now"] [aria-current="step"]')) };
  });
const inWindow = ({ top, bottom, window }) => top >= 0 && bottom <= window;

test('keys-7: Previous on a how-to card leaves the keyboard on a button in the window: on Previous, or on Next where Previous goes, on the first part', { timeout: 90000 }, async () => {
  // A side panel and short windows, where the card ends below the window, going back from part 2 or 4. (Under 600px the
  // 3D model sticks to the top instead, and the step played stays in view under it: host-walk-skill.js.)
  for (const [width, height, from] of [[620, 680, 2], [600, 640, 2], [640, 600, 2], [660, 640, 4]]) {
    const at = `at ${width}x${height}`;
    const host = await lessonIn('balisong-y2k', filled(width, height), { width, height });
    try {
      await previousFrom(host, lessonOf('balisong-y2k'), from, at);
      const { button } = await placed(host.frame);
      assert.ok(inWindow(button), `${at}, the button with the keyboard is in the window: ${JSON.stringify(button)}`);
    } finally {
      await host.tab.close();
    }
  }
});

// The balisong lesson with another how-to card, with neither a 3D model nor a drawing: six short parts, and a photo on
// part k.
function bowline(k) {
  const lesson = structuredClone(lessonOf('balisong-y2k'));
  const how = lesson.blocks.findIndex((b) => b.type === 'steps');
  const { type, id, sources } = lesson.blocks[how];
  const items = [
    { text: 'Lay the rope over the post and make a small loop in the long end.', tip: 'Leave about 30 cm of the short end to work with.' },
    { text: 'Bring the short end up through the small loop from below.', mistake: 'Going down through the loop from above: the knot falls apart when you pull it.' },
    { text: 'Pass the short end round behind the long end.' },
    { text: 'Bring it back down through the same small loop.', tip: 'It lies beside the part that came up.' },
    { text: 'Hold both parts of the short end and pull the long end to tighten the knot.', why: 'The small loop grips the short end, and pulling harder makes it grip more.' },
    { text: 'Check it: a loop that does not slip, and a short end about a hand long.' },
  ];
  lesson.blocks[how] = { type, id, sources, title: 'Tie a bowline', summary: 'Six short steps.', items };
  const photos = { [`${id}:${k - 1}`]: { file: 'Bowline.jpg', src: 'https://upload.wikimedia.org/x/Bowline.jpg', page: 'https://commons.wikimedia.org/wiki/File:Bowline.jpg', width: 1200, height: 900, author: 'Jane Doe', license: 'CC BY-SA 4.0', alt: 'The short end and the small loop', caption: null } };
  return { lesson, photos };
}
test('keys-7: Previous on a how-to card leaves the words of the part it goes back to in the window, however tall the part’s photo makes the card; the buttons come in too where both fit', { timeout: 90000 }, async () => {
  const { lesson, photos } = bowline(2);
  for (const [context, bothFit] of [[filled(620, 720), false], [inChat(717, 600), false], [filled(620, 900), true]]) {
    const { width, height, maxHeight } = context.containerDimensions;
    const at = `${context.displayMode} at ${width}x${height ?? maxHeight}`;
    const host = await lessonIn('balisong-y2k', context, { height, lesson, photos });
    try {
      await previousFrom(host, lesson, 3, at);
      assert.ok(await now(host.frame).locator('.photo img').isVisible(), `${at}, part 2 shows its photo`);
      const { button, words } = await placed(host.frame);
      assert.ok(inWindow(words), `${at}, part 2's words are in the window: ${JSON.stringify(words)}`);
      if (bothFit) assert.ok(inWindow(button), `${at}, and so is Previous: ${JSON.stringify(button)}`);
    } finally {
      await host.tab.close();
    }
  }
});

test('keys-7: Previous pressed again keeps the words of each part it goes back to in the window, where parts next to each other have photos', { timeout: 120000 }, async () => {
  const { lesson, photos } = bowline(5);
  const id = lesson.blocks.find((b) => b.type === 'steps').id;
  photos[`${id}:3`] = photos[`${id}:4`];
  const wrong = [];
  for (const context of [filled(620, 640), filled(717, 640), inChat(717, 600)]) {
    const { width, height, maxHeight } = context.containerDimensions;
    const at = `${context.displayMode} at ${width}x${height ?? maxHeight}`;
    const host = await lessonIn('balisong-y2k', context, { height, lesson, photos });
    try {
      await previousFrom(host, lesson, 6, at);
      const first = await placed(host.frame);
      if (!inWindow(first.words)) wrong.push(`${at}, part 5: ${JSON.stringify(first.words)}`);
      await key(host, 'Enter', { part: '4 of 6' }, `Enter on Previous again, ${at}`);
      const second = await placed(host.frame);
      if (!inWindow(second.words)) wrong.push(`${at}, part 4: ${JSON.stringify(second.words)}`);
    } finally {
      await host.tab.close();
    }
  }
  assert.deepEqual(wrong, []);
});

test('keys-7: in the chat, Previous scrolls for the part it goes back to only: a part opened with Next after it keeps its words in the window as its photo makes the frame grow', { timeout: 60000 }, async () => {
  // The chat lets the view be a little taller than the card is, until the part with the photo opens.
  const cap = 760;
  const { lesson, photos } = bowline(3);
  Object.assign(lesson.blocks.find((b) => b.type === 'steps').items[2], {
    tip: 'Keep the small loop open with a finger while you do.',
    mistake: 'Going round the small loop and not round the long end: the knot slips under load.',
    why: 'Behind the long end is where the short end gets trapped, which is what holds the knot.',
  });
  const host = await lessonIn('balisong-y2k', inChat(717, cap), { lesson, photos });
  const { frame } = host;
  const frameTo = (ok, what) => until(() => frame.evaluate(() => innerHeight), ok, `the frame to ${what}`);
  try {
    await previousFrom(host, lesson, 3, 'in the chat');
    await frameTo((h) => h < cap, 'fit the card without the photo');
    await key(host, 'Enter', { part: '1 of 6', focus: /: button "Next/ }, 'Enter on Previous again');
    await key(host, 'Enter', { part: '2 of 6' }, 'Enter on Next');
    await key(host, 'Enter', { part: '3 of 6' }, 'Enter on Next again');
    await frameTo((h) => h === cap, 'grow with the photo');
    await steady(frame);
    const { words } = await placed(frame);
    assert.ok(inWindow(words), `part 3's words are in the window: ${JSON.stringify(words)}`);
  } finally {
    await host.tab.close();
  }
});

test('keys-8: in the whole lesson, where Continue does not show, the last answer on a card leaves the keyboard on that card', { timeout: 90000 }, async () => {
  // Presses a button of a block's card by keyboard; the keyboard ends on the card's heading.
  const last = async ({ tab, frame }, b, name, done) => {
    const card = frame.locator(`#step-${b.id}`);
    await card.getByRole('button', { name, exact: true }).focus();
    await tab.keyboard.press('Enter');
    if (done) await until(() => card.locator('.band').textContent(), (t) => t.startsWith(done), `${b.id}: ${done}`);
    await until(() => focusOf(frame), (f) => f.startsWith(`step-${b.id}: h2`), `${b.id}: the keyboard on its card after ${name}`);
  };
  const quick = await wholeLesson('quicksort');
  try {
    const { blocks } = lessonOf('quicksort');
    const quiz = blocks.find((b) => b.type === 'quiz');
    const practice = blocks.find((b) => b.type === 'practice');
    await quick.frame.locator(`#step-${quiz.id} .opt input`).nth(quiz.questions.at(-1).answer).check();
    await last(quick, quiz, 'Check', 'Correct');
    for (let k = 1; k < practice.problems.length; k++) await quick.frame.locator(`#step-${practice.id}`).getByRole('button', { name: 'Skip', exact: true }).click();
    await last(quick, practice, 'Skip');
  } finally {
    await quick.tab.close();
  }
  const py = await wholeLesson('python-basics', { python: 'down' });
  try {
    const { frame } = py;
    const modify = lessonOf('python-basics').blocks.find((b) => b.task === 'modify');
    const card = frame.locator(`#step-${modify.id}`);
    await until(() => card.locator('.py-down').isVisible(), Boolean, 'Python to fail to load');
    await frame.evaluate(() => (globalThis.__python = 'up'));
    await card.getByRole('button', { name: 'Try again' }).click();
    await card.locator('.code-edit').fill(modify.solution);
    await last(py, modify, 'Check', 'Correct');
  } finally {
    await py.tab.close();
  }
});

test('keys-1: back on a step whose last question was skipped, Enter goes on, and records no answer', { timeout: 60000 }, async () => {
  const host = await lessonIn('quicksort', inChat(717));
  const { frame, seen } = host;
  try {
    const { blocks } = lessonOf('quicksort');
    const k = blocks.findIndex((b) => b.type === 'quiz');
    assert.equal(blocks[k].questions.length, 1, 'its only question is its last');
    await start(host);
    // With Just check, Skip is there once an answer is picked too (else How sure takes its place).
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Just check' }).click();
    await frame.locator('#settings-btn').click();
    await toStep(frame, k + 1);
    await now(frame).locator('.opt').first().click();
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    await until(() => state(frame), (s) => s.step === `step-${blocks[k + 1].id}`, 'the next step');
    await now(frame).locator('h2').press('Alt+ArrowLeft');
    await until(() => state(frame), (s) => s.step === `step-${blocks[k].id}`, 'the skipped question again');
    await key(host, 'Enter', { step: `step-${blocks[k + 1].id}`, picked: '', focus: /: h2/ }, 'Enter on the skipped question’s card');
    const at = await frame.locator('#chips .chip').nth(k + 1).getAttribute('aria-label');
    assert.match(at, /, skipped$/, `it stays skipped: ${at}`);
    assert.deepEqual(errorsOf(seen), []);
  } finally {
    await host.tab.close();
  }
});

test('keys-13: Python is said once: that it didn’t load, on a card it is for, however many cards wait on it; and that it runs, though Check runs the lesson’s solution too', { timeout: 90000 }, async () => {
  const words = "Python didn't load. Claude can check your answer in the chat.";
  const { blocks } = lessonOf('python-basics');
  const code = blocks.flatMap((b, k) => (b.type === 'code' ? [k + 1] : []));
  for (const [where, open, says] of [
    ['on a code card', async (f) => toStep(f, code[2]), [words]],
    ['on a card to read', async (f) => toStep(f, 1), []],
    ['in the whole lesson', async (f) => {
      await f.locator('#settings-btn').click();
      await f.locator('label.seg', { hasText: 'Whole lesson' }).click();
      await until(() => state(f), (s) => s.whole, 'the whole lesson');
      await f.locator('#settings-btn').click();
    }, [words]],
  ]) {
    const host = await lessonIn('python-basics', filled(1200, 800), { width: 1200, height: 800, python: 'wait' });
    const { frame } = host;
    try {
      await start(host);
      // Python fails with several code cards opened.
      for (const k of code.slice(0, 3)) await toStep(frame, k);
      await open(frame);
      await settle(frame, 200);
      await listen(frame);
      await frame.evaluate(() => globalThis.__fail());
      await settle(frame, 200);
      assert.deepEqual((await said(frame)).map((x) => x.text), says, where);
    } finally {
      await host.tab.close();
    }
  }

  // Check on code to change: the student's code runs, then the lesson's own solution, to compare the two.
  const host = await lessonIn('python-basics', inChat(760), { python: 'down' });
  try {
    const { frame } = host;
    const modify = blocks.find((b) => b.task === 'modify');
    await start(host);
    await toStep(frame, blocks.indexOf(modify) + 1);
    await until(() => now(frame).locator('.py-down').isVisible(), Boolean, 'Python to fail to load');
    await frame.evaluate(() => (globalThis.__python = 'up'));
    await now(frame).getByRole('button', { name: 'Try again' }).click();
    await now(frame).locator('.code-edit').fill(modify.solution);
    // What it prints is read from a region that is there before the words: one that comes with them is often not read.
    assert.ok(await now(frame).locator('.code-out').evaluate((out) => out.closest('[aria-live="polite"]').getClientRects().length > 0), 'a region for the output, before there is any');
    await settle(frame, 200);
    await listen(frame);
    await press(frame);
    await until(() => state(frame), (s) => s.band === 'Correct', 'the check');
    await settle(frame, 200);
    assert.deepEqual((await said(frame)).map((x) => x.text), ['Running…', `${modify.solution.length} characters`, 'Correct. Compare with the worked solution.']);
  } finally {
    await host.tab.close();
  }
});

// The steps in the outline, and which has the keyboard: -1 when none does.
const outlineFocus = (frame, list) => frame.evaluate((sel) => [...document.querySelectorAll(sel)].indexOf(document.activeElement), list);

test('keys-15, wide-5: the steps down the side are one Tab stop, and their names are out while the keyboard is on one; the arrows, Home and End move in it, and Enter opens the step', { timeout: 120000 }, async () => {
  for (const [context, width, height, list] of [[inChat(717), 717, 900, '#chips .chip'], [filled(1200, 800), 1200, 800, '#chips .chip'], [inChat(390), 390, 900, '#map-list .map-row']]) {
    const host = await lessonIn('python-basics', context, { width, height });
    const { frame } = host;
    try {
      const blocks = lessonOf('python-basics').blocks;
      const at = `at ${width}px`;
      await start(host);
      const phone = width < 600;
      if (!phone) {
        // From Settings to the open card: the button at the top of the steps, the step you are on, then the card.
        await frame.locator('#settings-btn').focus();
        const stops = [];
        for (let k = 0; k < 4; k++) {
          await host.tab.keyboard.press('Tab');
          stops.push(await focusOf(frame));
          if (stops.at(-1).startsWith('step-')) break;
        }
        assert.equal(stops.length, 3, `${at}, three Tabs from Settings to the card: ${JSON.stringify(stops)}`);
        assert.equal(stops[0], 'outline: button#map-btn "Contents"');
        assert.ok(stops[1].includes(blocks[0].title), `${at}, the second stop is the step you are on: ${stops[1]}`);
        const mode = async () => (await state(frame)).outline;
        assert.equal(await mode(), 'strip', `${at}, on the card the names are away`);
        // And back.
        await host.tab.keyboard.press('Shift+Tab');
        assert.equal(await outlineFocus(frame, `${list}[aria-current="step"]`), 0);
        assert.equal(await mode(), 'over', `${at}, on a step they are out`);
        await host.tab.keyboard.press('Shift+Tab');
        assert.equal(await focusOf(frame), 'outline: button#map-btn "Contents"');
        await frame.locator(`${list}[aria-current="step"]`).focus();
      } else {
        // On a phone the head's marks open Contents in place of the card, with the keyboard on the step you are on.
        await frame.locator('#segs').focus();
        await key(host, 'Enter', { rows: true, focus: /^contents: button "Step 1, / }, 'Enter on the marks');
      }
      const moved = (f, was) => f !== was && f.startsWith(phone ? 'contents: button' : 'outline: button');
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
      // Tab leaves the list from where the arrows took it, which puts the names away: Shift+Tab comes back to the step you
      // are on, as at first.
      if (!phone) {
        await host.tab.keyboard.press('Tab');
        assert.match(await focusOf(frame), /^step-/, `${at}, Tab goes on to the card`);
        await host.tab.keyboard.press('Shift+Tab');
        assert.equal(await outlineFocus(frame, list), 1, `${at}, Shift+Tab comes back to the step you are on`);
        await key(host, 'ArrowDown', { focus: moved }, 'ArrowDown');
      }
      await key(host, 'Enter', { step: `step-${blocks[1].id}`, focus: new RegExp(`^step-${blocks[1].id}: h2`), rows: false, outline: phone ? '' : 'strip' }, 'Enter on step 2');
    } finally {
      await host.tab.close();
    }
  }
});

test('keys-15: in a panel under 600px, where the head and the foot of Contents stick, each row the arrows reach there shows whole, clear of both', { timeout: 60000 }, async () => {
  const host = await lessonIn('python-basics', filled(420, 560), { height: 560 });
  const { tab, frame } = host;
  try {
    await start(host);
    await frame.locator('#segs').focus();
    await key(host, 'Enter', { rows: true, focus: /^contents: button "Step 1, / }, 'Enter on the marks');
    const rows = await frame.locator('#map-list .map-row').count();
    const hidden = [];
    for (const k of ['End', ...Array(rows - 1).fill('ArrowUp'), ...Array(rows - 1).fill('ArrowDown')]) {
      await tab.keyboard.press(k);
      await settle(frame, 0);
      const row = await frame.evaluate(() => {
        const { top, bottom } = document.activeElement.getBoundingClientRect();
        const head = document.getElementById('head').getBoundingClientRect().bottom;
        const foot = document.querySelector('#step-map .acts').getBoundingClientRect().top;
        return { row: document.activeElement.getAttribute('aria-label'), top, bottom, head, foot, window: innerHeight };
      });
      assert.ok(row.foot < row.window - 44, `the foot sticks, with its button in view: ${JSON.stringify(row)}`);
      if (row.top < row.head - 1 || row.bottom > row.foot + 1) hidden.push({ k, ...row });
    }
    assert.deepEqual(hidden, []);
    assert.equal(await outlineFocus(frame, '#map-list .map-row'), rows - 1, 'and the arrows went all the way');
  } finally {
    await tab.close();
  }
});

test('keys-15: the step the keyboard is on down the side or in Contents is its one Tab stop, however the keyboard came there: opened again after the arrows, or from an end of the rail, or a press', { timeout: 120000 }, async () => {
  const [rows, numbers] = ['#map-list .map-row', '#chips .chip'];
  // Contents, from a phone's head in the chat, under a cap too, and in full screen.
  for (const [context, width, height] of [[inChat(590, 600), 590, 900], [inChat(390), 390, 900], [filled(390, 780), 390, 780]]) {
    const host = await lessonIn('balisong-y2k', context, { width, height });
    const { tab, frame } = host;
    const at = `${context.displayMode} at ${width}px`;
    try {
      await start(host);
      // Opened with their button, and closed with it first where they are open.
      const open = async () => {
        await frame.locator('#segs').focus();
        if (await frame.locator('#step-map').isVisible()) await key(host, 'Enter', { rows: false }, `${at}, Contents put away`);
        await key(host, 'Enter', { rows: true, focus: /^contents: button "Step 1, / }, `${at}, Contents opened`);
      };
      for (const out of ['Tab', 'Shift+Tab']) {
        await open();
        await tab.keyboard.press('End');
        assert.equal(await outlineFocus(frame, rows), (await frame.locator(rows).count()) - 1, `${at}, End goes to the recap`);
        await open();
        await tab.keyboard.press(out);
        assert.equal(await outlineFocus(frame, rows), -1, `${at}, ${out} leaves the rows: ${await focusOf(frame)}`);
      }
    } finally {
      await host.tab.close();
    }
  }

  // The names, put away and brought out again by their button after the arrows: the step you are on is the Tab stop.
  const wide = await lessonIn('balisong-y2k', filled(1200, 800), { width: 1200, height: 800 });
  try {
    const { tab, frame } = wide;
    await start(wide);
    await frame.locator(`${numbers}[aria-current="step"]`).focus();
    await tab.keyboard.press('End');
    const last = (await frame.locator(numbers).count()) - 1;
    assert.equal(await outlineFocus(frame, numbers), last, 'End goes to the recap');
    await frame.locator('#map-btn').focus();
    await key(wide, 'Enter', { outline: 'strip' }, 'the names away, with the keyboard on their button');
    await key(wide, 'Enter', { outline: 'over' }, 'the names out, with the keyboard on their button');
    await key(wide, 'Tab', { focus: /^outline: button "Step 1, / }, 'Tab from the button to the step you are on');
    await key(wide, 'Tab', { focus: /^step-/, outline: 'strip' }, 'Tab from there to the card');
  } finally {
    await wide.tab.close();
  }

  const host = await lessonIn('python-basics', inChat(717, 460));
  const { tab, frame } = host;
  try {
    await start(host);
    // The end of the rail shows the steps it counts by name, with the keyboard on the first of them.
    const shown = await frame.evaluate(() => [...document.querySelectorAll('#chips > li')].findLastIndex((li) => !li.hidden));
    await frame.locator('#more-down').click();
    assert.equal(await outlineFocus(frame, numbers), shown + 1, 'the keyboard is on the first step past those the rail shows');
    await key(host, 'Shift+Tab', { focus: 'outline: button#map-btn "Contents"' }, 'Shift+Tab from the step the end brought in');
    await key(host, 'Enter', { outline: 'strip' }, 'the names put away');
    // The number of the step you are on, pressed with the mouse after the arrows went on to another.
    await frame.locator(numbers).nth(1).focus();
    await tab.keyboard.press('ArrowDown');
    assert.equal(await outlineFocus(frame, numbers), 2);
    await frame.locator(numbers).nth(1).click();
    await until(() => focusOf(frame), (f) => /^step-[\w-]+: h2/.test(f), 'the keyboard on the card');
    await tabTo(host, /^outline/, true);
    assert.equal(await outlineFocus(frame, numbers), 1, 'Shift+Tab from the card comes to the number that was pressed');
  } finally {
    await host.tab.close();
  }
});

test('panel-8: as the frame gets narrower and wider, the keyboard stays on the same step', { timeout: 90000 }, async () => {
  const host = await lessonIn('quicksort', filled(1100, 800), { width: 1100, height: 800 });
  const { tab, frame } = host;
  try {
    const mode = () => frame.evaluate(() => document.getElementById('nb').dataset.outline ?? null);
    await start(host);
    await frame.locator('#chips .chip').nth(3).focus();
    for (const width of [747, 1100]) {
      await setWidth(tab, frame, width);
      await until(mode, (m) => m === 'over', `the names out at ${width}px, for the keyboard`);
      assert.equal(await outlineFocus(frame, '#chips .chip'), 3, `${width}px: on the same step`);
    }
    await setWidth(tab, frame, 390);
    await until(mode, (m) => m === null, 'no rail at 390px');
    assert.equal(await focusOf(frame), 'bar: button#segs "Contents"', 'on a phone: on the button that opens Contents');

    // Contents in the card's place, then widened past 600px, where the rail has its steps.
    for (const width of [600, 1100]) {
      await setWidth(tab, frame, 480);
      if (!(await frame.locator('#step-map').isVisible())) await frame.locator('#segs').click();
      await frame.locator('#map-list .map-row').nth(2).focus();
      await setWidth(tab, frame, width);
      await until(mode, Boolean, `the rail beside the card at ${width}px`);
      assert.equal(await outlineFocus(frame, '#chips .chip'), 2);
    }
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
  } else return toStep(frame, k);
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
        if (await card.getByRole('button', { name: 'Load my clip' }).isVisible()) {
          await loadClip(host);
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
  const [{ again, ...one }] = lesson.blocks[quiz].questions; // the question itself comes back, under its step's name
  lesson.blocks[quiz].questions = [one, { ...one, q: `Once more: ${one.q}` }];
  for (const width of [1280, 390]) {
    const host = await lessonIn('quicksort', width < 600 ? inChat(width) : filled(width, 800), { width, height: 800, lesson });
    const { frame } = host;
    try {
      await press(frame);
      await toStepByChips(frame, quiz + 1);
      for (const _ of lesson.blocks[quiz].questions) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
      // The review cards of the skipped questions come just before the recap.
      await frame.locator('#chips .chip, #map-list .map-row, #segs').filter({ visible: true }).last().click();
      if (await frame.locator('#segs').isVisible()) await frame.locator('#map-list .map-row').last().click();
      await until(() => state(frame), (st) => st.step === 'step-recap', 'the recap');
      await listen(frame);
      await back(frame);
      await until(() => frame.locator('.step[data-state="now"][id$="-review"]').count(), (n) => n === 1, 'the review card');
      await until(() => said(frame), (s) => s.some((x) => new RegExp(`^Review 2 of 2, ${long} \\(question 2\\)$`).test(x.text)), 'the question named as its card opens');
      const card = now(frame);
      assert.equal(await card.count(), 1);
      const fits = await card.evaluate((step) => {
        const cell = step.querySelector('.cell').getBoundingClientRect();
        const words = document.createRange();
        words.selectNodeContents(step.querySelector('h2'));
        const lines = [...words.getClientRects()];
        return { right: Math.max(...lines.map((l) => l.right)), cell: cell.right };
      });
      assert.ok(fits.right <= fits.cell, `at ${width}px the line stays in the card: ${JSON.stringify(fits)}`);
      const named = await frame.locator('#chips .chip[aria-current="step"], #map-list .map-row[aria-current="step"]').first().getAttribute('aria-label');
      assert.equal(named, 'Review, 2 to go over', 'the steps have the review as one row');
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
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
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
  for (const style of ['Claude', 'Paper', 'Bold']) {
    const host = await lessonIn('python-basics', filled(320, 800, LIGHT), { width: 320, height: 800 });
    const { frame } = host;
    try {
      const blocks = lessonOf('python-basics').blocks;
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: 'Larger' }).click();
      await frame.locator('#style-pick label.seg', { hasText: style }).click();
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
      if (style === 'Claude') await shoot(host.tab, frame, 'fix-input-guess');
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
  const heading = (k) => new RegExp(`^${id(k)}: h2`);
  const reached = [];
  await pageHasKeys(frame);
  reached.push((await key(host, 'Enter', { step: id(0), focus: heading(0) }, 'Enter on the opening card: Start')).step);
  for (const [k, b] of blocks.entries()) {
    const next = { step: id(k + 1), focus: heading(k + 1), band: '', picked: '' };
    if (b.type === 'quiz') {
      for (const [i, q] of b.questions.entries()) {
        assert.ok(q.kind === 'choice' || q.kind === 'predict', `the walk answers choice and predict questions: ${q.kind}`);
        const letter = 'ABCDEFGH'[q.answer];
        await key(host, letter.toLowerCase(), { picked: letter, focus: new RegExp(`^${id(k)}: input \\(${b.id}-${i}=${q.answer} checked\\)`) }, `${letter} on question ${i + 1} of ${b.id}`);
        await key(host, 'Enter', { band: 'Correct', focus: new RegExp(`^${id(k)}: button`) }, `Enter: Check on question ${i + 1}`);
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
    } else if (b.type === 'algorithm') {
      // Enter makes one move of the run and leaves the keyboard where it is; then the step is left by the line that says
      // what comes next, or, where the open outline shows that, by its row there.
      await key(host, 'Enter', {}, `Enter: Next move of ${b.id}`);
      assert.match(await now(frame).locator('.algo-controls .count').textContent(), /^Move 1 of /);
      await tabTo(host, new RegExp(`^(${id(k)}|elsewhere): button#next "Skip to ?${k + 2} `));
      reached.push((await key(host, 'Enter', next, `Enter: on from ${b.id}`)).step);
    } else reached.push((await key(host, 'Enter', next, `Enter: Continue from ${b.id}`)).step);
  }
  return [...new Set(reached)];
}
// Tab or Shift+Tab, until the keyboard is where wanted, each press moving only the keyboard, and the names of the steps
// out while it is on one.
async function tabTo(host, want, back = false) {
  for (let k = 0; k < 14; k++) {
    if (want.test(await focusOf(host.frame))) return;
    const { outline: was } = await state(host.frame);
    const { outline, focus } = await key(host, back ? 'Shift+Tab' : 'Tab', { focus: (f, before) => f !== before, outline: () => true }, back ? 'Shift+Tab' : 'Tab');
    // On their button they are as they were.
    if (was) assert.equal(outline, focus.startsWith('outline: button#map-btn') ? was : focus.startsWith('outline') ? 'over' : 'strip', `the names, with the keyboard on ${focus}`);
  }
  assert.match(await focusOf(host.frame), want);
}

test('a keyboard-only walk of quicksort, in the chat at 717px and full screen at 1200px: every step, its answers, the list of steps, Ask and the settings, each key doing one thing', { timeout: 240000 }, async () => {
  for (const [context, width] of [[inChat(717, 700), 717], [filled(1200, 800), 1200]]) {
    const host = await lessonIn('quicksort', context, { width, height: 800 });
    const { frame, seen } = host;
    const full = context.displayMode === 'fullscreen';
    try {
      const blocks = lessonOf('quicksort').blocks;
      const reached = await walkLesson(host);
      assert.deepEqual(reached, [...blocks.map((b) => `step-${b.id}`), 'step-recap'], `at ${width}px every step, then the recap`);

      // The steps: the button at their top, by Shift+Tab from the recap's heading.
      await tabTo(host, /^outline: button#map-btn/, true);
      // Their names are out, from the step before it. Enter puts them away and brings them out again, with the keyboard kept on the button. Tab
      // goes on to the step you are on.
      for (const outline of ['strip', 'over']) await key(host, 'Enter', { outline }, `Enter on Contents: ${outline}`);
      await key(host, 'Tab', { focus: /^outline: button "Recap/ }, 'Tab to the step you are on');
      await key(host, 'Home', { focus: /^outline: button "Goal/ }, 'Home: the goal');
      await key(host, 'ArrowDown', { focus: /^outline: button "Step 1, / }, 'ArrowDown: step 1');
      await key(host, 'ArrowDown', { focus: /^outline: button "Step 2, / }, 'ArrowDown: step 2');
      // The screenshot: the keyboard on a row the arrows moved to, over the recap.
      if (full) await shoot(host.tab, frame, 'fix-input');
      await key(host, 'Enter', { step: `step-${blocks[1].id}`, focus: new RegExp(`^step-${blocks[1].id}: h2`), outline: 'strip' }, 'Enter on step 2');
      await tabTo(host, /^outline: button "Step 2, /, true);
      await key(host, 'Escape', { outline: 'strip', focus: /^outline: button#map-btn/ }, 'Esc: the names away');

      // Ask: its list opens with the keyboard on the first question, and Esc closes it, back on Ask.
      await tabTo(host, /^bar: button#ask-btn/, true);
      await key(host, 'Enter', { ask: true, focus: /^ask list: button/ }, 'Enter on Ask');
      await key(host, 'Escape', { ask: false, focus: /^bar: button#ask-btn/ }, 'Esc in Ask’s list');

      // The settings: open, into Show, the arrows look without asking for full screen, Enter on a choice does nothing
      // more, and Esc closes them, back on Settings.
      await tabTo(host, /^bar: button#settings-btn/);
      await key(host, 'Enter', { settings: true, focus: 'settings: h2#settings-h "Settings"' }, 'Enter on Settings');
      await key(host, 'Tab', { focus: 'settings: input (view=steps checked)' }, 'Tab into Show');
      if (!full) {
        await key(host, 'ArrowDown', { focus: 'settings: input (view=whole)' }, 'ArrowDown in Show');
        await key(host, 'ArrowUp', { focus: 'settings: input (view=steps checked)' }, 'ArrowUp in Show');
      }
      await key(host, 'Enter', {}, 'Enter on a picked choice');
      await key(host, 'Escape', { settings: false, focus: /^bar: button#settings-btn/ }, 'Esc: the settings close');
      if (full) {
        // Nothing open: Esc from the card goes back to the chat.
        await tabTo(host, /^step-[\w-]+: /);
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
