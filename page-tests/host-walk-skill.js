// npm run test:host (this file: node --test page-tests/host-walk-skill.js)
//
// The 3D move and the footage step, for a learner on a phone and at first sight: in full screen on a phone the model
// stays in view under the step bar while the steps, Next and Previous scroll, solid in every style so the steps don't
// show through it, and Previous keeps the keyboard's place (in the chat it goes with the step in play:
// host-fix-frame.js); each step lights the parts it is about, and a key under the model names them, readably; the rig's
// own card opens with its caption and Play in view; and on a phone the footage step says that Load my clip can film.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, openHost, until, now, primary, press, opened, at, shoot, client, SHOTS, onward, steady } from './harness.js';

useHost();

const CAPS = { openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } };
// Inline in the chat, which caps the view at 600px, at 760px wide and on a 390px phone.
const INLINE = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], containerDimensions: { maxHeight: 600 } };
const PHONE = { ...INLINE, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
// In full screen on a phone, 700px tall.
const FULL = { ...PHONE, displayMode: 'fullscreen', containerDimensions: { width: 390, height: 700 } };
const TRIES = { count: 10, target: 8, what: 'The handle lands back in your grip, fingers clear.' };
const balisong = () => results['balisong-y2k'];

// The balisong lesson with Try it on its steps, taught by the server (which checks the field strictly).
async function withTries() {
  const { args } = balisong();
  const lesson = structuredClone(args.lesson);
  lesson.blocks.find((b) => b.type === 'steps').tries = TRIES;
  const taught = await client.callTool({ name: 'teach', arguments: { research: args.research, lesson } });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  return { args: { ...args, lesson }, result: taught };
}
async function teach(bridge, { args, result }) {
  await bridge.sendToolInput({ arguments: args });
  await bridge.sendToolResult(result);
}
// From the opening card (Start), then on from step to step to the one with this id.
async function walkTo(frame, id) {
  if (await frame.locator('#bar').isHidden()) await press(frame);
  for (let n = 0; n < 12 && (await at(frame)) !== `step-${id}`; n++) await onward(frame);
  assert.equal(await at(frame), `step-${id}`);
}
// The frame as the host shows it: grown to the chat's cap, or as tall as the full screen, with the model drawn at its
// size.
async function settled(tab, frame, height = INLINE.containerDimensions.maxHeight) {
  if (height) await until(() => tab.evaluate(() => Math.round(document.getElementById('f').getBoundingClientRect().height)), (h) => h === height, `the frame ${height}px tall`);
  await until(() => now(frame).locator('.rig-canvas').evaluate((c) => c.getBoundingClientRect().width), (w) => w > 200, 'the model to size itself');
}
// The frame as it shows now, scrolled where the learner left it, saved when SHOTS names a folder.
const snap = async (tab, name) => SHOTS && tab.locator('#f').screenshot({ path: join(SHOTS, `${name}.png`) });

// Where the open card's parts are in the frame's view, as [top, bottom]: the model's stage and its key, the step in
// play, Next; and the step bar's foot.
const where = (frame) =>
  frame.evaluate(() => {
    const card = document.querySelector('.step[data-state="now"]');
    const box = (e) => (e ? [Math.round(e.getBoundingClientRect().top), Math.round(e.getBoundingClientRect().bottom)] : null);
    return {
      view: innerHeight,
      bar: Math.round(document.getElementById('bar').getBoundingClientRect().bottom),
      stage: box(card.querySelector('.rig-stage')),
      key: box(card.querySelector('.rig-key')),
      step: box(card.querySelector('.step-list button[aria-current="step"]')),
      next: box(card.querySelector('[data-primary]')),
    };
  });
// Wholly in view: under the step bar, and above the foot of the frame.
const shown = (w, part) => Boolean(w[part]) && w[part][0] >= w.bar - 1 && w[part][1] <= w.view + 1;
const inPlay = (frame) => now(frame).locator('.step-list button').evaluateAll((bs) => bs.findIndex((b) => b.getAttribute('aria-current') === 'step'));
const label = async (frame) => (await now(frame).locator('[data-primary] .go-label').textContent()).trim();
const band = (frame) => now(frame).locator('.band');
const previous = (frame) => now(frame).getByRole('button', { name: 'Previous', exact: true });
// Which of the open card's buttons has the keyboard: Next (the primary), Previous, or something else.
const focused = (frame) =>
  frame.evaluate(() => {
    const a = document.activeElement;
    if (!a.closest('.step[data-state="now"]')) return a === document.body ? 'the page' : a.outerHTML.slice(0, 60);
    return a.matches('[data-primary]') ? 'Next' : a.textContent.trim();
  });
// Once step i is in play, after the learner's move (`how`): the model and its key are in view, and so is the step,
// below the key rather than under the model. Returns where the parts are.
async function playing(frame, i, how) {
  await until(() => inPlay(frame), (k) => k === i, `step ${i + 1} in play`);
  const w = await where(frame);
  const said = `after ${how} to step ${i + 1}: ${JSON.stringify(w)}`;
  assert.ok(shown(w, 'stage') && shown(w, 'key'), `the model and its key are in view ${said}`);
  assert.ok(shown(w, 'step') && w.step[0] >= w.key[1], `the step in play is in view, not under the model, ${said}`);
  return { w, said };
}

test('in full screen on a phone the model stays in view under the step bar while the steps and Next scroll: after each Next and Previous, and after a pick of where it went wrong', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, FULL, { width: 390, touch: true });
  try {
    await tab.setViewportSize({ width: 800, height: 700 });
    setContext({}); // the frame fills the screen
    const taught = await withTries();
    const how = taught.result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await teach(bridge, taught);
    await opened(frame);
    await walkTo(frame, how.id);
    await settled(tab, frame, 700);
    // The learner scrolls down until Next is in view, under the steps.
    await frame.evaluate(() => document.querySelector('.step[data-state="now"] [data-primary]').scrollIntoView({ block: 'end' }));
    const before = await where(frame);
    assert.ok(shown(before, 'next') && shown(before, 'stage'), `with Next in view, so is the model: ${JSON.stringify(before)}`);
    // Each Next plays the step's moment in view, and the step's words and Next stay in view with it.
    for (let i = 1; i < how.items.length; i++) {
      await press(frame);
      const { w, said } = await playing(frame, i, 'Next');
      assert.ok(shown(w, 'next'), `Next is in view ${said}`);
      if (i === 2) await snap(tab, 'walk-skill');
    }
    // Previous goes back the same way, down to the first step. There Previous goes, and the keyboard goes on to Next,
    // which stays where it is: below the first step's words.
    for (let i = how.items.length - 2; i >= 0; i--) {
      await previous(frame).tap();
      await playing(frame, i, 'Previous');
      assert.equal(await focused(frame), i > 0 ? 'Previous' : 'Next', `the keyboard's place on step ${i + 1}`);
    }
    assert.equal(await previous(frame).count(), 0, 'no Previous on the first step');
    for (let i = 1; i < how.items.length; i++) await press(frame);
    // Try it, below the target: the buttons for where it went wrong say their steps, not just their numbers.
    assert.equal(await label(frame), 'Try it');
    await press(frame);
    // The box opens below the model, as a step does: its heading under the key, its field in view.
    await until(
      () => frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] .try-it h3, .step[data-state="now"] .try-it input')].map((e) => Math.round(e.getBoundingClientRect().top))),
      (t) => t.length === 2,
      'the Try it box',
    );
    const tw = await where(frame);
    const tried = await frame.evaluate(() => {
      const box = (e) => [Math.round(e.getBoundingClientRect().top), Math.round(e.getBoundingClientRect().bottom)];
      const card = document.querySelector('.step[data-state="now"]');
      return { heading: box(card.querySelector('.try-it h3')), field: box(card.querySelector('.try-it input')) };
    });
    const at3 = JSON.stringify({ ...tw, ...tried });
    assert.ok(shown(tw, 'stage') && shown(tw, 'key'), `the model and its key stay in view: ${at3}`);
    assert.ok(tried.heading[0] >= tw.key[1] - 1, `the Try it heading is below the model's key, not under it: ${at3}`);
    assert.ok(tried.field[0] >= tw.key[1] && tried.field[1] <= tw.view + 1, `the field is in view: ${at3}`);
    const unit = await now(frame).locator('.try-it .unit').evaluate((u) => ({ text: u.textContent, tall: u.getBoundingClientRect().height, line: parseFloat(getComputedStyle(u).lineHeight) }));
    assert.ok(unit.tall < unit.line * 1.5, `"${unit.text}" stays on one line beside the count: ${JSON.stringify(unit)}`);
    await now(frame).locator('.try-it').getByLabel('How many worked?').fill('5');
    await press(frame);
    await until(() => band(frame).textContent(), (t) => /^5 of 10 worked/.test(t), 'the count marked');
    const picks = band(frame).locator('.went-wrong button');
    const words = how.items.map((s, i) => `${i + 1} ${s.text}`);
    assert.deepEqual((await picks.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()), words);
    assert.equal(await picks.nth(2).getAttribute('aria-label'), null, 'the name is what it says');
    // Picking step 3 goes over it again: the model plays its moment in view, with the step and its common mistake.
    await picks.nth(2).click();
    await until(() => inPlay(frame), (k) => k === 2, 'step 3 in play again');
    const w = await where(frame);
    const said = `after picking step 3: ${JSON.stringify(w)}`;
    assert.ok(shown(w, 'stage') && shown(w, 'key'), `the model and its key are in view ${said}`);
    assert.ok(shown(w, 'step') && w.step[0] >= w.key[1], `step 3 is in view, not under the model, ${said}`);
    assert.equal(await frame.evaluate(() => document.activeElement.closest('li')?.querySelector('.step-extra')?.innerText ?? ''), `Common mistake: ${how.items[2].mistake}`, 'the keyboard goes on from step 3');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The stuck model on a phone and what scrolls under it: whether it sticks, the place under the head where it does, the
// model's box and its stage's, and each line of text in the card that scrolls (Play this step and the list), as
// [top, bottom] in the view.
const underModel = (frame) =>
  frame.evaluate(() => {
    const card = document.querySelector('.step[data-state="now"]');
    const rig = card.querySelector('.steps-rig');
    const box = (r) => [Math.round(r.top), Math.round(r.bottom)];
    const lines = [];
    for (const part of card.querySelectorAll('.steps-body > :not(.steps-rig)')) {
      const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      for (let t = texts.nextNode(); t; t = texts.nextNode()) {
        if (!t.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(t);
        for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) lines.push({ at: box(r), text: t.textContent.trim().slice(0, 24) });
      }
    }
    return { sticky: getComputedStyle(rig).position, under: Math.round(document.getElementById('head').getBoundingClientRect().bottom) + 8, rig: box(rig.getBoundingClientRect()), stage: box(rig.querySelector('.rig-stage').getBoundingClientRect()), lines };
  });
// How many pixels differ between two shots of the same part, by more than a rounding step, and by how much at most.
// Only the part's inside counts: a shot rounds the part's box out to whole pixels, so its outer pixels can be what lies
// beside the part.
const differ = (tab, a, b) =>
  tab.evaluate(async (pngs) => {
    const pixels = async (b64) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 0, img.width, img.height);
    };
    const [p, q] = await Promise.all(pngs.map(pixels));
    if (p.width !== q.width || p.height !== q.height) return { count: Infinity, most: 255, sizes: [p.width, p.height, q.width, q.height] };
    const edge = Math.ceil(devicePixelRatio);
    let [count, most] = [0, 0];
    for (let y = edge; y < p.height - edge; y++) {
      for (let x = edge; x < p.width - edge; x++) {
        const i = 4 * (y * p.width + x);
        const d = Math.max(...[0, 1, 2].map((k) => Math.abs(p.data[i + k] - q.data[i + k])));
        if (d > 4) count += 1;
        most = Math.max(most, d);
      }
    }
    return { count, most };
  }, [a.toString('base64'), b.toString('base64')]);
