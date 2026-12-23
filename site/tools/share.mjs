// Makes share.png, the picture shown when someone shares the page's address, out of the page itself: its headline over
// its show, just as two bars have swapped. Run it again when either changes: node site/tools/share.mjs
import { join } from 'node:path';
import { chromium, serve, SITE } from './serve.mjs';

const LAYOUT = `
  .top, .lede, .ways-in, .fine, .drawing { display: none; }
  .hero { padding: 52px 0 40px; }
  .hero::before { --clear: 46% 60% at 50% 50%; }
  h1 { font-size: 74px; white-space: nowrap; }
  h1 .line { display: inline; }
`;

const site = await serve();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true });
await page.goto(site.address);
await page.addStyleTag({ content: LAYOUT });
await page.waitForFunction(() => document.querySelector('[data-demo=show] .deck').hidden === false);
await page.evaluate(() => {
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = 7150;
  }
});
await page.screenshot({ path: join(SITE, 'share.png') });
await browser.close();
site.close();
