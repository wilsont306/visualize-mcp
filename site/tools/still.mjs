// Makes hero/cell.webp and hero/cell-phone.webp out of the drawing itself: its textbook page, whole. They stand in the box until the live picture is there, and where there is no 3D.
// Run it again when the cell changes: node site/tools/still.mjs
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, serve, SITE } from './serve.mjs';

// How many units across and deep each shows (hero.css counts on the first), and how many pixels a unit is large there and in the file.
const STILLS = [{ file: 'cell.webp', phone: false, wide: 20, tall: 7.6, size: 75, dots: 4 / 3 }, { file: 'cell-phone.webp', phone: true, wide: 12, tall: 7.4, size: 55, dots: 2 }];

const site = await serve(), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const { file, phone, wide, tall, size, dots } of STILLS) {
  const page = await browser.newPage({ viewport: { width: Math.round(wide * size), height: Math.round(tall * size) }, deviceScaleFactor: dots, bypassCSP: true });
  await page.goto(`${site.address}hero/hero.css`); await page.setContent('<link rel="stylesheet" href="/hero/hero.css"><style>body { margin: 0; } .hero-frame { height: 100vh; } .seam { display: none; }</style><div class="hero-frame"></div>');
  await page.evaluate(async ({ phone, wide, tall }) => {
    const [{ picture }, { default: scene }] = await Promise.all([import('/hero/picture.js'), import('/hero/scenes/cell.js')]), layout = { ...scene.layout(phone), names: [], fit: { tall, wide, words: 0 }, rest: wide / 2 };
    await picture(document.querySelector('.hero-frame'), { ...scene, layout: () => layout }, { calm: { matches: true }, phone }).ready; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, { phone, wide, tall });
  const drawn = (await page.screenshot()).toString('base64'), data = await page.evaluate(async (drawn) => { const image = new Image(); image.src = `data:image/png;base64,${drawn}`; await image.decode(); const { width, height } = image, canvas = Object.assign(document.createElement('canvas'), { width, height }); canvas.getContext('2d').drawImage(image, 0, 0); return canvas.toDataURL('image/webp', .72); }, drawn);
  const bytes = Buffer.from(data.split(',')[1], 'base64'); await writeFile(join(SITE, 'hero', file), bytes); console.log(file, `${(bytes.length / 1000).toFixed(0)} kB`); await page.close();
}
await browser.close(); site.close();
