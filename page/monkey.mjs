// A student who presses anything: random presses, keys, answers, settings, sizes and themes on a lesson, and after each a look
// at what must always hold. node monkey.mjs <seed> <steps a run> <setups, by comma> <lessons, by comma>
import { launch, open, show, log, H, sleep, scene, note, TAUGHT } from './lib.mjs';
const [seed0 = '1', count = '150', setups = 'inline,panel,full,phone,phonefull,whole', lessons = 'mix,python-basics,balisong-y2k,cell,sn2,sort,motor'] = process.argv.slice(2);
let s = Number(seed0) * 7919 + 13;
const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const SETUPS = {
  inline: { width: 717, cap: 700 }, uncapped: { width: 760 }, panel: { mode: 'fullscreen', view: [620, 900] }, full: { mode: 'fullscreen', view: [1280, 800] },
  phone: { width: 390, view: [390, 844], cap: 640, touch: true }, phonefull: { mode: 'fullscreen', view: [390, 780], touch: true, context: { safeAreaInsets: { top: 47, right: 0, bottom: 90, left: 0 } } }, whole: { mode: 'fullscreen', view: [1100, 850], whole: true }, narrow: { mode: 'fullscreen', view: [320, 640] },
};
const browser = await launch();
const problems = new Map();
const say = (what, trail) => { const key = what.replace(/\d+/g, '#').slice(0, 160); if (!problems.has(key)) { problems.set(key, 0); log('PROBLEM', what, '\n    after', trail.slice(-7).join(' > ')); } problems.set(key, problems.get(key) + 1); };
const CHECK = () => {
  const out = [];
  const shown = (e) => Boolean(e?.checkVisibility({ visibilityProperty: true }));
  const nb = document.getElementById('nb');
  const whole = nb.classList.contains('whole');
  const nows = [...document.querySelectorAll('.step[data-state="now"]')];
  const msg = !document.getElementById('wait').hidden;
  if (!msg && !whole && nows.length !== 1) out.push(`${nows.length} steps are open`);
  const panel = [document.getElementById('settings'), document.getElementById('step-map')].filter((p) => !p.hidden);
  if (panel.length > 1) out.push('two panels are open');
  if (!msg && !whole && !panel.length && nows[0] && !shown(nows[0])) out.push('the open step does not show');
  const ids = new Map(); for (const e of document.querySelectorAll('[id]')) ids.set(e.id, (ids.get(e.id) ?? 0) + 1);
  const twice = [...ids].filter(([, n]) => n > 1).map(([id]) => id); if (twice.length) out.push(`ids there twice: ${twice.slice(0, 5)}`);
  const W = innerWidth;
  if (document.documentElement.scrollWidth > W + 1) out.push(`the page is ${document.documentElement.scrollWidth - W}px too wide`);
  const wide = [...document.querySelectorAll('#nb button, #nb input, #nb p, #nb h2, #nb li, #nb textarea, #nb select, #nb .scene, #nb figure')].filter((e) => { if (!shown(e) || e.closest('.sr-only, .table-scroll, .code-wrap, .ol-box, .code-out, .scene, .code-target, .rig-stage, .bars') || e.closest('.seg input')) return false; const r = e.getBoundingClientRect(); return r.width > 2 && (r.right > W + 1 || r.left < -1); });
  if (wide.length) out.push(`past the edge at ${W}px: ${wide.slice(0, 3).map((e) => `${e.localName}.${e.className} "${(e.textContent ?? '').trim().slice(0, 30)}"`).join('; ')}`);
  for (const step of whole ? [] : nows) {
    const main = [...step.querySelectorAll('[data-primary]')].filter(shown);
    if (!panel.length && main.length !== 1) out.push(`${main.length} main buttons on ${step.id}`);
    if (main[0] && !main[0].textContent.trim()) out.push(`a main button with no words on ${step.id}`);
  }
  const text = nb.innerText; const bad = text.match(/.{0,30}(?:undefined|\bNaN\b|\[object |\bnull\b).{0,30}/); if (bad && !/None|null pointer/.test(bad[0])) out.push(`words that say ${bad[0]}`);
  const said = document.getElementById('announce').textContent; if (/undefined|NaN|\[object/.test(said)) out.push(`said aloud: ${said}`);
  const a = document.activeElement;
  if (a && a !== document.body && a.closest('[aria-hidden="true"]')) out.push(`the keyboard is on something hidden from a screen reader: ${a.className}`);
  if (a && a !== document.body && !shown(a) && !a.matches('.opt input, .seg input')) out.push(`the keyboard is on something that does not show: ${a.localName}#${a.id}.${a.className}`);
  const cur = [...document.querySelectorAll('#chips [aria-current="step"]')];
  if (!msg && cur.length !== 1) out.push(`${cur.length} rows say "here"`);
  if (!msg && !whole && nows[0] && cur[0]) { const id = nows[0].id.replace('step-', ''); const row = cur[0].dataset.step; if (row !== id && !(row === '.review' && /-review$/.test(id))) out.push(`the rail says ${row}, the open step is ${id}`); }
  for (const im of document.querySelectorAll('img')) if (shown(im) && !im.alt) out.push('a picture with no words for it');
  const unnamed = [...document.querySelectorAll('button, a, input:not([type=file]), select, textarea')].filter((e) => shown(e) && !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.getAttribute('aria-labelledby') || e.title)); if (unnamed.length) out.push(`a control with no name: ${unnamed[0].outerHTML.slice(0, 120)}`);
  return { out, lost: a === document.body || !a, busy: Boolean(nows.length === 1 && nows[0].querySelector('[data-primary][aria-busy="true"]')), step: nows[0]?.id ?? null, whole, msg, panel: panel[0]?.id ?? null };
};
async function run(setupName, lessonName, seed) {
  s = seed * 7919 + 13;
  const { whole, ...setup } = SETUPS[setupName];
  const host = await open(browser, { theme: pick(['light', 'dark']), motion: pick(['reduce', 'no-preference']), ...setup, before: async (tab) => { await tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => (seed % 2 ? r.abort() : undefined)); } });
  const { frame, tab, seen, setContext, setWidth } = host;
  tab.setDefaultTimeout(1500);
  const trail = [];
  const phone = Boolean(setup.touch);
  try {
    if (lessonName === 'mix') await show(host, 'quicksort', { blocks: [scene('cone'), ...TAUGHT.quicksort.result.structuredContent.lesson.blocks, scene('lock'), note('b'), scene('plant-cell')] });
    else await show(host, lessonName);
    await H.press(frame);
    const card = H.now(frame);
    const click = async (loc, name) => { const n = await loc.count(); if (!n) return null; const it = loc.nth(Math.floor(rnd() * n)); if (!(await it.isVisible())) return null; const words = (await it.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 24); try { if (phone) await it.tap(); else await it.click(); } catch (e) { return `${name} "${words}" (missed: ${String(e.message).split('\n')[0].slice(0, 60)})`; } return `${name} "${words}"`; };
    const key = async (k) => { await tab.keyboard.press(k); return `key ${k}`; };
    if (whole) { await frame.locator('#settings-btn').click(); await frame.locator('#settings input[value="whole"]').check({ force: true }); await frame.locator('#settings-btn').click(); trail.push('whole lesson'); }
    const ACTIONS = [
      [12, () => click(card.locator('[data-primary]:not([aria-disabled="true"])'), 'main')],
      [8, () => click(card.locator('.opt:not(:has(input:disabled))'), 'option')],
      [4, () => click(card.locator('.sure .seg'), 'sure')],
      [5, () => click(card.locator('.acts .sec button'), 'second')],
      [4, () => click(card.locator('.order-list .moves button:enabled'), 'move')],
      [4, async () => { const all = await card.locator('.label-picks select:enabled').all(); if (!all.length) return null; for (const one of all) await one.selectOption({ index: 1 + Math.floor(rnd() * ((await one.locator('option').count()) - 1)) }); return 'labels picked'; }],
      [5, async () => { const box = card.locator('input.answer:enabled, textarea.explain:enabled, textarea.code-guess:enabled, .try-it input:enabled, .explain-back textarea'); if (!(await box.count()) || !(await box.first().isVisible())) return null; await box.first().fill(pick(['3', '7', 'because it is so', '12', ''])); return 'typed'; }],
      [2, async () => { const box = card.locator('.code-edit:not([readonly])'); if (!(await box.count()) || !(await box.first().isVisible())) return null; await box.first().press('End'); await tab.keyboard.type(' # x'); return 'code typed'; }],
      [5, async () => { if (phone || setup.view?.[0] < 600) { const o = await click(frame.locator('#segs'), 'contents'); if (!o || rnd() < 0.2) return o; return `${o} ${await click(frame.locator('#map-list .map-row'), 'row')}`; } return click(frame.locator('#chips .chip'), 'rail'); }],
      [2, () => click(frame.locator('#map-btn, #more-down, #more-up'), 'names')],
      [4, async () => key(pick(['Alt+ArrowRight', 'Alt+ArrowLeft', 'Alt+ArrowRight']))],
      [3, () => key('Escape')], [4, () => key('Enter')], [3, () => key('Tab')], [2, () => key('Shift+Tab')], [2, () => key(pick(['1', '2', '3', 'a', 'b', ' ', 'ArrowDown', 'ArrowUp']))],
      [2, () => click(frame.locator('#settings-btn'), 'settings')],
      [3, async () => { if (await frame.locator('#settings').isHidden()) return null; return click(frame.locator('#settings .seg:not(:has([value="whole"]))'), 'setting'); }],
      [3, () => click(frame.locator('#ask-btn'), 'ask')],
      [2, () => click(frame.locator('.ask-list:not([hidden]) .btn-row'), 'question')],
      [1, () => click(frame.locator('#full-btn'), 'full')],
      [1, async () => { const t = pick(['light', 'dark']); setContext(H.claude(t)); return `theme ${t}`; }],
      [2, async () => { if (setup.mode === 'fullscreen' || phone) return null; const w = pick([717, 620, 590, 760, 520, 900]); await setWidth(w); return `width ${w}`; }],
      [1, async () => { if (setup.mode !== 'fullscreen') return null; const [w, h] = setup.view; const v = pick([[w, h], [Math.max(320, w - 90), h], [w, Math.max(420, h - 250)], [w + 60, h]]); await tab.setViewportSize({ width: v[0], height: v[1] }); await setWidth(v[0]); host.fit(); return `window ${v}`; }],
      [4, () => click(card.locator('.scene-sides .seg'), 'side')],
      [4, async () => { const sc = card.locator('.scene'); if (!(await sc.count())) return null; const b = await sc.boundingBox(); if (!b) return null; const [x, y] = [b.x + b.width * (0.15 + 0.7 * rnd()), b.y + b.height * (0.15 + 0.6 * rnd())]; if (phone) await tab.touchscreen.tap(x, y); else await tab.mouse.click(x, y); return 'on the picture'; }],
      [2, () => click(card.locator('.scene-name, .scene-list .part, .scene-back:not([hidden])'), 'part')],
      [3, () => click(card.locator('.step-list > li > button, .stage-card, .stages button, .went-wrong button'), 'row')],
      [3, () => click(card.locator('.rig-acts button, .rig-poses-acts button, .algo-controls button, .algo-folds button, .algo-folds .seg, .rig-scrub .seg, .choice .seg'), 'part button')],
      [2, () => click(card.locator('summary'), 'fold')],
      [2, () => click(frame.locator('#next'), 'next line')],
      [1, () => click(card.locator('.code-gutter button, .line-notes button, .lc-h button, .seg-group[role="tablist"] button'), 'code button')],
      [0.4, async () => { if (await frame.locator('#settings').isHidden()) return null; const a = await click(frame.locator('#restart button').first(), 'start over'); await sleep(50); const b = await click(frame.locator('#restart button'), 'start over?'); return `${a} ${b}`; }],
      [2, () => click(card.locator('.look-again button, .band .btn, .lc-acts button, .err-card button, .py-down button'), 'card button')],
    ];
    const total = ACTIONS.reduce((n, [w]) => n + w, 0);
    let busy = 0;
    for (let k = 0; k < Number(count); k++) {
      let did = null;
      for (let t = 0; t < 12 && !did; t++) { let r = rnd() * total; const [, act] = ACTIONS.find(([w]) => (r -= w) <= 0) ?? ACTIONS[0]; did = await act().catch((e) => `(${String(e.message).split('\n')[0].slice(0, 80)})`); }
      trail.push(did ?? 'nothing');
      await sleep(pick([0, 20, 60, 150, 400]));
      const { out, lost, busy: b, msg, step, panel } = await frame.evaluate(CHECK);
      for (const o of out) { await sleep(120); const again = await frame.evaluate(CHECK); if (again.out.includes(o)) say(`[${setupName}/${lessonName}/${seed}] ${o} (${step}, ${panel})`, trail); }
      if (lost && /^(main|second|row|part|rail|key|contents|question|setting|names|full|fold|card|side|option|move)/.test(did ?? '') && !/Escape|Tab/.test(did)) { await sleep(60); const again = await frame.evaluate(CHECK); if (again.lost) say(`[${setupName}/${lessonName}/${seed}] the keyboard is nowhere after ${did.replace(/".*"/, '')} (${step}, ${panel})`, trail); }
      busy = b ? busy + 1 : 0;
      if (busy === 25) say(`[${setupName}/${lessonName}/${seed}] the main button is still busy after 25 presses (${step})`, trail);
      if (msg) { say(`[${setupName}/${lessonName}/${seed}] the lesson is gone`, trail); break; }
      for (const e of seen.errors.splice(0)) if (!/Failed to load resource|ERR_FAILED|net::/.test(e)) say(`[${setupName}/${lessonName}/${seed}] error: ${e}`, trail);
    }
    // Can the student still get to the end?
    const end = await frame.evaluate(CHECK);
    log(`${setupName}/${lessonName}/${seed} done at`, end.step, end.panel ?? '', 'messages', seen.messages.length, 'missed presses', trail.filter((t) => /missed/.test(t)).length, trail.filter((t) => /missed/.test(t)).slice(0, 2));
  } catch (e) { log('STOPPED', setupName, lessonName, String(e.message).slice(0, 300), trail.slice(-5).join(' > ')); } finally { await host.close(); }
}
try {
  let k = Number(seed0);
  for (const lesson of lessons.split(',')) for (const setup of setups.split(',')) await run(setup, lesson, k++);
} finally { await browser.close(); }
log('all', Object.fromEntries(problems));
