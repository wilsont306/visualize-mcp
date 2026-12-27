// Draws the pictures beside the pages of the home page into index.html, as they stand before anyone touches them: node site/tools/sides.mjs
// So they are there at once and without scripts. Run it after a change to what site/sides/ draws; run again without one, it changes nothing.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, serve, SITE } from './serve.mjs';

// Where each stands, by what is right before its drawing, and what is drawn there. Without scripts nobody can switch a current on, so there the wire in the open sheet is the one that comes back further down: pushed out.
const DRAWN = [
  ['<div class="drawing">\n *<svg', '.drawing > svg'],
  ['<svg class="printed"', '.printed'],
  ['<div class="try">\n *<svg class="alive"', '.again .alive'],
  ['<p class="note"[^\n]*\n *<svg', '.graph > svg'],
];
const file = join(SITE, 'index.html'), site = await serve(), browser = await chromium.launch({ args: ['--disable-3d-apis'] }), page = await browser.newPage({ reducedMotion: 'reduce' });
await page.goto(site.address);
await page.locator('.stops button').first().waitFor();
let says = await readFile(file, 'utf8');
for (const [before, drawing] of DRAWN) {
  const place = new RegExp(`(${before}[^>]*>)[^\n]*(</svg>\n)`), inside = await page.locator(drawing).evaluate((svg) => svg.innerHTML);
  if (!place.test(says)) throw new Error(`index.html has no place for ${drawing}`);
  says = says.replace(place, (_, open, close) => open + inside + close);
}
await browser.close();
site.close();
await writeFile(file, says);
console.log(`index.html is ${Math.round(says.length / 1000)} kB`);
