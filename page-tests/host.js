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
const FRAME = 'https://sandbox.test/lesson.html';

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
  const r = await client.readResource({ uri: 'ui://learn/lesson.html' });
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
async function openHost(capabilities) {
  const tab = await browser.newPage({ viewport: { width: 800, height: 1000 }, reducedMotion: 'reduce' });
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
  const bridge = new AppBridge(null, { name: 'host test', version: '0.0.0' }, capabilities, { hostContext: { displayMode: 'inline', availableDisplayModes: ['inline'] } });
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

test('the quicksort lesson arrives through the bridge and talks back to the host', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } });
  try {
    assert.equal(await msg(frame), 'Waiting for a lesson…');
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await until(() => msg(frame), (m) => /Checking the lesson/.test(m), 'the checking message');

    await bridge.sendToolResult(result);
    await until(() => frame.evaluate(() => document.getElementById('msg').hidden), Boolean, 'the lesson to open');
    const shown = await frame.evaluate(() => ({
      title: document.getElementById('title').textContent,
      blocks: [...document.querySelectorAll('#blocks > section:not(#step-review):not(#step-recap)')].map((s) => s.className),
      sources: document.querySelectorAll('#sources li').length,
      bars: document.querySelectorAll('.block-algorithm .bars > *').length,
      tutor: !document.getElementById('tutor').hidden,
    }));
    assert.equal(shown.title, result.structuredContent.lesson.topic);
    assert.deepEqual(shown.blocks, result.structuredContent.lesson.blocks.map((b) => `block block-${b.type}`));
    assert.equal(shown.sources, result.structuredContent.brief.sources.length);
    assert.ok(shown.bars >= 3, 'the algorithm draws its bars');
    assert.ok(shown.tutor);

    // It opens one step at a time, and says where the student is.
    const visible = () => frame.evaluate(() => [...document.querySelectorAll('#blocks > section')].filter((s) => !s.hidden).map((s) => s.id));
    const n = result.structuredContent.lesson.blocks.length;
    assert.equal(await frame.locator('#step-count').textContent(), `Step 1 of ${n}`);
    assert.deepEqual(await visible(), [`block-${result.structuredContent.lesson.blocks[0].id}`]);
    await frame.locator('#step-next').click();
    assert.match(await frame.locator('#step-count').textContent(), new RegExp(`^Step 2 of ${n}`));
    assert.deepEqual(await visible(), [`block-${result.structuredContent.lesson.blocks[1].id}`]);
    await until(() => seen.context, (c) => c.some((t) => /"step":"2 of/.test(t)), 'the step in the context');
    await frame.locator('#step-back').click();
    assert.equal(await frame.locator('#step-count').textContent(), `Step 1 of ${n}`);
    // The rest of this test works on the whole lesson at once.
    await frame.locator('#step-mode').click();
    assert.equal((await visible()).length, n);
    await until(() => seen.context, (c) => c.some((t) => /Where the student is/.test(t)), 'the first context update');

    // A quiz answer reaches the model's context.
    const quiz = frame.locator('.block-quiz');
    await quiz.locator('label.choice').first().click();
    await quiz.getByRole('button', { name: 'Check my prediction' }).click();
    const told = await until(() => seen.context, (c) => c.some((t) => /"type":"quiz"/.test(t)), 'the quiz context update');
    assert.match(told.at(-1), /"right":true/);

    // A practice answer: 15 comparisons for the sorted input.
    const practice = frame.locator('.block-practice');
    await practice.locator('input[type="text"], input[type="number"], input:not([type])').first().fill('15');
    await practice.getByRole('button', { name: 'Check' }).first().click();
    await until(() => practice.locator('.right').count(), (n) => n > 0, 'practice marked right');

    // The tutor box posts to the chat with where the student is.
    await frame.locator('#tutor summary').click();
    await frame.locator('#tutor-text').fill('Why is a sorted input the worst case here?');
    await frame.locator('#send').click();
    await until(() => seen.messages, (m) => m.length === 1, 'the tutor message');
    assert.match(seen.messages[0], /^Why is a sorted input the worst case here\?/);
    assert.match(seen.messages[0], /Where I am in the lesson/);
    await until(() => frame.locator('#tutor-note').textContent(), (t) => /Sent to the chat/.test(t), 'the sent note');

    // "More problems" posts too.
    await practice.getByRole('button', { name: /More problems/ }).click();
    await until(() => seen.messages, (m) => m.length === 2, 'the more-problems message');
    assert.match(seen.messages[1], /practice tool/);

    // Source links go through the host, not a new window.
    const first = result.structuredContent.brief.sources[0];
    await frame.locator('#sources a').first().click();
    await until(() => seen.links, (l) => l.length === 1, 'the open-link request');
    assert.equal(seen.links[0], first.url);
    assert.equal(tab.context().pages().length, 1, 'no popup opened');

    // A failed call, then a cancelled one, replace the lesson with a message and tell the host.
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'Lesson refused. Fix these: x.' }] });
    await until(() => msg(frame), (m) => /The tool call failed: Lesson refused/.test(m), 'the failure message');
    assert.equal(await frame.locator('#blocks > section').count(), 0);
    await until(() => seen.context, (c) => c.at(-1) === 'No lesson is shown.', 'the cleared context');
    await bridge.sendToolCancelled({ reason: 'stopped' });
    await until(() => msg(frame), (m) => /cancelled \(stopped\)/.test(m), 'the cancelled message');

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
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await until(() => frame.evaluate(() => document.getElementById('msg').hidden), Boolean, 'the lesson to open');
    // In step mode the rig is hidden until its step; shown, its canvas takes the page's width.
    const blocks = result.structuredContent.lesson.blocks;
    for (let k = 0; k < blocks.findIndex((b) => b.type === 'rig'); k++) await frame.locator('#step-next').click();
    await until(() => frame.evaluate(() => document.querySelector('.block-rig canvas')?.getBoundingClientRect().width ?? 0), (w) => w > 200, 'the rig canvas to size itself');
    await frame.locator('#step-mode').click();
    const shown = await frame.evaluate(() => ({
      safety: document.querySelectorAll('#safety li').length,
      canvas: !!document.querySelector('.block-rig canvas'),
      footage: document.querySelectorAll('.block-footage input[type="file"]').length,
    }));
    assert.ok(shown.safety > 0, 'the safety box shows');
    assert.ok(shown.canvas, 'the rig has a WebGL canvas');
    assert.ok(shown.footage >= 2, 'both clip pickers show');
    // The last step names a later rig time: clicking it moves the 3D model there.
    const readout = () => frame.locator('.block-rig').innerText();
    assert.match(await readout(), /0\.00 s of/);
    await frame.locator('.block-steps li button').last().click();
    await until(readout, (t) => !/0\.00 s of/.test(t), 'the rig to jump to the step');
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
    await until(() => frame.evaluate(() => document.getElementById('msg').hidden), Boolean, 'the lesson to open');
    await frame.locator('#tutor summary').click();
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

