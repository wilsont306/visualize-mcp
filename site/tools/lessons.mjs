// Puts lessons made by Visualize on the site: node site/tools/lessons.mjs <folder with cell/lesson.html, sort/lesson.html and so on> [folder with photos from Commons that are here already]
// Each comes as one page that needs nothing else. What all of them share, the look and the script, is written once; the words and photos of each stand beside it. three.js is the site's own. Then it takes the picture that the home page shows of each, and writes down the facts it says about them.
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { transform } from 'esbuild';
import sharp from 'sharp';
import { chromium, serve, SITE } from './serve.mjs';

// The subject of the first screen, its lesson, and the words that ask for it
const LESSONS = [
  { subject: 'biology', name: 'cell', ask: 'Teach me how a cell sends out a protein' },
  { subject: 'cs', name: 'sort', ask: 'Teach me how a computer sorts a list' },
  { subject: 'chemistry', name: 'sn2', ask: 'Teach me how an SN2 reaction works' },
  { subject: 'maths', name: 'area', ask: 'Teach me how to find the area under a curve' },
  { subject: 'physics', name: 'motor', ask: 'Teach me how an electric motor works' },
];
const STILLS = [{ end: '', wide: 820, tall: 678, dots: 1.6 }, { end: '-phone', wide: 360, tall: 620, dots: 2 }];
const WIKIMEDIA = 6000; // one request to its servers in so many milliseconds
const PYTHON = '314.0.8'; // Pyodide, which a lesson that runs some Python fetches as it opens
const [from, shelf] = process.argv.slice(2).map((folder) => resolve(folder)), to = join(SITE, 'lessons');

const between = (text, start, end) => { const at = text.indexOf(start); if (at < 0) throw new Error(`no ${start} in the lesson`); return text.slice(at + start.length, text.indexOf(end, at + start.length)); };
const escaped = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---- Take the pages apart ---- */
const found = [];
for (const one of LESSONS) {
  const page = await readFile(join(from, one.name, 'lesson.html'), 'utf8');
  found.push({ ...one, html: between(page, '<html', '>'), style: between(page, '<style>', '</style>'), body: between(page, '<body>', '<script>'), data: JSON.parse(between(page, 'window.__PARAMS__ =', '</script>').replace(/;\s*$/, '')), script: between(page, '<script type="module">', '</script>') });
}
for (const part of ['html', 'style', 'body', 'script']) if (new Set(found.map((one) => one[part])).size > 1) throw new Error(`The lessons differ in their ${part}: make them all with one version of Visualize.`);
// Nobody is there to ask on the site, so a lesson is told so and leaves out all that a chat answers (MAY_ASK in src/page/lesson.js).
const ON_SHOW = ' data-ask="off"';
if (!found[0].script.includes("dataset.ask !== 'off'")) throw new Error('The lesson page no longer goes by data-ask: see how it leaves out what needs a chat.');
// A lesson's list of sources has gaps where the research held some that the lesson does not use. Nobody has seen those here, so the ones there are count from 1.
for (const { data } of found) {
  const now = new Map(data.brief.sources.map(({ id }, i) => [id, i + 1]));
  const number = (part) => { if (!part || typeof part !== 'object') return; if (Array.isArray(part.sources)) part.sources = part.sources.map((id) => now.get(id)); Object.values(part).forEach(number); };
  number(data.lesson); for (const source of data.brief.sources) source.id = now.get(source.id);
}
const WRITING = 'Writing your lesson'; // what the page says in a chat until its lesson comes. Here the lesson is written, and only has to load.
if (!found[0].body.includes(WRITING)) throw new Error(`The lesson page no longer says “${WRITING}”: see what it says while it loads.`);

/* ---- What they share ---- */
await mkdir(to, { recursive: true });
const [{ html, style, body, script }] = found, names = [...new Set([...script.matchAll(/\bTHREE\.([A-Z]\w*)/g)].map(([, name]) => name))].sort().join(', ');
// Names stay as they are: the page hands the functions that run Python to a worker as text, by name
const small = async (code, loader) => (await transform(code, { loader, minifyWhitespace: true, minifySyntax: true, target: loader === 'js' ? 'es2022' : undefined, legalComments: 'none' })).code;
await writeFile(join(to, 'lesson.css'), `/* The lesson page of Visualize, made smaller by site/tools/lessons.mjs. */\n${await small(style, 'css')}`);
await writeFile(join(to, 'lesson.js'), `/* The lesson page of Visualize, made smaller by site/tools/lessons.mjs. In it: Patrick Hand, Copyright (c) 2010-2012 Patrick Wagesreiter, SIL Open Font License 1.1 (https://openfontlicense.org). */\n${await small(`import { ${names} } from '../vendor/three.js';\nconst THREE = { ${names} };\n${script}`, 'js')}`);
execFileSync('node', [join(SITE, 'tools/vendor.mjs')], { stdio: 'inherit' }); // the site's three.js has only the names that are used somewhere: now those of these lessons too

