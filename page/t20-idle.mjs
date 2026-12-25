// Is the page silent when nothing moves? On every step of each lesson, once it is at rest, counts for 1.2 s: animation frames
// asked for, WebGL draws, pictures painted (putImageData), timers that ran, style recalculations and layouts.
import { launch, open, show, log, H, sleep, scene, note, TAUGHT, press } from './lib.mjs';
const browser = await launch();
const init = () => {
  const n = (globalThis.__n = { raf: 0, gl: 0, paint: 0, timer: 0, post: 0 });
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (f) => { n.raf++; return raf(f); };
  const st = globalThis.setTimeout.bind(globalThis);
  globalThis.setTimeout = (f, ms, ...a) => st(typeof f === 'function' ? (...b) => { n.timer++; return f(...b); } : f, ms, ...a);
  const si = globalThis.setInterval.bind(globalThis);
  globalThis.setInterval = (f, ms, ...a) => si((...b) => { n.timer++; return f(...b); }, ms, ...a);
  for (const P of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) if (P) for (const m of ['drawElements', 'drawArrays']) { const r = P.prototype[m]; P.prototype[m] = function (...a) { n.gl++; return r.apply(this, a); }; }
  const put = CanvasRenderingContext2D.prototype.putImageData; CanvasRenderingContext2D.prototype.putImageData = function (...a) { n.paint++; return put.apply(this, a); };
  const pm = MessagePort.prototype.postMessage; MessagePort.prototype.postMessage = function (...a) { n.post++; return pm.apply(this, a); };
};
const MIX = { blocks: [scene('cone'), ...TAUGHT.quicksort.result.structuredContent.lesson.blocks, scene('lock'), note('b'), scene('plant-cell')] };
try {
  for (const [name, setup] of [['mix', { width: 717 }], ['mix', { mode: 'fullscreen', view: [1280, 800] }], ['balisong-y2k', { width: 717 }], ['python-basics', { mode: 'fullscreen', view: [1280, 800] }], ['sn2', { width: 390, touch: true, view: [390, 844] }], ['motor', { mode: 'fullscreen', view: [620, 900] }]]) {
    const host = await open(browser, { ...setup, init, before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis/, (r) => r.abort()) });
    const { frame, tab, seen } = host;
    await show(host, name === 'mix' ? 'quicksort' : name, name === 'mix' ? MIX : {});
    const cdp = await host.ctx.newCDPSession(frame).catch(() => { log("the frame has no process of its own"); return host.ctx.newCDPSession(tab); });
    await cdp.send('Performance.enable');
    const met = async () => { const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return { style: m.RecalcStyleCount, layout: m.LayoutCount, script: m.ScriptDuration, task: m.TaskDuration }; };
    const quiet = async (what) => {
      await sleep(1500);
      const a = { ...(await frame.evaluate(() => ({ ...globalThis.__n }))), ...(await met()) };
      await sleep(1200);
      const b = { ...(await frame.evaluate(() => ({ ...globalThis.__n }))), ...(await met()) };
      const d = Object.fromEntries(Object.keys(a).map((k) => [k, Number((b[k] - a[k]).toFixed(3))]));
      const loud = d.raf > 1 || d.gl || d.paint || d.timer > 1 || d.style > 3 || d.layout > 3 || d.task > 0.05;
      if (loud) log(`LOUD ${name} ${JSON.stringify(setup)} ${what}`, d);
      return d;
    };
    let steps = 0;
    await quiet('goal'); await press(frame);
    for (;;) {
      const id = await H.at(frame);
      await quiet(id); steps++;
      const card = H.now(frame);
      if (await card.locator('.scene').count()) {
        await card.getByRole('button', { name: 'Show me' }).click();
        await sleep(2500); await quiet(`${id} in 3D`);
        await card.locator('.scene-names button, .scene-list .part').first().click().catch(() => {});
        await sleep(1500); await quiet(`${id} near a part`);
        await tab.mouse.move(400, 300);
      }
      if (id === 'step-recap') break;
      await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight');
      if ((await H.at(frame)) === id) break;
    }
    log(name, JSON.stringify(setup), steps, 'steps looked at', seen.errors.filter((e) => !/Failed to load/.test(e)));
    await host.close();
  }
} finally { await browser.close(); }
