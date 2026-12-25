// The Python lesson, by a beginner: wrong and odd guesses, broken code, hints, the answers typed as people type them.
// node walks/python.mjs <theme> <width> <height> <mode> [part] [tag]
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800', mode = 'full', part = 'a', tag] = process.argv.slice(2);
const S = await open({ name: 'python', theme, width: +w, height: +h, mode, out: tag ?? `python${part}-${mode}-${w}-${theme}` });
const { frame, card } = S;
const say = async (l) => { const t = await S.snap(l); console.log(`\n--- ${S.n} ${l}\n${process.env.WORDS ? t : ''}`); return t; };
const goTo = async (k) => {
  if (+w < 600) { await frame.locator('#segs').click(); await frame.locator('#map-list .map-row').nth(k).click(); }
  else { const c = frame.locator('#chips .chip').nth(k); if (!(await c.isVisible())) { await frame.locator('#map-btn').click(); await S.rest(); await S.snap('names out to reach a step'); } for (let q = 0; q < 6 && !(await c.isVisible()); q++) { const more = frame.locator((await frame.locator('#more-down').isVisible()) ? '#more-down' : '#more-up'); await more.click(); await S.rest(); await S.snap('more of the names'); } await c.click(); }
  await S.rest();
};
const ran = () => frame.waitForFunction(() => { const c = document.querySelector('.step[data-state="now"]'); return !c.querySelector('[data-primary][aria-busy="true"]') && !/Running|Loading/.test(c.querySelector('.status')?.textContent ?? ''); }, null, { timeout: 60000 }).then(() => S.rest());
const comments = () => card.locator('.band > .comment:visible').allInnerTexts();
const note = async (l) => console.log('   ', l, '| main:', await S.label(), '| comments:', JSON.stringify((await comments()).map((c) => c.slice(0, 170))));
const buttons = async () => console.log('    buttons:', (await card.locator('button:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '));
try {
  if (part === 'a') {
    await say('opening');
    await S.go(); await say('1 note');
    await S.go(); await say('2 list and its indexes');
    await S.go(); await say('3 predict'); await buttons();
    // A line's note before the guess.
    await (+w < 600 ? card.locator('button:visible').filter({ hasText: /^\s*2\s*$/ }).first() : card.locator('.code-gutter button').nth(1)).click(); await say('3 line 2 pressed before the guess');
    const g = card.locator('.code-guess');
    await g.fill('3 lime'); await say('3 guess typed');
    if (await card.locator('.sure:visible').count()) await S.sure('Sure');
    await S.main.click(); await ran(); await say('3 wrong'); await note('3 wrong'); await buttons();
    // The same program in other languages.
    const tab = card.locator('.lang-tabs .seg, .seg-group .seg');
    console.log('    tabs', await tab.allInnerTexts());
    await tab.filter({ hasText: 'JavaScript' }).click(); await say('3 JavaScript');
    await (+w < 600 ? card.locator('button:visible').filter({ hasText: /^\s*≠?\s*3\s*$/ }).first() : card.locator('.code-gutter:visible button').nth(2)).click(); await say('3 JavaScript, line 3');
    await tab.filter({ hasText: 'Java' }).nth(1).click(); await say('3 Java');
    await tab.first().click(); await S.rest();
    await S.btn('Edit and run'); await ran(); await say('3 edit and run, as it was');
    const ed = card.locator('.code-edit:visible');
    await ed.fill("fruits = ['fig', 'kiwi', 'lime']\nfruits.append('pear')\nprint(len(fruits), fruits[9])");
    await S.btn(/^(Edit and run|Run)/); await ran(); await say('3 fruits[9]'); await buttons();
    await S.btn('Reset code'); await say('3 reset');
    await S.go(); await say('4 two names, one list');
    await S.go(); await say('5 does the copy change');
    await card.locator('.code-guess').fill('[70,85],[70,85,90]');
    await S.main.click(); await ran(); await say('5 nearly: a comma between'); await note('5');
    await S.go(); await say('6 table');
    await S.go(); await say('7 loop');
    await card.locator('.stage-card, .stage').nth(2).click().catch(() => {}); await say('7 loop, third');
    await S.go(); await say('8 change the loop'); await buttons();
    await S.main.click(); await ran(); await say('8 checked as it was'); await note('8 as it was'); await buttons();
    await card.locator('.code-edit:visible').fill('for n in range(1, 6)\n    print(n*n)');
    await S.main.click(); await ran(); await say('8 no colon'); await note('8 no colon'); await buttons();
    await card.locator('.code-edit:visible').fill('for n in range(1, 6):\nprint(n*n)');
    await S.main.click(); await ran(); await say('8 no indent'); await note('8 no indent'); await buttons();
    if (await card.getByRole('button', { name: 'Need a hint?' }).isVisible()) { await S.btn('Need a hint?'); await say('8 hint'); await note('8 hint'); await buttons(); }
    await card.locator('.code-edit:visible').fill('for n in range(1, 6):\n    print(n*n)');
    await S.main.click(); await ran(); await say('8 right'); await note('8 right after the hint'); await buttons();
  }
  if (part === 'b') {
    await goTo(9); await say('9 question 1');
    await S.pick(3); await S.sure('Sure'); await S.main.click(); await S.rest(); await say('9.1 wrong and sure'); await note('9.1'); await buttons();
    if (/Try again/.test(await S.label())) {
      await S.go(); await S.pick(1); await S.main.click(); await S.rest(); await say('9.1 right the second time'); await note('9.1 second');
    }
    await S.go(); await say('9.2');
    await S.pick(1); await S.sure('Not sure'); await S.main.click(); await S.rest(); await say('9.2 wrong, not sure'); await note('9.2'); await buttons();
    const show = card.getByRole('button', { name: 'Show answer' });
    if (!(await show.isVisible()) && /Try again/.test(await S.label())) { await S.go(); await S.pick(2); await S.main.click(); await S.rest(); await say('9.2 wrong again'); await note('9.2 again'); }
    else { await show.click(); await say('9.2 answer shown'); }
    await S.go(); await S.pickText('None'); await S.sure('Not sure'); await S.main.click(); await S.rest(); await say('9.3 right, not sure'); await note('9.3'); await buttons();
    const skip = card.getByRole('button', { name: 'Skip', exact: true });
    if (await skip.isVisible()) { await skip.click(); await S.rest(); await say('9.3 reason skipped'); }
    if (/Next|Continue/.test(await S.label())) await S.go();
    await say('9.4'); await S.pickText('1.0'); await S.sure('Sure'); await S.main.click(); await S.rest(); await say('9.4 right and sure'); await note('9.4');
    await S.go(); await say('10.1 number');
    const box = () => card.locator('.answer-box input, .answer-box textarea, input[type="text"]:visible').first();
    await box().fill('27'); await S.main.click(); await S.rest(); await say('10.1 typed 27'); await note('10.1: 27'); await buttons();
    await S.btn('Need a hint?'); await say('10.1 hint'); await note('10.1 hint'); await buttons();
    if (/Try again/.test(await S.label())) { await S.go(); await say("10.1 another try"); }
    await box().fill('20'); await S.main.click(); await S.rest(); await say('10.1 typed 20 with the hint there'); await note('10.1: 20 after a hint'); await buttons();
    await S.go(); await say('10.2 slice');
    await box().fill('kiwi, lime'); await S.main.click(); await S.rest(); await say('10.2 typed kiwi, lime'); await note('10.2: kiwi, lime'); await buttons();
    if (/Try again/.test(await S.label())) await S.go();
    await box().fill('1:3').catch((e) => console.log('no box', e.message.slice(0, 80)));
    if (/Check/.test(await S.label())) { await S.main.click(); await S.rest(); }
    await say('10.2 typed 1:3'); await note('10.2: 1:3'); await buttons();
    if (/Check/.test(await S.label())) { await S.btn(/Show solution|Need a hint/); if (/Check/.test(await S.label())) await S.btn(/Show solution/).catch(() => {}); await say('10.2 solution'); await note('10.2 solution'); await buttons(); }
    await S.go(); await say('10.3'); await S.pick(0); await S.main.click(); await S.rest(); await say('10.3 wrong'); await note('10.3'); await buttons();
    if (/Try again/.test(await S.label())) await S.go();
    if (/Check/.test(await S.label())) { await S.pick(1); await S.main.click(); await S.rest(); await say('10.3 right'); await note('10.3 right'); }
    await S.go(); await say('10.4');
    await box().fill('navy'); await S.main.click(); await S.rest(); await say('10.4 navy'); await note('10.4: navy'); await buttons();
    await S.btn(/Need a hint|Show answer|Show solution/).catch(() => {}); await say('10.4 helped'); await note('10.4 helped'); await buttons();
    while (/Try again/.test(await S.label())) { await S.go(); await box().fill('GOLD '); await S.main.click(); await S.rest(); await say('10.4 GOLD'); await note('10.4: GOLD'); }
  }
  if (part === 'c') {
    await goTo(11); await say('11 make'); await buttons();
    await S.main.click(); await ran(); await say('11 checked with nothing written'); await note('11 nothing'); await buttons();
    await card.locator('.code-edit:visible').fill('prices = [3, 8, 5]\ntotal = 0\nfor price in prices:\n    total = total + prices\nprint(total)');
    await S.main.click(); await ran(); await say('11 wrong name'); await note('11 total + prices'); await buttons();
    await card.locator('.code-edit:visible').fill('prices = [3, 8, 5]\ntotal = 0\nwhile True:\n    total = total + 1');
    await S.main.click(); await S.tab.waitForTimeout(700); await S.snap('11 runs for ever, on the way', { rest: false }); await ran(); await say('11 ran for ever'); await note('11 for ever'); await buttons();
    await S.btn(/Show solution/).catch(() => {}); await say('11 solution'); await note('11 solution'); await buttons();
    await S.go(); await say('12 cards');
    for (let k = 0; k < 12; k++) {
      const b = (await card.locator('button:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
      if (/Continue/.test(await S.label()) && k) break;
      await S.main.click(); await S.rest();
      if (k < 4) { await say(`12 card, press ${k + 1}`); console.log('   buttons were', b.join(' | ')); await buttons(); }
      const again = card.getByRole('button', { name: /Again|Not yet|Missed|Didn/ });
      if (k === 1 && await again.count()) { await again.first().click(); await S.rest(); await say('12 one not known'); }
    }
    await say('12 end'); await buttons();
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 900)); await S.snap('stopped', { rest: false }); await buttons().catch(() => {}); }
await S.close(); await stop();
