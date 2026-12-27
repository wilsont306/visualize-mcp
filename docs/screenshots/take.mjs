// Takes the two pictures of FEATURES.md that no page test takes, in the stand-in chat of the page tests.
//   SHOTS=<a folder of your own> node --test docs/screenshots/take.mjs
// model-hand.png is step 2 of the website's lesson on the motor. heart-change.png is the ready-made heart as it grows out of its page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { useHost, results, openHost, opened, until, now, primary, goTo, press, shoot, saveSheet, SHOTS } from '../../page-tests/harness.js';

assert.ok(SHOTS, 'SHOTS names no folder for the pictures');
useHost(['quicksort']);

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');

// Shows what teach would hand the page: its lesson, the research that lesson names, and no photos.
async function lessonIn({ lesson, brief }, { width, moves = false }, use) {
  const { tab, frame, bridge, seen } = await openHost({ serverResources: {} }, undefined, { width });
  try {
    if (moves) await tab.emulateMedia({ reducedMotion: 'no-preference' });
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: { ...args, lesson } });
    await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, brief, lesson, media: {} } });
    await opened(frame);
    await use({ tab, frame, seen });
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
}

test('real parts, their names, a push and a current: the hand rule in the lesson on the motor', { timeout: 120000 }, async () => {
  const words = await read('site/lessons/motor-words.js');
  const given = JSON.parse(words.slice(words.indexOf('{'), words.lastIndexOf('}') + 1));
  await lessonIn(given, { width: 760 }, async ({ tab, frame }) => {
    await press(frame); // the first press gives the page the keyboard
    await goTo(frame, 'hand');
    await now(frame).getByRole('button', { name: 'Next pose' }).click();
    await now(frame).getByText('Pose 2 of').waitFor();
    await tab.mouse.move(0, 0);
    await tab.waitForTimeout(3000); // the names have found their places
    await shoot(tab, frame, 'model-hand');
  });
});

test('a page of a textbook, the same in 3D, and what a step does there: the heart', { timeout: 300000 }, async () => {
  const picture = JSON.parse(await read('src/pictures/heart.json'));
  const lesson = { ...results.quicksort.args.lesson, blocks: [{ id: 'heart', type: 'scene', title: 'One heartbeat', picture, sources: [1] }] };
  const { brief } = results.quicksort.result.structuredContent;
  await lessonIn({ lesson, brief }, { width: 717, moves: true }, async ({ tab, frame, seen }) => {
    await press(frame);
    await until(() => seen.read.length, Boolean, 'the page to ask for the model');
    await tab.waitForTimeout(4000); // it is unpacked, and drawn once out of sight
    const sheet = [];
    const keep = async (name) => sheet.push([{ name, png: await now(frame).locator('.solid').screenshot({ animations: 'allow' }) }]);
    await now(frame).locator('.opt').nth(picture.guess.answer).click();
    await tab.mouse.move(0, 0);
    // From here on the page's time stands still, and goes on when it is told to.
    await tab.clock.install();
    await tab.clock.pauseAt(Date.now() + 60000);
    const settle = () => until(async () => {
      await tab.clock.runFor(1000);
      return primary(frame).getAttribute('aria-busy');
    }, (busy) => busy === null, 'the picture to be at rest', 60000);
    await keep('The page');
    await press(frame);
    await tab.clock.runFor(800);
    await keep('On the way to 3D');
    await settle();
    await keep('In 3D');
    for (let step = 1; step <= 2; step++) {
      await press(frame);
      await settle();
    }
    await keep('Two steps later');
    await saveSheet('heart-change', sheet, 717);
  });
});
