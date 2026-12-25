// A miss, the hint, then the right answer: what stands under the question in the version people have (0.5.0) and in
// this one? PAGE_HTML=… PAGE_CSP=… node walks/hint-old-new.mjs <old|new> <theme> <w> <h>
import { open, stop, lessons } from '../drive.mjs';
const [which = 'new', theme = 'light', w = '1280', h = '800'] = process.argv.slice(2);
const kept = lessons(which === 'old' ? 'old-python' : 'python');
const all = kept.result.structuredContent.lesson.blocks;
const lesson = { ...kept, lesson: { ...kept.result.structuredContent.lesson, blocks: all.filter((b) => b.type === 'quiz' || b.type === 'practice') } };
const S = await open({ lesson, theme, width: +w, height: +h, mode: 'full', out: `hint-${which}-${w}-${theme}` });
const { card, tab } = S;
const words = async (l) => { await S.snap(l); console.log(`${which} | ${l} | main: ${await S.label()} |`, JSON.stringify((await card.locator('.band:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 330)))); };
const check = async () => { await S.main.click(); await S.rest(); const b = card.getByRole('button', { name: 'Think so', exact: true }); if (which === 'old' && await b.count() && await b.isVisible()) { await b.click(); await S.rest(); } await tab.waitForTimeout(250); };
try {
  await S.go();
  const opt = async (t) => { const o = card.locator('.opt:visible'); const n = await o.count(); for (let i = 0; i < n; i++) if (new RegExp(`(^|[A-D]\\s*)${t}$`).test((await o.nth(i).innerText()).trim().replace(/\s+/g, ' '))) return o.nth(i).click(); throw new Error(`no option ${t}: ${await o.allInnerTexts()}`); };
  await opt('9'); await check(); await words('a question missed');
  await S.btn('Need a hint?'); await words('its hint');
  if (/Try again/.test(await S.label())) await S.go();
  await words('the next try');
  await opt('5'); await check(); await words('right after the hint');
} catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
