// H6: a host that never answers sendMessage, and one that turns a message down late, while the student works on.
import { launch, open, show, state, log, press, H, sleep, goTo } from './lib.mjs';
const browser = await launch();
const pickAsk = async (frame, k = 0) => { await frame.locator('#ask-btn').click(); const rows = frame.locator('.ask-list:not([hidden]) .btn-row'); const n = await rows.count(); if (!n) return 0; await rows.nth(k).click(); return n; };
const tutor = (frame) => frame.evaluate(() => { const b = document.getElementById('tutor'); return { shown: !b.hidden && b.offsetParent !== null, note: document.getElementById('tutor-note').textContent, copy: !document.getElementById('copy').hidden, in: b.parentElement.id || b.parentElement.className }; });
try {
  { // never answers
    const host = await open(browser, { width: 717, on: { message: () => new Promise(() => {}) } });
    const { frame, seen } = host;
    await show(host, 'python-basics');
    await press(frame);
    log('questions', await pickAsk(frame), await tutor(frame));
    await sleep(2000);
    const n = await pickAsk(frame, 0).catch((e) => String(e).slice(0, 100));
    log('2 s later Ask again offers', n, 'expanded', await frame.locator('#ask-btn').getAttribute('aria-expanded'), await tutor(frame), 'messages', seen.messages.length);
    await goTo(frame, 'practice');
    const n2 = await pickAsk(frame, 0).catch((e) => String(e).slice(0, 100));
    log('on another step Ask offers', n2, await tutor(frame), (await state(frame)).said, 'messages', seen.messages.length);
    const t0 = Date.now();
    while (Date.now() - t0 < 70000) { const t = await tutor(frame); if (t.copy) { log(`after ${((Date.now() - t0) / 1000).toFixed(0)} s more`, t, await state(frame)); break; } await sleep(1000); }
    await host.close();
  }
  { // turned down after 6 s, while the student types elsewhere
    const host = await open(browser, { width: 717, on: { message: () => sleep(6000).then(() => ({ isError: true })) } });
    const { frame, seen, tab } = host;
    await show(host, 'python-basics');
    await press(frame);
    await pickAsk(frame);
    await goTo(frame, 'practice');
    const box = H.now(frame).locator('input.answer');
    await box.click();
    await tab.keyboard.type('12', { delay: 50 });
    log('typing', await state(frame));
    await sleep(6500);
    await tab.keyboard.type('34', { delay: 50 });
    log('after the refusal', await state(frame), 'answer box', await box.inputValue(), await tutor(frame));
    await tab.screenshot({ path: '/tmp/claude-0/s/187930985799/scratchpad/whole/page/t03-late.png' });
    await host.close();
  }
} finally { await browser.close(); }
