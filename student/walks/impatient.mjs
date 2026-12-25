// An impatient hand: double clicks, Enter held down, presses while something moves.
import { open, stop } from '../drive.mjs';
const theme = 'light';
const where = async (S) => `${await S.at()} | main: ${await S.label()} | ${(await S.card.locator('.comment:visible .who, .comment:visible b').allTextContents()).slice(0, 3).join(' / ')}`;
const text = (S) => S.frame.evaluate(() => document.querySelector('.step[data-state="now"]').innerText.replace(/\s+/g, ' ').slice(0, 260));
for (const [mode, w, h] of [['full', 1280, 800], ['chat', 760, 900]]) {
  const S = await open({ name: 'photosynthesis', theme, width: w, height: h, mode, out: `impatient-${mode}` });
  try {
    await S.main.dblclick(); await S.rest(); console.log(mode, 'double click on Start →', await where(S));
    if (!/OFF|Check/.test(await S.label())) { await S.main.dblclick(); await S.rest(); } console.log(mode, 'double click on Continue →', await where(S));
    // The question: to it by the rail.
    await S.frame.locator('#chips .chip').nth(2).click(); await S.rest();
    await S.pick(0); await S.main.dblclick(); await S.rest(); console.log(mode, 'double click on Check, wrong answer →', await where(S)); await S.snap('double click on Check with a wrong answer');
    console.log('   ', await text(S));
    await S.frame.locator('#chips .chip').nth(7).click(); await S.rest();
    await S.btn('Skip'); await S.rest();
    await S.pickText('G3P'); await S.main.dblclick(); await S.rest(); console.log(mode, 'double click on Check, right answer →', await where(S)); await S.snap('double click on Check with a right answer');
    console.log('   ', await text(S));
    // Enter held down on the opening page.
    await S.frame.locator('#chips .chip').nth(0).click(); await S.rest();
    await S.tab.keyboard.down('Enter'); for (let k = 0; k < 12; k++) { await S.tab.keyboard.down('Enter'); await S.tab.waitForTimeout(35); } await S.tab.keyboard.up('Enter');
    await S.rest(); console.log(mode, 'Enter held on the opening page →', await where(S)); await S.snap('Enter held');
  } catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
  await S.close();
}
await stop();
