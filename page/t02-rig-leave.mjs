// H2: the 3D model beside the steps: does it stop when the student opens Settings or Contents, or goes to another step?
import { launch, open, show, state, log, press, H, sleep, goTo } from './lib.mjs';
const browser = await launch();
// Counts what the page draws: animation frames asked for, and WebGL draw calls.
const init = () => {
  globalThis.__raf = 0; globalThis.__gl = 0;
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (f) => { globalThis.__raf++; return raf(f); };
  for (const P of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) { if (!P) continue; for (const m of ['drawElements', 'drawArrays']) { const real = P.prototype[m]; P.prototype[m] = function (...a) { globalThis.__gl++; return real.apply(this, a); }; } }
};
const play = (frame) => frame.evaluate(() => ({ playing: [...document.querySelectorAll('.rig-stage')].map((s) => `${s.dataset.playing}@${Number(s.dataset.t).toFixed(2)}`), raf: globalThis.__raf, gl: globalThis.__gl }));
try {
  for (const how of ['settings', 'next step', 'own card: next step', 'own card: settings']) {
    const host = await open(browser, { width: 717, init });
    const { frame, seen } = host;
    await show(host, 'balisong-y2k');
    await press(frame);
    const own = how.startsWith('own card');
    await goTo(frame, own ? 'move' : 'how');
    const card = H.now(frame);
    await card.locator('.choice').filter({ hasText: 'Speed' }).locator('.seg').last().click(); // the slowest
    if (own) await press(frame); else await card.getByRole('button', { name: /Play/ }).click();
    await sleep(600);
    log('---', how, await play(frame));
    if (how.endsWith('settings')) await frame.locator('#settings-btn').click();
    else { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); }
    await sleep(300);
    const a = await play(frame); await sleep(2000); const b = await play(frame);
    log('  step', (await state(frame)).step, 'settings', (await state(frame)).settings, a, '2 s later', b, 'frames in 2 s', b.raf - a.raf, 'draws', b.gl - a.gl);
    await sleep(12000);
    const c = await play(frame); await sleep(2000); const d = await play(frame);
    log('  14 s on', c, 'frames in 2 s', d.raf - c.raf, 'draws', d.gl - c.gl, seen.errors);
    await host.close();
  }
} finally { await browser.close(); }
