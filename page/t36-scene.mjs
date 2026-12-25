// The 3D picture and the rest of the page: light to dark, width, text size, Settings, another step, the window hidden, while it
// moves, is drawn, or is near a part. After each: what shows, is it drawn, does the main button work, is it silent.
import { launch, open, show, log, press, H, sleep, state, scene, note, shot } from './lib.mjs';
const browser = await launch();
const init = () => { globalThis.__raf = 0; const raf = globalThis.requestAnimationFrame.bind(globalThis); globalThis.requestAnimationFrame = (f) => { globalThis.__raf++; return raf(f); }; globalThis.__put = 0; const put = CanvasRenderingContext2D.prototype.putImageData; CanvasRenderingContext2D.prototype.putImageData = function (...a) { globalThis.__put++; return put.apply(this, a); }; };
const pic = (frame) => frame.evaluate(() => {
  const s = document.querySelector('.step[data-state="now"] .scene'); if (!s) return null;
  const d = { ...s.dataset }; const r = s.getBoundingClientRect();
  const c = [...s.querySelectorAll('.scene-drawn canvas')].map((k) => `${k.width}x${k.height}@${Number(k.style.opacity || 1).toFixed(2)}`);
  const paper = getComputedStyle(s).getPropertyValue('--scene-paper');
  const names = [...s.querySelectorAll('.scene-names button')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => b.textContent.replace(/\n/g, ' '));
  // Is there a drawing at all? Dots that differ on the canvas that shows.
  const top = s.querySelector('.scene-close canvas') ?? [...s.querySelectorAll('.scene-drawn canvas')].find((k) => Number(k.style.opacity || 1) > 0.5);
  let kinds = 0; if (top?.width) { const px = top.getContext('2d').getImageData(0, 0, top.width, top.height).data; const set = new Set(); for (let i = 0; i < px.length; i += 4 * 37) set.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2] | (px[i + 3] ? 1 << 24 : 0)); kinds = set.size; }
  return { ...d, size: `${Math.round(r.width)}x${Math.round(r.height)}`, c: c.join(' '), kinds, paper, names, slip: s.querySelector('.scene-slip:not([hidden])')?.textContent.slice(0, 40) ?? null, closes: s.querySelectorAll('.scene-close').length, switch: s.querySelector('.scene-sides input:checked')?.value, anims: s.getAnimations({ subtree: true }).length };
});
const quiet = async (frame) => { const a = await frame.evaluate(() => [globalThis.__raf, globalThis.__put]); await sleep(1500); const b = await frame.evaluate(() => [globalThis.__raf, globalThis.__put]); return `in 1.5 s ${b[0] - a[0]} frames, ${b[1] - a[1]} paintings`; };
const nearPart = async (frame, k = 0) => { const n = H.now(frame).locator('.scene-names button, .scene-list .part'); await n.nth(k).click(); };
const pics = ['lock', 'cone', 'plant-cell'];
try {
  for (const [how, change] of Object.entries({
    'light to dark': async (h) => h.setContext(H.claude('dark')),
    'narrower': async (h) => { await h.setWidth(480); },
    'wider': async (h) => { await h.setWidth(900); },
    'larger text': async (h) => { await h.frame.locator('#settings-btn').click(); await h.frame.locator('#settings input[value="larger"]').check({ force: true }); await h.frame.locator('#settings-btn').click(); },
    'settings and back': async (h) => { await h.frame.locator('#settings-btn').click(); await sleep(500); await h.frame.locator('#settings-btn').click(); },
    'another step and back': async (h) => { await h.frame.evaluate(() => document.activeElement?.blur()); await h.frame.locator('body').press('Alt+ArrowRight'); await sleep(400); await h.frame.locator('body').press('Alt+ArrowLeft'); },
  })) {
    for (const when of ['while it turns', 'near a part', 'on the way to a part', 'just after the answer']) {
      const host = await open(browser, { width: 717, cap: 760, init });
      const { frame, seen } = host;
      try {
        await show(host, 'quicksort', { blocks: [scene(pics[0]), note('b'), scene(pics[1])] });
        await press(frame);
        await sleep(600);
        await H.now(frame).locator('.opt').first().click();
        await press(frame); // Check in 3D
        if (when === 'just after the answer') await sleep(150);
        else {
          await frame.waitForFunction(() => document.querySelector('.step[data-state="now"] .scene')?.hasAttribute('data-awake') && !document.querySelector('.step[data-state="now"] .scene').dataset.moving, null, { timeout: 15000 });
          await sleep(300);
          if (when === 'while it turns') { await H.now(frame).locator('.scene-sides .seg').first().click(); await sleep(180); }
          if (when === 'near a part') { await nearPart(frame); await sleep(1600); }
          if (when === 'on the way to a part') { await nearPart(frame); await sleep(250); }
        }
        await change(host);
        await sleep(3500);
        const p = await pic(frame); const s = await state(frame);
        const q = await quiet(frame);
        const bad = [];
        if (!p) bad.push('no picture'); else {
          if (p.kinds < 6) bad.push(`nothing drawn (${p.kinds} colours)`);
          if (p.moving) bad.push('still says it moves');
          if (p.turning) bad.push('still says it turns');
          if (!/ 0 frames, 0 paint/.test(q)) bad.push(q);
          if (how === 'light to dark' && !/#1|#2|rgb\((1|2|3)/.test(p.paper)) bad.push(`paper ${p.paper}`);
          if (p.anims) bad.push(`${p.anims} animations left`);
        }
        if (s.busy === 'true') bad.push('the main button is still busy');
        // On to the end of the picture.
        const mains = [];
        for (let k = 0; k < 9; k++) { const t = await state(frame); if (t.step !== s.step) break; mains.push(t.main); if (t.busy === 'true') { await sleep(1200); continue; } if (t.off === 'true') { bad.push(`main button "${t.main}" is off`); break; } await press(frame); await sleep(900); }
        const e = await state(frame);
        if (e.step === s.step) bad.push(`can't go on: ${mains.join(' > ')}`);
        log(bad.length ? 'BAD ' : 'ok  ', how, '|', when, '|', bad.length ? bad : '', p && { side: p.side, near: p.near, size: p.size, sw: p.switch, slip: p.slip, names: p.names.length, closes: p.closes }, mains.join(' > '), '->', e.step, seen.errors);
        if (bad.length) await shot(host, `t36-${how}-${when}.png`.replace(/ /g, '-'));
      } catch (e) { log('STOPPED', how, when, String(e.message).slice(0, 200), await pic(frame).catch(() => null)); }
      await host.close();
    }
  }
} finally { await browser.close(); }
