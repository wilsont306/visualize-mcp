// The SN2 lesson, played by a beginner. node walks/sn2.mjs <theme> <width> <height> <mode> [tag]
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800', mode = 'full', tag, from = '1'] = process.argv.slice(2);
const S = await open({ name: 'sn2', theme, width: +w, height: +h, mode, out: tag ?? `sn2-${mode}-${w}-${theme}` });
const { frame, card } = S;
const say = async (l) => { await S.snap(l); console.log(`--- ${S.n} ${l}`); };
const comments = () => card.locator('.band > .comment:visible').allInnerTexts();
const note = async (l) => console.log('   ', l, '| main:', await S.label(), '| comments:', JSON.stringify((await comments()).map((c) => c.slice(0, 230))));
const buttons = async () => console.log('    buttons:', (await card.locator('button:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '));
const go = async (l) => { await S.go(); await say(l); };
try {
  await say('opening'); await buttons();
  if (from === '1') {
  await go('1.1 question');
  await S.pick(0); await S.main.click(); await S.rest(); await say('1.1 the likeliest wrong answer'); await note('1.1'); await buttons();
  if (await card.getByRole('button', { name: 'Need a hint?' }).isVisible()) { await S.btn('Need a hint?'); await say('1.1 hint'); await note('1.1 hint'); }
  await S.go(); await say('1.1 another try');
  await S.pick(1); await S.main.click(); await S.rest(); await say('1.1 right with the hint'); await note('1.1 right after a hint'); await buttons();
  await go('1.2 label');
  const sel = card.locator('select:visible');
  const opts = await sel.first().locator('option').allTextContents(); console.log('    options', opts);
  for (let k = 0; k < await sel.count(); k++) { const o = (await sel.nth(k).locator('option').allTextContents()).filter((x) => !/Choose/.test(x)); await sel.nth(k).selectOption({ label: o[k % o.length] }); }
  await say('1.2 filled in as they come'); await S.main.click(); await S.rest(); await say('1.2 checked'); await note('1.2'); await buttons();
  for (let k = 0; k < 3 && /Try again|Check/.test(await S.label()); k++) {
    const b = card.getByRole('button', { name: /Need a hint|Show answer/ });
    if (await b.count() && await b.first().isVisible()) { await b.first().click(); await S.rest(); await say(`1.2 help ${k + 1}`); await note(`1.2 help ${k + 1}`); }
    else break;
  }
  await go('2 the model'); await buttons();
  } else {
    if (+w < 600) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(2).click(); } else await frame.locator('#chips .chip').nth(2).click();
    await S.rest(); await say('2 the model'); await buttons();
  }
  const play = card.getByRole('button', { name: /^Play/ });
  if (await play.count()) { await play.first().click(); await S.tab.waitForTimeout(1500); await S.snap('2 playing', { rest: false }); await S.tab.waitForTimeout(2500); await S.snap('2 playing on', { rest: false }); await frame.waitForFunction(() => !/Pause/.test(document.querySelector('.step[data-state="now"] [data-primary]')?.innerText ?? ''), null, { timeout: 60000 }).catch(() => console.log('    still playing after a minute')); await say('2 played'); await buttons(); }
  const cv = await card.locator('canvas').first().boundingBox();
  if (cv) { await S.tab.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2); await S.tab.mouse.down(); await S.tab.mouse.move(cv.x + cv.width / 2 + 160, cv.y + cv.height / 2 + 10, { steps: 8 }); await S.tab.mouse.up(); await S.tab.waitForTimeout(600); await say('2 turned round'); }
  for (let k = 0; k < 6 && /Next pose|Continue/.test(await S.label()) && (await S.at()).includes('swap'); k++) { if (/Continue/.test(await S.label())) break; await S.go(); await say(`2 ${await S.label()}`); }
  if (/Pause|Play/.test(await S.label()) && /swap|model|2/.test(await S.at())) { const nx = card.getByRole('button', { name: /^Next 3/ }); if (await nx.count()) { await nx.first().click(); await S.rest(); await say('3 on paper, by the Next link'); } else await go('3 on paper'); } else await go('3 on paper');
  await go('4.1 speed'); await S.pick(1); await S.sure('Sure'); await S.main.click(); await S.rest(); await say('4.1 wrong and sure'); await note('4.1');
  await S.btn('Need a hint?').catch(() => {}); await say('4.1 hint'); const sh = card.getByRole('button', { name: 'Show answer' }); if (await sh.count()) { await sh.first().click(); await S.rest(); await say('4.1 answer'); await note('4.1 answer'); }
  await S.go(); await say('4.2 label');
  const s2 = card.locator('select:visible'); for (let k = 0; k < await s2.count(); k++) { const o = (await s2.nth(k).locator('option').allTextContents()).filter((x) => !/Choose/.test(x)); await s2.nth(k).selectOption({ label: o[k % o.length] }); }
  await S.main.click(); await S.rest(); await say('4.2 checked'); await note('4.2');
  if (/Try again/.test(await S.label())) { for (let k = 0; k < 2; k++) { const b = card.getByRole('button', { name: /Need a hint|Show answer/ }); if (await b.count()) { await b.first().click(); await S.rest(); await say(`4.2 help ${k + 1}`); await note(`4.2 help ${k + 1}`); } } }
  await S.go(); await say('5 what the newcomer sees');
  await go('6.1 new molecules'); await S.pick(0); await S.main.click(); await S.rest(); await say('6.1 wrong'); await note('6.1');
  const sa = card.getByRole('button', { name: /Need a hint|Show answer/ }); while (/Try again/.test(await S.label()) && await sa.count()) { await sa.first().click(); await S.rest(); } await say('6.1 answer');
  await S.go(); await say('6.2 half round'); await S.pick(0); await S.main.click(); await S.rest(); await say('6.2 right'); await note('6.2');
  await S.go(); await say('6.3 label');
  const s3 = card.locator('select:visible'); for (let k = 0; k < await s3.count(); k++) { const o = (await s3.nth(k).locator('option').allTextContents()).filter((x) => !/Choose/.test(x)); await s3.nth(k).selectOption({ label: o[k % o.length] }); }
  await S.main.click(); await S.rest(); await say('6.3 checked'); await note('6.3');
  while (/Try again/.test(await S.label()) && await sa.count()) { await sa.first().click(); await S.rest(); } await say('6.3 answer');
  await S.go(); await say('7 two drawings');
  await S.go(); await say(`after 7: ${await S.at()}`); await buttons();
  for (let k = 0; k < 8 && !/recap/.test(await S.at()); k++) {
    // The review: skip what can be skipped, look at each card once.
    const skip = card.getByRole('button', { name: 'Skip', exact: true });
    if (await skip.count() && await skip.first().isVisible()) { await skip.first().click(); await S.rest(); } else await S.go();
    await say(`review ${k + 1}: ${await S.at()}`);
  }
  await buttons();
} catch (e) { console.log('STOPPED', e.message.slice(0, 900)); await S.snap('stopped', { rest: false }); await buttons().catch(() => {}); }
await S.close(); await stop();
