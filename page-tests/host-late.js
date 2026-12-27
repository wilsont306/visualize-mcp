// What comes after the student has gone on: the camera's permission, Python, an answer from the chat, a clip loaded in place
// of the one being tracked, the drawing a browser took away. It meets the page as it is then, not as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, openHost, show, now, press, primary, label, at, steady, claude, goTo, until, blockOf, toStep, loadClip, trackHands } from './harness.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} }, openLinks: {} };
const CHAT = claude('light', { plain: true });
const FULL = { ...CHAT, displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const note = (n) => ({ type: 'note', id: `n${n}`, title: `Note ${n}`, text: 'A short note.', sources: [1] });
const problem = { type: 'practice', id: 'sums', title: 'Sums', sources: [1], problems: [{ kind: 'number', q: 'What is 3 + 4?', answer: 7, solution: ['3 + 4 = 7.'] }] };
async function open(blocks, { context = FULL, example = 'quicksort', before = null, ...rest } = {}) {
  const host = await openHost(CAPS, context, { width: 717, ...rest });
  await before?.(host);
  await show(host, { example, lesson: { ...(blocks ? { blocks } : {}), keyPoints: undefined, image: undefined, pace: 'steps' } });
  await press(host.frame);
  return host;
}
const startOver = async (frame) => {
  await frame.locator('#settings-btn').click();
  await frame.getByRole('button', { name: 'Start over', exact: true }).click();
  await frame.getByRole('button', { name: 'Clear and start again' }).click();
};
// All that was said aloud from here on, in __said.
const listen = (frame) => frame.evaluate(() => {
  globalThis.__said = [];
  new MutationObserver(([{ target }]) => target.textContent && globalThis.__said.push(target.textContent)).observe(document.getElementById('announce'), { childList: true });
});
const heard = (frame) => frame.evaluate(() => globalThis.__said.join(' | '));

// ---- The camera ------------------------------------------------------------------------------------------------------
// A camera that is a drawing, and a browser that asks until the test allows it (__allow).
const camera = (frame) => frame.evaluate(() => {
  const yes = { allowsFeature: () => true };
  for (const name of ['permissionsPolicy', 'featurePolicy']) Object.defineProperty(document, name, { value: yes });
  const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
  const g = canvas.getContext('2d');
  setInterval(() => g.fillRect(Math.random() * 160, 0, 9, 120), 30);
  globalThis.__tracks = [];
  navigator.mediaDevices.getUserMedia = async () => {
    await new Promise((allow) => (globalThis.__allow = allow));
    const stream = canvas.captureStream(30);
    globalThis.__tracks.push(...stream.getTracks());
    return stream;
  };
});
const live = (frame) => frame.evaluate(() => globalThis.__tracks.filter((t) => t.readyState === 'live').length);
const LEAVES = {
  'the next step': (frame) => frame.locator('body').press('Alt+ArrowRight'),
  Settings: (frame) => frame.locator('#settings-btn').click(),
  'Start over': startOver,
};
const filmed = () => [blockOf('balisong-y2k', 'footage'), note(1)];
for (const [name, leave] of Object.entries(LEAVES)) {
  test(`the camera allowed after ${name} films nothing, and one that films stops with it`, async () => {
    const { frame } = await open(filmed(), { example: 'balisong-y2k', before: ({ frame: f }) => camera(f) });
    assert.equal(await label(frame), 'Film my try');
    await press(frame);
    await until(() => frame.evaluate(() => typeof __allow), (t) => t === 'function', 'the browser to ask');
    await frame.evaluate(() => document.activeElement?.blur());
    await leave(frame);
    await frame.evaluate(() => __allow());
    await wait(300);
    assert.deepEqual([await frame.evaluate(() => __tracks.length), await live(frame)], [1, 0], 'allowed too late');
    assert.equal(await frame.locator('video').count(), 0);

    if (name === 'Settings') await frame.locator('#settings-btn').click();
    else if (name === 'Start over') await press(frame);
    else await frame.locator('body').press('Alt+ArrowLeft');
    await until(() => label(frame), (t) => t === 'Film my try', 'the way to film again');
    await frame.evaluate(() => delete globalThis.__allow);
    await press(frame);
    await until(() => frame.evaluate(() => typeof globalThis.__allow), (t) => t === 'function', 'the browser to ask again');
    await frame.evaluate(() => __allow());
    await until(() => label(frame), (t) => t === 'Stop filming', 'filming to start');
    assert.equal(await live(frame), 1);
    await wait(500);
    await frame.evaluate(() => document.activeElement?.blur());
    await leave(frame);
    await until(() => live(frame), (n) => n === 0, 'the camera to stop');
    if (name === 'the next step') {
      await frame.locator('body').press('Alt+ArrowLeft');
      await until(() => now(frame).locator('.count').first().textContent(), (t) => /^Your recording is \d/.test(t), 'what was filmed until then');
    }
  });
}

test('in the whole lesson the camera stops as its card is scrolled away', async () => {
  const { frame } = await open([...filmed(), ...Array.from({ length: 12 }, (_, i) => note(i + 2))], { example: 'balisong-y2k', before: ({ frame: f }) => camera(f) });
  await frame.locator('#settings-btn').click();
  await frame.locator('input[name="view"][value="whole"]').check({ force: true });
  await frame.locator('#settings-btn').click();
  const card = frame.locator('.step', { has: frame.locator('.refs') });
  await card.getByRole('button', { name: 'Film my try' }).click();
  await until(() => frame.evaluate(() => typeof globalThis.__allow), (t) => t === 'function', 'the browser to ask');
  await frame.evaluate(() => __allow());
  await until(() => live(frame), (n) => n === 1, 'filming to start');
  await wait(500);
  assert.equal(await live(frame), 1, 'it goes on while the card is in view');
  await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await until(() => live(frame), (n) => n === 0, 'the camera to stop');
});

test('filming ends by itself after three minutes', async () => {
  const { tab, frame } = await open(filmed(), { example: 'balisong-y2k', before: async ({ tab: t, frame: f }) => { await t.clock.install(); await camera(f); } });
  await press(frame);
  await until(() => frame.evaluate(() => typeof globalThis.__allow), (t) => t === 'function', 'the browser to ask');
  await frame.evaluate(() => __allow());
  await until(() => label(frame), (t) => t === 'Stop filming', 'filming to start');
  await tab.clock.fastForward(170000);
  assert.equal(await live(frame), 1);
  await tab.clock.fastForward(12000);
  await until(() => live(frame), (n) => n === 0, 'the camera to stop');
});

// ---- Comparing -------------------------------------------------------------------------------------------------------
test('another clip loaded while two are compared ends that, says why, and the comparison can start again', async () => {
  const host = await open(filmed(), { example: 'balisong-y2k', before: ({ tab }) => trackHands(tab) });
  const { frame } = host;
  await loadClip(host);
  await now(frame).locator('.pro-compare summary').click();
  await loadClip(host, 'Load the pro clip');
  await frame.evaluate(() => {
    // Seeking takes its time, as in a long clip.
    const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { ...time, set(t) { setTimeout(() => time.set.call(this, t), 150); } });
  });
  const compare = now(frame).getByRole('button', { name: 'Track and compare' });
  const report = () => now(frame).locator('.report').innerText();
  for (const [which, doing] of [['Load the pro clip', 'Tracking the pro clip…'], ['Load my clip', 'Tracking your clip…']]) {
    await compare.click();
    await until(report, (t) => t.includes(doing), doing, 20000);
    await loadClip(host, which);
    await until(report, (t) => t.includes('a clip was changed'), 'the line that says why');
    assert.equal(await now(frame).locator('.pro-compare progress').isVisible(), false);
    assert.equal(await compare.getAttribute('aria-disabled'), null);
  }
  await compare.click();
  await until(report, (t) => /^\d+% match/.test(t), 'the comparison', 30000);
});

