// Any page with any result: opens it in the stand-in chat, goes through every step by the keys, and notes what shows and what fails.
import { readFileSync, existsSync } from 'node:fs';
import { launch, show, wait } from './host.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const jobs = process.argv.slice(2).map((j) => j.split(':')); // page:result[:kind]
const browser = await launch();
for (const [pageOf, resultOf, kind = 'teach'] of jobs) {
  const pages = JSON.parse(readFileSync(`${W}/res/${pageOf}-pages.json`));
  const { args, result } = JSON.parse(readFileSync(`${W}/res/${resultOf}.json`));
  const name = `${pageOf}-page_${resultOf}${kind === 'teach' ? '' : `_${kind}`}`;
  try {
    const { tab, frame, bridge, seen } = await show(browser, { page: readFileSync(`${W}/res/${pages[kind].file}`, 'utf8'), ui: pages[kind].ui, width: 780, height: 700 });
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    const open = await wait(() => frame.evaluate(() => { const m = document.getElementById('msg'); return document.querySelector('.step[data-state="now"]') ? 'lesson' : /can’t|can't|isn’t/.test(m?.textContent ?? '') && !m.hidden ? m.textContent.replace(/\s+/g, ' ').trim() : null; }), 'the lesson').catch((e) => e.message);
    const out = [];
    if (open === 'lesson') {
      await tab.screenshot({ path: `${W}/shots/${name}-0.png` });
      const step = () => frame.evaluate(() => { const s = document.querySelector('.step[data-state="now"]'); return { id: s.id, text: (s.innerText ?? '').replace(/\s+/g, ' ').trim() }; });
      let last = null;
      for (let i = 0; i < 40; i++) {
        const s = await step();
        if (s.id === last) break;
        out.push(`   ${s.id}: ${s.text.slice(0, 150)}${s.text.length > 150 ? `… (${s.text.length})` : ''}`);
        last = s.id;
        if (process.env.SHOTS?.split(',').includes(s.id)) await tab.screenshot({ path: `${W}/shots/${name}-${s.id}.png` });
        if (s.id === 'step-recap') { await tab.screenshot({ path: `${W}/shots/${name}-recap.png` }); break; }
        await frame.evaluate(() => document.activeElement?.blur());
        if (i === 0) { await frame.locator('.step[data-state="now"] [data-primary]').first().click(); await tab.waitForTimeout(100); continue; }
        await frame.locator('body').press('Alt+ArrowRight');
        await tab.waitForTimeout(100);
      }
    }
    console.log(`== ${name}: ${open === 'lesson' ? 'opens' : `NO LESSON: ${open}`}`);
    if (!process.env.BRIEF) console.log(out.join('\n'));
    else console.log(`   ${out.length} steps, the last ${out.at(-1)?.trim().split(':')[0]}`);
    const left = await frame.evaluate(() => [...document.querySelectorAll('.left-out, [data-left-out], .note-newer')].map((e) => e.textContent));
    if (left.length) console.log('   left out:', JSON.stringify(left));
    console.log('   errors:', seen.errors.length ? seen.errors.map((e) => e.slice(0, 700)).join('\n           ') : 'none', '| requests:', [...new Set(seen.requests)].length ? [...new Set(seen.requests)].map((u) => u.slice(0, 100)).join(' ') : 'none', '| sizes', seen.sizes.at(-1));
    await tab.close();
  } catch (e) { console.log(`== ${name}: FAILED ${e.message}`); }
}
await browser.close();
