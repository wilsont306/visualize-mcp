// npm run test:host (this file: node --test page-tests/host-side.js)
//
// The lesson beside the chat. Claude shows a view in the conversation (inline), in a side panel next to it, or full
// screen, and reports the last two as "fullscreen": the panel opens at about half the chat's width and can be as narrow
// as about 320px. So the page lays itself out by the width of its frame, whatever the mode: from 320 to 1200px in
// fullscreen every step of the example lessons shows whole in the page's styles, with a long unbreakable word in its
// texts, at the Larger text size and clear of a safe area at the panel's side too, and at 1200px the full screen
// layout is as before. Inline nothing changes: Claude's own look, a frame as tall as the step, and the "needs more
// room" line, which shows only there. The lesson page tells the host it can show in both modes, and the practice page
// inline only, so more practice stays in the chat. "About this view", at the foot of the settings, lists what the host
// told the page, to copy.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, client, load, openHost, until, now, press, opened, shoot, at, steady, stopped, hostColours, lowContrast, CHATS, SHOTS, checkAs } from './harness.js';

useHost();

const CAPS = { openLinks: {}, serverTools: {}, message: { text: {} }, updateModelContext: { text: {} }, sandbox: { permissions: { camera: {} } }, logging: {} };
const BOTH = ['inline', 'fullscreen'];
// Claude's colours as it passes them (its design guidelines' colour tokens), each as light-dark(light, dark).
const TOKENS = {
  '--color-background-primary': ['#FFFFFF', '#30302E'],
  '--color-background-secondary': ['#F5F4ED', '#262624'],
  '--color-background-tertiary': ['#FAF9F5', '#141413'],
  '--color-text-primary': ['#141413', '#FAF9F5'],
  '--color-text-secondary': ['#3D3D3A', '#C2C0B6'],
  '--color-text-tertiary': ['#73726C', '#9C9A92'],
  '--color-border-primary': ['rgba(31, 30, 29, 0.4)', 'rgba(222, 220, 209, 0.4)'],
  '--color-border-secondary': ['rgba(31, 30, 29, 0.3)', 'rgba(222, 220, 209, 0.3)'],
  '--color-border-tertiary': ['rgba(31, 30, 29, 0.15)', 'rgba(222, 220, 209, 0.15)'],
  '--color-ring-primary': ['rgba(20, 20, 19, 0.7)', 'rgba(250, 249, 245, 0.7)'],
};
const claude = (theme) => ({ theme, styles: { variables: Object.fromEntries(Object.entries(TOKENS).map(([k, [light, dark]]) => [k, `light-dark(${light}, ${dark})`])) } });
// The host's context for a view in Claude's side panel (or full screen: Claude reports both as fullscreen), this
// wide; and for a view in the conversation, under the chat's cap.
const HEIGHT = 1000; // the stand-in host shows a fullscreen view as tall as its tab
const beside = (width, theme = 'dark', height = HEIGHT) => ({ ...claude(theme), displayMode: 'fullscreen', availableDisplayModes: BOTH, containerDimensions: { width, height }, platform: 'web', deviceCapabilities: { touch: false, hover: true } });
const inChat = (width, theme = 'dark') => ({ ...claude(theme), displayMode: 'inline', availableDisplayModes: BOTH, containerDimensions: { width, maxHeight: 600 }, platform: 'web', deviceCapabilities: { touch: false, hover: true } });

// The Python lesson too: the harness teaches the other two examples.
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  results['python-basics'] = { args, result: await client.callTool({ name: 'teach', arguments: args }) };
  assert.notEqual(results['python-basics'].result.isError, true, results['python-basics'].result.content?.[0]?.text);
});
const LESSONS = ['quicksort', 'balisong-y2k', 'python-basics'];

// Opens the stand-in host this wide, with a lesson taught in it. The chat around the frame is Claude's dark or light
// page, so a page that paints no background of its own shows as it does there. Python is not fetched: a code step then
// says so, which is one more thing to lay out.
async function openLesson(name, context, { width, change = (lesson) => lesson } = {}) {
  const host = await openHost(CAPS, context, { width });
  host.tab.setDefaultTimeout(15000);
  await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  await host.tab.evaluate((theme) => {
    document.documentElement.style.colorScheme = theme;
    document.body.style.background = theme === 'dark' ? '#262624' : '#FAF9F5';
  }, context.theme ?? 'light');
  const { args, result } = results[name];
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson: change(result.structuredContent.lesson) } });
  await opened(host.frame);
  return host;
}
// On to the next step, as Alt+→ goes (whatever the step bar looks like at this width).
async function onward(frame) {
  const from = await at(frame);
  await frame.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true })));
  await until(() => at(frame), (id) => id !== from, `the step after ${from}`);
}
const walkTo = async (frame, id) => {
  for (let n = 0; n < 30 && (await at(frame)) !== `step-${id}`; n++) await onward(frame);
  assert.equal(await at(frame), `step-${id}`);
};
const shownStyle = (frame) => frame.evaluate(() => document.documentElement.dataset.style);
const label = async (frame) => (await now(frame).locator('[data-primary] .go-label').textContent()).trim();