// Whether text shows through the stuck model in the page's look now. With step 3 in play (as after Next), a line of the
// list is scrolled to sit under the model's key, between its stage and its foot. The model is shot with that text under
// it and again with the text hidden (its stage, where the 3D model is drawn, masked in both): a solid model comes out
// the same. Returns what differs, or null.
async function showsThrough(tab, frame, look) {
  // The page has caught up with the look: the model sticks under the head, with as much room between them as the head has
  // over it, and the list scrolls into view under the model's height.
  const caughtUp = () =>
    frame.evaluate(() => {
      const body = document.querySelector('.step[data-state="now"] .steps-body');
      const set = getComputedStyle(body);
      const head = document.getElementById('head');
      return set.getPropertyValue('--bar-h') === `${head.offsetHeight + 16}px` && set.getPropertyValue('--rig-h') === `${body.querySelector('.steps-rig').offsetHeight}px`;
    });
  await until(caughtUp, Boolean, `${look}: the model's place under the head`);
  await now(frame).locator('.step-list button').nth(2).evaluate((b) => b.click());
  await until(() => inPlay(frame), (k) => k === 2, `${look}: step 3 in play`);
  const before = await underModel(frame);
  const key = [before.stage[1], before.rig[1]];
  const mid = (at) => (at[0] + at[1]) / 2;
  const goes = before.rig[0] - before.under; // how far the model goes with the list, before it sticks
  const nearest = before.lines.map((l) => mid(l.at) - mid(key) + goes).sort((x, y) => Math.abs(x) - Math.abs(y))[0];
  await frame.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), Math.round(nearest));
  const u = await underModel(frame);
  const under = u.lines.filter((l) => l.at[0] < u.rig[1] - 2 && l.at[1] > u.stage[1] + 2);
  const said = `${look}: ${JSON.stringify({ ...u, lines: under })}`;
  assert.equal(u.sticky, 'sticky', said);
  assert.ok(Math.abs(u.rig[0] - u.under) <= 1, `the model is stuck under the head: ${said}`);
  assert.ok(under.length > 0, `a line of the steps is under the model's key: ${said}`);
  const rig = now(frame).locator('.steps-rig');
  const shot = () => rig.screenshot({ mask: [rig.locator('.rig-stage')] });
  // The card's parts that scroll under the model: Play this step and the list.
  const others = (visibility) => frame.evaluate((v) => document.querySelectorAll('.step[data-state="now"] .steps-body > :not(.steps-rig)').forEach((e) => (e.style.visibility = v)), visibility);
  const withText = await shot();
  await others('hidden');
  const without = await shot();
  await others('');
  const d = await differ(tab, withText, without);
  return d.count ? `${look}: ${d.count} pixels differ, by up to ${d.most}, with "${under.map((l) => l.text).join('", "')}" under the key` : null;
}

