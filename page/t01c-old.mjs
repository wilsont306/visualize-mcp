// The camera test on today's page (0.5.0): Film my try, on to the next step while the browser still asks, then Allow.
import { launch, open, log, sleep, PAGE, CSP, HERE } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
PAGE.old = readFileSync(join(HERE, 'old-page-teach.html'), 'utf8'); CSP.old = CSP.teach;
const OLD = JSON.parse(readFileSync(join(HERE, 'taught-old.json'), 'utf8'));
const browser = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']);
const init = () => {
  if (!navigator.mediaDevices) return;
  const real = navigator.mediaDevices.getUserMedia?.bind(navigator.mediaDevices);
  globalThis.__asked = 0; globalThis.__tracks = [];
  navigator.mediaDevices.getUserMedia = async (c) => { globalThis.__asked++; await new Promise((r) => (globalThis.__allow = r)); const s = await real(c); globalThis.__tracks.push(...s.getTracks()); return s; };
};
try {
  const host = await open(browser, { width: 717, init, page: 'old', allow: 'camera', sandbox: 'allow-scripts allow-same-origin' });
  const { frame, seen } = host; const t = OLD['balisong-y2k'];
  await host.bridge.sendToolInput({ arguments: t.args }); await host.bridge.sendToolResult(t.result); await sleep(1000);
  await frame.locator('.step[data-state="now"] [data-primary]').click();
  const here = () => frame.evaluate(() => ({ step: document.querySelector('.step[data-state="now"]')?.id, asked: globalThis.__asked, live: globalThis.__tracks.filter((t) => t.readyState === 'live').length, said: document.getElementById('announce')?.textContent }));
  for (let k = 0; k < 8 && !/you-vs-pro/.test((await here()).step); k++) { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); await sleep(200); }
  log('on', await here());
  await frame.locator('.step[data-state="now"] button').filter({ hasText: /Film/ }).first().click(); await sleep(300);
  await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); await sleep(200);
  await frame.evaluate(() => globalThis.__allow()); await sleep(1500);
  log('after Allow, on the next step', await here(), seen.errors.slice(0, 2));
} finally { await browser.close(); }
