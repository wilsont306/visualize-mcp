// The 3D pictures: the wrong answer first, the change caught on its way, near a part and back, the switch, the steps.
// node walks/scene.mjs <theme> <width> <height> <mode> [which blocks] [tag]
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800', mode = 'full', which = 'lock', tag] = process.argv.slice(2);
const S = await open({ name: 'scene', theme, width: +w, height: +h, mode, out: tag ?? `scene-${mode}-${w}-${theme}` });
const { frame, card } = S;
const say = (l) => S.snap(l);
const state = () => card.locator('.scene').evaluate((s) => ({ ...s.dataset }));
const free = async () => { await frame.waitForFunction(() => { const c = document.querySelector('.step[data-state="now"]'); const s = c.querySelector('.scene'); return s.dataset.moving === undefined && s.dataset.sharp !== undefined && c.querySelector('[data-primary]').getAttribute('aria-busy') === null; }, null, { timeout: 20000 }); await S.rest(); };
const goTo = async (k) => {
  if (+w < 600) { await frame.locator('#segs').click(); await frame.locator('#map-list .map-row').nth(k).click(); }
  else await frame.locator('#chips .chip').nth(k).click();
  await S.rest();
};
const idx = { lock: 2, cell: 3, speaker: 4, bath: 5, cone: 6, geyser: 7 };
try {
  await say('opening');
  await S.go(); await say('note');
  for (const name of which.split(',')) {
    await goTo(idx[name]); await free(); await say(`${name}: the question`);
    const pic = S.tab.locator('body'); void pic;
    // A press on the picture before the answer.
    const box = await card.locator('.scene').boundingBox();
    await S.tab.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await say(`${name}: pressed the picture before the answer`);
    await S.pick(1); await S.rest(); await say(`${name}: picked the second`);
    if (await card.locator('.sure:visible').count()) await S.sure('Sure');
    console.log(name, 'main:', await S.label());
    await S.main.click();
    for (const ms of [150, 350, 400]) { await S.tab.waitForTimeout(ms); await S.snap(`${name}: turning, +${ms}`, { rest: false }); }
    await free(); await say(`${name}: 3D, main says ${await S.label()}`);
    console.log(name, JSON.stringify(await state()), 'main:', await S.label());
    // On to the proof and the verdict.
    for (let k = 0; k < 4 && !(await card.locator('.band > .comment:visible').count()); k++) { await S.main.click(); await S.tab.waitForTimeout(300); await S.snap(`${name}: step on its way`, { rest: false }); await free(); await say(`${name}: step ${k + 1}, main says ${await S.label()}`); }
    // Near a part, by its name.
    const names = card.locator('.scene-name:visible, .scene-list button:visible');
    const n = await names.count(); console.log(name, 'names to press', n, await names.allInnerTexts());
    if (n) {
      await names.nth(1).click(); await S.tab.waitForTimeout(250); await S.snap(`${name}: going near`, { rest: false }); await free().catch(() => {}); await S.tab.waitForTimeout(900); await say(`${name}: near ${(await state()).near}`);
      const others = card.locator('.scene-name:visible'); const m = await others.count();
      if (m > 1) { await others.nth(m - 1).click(); await S.tab.waitForTimeout(1500); await say(`${name}: on to another part`); }
      const whole = card.getByRole('button', { name: 'Whole picture' }); if (await whole.isVisible()) { await whole.click(); await S.tab.waitForTimeout(1200); await say(`${name}: whole again`); }
    }
    await card.locator('.scene-sides .seg').filter({ hasText: 'Textbook' }).click(); await S.tab.waitForTimeout(900); await say(`${name}: the page again, by the switch`);
    // From the page, near a part: always 3D.
    const n2 = await names.count();
    if (n2) { await names.nth(0).click(); await S.tab.waitForTimeout(1800); await say(`${name}: near from the page`); await S.tab.keyboard.press('Escape'); await S.tab.waitForTimeout(1200); await say(`${name}: Esc`); }
    await card.locator('.scene-sides .seg').filter({ hasText: '3D' }).click(); await S.tab.waitForTimeout(900);
    for (let k = 0; k < 4 && !/Continue/.test(await S.label()); k++) { await S.main.click(); await free(); await say(`${name}: after the proof, main says ${await S.label()}`); }
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 700)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
