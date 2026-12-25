// Pictures of the 3D models of the lessons (names on their parts, legend, buttons), to look at: many widths, light and dark, Larger text.
import { launch, open, show, log, press, H, sleep, state, goTo } from './lib.mjs';
import { mkdirSync } from 'node:fs';
import { audit } from './lib2.mjs';
mkdirSync('/tmp/claude-0/s/187930985799/scratchpad/whole/page/rigs', { recursive: true });
const browser = await launch();
const RIGS = { sn2: [2], motor: [3, 5], 'balisong-y2k': [3, 4] };
try {
  for (const [lesson, steps] of Object.entries(RIGS)) for (const [w, h, theme, text] of [[390, 760, 'light', 'normal'], [390, 760, 'dark', 'larger'], [717, 820, 'dark', 'normal'], [1200, 800, 'light', 'larger']]) {
    const host = await open(browser, { mode: 'fullscreen', view: [w, h], theme, touch: w < 600 });
    const { frame, tab, seen } = host;
    await show(host, lesson); await press(frame);
    if (text !== 'normal') { await frame.locator('#settings-btn').click(); await frame.locator(`#settings input[value="${text}"]`).check({ force: true }); await frame.locator('#settings-btn').click(); }
    for (const n of steps) {
      await H.toStep(frame, n); await sleep(900);
      const names = () => frame.evaluate(() => { const st = document.querySelector('.step[data-state="now"] .rig-stage'); if (!st) return null; const r = st.getBoundingClientRect(); const over = []; const boxes = [...st.querySelectorAll('.rig-name, .rig-names text, .rig-names *')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.children.length === 0 && e.textContent.trim()).map((e) => ({ t: e.textContent.trim(), q: e.getBoundingClientRect() })); for (let i = 0; i < boxes.length; i++) { const a = boxes[i]; if (a.q.left < r.left - 1 || a.q.right > r.right + 1 || a.q.top < r.top - 1 || a.q.bottom > r.bottom + 1) over.push(`${a.t} out of the box`); for (let j = i + 1; j < boxes.length; j++) { const b = boxes[j]; const x = Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left), y = Math.min(a.q.bottom, b.q.bottom) - Math.max(a.q.top, b.q.top); if (x > 3 && y > 3) over.push(`${a.t} over ${b.t}`); } } return { size: `${Math.round(r.width)}x${Math.round(r.height)}`, names: boxes.map((b) => b.t), over, html: st.children.length }; });
      log(lesson, n, w, theme, text, await names(), await audit(frame));
      await tab.screenshot({ path: `/tmp/claude-0/s/187930985799/scratchpad/whole/page/rigs/${lesson}-${n}-${w}-${theme}-${text}.png` });
    }
    log('  errors', seen.errors);
    await host.close();
  }
} finally { await browser.close(); }