test('step by step: a missed question comes back in the review, and the recap sends an explanation to the tutor', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ message: { text: {} }, updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await until(() => frame.evaluate(() => document.getElementById('msg').hidden), Boolean, 'the lesson to open');
    const next = () => frame.locator('#step-next').click();

    // Walk to the quiz and get its question wrong.
    for (let k = 0; k < blocks.findIndex((b) => b.type === 'quiz'); k++) await next();
    const quiz = frame.locator('section.block-quiz');
    const q = blocks.find((b) => b.type === 'quiz').questions[0];
    await quiz.locator('label.choice').nth(q.answer === 0 ? 1 : 0).click();
    await quiz.getByRole('button', { name: /Check/ }).click();
    await until(() => quiz.locator('.wrong').count(), (c) => c > 0, 'the quiz marked wrong');

    // On to the end: the last step offers the review, which asks the missed question (and the skipped practice) again.
    for (let k = blocks.findIndex((b) => b.type === 'quiz'); k < blocks.length - 1; k++) await next();
    assert.equal(await frame.locator('#step-next .label-text').textContent(), 'Review what you missed');
    await next();
    assert.equal(await frame.locator('#step-count').textContent(), 'Review');
    const review = frame.locator('#step-review');
    assert.ok(await review.isVisible());
    const practice = blocks.find((b) => b.type === 'practice');
    assert.equal(await review.locator('.question').count(), 1 + practice.problems.length, 'the missed question and every skipped problem');
    await review.locator('fieldset label.choice').nth(q.answer).click();
    await review.locator('fieldset').getByRole('button', { name: /Check/ }).click();
    await until(() => seen.context, (c) => c.some((t) => /"type":"review"/.test(t) && /"right":true/.test(t)), 'the review answer in the context');

    // The recap: scores, then an explanation in the student's own words goes to the chat.
    assert.equal(await frame.locator('#step-next .label-text').textContent(), 'Finish');
    await next();
    const recap = frame.locator('#step-recap');
    const text = await recap.textContent();
    assert.match(text, /Questions: 0 of \d+ right first time/);
    assert.match(text, /In the review: 1 of 1 right/);
    await recap.locator('#explain-text').fill('Quicksort picks a pivot and splits the list around it, then sorts each side.');
    await recap.getByRole('button', { name: 'Check my explanation' }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the explanation sent');
    assert.match(seen.messages[0], /in my own words/);
    assert.match(seen.messages[0], /Quicksort picks a pivot/);
    assert.match(seen.messages[0], /Don't rewrite it for me/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
