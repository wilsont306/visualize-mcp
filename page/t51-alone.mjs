// The lesson opened as a page of its own from the disk: walked, Ask with no chat (a new tab in Claude, or a box to copy where
// that is blocked), settings kept over a reload, two of them open, the camera asked for and left.
import { launch, log, H, sleep, state, HERE } from './lib.mjs';
import { walk, audit, listen, heard } from './lib2.mjs';
const browser = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
const openFile = async (ctx, name) => { const tab = await ctx.newPage(); tab.setDefaultTimeout(8000); const seen = { errors: [] }; tab.on('pageerror', (e) => seen.errors.push(String(e.stack ?? e).slice(0, 400))); tab.on('console', (m) => m.type() === 'error' && seen.errors.push(m.text().slice(0, 200))); await tab.goto(`file://${HERE}/alone/${name}.html`); const frame = tab.mainFrame(); await H.opened(frame); return { tab, frame, seen, ctx }; };
const quietly = (e) => !/Failed to load|ERR_|net::/.test(e);
try {
  for (const [name, view, touch] of [['cell', { width: 1280, height: 800 }, false], ['python-basics', { width: 390, height: 780 }, true], ['balisong-y2k', { width: 900, height: 800 }, false]]) {
    const ctx = await browser.newContext({ viewport: view, hasTouch: touch, reducedMotion: 'reduce' });
    await ctx.route(/^https?:/, (r) => (/claude\.ai/.test(r.request().url()) ? r.fulfill({ contentType: 'text/html', body: '<title>claude</title>' }) : r.abort()));
    const pops = []; ctx.on('page', (p) => { if (!/^file:/.test(p.url())) pops.push(p); });
    const host = await openFile(ctx, name); const { frame, tab, seen } = host;
    log('---', name, view, await state(frame));
    const told = new Set(); const end = await walk(host, async (what) => { for (const b of await audit(frame)) { const key = b.replace(/\d+/g, '#'); if (!told.has(key)) { told.add(key); log('AUDIT', what, b); } } }, { most: 10 });
    log('walked to', end, 'errors', seen.errors.filter(quietly));
    // Ask, on the recap: opens Claude in a new tab.
    await frame.locator('#ask-btn').click(); await sleep(200);
    const rows = frame.locator('.ask-list:not([hidden]) .btn-row'); log('Ask offers', await rows.count(), 'and to copy', await frame.locator('.ask-list:not([hidden]) .btn-tool').count());
    await rows.first().click(); await sleep(700);
    log('a new tab', pops.length, pops.map((p) => `${p.url().length} characters: ${decodeURIComponent(p.url()).slice(0, 260)}`), await frame.locator('#tutor-note').innerText().catch(() => ''));
    // A browser that blocks the new tab.
    await tab.bringToFront(); await tab.evaluate(() => { window.open = () => null; });
    await frame.locator('#ask-btn').click(); await sleep(150); await frame.locator('.ask-list:not([hidden]) .btn-row').first().click(); await sleep(400);
    log('blocked:', await frame.evaluate(() => ({ note: document.getElementById('tutor-note').textContent, copy: !document.getElementById('copy').hidden, focus: document.activeElement.id })));
    // Settings kept over a reload; the answers start afresh.
    await frame.locator('#settings-btn').click(); await frame.locator('#settings input[value="larger"]').check({ force: true }); await sleep(100);
    await tab.reload(); await H.opened(tab.mainFrame()); log('after a reload', await tab.mainFrame().evaluate(() => document.documentElement.dataset.text), (await state(tab.mainFrame())).step, await tab.mainFrame().evaluate(() => localStorage.getItem('learn-settings')));
    await ctx.close();
  }
} finally { await browser.close(); }
