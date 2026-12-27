// npm run test:host (this file: node --test page-tests/host-skill.js)
//
// Skill lessons: the steps card walks the move one step at a time with the 3D model beside it, "Try it" counts the
// student's tries against a target, the footage card starts with what to look for, and a block that can't be drawn
// (no WebGL, or one that throws) leaves a note and the lesson goes on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost, until, now, primary, press, onward, opened, at, shoot, client, rowOf, went, nextLine, loadClip, PIXEL } from './harness.js';

useHost();

const CAPS = { openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } };
const balisong = () => results['balisong-y2k'];

// Presses the open step's primary until the step with this id is open, failing if a press leaves the page where it was
// (a press may open the next step, or walk a steps card to its next step). Try it, at the end of a steps card, is
// skipped, which moves on, and a move to watch is left for the next step.
async function walkTo(frame, id) {
  const where = () => frame.evaluate(() => {
    const step = document.querySelector('.step[data-state="now"]');
    const current = [...step.querySelectorAll('.step-list button')].findIndex((b) => b.getAttribute('aria-current') === 'step');
    return `${step.id} ${current} ${step.querySelector('[data-primary]')?.textContent}`;
  });
  for (let n = 0; n < 30; n++) {
    if ((await at(frame)) === `step-${id}`) return;
    if (await now(frame).locator('.try-it:not([hidden])').count()) {
      await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
      continue;
    }
    const here = await where();
    await ((await label(frame)) === 'Play' ? onward(frame) : press(frame));
    await until(where, (x) => x !== here, `a press to move on from ${here}`, 3000);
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
const focused = (loc) => loc.evaluate((x) => x === document.activeElement);

test('the steps card walks the steps with its one button, and each step shows its photo, tip, mistake and why', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    // The steps alone, as in a lesson that has no Try it: the last step's Continue moves on.
    const { args, result } = await withTries(undefined);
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
    assert.equal(await went(frame, `step-${how.id}`), 'all 4 seen');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The balisong lesson with Try it on its steps, taught by the server (which checks the field strictly).
async function withTries(tries) {
  const { args } = balisong();
  const lesson = structuredClone(args.lesson);
  lesson.blocks.find((b) => b.type === 'steps').tries = tries;
  const taught = await client.callTool({ name: 'teach', arguments: { research: args.research, lesson } });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  return { args: { ...args, lesson }, result: taught };
}
const band = (frame) => now(frame).locator('.band');

test('Try it: the student counts how many tries worked, against the target, goes over the step that went wrong, and the recap shows it', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    const tries = { count: 10, target: 8, what: 'The handle lands back in your grip, fingers clear.' };
    const { args, result } = await withTries(tries);
    const how = result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, how.id);
    // The walk ends with Try it: the last step's button says where it goes.
    for (let i = 0; i < how.items.length - 1; i++) await press(frame);
    assert.equal(await label(frame), 'Try it');
    await press(frame);
    const box = now(frame).locator('.try-it');
    assert.ok(await box.isVisible());
    assert.match(await box.textContent(), /Do it 10 times, start to finish\./);
    assert.match(await box.textContent(), /This is a try that worked\. The handle lands back in your grip, fingers clear\./);
    assert.match(await box.textContent(), /Your target is 8 of 10/);
    assert.equal((await items(frame)).some((s) => s.current), false, 'no step in play while trying');
    // Check stays off until there is a count from 0 to 10, and says why. Pressing it, or Enter, keeps the student in the
    // field (not in the model's Speed, which comes first in the card), so what they type next lands there.
    assert.equal(await label(frame), 'Check');
    assert.equal(await now(frame).locator('[data-primary]').getAttribute('aria-disabled'), 'true');
    assert.match(await now(frame).locator('.why-off').textContent(), /Type how many first/);
    const field = box.getByLabel('How many worked?');
    assert.equal(await focused(field), true, 'Try it starts in its field');
    await field.press('Enter');
    assert.equal(await focused(field), true, 'Enter with no count stays in the field');
    await tab.keyboard.type('12');
    assert.equal(await field.inputValue(), '12', 'what is typed next lands in the field');
    assert.match(await now(frame).locator('.why-off').textContent(), /Type a number from 0 to 10/);
    await primary(frame).click({ force: true }); // a click on Check while it is off, as a mouse can
    assert.equal(await focused(field), true, 'Check with a count over 10 goes back to the field');
    await tab.keyboard.press('Backspace');
    await tab.keyboard.press('Backspace');
    await tab.keyboard.type('6');
    assert.equal(await field.inputValue(), '6');
    await tab.keyboard.press('Enter');
    // Below the target: not yet, and where did it go wrong?
    await until(() => band(frame).textContent(), (t) => /^6 of 10 worked/.test(t), 'the count marked');
    assert.match(await band(frame).textContent(), /Not yet at your target of 8\. Where did it go wrong\?/);
    assert.equal(await band(frame).locator('.went-wrong button').count(), how.items.length);
    await until(() => seen.context, (c) => c.some((t) => /"type":"tries","worked":6,"of":10,"target":8/.test(t)), 'the count, for the tutor');
    await shoot(tab, frame, 'skill');
    // Its row in the outline says so from another step, and coming back finds the question still open.
    const chip = frame.locator(`.chip[data-step="${how.id}"]`);
    await frame.locator('.chip').first().click();
    assert.equal(await went(frame, `step-${how.id}`), '6 of 10 worked · target 8');
    await chip.click();
    assert.match(await band(frame).textContent(), /Where did it go wrong\?/);
    // Going over step 3: it opens again with its common mistake, the keyboard goes on from it in the list, and the tutor
    // hears which.
    await band(frame).locator('.went-wrong button').nth(2).click();
    assert.equal((await items(frame))[2].current, true);
    assert.equal(await focused(now(frame).locator('.step-list > li > button').nth(2)), true, 'focus goes to the step picked');
    assert.match((await items(frame))[2].extras, /Common mistake/);
    assert.equal(await box.isVisible(), false);
    await until(() => seen.context, (c) => c.some((t) => /"type":"tries"[^}]*"wentWrong":3/.test(t)), 'which step went wrong, for the tutor');
    // On through the last step to Try it again: a fresh count, this time on target.
    await press(frame);
    assert.equal(await label(frame), 'Try it');
    await press(frame);
    assert.equal(await field.inputValue(), '');
    await field.fill('8');
    await press(frame);
    await until(() => band(frame).textContent(), (t) => /^8 of 10 worked/.test(t), 'the second count marked');
    assert.match(await band(frame).textContent(), /That meets your target of 8\./);
    assert.equal(await label(frame), 'Continue');
    await press(frame);
    assert.equal(await at(frame), 'step-you-vs-pro');
    assert.equal(await went(frame, `step-${how.id}`), '6 → 8 of 10 worked · target 8');
    // The recap shows the last count against the target, and the tutor has every count.
    await frame.locator('.chip').last().click();
    assert.equal(await at(frame), 'step-recap');
    assert.match(await now(frame).locator('.tally').textContent(), /8\/10\s*worked, target 8/);
    await until(() => seen.context, (c) => /"tries":\[\\?"\\?"how\\?": 6, then 8 of 10 worked \(target 8\)/.test(c.at(-1) ?? ''), 'every count in the snapshot');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a how-to left before its last part is not marked as seen, and the line that leaves it says “Skip to”, not “Next”, while parts are left', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    const { args, result } = await withTries(undefined);
    const { blocks } = result.structuredContent.lesson;
    const how = blocks.find((b) => b.type === 'steps');
    const after = `${blocks.indexOf(how) + 2} ${blocks[blocks.indexOf(how) + 1].title}`;
    const n = how.items.length;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, how.id);
    const chip = frame.locator(`.chip[data-step="${how.id}"]`);
    const mark = async () => [await chip.locator('.disc').count(), await went(frame, `step-${how.id}`)];
    assert.deepEqual([await label(frame), await nextLine(frame)], ['Next', `Skip to ${after}`]);
    await press(frame);
    assert.equal(await nextLine(frame), `Skip to ${after}`);
    await frame.locator('#next').click();
    assert.equal(await at(frame), 'step-you-vs-pro');
    assert.deepEqual(await mark(), [0, `2 of ${n} seen`], 'no mark, and its line counts the parts');
    assert.match(await chip.getAttribute('aria-label'), new RegExp(`, 2 of ${n} seen$`));
    // Back on it, to its end: there the two ways on are one.
    await chip.click();
    while ((await label(frame)) === 'Next') await press(frame);
    assert.deepEqual([await label(frame), await nextLine(frame)], ['Continue', `Next ${after}`]);
    await press(frame);
    assert.deepEqual(await mark(), [1, `all ${n} seen`]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('Try it can be skipped, which moves on, and the line says how many steps were seen', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    const { args, result } = await withTries({ count: 5, target: 4 });
    const how = result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, how.id);
    // Straight to the last step, so steps 2 and 3 are not seen.
    await now(frame).locator('.step-list button').last().click();
    await press(frame);
    assert.match(await now(frame).locator('.try-it').textContent(), /Do it 5 times, start to finish, and count the ones that worked\./, 'without what, a plain count');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-you-vs-pro', 'Skip moves on');
    assert.equal(await frame.evaluate(() => document.activeElement.closest('.step')?.id), 'step-you-vs-pro', 'and the keyboard with it');
    // The step's row in Contents and its number down the side say what was done: 2 of the 4 steps seen, and Try it
    // skipped.
    assert.equal(await went(frame, `step-${how.id}`), `2 of ${how.items.length} seen · Try it skipped`);
    const chip = frame.locator(`.chip[data-step="${how.id}"]`);
    for (const row of [await rowOf(frame, `step-${how.id}`), chip]) assert.equal(await row.locator('.disc').getAttribute('class'), 'disc unsure');
    const said = await chip.getAttribute('aria-label');
    assert.ok(said.endsWith(`: ${how.title}, Try it skipped`), said);
    // With the whole lesson at once there is no moving on: Skip leaves the keyboard on the last step.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await frame.locator('#settings-btn').click();
    const card = frame.locator(`#step-${how.id}`);
    await card.locator('.step-list button').last().click();
    await card.locator('[data-primary]').click();
    await card.getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await card.locator('.try-it').isVisible(), false);
    assert.equal(await focused(card.locator('.step-list > li > button').last()), true, 'focus stays with the steps');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('footage starts with what to look for and the pro moments; your try comes first, the pro clip is folded away, and no player shows before its clip', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    const { args, result } = balisong();
    const footage = result.structuredContent.lesson.blocks.find((b) => b.type === 'footage');
    const refs = footage.references.map((id) => result.structuredContent.brief.references.find((r) => r.id === id));
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, footage.id);
    const card = now(frame);
    // What to look for first, then the pro moments, then your try.
    assert.deepEqual((await card.locator('h3').allInnerTexts()).map((t) => t.trim()).slice(0, 3), ['What to look for', 'Watch a pro', 'Your try']);
    assert.deepEqual(await card.locator('.checkpoints li').allInnerTexts(), footage.checkpoints.map((c) => `${c.name}: ${c.what}`));
    assert.equal(await card.locator('.refs a').count(), refs.length);
    await card.locator('.refs a').first().click();
    await until(() => seen.links, (l) => l.some((u) => u.includes(`t=${refs[0].start}s`)), 'the pro moment to open at its second, through the host');
    assert.deepEqual(seen.requests.filter((u) => /youtube|youtu\.be/.test(u)), [], 'not in the frame');
    // The main button brings your try. This frame may not use the camera (the stand-in host doesn't allow it): there is no
    // button for filming, which can't work, and the note says what to do. No players, file pickers or seconds boxes until
    // a clip is there.
    assert.equal(await label(frame), 'Load my clip');
    assert.equal(await card.getByRole('button', { name: 'Film my try' }).count(), 0);
    assert.equal(await card.locator('.try-note').textContent(), 'This chat can’t use your camera. Film your try on your phone, then press Load my clip.');
    assert.equal(await card.locator('video').count(), 0, 'no empty players');
    assert.equal(await card.locator('input[type="file"]:visible, input[type="number"]:visible').count(), 0);
    // The pro side waits, folded, with its reason on the button that can't work yet.
    const pro = card.locator('details.pro-compare');
    assert.equal(await pro.evaluate((d) => d.open), false);
    assert.match(await pro.locator('summary').textContent(), /Compare with a pro clip/);
    await pro.locator('summary').click();
    const compare = pro.getByRole('button', { name: 'Track and compare' });
    assert.ok(await compare.isDisabled());
    assert.match(await pro.textContent(), /Load your clip and the pro clip first\./);
    assert.equal(await pro.getByRole('button', { name: 'Play both' }).count(), 0, 'Play both waits for a comparison');
    // Load my clip: a player with your clip, its length and the part to use, and the way on; the pro clip is still to come.
    await loadClip({ tab, frame });
    assert.equal(await card.locator('video').count(), 1);
    assert.equal(await label(frame), 'Continue');
    assert.ok(await card.getByRole('button', { name: 'Load my clip' }).isVisible(), 'another clip can take its place');
    assert.ok(!(await card.locator('.try-note').isVisible()), 'the note about the camera has nothing left to say');
    assert.ok(Number(await card.locator('.clip input.secs').nth(1).inputValue()) > 0, 'to: the end of the clip, a number');
    assert.match(await pro.textContent(), /Load the pro clip first\./);
    assert.ok(await compare.isDisabled());
    await shoot(tab, frame, 'skill-footage');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('Film my try records the student where the camera may be used, and says so plainly when it is refused', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    // A host that allows the camera, whose camera is a moving drawing; the student refuses it the first time.
    await frame.evaluate(() => {
      const yes = { allowsFeature: (f) => f === 'camera' };
      Object.defineProperty(document, 'permissionsPolicy', { value: yes });
      Object.defineProperty(document, 'featurePolicy', { value: yes });
      const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
      const g = canvas.getContext('2d');
      const paint = (now) => {
        g.fillStyle = `hsl(${(now / 10) % 360} 60% 60%)`;
        g.fillRect(0, 0, 160, 120);
        requestAnimationFrame(paint);
      };
      requestAnimationFrame(paint);
      let asked = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        if (asked++ === 0) throw new DOMException('Permission denied', 'NotAllowedError');
        return canvas.captureStream(30);
      };
      // As in browsers whose recordings carry no length: unknown until asked for a time past the end.
      const length = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration');
      const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
      const found = new WeakSet();
      Object.defineProperty(HTMLMediaElement.prototype, 'duration', { configurable: true, get() { return found.has(this) || this.srcObject ? length.get.call(this) : Infinity; } });
      Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
        configurable: true,
        get() { return time.get.call(this); },
        set(t) {
          if (t > 1e6 && !found.has(this)) {
            found.add(this);
            setTimeout(() => this.dispatchEvent(new Event('durationchange')));
          }
          time.set.call(this, Math.min(t, length.get.call(this)));
        },
      });
    });
    const { args, result } = balisong();
    const footage = result.structuredContent.lesson.blocks.find((b) => b.type === 'footage');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await walkTo(frame, footage.id);
    const card = now(frame);
    const film = card.getByRole('button', { name: /^(Film my try|Stop filming)$/ });
    assert.equal(await label(frame), 'Film my try', 'the main button');
    assert.equal(await film.isDisabled(), false);
    assert.equal(await card.locator('.try-note').textContent(), '');
    await film.click();
    await until(() => card.locator('.try-note').textContent(), (t) => t === 'The camera can’t be used here. Film your try on your phone, then press Load my clip.', 'the refusal, in plain words');
    assert.equal(await card.locator('video').count(), 0);
    assert.equal(await label(frame), 'Load my clip', 'the way that is left is the main button');
    // Filming: the player shows the camera, then the recording, with its length; the clip counts as mirrored.
    await film.click();
    await until(() => film.textContent(), (t) => t.trim() === 'Stop filming', 'filming to start');
    assert.equal(await card.locator('.try-note').textContent(), '');
    assert.equal(await card.locator('.clip-slot .count').first().textContent(), 'Filming… It stops by itself after 3 minutes.');
    await new Promise((r) => setTimeout(r, 1200));
    await film.click();
    await until(() => card.locator('.clip-slot .count').first().textContent(), (t) => /^Your recording is \d+\.\d s long\.$/.test(t), 'the recording, with its length');
    assert.equal(await film.textContent(), 'Film my try');
    assert.equal(await label(frame), 'Continue');
    assert.equal(await card.getByLabel('Mirrored (filmed with the selfie camera)').isChecked(), true);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The 3D model in the open steps card: the moment it shows, and whether it is playing.
const model = (frame) => now(frame).locator('.steps-figure .rig-stage');
const moment = async (frame) => ({ t: await model(frame).getAttribute('data-t'), playing: await model(frame).getAttribute('data-playing') });

test('the 3D move plays beside its steps: each step plays its moment, in view', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS);
  try {
    const { args, result } = balisong();
    const how = result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    // The rig's own card stays on the way: the whole move first, with every control, and Play the main button.
    await walkTo(frame, 'move');
    assert.equal(await label(frame), 'Play');
    const controls = (await now(frame).locator('.body button').allInnerTexts()).map((t) => t.trim());
    for (const name of ['Previous pose', 'Next pose']) assert.ok(controls.includes(name), `the rig card has ${name}: ${controls}`);
    assert.equal(await now(frame).getByRole('button', { name: 'Previous pose' }).count(), 1, 'its name is what it says');
    assert.match(await now(frame).textContent(), /Pose 1 of 5/);
    await onward(frame);
    assert.equal(await at(frame), `step-${how.id}`);
    // The model takes the flat diagram's place, beside the list at this width, so the step and its moment are seen together.
    assert.equal(await now(frame).locator('.steps-figure svg.doodle').count(), 0, 'no flat diagram');
    await until(() => model(frame).locator('canvas').evaluate((c) => c.getBoundingClientRect().width), (w) => w > 200, 'the model to size itself');
    const [fig, list] = await Promise.all([now(frame).locator('.steps-figure').boundingBox(), now(frame).locator('.step-list').boundingBox()]);
    assert.ok(fig.x + fig.width <= list.x && fig.y < list.y + list.height && list.y < fig.y + fig.height, `beside the list: ${JSON.stringify({ fig, list })}`);
    assert.deepEqual(await moment(frame), { t: how.items[0].t.toFixed(2), playing: 'false' });
    // With reduced motion (the stand-in host asks for it), Next shows the step's moment at once.
    await press(frame);
    assert.deepEqual(await moment(frame), { t: how.items[1].t.toFixed(2), playing: 'false' });
    // Otherwise Next plays the move from the step before to this one, at half speed, and stops on it.
    await tab.emulateMedia({ reducedMotion: 'no-preference' });
    await press(frame);
    const during = await until(() => moment(frame), (m) => m.playing === 'true', 'the step to play');
    assert.ok(Number(during.t) >= how.items[1].t && Number(during.t) < how.items[2].t, `it plays from the step before: ${during.t}`);
    await until(() => moment(frame), (m) => m.playing === 'false', 'the step to finish playing', 8000);
    assert.equal((await moment(frame)).t, how.items[2].t.toFixed(2));
    // Play this step plays it again.
    await now(frame).getByRole('button', { name: 'Play this step' }).click();
    await until(() => moment(frame), (m) => m.playing === 'true' && Number(m.t) < how.items[2].t, 'the step to play again');
    await until(() => moment(frame), (m) => m.playing === 'false', 'the step to finish again', 8000);
    assert.equal((await moment(frame)).t, how.items[2].t.toFixed(2));
    assert.match((await items(frame))[2].extras, /Common mistake/);
    await shoot(tab, frame, 'skill-steps');
    // Tapping a step plays its moment too.
    await now(frame).locator('.step-list button').last().click();
    await until(() => moment(frame), (m) => m.playing === 'false' && m.t === how.items.at(-1).t.toFixed(2), 'the last step to play');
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
    // The steps card keeps its flat diagram, which lights each step's parts.
    assert.equal(await now(frame).locator('.steps-figure svg.doodle').count(), 1);
    await press(frame);
    assert.equal(await now(frame).locator('.steps-figure svg.doodle .lit').count() > 0, true, 'step 2 lights its parts');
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
    assert.match(await now(frame).locator('.left-out').textContent(), /couldn’t be shown on this page\. Ask Claude about it\./);
    assert.match(await now(frame).locator('h2').textContent(), /The rollover, slowly/, 'the heading says what is missing');
    await press(frame);
    assert.equal(await at(frame), 'step-how', 'Continue moves on');
    assert.equal(await now(frame).locator('.steps-figure svg.doodle').count(), 1, 'the steps card falls back to its flat diagram');
    // The model hears what could not be shown, and why, to teach it in the chat.
    const told = await until(() => seen.context, (c) => c.some((t) => /"leftOut"/.test(t)), 'what was left out, in the context');
    assert.match(told.findLast((t) => /"leftOut"/.test(t)), /block \\"move\\" \(rig\): couldn’t be shown on this page: test: the scene could not be built/);
    // The whole lesson at once: every step is there, down to the recap.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    assert.equal(await frame.locator('.step[data-state="now"]').count(), blocks.length + 2);
    await frame.locator('#settings-done').click();
    assert.ok(await frame.locator('#step-recap').isVisible(), 'the recap shows');
    assert.ok(seen.errors.length > 0 && seen.errors.every((e) => /test: the scene could not be built/.test(e)), seen.errors.join('\n'));
  } finally {
    await tab.close();
  }
});
