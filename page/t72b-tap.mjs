// A finger's double tap (110 ms between) on the main button of a reading step on a phone in full screen: is a step passed by?
import { launch, open, show, log, press, H, sleep, state, shot } from './lib.mjs';
const browser = await launch();
try {
  for (const lesson of ['python-basics', 'photosynthesis-notes', 'cell']) for (const h of [660, 780]) {
    const host = await open(browser, { mode: 'fullscreen', view: [390, h], touch: true, before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame, tab } = host; await show(host, lesson); await press(frame); await sleep(400);
    const n = await frame.evaluate(() => document.querySelectorAll('.step').length); const out = [];
    for (let k = 1; k < n - 1; k++) {
      await H.toStep(frame, k).catch(() => {}); await sleep(350);
      const s = await state(frame); if (s.main !== 'Continue' || s.off === 'true') continue;
      const b = await H.primary(frame).boundingBox(); if (!b || b.y + b.height > h) continue;
      const at = await frame.evaluate(() => [...document.querySelectorAll('.step')].findIndex((x) => x.dataset.state === 'now'));
      await tab.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(110); await tab.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(400);
      const to = await frame.evaluate(() => [...document.querySelectorAll('.step')].findIndex((x) => x.dataset.state === 'now'));
      out.push(`${s.step.replace('step-', '')}: ${at} -> ${to}${to - at > 1 ? ' PASSED BY A STEP' : ''}`);
    }
    log(`390x${h}`, lesson, out); await host.close();
  }
} finally { await browser.close(); }
