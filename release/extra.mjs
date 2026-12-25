// The things still to see: the recap of a lesson on one's own notes on 0.5.0's page after a rollback; the new page with 0.5.0's
// saved settings; what the new page shows for the notes (steps' names, Ask's list, settings, a photo and hint, the 3D names).
import { readFileSync } from 'node:fs';
import { launch, show, wait } from './host.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const R = (f) => readFileSync(`${W}/res/${f}`, 'utf8');
const browser = await launch();
const say = (...a) => console.log(...a);
const part = async (name, fn) => { try { await fn(); } catch (e) { say(`== ${name}: FAILED ${String(e.stack ?? e).slice(0, 600)}`); } };
const open = async (pageOf, resultOf, o = {}, kind = 'teach') => {
  const p = JSON.parse(R(`${pageOf}-pages.json`))[kind], { args, result } = JSON.parse(R(`${resultOf}.json`));
  const s = await show(browser, { page: R(p.file), ui: p.ui, width: 780, height: 700, ...o });
  await s.bridge.sendToolInput({ arguments: args }); await s.bridge.sendToolResult(result);
  await wait(() => s.frame.evaluate(() => Boolean(document.querySelector('.step[data-state="now"]'))), 'the lesson');
  return s;
};
const now = (f) => f.locator('.step[data-state="now"]');
await part('the recap after a rollback', async () => {
  const { tab, frame, seen } = await open('old', 'x-old-taught-notes');
  await now(frame).locator('[data-primary]').first().click(); await tab.waitForTimeout(150);
  for (let i = 0; i < 9; i++) { await frame.locator('body').press('Alt+ArrowRight'); await tab.waitForTimeout(150); }
  await tab.screenshot({ path: `${W}/shots/rollback-notes-recap.png` });
  say("== 0.5.0's page, a lesson on one's own notes, at its end:", (await frame.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 260)); say('   errors', seen.errors.map((e) => e.split('\n')[0]).join(' | ')); await tab.close();
});
await part('kept settings', async () => {
  for (const [name, kept] of [['playful, yellow paper, dark, large, book, whole, no sure', { view: 'whole', look: 'dark', style: 'playful', paper: 'yellow', text: 'large', font: 'book', sure: 'off' }], ['bold', { style: 'bold', paper: 'cream' }], ['glass', { style: 'glass' }], ['not a table', 7]]) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 }, reducedMotion: 'reduce' }); const tab = await ctx.newPage(); const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.route('**/*', (r) => r.request().url() === 'https://lesson.test/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(process.env.LESSON, 'utf8') }) : r.abort());
    await tab.addInitScript((k) => localStorage.setItem('learn-settings', JSON.stringify(k)), kept);
    await tab.goto('https://lesson.test/'); await tab.locator('.step[data-state="now"]').first().waitFor();
    say(`== kept by 0.5.0: ${name}: page`, JSON.stringify(await tab.evaluate(() => ({ ...document.documentElement.dataset }))), 'errors', errors.join(' | ') || 'none');
    if (name.startsWith('playful')) { await tab.locator('#settings-btn').click(); await tab.waitForTimeout(150); await tab.screenshot({ path: `${W}/shots/kept-settings.png` }); say('   settings ticked:', (await tab.locator('#settings input:checked').evaluateAll((l) => l.map((i) => `${i.name}=${i.value}`))).join(' ')); }
    await ctx.close();
  }
});
await part('steps, Ask, settings', async () => {
  const { tab, frame, seen } = await open('new', 'new-photosynthesis-notes');
  await now(frame).locator('[data-primary]').first().click(); await tab.waitForTimeout(150);
  await frame.locator('#map-btn').click(); await tab.waitForTimeout(300); await tab.screenshot({ path: `${W}/shots/new-names.png` });
  await frame.locator('body').press('Escape'); await tab.waitForTimeout(150);
  await frame.locator('#ask-btn').click(); await tab.waitForTimeout(300); await tab.screenshot({ path: `${W}/shots/new-ask.png` });
  say('== Ask on a note offers:', JSON.stringify(await frame.locator('button:visible').evaluateAll((l) => l.map((b) => b.textContent.trim().replace(/\s+/g, ' ')).filter((t) => t.length > 14))), 'messages sent by the press on Ask:', seen.messages.length);
  await frame.locator('body').press('Escape'); await frame.locator('#settings-btn').click(); await tab.waitForTimeout(200); await tab.screenshot({ path: `${W}/shots/new-settings.png` });
  say('== settings:', (await frame.locator('#settings').innerText()).replace(/\s+/g, ' ').slice(0, 400));
  await tab.close();
});
await part('beside the chat', async () => {
  const { tab, frame } = await open('new', 'new-balisong-y2k', { mode: 'fullscreen', width: 1000, height: 760 });
  await now(frame).locator('[data-primary]').first().click(); for (let i = 0; i < 3; i++) { await frame.locator('body').press('Alt+ArrowRight'); await tab.waitForTimeout(250); }
  await tab.waitForTimeout(600); await tab.screenshot({ path: `${W}/shots/new-skill-beside.png` }); say('== the how-to beside the chat:', (await now(frame).innerText()).replace(/\s+/g, ' ').slice(0, 300)); await tab.close();
});
for (const typed of ['1/2', '0.5']) await part('a fraction', async () => {
  const { tab, frame } = await open('new', 'x-fraction', {}, 'practice');
  if (await now(frame).locator('input.answer, .answer').count() === 0) { await now(frame).locator('[data-primary]').first().click(); await tab.waitForTimeout(150); }
  await now(frame).locator('.answer').first().fill(typed); await now(frame).locator('[data-primary]').first().click(); await tab.waitForTimeout(400);
  await tab.screenshot({ path: `${W}/shots/fraction-${typed.replace('/', '_')}.png` }); say(`== typed "${typed}" where the answer is 0.5:`, (await now(frame).innerText()).replace(/\s+/g, ' ').slice(0, 330)); await tab.close();
});
await browser.close(); process.exit(0);
