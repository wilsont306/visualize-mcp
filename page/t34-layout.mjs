// The layout of every state of the lessons, at many widths and text sizes: node t34-layout.mjs <lessons> <widths> <text> <font> <mode>
import { launch, open, show, log, H, sleep, state, shot } from './lib.mjs';
import { audit, walk } from './lib2.mjs';
const [lessons = 'cell,sort,sn2,motor', widths = '320,390,600,717,1050', text = 'larger', font = 'book', mode = 'fullscreen'] = process.argv.slice(2);
const browser = await launch();
const all = new Map();
try {
  for (const lesson of lessons.split(',')) for (const w of widths.split(',').map(Number)) {
    const host = await open(browser, { ...(mode === 'inline' ? { width: w, cap: 700 } : { mode, view: [w, w < 600 ? 700 : 860] }), touch: w < 600, theme: w % 20 ? 'light' : 'dark', motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame, seen } = host;
    host.tab.setDefaultTimeout(4000);
    const t0 = Date.now();
    try {
      await show(host, lesson);
      if (text !== 'normal' || font !== 'plain') {
        await frame.locator('#settings-btn').click();
        await frame.locator(`#settings input[value="${text}"]`).check({ force: true });
        await frame.locator(`#settings input[value="${font}"]`).check({ force: true });
        const bad = await audit(frame); for (const b of bad) if (!all.has(b)) all.set(b, `${lesson} ${w} settings`);
        await frame.locator('#settings-btn').click();
      }
      let n = 0;
      const end = await walk(host, async (what) => { n++; for (const b of await audit(frame)) { const key = b.replace(/\d+(\.\d+)?/g, '#'); if (!all.has(key)) { all.set(key, `${lesson} ${w} ${what}`); log('AUDIT', `[${lesson} ${w} ${text}/${font} ${mode}]`, what, '|', b); await shot(host, `lay-${all.size}.png`); } } });
      log(lesson, w, text, font, mode, 'looked at', n, 'states, ended at', end, `${((Date.now() - t0) / 1000).toFixed(0)} s`, seen.errors.filter((e) => !/Failed to load/.test(e)));
    } catch (e) { log('STOPPED', lesson, w, String(e.message).slice(0, 300), await state(frame).catch(() => null)); }
    await host.close();
  }
} finally { await browser.close(); }
log('different faults', all.size);
