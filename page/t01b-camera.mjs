// H1b: Film my try, then Start over (Clear and start again) while the browser still asks for the camera; then Allow.
import { launch, open, show, state, log, press, H, sleep, goTo } from './lib.mjs';
const browser = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']);
const init = () => {
  if (!navigator.mediaDevices) return;
  const real = navigator.mediaDevices.getUserMedia?.bind(navigator.mediaDevices);
  globalThis.__asked = 0; globalThis.__tracks = [];
  navigator.mediaDevices.getUserMedia = async (c) => { globalThis.__asked++; await new Promise((r) => (globalThis.__allow = r)); const s = await real(c); globalThis.__tracks.push(...s.getTracks()); return s; };
};
const cam = (frame) => frame.evaluate(() => ({ live: (globalThis.__tracks ?? []).filter((t) => t.readyState === 'live').length, players: document.querySelectorAll('video').length, stop: [...document.querySelectorAll('button')].filter((b) => /Stop filming/.test(b.textContent)).length }));
try {
  const host = await open(browser, { width: 717, init, allow: 'camera', sandbox: 'allow-scripts allow-same-origin' });
  const { frame, seen } = host;
  await show(host, 'balisong-y2k');
  await press(frame);
  await goTo(frame, 'you-vs-pro');
  await press(frame);
  await sleep(300);
  await frame.locator('#settings-btn').click();
  await frame.locator('#restart button').first().click();
  await frame.getByRole('button', { name: 'Clear and start again' }).click();
  await sleep(300);
  log('started over', await state(frame));
  await frame.evaluate(() => globalThis.__allow());
  await sleep(1500);
  log('after Allow', await cam(frame), await state(frame));
  await press(frame); // Start
  for (let k = 0; k < 6; k++) { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); await sleep(150); }
  log('six steps on', await cam(frame), (await state(frame)).step, seen.errors);
  await sleep(2000);
  log('2 s later', await cam(frame));
  await host.close();
} finally { await browser.close(); }
