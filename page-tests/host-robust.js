// npm run test:host (with the other page-tests/host*.js files)
//
// Code and diagrams on any screen and network: when Python can't load, a code step says so in plain words and offers a
// way on; the keyboard can leave the code editor; code wider than its box shows there is more; the Larger text setting
// reaches the answers, code, fields, tables and cards; diagram labels stay readable on a phone.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, primary, opened, shoot, client } from './harness.js';

useHost();

// The Python lesson, taught once (useHost teaches the other examples).
let python;
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  python = { args: { research: saved.structuredContent.research, lesson: ex.lesson }, result: taught };
});

// Straight to a step by its chip in the step bar, which shows once past the opening card.
async function jump(frame, id) {
  if (await frame.locator('#bar').isHidden()) await primary(frame).click();
  const ids = await frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id));
  await frame.locator('.chip').nth(ids.indexOf(`step-${id}`)).click();
  assert.equal(await now(frame).getAttribute('id'), `step-${id}`);
}
// Errors other than the requests a test blocks on purpose.
const unexpected = (seen) => seen.errors.filter((e) => !/net::ERR_FAILED/.test(e));

test("when Python can't load, a code step says so in one plain line, can try again, and can ask Claude to check the guess", { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ message: { text: {} }, updateModelContext: { text: {} } });
  try {
    // The CDN that Python comes from is blocked, as on some school and office networks.
    const cdn = [];
    await tab.route(/cdn\.jsdelivr\.net/, (route) => {
      cdn.push(route.request().url());
      return route.abort();
    });
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    await jump(frame, 'predict-list');
    const step = now(frame);
    const down = step.locator('.py-down');
    await down.waitFor({ timeout: 30000 });
    assert.equal(await down.locator('.py-down-h').textContent(), "Python didn't load, so this can't run here.");
    assert.equal(await step.locator('.status').textContent(), '', 'no other line about it');
    // What the browser said is folded away.
    const more = down.locator('details');
    assert.equal(await more.evaluate((d) => d.open), false);
    assert.match(await more.textContent(), /Details.*pyodide/s);
    assert.ok(await more.locator('.msg-detail').isHidden(), 'the raw error is folded');

    // Run to check stays off, with the reason beside it, even with a guess typed.
    await step.locator('.code-guess').fill('4 pear');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true');
    assert.equal(await step.locator('.why-off').textContent(), "Python isn't loaded");

    // Claude can check the guess instead: the message has the code and the guess.
    await down.getByRole('button', { name: 'Ask Claude to check my guess' }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the message to the chat');
    assert.match(seen.messages[0], /fruits = \['fig', 'kiwi', 'lime'\]\nfruits\.append\('pear'\)\nprint\(len\(fruits\), fruits\[-1\]\)/);
    assert.match(seen.messages[0], /My guess[^\n]*\n```\n4 pear\n```/);
    await until(() => down.locator('[role="status"]').textContent(), (t) => /Sent to the chat/.test(t), 'the sent note');

    // Try again builds a new runner: it tries a worker again (this host has none, so the old runner had moved to the
    // page), and asks the CDN again.
    await frame.evaluate(() => {
      window.__workers = 0;
      const Real = window.Worker;
      window.Worker = class extends Real {
        constructor(...args) {
          window.__workers += 1;
          super(...args);
        }
      };
    });
    const asked = cdn.length;
    await down.getByRole('button', { name: 'Try again' }).click();
    await until(() => frame.evaluate(() => window.__workers), (n) => n === 1, 'a new runner trying a worker');
    await until(() => cdn.length, (n) => n > asked, 'Python asked for again');
    await down.waitFor({ state: 'visible' });
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'still off while Python is not loaded');
    await shoot(tab, frame, 'robust-python-failed');
    assert.deepEqual(unexpected(seen), []);
  } finally {
    await tab.close();
  }
});

// The frame as wide as a phone (the host page keeps its own width).
const phone = (tab, width = 390) => tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), width);
// Python is left loading: these tests are about the code, not running it.
const pythonLoading = (tab) => tab.route(/cdn\.jsdelivr\.net/, () => {});

