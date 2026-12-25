// The browser takes the drawing context away and gives it back (a phone that had the app in the background, a graphics
// process that restarted): is what was drawn there again? For the 3D model (WebGL) and for a 3D picture (2D canvases).
import { launch, open, show, log, press, H, sleep, state, goTo, scene, shot } from './lib.mjs';
const browser = await launch();
// Kinds of colour in what the element shows, by a screenshot of it.
const kinds = async (host, loc) => { const png = (await loc.screenshot()).toString('base64'); return host.tab.evaluate(async (s) => { const im = new Image(); im.src = `data:image/png;base64,${s}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, c.width, c.height).data; const set = new Set(); let ink = 0; const bg = [px[0], px[1], px[2]]; for (let i = 0; i < px.length; i += 4) { set.add((px[i] >> 3 << 10) | (px[i + 1] >> 3 << 5) | (px[i + 2] >> 3)); if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 40) ink++; } return { colours: set.size, drawn: `${Math.round((100 * ink) / (px.length / 4))}%` }; }, png); };
try {
  for (const [lesson, step] of [['balisong-y2k', 'move'], ['balisong-y2k', 'how'], ['motor', 3], ['sn2', 2]]) {
    const host = await open(browser, { width: 717 }); const { frame, seen } = host;
    await show(host, lesson); await press(frame);
    if (typeof step === 'number') await H.toStep(frame, step); else await goTo(frame, step);
    await sleep(700);
    const stage = H.now(frame).locator('.rig-stage');
    const a = await kinds(host, stage);
    const had = await frame.evaluate(async () => { const c = document.querySelector('.step[data-state="now"] .rig-canvas'); const gl = c.getContext('webgl2') ?? c.getContext('webgl'); const x = gl.getExtension('WEBGL_lose_context'); const heard = []; for (const t of ['webglcontextlost', 'webglcontextrestored']) c.addEventListener(t, () => heard.push(t)); x.loseContext(); await new Promise((r) => setTimeout(r, 300)); globalThis.__x = x; globalThis.__h = heard; return heard.slice(); });
    const b = await kinds(host, stage);
    await frame.evaluate(async () => { globalThis.__x.restoreContext(); await new Promise((r) => setTimeout(r, 1500)); });
    const c = await kinds(host, stage);
    await shot(host, `t48-${lesson}-${step}.png`);
    await H.now(frame).locator('.rig-canvas').press('ArrowLeft'); await sleep(300);
    const d = await kinds(host, stage);
    log(lesson, step, 'before', a, 'lost', b, had, 'given back, 1.5 s later', c, await frame.evaluate(() => globalThis.__h), 'after an arrow key', d, seen.errors.slice(0, 2), seen.console.slice(-2));
    await host.close();
  }
} finally { await browser.close(); }
