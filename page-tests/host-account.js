// npm run test:host (this file: node --test page-tests/host-account.js)
//
// The pages round a student's lessons (worker/pages.js), as a student meets them in a browser: signing in, My lessons, deleting, and
// what they say when something went wrong. On a phone and on a computer, in light and in dark. The lesson itself is in host-link.js.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, browser, load, lowContrast, until, SHOTS } from './harness.js';
import { hostedSite } from './stand-ins.js';

useHost([]);
const { url, neon, google, tutor, close } = await hostedSite();
after(close);
const [ANN, BEN] = ['100000000000000000001', '100000000000000000002'];
const [LEAF, QUICK, TEST] = await Promise.all(['photosynthesis-notes', 'quicksort', 'photosynthesis-test'].map(load));
const LONG = { ...QUICK, lesson: { ...QUICK.lesson, topic: 'Why the Krebs cycle needs oxygen although no step in it uses any, and what happens in a muscle without it' } };
const newLesson = async (example) => (await tutor.taught(example)).data.link;
// A test and a practice set on the same subject.
async function newSets() {
  const { data: { research } } = await tutor.call('save_research', LEAF.research);
  const problems = [{ kind: 'number', q: 'How many are 2 leaves and 3 more?', answer: 5, solution: ['2 + 3 = 5'] }];
  return Promise.all([tutor.call('exam', { research, ...TEST }), tutor.call('practice', { research, title: 'More on leaves', problems, sources: [1] })].map(async (made) => (await made).data.link));
}

// What a browser paints behind a page that paints nothing.
const GROUNDS = { light: ['#FFFFFF'], dark: ['#121212', '#1E1E1E'] };

