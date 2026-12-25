// node run.mjs <plan.json>   { file, dir, width?, height?, dark?, motion?, acts: [...] }   one browser, many small actions; prints what the student reads
import { readFileSync, mkdirSync } from 'node:fs'; import { open, text, shot } from './lib.mjs';
const plan = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const { browser, page, seen } = await open(plan.file, { width: plan.width ?? 1000, height: plan.height ?? 800, dark: plan.dark, motion: plan.motion ?? 'reduce', scale: plan.scale ?? 1 });
const now = page.locator('.step[data-state="now"]'); const say = (s) => console.log(s);
for (const a of plan.acts) {
  const i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1); const t = Date.now();
  try {
    if (k === '#') say('\n##### ' + v);
    else if (k === 'start') await page.locator('.btn-go:visible').first().click();
    else if (k === 'next') await now.locator('[data-primary]:visible').first().click();
    else if (k === 'opt') await now.locator('label:visible, [role=radio]:visible').filter({ hasText: v }).first().click();
    else if (k === 'btn') await page.getByRole('button', { name: v }).locator('visible=true').first().click();
    else if (k === 'in') await now.getByRole('button', { name: v }).locator('visible=true').first().click();
    else if (k === 'key') await page.keyboard.press(v);
    else if (k === 'type') await page.keyboard.type(v);
    else if (k === 'shot') say('PIC ' + (await shot(page, plan.dir, v)).split('/').slice(-2).join('/'));
    else if (k === 'full') { mkdirSync(`shots/${plan.dir}`, { recursive: true }); await page.screenshot({ path: `shots/${plan.dir}/${v}.png`, fullPage: true }); say('PIC full ' + v); }
    else if (k === 'text') say('--- reads:\n' + (await text(page, v || '.step[data-state="now"]')));
    else if (k === 'wait') await page.waitForTimeout(+v);
    else if (k === 'go') { const ok = await page.evaluate((n) => { const c = [...document.querySelectorAll('.chip')].filter((e) => e.getClientRects().length).find((e) => (e.textContent || '').trim().match(new RegExp(`^${n}\\b`)) || new RegExp(`(^|\\D)${n}(\\D|$)`).test(e.getAttribute('aria-label') || '')); c?.click(); return c?.outerHTML.slice(0, 160); }, v); if (!ok) say('no chip ' + v); }
    else if (k === 'js') say('JS ' + JSON.stringify(await page.evaluate(v), null, 1));
    else if (k === 'scroll') await page.locator(v).first().scrollIntoViewIfNeeded();
    else if (k === 'click') await page.locator(v).locator('visible=true').first().click();
    else if (k === 'fill') { const [css, words] = v.split('=>'); await page.locator(css).locator('visible=true').first().fill(words); }
    else if (k === 'buttons') say('BUTTONS ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.step[data-state=now] button, .step[data-state=now] a')].filter((e) => e.getClientRects().length).map((e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 60)))));
    else say('unknown ' + a);
    await page.waitForTimeout(200);
  } catch (e) { say(`FAILED ${a} (${Date.now() - t} ms): ${e.message.split('\n')[0]}`); }
}
say('errors ' + JSON.stringify(seen.errors)); await browser.close();
