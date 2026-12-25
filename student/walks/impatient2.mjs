// A double tap on the main button where the foot sticks to the window's end, so the button stays under the finger.
import { open, stop } from '../drive.mjs';
const where = async (S) => `${await S.at()} | main: ${await S.label()} | comments: ${(await S.card.locator('.comment:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 60)).join(' / ')}`;
const twice = async (S) => { const b = await S.main.boundingBox(); const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]; if (S.width < 600) { await S.tab.touchscreen.tap(x, y); await S.tab.waitForTimeout(120); await S.tab.touchscreen.tap(x, y); } else { await S.tab.mouse.click(x, y); await S.tab.waitForTimeout(120); await S.tab.mouse.click(x, y); } await S.rest(); };
for (const [name, mode, w, h] of [['photosynthesis', 'full', 390, 844], ['sn2', 'full', 390, 844], ['sn2', 'full', 1280, 800], ['sn2', 'chat', 390, 844], ['photosynthesis', 'chat', 390, 844]]) {
  const S = await open({ name, theme: 'light', width: w, height: h, mode, out: `impatient2-${name}-${mode}-${w}` });
  try {
    const say = async (what) => { console.log(`${name} ${mode} ${w}: ${what} → ${await where(S)}`); await S.snap(what); };
    await twice(S); await say('two taps on Start');
    if (name === 'photosynthesis') { if (await S.at() === 'step-big') { await twice(S); await say('two taps on Continue'); } }
    else if (await S.at() !== 'step-guess') { console.log('went past the first step'); }
    if (/mark|guess/.test(await S.at())) {
      await S.pick(0); await S.rest(); await S.snap('picked');
      await twice(S); await say('two taps on Check, wrong answer');
      if (/Try again/.test(await S.label())) { await S.go(); }
      await S.pick(2); await S.rest(); await twice(S); await say('two taps on Check, wrong again');
    }
  } catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
  await S.close();
}
await stop();
