// npm run test:host
//
// Shows the lesson inside a stand-in MCP Apps host, as a chat app would: the real server (over stdio) gives the UI
// resource and the teach result, the resource runs in a sandboxed iframe (scripts only, no same origin), and the
// ext-apps AppBridge here in Node is the host on the other end of postMessage. Needs Playwright and its Chromium,
// which are not dependencies of the package: it looks for them locally, then in the global npm folder.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge';

function playwright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const global = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    return createRequire(join(global, 'noop.js'))('playwright');
  }
}
const { chromium } = playwright();

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const HOST = 'https://host.test/';
// A 1×1 PNG, to answer image requests with.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==', 'base64');
const FRAME = 'https://sandbox.test/lesson.html';
// SHOTS=docs/screenshots npm run test:host also saves screenshots of what some tests see there, at twice the pixels.
const SHOTS = process.env.SHOTS;

// The host page: one sandboxed frame. What the frame posts goes to Node; Node's messages go in with postMessage.
const HOST_PAGE = `<!doctype html><html><body style="margin:0">
<iframe id="f" src="${FRAME}" sandbox="allow-scripts" style="display:block;width:760px;height:1600px;border:0"></iframe>
<script>
const f = document.getElementById('f');
window.addEventListener('message', (e) => { if (e.source === f.contentWindow) __toNode(JSON.stringify(e.data)); });
window.__send = (m) => f.contentWindow.postMessage(m, '*');
</script></body></html>`;

let client, tmp, browser, resource, csp;
const results = {};

before(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'learn-host-'));
  client = new Client({ name: 'learn-host-test', version: '0.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), TMPDIR: tmp } }));
  // The page at the address the tools name, as a host reads it.
  const { tools } = await client.listTools();
  const r = await client.readResource({ uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri });
  resource = r.contents[0].text;
  csp = r.contents[0]._meta.ui.csp;
  for (const name of ['quicksort', 'balisong-y2k']) {
    const ex = await load(name);
    const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
    assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
    const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
    assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
    results[name] = { args: { research: saved.structuredContent.research, lesson: ex.lesson }, result: taught };
  }
  browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
});

after(async () => {
  await browser?.close();
  await client?.close();
  await rm(tmp, { recursive: true, force: true });
});

