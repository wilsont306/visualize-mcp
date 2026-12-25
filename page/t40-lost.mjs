// The keyboard while a picture turns into 3D: after Check in 3D, some keys; then where the keyboard is, each 100 ms.
import { launch, open, show, log, press, H, sleep, state, scene } from './lib.mjs';
const browser = await launch();
const where = (frame) => frame.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'NOWHERE' : `${a.localName}.${a.className}${a.dataset.id !== undefined ? `[${a.dataset.id}]` : ''} "${(a.getAttribute('aria-label') ?? a.textContent).replace(/\s+/g, ' ').trim().slice(0, 30)}"${a.disabled ? ' disabled' : ''}`; });
try {
  for (const pic of ['plant-cell', 'lock']) for (const view of [[620, 900], [1280, 800]]) for (const keys of [[], ['Tab'], ['Tab', 'Shift+Tab'], ['Shift+Tab'], ['Tab', 'Tab'], ['Shift+Tab', 'Shift+Tab'], ['Shift+Tab', 'Shift+Tab', 'Shift+Tab']]) {
    const host = await open(browser, { mode: 'fullscreen', view });
    const { frame, tab, seen } = host;
    await show(host, 'quicksort', { blocks: [scene(pic), scene('cone')] });
    await press(frame); await sleep(500);
    await H.now(frame).locator('.opt').first().click();
    await tab.keyboard.press('Enter'); // from the answer, Enter checks
    await sleep(120);
    const trail = [await where(frame)];
    for (const k of keys) { await tab.keyboard.press(k); await sleep(60); trail.push(`${k}: ${await where(frame)}`); }
    let was = trail.at(-1); const t0 = Date.now(); let lost = null;
    while (Date.now() - t0 < 4500) { const w = await where(frame); if (w !== was) { trail.push(`${Date.now() - t0} ms: ${w}`); was = w; } if (w === 'NOWHERE' && !lost) lost = true; await sleep(80); }
    log(lost ? 'LOST' : 'ok  ', pic, view, keys.join(' ') || 'no keys', '|', trail.join(' -> '), seen.errors);
    await host.close();
  }
} finally { await browser.close(); }