// ---- Python ----------------------------------------------------------------------------------------------------------
// A stand-in for Python that comes, or fails to, when the test says so. Each load asks for /<n> and waits for the answer.
const python = (tab) => {
  const loads = [];
  const headers = { 'access-control-allow-origin': '*' };
  return tab.context().route(/cdn\.jsdelivr\.net\/npm\/pyodide@/, async (route) => {
    let answer;
    const said = new Promise((done) => (answer = done));
    loads.push(answer);
    if (!(await said)) return route.fulfill({ status: 503, headers, body: '' }).catch(() => {});
    await route.fulfill({ headers, contentType: 'text/javascript', body: `export const loadPyodide = async () => {
      let print = () => {};
      return { setStdin() {}, setStdout: ({ batched }) => (print = batched), setStderr() {}, runPython: () => () => {}, runPythonAsync: async (code) => { if (code) print('6'); }, globals: { get: () => () => ({ destroy() {} }) } };
    };` }).catch(() => {});
  }).then(() => loads);
};
const predict = (id) => ({ type: 'code', id, title: `Code ${id}`, sources: [1], language: 'python', task: 'predict', prompt: 'What does it print?', code: 'print(2 * 3)', notes: [{ line: 1, text: 'Two threes.' }] });
const guess = async (frame, text) => {
  await now(frame).locator('.code-guess').fill(text);
  await press(frame);
};

