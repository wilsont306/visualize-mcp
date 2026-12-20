// npm run test:host (this file: node --test page-tests/host-skill.js)
//
// Skill lessons: the steps card walks the move one step at a time with the 3D model beside it, "Try it" counts the
// student's tries against a target, the footage card starts with what to look for, and a block that can't be drawn
// (no WebGL, or one that throws) leaves a note and the lesson goes on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost, until, now, press, opened, at } from './harness.js';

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