// What does not show whole, with the page scrolled to its top: a box or a line of text past the frame's edge (where
// nothing scrolls it into view) or in the safe area the host keeps at a side, text cut by a box that clips without
// scrolling, a label that spills out of its button, controls that overlap, a control that reaches out of its card, a
// placeholder longer than its empty field shows, and a page wider than its frame. In the page, as the look it wears
// and [{ kind, what, by }] (by: how far, as "12px"; for a placeholder, the lines it needs).
function shownProblems() {
  const name = (e) => {
    const parts = [];
    for (let n = e; n && n.id !== 'nb' && parts.length < 3; n = n.parentElement) parts.unshift(`${n.tagName.toLowerCase()}${n.id ? `#${n.id}` : ''}${typeof n.className === 'string' && n.className ? `.${n.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}`);
    return parts.join(' > ');
  };
  // Drawn: not hidden, and not inside a closed <details>.
  const shown = (e) => e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && e.getClientRects().length > 0 && !e.closest('.sr-only');
  // The nearest box around this one that scrolls or clips sideways; for a line of text, its own box counts.
  const clipperOf = (e, from = e.parentElement) => {
    for (let p = from; p && p !== document.body && p !== document.documentElement; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return p;
    return null;
  };
  const scrolls = (p) => /auto|scroll/.test(getComputedStyle(p).overflowX);
  // Whether a box clips what it holds: across, down.
  const clips = (p) => {
    const cs = getComputedStyle(p);
    return [cs.overflowX !== 'visible', cs.overflowY !== 'visible'];
  };
  // What shows of a control: its box, cut by each box around it that scrolls or clips it, across or down, to the
  // inside of that box's borders and scrollbar, and by its card's foot where that stays at the end of the view, over the
  // rest of the card. A row scrolled up out of its list shows nothing of it there.
  const showing = (e) => {
    const b = e.getBoundingClientRect();
    const r = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const [x, y] = clips(p);
      if (!x && !y) continue;
      const c = p.getBoundingClientRect();
      const left = c.left + p.clientLeft;
      const top = c.top + p.clientTop;
      if (x) [r.left, r.right] = [Math.max(r.left, left), Math.min(r.right, left + p.clientWidth)];
      if (y) [r.top, r.bottom] = [Math.max(r.top, top), Math.min(r.bottom, top + p.clientHeight)];
    }
    const foot = e.closest('.cell, .panel')?.querySelector(':scope > .acts.stuck');
    if (foot && !foot.contains(e)) r.bottom = Math.min(r.bottom, foot.getBoundingClientRect().top);
    return r;
  };
  scrollTo(0, 0);
  // The frame's sides, less the safe area the host asks the page to keep clear (the page holds what the host said in
  // --safe-left and --safe-right).
  const inset = (side) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--safe-${side}`)) || 0;
  const full = document.documentElement.clientWidth;
  const L = inset('left');
  const W = full - inset('right');
  const out = [];
  for (const e of document.querySelectorAll('#nb *')) {
    if (!shown(e) || (e.closest('svg') && e.tagName.toLowerCase() !== 'svg')) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || clipperOf(e)) continue;
    if (r.right > W + 0.5 || r.left < L - 0.5) out.push({ kind: 'out of the frame', what: name(e), by: `${Math.round(Math.max(r.right - W, L - r.left))}px` });
  }
  const walker = document.createTreeWalker(document.getElementById('nb'), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  // Where a text's words are. (The spaces that hang at the end of a line of code go past it, and show nothing.)
  const written = (t) => {
    const words = [...t.nodeValue.matchAll(/\S+/g)].flatMap(({ index, 0: word }) => {
      range.setStart(t, index);
      range.setEnd(t, index + word.length);
      return [...range.getClientRects()];
    });
    const end = (side, last) => last(...words.map((r) => r[side]));
    return { left: end('left', Math.min), top: end('top', Math.min), right: end('right', Math.max), bottom: end('bottom', Math.max) };
  };
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const e = t.parentElement;
    if (!t.nodeValue.trim() || !e || !shown(e) || e.closest('svg')) continue;
    const r = written(t);
    if (!(r.right > r.left)) continue;
    const said = `"${t.nodeValue.trim().slice(0, 28)}"`;
    const clip = clipperOf(e, e);
    if (!clip) {
      if (r.right > W + 0.5 || r.left < L - 0.5) out.push({ kind: 'text out of the frame', what: `${name(e)} ${said}`, by: `${Math.round(Math.max(r.right - W, L - r.left))}px` });
    } else if (!scrolls(clip)) {
      // A line cut on purpose ends in "…" or is clamped to a few lines.
      const c = clip.getBoundingClientRect();
      const meant = [clip, e].some((x) => getComputedStyle(x).textOverflow === 'ellipsis') || getComputedStyle(clip).webkitLineClamp !== 'none';
      if (!meant && (r.right > c.right + 1 || r.left < c.left - 1)) out.push({ kind: 'text cut off', what: `${name(e)} ${said}`, by: `${Math.round(Math.max(r.right - c.right, c.left - r.left))}px` });
    }
    // (The Next line is one line: a step's name too long for it ends in "…", as a chip's does. So do a step's name and
    // what it is for in Contents, where the row's tooltip has the whole of each.)
    const box = e.closest('button, .btn, .seg, .opt, select, th, td');
    const told = clip?.matches('.map-row > *') && getComputedStyle(clip).textOverflow === 'ellipsis' && box.title.includes(clip.textContent);
    if (box && !told && !e.closest('.chips, .next b')) {
      const b = box.getBoundingClientRect();
      const by = Math.max(r.right - b.right, b.left - r.left, r.bottom - b.bottom, b.top - r.top);
      if (by > 1) out.push({ kind: 'label spills', what: `${name(box)} ${said}`, by: `${Math.round(by)}px` });
    }
  }
  // Controls: what shows of one lies over nothing that shows of another. A control none of which shows is left out.
  const controls = [];
  const rects = [];
  // (The names of the steps, while they are out, are meant to lie over the card: what is on it is not in the way of them.)
  const named = document.querySelector('.nb[data-outline="over"] .ol-box');
  for (const e of document.querySelectorAll('#nb button, #nb a[href], #nb input:not([type="radio"]), #nb select, #nb textarea, #nb summary, #nb label.opt, #nb label.seg')) {
    if (!shown(e) || (named && e.closest('.cell'))) continue;
    const r = showing(e);
    if (r.right - r.left <= 0.5 || r.bottom - r.top <= 0.5) continue;
    controls.push(e);
    rects.push(r);
  }
  for (let i = 0; i < controls.length; i++) {
    for (let j = i + 1; j < controls.length; j++) {
      if (controls[i].contains(controls[j]) || controls[j].contains(controls[i])) continue;
      const x = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left);
      const y = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top);
      if (x > 2 && y > 2) out.push({ kind: 'overlap', what: `${name(controls[i])} and ${name(controls[j])}`, by: `${Math.round(Math.min(x, y))}px` });
    }
  }
  // A control reaches out of its card where nothing between them clips it: the card has grown too small to hold it.
  for (const e of controls) {
    const card = e.closest('.cell');
    if (!card) continue;
    let held = false;
    for (let p = e.parentElement; p && p !== card.parentElement; p = p.parentElement) held ||= clips(p).some(Boolean);
    if (held) continue;
    const b = e.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const by = Math.max(b.right - c.right, c.left - b.left, b.bottom - c.bottom, c.top - b.top);
    if (by > 1) out.push({ kind: 'out of its card', what: name(e), by: `${Math.round(by)}px` });
  }
  // An empty field's placeholder fits the lines the field shows (one, for a box of one row).
  const pen = document.createElement('canvas').getContext('2d');
  for (const field of document.querySelectorAll('#nb input[placeholder], #nb textarea[placeholder]')) {
    if (!shown(field) || field.value) continue;
    const cs = getComputedStyle(field);
    pen.font = cs.font;
    const room = field.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const lines = Math.ceil(pen.measureText(field.placeholder).width / room);
    if (lines > (field.rows ?? 1)) out.push({ kind: 'placeholder cut off', what: `${name(field)} "${field.placeholder.slice(0, 28)}"`, by: `${lines} lines` });
  }
  if (document.documentElement.scrollWidth > full + 1) out.push({ kind: 'page wider than the frame', what: 'html', by: `${document.documentElement.scrollWidth - full}px` });
  return { style: document.documentElement.dataset.style, problems: out };
}
// In the page: looks in each of the styles in turn (or in the look it wears, for null), picked in the settings' row (it
// is there whether the settings are open or not), each with the page at its top once it has stopped moving there, and
// goes back to the first. stopped and shownProblems are the functions of those names.
async function lookIn(stopped, shownProblems, styles) {
  const pick = (style) => document.querySelector(`input[name="style"][value="${style}"]`).click();
  const seen = [];
  for (const style of styles ?? [null]) {
    if (style) pick(style);
    scrollTo(0, 0);
    await stopped();
    seen.push(shownProblems());
  }
  if (styles?.length > 1) {
    pick(styles[0]);
    await stopped();
  }
  return seen;
}
// [{ style: the look the page then wore, problems }], in one call.
const problemsIn = (frame, styles) => frame.evaluate(`(${lookIn})(${stopped}, ${shownProblems}, ${JSON.stringify(styles)})`);
// The same, in the look the page wears now.
const problems = async (frame) => (await problemsIn(frame, null))[0].problems;
// Waits until the page is as the student sees it: in the chat, the frame as tall as the page asks for, up to the chat's
// cap; and nothing on the page still moving, before and after that. context: the host context the page is in.
async function settled({ tab, frame, seen }, context) {
  const cap = context.displayMode === 'fullscreen' ? null : context.containerDimensions?.maxHeight ?? Infinity;
  const fits = async () => {
    const [asked, shows, height, inner] = [seen.sizes.at(-1), await content(frame), await frameHeight(tab), await frame.evaluate(() => innerHeight)];
    return { ok: inner === height && (cap === null || (Math.abs(asked - shows) <= 4 && Math.abs(height - Math.min(asked, cap)) <= 1)), asked, shows, height, inner };
  };
  await until(
    async () => {
      await steady(frame);
      const before = await fits();
      if (!before.ok) return before;
      await steady(frame);
      const after = await fits();
      return { ...after, ok: after.ok && JSON.stringify(after) === JSON.stringify(before) };
    },
    (f) => f.ok,
    'the frame to take the height the page asks for, and the page to stop moving',
  );
}

// Answers the open card's questions or problems one after another, and calls look(where) on each as it opens and
// after each thing done to it. A choice whose answer the lesson gives is first answered wrong and sure, then right;
// every second one right but not sure, which asks for a reason and then offers the tutor. An order with one item moved,
// or a diagram's labels all the same, is checked twice, so the answer shows. A typed problem is missed, then its hint and
// its worked solution are opened.
async function answerAll(frame, look, id, questions = []) {
  const card = now(frame);
  const primary = card.locator('[data-primary]');
  const check = async (level) => {
    const sure = card.locator('.sure').getByRole('radio', { name: level, exact: true });
    if (await sure.count()) await sure.check();
    await primary.click();
  };
  for (let k = 0; k < 12; k++) {
    const what = `${id}, number ${k + 1}`;
    if (k > 0) await look(`${what}, as it opens`);
    const options = await card.locator('.opt').count();
    const right = questions[k]?.options?.length === options && Number.isInteger(questions[k].answer) ? questions[k].answer : null;
    if (options > 0) {
      const notSure = right !== null && k % 2 === 1;
      await card.locator('.opt').nth(right === null ? 0 : notSure ? right : (right + 1) % options).click();
      await look(`${what}, an answer picked`);
      await check(notSure ? 'Not sure' : 'Sure');
      await look(`${what}, checked`);
      const why = card.locator('textarea.explain');
      if (await why.isVisible()) {
        await why.fill('Because the end of a range is left out.');
        await primary.click();
        await look(`${what}, explained`);
      } else if (right !== null && ['Try again', 'Check'].includes(await label(frame))) {
        if ((await label(frame)) === 'Try again') await primary.click();
        await card.locator('.opt').nth(right).click();
        await primary.click();
        await look(`${what}, right the second time`);
      }
    } else if ((await card.locator('.order-list, .label-picks').count()) > 0) {
      for (const go of ['checked', 'checked again']) {
        for (const pick of await card.locator('.label-picks select:enabled').all()) await pick.selectOption({ index: 1 });
        if (await card.locator('.order-list').count()) await card.locator('.order-list .moves > :enabled').first().click();
        await primary.click();
        await look(`${what}, ${go}`);
        if ((await label(frame)) !== 'Try again') break;
        await primary.click();
      }
    } else if (await card.locator('input.answer').first().isVisible()) {
      await card.locator('input.answer').first().fill('12345');
      await primary.click();
      await look(`${what}, checked`);
      for (const more of ['Need a hint?', 'Show solution']) {
        const button = card.getByRole('button', { name: more });
        if (await button.isVisible()) {
          await button.click();
          await look(`${what}, after ${more}`);
        }
      }
    } else return;
    if (!/^Next (question|problem)$/.test(await label(frame))) return;
    await primary.click();
  }
}

// Walks a lesson from its opening card to its recap, as a student would meet it, and at every stop calls look(where).
// A stop is a step as it opens, and what it shows once used: every question and problem (answerAll), each how-to step
// and Try it, a card's back, the algorithm mid-run and its practice, the code's line note and other language, the
// settings, and the recap's folds; then the steps by name, with how each went (Contents, or their names over the card),
// and Start over. blocks: the lesson's, for its answers.
async function walk(frame, look, blocks) {
  const open = (summary) => summary.evaluate((s) => (s.parentElement.open = true));
  for (let n = 0; n < 40; n++) {
    const id = await at(frame);
    await look(`${id}, as it opens`);
    const card = now(frame);
    const block = blocks.find((b) => `step-${b.id}` === id);
    if (id === 'step-recap') {
      for (const fold of await card.locator('details > summary').all()) await open(fold);
      await look(`${id}, its folds open`);
      await frame.locator((await frame.locator('#segs').isVisible()) ? '#segs' : '#map-btn').click();
      await look(`${id}, with Contents`);
      await frame.locator('#settings-btn').click();
      await frame.locator('#restart').getByRole('button', { name: 'Start over' }).click();
      await look(`${id}, with Start over asking before it clears`);
      return;
    } else if ((await card.locator('.algo').count()) > 0) {
      for (let k = 0; k < 6; k++) await card.getByRole('button', { name: 'Next move' }).click();
      for (const fold of await card.locator('.algo-folds summary').all()) await open(fold);
      await look(`${id}, mid-run with its folds open`);
      await card.getByRole('button', { name: 'Try one yourself' }).click();
      await look(`${id}, its practice`);
    } else if ((await card.locator('.step-list').count()) > 0) {
      for (let k = 0; k < 12 && (await label(frame)) === 'Next'; k++) {
        await card.locator('[data-primary]').click();
        await look(`${id}, how-to step ${k + 2}`);
      }
      if ((await label(frame)) === 'Try it') {
        await card.locator('[data-primary]').click();
        await look(`${id}, Try it`);
        await card.locator('.try-it input').fill('1');
        await card.locator('[data-primary]').click();
        await look(`${id}, Try it counted`);
      }
    } else if ((await card.locator('.card-face').count()) > 0) {
      await card.locator('[data-primary]').click();
      await look(`${id}, a card's back`);
    } else if ((await card.locator('.code-wrap').count()) > 0) {
      await until(() => card.locator('.py-down').isVisible(), Boolean, 'the step to say Python did not load');
      await look(`${id}, without Python`);
      const noted = card.locator('.code-gutter .ln.noted');
      if ((await noted.count()) > 0 && (await noted.first().isEnabled())) {
        await noted.first().click();
        await look(`${id}, a line's note`);
      }
      const tabs = card.locator('[role="tab"]');
      if ((await tabs.count()) > 1) {
        await tabs.nth(1).click();
        await look(`${id}, in another language`);
      }
    } else if ((await card.locator('.pro-compare').count()) > 0) {
      await open(card.locator('.pro-compare > summary'));
      await look(`${id}, the pro clip's fold open`);
    } else await answerAll(frame, look, id, block?.questions ?? block?.problems);
    if (n === 1) {
      await frame.locator('#settings-btn').click();
      await look(`${id}, with the settings open`);
      await frame.locator('#settings-btn').click();
    }
    await onward(frame);
  }
  assert.fail('the walk never reached the recap');
}

