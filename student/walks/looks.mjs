// The looks a student can choose in Settings, on the new pictures: node walks/looks.mjs <theme> <w> <h> <mode>
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800', mode = 'full', styles = 'Paper,Bold'] = process.argv.slice(2);
const phone = +w < 600;
const plan = { photosynthesis: [3, 4], sn2: [1, 2], scene: [2] };
for (const style of styles.split(',')) for (const [name, at] of Object.entries(plan)) {
  const S = await open({ name, theme, width: +w, height: +h, mode, out: `looks-${style}-${name}-${w}-${theme}` });
  const { frame, card, tab } = S;
  const say = async (l) => { await S.snap(l); console.log(`--- ${style} ${name} ${S.n} ${l}`); };
  const goTo = async (k) => {
    if (phone) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); } else await frame.locator('#chips .chip').nth(k).click();
    await S.rest(); await tab.waitForTimeout(500);
  };
  try {
    await frame.locator('#settings-btn').click(); await S.rest();
    await frame.locator('#settings').getByText(style, { exact: true }).click(); await S.rest();
    if (name === 'photosynthesis') await say('Settings');
    await frame.locator('#settings-btn').click(); await S.rest();
    if (name !== 'scene') await say('opening');
    for (const k of at) {
      await goTo(k);
      if (name === 'sn2' && k === 1) { await S.pick(0); await S.main.click(); await S.rest(); await S.btn('Need a hint?'); await say('first question, missed, with its hint'); await S.btn('Show answer'); await S.go(); }
      if (name === 'scene') {
        const free = () => frame.waitForFunction(() => { const s = document.querySelector('.step[data-state="now"] .scene'); return s.dataset.moving === undefined && s.dataset.sharp !== undefined; }, null, { timeout: 60000 });
        await free(); await say('the lock, on paper'); await S.pick(0); await S.main.click(); await tab.waitForTimeout(700); await free().catch(() => {}); await S.rest(); await say('the lock, in 3D');
        continue;
      }
      await tab.waitForTimeout(name === 'sn2' && k === 2 ? 2500 : 300); await say(`step ${k}`);
    }
  } catch (e) { console.log('STOPPED', style, name, e.message.slice(0, 300)); await S.snap('stopped', { rest: false }); }
  await S.close();
}
await stop();
