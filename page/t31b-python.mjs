// Python's address never answers, and the student waits on the step for it: what the main button does once the page says that
// Python didn't load. A press each 5 seconds.
import { launch, open, show, log, press, H, sleep, state, shot } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const browser = await launch();
try {
  const host = await open(browser, { width: 717, cap: 700, sandbox: process.argv[2] === 'own' ? 'allow-scripts allow-same-origin' : 'allow-scripts', before: (tab) => tab.route(/cdn\.jsdelivr\.net/, () => {}) });
  const { frame, seen } = host; const t0 = Date.now(); const s = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  await show(host, 'python-basics'); await listen(frame); await press(frame); await H.toStep(frame, 3); await heard(frame);
  const card = H.now(frame);
  await card.locator('textarea.code-guess').fill('4 pear');
  await press(frame);
  const see = () => frame.evaluate(() => { const c = document.querySelector('.step[data-state="now"]'); const g = c.querySelector('[data-primary]'); return { main: g.querySelector('.go-label').textContent, busy: g.getAttribute('aria-busy'), status: c.querySelector('.status').textContent, didnt: c.querySelector('.py-down').hidden ? null : c.querySelector('.py-down').innerText.replace(/\s+/g, ' ').slice(0, 90) }; });
  log(s(), 'pressed Run to check', await see());
  let was = ''; let pressed = 0; let shown = false;
  while (Date.now() - t0 < 215000) {
    const now = await see(); const j = JSON.stringify(now); if (j !== was) { log(s(), now, 'heard', await heard(frame), 'messages to Claude', seen.messages.length); if (now.didnt && !shown) { shown = true; await shot(host, 't31b-after.png'); } was = j; }
    if (now.didnt && !seen.messages.length && Date.now() - t0 > pressed + 5000) { pressed = Date.now() - t0; await card.locator('[data-primary]').click(); await sleep(400); log(s(), 'pressed “', now.main, '”: messages to Claude', seen.messages.length, (await see()).busy ? 'the button is still busy: nothing happened' : ''); if (seen.messages.length) { log('  the message', seen.messages[0].slice(0, 200)); break; } }
    await sleep(500);
  }
  log(s(), 'end', await see(), 'errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
} finally { await browser.close(); }
