// What stands round the lesson: the names of the steps out (hand, button, keyboard), Settings, Ask, Start over, going back.
// Places are measured before and after. node walks/frame.mjs <lesson> <theme> <width> <height> <mode>
import { open, stop } from '../drive.mjs';
const [name = 'photosynthesis', theme = 'light', w = '1280', h = '800', mode = 'full'] = process.argv.slice(2);
const S = await open({ name, theme, width: +w, height: +h, mode, out: `frame-${name}-${mode}-${w}-${theme}` });
const { frame, card, tab } = S;
const say = async (l) => { await S.snap(l); console.log(`--- ${S.n} ${l}`); };
const place = () => frame.evaluate(() => { const at = (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 10) / 10).join(' ') : null; }; return { card: at('.step[data-state="now"]'), title: at('.step[data-state="now"] h2'), chips: at('#chips'), main: at('.step[data-state="now"] [data-primary]'), scroll: [scrollX, scrollY], tall: document.documentElement.scrollHeight }; });
const same = (a, b, l) => console.log(`    ${l}:`, JSON.stringify(a) === JSON.stringify(b) ? 'nothing moved' : `MOVED ${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
const outlined = () => frame.evaluate(() => ({ outline: document.getElementById('nb')?.dataset.outline, box: (() => { const r = document.getElementById('ol-box')?.getBoundingClientRect(); return r && [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })(), focus: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName }));
const phone = +w < 600;
try {
  await S.go(); await S.go(); await say('step 2');
  if (!phone) {
    const a = await place();
    const r = await frame.locator('#chips .chip').nth(4).boundingBox();
    await tab.mouse.move(r.x + 10, r.y + 10); await tab.waitForTimeout(700); await say('names out by the hand'); console.log('   ', JSON.stringify(await outlined())); same(a, await place(), 'names out');
    await tab.mouse.move(r.x + 700, r.y + 100); await tab.waitForTimeout(900); await say('hand away'); console.log('   ', JSON.stringify(await outlined())); same(a, await place(), 'hand away');
    await frame.locator('#map-btn').click(); await tab.waitForTimeout(400); await say('names out by the button'); console.log('   ', JSON.stringify(await outlined())); same(a, await place(), 'by the button');
    await tab.keyboard.press('Escape'); await tab.waitForTimeout(400); console.log('    after Esc', JSON.stringify(await outlined()));
    await tab.keyboard.press('Tab'); await tab.waitForTimeout(300); await say('Tab'); console.log('    after Tab', JSON.stringify(await outlined()));
    for (let k = 0; k < 3; k++) { await tab.keyboard.press('ArrowDown'); await tab.waitForTimeout(150); }
    await say('arrow down three times'); console.log('   ', JSON.stringify(await outlined()));
    await tab.keyboard.press('Escape'); await S.rest();
  } else {
    await frame.locator('#segs').click(); await S.rest(); await say('Contents'); await tab.keyboard.press('Escape').catch(() => {}); await S.rest(); await say('Contents shut');
    if (await frame.locator('#step-map:not([hidden])').count()) { await frame.locator('#segs').click(); await S.rest(); }
  }
  await frame.locator('#settings-btn').click(); await S.rest(); await say('Settings');
  const opts = await frame.locator('#settings button:visible, #settings label:visible, #settings select:visible').allInnerTexts(); console.log('    in Settings:', JSON.stringify(opts.map((t) => t.replace(/\s+/g, ' ').slice(0, 60))));
  await frame.locator('#settings').getByText('Larger', { exact: false }).first().click().catch((e) => console.log('no Larger', e.message.slice(0, 60))); await S.rest(); await say('Settings, larger text');
  await frame.locator('#settings-btn').click(); await S.rest(); await say('back, larger text');
  await frame.locator('#settings-btn').click(); await S.rest();
  await frame.locator('#settings').getByText(/whole lesson|All steps|One page/i).first().click().catch((e) => console.log('no whole lesson', e.message.slice(0, 60))); await S.rest(); await say('Settings, whole lesson');
  await frame.locator('#settings-btn').click(); await S.rest(); await say('the whole lesson on one page');
  await tab.mouse.wheel(0, 700); await S.rest(); await say('the whole lesson, further down');
  await frame.locator('#ask-btn').click(); await S.rest(); await say('Ask');
} catch (e) { console.log('STOPPED', e.message.slice(0, 700)); await S.snap('stopped', { rest: false }); }
console.log('messages', JSON.stringify(S.seen.messages).slice(0, 600));
await S.close(); await stop();
