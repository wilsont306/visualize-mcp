// The lesson as a page of its own (what a host without a chat page gets), printed: fresh, after some moves, and in the whole
// lesson view; light and dark.
import { launch, log, H, sleep, state, HERE } from './lib.mjs';
import { act } from './lib2.mjs';
import { execFileSync } from 'node:child_process';
const browser = await launch();
try {
  for (const [name, dark, moves, whole] of [['cell', false, 0, false], ['cell', true, 14, false], ['cell', false, 6, true], ['python-basics', false, 12, false], ['balisong-y2k', false, 0, true]]) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
    await ctx.route(/^https?:/, (r) => r.abort());
    const tab = await ctx.newPage(); tab.setDefaultTimeout(8000); const errors = []; tab.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await tab.goto(`file://${HERE}/alone/${name}.html`); const frame = tab.mainFrame(); await H.opened(frame);
    if (whole) { await act(frame); await frame.locator('#settings-btn').click(); await frame.locator('#settings').getByRole('radio', { name: 'Whole lesson' }).check({ force: true }); await frame.locator('#settings-btn').click(); await sleep(500); }
    for (let k = 0; k < moves; k++) { if (!(await act(frame, k))) break; await sleep(200); }
    const at = await state(frame);
    const file = `print/${name}-${dark ? 'dark' : 'light'}-${moves}${whole ? '-whole' : ''}`;
    await tab.pdf({ path: `${file}.pdf`, format: 'A4', printBackground: false });
    const words = execFileSync('pdftotext', ['-layout', `${file}.pdf`, '-']).toString().replace(/\s+/g, ' ');
    const n = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [`${file}.pdf`]).toString())[1]);
    execFileSync('pdftoppm', ['-r', '45', '-png', `${file}.pdf`, file]);
    const steps = await frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].map((c) => c.getAttribute('aria-label').replace(/^(Step \d+|Goal|Review|Recap):? ?/, '').replace(/, (not started|seen|read|skipped|correct|not quite|not tried).*$/, '')).filter(Boolean));
    log(name, dark ? 'dark' : 'light', whole ? 'whole lesson' : 'a step at a time', moves, 'moves, on', at.step, '| pages', n, 'characters', words.length, '| steps whose name is not on paper', steps.filter((s) => !words.includes(s.replace(/\s+/g, ' ').slice(0, 20))), errors);
    await ctx.close();
  }
} finally { await browser.close(); }