test('a run that waits for Python ends with the load: the button in its place works at once, and the words go when Python comes', async () => {
  let loads;
  const { frame, seen } = await open([predict('one'), predict('two'), note(1)], { before: async ({ tab }) => (loads = await python(tab)) });
  await until(() => loads.length, Boolean, 'Python to be asked for');
  await guess(frame, '6');
  await goTo(frame, 'two');
  await guess(frame, '5');
  await toStep(frame, 1);
  loads[0](false);
  await until(() => label(frame), (t) => t === 'Check without running', 'what to do instead');
  assert.equal(await primary(frame).getAttribute('aria-busy'), null, 'the button is free');
  await wait(300);
  assert.equal(loads.length, 1, 'no second load of its own');
  await goTo(frame, 'two');
  await now(frame).getByRole('button', { name: 'Try again' }).click();
  await until(() => loads.length, (n) => n === 2, 'the second load');
  loads[1](true);
  await until(() => now(frame).locator('.status').textContent(), (t) => !t, 'Python to be there');
  await toStep(frame, 1);
  assert.equal(await now(frame).getByText('Python didn’t load').or(now(frame).locator('.py-down:visible')).count(), 0, 'nothing says it did not load');
  await press(frame);
  await until(() => now(frame).locator('.comment .band-h').allTextContents(), ([t]) => t === 'Correct', 'the answer');
  assert.deepEqual(seen.messages, []);
});

test('a run that ends after the student has gone on is said when they are back, and not at all once they started over', async () => {
  let loads;
  const { frame } = await open([predict('one'), problem, note(1)], { before: async ({ tab }) => (loads = await python(tab)) });
  await until(() => loads.length, Boolean, 'Python to be asked for');
  await guess(frame, '99');
  await goTo(frame, 'sums');
  await until(() => frame.locator('#announce').textContent(), (t) => /Sums/.test(t), 'the step to be named');
  await listen(frame);
  await now(frame).locator('.answer').click();
  loads[0](true);
  await until(() => frame.locator('#step-one .comment').count(), Boolean, 'the verdict');
  await wait(200);
  assert.equal(await heard(frame), '');
  await toStep(frame, 1);
  await until(() => heard(frame), (t) => /Not quite\. You\. 99\. Python\. 6\./.test(t), 'the verdict, in words');

  // Started over while it runs.
  const again = await open([predict('one'), note(1)], { before: async ({ tab }) => (loads = await python(tab)) });
  await until(() => loads.length, Boolean, 'Python to be asked for');
  await guess(again.frame, '99');
  await startOver(again.frame);
  loads[0](true);
  await wait(500);
  await press(again.frame);
  assert.equal(await now(again.frame).locator('.comment:visible').count(), 0);
  await guess(again.frame, '6');
  await until(() => now(again.frame).locator('.comment .band-h').allTextContents(), ([t]) => t === 'Correct', 'the answer');
  await goTo(again.frame, 'recap');
  assert.doesNotMatch(await now(again.frame).innerText(), /99/);
});

// ---- The chat --------------------------------------------------------------------------------------------------------
test('a refusal that comes late leaves the keyboard with what the student types, and Ask says a message is on its way', async () => {
  const { tab, frame, bridge } = await open([note(1), problem]);
  let refuse;
  bridge.onmessage = undefined;
  bridge.onmessage = () => new Promise((done) => (refuse = () => done({ isError: true })));
  await frame.locator('#ask-btn').click();
  await now(frame).locator('.ask-list .btn-row').first().click();
  await until(() => refuse, Boolean, 'the message');
  await goTo(frame, 'sums');
  await frame.locator('#ask-btn').click();
  await until(() => frame.locator('#tutor-note').innerText(), (t) => /still on its way/.test(t), 'why Ask does nothing');
  await now(frame).locator('.answer').click();
  await tab.keyboard.type('12');
  refuse();
  await until(() => frame.locator('#copy').isVisible(), Boolean, 'the text to copy');
  await tab.keyboard.type('34');
  assert.equal(await now(frame).locator('.answer').inputValue(), '1234');
  assert.match(await frame.locator('#tutor-note').innerText(), /copy it from here/);
  // Where the keyboard is still where Ask left it, the box takes it.
  await frame.locator('#ask-btn').click();
  await now(frame).locator('.ask-list .btn-row').first().click();
  await wait(200);
  refuse();
  await until(() => frame.evaluate(() => document.activeElement.id), (id) => id === 'copy-text', 'the keyboard on the text to copy');
});

