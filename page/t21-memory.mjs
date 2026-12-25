// Memory: the same lesson walked through and started over again and again (Settings, Clear and start again), and a picture gone near
// many times. After each round, with the garbage collected: heap, nodes, listeners, and what the browser says of WebGL.
import { launch, open, show, log, H, sleep, scene, note, TAUGHT, press } from './lib.mjs';
const browser = await launch(['--js-flags=--expose-gc']);
const MIX = { blocks: [scene('cone'), TAUGHT.quicksort.result.structuredContent.lesson.blocks[1], scene('plant-cell')] };
try {
  for (const [name, changes, rounds] of [['balisong-y2k', {}, 20], ['quicksort', MIX, 8]]) {
    const host = await open(browser, { mode: 'fullscreen', view: [1000, 850], motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis/, (r) => r.abort()) });
    const { frame, tab, seen } = host;
    await show(host, name, changes);
    const cdp = await host.ctx.newCDPSession(frame).catch(() => { log("the frame has no process of its own"); return host.ctx.newCDPSession(tab); });
    await cdp.send('Performance.enable');
    const read = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return { heapMB: Number((m.JSHeapUsedSize / 1e6).toFixed(1)), nodes: m.Nodes, listeners: m.JSEventListeners }; };
    for (let k = 0; k <= rounds; k++) {
      await press(frame);
      for (let j = 0; j < 12; j++) {
        const id = await H.at(frame);
        const card = H.now(frame);
        if (await card.locator('.scene').count()) { const b = card.getByRole('button', { name: 'Show me' }); if (await b.count()) await b.click(); await sleep(400); }
        if (id === 'step-recap') break;
        await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight');
      }
      if (k % 4 === 0 || k === rounds) log(name, 'round', k, await read(), 'canvases', await frame.evaluate(() => document.querySelectorAll('canvas').length), 'webgl words', seen.console.filter((c) => /webgl|context/i.test(c)).length, seen.console.filter((c) => /webgl|context/i.test(c)).slice(-1));
      if (k === rounds) break;
      await frame.locator('#settings-btn').click();
      await frame.locator('#restart button').first().click();
      await frame.getByRole('button', { name: 'Clear and start again' }).click();
      await sleep(150);
    }
    if (name === 'balisong-y2k') { // the model still there after so many?
      await H.toStep(frame, 3); await sleep(500);
      log('  the model after them', await H.now(frame).evaluate((c) => ({ stage: Boolean(c.querySelector('.rig-stage')), lost: c.querySelector('canvas')?.getContext('webgl2')?.isContextLost() })), seen.errors.slice(0, 3));
      await tab.screenshot({ path: '/tmp/claude-0/s/187930985799/scratchpad/whole/page/rig-after-20.png' });
    }
    await host.close();
  }
} finally { await browser.close(); }
