// The second half: the exam questions, the review and the recap, played wrong first.
// node walks/photo2.mjs <theme> <width> <height> <mode> [name of the run]
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800', mode = 'full', tag] = process.argv.slice(2);
const S = await open({ name: 'photosynthesis', theme, width: +w, height: +h, mode, out: tag ?? `photo2-${mode}-${w}-${theme}` });
const { card, frame } = S;
const say = (label) => S.snap(label);
const set = async (k, word) => card.locator('select:visible').nth(k).selectOption({ label: word });
try {
  // By the rail, or by Contents on a phone, straight to the last step.
  await S.go();
  if (+w < 600) { await frame.locator('#segs').click(); await say('contents'); await frame.locator('#map-list .map-row').nth(7).click(); }
  else await frame.locator('#chips .chip').nth(7).click();
  await say('7 label');
  console.log(await card.locator('select').first().locator('option').allTextContents());
  await set(0, 'CO₂'); await set(1, 'sugar'); await say('two chosen');
  await set(2, 'water'); await set(3, 'oxygen'); await say('all chosen, all wrong');
  await S.sure('Sure'); await S.go(); await say('all wrong, sure');
  console.log(await card.locator('.acts button:visible').allTextContents());
  const hint = card.getByRole('button', { name: 'Need a hint?' });
  if (await hint.isVisible().catch(() => false)) { await hint.click(); await say('hint'); }
  console.log(await S.label());
  if (/Try again/.test(await S.label())) { await S.go(); await say('try again'); }
  console.log(await card.locator('select:visible').count(), await card.locator('select:visible').first().locator('option').allTextContents().catch(() => ''));
  // Second try: one right, two still swapped.
  const n = await card.locator('select:visible').count();
  if (n === 4) { await set(0, 'water'); await set(1, 'sugar'); await set(2, 'CO₂'); await set(3, 'oxygen'); }
  else for (let k = 0; k < n; k++) { const o = await card.locator('select:visible').nth(k).locator('option').allTextContents(); await card.locator('select:visible').nth(k).selectOption({ index: Math.min(o.length - 1, n - k) }); }
  await say('second try, some wrong'); await S.go(); await say('second miss');
  console.log(await card.locator('.acts button:visible').allTextContents());
  const show = card.getByRole('button', { name: 'Show answer' });
  if (await show.isVisible().catch(() => false)) { await show.click(); await say('answer shown'); }
  await S.go(); await say('question 2');
  await S.pickText('Oxygen'); await S.go(); await say('question 2 missed');
  await S.go(); await S.pickText('G3P'); await S.go(); await say('question 2 right the second time');
  await S.go(); await say('question 3');
  await S.pickText('They slow down'); await S.sure('Not sure'); await S.go(); await say('question 3 right, not sure');
  console.log(await S.label(), await card.locator('.acts button:visible').allTextContents());
  const box = card.locator('textarea:visible');
  if (await box.count()) { await box.first().fill('because the empty batteries dont come back'); await say('a reason typed'); await S.go(); await say('a reason given'); }
  await S.go(); await say('after the last question');
  for (let k = 0; k < 8 && /review/.test(await S.at() ?? ''); k++) {
    // On the review: the first one wrong, then right; the rest skipped or answered.
    await S.pick(0).catch(() => {}); await say(`review ${k + 1} picked the first`);
    if (await card.locator('select:visible').count()) { for (let j = 0; j < await card.locator('select:visible').count(); j++) await card.locator('select:visible').nth(j).selectOption({ index: j + 1 }); await say(`review ${k + 1} names`); }
    await S.go(); await say(`review ${k + 1} checked`);
    for (let j = 0; j < 4 && !/Continue|Next|recap|Recap/i.test(await S.label()); j++) {
      const sh = card.getByRole('button', { name: 'Show answer' });
      const hi = card.getByRole('button', { name: 'Need a hint?' });
      if (await sh.isVisible().catch(() => false)) await sh.click(); else if (await hi.isVisible().catch(() => false)) await hi.click(); else await S.go();
      await say(`review ${k + 1} on ${j}`);
    }
    await S.go();
    await say(`after review ${k + 1}`);
  }
  await say('recap?');
  const t = card.locator('textarea:visible');
  if (await t.count()) { await t.first().fill('light makes batteries and then sugar'); await say('recap typed'); await S.btn('Send to Claude'); await say('recap sent'); }
  for (const f of await card.locator('details > summary:visible').all()) { await f.click(); }
  await say('recap, folds open');
} catch (e) { console.log('STOPPED', e.message.slice(0, 700)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