const STYLES = ['claude', 'paper', 'bold']; // Claude's look, which a panel starts in; Bold has the thickest lines and type
// What did not show whole in each of these walks (each [name, walk]), every walk taken before anything is said: each
// problem with the name of the walk it was in.
async function inAll(walks) {
  const found = [];
  for (const [named, walk] of walks) found.push(...(await walk()).map((p) => `${named}: ${p}`));
  return found;
}
// Python is not fetched here, so the browser says its script did not load; nothing else may go wrong.
const errors = (seen) => seen.errors.filter((e) => !/ERR_FAILED|Failed to load resource|jsdelivr/.test(e));

// Walks a lesson in a frame this wide and returns what did not show whole, each problem once: what it is, where it
// was first seen and in which of the styles. In fullscreen each stop is looked at in every style of the settings' row;
// inline the page wears Claude's look whatever the style, so once. Each stop is looked at once the page has settled.
// text: the settings' text size, if not Normal.
async function shownWhole(lesson, context, width, { change, text = null } = {}) {
  const host = await openLesson(lesson, context, { width, change });
  const { tab, frame, seen } = host;
  try {
    assert.equal(await frame.evaluate(() => innerWidth), width);
    if (text) {
      await frame.evaluate((size) => document.querySelector(`input[name="text"][value="${size}"]`).click(), text);
      assert.equal(await frame.evaluate(() => document.documentElement.dataset.text), text);
    }
    assert.deepEqual(await frame.locator('#style-pick input').evaluateAll((all) => all.map((o) => o.value)), STYLES, 'the styles to pick from');
    const styles = context.displayMode === 'fullscreen' ? STYLES : null;
    const found = new Map();
    let stops = 0;
    const look = async (where) => {
      stops += 1;
      // Beside the chat the frame keeps its height; in the chat it follows the page.
      if (context.displayMode !== 'fullscreen') await settled(host, context);
      const looks = await problemsIn(frame, styles);
      assert.deepEqual(looks.map((l) => l.style), styles ?? ['claude'], `the look at ${where}`);
      for (const { style, problems: here } of looks) {
        for (const p of here) {
          const key = `${p.kind}: ${p.what}`;
          if (!found.has(key)) found.set(key, { where, by: p.by, styles: new Set() });
          found.get(key).styles.add(style);
        }
      }
      // More room is Claude's to give beside the chat: the page's line about it is for the chat only.
      if (context.displayMode === 'fullscreen') assert.ok(await frame.locator('#room').isHidden(), `no "needs more room" line at ${where}`);
    };
    await walk(frame, look, results[lesson].args.lesson.blocks);
    assert.ok(stops >= results[lesson].args.lesson.blocks.length + 2, `every step was looked at (${stops} stops)`);
    assert.deepEqual(errors(seen), []);
    return [...found].map(([key, f]) => `${key} (${f.by}; first at ${f.where}; in ${[...f.styles].join(', ')})`);
  } finally {
    await tab.close();
  }
}

