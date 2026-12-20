// npm run test:host (with the other page-tests/host*.js files)
//
// The lesson fits where Claude shows it. Inline, the frame is as tall as the step, so it shrinks after a tall one; a
// step taller than the chat lets a view be says so at its top, with one button to full screen; the opening card offers
// full screen too; the host's safe-area insets pad the page; on a phone the title gives way to the step; inline
// settings leave out what does nothing there; and the step bar's buttons are big enough to tap.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, primary, press, opened, shoot, at, client } from './harness.js';

useHost();

const FULL = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };

// The page as shown: the bottom of its last visible part, plus the column's padding below it.
const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
// Waits until the height the page last asked the host for matches what it shows.
const fitted = (frame, seen) =>
  until(async () => ({ asked: seen.sizes.at(-1), shows: await content(frame) }), ({ asked, shows }) => Math.abs(asked - shows) <= 4, 'the page to ask for its height');
const frameHeight = async (tab) => (await tab.locator('#f').boundingBox()).height;
const teach = async (bridge, name) => {
  await bridge.sendToolInput({ arguments: results[name].args });
  await bridge.sendToolResult(results[name].result);
};

test('inline, the frame is as tall as the step: it shrinks after a tall step, and fullscreen still fills the frame', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, FULL);
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-run');
    const tall = await fitted(frame, seen);
    await press(frame);
    assert.equal(await at(frame), 'step-vs');
    const short = await fitted(frame, seen);
    assert.ok(short.asked < tall.asked - 200, `after the algorithm (${tall.asked}px) the page asks for less (${short.asked}px)`);
    await until(() => frameHeight(tab), (h) => Math.abs(h - short.asked) <= 1, 'the frame to shrink');
    await shoot(tab, frame, 'fit-shrink');

    // Fullscreen fills the frame; back in the chat, the frame fits the step again.
    await frame.locator('#full-btn').click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    await until(() => frameHeight(tab), (h) => h === tab.viewportSize().height, 'the frame to fill the tab');
    const full = await frame.evaluate(() => ({ view: innerHeight, page: document.documentElement.getBoundingClientRect().height, column: document.getElementById('nb').getBoundingClientRect().height }));
    assert.ok(full.column >= full.view && full.page >= full.view, `fullscreen fills the frame: ${JSON.stringify(full)}`);
    await frame.locator('#full-btn').click();
    await until(() => seen.modes, (m) => m.length === 2, 'the request to go back');
    const back = await fitted(frame, seen);
    assert.ok(Math.abs(back.asked - short.asked) <= 4, `back in the chat the page asks for the step again (${back.asked}px, was ${short.asked}px)`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
