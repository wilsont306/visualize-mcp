// A slow walk through a lesson in the real page, with a stopwatch: every word that shows is read once, at 180 a minute, and
// every press, thought and move has its own time. One question in `miss` is answered wrong first.
//   node walk.mjs <worktree> <miss: 3 = every third, 0 = none> name ...
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const S = '/home/user/work';
const [W, missArg, ...names] = process.argv.slice(2);
const MISS = Number(missArg);
const { buildLesson } = await import(pathToFileURL(join(W, 'src/page.js')).href);
const { PYTHON } = await import(pathToFileURL(join(W, 'src/page/python.js')).href);
const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
const { chromium } = createRequire(join(root, 'noop.js'))('playwright');

// The stopwatch's own times, in seconds (a press: Card, Moran and Newell's keystroke-level model, a thought and a point).
const T = { word: 60 / 180, press: 2.5, pick: 1.5, think: 15, again: 8, drawing: 5, label: 1, name: 6, place: 3, move: 1.2, char: 0.3, compose: 60 / 20, codeLine: 4 };
const plain = (t) => String(t).replace(/`([^`\n]+)`/g, '$1').replace(/\s+/g, ' ').trim();
const cjk = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;

async function given(name) {
  if (name.startsWith('ex:')) {
    const j = JSON.parse(await readFile(join(W, `docs/examples/${name.slice(3)}.json`), 'utf8'));
    return { lesson: j.lesson, brief: j.research };
  }
  const read = async (f) => JSON.parse(await readFile(`${S}/lessons/${name}/${f}.json`, 'utf8'));
  const l = await read('lesson');
  return { lesson: l.lesson ?? l, brief: await read('brief') };
}

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const out = [];
for (const name of names) {
  const { lesson, brief } = await given(name);
  const shown = { references: [], safety: [], ...brief };
  const html = await buildLesson({ brief: shown, lesson, media: {} });
  const page = await browser.newPage({ viewport: { width: 1000, height: 1100 }, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(/^https?:/, (r) => r.abort()); // nothing goes out
  await page.route('https://lesson.test/', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  const version = PYTHON.base.match(/pyodide@([^/]+)\//)[1];
  await page.route(/cdn\.jsdelivr\.net\/npm\/pyodide@[^/]+\//, async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    const types = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
    try { await route.fulfill({ body: await readFile(join(W, `node_modules/.cache/pyodide-${version}/package`, file)), contentType: types[file.split('.').pop()] ?? 'application/octet-stream', headers: { 'access-control-allow-origin': '*' } }); } catch { await route.fulfill({ status: 404 }); }
  });
  await page.goto('https://lesson.test/');
  await page.waitForSelector('.step[data-state="now"]');

  // Words not read before, in the open card (and what stands round it: the head is left out).
  const fresh = () => page.evaluate((cjkSource) => {
    const cjk = new RegExp(cjkSource, 'gu');
    const seen = (window.__seen ??= new Set());
    const card = document.querySelector('.step[data-state="now"]');
    let words = 0;
    const texts = [];
    const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement;
      if (!n.data.trim() || e.closest('.sr-only, [aria-hidden="true"], option, .kbd, textarea')) continue;
      if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      if (![...r.getClientRects()].some((b) => b.width > 1 && b.height > 1)) continue;
      const button = e.closest('button:not(.btn-row)');
      const key = `${button ? 'button' : card.id}|${n.data.replace(/\s+/g, ' ').trim()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const t = n.data;
      const c = (t.match(cjk) ?? []).length;
      const w = (t.replace(cjk, ' ').match(/[\p{L}\p{N}][^\s]*/gu) ?? []).length + c * 0.7;
      words += w;
      texts.push(t.trim());
    }
    return { words, texts, card: card.id };
  }, cjk.source);

  const steps = [];
  let now = null;
  const clock = { read: 0, do: 0, words: 0 };
  const spend = (kind, s) => { clock[kind] += s; now[kind] += s; };
  const read = async () => { const f = await fresh(); if (process.env.TEXTS && f.texts.length) console.log(`     [${f.card}] ${f.words.toFixed(0)}w: ${f.texts.join(' | ')}`); clock.words += f.words; now.words += f.words; spend('read', f.words * T.word); };
  const card = () => page.locator('.step[data-state="now"]');
  const primary = () => card().locator('[data-primary]');
  const label = async () => (await primary().locator('.go-label').textContent()).trim();
  const press = async (loc = primary(), s = T.press) => { await loc.click(); spend('do', s); await page.waitForTimeout(60); await read(); };
  const start = (what) => { now = { what, read: 0, do: 0, words: 0 }; steps.push(now); };

  const everything = lesson.blocks.flatMap((b) => [...(b.questions ?? []), ...(b.problems ?? [])]);
  const asks = new Map(everything.flatMap((q) => [q, ...(q.again ? [{ ...q.again, kind: q.again.kind ?? q.kind }] : [])]).map((q) => [plain(q.q), q]));
  let asked = 0;

  // One question on the open card, answered: wrong first when its turn comes.
  async function answer(review = false) {
    const text = plain(await card().locator('.q').last().textContent());
    const q = asks.get(text);
    if (!q) throw new Error(`no question "${text}"`);
    const miss = !review && MISS > 0 && asked++ % MISS === MISS - 1;
    const work = q.solution ? 10 + 15 * q.solution.length : T.think;
    spend('do', work);
    const typing = async (said) => { await card().locator('input.answer').fill(String(said)); spend('do', String(said).length * T.char + 1); };
    const give = async (right) => {
      if (q.options) {
        const want = right ? plain(q.options[q.answer]) : plain(q.options.find((_, k) => k !== q.answer));
        const rows = card().locator('.opt');
        const n = await rows.count();
        for (let i = 0; i < n; i++) {
          const t = plain(await rows.nth(i).locator('span').nth(1).textContent());
          if (t === want) { await rows.nth(i).click(); break; }
        }
        spend('do', T.pick);
      } else if (q.kind === 'order') {
        const texts = async () => (await card().locator('.order-list .item').evaluateAll((all) => all.map((e) => [...e.childNodes].filter((n) => !n.classList?.contains('sr-only')).map((n) => n.textContent).join('')))).map(plain);
        const want = q.items.map(plain);
        spend('do', want.length * T.place);
        let presses = 0;
        for (;;) {
          const t = await texts();
          let k = 0;
          while (k < t.length - 1 && want.indexOf(t[k]) < want.indexOf(t[k + 1])) k++;
          if (k >= t.length - 1) break;
          await card().locator('.order-list li').nth(k).locator('.moves button').nth(1).click();
          presses++;
        }
        if (!right || presses === 0) { await card().locator('.order-list li').nth(0).locator('.moves button').nth(1).click(); if (right) await card().locator('.order-list li').nth(1).locator('.moves button').nth(0).click(); }
        spend('do', presses * T.move);
      } else if (q.kind === 'label') {
        const d = lesson.blocks.find((b) => b.id === q.diagram);
        const names = q.targets.map((t) => d.labels.find((l) => l.on === t).text);
        const picks = card().locator('.label-picks select');
        for (let i = 0; i < names.length; i++) {
          if (!(await picks.nth(i).isVisible())) continue;
          await picks.nth(i).selectOption({ label: right ? names[i] : names[(i + 1) % names.length] });
          spend('do', T.name);
        }
      } else if (q.kind === 'number') await typing(right ? q.answer : q.wrong?.[0]?.answer ?? q.answer + 1000);
      else await typing(right ? q.accept[0] : q.wrong?.[0]?.answer ?? 'zzz');
    };
    if (q.kind === 'label') spend('do', T.drawing);
    await read();
    await give(!miss);
    await read();
    await press();
    if (miss) {
      if (q.solution) spend('do', work / 2);
      else spend('do', T.again);
      if ((await label()) === 'Try again') await press();
      await give(true);
      await press();
    }
  }

  const said = await page.locator('.plan-h, .plan-more > summary').first().textContent();
  start('opening');
  await read();
  await press();
  for (;;) {
    const id = await card().getAttribute('id');
    if (id === 'step-recap') break;
    const b = lesson.blocks.find((x) => `step-${x.id}` === id);
    start(b ? `${b.type} ${b.id}` : id.replace('step-', ''));
    await read();
    if (!b) {
      if (await card().locator('.q').count()) await answer(true);
    } else if (b.type === 'quiz' || b.type === 'practice') {
      const n = (b.questions ?? b.problems).length;
      for (let i = 0; i < n; i++) {
        await answer();
        if (i < n - 1) await press();
      }
    } else if (b.type === 'diagram') spend('do', T.drawing + T.label * (b.labels?.length ?? 0));
    else if (b.type === 'steps') {
      for (let i = 0; i < b.items.length; i++) {
        spend('do', 8); // looked at, and done with the hands
        if (i < b.items.length - 1) await press();
      }
      if (b.tries) {
        await press();
        spend('do', b.tries.count * Math.max(8, 4 * b.items.length));
        await card().locator('.try-it input').fill(String(b.tries.target));
        await press();
      }
    } else if (b.type === 'cycle') spend('do', 2 * b.stages.length);
    else if (b.type === 'compare') spend('do', 3);
    else if (b.type === 'note') { if (b.image) spend('do', T.drawing); }
    else if (b.type === 'flashcards') {
      let turned = 0;
      while ((await label()) !== 'Continue') {
        spend('do', 4);
        await press(primary(), 1.5);
        if (MISS > 0 && turned++ % MISS === MISS - 1) await press(card().locator('.sec').getByRole('button', { name: 'Not yet' }), 1.5);
        else await press(primary(), 1.5);
      }
    } else if (b.type === 'rig') {
      const T0 = b.keyframes.at(-1).t;
      await press();
      await page.waitForTimeout((T0 / 0.5) * 1000 + 800);
      await read();
      spend('do', T0 / 0.5 + T0 / 0.5 + 5); // at half speed, once more, and turned round
    } else if (b.type === 'algorithm') {
      let moves = 0;
      while ((await label()) === 'Next move') {
        moves++;
        await primary().click();
        if (moves <= 12) { spend('do', 1.5); await page.waitForTimeout(30); await read(); } else spend('do', 0.3);
      }
      now.what += ` (${moves} moves)`;
      spend('do', 45); // the practice problem, by hand
      await read();
      await card().locator('.algo-practice input').fill((await card().locator('.algo-practice .small-note').textContent()).includes('comma') || /\d.*,.*\d/.test(await card().locator('.algo-practice .small-note').textContent()) ? '1, 2, 3, 4, 5, 6' : '1');
      spend('do', 5);
      if (!(await primary().getAttribute('aria-disabled'))) await press();
      if ((await label()) === 'Try again') {
        await press();
        await card().locator('.algo-practice input').fill((await card().locator('.algo-practice .small-note').textContent()).includes('comma') ? '6, 5, 4, 3, 2, 1' : '2');
        if (!(await primary().getAttribute('aria-disabled'))) await press();
      }
      if ((await label()) !== 'Continue') await card().getByRole('button', { name: 'Skip' }).click().catch(() => {});
      if ((await card().getAttribute('id')) !== id) continue;
    } else if (b.type === 'code') {
      const lines = b.code.split('\n').filter((l) => l.trim()).length;
      spend('do', lines * T.codeLine);
      const py = (code) => { const r = spawnSync('python3', ['-I', '-c', code], { encoding: 'utf8' }); return r.stdout; };
      if (b.task === 'predict') {
        const printed = py(b.code).trimEnd();
        spend('do', T.think + printed.length * T.char);
        await card().locator('.code-guess').fill(printed);
      } else if (b.task === 'modify' || b.task === 'make') {
        const changed = b.solution.split('\n').filter((l) => !b.code.split('\n').includes(l));
        spend('do', 20 + changed.reduce((t, l) => t + 10 + l.trim().length * T.char, 0));
        await card().locator('.code-edit').first().fill(b.solution);
      }
      await primary().click();
      spend('do', 5);
      await page.waitForFunction(() => document.querySelector('.step[data-state="now"] [data-primary] .go-label').textContent === 'Continue', null, { timeout: 120000 });
      await read();
      if (b.task === 'run') spend('do', 20);
    } else if (b.type === 'footage') {
      const refs = b.references.map((r) => brief.references.find((x) => x.id === r)).filter(Boolean);
      spend('do', refs.reduce((t, r) => t + 2 * (r.end - r.start) + 10, 0) + 120 + 30);
    }
    if ((await card().getAttribute('id')) === id) await press();
  }
  start('recap');
  await read();
  await card().locator('#explain-text').fill('It works because of this, and that is why it goes this way and not the other.');
  spend('do', 35 * T.compose * 1); // two or three sentences: about 35 words, at the 20 a minute people compose at
  const keys = card().locator('.key-points summary');
  if (await keys.count()) { await keys.click(); await read(); }
  const total = clock.read + clock.do;
  out.push({ name, total, ...clock, steps, said, errors });
  console.log(`\n== ${name}: ${(total / 60).toFixed(1)} min (reading ${(clock.read / 60).toFixed(1)}: ${Math.round(clock.words)} words; doing ${(clock.do / 60).toFixed(1)})   page says: ${said}${errors.length ? `   ERRORS ${errors.join(' | ')}` : ''}`);
  for (const s of steps) console.log(`   ${((s.read + s.do)).toFixed(0).padStart(4)} s  ${s.what.padEnd(34)} ${Math.round(s.words).toString().padStart(4)} words, ${s.do.toFixed(0)} s doing`);
  await page.close();
}
await browser.close();
await mkdir(`${S}/small/walk/out`, { recursive: true });
await writeFile(`${S}/small/walk/out/${process.env.OUT ?? 'walk'}-${MISS}.json`, JSON.stringify(out, null, 1));