/* ---- The photos, kept with the site ---- */
const webp = (bytes, file, wide) => sharp(bytes).resize({ width: wide, withoutEnlargement: true }).webp({ quality: 50, effort: 6, smartSubsample: true }).toFile(join(to, file)).then(({ size }) => { console.log(file, `${Math.round(size / 1000)} kB`); });
const photos = new Map(), have = new Set(await readdir(to)); let asked = 0;
// What is known here of the photos on the site already: a lesson made while Commons did not answer comes without their credit and size, and with an address of its own making, in which a comma is %2C.
const known = new Map(), called = (page) => decodeURIComponent(page);
for (const file of have) if (file.endsWith('-words.js')) for (const photo of Object.values(JSON.parse(between(await readFile(join(to, file), 'utf8'), 'window.__PARAMS__ = ', ';\n')).media)) if (photo?.author) known.set(called(photo.page), photo);
for (const { name: lesson, data } of found) {
  for (const photo of Object.values(data.media)) {
    if (!photo?.src) continue;
    const name = decodeURIComponent(photo.page.split('File:')[1]), file = `photo-${name.replace(/\.\w+$/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}.webp`;
    if (!have.has(file)) {
      let bytes = shelf && await readFile(join(shelf, name)).catch(() => null);
      if (!bytes) { await new Promise((done) => setTimeout(done, asked + WIKIMEDIA - Date.now())); asked = Date.now(); bytes = execFileSync('curl', ['-fsSL', '--retry', '5', '-A', 'site-photo-copy/1.0', photo.src], { maxBuffer: 1e8 }); }
      await webp(bytes, file, 720); have.add(file);
    }
    if (photo.unchecked && known.has(called(photo.page))) { const { page, width, height, author, license, licenseUrl } = known.get(called(photo.page)); Object.assign(photo, { page, width, height, author, license, licenseUrl }); delete photo.unchecked; }
    if (!photo.author || !photo.license) throw new Error(`${name}, in ${lesson}, has no ${photo.author ? 'licence' : 'author'}: put into its media what ${photo.page} says.`);
    photos.set(file, photo); photo.src = file;
  }
}
const terms = (license) => license.replace(/^CC0$/, 'https://creativecommons.org/publicdomain/zero/1.0/').replace(/^CC (BY\S*) (\d\.\d)$/, (_, kind, version) => `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`); // where what Creative Commons says of it can be read
const credits = new Map([...photos].map(([file, { page, author, license }]) => [file, `${file}\n  ${author.replace(/\s*\( talk \)/, '')}, ${license}\n${terms(license) === license ? '' : `  ${terms(license)}\n`}  ${page}\n`]));
// The home page shows a photo out of this folder as well. It stays, with its credit, when no lesson has it any more.
const credited = (await readFile(join(to, 'photos.txt'), 'utf8')).split('\n\n');
for (const [, file] of (await readFile(join(SITE, 'index.html'), 'utf8')).matchAll(/"lessons\/(photo-[^"]+)"/g)) if (!credits.has(file)) {
  const credit = credited.find((one) => one.startsWith(`${file}\n`));
  if (!credit) throw new Error(`The home page shows ${file}, and photos.txt has no credit for it.`);
  credits.set(file, `${credit.trimEnd()}\n`);
}
for (const file of have) if (file.startsWith('photo-') && !credits.has(file)) await rm(join(to, file));
await writeFile(join(to, 'photos.txt'), `The photos in the lessons on this site. They are copies from Wikimedia Commons, made smaller and saved as WebP, each under the licence it has there.\n\n${[...credits.values()].join('\n')}`);

