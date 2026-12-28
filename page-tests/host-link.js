// npm run test:host (this file: node --test page-tests/host-link.js)
//
// A lesson behind a link of its own, as a student opens it in a browser: the hosted server makes the lesson, and the page at
// the address it names runs under the policy it comes with. There is no chat, and nothing here stands between the two.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { useHost, browser, load, loadClip, mediaFor, now, picture, primary, servePython, trackHands, until, SHOTS } from './harness.js';
import { startHttp } from '../src/http.js';
import { hostedStore } from '../src/store.js';

useHost([]);

const store = hostedStore();
let hosted, client;
before(async () => {
  hosted = await startHttp({ port: 0, store });
  client = new Client({ name: 'learn-link-test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(hosted.url)));
});
after(async () => {
  await client?.close();
  await hosted?.close();
});

async function taught(example, change = (lesson) => lesson) {
  const { research: brief, lesson } = await load(example);
  const saved = await client.callTool({ name: 'save_research', arguments: brief });
  const { content, structuredContent, isError } = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: change(lesson) } });
  assert.notEqual(isError, true, content[0].text);
  return structuredContent;
}
// The one thing the policy turns down: zod, in the MCP Apps bundle, tries once whether it may make code out of text, and checks
// without that where it may not.
const TRIED = 'refused: script-src eval';
// The address in a browser of its own, this wide. use gets the page, and at the end nothing else may have gone wrong there.
async function at(address, { width = 1200, height = 860, theme = 'light', prepare = () => {} }, use) {
  const small = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', isMobile: small, hasTouch: small, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  await page.exposeFunction('__refused', (what) => wrong.push(`refused: ${what}`));
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => __refused(`${e.effectiveDirective} ${e.blockedURI}`)));
  try {
    await prepare(page);
    const answer = await page.goto(address);
    assert.equal(answer.status(), 200);
    await page.waitForSelector('html[data-ready]');
    await use(page);
    assert.deepEqual(wrong.filter((what) => what !== TRIED), []);
  } finally {
    await ctx.close();
  }
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/link-${name}.png` });
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const [width, theme] of [[390, 'light'], [1200, 'dark']]) test(`at ${width}px, ${theme}, a lesson with a 3D picture opens at its link and goes through to the recap`, { timeout: 240000 }, async () => {
  const { link, lesson } = await taught('photosynthesis-notes', (l) => ({ ...l, blocks: [...l.blocks.slice(0, 2), { type: 'scene', id: 'leaf', title: 'Inside a leaf', picture: 'leaf' }, ...l.blocks.slice(2)] }));
  await at(link, { width, theme }, async (page) => {
    assert.equal(await page.title(), lesson.topic);
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
    assert.equal(await page.locator('#ask-btn').isVisible(), true);
    const been = [];
    for (let i = 0; i < 150 && been.at(-1) !== 'step-recap'; i++) {
      const id = await now(page).getAttribute('id');
      if (id !== been.at(-1)) {
        been.push(id);
        assert.ok((await wide(page)) <= 0, `${id} is no wider than the window`);
        await shot(page, `${width}-${id}`);
        continue;
      }
      const main = primary(page);
      await until(() => main.getAttribute('aria-busy'), (busy) => busy === null, `the main button of ${id} to be free`, 20000);
      if (await main.isEnabled()) {
        await main.click();
        if (id === 'step-leaf' && (await now(page).locator('.solid.on').count())) {
          assert.equal(await now(page).locator('.solid-canvas').isVisible(), true, 'the 3D model, which came with the page');
          await shot(page, `${width}-${id}-3d`);
        }
        continue;
      }
      // A question: the first answer it offers, right or not.
      const choice = now(page).locator('.opt:visible').first();
      if (await choice.count()) await choice.click();
      else await now(page).getByRole('button', { name: /^(Skip|Show me)/ }).first().click();
    }
    assert.equal(been.at(-1), 'step-recap', been.join(', '));
    for (const { id } of lesson.blocks.filter((b) => b.step !== false)) assert.ok(been.includes(`step-${id}`), `${id} of ${been.join(', ')}`);
    assert.ok(been.includes('step-leaf'));
    // With no chat round it there is no way back tomorrow: the page does not know the research.
    assert.equal(await page.getByRole('button', { name: /tomorrow/i }).count(), 0);
  });
});

test('at its link a lesson runs Python, compares a clip and shows a photo, as its policy lets it, and tells none of them its address', { timeout: 120000 }, async () => {
  const sent = [];
  const prepare = (page) => page.on('request', (r) => sent.push({ to: new URL(r.url()), from: r.headers().referer }));
  const python = await taught('python-basics');
  await at(python.link, { prepare: async (page) => (prepare(page), await servePython(page)) }, async (page) => {
    await page.locator('#chips [data-step="predict-list"]').click();
    await now(page).locator('.code-guess').fill('4 pear');
    await primary(page).click();
    await until(() => now(page).locator('.band').textContent(), (said) => /^Correct/.test(said), 'Python to run and say what the code prints', 60000);
  });
  const { brief, lesson } = await taught('balisong-y2k');
  const id = 'c'.repeat(32);
  await store.keepLesson(id, { brief, lesson, media: mediaFor('landscape') });
  await at(`${new URL(hosted.url).origin}/l/${id}`, {
    prepare: async (page) => {
      prepare(page);
      await page.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: picture(960, 533) }));
      await trackHands(page);
    },
  }, async (page) => {
    await until(() => now(page).locator('.photo img').evaluate((img) => img.complete && img.naturalWidth > 0), Boolean, 'the photo');
    await page.locator(`#chips [data-step="${lesson.blocks.find((b) => b.type === 'footage').id}"]`).click();
    const clips = { tab: page, frame: page };
    await loadClip(clips);
    await now(page).locator('.pro-compare > summary').click();
    await loadClip(clips, 'Load the pro clip');
    await now(page).getByRole('button', { name: 'Track and compare' }).click();
    await until(() => now(page).locator('.report').innerText(), (words) => words.includes('% match'), 'the comparison', 40000);
  });
  const away = sent.filter(({ to }) => to.protocol === 'https:');
  assert.deepEqual([...new Set(away.map(({ to }) => to.hostname))].sort(), ['cdn.jsdelivr.net', 'upload.wikimedia.org']);
  assert.deepEqual(away.filter(({ from }) => from && new URL(from).hostname !== 'cdn.jsdelivr.net'), [], 'Pyodide’s own file asks for its next one, and nothing says where the page is');
});

test('a link that is over says so in plain words, on a phone and a computer', { timeout: 30000 }, async () => {
  for (const [width, theme] of [[390, 'light'], [1200, 'dark']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 480 }, colorScheme: theme, deviceScaleFactor: SHOTS ? 2 : 1 });
    const page = await ctx.newPage();
    try {
      const answer = await page.goto(`${new URL(hosted.url).origin}/l/${'0'.repeat(32)}`);
      assert.equal(answer.status(), 404);
      assert.equal(await page.getByRole('heading').textContent(), 'There is no lesson here');
      assert.ok((await wide(page)) <= 0);
      const [ink, ground] = await page.evaluate(() => [getComputedStyle(document.body).color, matchMedia('(prefers-color-scheme: dark)').matches]);
      assert.equal(ink, ground ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)', 'its own style is let through, and it goes with the device');
      await shot(page, `none-${width}`);
    } finally {
      await ctx.close();
    }
  }
});
