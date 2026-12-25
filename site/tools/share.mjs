// Makes share.png, the picture that goes along when someone shares the page's address, out of the first screen itself: its headline over its box. Run it again when either changes: node site/tools/share.mjs
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium, serve, SITE } from './serve.mjs';

const LAYOUT = `
  .top, .lede, .ways-in, .fine, .subjects, .tell { display: none !important; }
  .hero-first { --top: 0px; box-sizing: border-box; height: 630px; padding: 0 0 32px; }
  .hero-words { padding-top: 34px !important; }
  .hero-words h1 { font-size: 76px; line-height: 1.05; }
  .hero-words .line { display: inline; }
  .hero-card { width: 1112px; max-height: none; margin-top: 24px; }
`;

const site = await serve(), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true, reducedMotion: 'reduce' });
await page.addInitScript((style) => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: style }))), LAYOUT);
await page.goto(site.address);
await page.waitForFunction(() => document.querySelector('.seam-range')?.value < 100 && document.querySelector('.asks').textContent !== 'anything'); // the line stands in the box, and the headline has said its last
await page.locator('.asks').evaluate((asks) => { asks.textContent = 'anything'; });
await page.waitForFunction(() => document.getAnimations().length === 0);
const { size } = await sharp(await page.screenshot()).png({ palette: true, effort: 10 }).toFile(join(SITE, 'share.png'));
console.log(`share.png ${Math.round(size / 1000)} kB`);
await browser.close();
site.close();