test('a message refused after the lesson was started over is still there to copy', async () => {
  const { frame, bridge, seen } = await open([note(1), note(2)]);
  let refuse;
  bridge.onmessage = undefined;
  bridge.onmessage = () => new Promise((done) => (refuse = () => done({ isError: true })));
  await frame.locator('#ask-btn').click();
  await now(frame).locator('.ask-list .btn-row').first().click();
  await until(() => refuse, Boolean, 'the message');
  await startOver(frame);
  refuse();
  await until(() => frame.locator('#copy').isVisible(), Boolean, 'the text to copy');
  assert.deepEqual(seen.errors, []);
});

// ---- Presses ---------------------------------------------------------------------------------------------------------
test('on a phone in full screen a double tap goes one step on, at any pace of one', async () => {
  for (const height of [660, 780]) {
    const { tab, frame, setContext } = await open([1, 2, 3, 4, 5].map(note), { width: 390, touch: true, context: { ...FULL, platform: 'mobile' } });
    await tab.setViewportSize({ width: 390, height });
    setContext({});
    await steady(frame);
    for (const [k, apart] of [110, 200, 300].entries()) {
      assert.equal(await at(frame), `step-n${k + 1}`);
      const { x, y, width, height: tall } = await primary(frame).boundingBox();
      await wait(500);
      await frame.evaluate((ms) => {
        // The second tap comes so many ms after the first, by the page's own clock.
        document.addEventListener('click', (e) => {
          const { clientX, clientY } = e;
          setTimeout(() => document.elementFromPoint(clientX, clientY).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY })), ms);
        }, { once: true, capture: true });
      }, apart);
      await tab.mouse.click(x + width / 2, y + tall / 2);
      await wait(700);
      await steady(frame);
      assert.equal(await at(frame), `step-n${k + 2}`, `${height} high, ${apart} ms apart`);
    }
  }
});

test('on a phone the second tap of two goes no further where the Next line comes up under it', async () => {
  let there = 0;
  for (const [example, height, wide] of [['python-basics', 660, 390], ['python-basics', 844, 412], ['quicksort', 660, 390]]) {
    const { tab, frame, setContext } = await open(null, { example, width: wide, touch: true, context: { ...FULL, platform: 'mobile' }, before: ({ tab: t }) => t.context().route(/cdn\.jsdelivr\.net/, (route) => route.abort()) });
    await tab.setViewportSize({ width: wide, height });
    setContext({});
    await steady(frame);
    const first = await at(frame);
    const { x, y, width, height: tall } = await primary(frame).boundingBox();
    await wait(500);
    await frame.evaluate(() => {
      document.addEventListener('click', ({ clientX, clientY }) => setTimeout(() => {
        const under = document.elementFromPoint(clientX, clientY);
        globalThis.__under = under.closest('#next') ? 'next' : '';
        under.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY }));
      }, 130), { once: true, capture: true });
    });
    await tab.mouse.click(x + width / 2, y + tall / 2);
    await wait(700);
    there += (await frame.evaluate(() => globalThis.__under)) === 'next';
    const then = await at(frame);
    assert.notEqual(then, first, 'the first tap counts');
    assert.equal(await frame.locator('#map-list [data-step]').evaluateAll((rows, id) => rows.findIndex((r) => `step-${r.dataset.step}` === id), then) - (await frame.locator('#map-list [data-step]').evaluateAll((rows, id) => rows.findIndex((r) => `step-${r.dataset.step}` === id), first)), 1, `${example} at ${height}: one step on`);
  }
  assert.ok(there, 'the Next line was under one of them');
});

test('a press beside the opened names only closes them; beside names that came by themselves it counts', async () => {
  const quiz = { type: 'quiz', id: 'pick', title: 'Which one', sources: [1], questions: [{ kind: 'choice', q: 'Which one is it?', options: ['This', 'That', 'Those', 'None'], answer: 0, why: [null, 'No.', 'No.', 'No.'], because: 'It is this one.' }] };
  const { tab, frame } = await open([quiz, note(1)]);
  const picked = () => now(frame).locator('.opt input:checked').count();
  const out = () => frame.locator('#map-btn').getAttribute('aria-expanded');
  const beside = async (n) => {
    const { x, y, width, height } = await now(frame).locator('.opt').nth(n).boundingBox();
    await tab.mouse.click(x + width - 20, y + height / 2);
  };
  await frame.locator('#map-btn').click();
  assert.equal(await out(), 'true');
  await beside(2);
  assert.deepEqual([await out(), await picked()], ['false', 0]);
  await beside(2);
  assert.equal(await picked(), 1, 'the next press counts');
  const rail = await frame.locator('#ol-box .chip:visible').first().boundingBox();
  await tab.mouse.move(rail.x + 10, rail.y + 10);
  await tab.mouse.move(rail.x + 12, rail.y + 12);
  await until(out, (t) => t === 'true', 'the names to come');
  await beside(1);
  assert.equal(await now(frame).locator('.opt').nth(1).locator('input').isChecked(), true);
});