// A CSP header built from what the resource declares, as a host would serve the frame: inline code (the page is one
// file), plus only the declared domains for fetches and media.
function cspHeader() {
  const extra = (list) => (list ?? []).join(' ');
  return [
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${extra(csp.resourceDomains)}`,
    "style-src 'unsafe-inline'",
    `font-src data: ${extra(csp.resourceDomains)}`,
    `img-src data: blob: ${extra(csp.resourceDomains)}`,
    `media-src blob: data: ${extra(csp.resourceDomains)}`,
    `connect-src ${extra(csp.connectDomains)}`,
    "worker-src blob:",
  ].join('; ');
}

// Opens the host with these capabilities and connects the bridge. Returns the tab, the frame and the bridge, plus
// what the page told the host.
async function openHost(capabilities, hostContext = { displayMode: 'inline', availableDisplayModes: ['inline'] }) {
  const tab = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce' });
  const seen = { errors: [], requests: [], context: [], messages: [], links: [], violations: [] };
  tab.on('pageerror', (e) => seen.errors.push(String(e)));
  tab.on('console', (m) => {
    if (m.type() === 'error') seen.errors.push(m.text());
    if (/Content Security Policy/.test(m.text())) seen.violations.push(m.text());
  });
  tab.on('request', (req) => seen.requests.push(req.url()));
  await tab.route(HOST, (route) => route.fulfill({ contentType: 'text/html', body: HOST_PAGE }));
  await tab.route(FRAME, (route) => route.fulfill({ contentType: 'text/html', body: resource, headers: { 'content-security-policy': cspHeader() } }));

  const transport = { async start() {}, async send(m) { await tab.evaluate((msg) => window.__send(msg), m); }, async close() {} };
  await tab.exposeBinding('__toNode', (_src, json) => transport.onmessage?.(JSON.parse(json)));
  const bridge = new AppBridge(null, { name: 'host test', version: '0.0.0' }, capabilities, { hostContext });
  seen.modes = [];
  bridge.onrequestdisplaymode = async ({ mode }) => {
    seen.modes.push(mode);
    return { mode };
  };
  bridge.onupdatemodelcontext = async (p) => {
    seen.context.push(p.content.map((c) => c.text).join(''));
    return {};
  };
  bridge.onmessage = async (p) => {
    seen.messages.push(p.content.map((c) => c.text).join('\n'));
    return {};
  };
  bridge.onopenlink = async (p) => {
    seen.links.push(p.url);
    return {};
  };
  const initialized = new Promise((resolve) => (bridge.oninitialized = resolve));
  await bridge.connect(transport);
  await tab.goto(HOST);
  const quiet = new Promise((_, reject) => setTimeout(() => reject(new Error(`the lesson never finished the MCP Apps handshake: ${seen.errors.concat(seen.violations).join(' | ') || 'no error shown'}`)), 15000));
  await Promise.race([initialized, quiet]);
  const frame = tab.frames().find((f) => f.url() === FRAME);
  return { tab, frame, bridge, seen };
}


const msg = (frame) => frame.evaluate(() => (document.getElementById('msg').hidden ? '' : document.getElementById('msg').textContent));
const until = async (fn, ok, what, ms = 10000) => {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (ok(last)) return last;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`timed out waiting for ${what}; last: ${JSON.stringify(last)}`);
};
// The open step, its one primary button, and the button's label.
const now = (frame) => frame.locator('.step[data-state="now"]');
const primary = (frame) => now(frame).locator('[data-primary]');
const label = async (frame) => (await primary(frame).locator('.go-label').textContent()).trim();
const press = (frame) => primary(frame).click();
const opened = (frame) => until(() => frame.evaluate(() => ({ hidden: document.getElementById('msg').hidden, msg: document.getElementById('msg').textContent })), (s) => s.hidden, 'the lesson to open');
// The page as it sits in the host, down to the end of what it shows, saved when SHOTS names a folder.
async function shoot(tab, frame, name) {
  if (!SHOTS) return;
  // Clicks scroll the host to reach a button; the shot starts at the top of the frame.
  await tab.evaluate(() => scrollTo(0, 0));
  await frame.evaluate(() => scrollTo(0, 0));
  const box = await tab.locator('#f').boundingBox();
  const bottom = await frame.evaluate(() => Math.max(...[...document.querySelectorAll('#nb > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom)));
  await tab.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, clip: { ...box, height: Math.min(box.height, Math.ceil(bottom) + 24) } });
}
const at = (frame) => now(frame).getAttribute('id');

test('the quicksort lesson arrives through the bridge, grows one step at a time, and talks back to the host', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } });
  try {
    assert.equal(await msg(frame), 'Waiting for a lesson…');
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const n = blocks.length;
    await bridge.sendToolInput({ arguments: args });
    await until(() => msg(frame), (m) => /Checking the lesson/.test(m), 'the checking message');

    await bridge.sendToolResult(result);
    await opened(frame);
    const shown = await frame.evaluate(() => ({
      title: document.getElementById('title').textContent,
      steps: [...document.querySelectorAll('#steps > .step')].map((s) => [s.id, s.dataset.state]),
    }));
    assert.equal(shown.title, result.structuredContent.lesson.topic);
    assert.deepEqual(shown.steps, [['step-goal', 'now'], ...blocks.map((b) => [`step-${b.id}`, 'future']), ['step-recap', 'future']], 'the goal first, the rest waiting, the recap last');
    assert.equal(await frame.locator('#count').textContent(), 'Goal');
    assert.equal(await now(frame).locator('[data-primary]').count(), 1, 'one primary in the open cell');

    // It opens on the goal, with the steps folded under it and no step bar yet; a second button goes to the questions.
    assert.equal(await now(frame).locator('.goal-text').textContent(), result.structuredContent.lesson.goal);
    assert.equal(await now(frame).locator('.plan li').count(), n);
    assert.equal(await label(frame), 'Show me step 1');
    assert.ok(await frame.locator('#bar').isHidden(), 'no step bar on the opening card');
    assert.equal(await now(frame).getByRole('button', { name: 'I can already: test me' }).count(), 1);
    await press(frame);
    assert.ok(await frame.locator('#bar').isVisible(), 'the step bar once started');
    assert.equal(await at(frame), `step-${blocks[0].id}`);
    assert.equal(await frame.locator('#count').textContent(), `Step 1 of ${n}`);

    // Continue folds the step to its line and opens the next; Enter does the same.
    await press(frame);
    assert.equal(await at(frame), `step-${blocks[1].id}`);
    assert.equal(await frame.locator(`#step-${blocks[0].id}`).getAttribute('data-state'), 'done');
    assert.match(await frame.locator(`#step-${blocks[0].id} .trail-line`).textContent(), /read/);
    assert.match(await frame.locator('#count').textContent(), new RegExp(`^Step 2 of ${n}`));
    await until(() => seen.context, (c) => c.some((t) => /"step":"2 of/.test(t)), 'the step in the context');
    assert.ok((await now(frame).locator('.bars > *').count()) >= 3, 'the algorithm draws its bars');
    await frame.locator('body').click({ position: { x: 5, y: 5 } });
    await frame.locator('body').press('Enter');
    assert.equal(await at(frame), `step-${blocks[2].id}`, 'Enter pressed Continue');

    // One step shows at a time (Claude clips a view that keeps growing): the steps done are out of sight, and the
    // step bar marks them done.
    assert.ok(await frame.locator(`#step-${blocks[0].id}`).isHidden(), 'only the open step shows');
    assert.match(await frame.locator('.chip').nth(1).getAttribute('aria-label'), /, done$/);

    // The quiz: Check waits for a pick, then the answer reaches the model's context.
    await press(frame);
    assert.equal(await at(frame), 'step-check');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'no Check before a guess');
    assert.equal(await now(frame).locator('.why-off').textContent(), 'Make a prediction first');
    const q = blocks.find((b) => b.type === 'quiz').questions[0];
    // The first check says how sure: Guess, Think so (Enter) or Sure.
    assert.deepEqual(await now(frame).locator('.btn-sure').allTextContents(), ['Not sure', 'Think so↵', 'Sure']);
    await now(frame).locator('.opt').nth(q.answer).click();
    assert.equal(await primary(frame).getAttribute('aria-disabled'), null);
    await press(frame);
    const told = await until(() => seen.context, (c) => c.some((t) => /"type":"quiz"/.test(t)), 'the quiz context update');
    assert.match(told.at(-1), /"right":true/);
    assert.match(told.at(-1), /"sure":"think"/);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    assert.equal(await now(frame).locator('.opt.good .key').textContent(), '✓', 'a tick on the right answer');
    assert.equal(await label(frame), 'Continue');

    // Practice: 15 comparisons for the sorted input, then the second problem in words.
    await press(frame);
    const practice = blocks.find((b) => b.type === 'practice');
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');
    assert.equal(await label(frame), 'Next problem');
    await press(frame);
    await now(frame).locator('.answer').fill(practice.problems[1].accept[0]);
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the second problem marked right');

    // Ask opens the tutor box in this cell; it posts to the chat with where the student is.
    await now(frame).locator('.ask').click();
    assert.ok(await now(frame).locator('#tutor').isVisible(), 'the tutor box opens in the cell');
    assert.match(await frame.locator('#tutor-text').inputValue(), /^About the practice problem/);
    await frame.locator('#tutor-text').fill('Why is a sorted input the worst case here?');
    await frame.locator('#send').click();
    await until(() => seen.messages, (m) => m.length === 1, 'the tutor message');
    assert.match(seen.messages[0], /^Why is a sorted input the worst case here\?/);
    assert.match(seen.messages[0], /Where I am in the lesson/);
    await until(() => frame.locator('#tutor-note').textContent(), (t) => /Sent to the chat/.test(t), 'the sent note');

    // "More problems" posts too.
    await now(frame).getByRole('button', { name: /More problems/ }).click();
    await until(() => seen.messages, (m) => m.length === 2, 'the more-problems message');
    assert.match(seen.messages[1], /practice tool/);

    // Source links go through the host, not a new window.
    const cited = result.structuredContent.brief.sources.find((s) => s.id === practice.sources[0]);
    await now(frame).locator('.cites a').first().click();
    await until(() => seen.links, (l) => l.length === 1, 'the open-link request');
    assert.equal(seen.links[0], cited.url);
    assert.equal(tab.context().pages().length, 1, 'no popup opened');

    // A failed call, then a cancelled one, replace the lesson with a plain screen and tell the host. What the tool
    // said is folded under Details: the model has it already.
    const heading = () => frame.locator('#title').textContent();
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'Lesson refused. Fix these: x.' }] });
    await until(heading, (t) => t === 'The lesson isn’t ready', 'the failure screen');
    assert.match(await msg(frame), /^Claude was told what went wrong/);
    assert.equal(await frame.locator('#msg-detail').textContent(), 'Lesson refused. Fix these: x.');
    assert.ok(await frame.locator('#msg-detail').isHidden(), 'folded');
    assert.equal(await frame.locator('#steps > .step').count(), 0);
    await until(() => seen.context, (c) => c.at(-1) === 'No lesson is shown.', 'the cleared context');
    await bridge.sendToolCancelled({ reason: 'stopped' });
    await until(heading, (t) => t === 'The lesson was stopped', 'the cancelled screen');
    assert.equal(await frame.locator('#msg-detail').textContent(), 'Cancelled: stopped');

    assert.deepEqual(seen.errors, []);
    assert.deepEqual(seen.violations, []);
    assert.deepEqual(seen.requests.filter((u) => u !== HOST && u !== FRAME), [], 'the lesson fetches nothing on its own');
  } finally {
    await tab.close();
  }
});

