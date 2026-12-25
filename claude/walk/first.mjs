import { open, text, shot } from './lib.mjs';
const file = process.argv[2], dir = process.argv[3];
const { browser, page, seen } = await open(file);
console.log(await shot(page, dir, '00-opening')); console.log(await text(page));
console.log(await page.evaluate(() => [...document.querySelectorAll('button,a,[role=button],input,select')].filter((e) => e.getClientRects().length).map((e) => `${e.tagName} ${e.className} "${(e.innerText || e.getAttribute('aria-label') || '').slice(0, 60)}" primary=${e.hasAttribute('data-primary')}`).join('\n')));
console.log('errors', seen.errors, 'requests', seen.requests);
await browser.close();