test('code wider than its box shows a fade at the right edge and a note to swipe, at any width; on a phone code is 13px, its line numbers level', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    await pythonLoading(tab);
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    await jump(frame, 'predict-list');
    const step = now(frame);
    const panel = step.locator('.lang-panel:not([hidden])');
    const cue = () =>
      panel.evaluate((p) => {
        const wrap = p.querySelector('.code-wrap');
        const after = getComputedStyle(wrap, '::after');
        return { fade: wrap.classList.contains('more') && after.content !== 'none' && /gradient/.test(after.backgroundImage), note: p.querySelector('.code-more')?.checkVisibility() ?? false };
      });
    // The Python fits the box here; the Java beside it doesn't.
    assert.deepEqual(await cue(), { fade: false, note: false });
    await step.getByRole('tab', { name: 'Java', exact: true }).click();
    assert.deepEqual(await cue(), { fade: true, note: true });
    assert.match(await panel.locator('.code-more').textContent(), /^Swipe the code sideways/);
    // At the end of the line, nothing is hidden: the fade goes, the note stays.
    await panel.locator('.code-alt').evaluate((pre) => pre.scrollTo({ left: pre.scrollWidth }));
    await until(cue, (c) => !c.fade && c.note, 'the fade to go at the end');

    // On a phone: code at 13px, each line number level with its line.
    await phone(tab);
    await step.getByRole('tab', { name: 'Python', exact: true }).click();
    const rows = await panel.evaluate((p) => {
      const ta = p.querySelector('.code-edit');
      const cs = getComputedStyle(ta);
      const top = ta.getBoundingClientRect().top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
      const lh = parseFloat(cs.lineHeight);
      return { size: cs.fontSize, lh, off: [...p.querySelectorAll('.ln')].map((b, k) => [b.getBoundingClientRect().top - (top + k * lh), b.getBoundingClientRect().height - lh]) };
    });
    assert.equal(rows.size, '13px');
    for (const [dy, dh] of rows.off) assert.ok(Math.abs(dy) < 0.5 && Math.abs(dh) < 0.5, `line numbers level with the lines: ${JSON.stringify(rows)}`);
    // These three lines fit at 13px; a longer one typed in an editor brings the cue.
    assert.deepEqual(await cue(), { fade: false, note: false });
    await jump(frame, 'squares');
    const code = now(frame).locator('.code-edit');
    await code.fill('for n in range(1, 6):\n    print(n, n * n, "is the square of", n)');
    // Typing keeps the caret in view, at the end of the long line: the note shows, and the fade once back at the start.
    assert.deepEqual(await cue(), { fade: false, note: true });
    await code.evaluate((ta) => {
      ta.blur();
      ta.scrollLeft = 0;
    });
    await until(cue, (c) => c.fade && c.note, 'the fade with the line start in view');
    await shoot(tab, frame, 'robust-code-phone');
    await code.fill('for n in range(1, 6):\n    print(n * n)');
    assert.deepEqual(await cue(), { fade: false, note: false });
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// What the student reads closely, and its size in px at the Normal text size: the sizes the page had before Larger
// reached them. Larger is 1.25 times each.
const READ = {
  option: ['#step-check .opt', 16],
  'how sure': ['#step-check .btn-sure', 16],
  code: ['#step-predict-list .code-edit', 15],
  'code in another language': ['#step-predict-list .code-alt', 15],
  'line number': ['#step-predict-list .ln', 12.5],
  guess: ['#step-predict-list .code-guess', 16],
  answer: ['#step-practice .answer', 16],
  'table cell': ['#step-strlist .compare td', 15],
  'table heading': ['#step-strlist .compare thead th', 19],
  'card front': ['#step-cards .card-face .front', 20],
  'card back': ['#step-cards .card-face .back', 18],
  'cycle card': ['#step-loop .stage-card .name', 19],
  chip: ['.chip', 14],
  'language tab': ['#step-predict-list [role="tab"]', 14],
};
const sizes = (frame) =>
  frame.evaluate((read) => {
    const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]);
    const out = {};
    for (const [name, [sel]] of Object.entries(read)) out[name] = px(document.querySelector(sel), 'fontSize');
    const ln = document.querySelector('#step-predict-list .ln');
    out.rows = [px(ln, 'height'), px(document.querySelector('#step-predict-list .code-edit'), 'lineHeight')];
    return out;
  }, READ);

