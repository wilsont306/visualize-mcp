// The lesson as a page of its own (a file opened in the browser). node walks/own.mjs <file or name> <theme> <w> <h> <tag>
import { open, stop } from '../drive.mjs';
const [what = 'photosynthesis', theme = 'light', w = '1280', h = '800', tag = 'own'] = process.argv.slice(2);
const S = await open({ name: what, file: what.startsWith('/') ? what : null, theme, width: +w, height: +h, mode: 'own', out: `${tag}-${w}-${theme}` });
const { frame, card, tab, ctx } = S;
const phone = +w < 600;
const opened = [];
ctx.on('page', async (p) => { opened.push(p.url()); });
await ctx.route(/claude\.ai/, (r) => { opened.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<title>Claude</title>' }); });
const say = async (l) => { await S.snap(l); console.log(`--- ${S.n} ${l}`); };
const wide = () => frame.evaluate(() => ({ wide: document.documentElement.scrollWidth, window: innerWidth, tall: document.documentElement.scrollHeight }));
const rows = async () => (phone ? frame.locator('#map-list .map-row').count() : frame.locator('#chips .chip').count());
const goTo = async (k) => {
  if (phone) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); }
  else await frame.locator('#chips .chip').nth(k).click();
  await S.rest(); await tab.waitForTimeout(400);
};
try {
  await say('opening'); console.log('    ', JSON.stringify(await wide()), 'title', await tab.title());
  if (phone) { await frame.locator('#segs').click(); await S.rest(); await say('Contents'); await frame.locator('#segs').click(); await S.rest(); }
  await S.go(); await say(await S.at());
  let n = phone ? 20 : await rows();
  for (let k = 2; k < n; k++) {
    try { await goTo(k); } catch { break; }
    const at = await S.at(); await say(at); const wd = await wide(); if (wd.wide > wd.window) console.log('    WIDER THAN THE WINDOW', at, JSON.stringify(wd));
    if (/recap/.test(at)) break;
  }
  await frame.locator('#ask-btn').click(); await S.rest(); await say('Ask');
  const ask = frame.locator('.ask-list button:visible, .ask-list a:visible'); console.log('    asks:', JSON.stringify((await ask.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 80))));
  const links = await frame.locator('a[href*="claude.ai"]:visible').evaluateAll((l) => l.map((a) => ({ t: a.innerText.slice(0, 60), href: a.href.slice(0, 260), target: a.target }))); console.log('    links to Claude:', JSON.stringify(links));
  if (await ask.count()) { await ask.first().click(); await tab.waitForTimeout(800); await say('after the first question'); }
  console.log('    opened:', JSON.stringify(opened).slice(0, 700));
  await frame.locator('#settings-btn').click(); await S.rest(); await say('Settings');
} catch (e) { console.log('STOPPED', e.message.slice(0, 600)); await S.snap('stopped', { rest: false }); }
console.log('errors', JSON.stringify(S.seen.errors).slice(0, 400));
await S.close(); await stop();
