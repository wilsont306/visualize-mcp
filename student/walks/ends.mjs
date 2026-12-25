// The last buttons: the test first, all missed; the recap's rows, "Practise more", then Start over. node walks/ends.mjs <theme> <w> <h>
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800'] = process.argv.slice(2);
const S = await open({ name: 'photosynthesis', theme, width: +w, height: +h, mode: 'full', out: `ends-${w}-${theme}` });
const { frame, card, tab, seen } = S;
const say = async (l) => { await S.rest(); await tab.waitForTimeout(300); await S.snap(l); console.log(`--- ${S.n} ${l} | ${await S.at()} | main: ${await S.label()} |`, (await card.innerText()).replace(/\s+/g, ' ').slice(0, 330)); };
const settle = async () => { for (let k = 0; k < 14 && !/^(Continue|Next question|Next problem)/.test(await S.label()); k++) { const help = card.getByRole('button', { name: /^(Show answer|Show solution|Skip)$/ }); if (await help.count()) { await help.first().click(); await S.rest(); } else break; } };
try {
  await S.btn('Test me first'); await say('test first');
  for (let k = 0; k < 14 && !/recap/.test(await S.at()); k++) { await settle(); await S.go(); }
  await say('the recap, all of it skipped');
  const rows = card.locator('.btn-row'); console.log('rows', JSON.stringify((await rows.allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))));
  await rows.first().click(); await say('the first row pressed');
  for (let k = 0; k < 8 && !/recap/.test(await S.at()); k++) { await settle(); if (!/^(Continue|Next)/.test(await S.label())) break; await S.go(); }
  await say('back at the recap');
  if (/Practise more/.test(await S.label())) { await S.main.click(); await say('Practise more pressed'); console.log('MESSAGE', JSON.stringify(seen.messages).slice(0, 900)); }
  await frame.locator('#settings-btn').click(); await S.rest(); await S.btn('Start over').catch(async () => { await frame.locator('#settings').getByText('Start over').click(); }); await S.rest(); await say('Start over pressed');
  console.log('Settings open:', await frame.locator('#settings').isVisible(), '| buttons', JSON.stringify((await frame.locator('#settings button:visible').allInnerTexts()).slice(-4)));
  const yes = frame.getByRole('button', { name: /^(Start over|Yes|Yes, start over|Clear)/ }); if (await yes.count() && await yes.first().isVisible()) { await yes.first().click(); await say('and again'); }
  console.log('chips', JSON.stringify(await frame.locator('#chips .chip').evaluateAll((l) => l.map((c) => c.dataset.how))));
} catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
