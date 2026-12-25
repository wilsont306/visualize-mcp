// After a finger's double tap that passes a step by on a phone: what do the row of steps, the list and the words aloud say of it?
import { launch, open, show, log, press, H, sleep, state, shot } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const browser = await launch();
try {
  for (const page of ['teach']) for (const [lesson, name] of [['python-basics', 'intro'], ['photosynthesis-notes', 'rooms']]) {
    const host = await open(browser, { mode: 'fullscreen', view: [390, 660], touch: true, page, motion: 'no-preference', before: (tab) => tab.route(/cdn\.jsdelivr\.net/, (r) => r.abort()) });
    const { frame, tab } = host; await show(host, lesson); await press(frame); await sleep(400);
    const k = await frame.evaluate((n) => [...document.querySelectorAll('.step')].findIndex((x) => x.id === `step-${n}`), name);
    await H.toStep(frame, k).catch(() => {}); await sleep(500); await listen(frame);
    for (const wait of [110, 200, 300]) {
      if (wait !== 110) { await H.toStep(frame, k).catch(() => {}); await sleep(500); await heard(frame); }
      const b = await H.primary(frame).boundingBox(); const p = [b.x + b.width / 2, b.y + b.height / 2];
      await tab.touchscreen.tap(...p); await sleep(wait); await tab.touchscreen.tap(...p); await sleep(600);
      const s = await state(frame);
      const marks = await frame.evaluate(() => [...document.querySelectorAll('#chips button, #step-map button, .segs *')].map((x) => x.getAttribute('aria-label') ?? x.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 14));
      log(lesson, `two taps ${wait} ms apart on step ${k}: now on`, s.step, 'heard', await heard(frame), 'marks', marks);
      if (wait === 110) await shot(host, `t72c-${lesson}.png`);
    }
    await host.close();
  }
} finally { await browser.close(); }
