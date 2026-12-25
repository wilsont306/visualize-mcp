// "Test me first": an impatient student who wants only the questions. Answers the first thing each time, asks no hint,
// shows the answer when it can, and goes on to the recap. node walks/testfirst.mjs <lesson> <theme> <w> <h> <mode>
import { open, stop } from '../drive.mjs';
const [name = 'photosynthesis', theme = 'light', w = '1280', h = '800', mode = 'full'] = process.argv.slice(2);
const S = await open({ name, theme, width: +w, height: +h, mode, out: `test-${name}-${mode}-${w}-${theme}` });
const { frame, card, tab } = S;
const say = async (l) => { await S.snap(l); console.log(`--- ${S.n} ${l}`); };
const words = async () => (await card.innerText()).replace(/\s+/g, ' ').slice(0, 420);
try {
  await card.getByRole('button', { name: 'Test me first' }).click(); await S.rest(); await say(`after Test me first: ${await S.at()}`); console.log('    ', await words());
  let last = '';
  for (let k = 0; k < 60; k++) {
    const at = await S.at(); const label = await S.label();
    if (at !== last) { await say(`at ${at}`); last = at; }
    if (/recap/.test(at)) break;
    const off = await S.main.evaluate((b) => b.getAttribute('aria-disabled') === 'true' || b.disabled);
    if (/^Check/.test(label) && off) {
      const opt = card.locator('.opt:visible'), sel = card.locator('select:visible'), inp = card.locator('input[type="text"]:visible, input:not([type]):visible, .answer-box input:visible, textarea:visible');
      if (await sel.count()) for (let j = 0; j < await sel.count(); j++) { const o = (await sel.nth(j).locator('option').allTextContents()).filter((x) => !/Choose/.test(x)); await sel.nth(j).selectOption({ label: o[0] }); }
      else if (await opt.count()) await opt.nth(k % Math.min(2, await opt.count())).click();
      else if (await inp.count()) await inp.first().fill('7');
      else { const sk = card.getByRole('button', { name: 'Skip', exact: true }); if (await sk.count()) await sk.first().click(); else { console.log('    stuck here', await words()); break; } }
      await S.rest();
      const off2 = await S.main.evaluate((b) => b.getAttribute('aria-disabled') === 'true' || b.disabled);
      if (off2) { const sk = card.getByRole('button', { name: /^(Skip|Show answer|Show solution)$/ }); if (await sk.count()) { await sk.first().click(); await S.rest(); console.log('    skipped or shown at', at); } }
      continue;
    }
    if (/^Try again/.test(label)) {
      const sh = card.getByRole('button', { name: /^(Show answer|Need a hint\?)$/ });
      if (await sh.count()) { await sh.first().click(); await S.rest(); continue; }
    }
    await S.main.click(); await S.rest(); await tab.waitForTimeout(200); await S.rest();
    console.log(`    ${at} "${label}" -> ${await S.at()} "${await S.label()}"`);
  }
  await say('the end'); console.log('    ', (await card.innerText()).replace(/\s+/g, ' ').slice(0, 1500));
  // and back to the first step from there
  const main = await S.label(); console.log('    main at the end:', main);
} catch (e) { console.log('STOPPED', e.message.slice(0, 600)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
