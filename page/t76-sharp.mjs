// The student zooms the browser to 200% (or moves the window to a sharper screen) while the lesson is open: are the 3D model and
// the textbook/3D picture drawn as sharp as when the page is opened so? Dots of the drawing for each dot of the screen.
import { launch, open, show, log, press, H, sleep, scene, shot } from './lib.mjs';
const browser = await launch();
const dots = (frame) => frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] canvas')].filter((c) => c.checkVisibility() && c.clientWidth > 40).map((c) => ({ dots: Number((c.width / c.clientWidth).toFixed(2)), css: [c.clientWidth, c.clientHeight], screen: devicePixelRatio })));
try {
  for (const [what, lesson, step, changes] of [['3D model', 'motor', 3, {}], ['3D model in steps', 'balisong-y2k', 4, {}], ['scene', 'quicksort', 1, { blocks: [scene('cone')] }], ['scene in 3D', 'quicksort', 1, { blocks: [scene('cone')] }]]) {
    for (const mode of ['zoom while open', 'opened so']) {
      const host = await open(browser, { mode: 'fullscreen', view: mode === 'opened so' ? [640, 450] : [1280, 900], dots: mode === 'opened so' ? 2 : 1, motion: 'reduce' });
      const { frame, tab, seen } = host; await show(host, lesson, changes); await press(frame); await sleep(300); await H.toStep(frame, step).catch(() => {}); await sleep(700);
      if (what === 'scene in 3D') { await H.now(frame).getByRole('button', { name: 'Show me' }).click(); await sleep(1200); }
      const a = await dots(frame);
      if (mode !== 'opened so') { await tab.setViewportSize({ width: 640, height: 450 }); const cdp = await host.ctx.newCDPSession(tab); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 450, deviceScaleFactor: 2, mobile: false }); await tab.evaluate(() => { const f = document.getElementById('f'); f.style.width = '640px'; f.style.height = '450px'; }); await sleep(1200); }
      log(what, `(${mode})`, 'before', a, 'after', await dots(frame), await frame.evaluate(() => ({ frame: [innerWidth, innerHeight], low: Boolean(document.querySelector('.low')) || document.documentElement.classList.contains('low') })), seen.errors); await tab.screenshot({ path: `t76-${what.replace(/ /g, '-')}-${mode === 'opened so' ? 'opened' : 'zoomed'}.png` }).catch((e) => log(String(e).slice(0, 100)));
      await host.close();
    }
  }
} finally { await browser.close(); }