// The side panel opens at about half the chat's width and can be dragged down to about 320px; full screen is wider.
for (const width of [1200, 760, 620, 480, 390, 320]) {
  test(`beside the chat at ${width}px, every step of each example lesson shows whole in every style: nothing past the frame, cut off or overlapping`, { timeout: 300000 }, async () => {
    assert.deepEqual(await inAll(LESSONS.map((lesson) => [`${lesson} at ${width}px`, () => shownWhole(lesson, beside(width), width)])), []);
  });
}

// A name with no place to break, at the end of every text the student reads (a table's cells too, which scroll).
const LONG = 'a_rather_long_name_that_does_not_break_anywhere_at_all';
const TEXTS = ['text', 'front', 'back', 'name', 'q', 'because', 'hint', 'tip', 'mistake', 'caption', 'prompt', 'aspect'];
const LISTS = ['solution', 'cells', 'why', 'items', 'columns'];
function withLongWords(value, key = '') {
  if (typeof value === 'string') return TEXTS.includes(key) ? `${value} ${LONG}` : value;
  if (Array.isArray(value)) return value.map((v) => (typeof v === 'string' && LISTS.includes(key) ? `${v} ${LONG}` : withLongWords(v, key)));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, ['labels', 'shapes', 'code', 'also'].includes(k) ? v : withLongWords(v, k)]));
  return value;
}

