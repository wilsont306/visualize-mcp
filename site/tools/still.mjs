// Makes the still pictures of the subjects out of the drawings themselves: their textbook pages, whole. They stand in the box until the live picture is there, and where there is no 3D.
// Run it again when a picture has changed: node site/tools/still.mjs [cell sort …]      without names: all of them that are drawn
import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, serve, SITE } from './serve.mjs';

// How much more than what has to fit into the box each shows, across and down, so that it reaches to the edges of any box (hero.css counts on it); how many pixels a unit is large there, and how many more in the file.
const STILLS = [{ end: '', phone: false, across: 2.2, down: 1.3, size: 75, dots: 4 / 3 }, { end: '-phone', phone: true, across: 1.75, down: 1.95, size: 55, dots: 2 }];
const HEAVY = 90;                       // no file may have more kilobytes than this

const drawn = (await readdir(join(SITE, 'hero/scenes'))).filter((file) => file.endsWith('-parts.js')).map((file) => file.slice(0, -9)), names = process.argv.length > 2 ? process.argv.slice(2) : drawn;
const site = await serve(), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const name of names) for (const { end, phone, across, down, size, dots } of STILLS) {
  const page = await browser.newPage({ deviceScaleFactor: dots, bypassCSP: true }); page.on('pageerror', (error) => { throw error; });
  await page.goto(`${site.address}hero/hero.css`); await page.setContent('<link rel="stylesheet" href="/hero/hero.css"><style>body { margin: 0; } .hero-frame { height: 100vh; } .seam, .tell { display: none; }</style><div class="hero-frame"></div>');
  const fit = await page.evaluate(async ({ name, phone, across, down }) => { const { fit } = (await import(`/hero/scenes/${name}.js`)).default.layout(phone); return { wide: fit.wide * across, tall: fit.tall * down, words: 0 }; }, { name, phone, across, down });
  await page.setViewportSize({ width: Math.round(fit.wide * size), height: Math.round(fit.tall * size) });
  await page.evaluate(async ({ name, phone, fit }) => {
    const [{ picture }, { default: scene }] = await Promise.all([import('/hero/picture.js'), import(`/hero/scenes/${name}.js`), document.fonts.ready]), layout = { ...scene.layout(phone), names: [], fit, rest: fit.wide / 2 };
    await picture(document.querySelector('.hero-frame'), { ...scene, layout: () => layout }, { calm: { matches: true }, phone }).ready; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, { name, phone, fit });
  const shot = (await page.screenshot()).toString('base64'); let bytes, fine = .8;
  do { bytes = Buffer.from(await page.evaluate(async ([shot, fine]) => { const image = new Image(); image.src = `data:image/png;base64,${shot}`; await image.decode(); const { width, height } = image, canvas = Object.assign(document.createElement('canvas'), { width, height }); canvas.getContext('2d').drawImage(image, 0, 0); return canvas.toDataURL('image/webp', fine).split(',')[1]; }, [shot, fine]), 'base64'); fine -= .06; } while (bytes.length > HEAVY * 1000 && fine > .3);
  await writeFile(join(SITE, 'hero', `${name}${end}.webp`), bytes); const { width, height } = page.viewportSize(); console.log(`${name}${end}.webp`, `width="${Math.round(width * dots)}" height="${Math.round(height * dots)}"`, `${(bytes.length / 1000).toFixed(0)} kB`); await page.close();
}
await browser.close(); site.close();
