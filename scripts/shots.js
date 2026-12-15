// npm run shots -- <folder> [widths]
//
// Renders every template, in the Diagram and Lift views, at each width (600 and 1000 px by default) into <folder>,
// which must be outside the repo: one PNG per template, view and width, at twice the CSS size. Then, at each width,
// the pendulum's Predict card open and with its result, the tutor box (with no host, it offers the text to copy), and
// a cheat sheet of three templates. It drives a cached headless Chromium from Playwright's browser cache over the
// DevTools protocol on a pipe (scripts/browser.js), so it needs nothing installed. Each page opens fully drawn and
// paused at 30% of its run. Console errors and network requests are reported, and make the run fail.
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPage, buildSheet } from '../src/page.js';
import { TEMPLATES, lesson, withDefaults } from '../src/registry.js';
import { NO_BROWSER, TWO_FRAMES, launch, openTab, readyScript } from './browser.js';

const REPO = resolve(fileURLToPath(new URL('..', import.meta.url)));
const VIEWS = ['diagram', 'lift'];
const SHARE = 0.3; // how far into the run each picture is taken
const WAIT_MS = 20000;
const SHEET = ['pendulum', 'projectile', 'orbit'];

// What a student does before each picture of the lesson parts: open the Predict card and pick the right answer;
// press Test it too (with reduced motion the result comes at once); write in the tutor box and press Send.
const [QUESTION] = lesson('pendulum', withDefaults('pendulum'));
const PICK = `document.getElementById('predict').open = true; document.querySelector('#options input[value="${QUESTION.answer}"]').checked = true;`;
const ACTS = {
  'predict-open': PICK,
  'predict-result': `${PICK} document.getElementById('test').click();`,
  tutor: `document.getElementById('tutor').open = true; document.getElementById('tutor-text').value = 'I think a heavier bob would swing faster.'; document.getElementById('send').click();`,
};

// Opens url in a new tab width CSS px wide, runs act on the page if given, saves a full-page PNG to file, and returns
// what went wrong.
async function shoot(cdp, url, width, file, act = '') {
  const tab = await openTab(cdp);
  try {
    const metrics = { width, height: 900, deviceScaleFactor: 2, mobile: false };
    await tab.send('Emulation.setDeviceMetricsOverride', metrics);
    if (act) await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await tab.navigate(url);
    if (!(await tab.evaluate(readyScript(WAIT_MS)))) tab.problems.push(`the page was not drawn within ${WAIT_MS / 1000} s`);
    if (act) await tab.evaluate(act);
    // The whole page in one picture: make the window as tall as the page, then let it draw once more.
    metrics.height = await tab.evaluate('Math.ceil(document.documentElement.scrollHeight)');
    await tab.send('Emulation.setDeviceMetricsOverride', metrics);
    await tab.evaluate(TWO_FRAMES);
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(data, 'base64'));
  } finally {
    await tab.close();
  }
  return tab.problems;
}

async function main() {
  const [folder, widthList = '600,1000'] = process.argv.slice(2);
  if (!folder) {
    console.error('Usage: npm run shots -- <folder outside the repo> [widths, such as 600,1000]');
    return 2;
  }
  const out = resolve(folder);
  const inside = relative(REPO, out);
  if (inside === '' || (!inside.startsWith('..') && !isAbsolute(inside))) {
    console.error(`Choose a folder outside the repo; ${out} is inside ${REPO}.`);
    return 2;
  }
  const widths = widthList.split(',').map(Number);
  if (!widths.every((w) => Number.isInteger(w) && w >= 200 && w <= 4000)) {
    console.error(`Widths must be whole numbers of CSS pixels from 200 to 4000, such as 600,1000; got "${widthList}".`);
    return 2;
  }

  await mkdir(out, { recursive: true });
  let browser;
  try {
    browser = await launch();
  } catch (error) {
    console.error(error.message);
    return 1;
  }
  if (!browser) {
    console.error(`${NO_BROWSER} No pictures were taken.`);
    return 1;
  }
  let failures = 0;
  try {
    for (const template of TEMPLATES) {
      const html = await buildPage({ template, params: withDefaults(template) });
      const page = join(browser.work, `${template}.html`);
      await writeFile(page, html);
      console.log(`${template}: page is ${(Buffer.byteLength(html) / 1e6).toFixed(2)} MB`);
      for (const width of widths) {
        for (const view of VIEWS) {
          const file = join(out, `${template}-${view}-${width}.png`);
          const url = `${pathToFileURL(page).href}#view=${view}&t=${SHARE}&paused`;
          const problems = await shoot(browser.cdp, url, width, file);
          failures += problems.length;
          console.log(`  ${file}${problems.length ? '' : '  ok'}`);
          for (const problem of problems) console.log(`    ${problem}`);
        }
      }
    }
    const pages = [
      ...Object.entries(ACTS).map(([name, act]) => ({ name: `pendulum-${name}`, file: 'pendulum.html', hash: `#view=diagram&t=${SHARE}&paused`, act })),
      { name: 'cheatsheet', file: 'cheatsheet.html', hash: '', act: '' },
    ];
    await writeFile(join(browser.work, 'cheatsheet.html'), await buildSheet({ templates: SHEET }));
    for (const width of widths) {
      for (const { name, file: page, hash, act } of pages) {
        const file = join(out, `${name}-${width}.png`);
        const problems = await shoot(browser.cdp, `${pathToFileURL(join(browser.work, page)).href}${hash}`, width, file, act);
        failures += problems.length;
        console.log(`  ${file}${problems.length ? '' : '  ok'}`);
        for (const problem of problems) console.log(`    ${problem}`);
      }
    }
  } catch (error) {
    const log = browser.log();
    console.error(`The browser failed: ${error.message}${log ? `\n${log}` : ''}`);
    failures += 1;
  } finally {
    await browser.close();
  }
  console.log(failures ? `${failures} problem(s); see above.` : `All pictures are in ${out}`);
  return failures ? 1 : 0;
}

process.exitCode = await main();