test('a long word with no place to break still fits its card, in a narrow panel and a wide one: it breaks inside lists, cards and notes too', { timeout: 300000 }, async () => {
  const change = (lesson) => ({ ...lesson, blocks: withLongWords(lesson.blocks) });
  assert.ok(JSON.stringify(change(results['python-basics'].args.lesson)).split(LONG).length > 40, 'the word is in every kind of text');
  const walks = [320, 620].flatMap((width) => LESSONS.map((lesson) => [`${lesson} at ${width}px`, () => shownWhole(lesson, beside(width), width, { change })]));
  assert.deepEqual(await inAll(walks), []);
});

test('at the Larger text size every step still shows whole in the narrowest panel: a label or a count that is too long for one line wraps', { timeout: 300000 }, async () => {
  assert.deepEqual(await inAll(LESSONS.map((lesson) => [`${lesson} at 320px`, () => shownWhole(lesson, beside(320), 320, { text: 'larger' })])), []);
});

// In the side panel Claude reports a safe area inset on the edge next to the conversation, and asks views to keep
// their controls out of it. The page pads itself by the insets, so the narrowest panel is narrower still by that much.
test('the page keeps clear of a safe area on the side next to the chat: at 320px every step still shows whole, inside it', { timeout: 300000 }, async () => {
  const inset = { top: 0, right: 0, bottom: 0, left: 16 };
  assert.deepEqual(await inAll(LESSONS.map((lesson) => [`${lesson} at 320px, 16px kept clear on the left`, () => shownWhole(lesson, { ...beside(320), safeAreaInsets: inset }, 320)])), []);
});

test("in the chat every step still shows whole in Claude's look, at a chat's width and at the narrowest", { timeout: 300000 }, async () => {
  const walks = [760, 320].flatMap((width) => LESSONS.map((lesson) => [`${lesson} at ${width}px`, () => shownWhole(lesson, inChat(width), width)]));
  assert.deepEqual(await inAll(walks), []);
});

// The open card's parts as [left, top, width, height] in px, with left and top counted from the card's own corner.
const parts = (frame, sel) =>
  frame.evaluate((named) => {
    scrollTo(0, 0);
    const card = document.querySelector('.step[data-state="now"] .cell').getBoundingClientRect();
    const box = (s) => {
      const r = document.querySelector(`.step[data-state="now"] ${s}`).getBoundingClientRect();
      return [r.left - card.left, r.top - card.top, r.width, r.height].map(Math.round);
    };
    return { card: [card.width, card.height].map(Math.round), ...Object.fromEntries(Object.entries(named).map(([name, s]) => [name, box(s)])) };
  }, sel);

test('at 1200px the page keeps its full screen layout: a column as tall as the frame with cards 880px wide, the run beside its pseudocode, the 3D move beside its steps', { timeout: 120000 }, async () => {
  const wide = beside(1200);
  const quick = await openLesson('quicksort', wide, { width: 1200 });
  try {
    const { frame } = quick;
    assert.equal(await shownStyle(frame), 'claude');
    // The column fills the frame's height; the title is a caption; a card is 880px wide, with 24px inside its 1px
    // outline.
    assert.ok(await frame.evaluate(() => document.getElementById('nb').getBoundingClientRect().height === innerHeight), 'the column is as tall as the frame');
    assert.equal(await frame.locator('#title-h').evaluate((h) => getComputedStyle(h).fontSize), '14px');
    assert.equal((await parts(frame, {})).card[0], 880);
    assert.equal(await now(frame).locator('.cell').evaluate((c) => getComputedStyle(c).paddingLeft), '24px');
    // The run: the bars at their full height, with the pseudocode beside them.
    await walkTo(frame, 'run');
    const run = await parts(frame, { bars: '.bars', code: '.pseudo' });
    assert.equal(run.card[0], 880);
    assert.deepEqual([run.bars[0], run.bars[2], run.bars[3]], [25, 496, 220]);
    assert.ok(run.code[0] >= run.bars[0] + run.bars[2] && run.code[1] < run.bars[1] + run.bars[3], `the pseudocode beside the bars: ${JSON.stringify(run)}`);
    assert.ok(await frame.locator('#room').isHidden());
    assert.deepEqual(errors(quick.seen), []);
  } finally {
    await quick.tab.close();
  }
  const bali = await openLesson('balisong-y2k', wide, { width: 1200 });
  try {
    const { frame } = bali;
    // The 3D move's own card: a stage across the card, 430px tall.
    await walkTo(frame, 'move');
    const move = await parts(frame, { stage: '.rig-stage' });
    assert.deepEqual([move.stage[0], move.stage[2], move.stage[3]], [25, 830, 430]);
    // The how-to steps: the model, as tall as its own card's, with the list beside it, 24px from it.
    await walkTo(frame, 'how');
    const how = await parts(frame, { figure: '.steps-rig', stage: '.steps-rig .rig-stage', list: '.steps-walk' });
    assert.deepEqual([how.figure[0], how.figure[2]], [25, 431]);
    assert.deepEqual([how.stage[2], how.stage[3]], [431, 430]);
    assert.deepEqual([how.list[0], how.list[2]], [480, 375]);
    assert.equal(how.list[1], how.figure[1], 'side by side');
    assert.deepEqual(errors(bali.seen), []);
  } finally {
    await bali.tab.close();
  }
});

// The page as shown: the bottom of its last visible part, plus the column's padding below it.
const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
const frameHeight = (tab) => tab.evaluate(() => Math.round(document.getElementById('f').getBoundingClientRect().height));
const frameWidth = (tab, px) => tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
// A picture of the page beside the chat, saved when SHOTS names a folder. A panel scrolls a page taller than it; for
// the picture the panel is as tall as the page, so the whole step shows.
async function shootBeside({ tab, frame, setContext }, name, width) {
  if (!SHOTS) return;
  const panel = async (height) => {
    await tab.setViewportSize({ width: 800, height });
    setContext({ containerDimensions: { width, height } });
    await until(() => frame.evaluate(() => innerHeight), (h) => h === height, `a panel ${height}px tall`);
  };
  await panel(Math.max(HEIGHT, await content(frame)));
  await shoot(tab, frame, name);
  await panel(HEIGHT);
}