test('the balisong lesson renders its 3D rig and footage block in the frame under the declared CSP', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } });
  try {
    const { args, result } = results['balisong-y2k'];
    // A goal photo from Wikimedia Commons, as teach sends it. The image host is answered here with a small picture.
    const media = { lesson: { file: 'Balisong trainer.jpg', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Balisong_trainer.jpg/960px-Balisong_trainer.jpg', page: 'https://commons.wikimedia.org/wiki/File:Balisong_trainer.jpg', width: 960, height: 640, author: 'Jane Doe', license: 'CC BY-SA 4.0', alt: 'A closed balisong trainer', caption: 'Start with a trainer' } };
    await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media } });
    await opened(frame);
    assert.ok((await frame.locator('#safety li').count()) > 0, 'the safety box shows');
    // The goal card shows the photo, under the page's declared CSP, with its credit linking to Commons.
    const img = now(frame).locator('figure.photo img');
    await until(() => img.evaluate((i) => i.complete && i.naturalWidth), Boolean, 'the goal photo to load');
    assert.equal(await img.getAttribute('alt'), 'A closed balisong trainer');
    assert.match(await now(frame).locator('figure.photo figcaption').textContent(), /Start with a trainer\s*Photo: Jane Doe, CC BY-SA 4\.0, Wikimedia Commons/);
    await now(frame).locator('figure.photo a').click();
    await until(() => seen.links, (l) => l.includes(media.lesson.page), 'the credit link to go through the host');
    // The rig's cell is made when its step opens; shown, its canvas takes the cell's width.
    while ((await at(frame)) !== 'step-move') await press(frame);
    await until(() => frame.evaluate(() => document.querySelector('#step-move canvas')?.getBoundingClientRect().width ?? 0), (w) => w > 200, 'the rig canvas to size itself');
    const readout = () => frame.locator('#step-move').textContent();
    assert.match(await readout(), /0\.00 s of/);
    // The steps block's last step names a later rig time: clicking it moves the 3D model there, though its cell is folded.
    await press(frame);
    assert.equal(await at(frame), 'step-how');
    await now(frame).locator('.step-list button').last().click();
    await until(readout, (t) => !/0\.00 s of/.test(t), 'the rig to jump to the step');
    await press(frame);
    assert.ok((await now(frame).locator('input[type="file"]').count()) >= 2, 'both clip pickers show');
    assert.deepEqual(seen.errors, []);
    assert.deepEqual(seen.violations, []);
  } finally {
    await tab.close();
  }
});

