// Another clip is loaded while two are being compared, with a tracker as slow as a real one (60 ms a frame).
import { launch, open, show, log, press, H, sleep, state, shot } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const browser = await launch(['--autoplay-policy=no-user-gesture-required']);
const SLOW = `
let n = 0;
const hand = (k) => Array.from({ length: 21 }, (_, i) => ({ x: 0.3 + 0.02 * i + 0.03 * Math.sin(k / 3 + i), y: 0.3 + 0.015 * i + 0.03 * Math.cos(k / 4 + i * 1.3), z: 0 }));
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const HandLandmarker = { createFromOptions: async () => ({ detectForVideo: () => { const t = performance.now(); while (performance.now() - t < 60); globalThis.__frames = (globalThis.__frames ?? 0) + 1; return { landmarks: [hand(n++)] }; }, close() {} }) };
export const PoseLandmarker = HandLandmarker;`;
const cmp = (frame) => frame.evaluate(() => { const s = [...document.querySelectorAll('.step')].find((x) => x.querySelector('.pro-compare')); const b = [...s.querySelectorAll('button')].find((x) => /Track and compare/.test(x.textContent)); return { frames: globalThis.__frames, off: b.disabled, aria: b.getAttribute('aria-disabled'), bar: !s.querySelector('progress').hidden, at: Number(s.querySelector('progress').value.toFixed(2)), says: s.querySelector('.report').innerText.replace(/\s+/g, ' ').slice(0, 120), counts: [...s.querySelectorAll('.count')].map((x) => x.textContent) }; });
// A clip as Film my try makes one, long: seconds.
const clip = async (tab, seconds) => Buffer.from(await tab.evaluate(async (seconds) => {
  const c = Object.assign(document.createElement('canvas'), { width: 160, height: 120 }); const g = c.getContext('2d');
  const r = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' }); const parts = []; r.ondataavailable = (e) => parts.push(e.data);
  const done = new Promise((f) => (r.onstop = f)); r.start(); const t0 = performance.now();
  await new Promise((f) => { const go = () => { const k = (performance.now() - t0) / 1000; g.fillStyle = '#fff'; g.fillRect(0, 0, 160, 120); g.fillStyle = '#d9733c'; g.fillRect(20 + 100 * (k % 1), 40, 20, 40); if (k < seconds) requestAnimationFrame(go); else f(); }; go(); });
  r.stop(); await done; const b = new Uint8Array(await new Blob(parts).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(t);
}, seconds), 'base64');
const load = async ({ tab, frame }, name, buffer, file) => { const [ch] = await Promise.all([tab.waitForEvent('filechooser'), H.now(frame).getByRole('button', { name, exact: true }).click()]); await ch.setFiles({ name: file, mimeType: 'video/webm', buffer }); };
try {
  for (const which of ['Load the pro clip', 'Load my clip']) {
    const host = await open(browser, { mode: 'fullscreen', view: [900, 900], before: (tab) => tab.route(/tasks-vision.*vision_bundle/, (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: SLOW })) });
    const { frame, tab, seen } = host;
    await show(host, 'balisong-y2k'); await listen(frame); await press(frame);
    for (let k = 1; k < 9; k++) { await H.toStep(frame, k); if (await H.now(frame).locator('.pro-compare').count()) break; }
    const [one, two] = [await clip(tab, 3), await clip(tab, 3)];
    await load(host, 'Load my clip', one, 'mine.webm'); await H.now(frame).locator('.pro-compare summary').click(); await load(host, 'Load the pro clip', two, 'pro.webm'); await sleep(900);
    log('---', which, 'ready', await cmp(frame)); await heard(frame);
    await H.now(frame).getByRole('button', { name: 'Track and compare' }).click();
    if (which === 'Load my clip') for (let t = 0; t < 100 && !/your clip/.test((await cmp(frame)).says); t++) await sleep(100); else await sleep(700);
    log('tracking', await cmp(frame));
    await load(host, which, one, 'another.webm'); await sleep(1500);
    log('1.5 s after another clip', await cmp(frame));
    let last = await cmp(frame); const t0 = Date.now(); let still = Date.now();
    while (last.bar && Date.now() - t0 < 40000) { await sleep(500); const now = await cmp(frame); if (now.frames !== last.frames || now.at !== last.at) still = Date.now(); last = now; }
    log(last.bar ? `STILL COMPARING after ${Math.round((Date.now() - t0) / 1000)} s, nothing moved for ${Math.round((Date.now() - still) / 1000)} s` : `it ended after ${Math.round((Date.now() - t0) / 1000)} s`, last, 'heard', await heard(frame), 'errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
    await H.now(frame).locator('.pro-compare progress').scrollIntoViewIfNeeded().catch(() => {});
    await shot(host, `t62b-${which.includes('pro') ? 'pro' : 'mine'}.png`);
    if (last.bar) { await H.now(frame).getByRole('button', { name: 'Track and compare' }).click({ force: true }); await sleep(500); log('pressed Track and compare again', await cmp(frame), await heard(frame)); }
    await host.close();
  }
} finally { await browser.close(); }