test("a lesson that opens in the chat and is then shown beside it keeps its place and its answers; in the chat it wears Claude's look in a frame as tall as the step, and only there says a step needs more room", { timeout: 120000 }, async () => {
  const host = await openLesson('quicksort', inChat(760), { width: 760 });
  const { tab, frame, seen, setContext } = host;
  try {
    const cap = inChat(760).containerDimensions.maxHeight;
    const quiz = results.quicksort.args.lesson.blocks.find((b) => b.type === 'quiz');
    // In the chat: Claude's look, and a frame as tall as the card.
    assert.equal(await shownStyle(frame), 'claude');
    await until(async () => ({ frame: await frameHeight(tab), page: await content(frame) }), (h) => Math.abs(h.frame - h.page) <= 4 && h.page < cap, 'the frame as tall as the opening card');
    await press(frame);
    await until(async () => ({ frame: await frameHeight(tab), page: await content(frame) }), (h) => Math.abs(h.frame - h.page) <= 4 && h.page < cap, 'the frame as tall as the first step');
    assert.ok(await frame.locator('#room').isHidden(), 'a step that fits has no line');
    // The run is taller than the chat lets a view be: the line, and the frame at the cap.
    await walkTo(frame, 'run');
    await until(() => frame.locator('#room').isVisible(), Boolean, 'the "needs more room" line on the run');
    await until(() => frameHeight(tab), (h) => h === cap, 'the frame at the cap');
    // An answer, to be kept.
    await walkTo(frame, quiz.id);
    await now(frame).locator('.opt').nth(quiz.questions[0].answer).click();
    await checkAs(frame, 'Sure');
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the answer marked');

    // Claude moves the view into its side panel: the mode reads fullscreen, at the panel's width and height.
    await frameWidth(tab, 620);
    setContext(beside(620));
    await until(() => frameHeight(tab), (h) => h === HEIGHT, "the panel's height");
    assert.equal(await shownStyle(frame), 'claude', "Claude's look, until another style is picked");
    assert.equal(await at(frame), `step-${quiz.id}`, 'the same step');
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/, 'with its answer');
    assert.equal(await frame.evaluate(() => innerWidth), 620);
    assert.deepEqual(await problems(frame), []);
    assert.ok(await frame.evaluate(() => document.getElementById('nb').getBoundingClientRect().height >= innerHeight), 'the page fills the panel');
    await shootBeside(host, 'side', 620);
    // Another style, picked there.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Bold' }).click();
    assert.equal(await shownStyle(frame), 'bold');
    await frame.locator('#settings-btn').click();
    // Dragged to its narrowest, the page follows: the phone's thin step bar, and the same step.
    await frameWidth(tab, 320);
    setContext(beside(320));
    await until(() => frame.evaluate(() => innerWidth), (w) => w === 320, 'the narrowest panel');
    assert.equal(await at(frame), `step-${quiz.id}`);
    assert.equal(await shownStyle(frame), 'bold');
    assert.deepEqual(await problems(frame), []);
    assert.ok(await frame.locator('#segs').isVisible() && (await frame.locator('#chips').isHidden()), 'the thin bar of segments, by width');
    await shootBeside(host, 'side-narrow', 320);
    // The run again, beside the chat: no line, whatever its height.
    await frame.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true })));
    await until(() => at(frame), (id) => id === 'step-run', 'the run');
    assert.ok(await frame.locator('#room').isHidden(), 'no "needs more room" line beside the chat');
    assert.deepEqual(await problems(frame), []);

    // The page's own button goes back to the chat, on a click: Claude's look again, and the line on the run.
    const back = frame.locator('#full-btn');
    assert.equal(await back.getAttribute('aria-label'), 'Back to the chat');
    await frameWidth(tab, 760);
    await back.click();
    await until(() => seen.modes, (m) => m.length === 1, 'the request');
    assert.deepEqual(seen.modes, ['inline']);
    setContext(inChat(760)); // the chat's width and cap come with the mode
    await until(() => shownStyle(frame), (style) => style === 'claude', "Claude's look in the chat");
    await until(() => frame.locator('#room').isVisible(), Boolean, 'the line, back in the chat');
    assert.equal(await back.getAttribute('aria-label'), 'Expand');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('the lesson page tells the host it shows inline and in fullscreen; the practice page inline only, so it stays in the chat and offers no full screen', { timeout: 60000 }, async () => {
  const offered = { ...inChat(760), availableDisplayModes: BOTH };
  // The lesson, at the address teach names.
  const lesson = await openLesson('quicksort', offered, { width: 760 });
  try {
    assert.deepEqual(lesson.bridge.getAppCapabilities().availableDisplayModes, BOTH);
    assert.ok(await lesson.frame.locator('#full-btn').isVisible(), 'a full screen button on the lesson');
  } finally {
    await lesson.tab.close();
  }

  // More practice, at the address practice names: the same page, told to stay in the chat.
  const { tools } = await client.listTools();
  const address = tools.find((t) => t.name === 'practice')._meta.ui.resourceUri;
  const page = (await client.readResource({ uri: address })).contents[0];
  assert.deepEqual(page._meta.ui.availableDisplayModes, ['inline']);
  const args = {
    research: results.quicksort.args.research,
    problems: [
      { kind: 'number', q: 'A coach lines up 5 runners already sorted by time and partitions them with the slowest as the pivot, again and again. How many comparisons with a pivot in all?', answer: 10, solution: ['4 + 3 + 2 + 1 = 10.'] },
      { kind: 'number', q: 'The same coach lines up 7 runners already sorted by time. How many comparisons with a pivot now?', answer: 21, solution: ['6 + 5 + 4 + 3 + 2 + 1 = 21.'] },
    ],
    sources: [2],
  };
  const result = await client.callTool({ name: 'practice', arguments: args });
  assert.notEqual(result.isError, true, result.content?.[0]?.text);
  const { tab, frame, bridge, seen } = await openHost(CAPS, offered, { width: 760, page: page.text });
  try {
    assert.deepEqual(bridge.getAppCapabilities().availableDisplayModes, ['inline'], 'the page says what its address says');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    assert.ok(await frame.locator('#full-btn').isHidden(), 'no full screen button on the opening card');
    await press(frame);
    assert.equal(await at(frame), 'step-practice');
    assert.ok(await frame.locator('#full-btn').isHidden(), 'nor in the step bar');
    assert.equal(await shownStyle(frame), 'claude', "Claude's look, in the chat");
    // The whole lesson is not offered: the chat caps the view, and there is no full screen to open it in.
    await frame.locator('#settings-btn').click();
    assert.ok(await frame.locator('label.seg', { hasText: 'Whole lesson' }).isHidden(), 'no choice of the whole lesson');
    assert.equal(await frame.locator('.step[data-state="now"]').count(), 1, 'one step at a time');
    assert.deepEqual(seen.modes, [], 'no display mode was asked for');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The 3D model's picture, as shown but for its words: how many of its pixels are not the paper it stands on, along its edges (the
// corners are rounded off, so left out) and in all. The paper's own squares are up to 35 off its ground, and every part and its
// ink line 70 and more. A move that swings out of the picture shows on
// its edges.
async function drawnIn(tab, canvas) {
  const png = await canvas.screenshot({ style: '.rig-stage > .caption, .rig-names { visibility: hidden; }' });
  const ground = await canvas.evaluate((c) => getComputedStyle(c.parentElement).backgroundColor.match(/[\d.]+/g).map(Number));
  return tab.evaluate(async ([b64, ground]) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    const drawn = (x, y) => ground.some((v, k) => Math.abs(d[4 * (y * img.width + x) + k] - v) > 40);
    let [edges, all] = [0, 0];
    for (let y = 14; y < img.height - 14; y++) {
      for (let x = 14; x < img.width - 14; x++) all += drawn(x, y) ? 1 : 0;
      for (const x of [1, 2, img.width - 3, img.width - 2]) edges += drawn(x, y) ? 1 : 0;
    }
    for (let x = 14; x < img.width - 14; x++) for (const y of [1, 2, img.height - 3, img.height - 2]) edges += drawn(x, y) ? 1 : 0;
    return { edges, all };
  }, [png.toString('base64'), ground]);
}
// The picture's size on the page, and the size it was drawn at.
const picture = (frame) =>
  now(frame)
    .locator('.rig-canvas')
    .evaluate((c) => ({ shown: [c.clientWidth, c.clientHeight], drawn: [c.width / devicePixelRatio, c.height / devicePixelRatio] }));

test('the 3D move stays in its picture in a narrow panel, and the picture is drawn again when only its height changes', { timeout: 120000 }, async () => {
  // At 320px the stage is wider than it is tall, and no pose reaches its edge.
  const narrow = await openLesson('balisong-y2k', beside(320), { width: 320 });
  try {
    const rig = results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'rig');
    await walkTo(narrow.frame, rig.id);
    const canvas = now(narrow.frame).locator('.rig-canvas');
    const { shown } = await until(() => picture(narrow.frame), (p) => p.shown[1] > 0 && p.drawn.join() === p.shown.join(), 'the model drawn at its size');
    assert.ok(shown[0] > shown[1] && shown[1] >= 180, `a picture's shape, not a tall strip: ${shown.join(' by ')}px`);
    for (let pose = 0; pose < rig.keyframes.length; pose++) {
      await narrow.frame.evaluate(() => scrollTo(0, 0));
      const { edges, all } = await drawnIn(narrow.tab, canvas);
      assert.ok(all > 200, `pose ${pose + 1} is drawn (${all} pixels of it)`);
      assert.equal(edges, 0, `pose ${pose + 1} is clear of the picture's edges`);
      if (pose < rig.keyframes.length - 1) await now(narrow.frame).getByRole('button', { name: 'Next pose' }).click();
    }
    // The how-to steps follow the width too, as on a phone: the model above the list, as wide as its rows, staying in
    // view while it scrolls.
    await walkTo(narrow.frame, results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'steps').id);
    const how = await now(narrow.frame).evaluate((card) => {
      const model = card.querySelector('.steps-rig').getBoundingClientRect();
      const row = card.querySelector('.step-list .btn-row').getBoundingClientRect();
      return { sticks: getComputedStyle(card.querySelector('.steps-rig')).position, above: model.bottom <= row.top + 1, asWide: [model.left - row.left, model.right - row.right].every((px) => Math.abs(px) <= 1) };
    });
    assert.deepEqual(how, { sticks: 'sticky', above: true, asWide: true });
  } finally {
    await narrow.tab.close();
  }

  // In the chat the stage is kept short. Moved beside the chat at the same width, only its height changes: the model is
  // drawn at the new shape, not stretched. (Beside the chat the page leaves the room a scrollbar takes: here one takes
  // none, as on a Mac or a phone.)
  const { tab, frame, setContext } = await openLesson('balisong-y2k', inChat(760), { width: 760 });
  try {
    await frame.evaluate(() => (document.head.appendChild(document.createElement('style')).textContent = ':root, body::after { scrollbar-width: none !important; }'));
    await walkTo(frame, results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'rig').id);
    const inline = await until(() => picture(frame), (p) => p.shown[1] > 0 && p.drawn.join() === p.shown.join(), 'the model drawn in the chat');
    setContext(beside(760));
    const moved = await until(() => picture(frame), (p) => p.shown[1] > inline.shown[1], 'the taller stage');
    assert.equal(moved.shown[0], inline.shown[0], 'the same width');
    await until(() => picture(frame), (p) => p.drawn.join() === p.shown.join(), 'the model drawn again at its new shape');
  } finally {
    await tab.close();
  }
});

