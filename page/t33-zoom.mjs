// 200% and 400% zoom: the same page in a window of 640x400 and of 320x256 CSS pixels. How much of the window is left for the
// lesson between what sticks, and is what the keyboard is on ever hidden under that?
import { launch, open, show, log, press, H, sleep, state, goTo, shot, scene } from './lib.mjs';
import { audit } from './lib2.mjs';
const browser = await launch();
const room = (frame) => frame.evaluate(() => {
  const s = (e) => e && e.checkVisibility() && getComputedStyle(e).position === 'sticky' ? e.getBoundingClientRect() : null;
  const step = document.querySelector('.step[data-state="now"]');
  const head = s(document.querySelector('.top-row')) ?? s(document.getElementById('head')) ;
  const foot = s(step?.querySelector('.acts'));
  const look = s(step?.querySelector('.look')) ?? s(step?.querySelector('.steps-rig'));
  const top = Math.max(0, head?.bottom ?? 0, look && look.top < 60 ? look.bottom : 0), bottom = Math.min(innerHeight, foot?.top ?? innerHeight);
  return { window: innerHeight, head: head ? Math.round(head.height) : 0, look: look ? Math.round(look.height) : 0, foot: foot ? Math.round(foot.height) : 0, left: Math.round(bottom - top) };
});
// Tabs through the page and looks whether the thing with the keyboard can be seen at all.
const tabs = async (host, n = 40) => {
  const bad = [];
  for (let k = 0; k < n; k++) {
    await host.tab.keyboard.press('Tab');
    await sleep(30);
    const r = await host.frame.evaluate(() => {
      const a = document.activeElement; if (!a || a === document.body) return null;
      const box = (a.matches('input[type=radio], input[type=checkbox]') ? a.closest('label') ?? a : a).getBoundingClientRect();
      const pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.5, 0.15], [0.5, 0.85]].map(([x, y]) => [box.left + box.width * x, box.top + box.height * y]);
      const seen = pts.filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && ((t) => t && (a.contains(t) || t.contains(a) || a.closest('label')?.contains(t)))(document.elementFromPoint(x, y))).length;
      return { what: `${a.localName}.${a.className} ${(a.getAttribute('aria-label') ?? a.textContent).trim().slice(0, 24)}`, seen, top: Math.round(box.top), h: Math.round(box.height), vh: innerHeight };
    });
    if (r && r.seen === 0) bad.push(r);
  }
  return bad;
};
try {
  for (const [w, h] of [[640, 400], [320, 256], [360, 330]]) for (const lesson of ['cell', 'balisong-y2k', 'pics']) {
    const host = await open(browser, { mode: 'fullscreen', view: [w, h], dots: 2 });
    const { frame, seen } = host;
    if (lesson === 'pics') await show(host, 'quicksort', { blocks: [scene('cone'), scene('lock')] }); else await show(host, lesson);
    log('---', w, h, lesson, 'opening', await room(frame), await audit(frame));
    await press(frame);
    for (let k = 0; k < (lesson === 'pics' ? 2 : 7); k++) {
      await sleep(250);
      const s = await state(frame); if (s.step === 'step-recap') break;
      const bad = await tabs(host, 22);
      const r = await room(frame); const a = await audit(frame);
      log('  ', s.step, r, a.length ? a : '', bad.length ? { hidden: bad.slice(0, 4), n: bad.length } : '');
      if (r.left < 90 || bad.length) await shot(host, `t33-${w}-${lesson}-${k}.png`);
      await frame.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await frame.locator('body').press('Alt+ArrowRight');
    }
    log('  errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
    await host.close();
  }
} finally { await browser.close(); }