test('in a host that takes no messages the tutor box offers the text to copy instead', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({});
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await now(frame).locator('.ask').click();
    await frame.locator('#tutor-text').fill('Help?');
    await frame.locator('#send').click();
    await until(() => frame.evaluate(() => !document.getElementById('copy').hidden), Boolean, 'the copy box');
    assert.match(await frame.locator('#copy-text').inputValue(), /^Help\?/);
    assert.deepEqual(seen.messages, []);
    assert.deepEqual(seen.context, [], 'no context updates to a host that does not take them');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a missed question and skipped problems come back one per cell, then the recap sends an explanation to the tutor', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ message: { text: {} }, updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const q = blocks.find((b) => b.type === 'quiz').questions[0];
    const practice = blocks.find((b) => b.type === 'practice');
    const wrong = q.answer === 0 ? 1 : 0;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);

    // Get the quiz wrong twice: "Not quite" with a cross and the reason, a hint, Try again, then the answer.
    while ((await at(frame)) !== 'step-check') await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
    assert.equal(await now(frame).locator('.opt.pick .key').textContent(), '✗', 'a cross on the wrong pick');
    assert.match(await now(frame).locator('.band').textContent(), /again at the end/);
    assert.equal(await label(frame), 'Try again');
    assert.equal(await now(frame).locator('.opt.pick').count(), 1, 'the wrong pick is marked');
    // One button beside Try again: the hint first, then Show answer.
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Need a hint?']);
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    assert.match(await now(frame).locator('.band').textContent(), new RegExp(`^Hint\\s*${q.hint}`));
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Show answer']);
    await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), new RegExp(`The answer is: ${q.options[q.answer]}`));
    assert.equal(await now(frame).locator('.opt.good').count(), 1, 'the answer is marked');
    assert.equal(await label(frame), 'Continue');
    await press(frame);

    // Skip both practice problems: each skip moves straight on, and the last one to the review.
    for (const _ of practice.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.match(await frame.locator('#step-practice .trail-line').textContent(), /2 skipped/);

    // The review: the missed question, then each skipped problem, one per cell.
    const reviews = await frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id).filter((id) => id.endsWith('-review')));
    assert.deepEqual(reviews, ['step-check-0-review', ...practice.problems.map((_, i) => `step-practice-${i}-review`)]);
    assert.equal(await at(frame), 'step-check-0-review');
    assert.match(await frame.locator('#count').textContent(), /^Review 1 of 3/);
    assert.match(await now(frame).locator('.was').textContent(), /^You answered .* before/);
    await now(frame).getByText(q.options[q.answer], { exact: true }).click();
    await press(frame);
    await until(() => seen.context, (c) => c.some((t) => /"type":"review"/.test(t) && /"right":true/.test(t)), 'the review answer in the context');
    await press(frame);
    for (const _ of practice.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();

    // The recap: what happened, then an explanation in the student's own words goes to the chat.
    assert.equal(await at(frame), 'step-recap');
    const text = await now(frame).textContent();
    // ✓ / ✗ / ? counts: the quiz was not quite right, and was fixed in the review.
    assert.match(text, /\D0\s*correct/);
    assert.match(text, /\D1\s*not quite/);
    assert.match(text, /\D1\s*fixed in review/);
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'nothing to send before writing');
    await now(frame).locator('#explain-text').fill('Quicksort picks a pivot and splits the list around it, then sorts each side.');
    await press(frame);
    await until(() => seen.messages, (m) => m.length === 1, 'the explanation sent');
    assert.match(seen.messages[0], /in my own words/);
    assert.match(seen.messages[0], /Quicksort picks a pivot/);
    assert.match(seen.messages[0], /Don't rewrite it for me/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('move freely: the step bar goes anywhere, any question can be skipped, and the settings change the view and the look', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame); // past the opening card, where the step bar shows
    // A chip for the goal, each step and the recap; following the chat by default.
    assert.equal(await frame.locator('.chip').count(), blocks.length + 2);
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), 'light');

    // Straight to the quiz: the steps jumped past show as not started, and open when their line is pressed.
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await frame.locator('.chip').nth(quiz + 1).click();
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    assert.match(await frame.locator(`#step-${blocks[1].id} .trail-line`).textContent(), /not started/);
    await until(() => seen.context, (c) => c.some((t) => new RegExp(`"step":"${quiz + 1} of`).test(t)), 'the jump in the context');

    // A question can be skipped without trying; Back returns, and Alt+Right goes on.
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${blocks[quiz + 1].id}`);
    await frame.locator('#prev').click();
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    await frame.locator('body').press('Alt+ArrowRight');
    assert.equal(await at(frame), `step-${blocks[quiz + 1].id}`);

    // Settings: the whole lesson at once, with nothing to press to move on; then back to one step at a time.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
    assert.equal(await frame.locator('.step[data-state="now"]').count(), blocks.length + 2);
    assert.equal(await frame.locator('.btn-go:visible', { hasText: 'Continue' }).count(), 0);
    await frame.locator('label.seg', { hasText: 'One step at a time' }).click();
    assert.equal(await frame.locator('.step[data-state="now"]').count(), 1);

    // The look: dark, then the chat's own (this host names none, so the system's: light).
    await frame.locator('label.seg', { hasText: 'Dark' }).click();
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await frame.locator('label.seg', { hasText: 'Match the chat' }).click();
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), 'light');

    // Style, paper, text size and font: Bold on yellow by default, and each change shows at once.
    const look = () => frame.evaluate(() => { const d = document.documentElement.dataset; return [d.style, d.paper, d.text, d.font]; });
    // In the chat, Claude's own look; the chosen style (Playful by default) is for fullscreen.
    assert.deepEqual(await look(), ['native', 'chat', 'normal', 'plain']);
    assert.equal(await frame.locator('#style-pick').inputValue(), 'playful');
    const body = () => frame.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.step[data-state="now"] .cell')).fontSize));
    const before = await body();
    await frame.locator('#style-pick').selectOption('clean');
    for (const choice of ['Blue', 'Larger', 'Book']) await frame.locator('label.seg', { hasText: choice }).click();
    assert.deepEqual(await look(), ['native', 'blue', 'larger', 'book'], 'inline keeps Claude\'s look; the rest change at once');
    assert.equal(await frame.locator('#style-pick').inputValue(), 'clean');
    assert.ok(await body() > before * 1.2, 'Larger text is larger');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test("in the chat: the page shows the chat through, takes the chat's colours and font, and offers fullscreen", { timeout: 60000 }, async () => {
  const styles = { variables: { '--color-background-primary': 'rgb(1, 2, 3)', '--color-text-primary': 'rgb(4, 5, 6)', '--font-sans': 'Georgia, serif' } };
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { theme: 'light', styles, displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    const look = () =>
      frame.evaluate(() => {
        const cell = getComputedStyle(document.querySelector('.step[data-state="now"] .cell'));
        return { body: getComputedStyle(document.body).backgroundColor, card: cell.backgroundColor, ink: cell.color, font: cell.fontFamily, colors: document.documentElement.dataset.hostColors };
      });
    // Inline, the page paints nothing behind the cards and wears the chat's own look: its colours and font (which
    // arrive with the host's context, a moment after the lesson may have opened).
    await until(() => frame.evaluate(() => document.documentElement.dataset.hostColors), (v) => v === 'on', "the chat's colours");
    assert.deepEqual(await look(), { body: 'rgba(0, 0, 0, 0)', card: 'rgb(1, 2, 3)', ink: 'rgb(4, 5, 6)', font: 'Georgia, serif', colors: 'on' });
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.style), 'native');
    await press(frame);
    await frame.locator('#settings-btn').click();
    // A mode the chat is not in paints a page of its own, in the page's own colours.
    await frame.locator('label.seg', { hasText: 'Dark' }).click();
    const dark = await look();
    assert.notEqual(dark.body, 'rgba(0, 0, 0, 0)');
    assert.equal(dark.colors, 'off');
    await frame.locator('label.seg', { hasText: 'Match the chat' }).click();
    // Fullscreen is offered and asked for on a click; the button then takes the student back.
    const full = frame.locator('#full-btn');
    assert.ok(await full.isVisible(), 'the fullscreen button shows where the host offers fullscreen');
    await full.click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    assert.equal(seen.modes[0], 'fullscreen');
    assert.equal(await full.getAttribute('aria-label'), 'Back to the chat');
    // Fullscreen shows the chosen style; back in the chat, Claude's look again.
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.style), 'playful');
    await full.click();
    await until(() => seen.modes, (m) => m.length === 2, 'the request to go back');
    assert.equal(seen.modes[1], 'inline');
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.style), 'native');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('how sure: a confident mistake is a surprise, a lucky guess comes back in the review, and the recap counts right when sure', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const q = blocks[quiz].questions[0];
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    const sure = (which) => now(frame).getByRole('button', { name: which, exact: true }).click();
    const toRecap = async () => {
      await frame.locator('.chip').last().click();
      for (let k = 0; k < 5 && (await at(frame)) !== 'step-recap'; k++) {
        if (await now(frame).locator('.btn-sure').first().isVisible()) {
          await now(frame).locator('.opt').nth(q.answer).click();
          await sure('Sure');
        }
        await now(frame).getByRole('button', { name: /Continue|Skip/ }).first().click();
      }
    };

    // Sure, and wrong: a surprise, with why that answer is wrong, then one more try.
    await now(frame).getByRole('button', { name: 'I can already: test me' }).click();
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    const wrong = q.answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await sure('Sure');
    const surprise = await now(frame).locator('.band').textContent();
    assert.match(surprise, /^Not quite, and you were sure/);
    assert.ok(surprise.includes(q.why[wrong]), 'it names the misconception');
    await until(() => seen.context, (c) => c.some((t) => /"sure":"sure"/.test(t) && /"right":false/.test(t)), 'the confident miss in the context');
    await press(frame); // Try again
    await now(frame).locator('.opt').nth(q.answer).click();
    assert.equal(await label(frame), 'Check', 'the second try is a plain Check');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await toRecap();
    assert.match(await now(frame).textContent(), /0\/1\s*right when sure/);
    await until(() => seen.context, (c) => c.some((t) => /"sureButWrong":\["\\"check\\" #1/.test(t)), 'the confident mistake for the tutor');

    // Start over; a right guess says so and comes back in the review.
    await now(frame).getByRole('button', { name: 'Start over' }).click();
    await opened(frame);
    await now(frame).getByRole('button', { name: 'I can already: test me' }).click();
    await now(frame).locator('.opt').nth(q.answer).click();
    await sure('Not sure');
    // Correct but not sure: a question mark, and a reason to write before moving on; then the lesson's reason beside it.
    assert.match(await now(frame).locator('.band').textContent(), /^Correct, but you weren’t sure/);
    assert.equal(await now(frame).locator('.opt.unsure .key').textContent(), '?');
    assert.equal(await label(frame), 'Explain');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'a reason first');
    await now(frame).locator('.band .explain').fill('A sorted array makes the pivot the largest item every time.');
    await press(frame);
    const reason = await now(frame).locator('.band').textContent();
    assert.match(reason, /^Your reason\s*A sorted array makes the pivot/);
    assert.ok(reason.includes(q.because), "the lesson's reason beside it");
    assert.match(reason, /comes back at the end/);
    await until(() => seen.context, (c) => c.some((t) => /"explained":"A sorted array/.test(t)), 'the reason in the context');
    await press(frame); // Continue
    await now(frame).getByRole('button', { name: /Skip/ }).first().click();
    await frame.locator('.chip').last().click();
    const review = frame.locator('.step[data-state="now"]');
    for (let k = 0; k < 3 && !(await at(frame)).endsWith('-review'); k++) await frame.locator('#prev').click();
    assert.match(await review.locator('.was').textContent(), /You guessed this one right before/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// A host may keep an older copy of the page and show it a lesson written for a newer one. These tests give the page
// such lessons directly, as that host would, past the server, which checks every lesson strictly.
const withLesson = (lesson) => ({ ...results.quicksort.result, structuredContent: { ...results.quicksort.result.structuredContent, lesson } });
const stepIds = (frame) => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id));

test('a lesson written for a newer page opens: fields the page does not know are ignored on the lesson, its blocks and its questions', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    Object.assign(lesson, { minutes: 12, voice: { tone: 'coach' } });
    lesson.blocks[0].emphasis = 'key idea';
    const quiz = lesson.blocks.find((b) => b.type === 'quiz');
    Object.assign(quiz.questions[0], { difficulty: 2, media: { kind: 'gif', alt: 'The pivot moving to its place' } });
    lesson.blocks.find((b) => b.type === 'practice').problems[0].steps = ['Count the comparisons on each pass.'];
    await bridge.sendToolInput({ arguments: { research: results.quicksort.args.research, lesson } });
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    assert.deepEqual(await stepIds(frame), ['step-goal', ...lesson.blocks.map((b) => `step-${b.id}`), 'step-recap']);
    assert.equal(await now(frame).locator('.goal-text').textContent(), lesson.goal);
    // The question with new fields asks as before.
    await now(frame).getByRole('button', { name: 'I can already: test me' }).click();
    assert.equal(await at(frame), `step-${quiz.id}`);
    assert.equal(await now(frame).locator('.opt').count(), quiz.questions[0].options.length);
    assert.equal(await frame.locator('.left-out').count(), 0, 'nothing left out');
    await shoot(tab, frame, 'lesson-newer-fields');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a block or a question the page cannot show is left out with a short note where it was, and the rest is shown', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    // Block types and a question kind this page does not know.
    lesson.blocks.splice(2, 0, { type: 'video', id: 'clip', title: 'Watch a pro partition', url: 'https://example.com/partition.mp4', sources: [1] });
    lesson.blocks.push({ type: 'poll', id: 'poll', q: 'How did that go?', sources: [1] });
    const quiz = lesson.blocks.find((b) => b.type === 'quiz');
    quiz.questions.unshift({ kind: 'match', q: 'Match each part to its job.', pairs: [['pivot', 'splits the list']] });
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    const shown = lesson.blocks.filter((b) => b.id !== 'clip' && b.id !== 'poll');
    assert.deepEqual(await stepIds(frame), ['step-goal', ...shown.map((b) => `step-${b.id}`), 'step-recap']);

    // The note sits where the video was: at the top of the step after it.
    for (const b of shown.slice(0, 2)) {
      await press(frame);
      assert.equal(await at(frame), `step-${b.id}`);
      assert.equal(await now(frame).locator('.left-out').count(), 0);
    }
    await press(frame);
    assert.equal(await at(frame), `step-${shown[2].id}`);
    assert.match(await now(frame).locator('.left-out').textContent(), /“Watch a pro partition” couldn’t be shown on this page/);
    await shoot(tab, frame, 'lesson-left-out');

    // The quiz asks the question it can show, and says one was left out.
    await frame.locator('.chip').nth(shown.indexOf(quiz) + 1).click();
    assert.equal(await at(frame), `step-${quiz.id}`);
    assert.match(await now(frame).locator('.left-out').textContent(), /1 question here couldn’t be shown on this page/);
    assert.equal(await now(frame).locator('.opt').count(), quiz.questions[1].options.length);

    // The block left out after the last one is noted on the recap.
    await frame.locator('.chip').last().click();
    assert.equal(await at(frame), 'step-recap');
    assert.match(await now(frame).locator('.left-out').textContent(), /^A part of the lesson couldn’t be shown on this page/);

    // The model hears what was left out and why, so the tutor can teach it in the chat.
    const told = await until(() => seen.context, (c) => c.some((t) => /"leftOut"/.test(t)), 'what was left out, in the context');
    const last = told.findLast((t) => /"leftOut"/.test(t));
    assert.match(last, /blocks\[2\]\.type: must be one of/);
    assert.match(last, /blocks\[4\]\.questions\[0\]\.kind: must be one of/);
    assert.match(last, /blocks\[6\]\.type: must be one of/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a lesson the page cannot show at all gets a plain screen that says what to do; what the page found goes to the model, folded away on the page', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const screen = () =>
      frame.evaluate(() => ({
        heading: document.getElementById('title').textContent,
        shown: document.getElementById('title-block').innerText,
        folded: document.getElementById('msg-more')?.open === false,
        details: document.getElementById('msg-more')?.textContent ?? null,
      }));
    // Nothing in it this page can show.
    const lesson = { topic: 'Quicksort', goal: 'Sort a list with quicksort.', blocks: [{ type: 'video', id: 'clip', url: 'https://example.com/partition.mp4', sources: [1] }, { type: 'hologram', id: 'model', sources: [1] }] };
    await bridge.sendToolResult(withLesson(lesson));
    const s = await until(screen, (x) => x.heading !== 'Lesson', 'a screen in place of the lesson');
    assert.equal(s.heading, 'This lesson can’t be shown');
    assert.match(s.shown, /Ask Claude to make the lesson again/);
    assert.doesNotMatch(s.shown, /blocks\[|must be|does not take/, 'no validator text in view');
    assert.equal(s.folded, true, 'the details are folded');
    assert.match(s.details, /blocks\[0\]\.type: must be one of/);
    await until(() => seen.context, (c) => /blocks\[0\]\.type: must be one of/.test(c.at(-1) ?? ''), 'what the page found, in the context');
    await shoot(tab, frame, 'lesson-cannot-show');

    // A result without the research the lesson was built from gets the same care.
    await bridge.sendToolResult({ content: [{ type: 'text', text: 'Lesson' }], structuredContent: { lesson: results.quicksort.args.lesson } });
    const n = await until(screen, (x) => x.heading !== s.heading, 'the next screen');
    assert.equal(n.heading, 'No lesson to show');
    assert.match(n.shown, /Ask Claude to make the lesson again/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