test('in full screen on a phone the stuck model hides the steps that scroll under it, in every style, light and dark', { timeout: 120000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, PHONE, { width: 390, touch: true });
  try {
    const { args, result } = balisong();
    const how = result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await teach(bridge, { args, result });
    await opened(frame);
    await walkTo(frame, how.id);
    await settled(tab, frame);
    const through = [];
    // On a phone-sized screen, in each style the student can pick, light and dark. Claude's look draws no fill in its
    // card, so there the model's own ground is all that hides the steps.
    await tab.setViewportSize({ width: 800, height: 700 });
    await frame.locator('#full-btn').click();
    await until(() => tab.evaluate(() => Math.round(document.getElementById('f').getBoundingClientRect().height)), (h) => h === 700, 'the frame in full screen');
    const styles = await frame.locator('#style-pick input').evaluateAll((all) => all.map((o) => o.value));
    assert.deepEqual(styles, ['claude', 'paper', 'bold']);
    const looks = new Set();
    const noFill = [];
    for (const style of styles) {
      for (const look of ['paper', 'dark']) {
        const { wears, fill } = await frame.evaluate(([s, l]) => {
          for (const [name, value] of [['style', s], ['look', l]]) document.querySelector(`input[name="${name}"][value="${value}"]`).click();
          const { style, theme } = document.documentElement.dataset;
          return { wears: `${style}, ${theme}`, fill: getComputedStyle(document.querySelector('.step[data-state="now"] .cell')).backgroundColor };
        }, [style, look]);
        looks.add(wears);
        if (fill === 'rgba(0, 0, 0, 0)') noFill.push(wears);
        through.push(await showsThrough(tab, frame, wears));
      }
    }
    assert.equal(looks.size, 6, [...looks].join(', '));
    assert.deepEqual(noFill, ['claude, light', 'claude, dark'], 'the see-through cards');
    assert.deepEqual(through.filter(Boolean), []);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('by keyboard, Enter on Previous goes back one step each time, and on the first step the keyboard goes on to Next', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, INLINE, { width: 760 });
  try {
    const { args, result } = balisong();
    const how = result.structuredContent.lesson.blocks.find((b) => b.type === 'steps');
    await teach(bridge, { args, result });
    await opened(frame);
    await walkTo(frame, how.id);
    for (let i = 1; i < how.items.length; i++) {
      await press(frame);
      await until(() => inPlay(frame), (k) => k === i, `step ${i + 1} in play`);
    }
    // From Next, Shift+Tab reaches Previous. Each Enter goes back a step, and the keyboard stays on Previous.
    await now(frame).locator('[data-primary]').focus();
    await tab.keyboard.press('Shift+Tab');
    assert.equal(await focused(frame), 'Previous');
    for (let i = how.items.length - 2; i >= 0; i--) {
      await tab.keyboard.press('Enter');
      await until(() => inPlay(frame), (k) => k === i, `Enter to go back to step ${i + 1}`);
      assert.equal(await focused(frame), i > 0 ? 'Previous' : 'Next', `the keyboard's place on step ${i + 1}`);
    }
    // From Next, Enter goes on again, in the same card.
    await tab.keyboard.press('Enter');
    await until(() => inPlay(frame), (k) => k === 1, 'Enter on Next to go on to step 2');
    assert.equal(await at(frame), `step-${how.id}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// How readable each name in the key is: its text's contrast with what is behind it, after any fading on the way. Where
// the page has no ground of its own that is the chat's (ground).
const keyContrast = (key, ground) =>
  key.evaluateAll((lines, ground) => {
    const rgba = (c) => c.match(/[\d.]+/g).map(Number);
    const lum = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
    return lines.map((li) => {
      let fade = 1;
      let back = ground;
      for (let e = li; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        fade *= Number(s.opacity);
        const bg = rgba(s.backgroundColor);
        if (bg.length === 3 || bg[3] > 0.5) {
          back = bg.slice(0, 3);
          break;
        }
      }
      const ink = rgba(getComputedStyle(li).color).slice(0, 3).map((v, k) => v * fade + back[k] * (1 - fade));
      const [hi, lo] = [lum(ink), lum(back)].sort((a, b) => b - a);
      return { text: li.innerText, lit: li.classList.contains('lit'), ratio: +((hi + 0.05) / (lo + 0.05)).toFixed(2) };
    });
  }, ground);

// The model's stage as the chat shows it: the share of its pixels in the colour of the wood part and in the accent
// part's orange, and of those the ones on a face of the part, with its colour all round them: the line of an edge, which
// is dark in a light look and light in a dark one, turns either part's colour into something near the other's. Shaded,
// the two differ most in how much blue they have for their red.
async function tones(tab, frame) {
  await frame.evaluate(() => scrollTo(0, 0)); // clear of the head, which sticks
  const png = await now(frame).locator('.rig-stage').screenshot();
  return tab.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    const tone = Array.from({ length: d.length / 4 }, (_, k) => {
      const [r, gr, b] = [d[4 * k], d[4 * k + 1], d[4 * k + 2]];
      if (!(r > gr && gr >= b && r > 60 && (r - b) / r > 0.35)) return '';
      return b / r < 0.38 ? 'accent' : 'wood';
    });
    const share = (name, face) => tone.filter((x, k) => x === name && (!face || [1, -1, img.width, -img.width].every((by) => tone[k + by] === name))).length / tone.length;
    const percent = (x) => +(100 * x).toFixed(2);
    return { wood: percent(share('wood')), accent: percent(share('accent')), woodFace: percent(share('wood', true)), accentFace: percent(share('accent', true)) };
  }, png.toString('base64'));
}

for (const theme of ['light', 'dark']) test(`in Claude's ${theme} look, each step lights the parts it is about in the 3D model and dims the rest, and the key under the model names them`, { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, theme }, { width: 760 });
  try {
    const { args, result } = balisong();
    const blocks = result.structuredContent.lesson.blocks;
    const how = blocks.find((b) => b.type === 'steps');
    const rig = blocks.find((b) => b.type === 'rig' && b.id === how.items[0].rig);
    const diagram = blocks.find((b) => b.id === how.diagram);
    await teach(bridge, { args, result });
    await opened(frame);
    await walkTo(frame, how.id);
    await settled(tab, frame);
    // The key: each part's colour and its name, from the parts diagram's labels (their asides in brackets left out).
    const key = now(frame).locator('.steps-rig .rig-key li:not(.rig-also)');
    assert.deepEqual(await key.allInnerTexts(), ['safe handle', 'blade', 'bite handle']);
    const named = Object.fromEntries(rig.parts.map((p, k) => [p.id, k]));
    for (const p of rig.parts) assert.ok(diagram.labels.find((l) => l.on === p.id).text.startsWith((await key.allInnerTexts())[named[p.id]]));
    const swatches = await key.locator('.sw').evaluateAll((s) => s.map((x) => getComputedStyle(x).backgroundColor));
    assert.deepEqual(swatches, ['rgb(160, 113, 74)', 'rgb(185, 190, 199)', 'rgb(217, 115, 60)'], 'the swatches are the parts’ tones: wood, metal, accent');
    // Each step lights its parts that the model has ("pivot" is not one of them), in the drawing and in the key.
    const seenTones = [];
    for (let i = 0; i < how.items.length; i++) {
      if (i > 0) await press(frame);
      await until(() => inPlay(frame), (k) => k === i, `step ${i + 1} in play`);
      const lit = how.items[i].highlight.filter((id) => id in named);
      assert.deepEqual((await now(frame).locator('.steps-rig .rig-stage').getAttribute('data-lit')).split(' ').filter(Boolean), lit, `step ${i + 1} lights ${lit}`);
      assert.deepEqual(await key.evaluateAll((ls) => ls.filter((l) => l.classList.contains('lit')).map((l) => l.innerText)), lit.map((id) => ['safe handle', 'blade', 'bite handle'][named[id]]), `the key names step ${i + 1}'s parts`);
      // A part the model doesn't have is named under the key, by its label in the diagram, so the step still shows it.
      const rest = how.items[i].highlight.filter((id) => !(id in named)).map((id) => diagram.labels.find((l) => l.on === id).text.replace(/\s*\([^)]*\)\s*$/, ''));
      const also = now(frame).locator('.steps-rig .rig-also');
      if (rest.length) assert.equal(await also.textContent(), `Also: ${rest.join(', ')}`, `step ${i + 1} names the parts the model lacks`);
      else assert.ok(await also.isHidden(), `step ${i + 1} has no part the model lacks`);
      assert.equal(await now(frame).locator('.steps-rig .rig-key li.dim').count(), rig.parts.length - lit.length, 'and dims the rest');
      // Dimmed, a name is fainter than a lit one, and still readable.
      const read = await keyContrast(key, theme === 'light' ? [255, 255, 255] : [48, 48, 46]);
      for (const { text, ratio } of read) assert.ok(ratio >= 4.5, `"${text}" in the key at step ${i + 1} reads at ${ratio}:1`);
      const ratios = (isLit) => read.filter((r) => r.lit === isLit).map((r) => r.ratio);
      if (lit.length > 0 && lit.length < rig.parts.length) assert.ok(Math.max(...ratios(false)) < Math.min(...ratios(true)), `the lit names stand out: ${JSON.stringify(read)}`);
      seenTones.push(await tones(tab, frame));
    }
    // In the drawing: lit, a part shows in its own colour; dimmed, it fades to a ghost, so a lit part behind it shows
    // through. Step 1 lights the safe (wood) handle, behind the bite handle in the closed knife; step 3 the bite
    // (accent) handle; step 4 both, side by side, the bite handle showing beside the safe one, and plainly once the
    // model is turned, with the arrow keys.
    const [one, , three, four] = seenTones;
    assert.ok(one.wood >= 0.5 && one.accentFace <= one.wood / 10, `step 1: the safe handle in wood, the bite handle faded (% of the stage): ${JSON.stringify(one)}`);
    assert.ok(three.accent >= 0.5 && three.woodFace <= three.accent / 5, `step 3: the bite handle in its colour, the safe handle faded: ${JSON.stringify(three)}`);
    assert.ok(four.accent > one.accent && four.wood >= 0.5, `step 4: both handles: ${JSON.stringify(four)}`);
    await now(frame).locator('.steps-rig canvas').focus();
    for (let k = 0; k < 5; k++) await tab.keyboard.press('ArrowRight');
    const turned = await tones(tab, frame);
    assert.ok(turned.accent >= 0.15 && turned.wood >= 0.5, `step 4, turned: both handles: ${JSON.stringify(turned)}`);
    await now(frame).locator('.steps-rig .rig-key').evaluate((k) => k.scrollIntoView({ block: 'end' }));
    await snap(tab, 'walk-skill-steps');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

for (const [width, ctx, touch] of [[760, INLINE, false], [390, PHONE, true]]) {
  test(`the rig's card opens at ${width}px inline with the model, its caption and Play in view, and its pose buttons say "pose"`, { timeout: 60000 }, async () => {
    const { tab, frame, bridge, seen } = await openHost(CAPS, ctx, { width, touch });
    try {
      const { args, result } = balisong();
      const rig = result.structuredContent.lesson.blocks.find((b) => b.type === 'rig');
      await teach(bridge, { args, result });
      await opened(frame);
      await walkTo(frame, rig.id);
      await steady(frame);
      await settled(tab, frame, null); // as tall as its card, up to the cap
      // The first screen, as the card opens: the model, then the caption of the first pose, then Play, the main button.
      const box = async (loc) => {
        const r = await loc.evaluate((e) => e.getBoundingClientRect().toJSON());
        return [Math.round(r.top), Math.round(r.bottom)];
      };
      const view = await frame.evaluate(() => innerHeight);
      const caption = await box(now(frame).locator('.rig-caption .now'));
      assert.equal(await label(frame), 'Play');
      const play = await box(primary(frame));
      const stage = await box(now(frame).locator('.rig-stage'));
      assert.equal(await now(frame).locator('.rig-caption .now').textContent(), rig.keyframes[0].caption);
      for (const [what, [top, bottom]] of [['the model', stage], ['the caption', caption], ['Play', play]]) assert.ok(top >= 0 && bottom <= view, `${what} is in the first screen: ${top} to ${bottom} of ${view}`);
      assert.ok(stage[1] <= caption[0] && caption[1] <= play[0], `the model, its caption, then Play: ${JSON.stringify({ caption, play, stage })}`);
      assert.ok(stage[1] - stage[0] <= 222, `the model's stage is kept short in the chat: ${stage[1] - stage[0]}px tall`);
      // On a phone a pose back or on stands right under the model, so that one sees what it changes; else in a row with the time.
      const poses = await box(now(frame).locator('.rig-poses-acts'));
      if (width < 600) assert.ok(stage[1] <= poses[0] && poses[1] <= caption[0], `the pose buttons are between the model and its caption: ${JSON.stringify({ stage, poses, caption })}`);
      else assert.equal(await now(frame).locator('.rig-scrub .rig-poses-acts').count(), 1, 'the pose buttons are in the row under the caption');
      // The pose buttons say what they move: a pose, not the lesson.
      const names = (await now(frame).locator('.body button').allInnerTexts()).map((t) => t.trim());
      for (const name of ['Previous pose', 'Next pose']) assert.ok(names.includes(name), `${name}: ${names}`);
      assert.ok(!names.some((n) => /^(◀ )?Back$|^Next( ▶)?$/.test(n)), `no Back or Next of its own: ${names}`);
      await now(frame).getByRole('button', { name: 'Next pose' }).click();
      assert.equal(await now(frame).locator('.rig-caption .now').textContent(), rig.keyframes[1].caption);
      assert.match(await now(frame).locator('.rig-stage').textContent(), /Pose 2 of 5/);
      await now(frame).getByRole('button', { name: 'Previous pose' }).click();
      assert.equal(await now(frame).locator('.rig-caption .now').textContent(), rig.keyframes[0].caption);
      // The parts are named here too, each once: in the picture while it is in sight, or in the key.
      const named = async () => {
        const [there, key] = await Promise.all(['.rig-name', '.rig-key li'].map((part) => now(frame).locator(part).filter({ visible: true }).allTextContents()));
        assert.equal(new Set([...there, ...key]).size, there.length + key.length, `a part named twice: ${there}; key: ${key}`);
        return [...there, ...key];
      };
      const seenNames = new Set(await named());
      for (let k = 1; k < rig.keyframes.length; k++) {
        await now(frame).getByRole('button', { name: 'Next pose' }).click();
        for (const name of await named()) seenNames.add(name);
      }
      assert.deepEqual([...seenNames].sort(), ['bite handle', 'blade', 'safe handle']);
      if (width === 760) await shoot(tab, frame, 'walk-skill-rig');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  });
}

test('on a phone the footage step says Load my clip can film the try; on a computer it says to film on a phone', { timeout: 60000 }, async () => {
  for (const [ctx, touch, width, said] of [
    [PHONE, true, 390, 'This chat can’t use your camera. Load my clip can film your try: press it and pick the camera.'],
    [INLINE, false, 760, 'This chat can’t use your camera. Film your try on your phone, then press Load my clip.'],
  ]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, ctx, { width, touch });
    try {
      const { args, result } = balisong();
      const footage = result.structuredContent.lesson.blocks.find((b) => b.type === 'footage');
      await teach(bridge, { args, result });
      await opened(frame);
      await walkTo(frame, footage.id);
      // The stand-in host doesn't let the frame use the camera: the main button is the way that works.
      assert.equal(await label(frame), 'Load my clip');
      assert.equal(await now(frame).getByRole('button', { name: 'Film my try' }).count(), 0);
      assert.equal(await now(frame).locator('.try-note').textContent(), said);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('on a phone whose camera is refused, the footage step says Load my clip can film the try', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, PHONE, { width: 390, touch: true });
  try {
    // A host that allows the camera, and a student who refuses it.
    await frame.evaluate(() => {
      const yes = { allowsFeature: (f) => f === 'camera' };
      Object.defineProperty(document, 'permissionsPolicy', { value: yes });
      Object.defineProperty(document, 'featurePolicy', { value: yes });
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Permission denied', 'NotAllowedError');
      };
    });
    const { args, result } = balisong();
    const footage = result.structuredContent.lesson.blocks.find((b) => b.type === 'footage');
    await teach(bridge, { args, result });
    await opened(frame);
    await walkTo(frame, footage.id);
    const film = now(frame).getByRole('button', { name: 'Film my try' });
    assert.equal(await film.isDisabled(), false);
    await film.click();
    await until(() => now(frame).locator('.try-note').textContent(), (t) => t === 'The camera can’t be used here. Load my clip can film your try: press it and pick the camera.', 'the refusal, with what works on a phone');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
