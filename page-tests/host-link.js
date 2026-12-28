// npm run test:host (this file: node --test page-tests/host-link.js)
//
// A lesson at its link, as a student opens it in a browser: the server on Cloudflare makes the lesson, the student signs in, and
// the page runs under the policy it comes with, in its sandbox. There is no chat, and nothing here stands between the two.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, browser, load, loadClip, mediaFor, now, picture, primary, servePython, trackHands, until, SHOTS } from './harness.js';
import { claude, googleStandIn, listening, neonStandIn, served, settingsFor } from './stand-ins.js';
import { pendingLessons } from '../worker/pending.js';

useHost([]);

let neon, google, server, hosted, tutor;
const came = []; // what browsers asked the server for
let sandboxOnly = false; // the policy of a page is cut down to its sandbox
before(async () => {
  [neon, google] = await Promise.all([neonStandIn(), googleStandIn()]);
  server = served(settingsFor(neon, google));
  hosted = await listening(async (request) => {
    came.push({ way: `${request.method} ${new URL(request.url).pathname}`, signedIn: /__Host-session=/.test(request.headers.get('cookie')) });
    const answer = await server.fetch(request);
    const policy = answer.headers.get('content-security-policy');
    if (sandboxOnly && policy?.startsWith('sandbox ')) answer.headers.set('content-security-policy', policy.split('; ')[0]);
    return answer;
  });
  google.back = [`${hosted.url}/signin/google/back`];
  tutor = await claude(server, { site: hosted.url });
});
after(async () => {
  await tutor?.close();
  await hosted?.close();
  await Promise.all([neon?.close(), google?.close()]);
});

