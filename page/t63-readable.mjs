// Can every line of a step be read at some place of the scroll? In small windows (zoom, a phone's keyboard) what sticks (head,
// picture, foot) may leave no room for the words. Each line of text is looked for at every 12px of the scroll.
import { launch, open, show, log, press, H, sleep, state, shot, scene } from './lib.mjs';
const [sizes = '320x256,360x330,640x400,390x420', lessons = 'balisong-y2k,cell,sort,sn2,motor,python-basics,pics'] = process.argv.slice(2);
const browser = await launch();
const never = (frame) => frame.evaluate(async () => {
  const step = document.querySelector('.step[data-state="now"]');
  const lines = [];
  const w = document.createTreeWalker(step, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    const e = n.parentElement;
    if (!n.data.trim() || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.sr-only, [hidden], svg, .rig-stage, .scene, .sizer')) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    [...g.getClientRects()].forEach((q, i) => { if (q.width > 4 && q.height > 4) lines.push({ e, g, i, t: n.data.trim().slice(0, 40), seen: 0, sticky: Boolean(e.closest('.acts, .foot')) }); });
  }
  const from = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  let most = 0;
  for (let y = 0; y <= max + 11; y += 12) {
    scrollTo(0, Math.min(y, max));
    await new Promise((r) => requestAnimationFrame(r));
    let n = 0;
    for (const l of lines) {
      const q = l.g.getClientRects()[l.i]; if (!q) { l.seen++; continue; }
      const [x, y, h] = [q.left + q.width / 2, q.top + q.height / 2, q.height];
      const ok = (dy) => { const a = document.elementFromPoint(x, y + dy); return a && (l.e.contains(a) || a.contains(l.e) || a.closest('label')?.contains(l.e)); };
      if (l.sticky || (y > 0 && y < innerHeight && ok(-h * 0.35) && ok(h * 0.35))) { l.seen++; n++; }
    }
    most = Math.max(most, n);
  }
  scrollTo(0, from);
  return { lines: lines.length, never: lines.filter((l) => !l.seen).map((l) => l.t).slice(0, 6), count: lines.filter((l) => !l.seen).length, place: lines.length ? Math.round(innerHeight) : 0 };
});
try {
  for (const size of sizes.split(',')) for (const lesson of lessons.split(',')) {
    const [w, h] = size.split('x').map(Number);
    const host = await open(browser, { mode: 'fullscreen', view: [w, h], motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame } = host;
    if (lesson === 'pics') await show(host, 'quicksort', { blocks: [scene('cone'), scene('lock'), scene('plant-cell')] }); else await show(host, lesson);
    const out = [];
    await sleep(900);
    const first = await never(frame); if (first.count) out.push(['goal', first]);
    await press(frame);
    for (let k = 0; k < 14; k++) {
      await sleep(200);
      const s = await state(frame); const r = await never(frame);
      if (r.count) { out.push([s.step, r]); await shot(host, `t63-${size}-${lesson}-${s.step}.png`); }
      if (s.step === 'step-recap') break;
      await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight');
    }
    log(size, lesson, out.length ? out : 'every line can be read');
    await host.close();
  }
} finally { await browser.close(); }