test('the Larger text setting scales the options, how sure, code with its line numbers, fields, tables and cards; Normal sizes stay', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    await pythonLoading(tab);
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    await primary(frame).click();
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
    const normal = await sizes(frame);
    for (const [name, [, px]] of Object.entries(READ)) assert.equal(normal[name], px, `${name} at Normal`);
    assert.deepEqual(normal.rows, [25.5, 25.5], 'a line number row is a code line high');
    await frame.locator('label.seg', { hasText: 'Larger' }).click();
    const larger = await sizes(frame);
    for (const [name, [, px]] of Object.entries(READ)) assert.ok(Math.abs(larger[name] - px * 1.25) < 0.05, `${name} at Larger: ${larger[name]}px, not ${px * 1.25}px`);
    assert.ok(Math.abs(larger.rows[0] - 25.5 * 1.25) < 0.05 && Math.abs(larger.rows[1] - 25.5 * 1.25) < 0.05, `rows ${larger.rows}`);
    console.log(`Text sizes, Normal → Larger (px): ${Object.keys(normal).map((k) => `${k} ${normal[k]} → ${larger[k]}`).join('; ')}`);
    // On a phone the three how-sure buttons still hold their words.
    await phone(tab);
    const spill = await frame.evaluate(() => [...document.querySelectorAll('#step-check .btn-sure')].map((b) => b.scrollWidth - b.clientWidth));
    assert.deepEqual(spill, [0, 0, 0], 'no label spills out of its button');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// How far text runs past the right edge of its card, in px (0: it stays inside), leaving out tables, which scroll.
const spillPast = (cell) =>
  cell.evaluate((c) => {
    const edge = c.getBoundingClientRect().right;
    let worst = 0;
    const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim() || n.parentElement.closest('.table-scroll') || !n.parentElement.checkVisibility()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const box of r.getClientRects()) worst = Math.max(worst, box.right - edge);
    }
    return Math.round(worst);
  });
// Words in a table that were broken across two lines.
const brokenWords = (table) =>
  table.evaluate((t) => {
    const broken = [];
    const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        if (new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1) broken.push(m[0]);
      }
    }
    return broken;
  });

test('on a phone a long link or name wraps inside its card, and a compare table still scrolls with its words whole', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const lesson = structuredClone(base.lesson);
    const note = lesson.blocks.find((b) => b.type === 'note');
    note.text += ' More: https://en.wikipedia.org/wiki/Quicksort#Lomuto_partition_scheme_and_its_worst_case_input';
    const quiz = lesson.blocks.find((b) => b.type === 'quiz');
    const q = quiz.questions.find((x) => x.options);
    const long = q.answer === 0 ? 1 : 0;
    q.options[long] = 'partition_around_the_last_item_as_the_pivot_every_time';
    // A table wider than a phone, with long words.
    const cmp = lesson.blocks.find((b) => b.type === 'compare');
    cmp.columns = ['Quicksort', 'Mergesort', 'Heapsort'];
    cmp.rows = [
      { aspect: 'Comparisons', cells: ['n log n on average', 'n log n always', 'n log n always'] },
      { aspect: 'Worst case', cells: ['unpredictable inputs', 'guaranteed', 'guaranteed'] },
    ];
    await phone(tab);
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson } });
    await opened(frame);
    await primary(frame).click();
    assert.equal(await now(frame).getAttribute('id'), `step-${note.id}`);
    assert.equal(await spillPast(now(frame).locator('.cell')), 0, 'the link stays in the card');
    await jump(frame, cmp.id);
    const scroller = now(frame).locator('.table-scroll');
    assert.ok(await scroller.evaluate((s) => s.scrollWidth > s.clientWidth), 'the table scrolls sideways');
    assert.deepEqual(await brokenWords(scroller), [], 'no word in the table is broken');
    await jump(frame, quiz.id);
    assert.match(await now(frame).locator('.opt').nth(long).textContent(), /partition_around/);
    assert.equal(await spillPast(now(frame).locator('.cell')), 0, 'the long option stays in the card');
    assert.equal(await frame.evaluate(() => getComputedStyle(document.querySelector('.cell')).overflowWrap), 'break-word');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
