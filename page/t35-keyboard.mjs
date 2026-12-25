// A whole lesson by the keyboard alone, and what a screen reader is told on the way.
import { launch, open, show, log, H, sleep, state, scene, TAUGHT } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const [which = 'cell'] = process.argv.slice(2);
const browser = await launch();
const where = (frame) => frame.evaluate(() => {
  const a = document.activeElement; if (!a || a === document.body) return 'nowhere';
  const nameOf = (e) => e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') ? e.getAttribute('aria-labelledby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' ') : '') || e.labels?.[0]?.textContent || e.textContent;
  const s = getComputedStyle(a.matches('input[type=radio]') ? a.closest('label') ?? a : a);
  return `${a.localName}${a.type ? `[${a.type}]` : ''}${a.getAttribute('role') ? `(${a.getAttribute('role')})` : ''} "${(nameOf(a) ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)}"${a.getAttribute('aria-disabled') === 'true' ? ' (off)' : ''}${s.outlineStyle === 'none' && s.boxShadow === 'none' ? ' NO RING' : ''}`;
});
try {
  const host = await open(browser, { mode: 'fullscreen', view: [900, 800] });
  const { frame, tab, seen } = host;
  if (which === 'pics') await show(host, 'quicksort', { blocks: [scene('lock'), scene('cone'), TAUGHT.quicksort.result.structuredContent.lesson.blocks[2]] }); else await show(host, which);
  await listen(frame);
  await tab.mouse.move(2, 2);
  await sleep(400);
  log('opened: keyboard at', await where(frame), 'heard', await heard(frame));
  // Presses Tab until the keyboard is on what is wanted, at most n times. Gives the way there.
  const to = async (re, n = 60) => { const way = []; for (let k = 0; k < n; k++) { const w = await where(frame); if (re.test(w)) return way; await tab.keyboard.press('Tab'); way.push(await where(frame)); } return ['NOT FOUND', ...way]; };
  await frame.evaluate(() => 0);
  let way = await to(/button.*"Start/); log('to Start', way.length, way[0] === 'NOT FOUND' ? way : '');
  await tab.keyboard.press('Enter'); await sleep(500);
  for (let k = 0; k < 60; k++) {
    const s = await state(frame);
    const w = await where(frame);
    log(`${s.step} | main "${s.main}"${s.off === 'true' ? ' (off)' : ''} | keyboard: ${w} | heard:`, await heard(frame));
    if (s.step === 'step-recap') break;
    const card = H.now(frame);
    if (s.busy === 'true') { await sleep(400); continue; }
    if (s.off === 'true') {
      if (await card.locator('.opt input:enabled').count()) { if (!/radio/.test(w)) { const x = await to(/radio/); if (x[0] === 'NOT FOUND') { log('  no way to the answers', x.slice(0, 12)); break; } } await tab.keyboard.press(k % 3 ? 'ArrowDown' : ' '); await sleep(80); if ((await state(frame)).off === 'true') { await tab.keyboard.press('ArrowDown'); await sleep(80); } await tab.keyboard.press('Enter'); await sleep(700); continue; }
      const field = card.locator('input.answer:visible, textarea:visible').first();
      if (await field.count()) { const x = await to(/(input\[text\]|textarea)/); if (x[0] === 'NOT FOUND') { log('  no way to the box', x.slice(0, 12)); break; } await tab.keyboard.type('because it is so'); await sleep(50); await to(/button.*"(Explain|Check|Run)/); await tab.keyboard.press('Enter'); await sleep(700); continue; }
      const sel = card.locator('.label-picks select:enabled');
      if (await sel.count()) { for (let i = 0; i < await sel.count(); i++) { await to(/select/, 20); await tab.keyboard.press('ArrowDown'); await tab.keyboard.press('Tab'); } const x = await to(/button.*"Check"$/); await tab.keyboard.press('Enter'); await sleep(500); if (x[0] === 'NOT FOUND') log('  no way to Check'); continue; }
      if (await card.locator('.order-list button:enabled').count()) { await to(/button.*Move/); await tab.keyboard.press('Enter'); await to(/button.*"Check"$/); await tab.keyboard.press('Enter'); await sleep(500); continue; }
      log('  stuck: what is off is', s); break;
    }
    if (!new RegExp(`"${s.main.slice(0, 6)}`).test(w)) { const x = await to(new RegExp(`button.*"${s.main.slice(0, 8)}`), 90); if (x[0] === 'NOT FOUND') { log('  no way to the main button', x.slice(0, 20)); break; } if (x.length > 25) log('  presses of Tab to the main button', x.length); }
    await tab.keyboard.press('Enter'); await sleep(700);
  }
  log('errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
} finally { await browser.close(); }
