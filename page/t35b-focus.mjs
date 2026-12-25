// Settings, layout only: the Settings panel's own faults at many widths in the largest text and the book font.
import { launch, open, show, log, sleep, shot } from './lib.mjs';
import { audit } from './lib2.mjs';
const browser = await launch();
try {
  for (const [w, mode] of [[320, 'fullscreen'], [390, 'fullscreen'], [600, 'fullscreen'], [717, 'fullscreen'], [1050, 'fullscreen'], [390, 'inline'], [717, 'inline']]) for (const [text, font] of [['larger', 'book'], ['larger', 'dyslexia'], ['normal', 'plain']]) {
    const host = await open(browser, { ...(mode === 'inline' ? { width: w, cap: 700 } : { mode, view: [w, w < 600 ? 700 : 860] }), touch: w < 600, motion: 'reduce' });
    const { frame } = host; await show(host, 'cell');
    await frame.locator('#settings-btn').click();
    const have = await frame.evaluate(() => [...document.querySelectorAll('#settings input[name="font"]')].map((r) => r.value));
    await frame.locator(`#settings input[value="${text}"]`).check({ force: true });
    if (have.includes(font)) await frame.locator(`#settings input[value="${font}"]`).check({ force: true }); else await frame.locator(`#settings input[name="font"]`).last().check({ force: true });
    await sleep(120);
    const a = await audit(frame);
    log(w, mode, text, font, have.join('/'), a.length ? a : 'nothing wrong'); if (a.length) await shot(host, `set-${w}-${mode}-${text}-${font}.png`);
    await host.close();
  }
} finally { await browser.close(); }
