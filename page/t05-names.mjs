// H10: the names of the steps out over the lesson, by touch and by mouse; a press beside them, over an answer.
import { launch, open, show, state, log, press, H, sleep, shot } from './lib.mjs';
const browser = await launch();
try {
  for (const touch of [true, false]) {
    const host = await open(browser, { width: 820, touch, view: [820, 1100] }); const { frame, tab } = host;
    await show(host, 'cell');
    await press(frame);
    await H.steady(frame);
    const btn = frame.locator('#map-btn');
    if (touch) await btn.tap(); else await btn.click();
    await sleep(300);
    const out = await frame.evaluate(() => { const r = document.getElementById('ol-box').getBoundingClientRect(); return { mode: document.getElementById('nb').dataset.outline, right: r.right }; });
    const opt = await H.now(frame).locator('.opt').nth(2).evaluate((o) => { const r = o.getBoundingClientRect(); return { l: r.left, r: r.right, y: r.top + r.height / 2 }; });
    const box = await tab.locator('#f').boundingBox();
    const x = box.x + Math.max(opt.l, out.right) + 40, y = box.y + opt.y;
    await shot(host, `t05-names-${touch ? 'touch' : 'mouse'}.png`);
    if (touch) await tab.touchscreen.tap(x, y); else await tab.mouse.click(x, y);
    await sleep(300);
    log(touch ? 'touch' : 'mouse', out, 'after a press beside them:', await frame.evaluate(() => ({ mode: document.getElementById('nb').dataset.outline, picked: [...document.querySelectorAll('.step[data-state="now"] .opt input')].map((i) => i.checked) })), (await state(frame)).main);
    await host.close();
  }
} finally { await browser.close(); }
