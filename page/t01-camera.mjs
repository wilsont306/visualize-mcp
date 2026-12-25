// H1: the camera is asked for, the student goes on (or starts over) before the browser's question is answered.
import { launch, open, show, state, TAUGHT, log, press, H, sleep, goTo } from './lib.mjs';
const browser = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']);
// getUserMedia answers only when the test says so, as while the browser asks "Allow camera?".
const init = () => {
  if (!navigator.mediaDevices) return;
  const real = navigator.mediaDevices.getUserMedia?.bind(navigator.mediaDevices);
  globalThis.__asked = 0; globalThis.__tracks = [];
  navigator.mediaDevices.getUserMedia = async (c) => {
    globalThis.__asked++;
    await new Promise((r) => (globalThis.__allow = r));
    let s;
    try { s = await real(c); } catch (e) { globalThis.__real = String(e); const cv = document.createElement('canvas'); cv.width = 160; cv.height = 120; cv.getContext('2d').fillRect(0, 0, 160, 120); s = cv.captureStream(10); }
    globalThis.__tracks.push(...s.getTracks());
    return s;
  };
};
const cam = (frame) => frame.evaluate(() => ({ asked: globalThis.__asked, real: globalThis.__real ?? 'a camera stream', live: (globalThis.__tracks ?? []).filter((t) => t.readyState === 'live').length, inPage: (globalThis.__tracks ?? []).length, status: document.querySelector('[id^="step-you-vs-pro"] .count')?.textContent ?? null }));
try {
  for (const how of ['next step', 'settings', 'start over']) {
    const host = await open(browser, { width: 717, init, allow: 'camera', sandbox: 'allow-scripts allow-same-origin' });
    const { frame, tab, seen } = host;
    await show(host, 'balisong-y2k');
    await press(frame);
    await goTo(frame, 'you-vs-pro');
    log('---', how, await state(frame));
    await press(frame); // Film my try
    await sleep(300);
    log('asked', await cam(frame), (await state(frame)).main);
    if (how === 'next step') { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); }
    if (how === 'settings') await frame.locator('#settings-btn').click();
    if (how === 'start over') {
      await frame.locator('#settings-btn').click();
      await frame.locator('#restart button').first().click();
      log('restart buttons', await frame.locator('#restart').innerText());
      await frame.locator('#restart button').last().click();
      await sleep(200);
      log('restart after', await frame.locator('#restart').innerText().catch(() => 'gone'), (await state(frame)));
    }
    await sleep(200);
    await frame.evaluate(() => globalThis.__allow());
    await sleep(1500);
    log('after Allow, 1.5 s later', await cam(frame), await state(frame));
    await sleep(3000);
    log('4.5 s later', await cam(frame), 'errors', seen.errors);
    await host.close();
  }
} finally { await browser.close(); }
