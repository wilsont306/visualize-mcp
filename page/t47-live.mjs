// What changes while the lesson is open (light to dark, width, text size, font, the chat to full screen) must end the same as when the
// lesson was opened that way. Two pages side by side make the same moves; one is changed while on the step, the other was so
// from the start; their pictures are compared, dot by dot. node t47-live.mjs <change> <lessons> <moves>
import { launch, open, show, log, press, H, sleep, state, scene, note } from './lib.mjs';
import { act } from './lib2.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DIR = '/tmp/claude-0/s/187930985799/scratchpad/whole/page/live';
mkdirSync(DIR, { recursive: true });
const [change = 'dark', lessons = 'cell,sort,sn2,motor,balisong-y2k,python-basics,pics', moves = '2'] = process.argv.slice(2);
const set = (name, on, off) => ({ from: off, live: async (h) => { await pickSetting(h, on); }, back: async (h) => { await pickSetting(h, off); }, fresh: async (h) => { await pickSetting(h, on); } });
const pickSetting = async (h, v) => { const was = await h.frame.evaluate(() => scrollY); await h.frame.evaluate((v) => { const r = document.querySelector(`#settings input[value="${v}"]`); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }, v); await h.frame.evaluate((y) => scrollTo(0, y), was); };
const CHANGES = {
  dark: { opts: {}, freshOpts: { theme: 'dark' }, live: async (h) => { h.setContext(H.claude('dark')); await H.paintChat(h.tab, 'dark'); }, back: async (h) => { h.setContext(H.claude('light')); await H.paintChat(h.tab, 'light'); } },
  darkfull: { opts: { mode: 'fullscreen', view: [1100, 1500] }, freshOpts: { theme: 'dark' }, live: async (h) => h.setContext(H.claude('dark')), back: async (h) => h.setContext(H.claude('light')) },
  narrow: { opts: { width: 717 }, freshOpts: { width: 480 }, live: async (h) => h.setWidth(480), back: async (h) => h.setWidth(717) },
  phone: { opts: { width: 717 }, freshOpts: { width: 360 }, live: async (h) => h.setWidth(360), back: async (h) => h.setWidth(717) },
  wide: { opts: { width: 480 }, freshOpts: { width: 1100 }, live: async (h) => h.setWidth(1100), back: async (h) => h.setWidth(480) },
  larger: { opts: {}, freshOpts: {}, ...set('text', 'larger', 'normal') },
  book: { opts: {}, freshOpts: {}, ...set('font', 'book', 'plain') },
  full: { opts: { width: 1100, view: [1100, 1500] }, freshOpts: { mode: 'fullscreen', view: [1100, 1500] }, live: async (h) => { h.setContext({ displayMode: 'fullscreen' }); }, back: async (h) => { h.setContext({ displayMode: 'inline' }); await sleep(200); } },
};
const C = CHANGES[change];
const browser = await launch();
const blank = await (await browser.newContext()).newPage();
await blank.goto('about:blank');
const differ = (a, b) => blank.evaluate(async ([a, b]) => {
  const load = async (s) => { const im = new Image(); im.src = `data:image/png;base64,${s}`; await im.decode(); return im; };
  const [x, y] = await Promise.all([load(a), load(b)]);
  const W = Math.max(x.width, y.width), HH = Math.max(x.height, y.height);
  const px = (im) => { const c = document.createElement('canvas'); c.width = W; c.height = HH; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, W, HH).data; };
  const [p, q] = [px(x), px(y)]; let n = 0, l = W, t = HH, r = 0, bt = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 28) { n++; const X = (i / 4) % W, Y = Math.floor(i / 4 / W); l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); bt = Math.max(bt, Y); }
  return { size: [x.width, x.height, y.width, y.height], n, box: n ? [l, t, r, bt] : null };
}, [a.toString('base64'), b.toString('base64')]);
const settle = async (h) => { await sleep(250); await H.steady(h.frame).catch(() => {}); await h.frame.waitForFunction(() => { const s = document.querySelector('.step[data-state="now"] .scene'); return !s || (s.dataset.sharp !== undefined && s.dataset.moving === undefined && s.dataset.turning === undefined); }, null, { timeout: 9000 }).catch(() => {}); await sleep(200); };
const snap = async (h) => { await h.tab.mouse.move(1, 1); await h.frame.evaluate(() => { document.activeElement?.blur?.(); }); return h.tab.locator('#f').screenshot({ animations: 'disabled' }); };
let bad = 0, looked = 0;
try {
  for (const lesson of lessons.split(',')) {
    const base = { motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) };
    const live = await open(browser, { ...base, ...C.opts }); const fresh = await open(browser, { ...base, ...C.opts, ...C.freshOpts });
    try {
      const give = (h) => (lesson === 'pics' ? show(h, 'quicksort', { blocks: [scene('lock'), scene('cone'), note('b'), scene('plant-cell')] }) : show(h, lesson));
      await give(live); await give(fresh);
      if (C.fresh) await C.fresh(fresh);
      const n = await live.frame.evaluate(() => document.querySelectorAll('.step').length);
      const index = (h) => h.frame.evaluate(() => [...document.querySelectorAll('.step')].findIndex((s) => s.dataset.state === 'now'));
      for (let k = 0; k < n; k++) for (let m = 0; m <= (k ? Number(moves) : 0); m++) {
        if (!m) { // both to step k
          let ok = true;
          for (const h of [live, fresh]) { for (let t = 0; t < 12 && (await index(h)) < k; t++) { if ((await index(h)) === 0) await press(h.frame); else { await h.frame.evaluate(() => document.activeElement?.blur()); await h.frame.locator('body').press('Alt+ArrowRight'); } await sleep(80); } ok &&= (await index(h)) === k; }
          if (!ok) break;
        }
        if (m) { const did = []; for (const h of [live, fresh]) did.push(await act(h.frame, m).catch((e) => `failed ${String(e.message).slice(0, 60)}`)); if (did[0] === null) break; if (did[0] !== did[1]) { log('the two pages are not alike', lesson, k, m, did); break; } }
        await Promise.all([settle(live), settle(fresh)]);
        const [s1, s2] = [await state(live.frame), await state(fresh.frame)];
        if (s1.step !== s2.step) { log('not on the same step', s1.step, s2.step); break; }
        await C.live(live); await settle(live);
        const [a, b] = [await snap(live), await snap(fresh)];
        const d = await differ(a, b); looked++;
        const off = d.size[0] !== d.size[2] || Math.abs(d.size[1] - d.size[3]) > 1;
        if (d.n > 150 || off) { bad++; const f = `${change}-${lesson}-${k}-${m}`; writeFileSync(`${DIR}/${f}-live.png`, a); writeFileSync(`${DIR}/${f}-fresh.png`, b); log('DIFFERENT', change, lesson, s1.step, 'move', m, d); }
        await C.back(live); await settle(live);
        if ((await index(live)) !== k) break;
      }
      log(lesson, 'done');
    } catch (e) { log('STOPPED', lesson, String(e.message).slice(0, 300)); }
    log('errors', [...live.seen.errors, ...fresh.seen.errors].filter((e) => !/Failed to load|ERR_FAILED/.test(e)).slice(0, 3));
    await live.close(); await fresh.close();
  }
} finally { await browser.close(); }
log(change, 'pictures compared', looked, 'different', bad);
