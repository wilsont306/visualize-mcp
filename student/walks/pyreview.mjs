// What comes back at the end of the Python lesson after missing code, a typed problem and a question; then the recap.
// node walks/pyreview.mjs <theme> <w> <h> <mode>
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '760', h = '900', mode = 'chat'] = process.argv.slice(2);
const S = await open({ name: 'python', theme, width: +w, height: +h, mode, out: `pyreview-${mode}-${w}-${theme}` });
const { frame, card, tab, seen } = S;
const say = async (l) => { await S.snap(l); console.log(`--- ${S.n} ${l}`); };
const note = async (l) => console.log('   ', l, '| main:', await S.label(), '|', JSON.stringify((await card.locator('.band > .comment:visible').allInnerTexts()).map((c) => c.replace(/\s+/g, ' ').slice(0, 260))));
const goTo = async (k) => {
  if (+w < 600) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); }
  else { const c = frame.locator('#chips .chip').nth(k); if (!(await c.isVisible())) { await frame.locator('#map-btn').click(); await S.rest(); } await c.click(); }
  await S.rest(); await tab.waitForTimeout(300);
};
const ran = () => frame.waitForFunction(() => { const c = document.querySelector('.step[data-state="now"]'); return !c.querySelector('[data-primary][aria-busy="true"]') && !/Running|Loading/.test(c.querySelector('.status')?.textContent ?? ''); }, null, { timeout: 60000 }).then(() => S.rest());
try {
  await goTo(3); await card.locator('.code-guess, input:visible').last().fill('3 lime'); await S.main.click(); await ran(); await note('3 missed');
  await goTo(8); await S.main.click(); await ran(); await note('8 missed'); await S.btn('Need a hint?'); await say('8 with its hint'); await note('8 hint');
  await goTo(9); await S.pick(3); await S.main.click(); await S.rest(); await note('9.1 missed');
  await goTo(10); await card.locator('input:visible').first().fill('18'); await S.main.click(); await S.rest(); await say('10.1 wrong'); await note('10.1 missed');
  await goTo(13); // the review, if it is there now
  for (let k = 0; k < 14; k++) {
    const at = await S.at(); await say(`at ${at}`); console.log('     ', (await card.innerText()).replace(/\s+/g, ' ').slice(0, 360));
    if (/recap/.test(at)) break;
    const box = card.locator('.code-guess:visible, .answer-box input:visible, input[type="text"]:visible').first();
    if (await card.locator('.opt:visible').count()) { await S.pick(0); await S.main.click(); await S.rest(); await say(`${at} answered`); await note(at); }
    else if (await box.count()) { await box.fill('7'); await S.main.click(); await ran(); await say(`${at} answered`); await note(at); }
    else if (/Check|Run/.test(await S.label())) { await S.main.click(); await ran(); await say(`${at} checked`); await note(at); }
    for (let j = 0; j < 6 && !/^(Continue|Next)/.test(await S.label()) && (await S.at()) === at; j++) {
      const help = card.getByRole('button', { name: /^(Show answer|Show solution|Need a hint\?|Skip)$/ });
      if (await help.count()) { await help.first().click(); await S.rest(); } else break;
    }
    if ((await S.at()) === at) { await say(`${at} settled`); await note(`${at} settled`); await S.go(); }
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 600)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
