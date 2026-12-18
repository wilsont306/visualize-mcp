// Renders real lessons from docs/examples with Playwright and saves screenshots for the site.
// Run from the repo root: node site/tools/screenshots.mjs  (needs Playwright installed globally, and cwebp optional)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../../', import.meta.url);
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const { buildLesson } = await import(new URL('src/page.js', root));
const out = new URL('site/img/', root);
const tmp = await mkdtemp(join(tmpdir(), 'learn-shots-'));

async function lessonFile(name) {
  const { research, lesson } = JSON.parse(await readFile(new URL(`docs/examples/${name}.json`, root), 'utf8'));
  const brief = { topic: research.topic, kind: research.kind, sources: research.sources, references: research.references ?? [], safety: research.safety ?? [] };
  const file = join(tmp, `${name}.html`);
  // Every cell open at once (pace "page"), so each block can be shot where it is.
  await writeFile(file, await buildLesson({ brief, lesson: { ...lesson, pace: 'page' } }));
  return pathToFileURL(file).href;
}

// [example, block id, output name, before-shot action]
const shots = [
  ['balisong-y2k', 'parts', 'diagram'],
  ['quicksort', 'run', 'algorithm', async (page, s) => {
    // step the run a few times so bars are mid-sort
    const step = s.getByRole('button', { name: /^step$/i }).first();
    if (await step.count()) for (let i = 0; i < 9; i++) await step.click();
  }],
  ['balisong-y2k', 'move', 'rig', async (page, s) => {
    // jump to a keyframe mid-move, where the handles are apart
    const next = s.getByRole('button', { name: /keyframe ▶|next keyframe/i }).first();
    for (let i = 0; i < 2; i++) { await next.click(); await page.waitForTimeout(300); }
    await page.waitForTimeout(1200);
  }],
  ['quicksort', 'check', 'quiz', async (page, s) => {
    // A wrong pick, so the shot shows "Not yet" with its reason.
    await s.locator('.opt').nth(1).click();
    await s.locator('[data-primary]').click();
  }],
  ['python-basics', 'predict-list', 'code', async (page, s) => {
    await s.locator('.code-guess').fill('4 pear');
    // Where these shots are made Python may not load; show the step as it looks once Python is ready (no status line).
    await s.locator('.status').evaluate((n) => n.replaceChildren());
  }],
];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, block, file, act] of shots) {
  const page = await browser.newPage({ viewport: { width: 900, height: 1000 }, deviceScaleFactor: 1.5, reducedMotion: 'no-preference' });
  page.on('console', (m) => m.type() === 'error' && console.warn(`[${name}] ${m.text()}`));
  await page.goto(await lessonFile(name));
  await page.waitForSelector('html[data-ready]');
  const s = page.locator(`#step-${block}`);
  await s.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  if (act) await act(page, s);
  await page.waitForTimeout(400);
  const png = join(tmp, `${file}.png`);
  await s.screenshot({ path: png, animations: 'disabled' });
  try {
    execSync(`cwebp -quiet -q 80 -resize 1200 0 ${png} -o ${new URL(`${file}.webp`, out).pathname}`, { stdio: "ignore" });
  } catch {
    const p2 = await browser.newPage();
    await p2.goto(pathToFileURL(png).href);
    const b64 = await p2.evaluate(async () => { const img = document.querySelector('img'); const w = Math.min(1200, img.naturalWidth); const c = Object.assign(document.createElement('canvas'), { width: w, height: Math.round(img.naturalHeight * w / img.naturalWidth) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.8).split(',')[1]; });
    await writeFile(new URL(`${file}.webp`, out), Buffer.from(b64, 'base64'));
    await p2.close();
  }
  console.log('saved', file);
  await page.close();
}
await browser.close();
