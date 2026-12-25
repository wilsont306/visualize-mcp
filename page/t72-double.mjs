// The main button pressed twice, as many people press everything (a double click, 90 ms between): which steps and which
// verdicts does the student never see? On this version's page and on today's (0.5.0), with the same lessons of 0.5.0.
import { launch, open, log, H, sleep, state, shot, PAGE, CSP, HERE } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
PAGE.old = readFileSync(join(HERE, 'old-page-teach.html'), 'utf8'); CSP.old = CSP.teach;
const OLD = JSON.parse(readFileSync(join(HERE, 'taught-old.json'), 'utf8'));
const browser = await launch();
const watch = (frame) => frame.evaluate(() => {
  globalThis.__was = []; let last = null;
  const see = () => { const s = document.querySelector('.step[data-state="now"]'); const band = s && [...s.querySelectorAll('.band')].map((b) => b.innerText).join(' ').replace(/\s+/g, ' ').trim().slice(0, 60); const key = `${s?.id}|${s?.querySelector('h2, h3')?.textContent ?? ''}|${band}`; if (key !== last) { last = key; globalThis.__was.push({ t: performance.now(), step: s?.id, head: s?.querySelector('h2, h3')?.textContent.slice(0, 40), band }); } };
  new MutationObserver(see).observe(document.getElementById('nb'), { subtree: true, childList: true, attributes: true, characterData: true }); see();
});
const main = (frame) => frame.locator('.step[data-state="now"] [data-primary]');
try {
  const WHERE = process.argv[2] === 'small' ? [['python-basics', { mode: 'fullscreen', view: [1280, 600] }], ['python-basics', { mode: 'fullscreen', view: [390, 660] }], ['quicksort', { mode: 'fullscreen', view: [1280, 600] }], ['quicksort', { width: 717, cap: 560 }]] : [['quicksort', { mode: 'fullscreen', view: [1100, 800] }], ['quicksort', { width: 717, cap: 700 }], ['python-basics', { mode: 'fullscreen', view: [1100, 800] }]];
  for (const page of ['teach', 'old']) for (const [name, size] of WHERE) {
    const host = await open(browser, { ...size, page, motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame, tab, seen } = host;
    const t = OLD[name]; await host.bridge.sendToolInput({ arguments: t.args }); await host.bridge.sendToolResult(t.result); await sleep(1500);
    log('===', page === 'old' ? 'today (0.5.0)' : 'this version', name, size.mode ?? `in the chat ${size.width}`, String(size.view ?? ''));
    await watch(frame);
    const missed = [];
    for (let k = 0; k < 40; k++) {
      const s = await state(frame);
      if (/recap/.test(s.step ?? '')) break;
      const has = await main(frame).count(); if (!has) { log('no main button', s); break; }
      if (await main(frame).getAttribute('aria-disabled') === 'true' || await main(frame).isDisabled()) {
        const card = frame.locator('.step[data-state="now"]');
        const opt = card.locator('.opt input:enabled, .opt:not([disabled]) input'); const box = card.locator('input.answer:not([readonly]):visible, textarea:not([readonly]):visible').first(); const sel = card.locator('select:enabled');
        if (await opt.count()) await opt.nth(k % (await opt.count())).check({ force: true });
        else if (await sel.count()) for (const x of await sel.all()) await x.selectOption({ index: 1 });
        else if (await box.count()) await box.fill('3');
        else { log('stuck at', s); break; }
        await sleep(60);
        if (await main(frame).getAttribute('aria-disabled') === 'true' || await main(frame).isDisabled()) { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); await sleep(300); continue; }
      }
      const word = (await main(frame).innerText()).replace(/\s+/g, ' ').trim();
      await main(frame).scrollIntoViewIfNeeded();
      const b = await main(frame).boundingBox();
      const before = await frame.evaluate(() => globalThis.__was.length);
      await tab.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 1 }); await sleep(90); await tab.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 2 });
      await sleep(350);
      const was = (await frame.evaluate((n) => globalThis.__was.slice(n), before));
      const now = await state(frame);
      // What showed between the two presses and is gone after them.
      const gone = was.slice(0, -1).filter((w) => w.step !== now.step || (w.band && !(now.band ?? '').includes(w.band.slice(0, 12))));
      const words = gone.map((w) => (w.step !== s.step ? `the step “${w.head}”` : `what the check said: “${w.band}”`));
      if (words.length) missed.push(words.join(' and '));
      log(`  ${s.step} “${word}” twice -> ${now.step} ${words.length ? `NEVER SEEN: ${[...new Set(words)].join(' and ')}` : 'nothing passed by'}`);
    }
    log('  passed by unseen in all:', missed.length, 'errors', seen.errors.filter((e) => !/Failed to load|ERR_/.test(e)).slice(0, 3));
    await host.close();
  }
} finally { await browser.close(); }