// ---- The 3D models ---------------------------------------------------------------------------------------------------
const PARTS = ['back plate', 'left arm', 'right arm', 'long shaft', 'top brush', 'bottom brush', 'north side magnet', 'south side magnet', 'copper winding', 'terminal screw', 'steel spring'];
const crowd = (id = 'crowd') => ({
  type: 'rig', id, title: 'Many parts', sources: [1],
  parts: PARTS.map((name, i) => ({ id: name.replaceAll(' ', '-'), ...(i ? { parent: 'back-plate' } : {}), shape: 'box', size: [0.5, 0.5, 0.5], at: i ? [(i % 4) * 0.7, Math.floor(i / 4) * 0.7, (i % 3) * 0.4] : [0, 0, 0], ...(i ? { axis: 'z' } : {}), tone: ['metal', 'accent', 'ink'][i % 3] })),
  keyframes: [{ t: 0, caption: 'The left arm turns.' }, { t: 4, caption: 'The arms stay.', joints: { 'left-arm': 60 } }],
});
const lightOf = (frame) => now(frame).locator('canvas').screenshot();

test('a 3D model whose drawing the browser took away and gave back is drawn again, and sharp after a zoom', async () => {
  const { frame, tab } = await open([crowd(), note(1)]);
  await steady(frame);
  const before = await lightOf(frame);
  const after = await now(frame).locator('canvas').evaluate(async (canvas) => {
    const lost = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const heard = (name) => new Promise((done) => canvas.addEventListener(name, done, { once: true }));
    let gone = heard('webglcontextlost');
    lost.loseContext();
    await gone;
    await new Promise((done) => setTimeout(done, 50));
    gone = heard('webglcontextrestored');
    lost.restoreContext();
    await gone;
    await new Promise((done) => setTimeout(done, 100));
  }).then(() => lightOf(frame));
  assert.ok(Math.abs(after.length - before.length) < before.length * 0.05, `the same picture: ${before.length} and ${after.length} bytes`);
  const dots = () => now(frame).locator('canvas').evaluate((canvas) => canvas.width / canvas.clientWidth);
  assert.equal(Math.round(await dots()), 1);
  await frame.evaluate(() => { Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true }); dispatchEvent(new Event('resize')); });
  assert.equal(Math.round(await dots()), 2);
  await tab.close();
});

test('on a phone the names the caption speaks of stay on a model whose key has all of them', async () => {
  const { frame } = await open([crowd(), note(1)], { width: 340, touch: true, context: { ...CHAT, platform: 'mobile' } });
  await steady(frame);
  const names = () => now(frame).locator('.rig-name').evaluateAll((all) => all.filter((n) => n.style.visibility !== 'hidden').map((n) => n.textContent));
  const inKey = await now(frame).locator('.rig-key li:not([hidden])').allTextContents();
  assert.equal(inKey.length, PARTS.length, `the key has all: ${inKey}`);
  if (process.env.SHOTS_RIG) await now(frame).screenshot({ path: `${process.env.SHOTS_RIG}/names.png` });
  const shown = await names();
  assert.ok(shown.includes('left arm') && shown.every((n) => ['left arm'].includes(n)), String(shown));
  await now(frame).getByRole('button', { name: 'Next pose' }).click();
  const then = await names();
  assert.ok(then.length && then.every((n) => / arm$/.test(n)), String(then));
});

test('a model beside steps stops as its step is left', async () => {
  const items = [{ text: 'Start.', rig: 'crowd', t: 0 }, { text: 'Turn.', rig: 'crowd', t: 4 }];
  const { frame } = await open([{ type: 'steps', id: 'how', title: 'How', sources: [1], items }, note(1), crowd()]);
  await now(frame).getByRole('button', { name: /^Play/ }).click();
  const playing = () => frame.locator('#step-how .rig-stage').getAttribute('data-playing');
  assert.equal(await playing(), 'true');
  await frame.locator('#settings-btn').click();
  assert.equal(await playing(), 'false');
});