/* ---- A page for each ---- */
const home = await readFile(join(SITE, 'index.html'), 'utf8'), book = between(home, '<symbol id="i-book-open" viewBox="0 0 24 24">', '</symbol>');
// Python, where a lesson runs some, comes from its own address. Nothing else leaves the site.
const cdn = `https://cdn.jsdelivr.net/npm/pyodide@${PYTHON}/`, runsSome = (data) => data.lesson.blocks.some((block) => block.type === 'code');
if (!script.includes(`VERSION = '${PYTHON}'`)) throw new Error('The lessons run another version of Python: write that one down at the top.');
for (const { name, data } of found) {
  const runs = runsSome(data);
  const policy = [`default-src 'none'`, `script-src 'self'${runs ? ` blob: 'wasm-unsafe-eval' ${cdn}` : ''}`, `style-src 'self'`, `img-src 'self'`, `font-src 'self'`, ...(runs ? [`worker-src blob:`, `connect-src ${cdn}`] : []), `base-uri 'none'`, `form-action 'none'`].join('; ');
  await writeFile(join(to, `${name}-words.js`), `// What this lesson says: made by Visualize, put here by site/tools/lessons.mjs.\nwindow.__PARAMS__ = ${JSON.stringify(data)};\n`);
  await writeFile(join(to, `${name}.html`), `<!doctype html>
<html${html}${ON_SHOW}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>${escaped(data.lesson.topic)} | a lesson made by Visualize</title>
<meta name="description" content="${escaped(data.lesson.goal)}">
<meta name="color-scheme" content="light">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<script src="around.js"></script>
<link rel="stylesheet" href="lesson.css">
<link rel="stylesheet" href="around.css">
<script src="${name}-words.js"></script>
<script src="lesson.js" type="module"></script>
</head>
<body>
<header class="around">
  <a class="around-home" href="../"><svg viewBox="0 0 24 24" aria-hidden="true">${book}</svg>Visualize</a>
  <p>A real lesson, made by Visualize.</p>
  <a class="around-get" href="../#install">Get Visualize</a>
</header>
<p class="around-off">This lesson did not load. It needs scripts, and a connection. <a href="${name}.html">Try again</a> <a href="../">Back to the page</a></p>
${body.trim().replace(WRITING, 'Loading the lesson…')}
</body>
</html>
`);
}

/* ---- A picture of each opening, and the facts ---- */
const browser = await chromium.launch(), site = await serve(), facts = {};
const TESTS = await readFile(join(SITE, 'style.css'), 'utf8').then((css) => css.match(/\.tests \{.*? 0px\) \+ (\d+) .*?top: calc\((\d+) .*?width: calc\((\d+) .*?height: calc\((\d+) /).slice(1).map(Number)); // where the home page has a link over “Test me first” on the picture: left, top, width, height
for (const { subject, name, ask, data } of found) {
  let says;
  for (const { end, wide, tall, dots } of STILLS) {
    const page = await browser.newPage({ viewport: { width: wide, height: tall }, deviceScaleFactor: dots, bypassCSP: true, reducedMotion: 'reduce' });
    await page.route(`${cdn}**`, (route) => route.abort()); // Python is not in the picture
    await page.goto(`${site.address}lessons/lesson.css`); await page.setContent(`<style>body { margin: 0; } iframe { display: block; width: ${wide}px; height: ${tall}px; border: 0; }</style><iframe src="/lessons/${name}.html"></iframe>`);
    const lesson = page.frames()[1]; await lesson.locator('#cell-goal .plan-h').waitFor(); if (data.lesson.image) await lesson.locator('.photo img').first().evaluate((img) => img.decode()); await lesson.evaluate(() => document.fonts.ready.then(() => {}));
    if (!end) {
      const its = await lesson.getByRole('button', { name: 'Test me first' }).evaluate((one) => { const { left, top, width, height } = one.getBoundingClientRect(); return [left, top, width, height]; });
      if (its.some((at, i) => Math.abs(at - TESTS[i]) > 1.5)) throw new Error(`“Test me first” is at ${its} on the picture of ${name}, and .tests in style.css puts its link at ${TESTS}.`);
    }
    says ??= await lesson.evaluate(() => document.querySelector('#cell-goal .plan-h').textContent);
    await webp(await page.screenshot(), `${name}${end}.webp`); await page.close();
  }
  facts[subject] = {
    page: `lessons/${name}.html`, picture: `lessons/${name}.webp`, small: `lessons/${name}-phone.webp`, title: data.lesson.topic, goal: data.lesson.goal, ask, steps: Number(says.match(/(\d+) step/)[1]), minutes: Number(says.match(/(\d+) min/)[1]), // as the lesson counts them: a drawing inside a step is a block, and no step of its own
  };
}
await writeFile(join(to, 'lessons.js'), `// The lessons on this site, by the subject of the first screen. Made by site/tools/lessons.mjs out of the lessons themselves.\nexport default ${JSON.stringify(facts, null, 2)};\n`);
await browser.close(); site.close();

/* ---- The home page opens with the first of them: its facts stand in the markup, for a browser without scripts ---- */
const [begins] = Object.values(facts); let says = home;
const put = (name, inside) => { const old = says; says = says.replace(new RegExp(`(<(\\w+)[^>]*\\sdata-fact="${name}"[^>]*>).*?(</\\2>)`, 's'), (_, open, tag, close) => open + inside + close); if (old === says && !old.includes(inside)) throw new Error(`index.html has no place for ${name}`); };
for (const name of ['ask', 'steps', 'minutes']) put(name, escaped(String(begins[name])));
says = says.replace(/(alt="The opening of the lesson “)[^”]*/, (_, before) => before + escaped(begins.title));
await writeFile(join(SITE, 'index.html'), says);
