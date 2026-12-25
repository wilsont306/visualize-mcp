// Asking: the list on a step, after a wrong answer, after the answer, on the recap; and what goes to the chat.
// node walks/asks.mjs <lesson> <theme> <w> <h> <mode>
import { open, stop } from '../drive.mjs';
const [name = 'photosynthesis', theme = 'dark', w = '760', h = '900', mode = 'chat'] = process.argv.slice(2);
const S = await open({ name, theme, width: +w, height: +h, mode, out: `asks-${name}-${mode}-${w}-${theme}` });
const { frame, card, tab, seen } = S;
const say = async (l) => { await S.snap(l); console.log(`--- ${S.n} ${l}`); };
const list = async () => (await frame.locator('.ask-list button:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
let told = 0;
const sent = () => { for (const m of seen.messages.slice(told)) console.log('    SENT:', JSON.stringify(m).slice(0, 900)); told = seen.messages.length; };
const ask = async (l) => { await frame.locator('#ask-btn').click(); await S.rest(); await say(l); console.log('    asks:', JSON.stringify(await list())); };
const phone = +w < 600;
const goTo = async (k) => { if (phone) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); } else await frame.locator('#chips .chip').nth(k).click(); await S.rest(); await tab.waitForTimeout(300); };
try {
  await ask('Ask on the opening'); await frame.locator('#ask-btn').click(); await S.rest();
  await S.go(); await ask('Ask on step 1');
  await frame.locator('.ask-list button:visible').first().click(); await S.rest(); await tab.waitForTimeout(500); await say('asked the first'); sent();
  await goTo(2); await ask('Ask on an open question'); await frame.locator('#ask-btn').click(); await S.rest();
  await S.pick(0); await S.main.click(); await S.rest(); await ask('Ask after a wrong answer');
  await frame.locator('.ask-list button:visible').first().click(); await S.rest(); await tab.waitForTimeout(500); await say('asked why it is wrong'); sent();
  const n = await frame.locator('#chips .chip').count();
  if (!phone) await goTo(n - 1); else { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').last().click(); await S.rest(); }
  await say(`at ${await S.at()}`);
  const box = card.locator('textarea:visible').first(); await box.fill('Light makes sugar in the sacs and the stroma makes oxygen.');
  await S.rest(); await say('own words typed'); await card.getByRole('button', { name: /Send to Claude/ }).click(); await S.rest(); await tab.waitForTimeout(600); await say('own words sent'); sent();
  await ask('Ask on the recap');
  console.log('    context to Claude, last:', JSON.stringify(seen.context.at(-1) ?? '').slice(0, 900));
} catch (e) { console.log('STOPPED', e.message.slice(0, 600)); await S.snap('stopped', { rest: false }); sent(); }
await S.close(); await stop();
