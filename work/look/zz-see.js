// Pictures of one ready-made picture in a real lesson page. Copy to page-tests/ of your worktree, run, and don't commit it:
//   ID=geyser OUT=/some/folder/x W=1866 H=860 THEME=light STEPS=012 NEAR=tube,room bash /home/user/work/slot.sh timeout 110 node --test page-tests/zz-see.js
// Phone: W=390 H=844 DOTS=2. SIDE=1 cuts the shots down to the picture itself. Step 0 is right after the answer. Prints errors, and which side shows.
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { useHost, openHost, until, now, primary, press, claude, paintChat, show } from './harness.js';
useHost(['quicksort']);
const { ID, W = 1866, H = 860, THEME = 'light', OUT = '/tmp/p', DOTS = 1, STEPS = '01', NEAR = '', SIDE = '' } = process.env;
const picture = JSON.parse(await readFile(new URL(`../src/pictures/${ID}.json`, import.meta.url), 'utf8'));
test('see', async () => {
  const [w, h] = [Number(W), Number(H)]; const touch = w < 600;
  const host = await openHost({ updateModelContext: { text: {} }, message: { text: {} }, serverResources: {} }, { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'], ...claude(THEME), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) }, { width: w, touch, dots: Number(DOTS) });
  const { tab, frame, seen } = host; tab.on('console', (m) => ['warning', 'error'].includes(m.type()) && !/GL Driver/.test(m.text()) && console.log('PAGE', m.text().slice(0, 300)));
  await tab.setViewportSize({ width: w, height: h }); host.setContext({ displayMode: 'fullscreen' });
  await paintChat(tab, THEME);
  await show(host, { lesson: { blocks: [{ id: 'p', type: 'scene', title: ID, picture, sources: [1] }] } });
  await press(frame); await tab.waitForTimeout(700);
  const shot = async (n) => { if (SIDE) return now(frame).locator('.solid').screenshot({ path: `${OUT}-${n}.png` }); return tab.screenshot({ path: `${OUT}-${n}.png` }); };
  if (!SIDE) { await until(() => frame.evaluate(() => document.querySelectorAll('svg .letter').length), Boolean, 'letters').catch(() => console.warn('no letters on the page')); await tab.waitForTimeout(300); await shot('q'); }
  const free = async () => { await until(() => primary(frame).getAttribute('aria-busy'), (b) => b === null, 'free'); await tab.waitForTimeout(600); };
  await now(frame).locator('.opt').nth(picture.guess.answer ?? 0).click(); await press(frame); await free();
  for (let s = 0; s <= Math.max(...STEPS.split('').map(Number)); s++) { if (s) { await press(frame); await free(); } if (STEPS.includes(s)) await shot(s); }
  for (const id of NEAR.split(',').filter(Boolean)) { await frame.evaluate((id) => { const b = [...document.querySelectorAll('.solid [data-id], .solid-list [data-id]')].find((x) => x.tagName === 'BUTTON' && x.dataset.id === id && x.checkVisibility({ visibilityProperty: true })); b?.click(); if (!b) console.warn('no button to press for', id); }, id); await tab.waitForTimeout(700); await shot(`near-${id}`); }
  console.log(JSON.stringify({ errors: seen.errors, read: seen.read, solid: await frame.evaluate(() => { const s = document.querySelector('.solid'); return s && [s.className, s.dataset.side, s.offsetWidth, s.offsetHeight]; }) }));
  await tab.close();
});