// A student's browser. see(name, title) holds the page they are on to what all of these pages keep to, and takes its picture.
async function student({ width, theme, agent }) {
  const small = width < 600;
  const height = small ? 780 : 800;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, isMobile: small, hasTouch: small, deviceScaleFactor: SHOTS ? (small ? 3 : 2) : 1, ...(agent ? { userAgent: agent } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e)));
  // A page that comes with a status over 400 is named in the console too, and so is the icon there is none of.
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && wrong.push(m.text()));
  async function see(name, title) {
    await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor();
    assert.equal(await page.title(), title);
    const got = await page.evaluate(() => {
      const shown = [...document.querySelectorAll('body *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim()));
      const name = (e) => e.getAttribute('aria-label') ?? e.textContent;
      return {
        over: document.documentElement.scrollWidth - innerWidth,
        sizes: [...new Set(shown.map((e) => getComputedStyle(e).fontSize))].sort(),
        // What to press, but a link in a sentence. Its words stay on one line.
        small: [...document.querySelectorAll('a:not(p a, li div a), button')].filter((e) => e.getBoundingClientRect().height < (matchMedia('(pointer: coarse)').matches ? 44 : 36)).map(name),
        broken: [...document.querySelectorAll('.btn, .drop, nav a, p a')].filter((e) => { const words = document.createRange(); words.selectNodeContents(e); return new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size > 1; }).map(name),
        go: document.querySelectorAll('.go').length,
        words: document.body.innerText,
      };
    });
    assert.ok(got.over <= 0, `${name} is no wider than the window`);
    assert.deepEqual(got.sizes, ['17px', '22px'], `${name} has no small text`);
    assert.deepEqual([got.small, got.broken], [[], []], name);
    assert.ok(got.go <= 1, `${name} has one green button at most`);
    assert.doesNotMatch(got.words, /[;–—]| - |undefined|\bnull\b|\bfalse\b|\[object/, name);
    assert.deepEqual((await lowContrast(page, 'body', GROUNDS[theme])).low, [], name);
    assert.deepEqual(wrong, [], name);
    if (!SHOTS) return;
    await page.setViewportSize({ width, height: Math.max(height, await page.evaluate(() => document.documentElement.scrollHeight)) });
    await page.screenshot({ path: `${SHOTS}/account-${name}-${width}-${theme}.png` });
    await page.setViewportSize({ width, height });
  }
  const press = (name, role = 'link') => page.getByRole(role, { name, exact: true }).click();
  const signIn = async (person, name = 'Sign in with Google') => {
    google.person = person;
    await press(name);
  };
  return { page, see, press, signIn, close: () => ctx.close() };
}

for (const width of [390, 1200]) for (const theme of ['light', 'dark']) test(`at ${width}px, ${theme}, a student signs in, finds their lessons, deletes one and then the account`, { timeout: 120000 }, async () => {
  await neon.db.exec('truncate accounts, taken cascade');
  const ann = await student({ width, theme });
  const { page, see, press, signIn } = ann;
  const rows = () => page.locator('li').evaluateAll((all) => all.map((row) => row.querySelector('div a').textContent));
  try {
    // From My lessons first, with none.
    await page.goto(`${url}/lessons`);
    await see('sign-in-list', 'Sign in to see your lessons');
    await signIn(ANN);
    await see('lessons-none', 'My lessons');
    await press('Sign out', 'button');
    await see('sign-in-list', 'Sign in to see your lessons');

    // From a link, by way of what is kept.
    const leaf = await newLesson(LEAF);
    await page.goto(leaf);
    await see('sign-in', 'Sign in to open this lesson');
    await press('What we keep');
    await see('privacy', 'What we keep');
    await press('Back to the lesson');
    await signIn(ANN);
    await page.waitForSelector('html[data-ready]');
    assert.equal(page.url(), leaf);
    // My lessons opens beside a lesson (host-link.js). Here the student goes on in the one tab.
    await page.goto(`${url}/lessons`);
    await see('lessons-one', 'My lessons');

    const long = await newLesson(LONG);
    for (const link of [await newLesson(QUICK), long, ...(await newSets())]) {
      await page.goto(link);
      await page.waitForSelector('html[data-ready]');
    }
    await page.goto(`${url}/lessons`);
    await see('lessons-many', 'My lessons');
    const all = ['More on leaves', TEST.title, ...[LONG, QUICK, LEAF].map(({ lesson }) => lesson.topic)];
    assert.deepEqual(await rows(), all);
    // A row opens its lesson wherever it is pressed, but on its last word.
    const day = await page.locator('li span').nth(2).boundingBox();
    await page.mouse.click(day.x + 20, day.y + day.height / 2);
    await page.waitForURL(long);
    await page.waitForSelector('html[data-ready]');
    await page.goBack();

    // Deleting asks first, and each answer does what it says.
    const drop = `Delete ${LONG.lesson.topic}`;
    await press(drop);
    await see('delete-lesson', 'Delete this lesson?');
    assert.equal(await page.locator('.named').textContent(), LONG.lesson.topic);
    await press('Keep it');
    assert.deepEqual(await rows(), all);
    await press(drop);
    await press('Delete it', 'button');
    await see('lessons-less', 'My lessons');
    assert.deepEqual(await rows(), all.filter((title) => title !== LONG.lesson.topic));
    await page.goto(long);
    await see('gone', 'There is no lesson here');

    // Someone else at the same link, who has the first account too.
    const ben = await student({ width, theme });
    try {
      await ben.page.goto(leaf);
      await ben.signIn(BEN);
      await ben.see('another-account', 'This lesson belongs to another account');
      await ben.signIn(ANN, 'Sign in with another account');
      await ben.page.waitForSelector('html[data-ready]');
      assert.equal(ben.page.url(), leaf);
    } finally {
      await ben.close();
    }

    // The database is away, and comes back.
    neon.trouble = () => [500, 'away'];
    await page.goto(`${url}/lessons`);
    await see('database-down', 'This didn’t work just now');
    neon.trouble = null;
    await press('Try again');
    await see('lessons-back', 'My lessons');

    await press('Delete my account');
    await see('delete-account', 'Delete your account?');
    await press('Keep my account');
    assert.equal((await rows()).length, 4);
    await press('Delete my account');
    await press('Delete my account', 'button');
    await see('account-deleted', 'Your account is deleted');
    await page.goto(leaf);
    await see('sign-in', 'Sign in to open this lesson');
  } finally {
    neon.trouble = null;
    await ann.close();
  }
});

test('the pages a student seldom meets keep to the same, on a phone and a computer', { timeout: 60000 }, async () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
  for (const [width, theme] of [[390, 'light'], [1200, 'dark']]) {
    await neon.db.exec('truncate accounts, taken cascade');
    const { page, see, press, signIn, close: leave } = await student({ width, theme, agent: IPHONE });
    try {
      const link = await newLesson(QUICK);
      await page.goto(link);
      await see('sign-in-in-app', 'Sign in to open this lesson');
      assert.match(await page.locator('main').innerText(), /If Google says no in this app, open this page in Safari or Chrome\./);
      await signIn(null);
      await see('sign-in-cancelled', 'You are not signed in');
      await page.goto(`${url}/signin/google/back?code=x&state=y`);
      await see('sign-in-late', 'You are not signed in');
      await signIn(ANN);
      await page.getByRole('heading', { name: 'My lessons' }).waitFor();
      await neon.db.exec(`insert into lessons (id, account, title, kind, body) select lpad(to_hex(n), 32, '0'), account, 'Lesson ' || n, 'lesson', '{}' from signins, generate_series(1, 200) n`);
      await page.goto(link);
      await see('full', 'Your lessons are full');
      await press('My lessons');
      assert.equal(await page.locator('li').count(), 200);
      await page.goto(`${url}/l/x`);
      await see('no-such-link', 'There is no lesson here');
      await page.goto(`${url}/signout`);
      await see('nothing-to-see', 'There is nothing to see here');
    } finally {
      await leave();
    }
  }
});

test('by keyboard each lesson and its Delete is a stop with a ring, and a title from right to left starts at the right', { timeout: 60000 }, async () => {
  await neon.db.exec('truncate accounts, taken cascade');
  const { page, press, signIn, close: leave } = await student({ width: 1200, theme: 'light' });
  try {
    await page.goto(`${url}/lessons`);
    await signIn(ANN);
    for (const topic of ['كيف يعمل القلب؟', 'How a heart works']) {
      await page.goto(await newLesson({ ...QUICK, lesson: { ...QUICK.lesson, topic } }));
      await page.waitForSelector('html[data-ready]');
    }
    await page.goto(`${url}/lessons`);
    await page.getByRole('heading', { name: 'My lessons' }).waitFor();
    const stops = [];
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => {
        const e = document.activeElement;
        const ring = [getComputedStyle(e), getComputedStyle(e, '::after')].some(({ outlineStyle, outlineWidth }) => outlineStyle === 'solid' && outlineWidth === '3px');
        return [e.getAttribute('aria-label') ?? e.textContent, ring];
      }));
    }
    assert.deepEqual(stops, ['Sign out', 'How a heart works', 'Delete How a heart works', 'كيف يعمل القلب؟', 'Delete كيف يعمل القلب؟', 'What we keep', 'Delete my account'].map((name) => [name, true]));
    const at = await page.locator('li div a').evaluateAll((all) => all.map((e) => {
      const words = document.createRange();
      words.selectNodeContents(e);
      const [row, text] = [e.getBoundingClientRect(), words.getBoundingClientRect()];
      return Math.abs(text.left - row.left) < 1 ? 'left' : Math.abs(text.right - row.right) < 1 ? 'right' : 'neither';
    }));
    assert.deepEqual(at, ['left', 'right']);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await until(() => page.title(), (title) => title === 'كيف يعمل القلب؟', 'the lesson to open');
  } finally {
    await leave();
  }
});
