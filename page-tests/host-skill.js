// npm run test:host (this file: node --test page-tests/host-skill.js)
//
// Skill lessons: the steps card walks the move one step at a time with the 3D model beside it, "Try it" counts the
// student's tries against a target, the footage card starts with what to look for, and a block that can't be drawn
// (no WebGL, or one that throws) leaves a note and the lesson goes on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost, until, now, press, opened, at, PIXEL } from './harness.js';

useHost();

const CAPS = { openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } };
const balisong = () => results['balisong-y2k'];

// Presses the open step's primary until the step with this id is open, failing if a press leaves the page where it was.
async function walkTo(frame, id) {
  for (let n = 0; n < 12; n++) {
    const here = await at(frame);
    if (here === `step-${id}`) return;
    await press(frame);
    await until(() => at(frame), (x) => x !== here, `a press to move on from ${here}`, 3000);
  }
  throw new Error(`never reached step-${id}`);
}

// A Commons photo as teach sends it; the image host is answered with a small picture.
const photoOf = (alt) => ({ file: `${alt}.jpg`, src: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(alt)}.jpg/960px-x.jpg`, page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(alt)}.jpg`, width: 960, height: 640, author: 'Jane Doe', license: 'CC BY-SA 4.0', alt, caption: null });
const withMedia = (result, media) => ({ ...result, structuredContent: { ...result.structuredContent, media } });
// The open step's list of steps: which is in play, and what each shows.
const items = (frame) =>
  now(frame)
    .locator('.step-list > li')
    .evaluateAll((lis) =>
      lis.map((li) => ({
        current: li.querySelector('button')?.getAttribute('aria-current') === 'step',
        extras: li.querySelector('.step-extra') && !li.querySelector('.step-extra').hidden ? li.querySelector('.step-extra').innerText : '',
        photo: [...li.querySelectorAll('figure.photo img')].filter((i) => i.offsetParent && i.complete && i.naturalWidth).map((i) => i.alt),
      })),
    );
const label = async (frame) => (await now(frame).locator('[data-primary] .go-label').textContent()).trim();

test('the steps card walks the steps with its one button, and each step shows its photo, tip, mistake and why', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    const { args, result } = balisong();
    const how = result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(withMedia(result, { [`${how.id}:0`]: photoOf('A closed trainer in the hand'), [`${how.id}:2`]: photoOf('The handle round the thumb') }));
    await opened(frame);
    await walkTo(frame, how.id);
    // One way forward: no second row of Back and Next under the list, and no second "Step 1 of 4".
    assert.equal(await now(frame).locator('.inline-acts').count(), 0);
    assert.doesNotMatch(await now(frame).textContent(), /Next step|Step \d of \d/);
    const n = how.items.length;
    for (let i = 0; i < n; i++) {
      const shown = await until(() => items(frame), (list) => list[i].current && list[i].photo.length === (i === 0 || i === 2 ? 1 : 0), `step ${i + 1} in play, with its photo`);
      const item = how.items[i];
      for (const [field, word] of [['tip', 'Tip'], ['mistake', 'Common mistake'], ['why', 'Why']]) {
        if (item[field]) assert.ok(shown[i].extras.includes(`${word}: ${item[field]}`), `step ${i + 1}'s ${field} shows: ${shown[i].extras}`);
      }
      assert.ok(shown.every((s, k) => k === i || (!s.extras && !s.photo.length)), 'only the step in play opens');
      assert.match(await now(frame).locator('.acts').textContent(), new RegExp(`${i + 1} of ${n}`));
      assert.equal(await label(frame), i < n - 1 ? 'Next' : 'Continue');
      // Previous goes back a step, from the second one on.
      assert.equal(await now(frame).getByRole('button', { name: 'Previous', exact: true }).count(), i > 0 ? 1 : 0);
      if (i === 1) {
        await now(frame).getByRole('button', { name: 'Previous', exact: true }).click();
        await until(() => items(frame), (list) => list[0].current, 'Previous to go back');
        await press(frame);
      }
      if (i < n - 1) await press(frame);
    }
    // Tapping a step still goes straight to it.
    await now(frame).locator('.step-list button').first().click();
    assert.equal((await items(frame))[0].current, true);
    assert.equal(await label(frame), 'Next');
    await until(() => seen.context, (c) => c.some((t) => /"type":"steps","step":1,"of":4/.test(t)), 'the step in play, for the tutor');
    for (let i = 0; i < n - 1; i++) await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-you-vs-pro', 'Continue on the last step moves on');
    assert.match(await frame.locator(`#step-${how.id} .trail-line`).textContent(), /all 4 seen/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// In the frame: canvases give no WebGL context, as on a machine with no GPU or with WebGL blocked.
const noWebGL = (frame) =>
  frame.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/i.test(type) ? null : get.call(this, type, ...rest);
    };
  });

test('without WebGL the rig shows its poses as a numbered list, and Continue moves on', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    await noWebGL(frame);
    const { args, result } = balisong();
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, 'move');
    const rig = result.structuredContent.lesson.blocks.find((b) => b.id === 'move');
    assert.match(await now(frame).textContent(), /can’t draw the 3D model/);
    assert.deepEqual(await now(frame).locator('ol.rig-poses li').allTextContents(), rig.keyframes.map((k) => k.caption));
    assert.equal(await now(frame).locator('canvas').count(), 0, 'no blank canvas');
    await press(frame);
    assert.equal(await at(frame), 'step-how', 'Continue moves on');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a block that throws while it is drawn leaves a note, the lesson goes on, and the whole view shows every step', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    // The 3D scene fails to build: a fault in the block's own code, not a missing WebGL.
    await frame.evaluate(() => {
      THREE.Scene = function () {
        throw new Error('test: the scene could not be built');
      };
    });
    const { args, result } = balisong();
    const blocks = result.structuredContent.lesson.blocks;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, 'move');
    assert.match(await now(frame).locator('.left-out').textContent(), /couldn’t be shown on this page\. Ask the tutor about it\./);
    assert.match(await now(frame).locator('h2').textContent(), /The rollover, slowly/, 'the heading says what is missing');
    await press(frame);
    assert.equal(await at(frame), 'step-how', 'Continue moves on');
    // The model hears what could not be shown, and why, to teach it in the chat.
    const told = await until(() => seen.context, (c) => c.some((t) => /"leftOut"/.test(t)), 'what was left out, in the context');
    assert.match(told.findLast((t) => /"leftOut"/.test(t)), /block \\"move\\" \(rig\): couldn’t be shown on this page: test: the scene could not be built/);
    // The whole lesson at once: every step is there, down to the recap.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
    assert.equal(await frame.locator('.step[data-state="now"]').count(), blocks.length + 2);
    assert.ok(await frame.locator('#step-recap').isVisible(), 'the recap shows');
    assert.ok(seen.errors.length > 0 && seen.errors.every((e) => /test: the scene could not be built/.test(e)), seen.errors.join('\n'));
  } finally {
    await tab.close();
  }
});
