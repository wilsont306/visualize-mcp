// Comparing two clips (a stand-in tracker): another clip loaded while it tracks, the step left while it tracks, Start over
// while it tracks, and a clip that is taken out by an error meanwhile.
import { launch, open, show, log, press, H, sleep, state, shot } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const browser = await launch(['--autoplay-policy=no-user-gesture-required']);
const cmp = (frame) => frame.evaluate(() => { const s = document.getElementById('step-you-vs-pro') ?? [...document.querySelectorAll('.step')].find((x) => x.querySelector('.pro-compare')); const b = [...s.querySelectorAll('button')].find((x) => /Track and compare/.test(x.textContent)); return { off: b.disabled, aria: b.getAttribute('aria-disabled'), bar: !s.querySelector('progress').hidden, at: s.querySelector('progress').value, says: s.querySelector('.report').innerText.replace(/\s+/g, ' ').slice(0, 160), counts: [...s.querySelectorAll('.count')].map((x) => x.textContent) }; });
async function ready() {
  const host = await open(browser, { mode: 'fullscreen', view: [900, 900], before: (tab) => H.trackHands(tab) });
  const { frame } = host;
  await show(host, 'balisong-y2k'); await listen(frame); await press(frame);
  const n = await frame.evaluate(() => [...document.querySelectorAll('.step')].map((s) => s.id).length);
  let k = 1; for (; k < n; k++) { await H.toStep(frame, k); if (await H.now(frame).locator('.pro-compare').count()) break; }
  await H.loadClip(host, 'Load my clip');
  await H.now(frame).locator('.pro-compare summary').click();
  await H.loadClip(host, 'Load the pro clip');
  await sleep(300); await heard(frame);
  return { ...host, step: k };
}
const go = async (host) => H.now(host.frame).getByRole('button', { name: 'Track and compare' }).click();
try {
  { // 0. as it should go
    const host = await ready(); const { frame, seen } = host;
    log('0 ready', await cmp(frame)); await go(host);
    for (let t = 0; t < 40 && (await cmp(frame)).bar; t++) await sleep(250);
    log('0 compared', await cmp(frame), await heard(frame), seen.errors); await host.close();
  }
  { // 1. another clip of the student's while the pro's is tracked
    const host = await ready(); const { frame, seen, tab } = host;
    await go(host); await sleep(150); log('1 tracking', await cmp(frame));
    const other = H.loadClip(host, 'Load my clip').catch((e) => log('1 loading', String(e.message).slice(0, 160)));
    await other;
    for (let t = 0; t < 60 && (await cmp(frame)).bar; t++) await sleep(250);
    log('1 after another clip, up to 15 s later', await cmp(frame), await heard(frame), seen.errors); await shot(host, 't62-1.png'); await host.close();
  }
  { // 2. another pro clip while it is tracked
    const host = await ready(); const { frame, seen } = host;
    await go(host); await sleep(150); log('2 tracking', await cmp(frame));
    await H.loadClip(host, 'Load the pro clip').catch((e) => log('2 loading', String(e.message).slice(0, 160)));
    for (let t = 0; t < 60 && (await cmp(frame)).bar; t++) await sleep(250);
    log('2 after another pro clip, up to 15 s later', await cmp(frame), await heard(frame), seen.errors); await shot(host, 't62-2.png'); await host.close();
  }
  { // 3. left while the tracker loads, then it comes
    const host = await ready(); const { frame, seen } = host;
    await frame.evaluate(() => { globalThis.__hold = new Promise((r) => (globalThis.__free = r)); });
    await go(host); await sleep(300); log('3 loading', await cmp(frame), await heard(frame));
    await press(frame); await sleep(500); log('3 on the next step', await state(frame), await heard(frame));
    await frame.evaluate(() => globalThis.__free());
    for (let t = 0; t < 40 && (await cmp(frame)).bar; t++) await sleep(250);
    log('3 it came: now on', (await state(frame)).step, 'heard', await heard(frame), await cmp(frame), 'chat was told of', JSON.parse(seen.context.at(-1).replace(/^[^{]*/, '')).now, JSON.parse(seen.context.at(-1).replace(/^[^{]*/, '')).step); await host.close();
  }
  { // 4. filming, then the file box is used at the same time? Film while a comparison runs
    const host = await ready(); const { frame, seen } = host;
    await go(host); await sleep(100);
    const b = H.now(frame).getByRole('button', { name: 'Load my clip' }); log('4 can load another clip while it compares:', await b.isVisible(), await b.isEnabled(), 'Continue works:', await H.label(frame));
    await host.close(); void seen;
  }
} finally { await browser.close(); }
