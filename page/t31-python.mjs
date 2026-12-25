// Python that never loads (the address never answers): what the student meets on the step, and after going on from it.
import { launch, open, show, log, press, H, sleep, state, goTo, shot } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const browser = await launch();
const py = (frame, id) => frame.evaluate((id) => { const s = document.getElementById(`step-${id}`); return { status: s.querySelector('.status')?.textContent, down: s.querySelector('.py-down')?.hidden === false, main: s.querySelector('[data-primary] .go-label')?.textContent, busy: s.querySelector('[data-primary]')?.getAttribute('aria-busy') }; }, id);
try {
  const host = await open(browser, { width: 717, cap: 700, before: (tab) => tab.route(/cdn\.jsdelivr\.net/, () => {}) });
  const { frame, tab, seen } = host;
  const t0 = Date.now(); const at = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  await show(host, 'python-basics'); await listen(frame); await press(frame);
  await goTo(frame, 'predict-list');
  const card = H.now(frame);
  await card.locator('textarea.code-guess').fill('6');
  await press(frame);
  await sleep(300);
  log(at(), 'Run to check pressed', await state(frame), await py(frame, 'predict-list'), await heard(frame));
  // The student goes on to the practice and types there.
  await frame.evaluate(() => document.activeElement?.blur());
  await goTo(frame, 'practice');
  const box = H.now(frame).locator('input.answer');
  await box.click(); await tab.keyboard.type('1');
  log(at(), 'on the practice, typing', (await state(frame)).focus, await heard(frame));
  let was = null;
  while (Date.now() - t0 < 100000) {
    const p = await py(frame, 'predict-list'); const s = await state(frame); const h = await heard(frame);
    const now = JSON.stringify([p, s.focus, s.step]);
    if (now !== was || h.length) { log(at(), p, 'focus', s.focus, 'step', s.step, 'heard', h); was = now; }
    if (p.down) break;
    await sleep(500);
  }
  await tab.keyboard.type('2');
  log('answer box holds', await box.inputValue());
  await sleep(600); log('0.6 s later', await py(frame, 'predict-list')); await H.toStep(frame, 3); await sleep(300);
  log('back on the code step', await state(frame), await py(frame, 'predict-list'));
  await shot(host, 't31-back.png');
  await press(frame); await sleep(500);
  log('its main button', await state(frame), 'message', seen.messages.at(-1)?.slice(0, 300), await heard(frame));
  await H.toStep(frame, 8); await sleep(300);
  log('the next code step', await state(frame), await py(frame, 'squares'));
  // Try again: loads once more, then fails again after another wait. The student goes on meanwhile.
  await H.now(frame).getByRole('button', { name: 'Try again' }).click(); await sleep(200);
  log('Try again', await py(frame, 'squares'), await state(frame), await heard(frame));
  await H.now(frame).locator('.acts .sec button').filter({ hasText: 'Skip' }).click(); await sleep(300);
  log('Skip after Try again ->', await state(frame), await heard(frame));
  const to = Date.now(); was = null;
  while (Date.now() - to < 100000) { const p = await py(frame, 'squares'); const s = await state(frame); const h = await heard(frame); const now = JSON.stringify([p, s.focus, s.step]); if (now !== was || h.length) { log(((Date.now() - to) / 1000).toFixed(0), 's', p, 'focus', s.focus, 'step', s.step, h); was = now; } if (p.down) break; await sleep(500); }
  log('errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
} finally { await browser.close(); }