async function taught(example, change = (lesson) => lesson) {
  const { research: brief, lesson } = await load(example);
  return (await tutor.taught({ research: brief, lesson: change(lesson) })).data;
}
// The one thing the policy turns down: zod, in the MCP Apps bundle, tries once whether it may make code out of text, and checks
// without that where it may not.
const TRIED = 'refused: script-src eval';
// The address in a browser of its own, this wide, whose student signs in on the way. use gets the page, and at the end nothing else
// may have gone wrong there.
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
    await page.goto(address);
    await page.getByRole('link', { name: 'Sign in with Google' }).click();
    await page.waitForURL(address);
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
  await pendingLessons(server.kv).keep(id, { brief, lesson, media: mediaFor('landscape') }, 'lesson');
  await at(`${hosted.url}/l/${id}`, {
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

test('the code on a lesson’s page can’t use the session, read My lessons or delete anything', { timeout: 60000 }, async () => {
  const { link } = await taught('quicksort');
  const tried = async (page) =>
    page.evaluate(async () => {
      const told = async (run) => {
        try {
          return await run();
        } catch (err) {
          return `no: ${err.name}`;
        }
      };
      const mine = location.pathname;
      const form = Object.assign(document.createElement('form'), { method: 'post', action: `${mine}/delete`, target: '_blank' });
      document.body.append(form);
      const all = { credentials: 'include' };
      return {
        origin: self.origin,
        cookie: await told(() => document.cookie),
        storage: await told(() => localStorage.length),
        read: await told(async () => (await fetch('/lessons', all)).text()),
        blind: await told(async () => (await fetch('/lessons', { ...all, mode: 'no-cors' })).type),
        remove: await told(async () => (await fetch(`${mine}/delete`, { ...all, method: 'POST', mode: 'no-cors' })).type),
        account: await told(async () => (await fetch('/account/delete', { ...all, method: 'POST', mode: 'no-cors' })).type),
        form: await told(() => form.submit()),
        frame: await told(() => new Promise((done) => {
          const frame = Object.assign(document.createElement('iframe'), { src: '/lessons', onload: () => done(frame.contentDocument?.body.textContent ?? 'closed') });
          document.body.append(frame);
        })),
        tab: await told(async () => {
          const tab = open('/lessons', 'mine');
          await new Promise((done) => setTimeout(done, 1500));
          return tab ? tab.document.body.textContent : 'none';
        }),
      };
    });
  // As it is served; and with nothing left of its policy but the sandbox, which has to hold by itself.
  for (const alone of [false, true]) {
    const ctx = await browser.newContext();
    try {
      const page = await ctx.newPage();
      await page.goto(`${hosted.url}/lessons`);
      await page.getByRole('link', { name: 'Sign in with Google' }).click();
      await page.getByRole('heading', { name: 'My lessons' }).waitFor();
      sandboxOnly = alone;
      await page.goto(link);
      await page.waitForSelector('html[data-ready]');
      came.length = 0;
      const got = await tried(page);
      assert.deepEqual([got.origin, got.cookie, got.storage], ['null', 'no: SecurityError', 'no: SecurityError']);
      assert.equal(got.read, 'no: TypeError', 'no answer says that it may read it');
      assert.match(got.tab, /^(no: SecurityError|none)$/);
      assert.match(got.frame, /^closed$/);
      // The tab is the student's own, as any link is, and the code can't look into it. All else that got as far as the server came as
      // from a stranger.
      const asked = came.filter(({ way }) => way !== 'GET /favicon.ico');
      assert.deepEqual(asked.filter(({ signedIn }) => signedIn), [{ way: 'GET /lessons', signedIn: true }]);
      if (alone) for (const way of ['GET /lessons', `POST ${new URL(link).pathname}/delete`, 'POST /account/delete']) assert.ok(asked.some((one) => one.way === way && !one.signedIn), way);
      else assert.equal(asked.length, 1, 'and with its whole policy nothing did');
      assert.equal((await page.goto(link)).status(), 200, 'the lesson is still there');
      assert.equal(await page.title(), 'Quicksort, with a last-item pivot');
    } finally {
      sandboxOnly = false;
      await ctx.close();
    }
  }
});

test('in its sandbox a lesson opens a question to Claude in a new tab, copies one, and takes a clip in place of the camera', { timeout: 60000 }, async () => {
  const { link, lesson } = await taught('balisong-y2k');
  const opens = [];
  const prepare = (page) => page.context().route('https://claude.ai/**', (r) => (opens.push(r.request().headers()), r.fulfill({ contentType: 'text/html', body: 'Claude' })));
  await at(link, { prepare }, async (page) => {
    await primary(page).click();
    await page.locator('#ask-btn').click();
    await now(page).locator('.ask-list .btn-row').first().click();
    const tab = await until(() => page.context().pages()[1], Boolean, 'the new tab');
    await tab.waitForLoadState();
    assert.equal(await tab.evaluate(() => self.origin), 'https://claude.ai', 'the sandbox doesn’t go with it: Claude works there as ever');
    assert.deepEqual(opens.map(({ referer }) => referer), [undefined]);
    await page.bringToFront();
    if (!(await now(page).locator('.ask-list').isVisible())) await page.locator('#ask-btn').click();
    await page.getByRole('button', { name: 'Copy this question' }).nth(1).click();
    await page.getByText('Copied. Paste it into a new chat.').first().waitFor();
    await page.locator(`#chips [data-step="${lesson.blocks.find((b) => b.type === 'footage').id}"]`).click();
    assert.equal(await now(page).getByRole('button', { name: 'Load my clip' }).isVisible(), true);
    assert.equal(await now(page).getByRole('button', { name: 'Film my try' }).isVisible(), false, 'no browser gives the camera to a page without an origin');
  });
});

test('a link that is over says so in plain words, on a phone and a computer', { timeout: 30000 }, async () => {
  for (const [width, theme] of [[390, 'light'], [1200, 'dark']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 480 }, colorScheme: theme, deviceScaleFactor: SHOTS ? 2 : 1 });
    const page = await ctx.newPage();
    try {
      await page.goto(`${hosted.url}/lessons`);
      await page.getByRole('link', { name: 'Sign in with Google' }).click();
      await page.getByRole('heading', { name: 'My lessons' }).waitFor();
      const answer = await page.goto(`${hosted.url}/l/${'0'.repeat(32)}`);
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
