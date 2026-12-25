// Every step of a lesson, untouched, one after the other: node walks/steps.mjs <name> <theme> <w> <h> <mode>
import { open, stop } from '../drive.mjs';
const [name = 'quicksort', theme = 'light', w = '1280', h = '800', mode = 'full'] = process.argv.slice(2);
const phone = +w < 600;
const S = await open({ name, theme, width: +w, height: +h, mode, out: `steps-${name}-${w}-${theme}` });
const { frame, card, tab } = S;
const goTo = async (k) => {
  if (phone) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); }
  else { const c = frame.locator('#chips .chip').nth(k); if (!(await c.isVisible())) { await frame.locator('#map-btn').click(); await S.rest(); } for (let q = 0; q < 6 && !(await c.isVisible()); q++) { await frame.locator((await frame.locator('#more-down').isVisible()) ? '#more-down' : '#more-up').click(); await S.rest(); } await c.click(); }
  await S.rest(); await tab.waitForTimeout(700);
};
try {
  await S.snap('opening');
  for (let k = 1; k < 16; k++) {
    try { await goTo(k); } catch (e) { console.log('no more', k); break; }
    const at = await S.at(); await S.snap(at);
    console.log(`--- ${S.n} ${at} | main: ${await S.label()} |`, (await card.innerText()).replace(/\s+/g, ' ').slice(0, 420));
    const cut = await card.evaluate((c) => [...c.querySelectorAll('*')].filter((e) => e.checkVisibility() && /hidden|clip/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 20).map((e) => `${e.tagName}.${e.className} ${e.clientWidth}<${e.scrollWidth}`).slice(0, 6)); if (cut.length) console.log('     cut?', cut.join(' | '));
    if (/recap/.test(at)) break;
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 400)); }
await S.close(); await stop();