// "About this view", open at the foot of the settings: its rows as { name: value }.
async function about(frame) {
  if (await frame.locator('#settings').isHidden()) await frame.locator('#settings-btn').click();
  const fold = frame.locator('#about');
  if (!(await fold.evaluate((d) => d.open))) await fold.locator('summary').click();
  await until(() => fold.locator('dt').count(), (n) => n > 0, 'the rows of About this view');
  return Object.fromEntries(await fold.locator('#about-list > div').evaluateAll((rows) => rows.map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent])));
}

test('About this view, at the foot of the settings, lists what the host told the page and follows it as it changes; Copy gives it as text; nothing of the student is in it', { timeout: 120000 }, async () => {
  const { tools } = await client.listTools();
  const teach = tools.find((t) => t.name === 'teach');
  const told = { ...inChat(760), safeAreaInsets: { top: 0, right: 0, bottom: 12, left: 0 }, userAgent: 'stand-in chat', locale: 'en-NZ', timeZone: 'Pacific/Auckland', toolInfo: { id: 7, tool: teach } };
  const host = await openLesson('quicksort', told, { width: 760 });
  const { tab, frame, bridge, seen, setContext } = host;
  try {
    await press(frame);
    await about(frame);
    await settled(host, told); // the frame grows as the fold opens, and the rows follow it
    const rows = await about(frame);
    assert.deepEqual(rows, {
      Page: `Visualize lesson page ${bridge.getAppVersion().version}`,
      Address: teach._meta.ui.resourceUri,
      'Opened by': 'teach',
      'Page can show': 'inline, fullscreen',
      Host: 'host test 0.0.0 (stand-in chat)',
      Platform: 'web · touch no · hover yes',
      'Display mode': 'inline',
      'Modes on offer': 'inline, fullscreen',
      Container: 'width 760 · max height 600',
      Window: `760 × ${await frame.evaluate(() => innerHeight)}`,
      'Safe area': 'top 0 · right 0 · bottom 12 · left 0',
      Theme: 'dark',
      'Style variables': `${Object.keys(TOKENS).length}, fonts no`,
      Messages: 'yes, text',
      'Model context': 'yes, text',
      'Server tools': 'yes',
      'Server resources': 'no',
      Sampling: 'no',
      'Open links': 'yes',
      Permissions: 'camera',
      'Also offered': 'logging',
    });
    assert.match(rows.Page, /\d+\.\d+\.\d+$/);
    assert.deepEqual(await problems(frame), [], 'the open fold fits the frame');

    // The host moves the view beside the chat and its window narrows: the rows follow.
    await frameWidth(tab, 620);
    setContext({ ...beside(620), safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 8 } });
    await until(() => about(frame), (r) => r['Display mode'] === 'fullscreen' && r.Window === `620 × ${HEIGHT}`, 'the rows after the move');
    const moved = await about(frame);
    assert.equal(moved.Container, `width 620 · height ${HEIGHT}`);
    assert.equal(moved['Safe area'], 'top 0 · right 0 · bottom 0 · left 8');
    assert.equal(moved.Window, `620 × ${HEIGHT}`);
    assert.deepEqual(await problems(frame), []);
    await shootBeside(host, 'side-report', 620);

    // Copy: this frame may not write to the clipboard, so the text shows in a box, selected, to copy by hand.
    const text = ['About this view', ...Object.entries(moved).map(([name, value]) => `${name.padEnd(17)}${value}`)].join('\n');
    const box = frame.locator('#about-text');
    assert.ok(await box.isHidden(), 'no box before Copy');
    await frame.locator('#about-copy').click();
    await until(() => box.isVisible(), Boolean, 'the text to copy');
    assert.equal(await box.inputValue(), text);
    assert.deepEqual(await box.evaluate((b) => [document.activeElement === b, b.selectionStart, b.selectionEnd === b.value.length, b.scrollTop]), [true, 0, true, 0], 'selected from its first line, ready to copy');
    assert.match(await frame.locator('#about-note').textContent(), /Copy it from the box/);
    assert.deepEqual(await problems(frame), []);
    // Where the frame may, Copy puts the same text on the clipboard, and the box goes.
    await frame.evaluate(() => {
      const yes = { allowsFeature: (f) => f === 'clipboard-write' };
      Object.defineProperty(document, 'permissionsPolicy', { value: yes });
      Object.defineProperty(document, 'featurePolicy', { value: yes });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => void (window.copied = t) } });
    });
    await frame.locator('#about-copy').click();
    await until(() => frame.evaluate(() => window.copied ?? null), (t) => t !== null, 'the clipboard');
    assert.equal(await frame.evaluate(() => window.copied), text);
    await until(() => frame.locator('#about-note').textContent(), (t) => t === 'Copied.', 'the note');
    assert.ok(await box.isHidden());

    // Nothing of the student: not the lesson, the research, their language or their time zone.
    const { args } = results.quicksort;
    for (const mine of [args.lesson.topic, args.research, 'en-NZ', 'Auckland', 'Quicksort']) assert.ok(!text.includes(mine), `"${mine}" is not in it`);
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }

  // A host that tells less, in the narrowest frame: each row says so, and the fold still fits.
  const bare = await openHost({}, { displayMode: 'inline' }, { width: 320 });
  try {
    await bare.bridge.sendToolResult(results.quicksort.result);
    await opened(bare.frame);
    await press(bare.frame);
    const rows = await about(bare.frame);
    assert.equal(rows.Address, 'not given');
    assert.equal(rows['Opened by'], 'not given');
    assert.equal(rows.Container, 'not given');
    assert.equal(rows['Safe area'], 'not given');
    assert.equal(rows.Theme, 'not given');
    assert.equal(rows.Platform, 'not given');
    assert.equal(rows['Modes on offer'], 'not given');
    assert.equal(rows['Style variables'], '0, fonts no');
    assert.deepEqual([rows.Messages, rows['Model context'], rows['Server tools'], rows.Sampling, rows['Open links']], ['no', 'no', 'no', 'no', 'no']);
    assert.deepEqual([rows.Permissions, rows['Also offered']], ['not given', 'nothing else']);
    await settled(bare, { displayMode: 'inline' });
    assert.deepEqual(await problems(bare.frame), [], 'the fold fits 320px');
    assert.deepEqual(bare.seen.errors, []);
  } finally {
    await bare.tab.close();
  }
});

test("beside a light chat the lesson takes Claude's light colours, and the settings with About this view read on them", { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await openLesson('quicksort', beside(620, 'light'), { width: 620 });
  try {
    const quiz = results.quicksort.args.lesson.blocks.find((b) => b.type === 'quiz');
    await walkTo(frame, quiz.id);
    await now(frame).locator('.opt').nth(quiz.questions[0].answer).click();
    await checkAs(frame, 'Sure');
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the answer marked');
    assert.deepEqual(await frame.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.style]), ['light', 'claude']);
    assert.ok(await hostColours(frame), "on Claude's own colours");
    assert.deepEqual(await problems(frame), []);
    await shoot(tab, frame, 'side-light');
    // The settings with the report's names and values, on what is behind them: 4.5:1 or better on every colour Claude
    // may have behind the page, which paints none of its own.
    const report = Object.keys(await about(frame)).length;
    const { low, texts } = await lowContrast(frame, '#settings', CHATS.light);
    assert.deepEqual(low, []);
    assert.ok(texts >= 2 * report + 15, `${texts} texts measured`);
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});
