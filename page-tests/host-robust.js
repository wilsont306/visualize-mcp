// npm run test:host (with the other page-tests/host*.js files)
//
// Code and diagrams on any screen and network: when Python can't load, a code step says so in plain words and offers a
// way on; the keyboard can leave the code editor; code wider than its box shows there is more; the Larger text setting
// reaches the answers, code, fields, tables and cards; diagram labels stay readable on a phone.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, load, openHost, until, now, primary, opened, shoot, client } from './harness.js';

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
