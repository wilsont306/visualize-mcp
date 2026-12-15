// A cached headless Chromium driven over the DevTools protocol on a pipe, for the screenshots and the page tests:
// neither needs anything installed. The browser is the one Playwright caches; CHROME_PATH overrides.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';

export const NO_BROWSER =
  'No headless Chromium found. It is the one Playwright caches (in ~/Library/Caches/ms-playwright on a Mac,\n' +
  '~/.cache/ms-playwright on Linux). Install it with "npx playwright install chromium-headless-shell", or set\n' +
  'CHROME_PATH to a Chrome or Chromium executable.';

// Where each browser build keeps its executable, newest layouts first.
const EXECUTABLES = [
  'chrome-headless-shell-mac-arm64/chrome-headless-shell',
  'chrome-headless-shell-mac-x64/chrome-headless-shell',
  'chrome-headless-shell-linux64/chrome-headless-shell',
  'chrome-headless-shell-win64/chrome-headless-shell.exe',
  'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
  'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
  'chrome-linux/chrome',
  'chrome-win/chrome.exe',
];

// The newest headless shell in Playwright's cache, else the newest full Chromium. CHROME_PATH overrides.
export function findBrowser() {
  if (process.env.CHROME_PATH) return existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : null;
  const caches = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), 'Library', 'Caches', 'ms-playwright'),
    join(homedir(), '.cache', 'ms-playwright'),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'ms-playwright'),
  ].filter((dir) => dir && existsSync(dir));
  for (const prefix of ['chromium_headless_shell-', 'chromium-']) {
    for (const cache of caches) {
      const builds = readdirSync(cache)
        .filter((name) => name.startsWith(prefix))
        .sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)));
      for (const build of builds) {
        for (const exe of EXECUTABLES) {
          const path = join(cache, build, exe);
          if (existsSync(path)) return path;
        }
      }
    }
  }
  return null;
}

// The DevTools protocol over --remote-debugging-pipe: JSON messages ending in a NUL byte, written to the
// browser's fd 3 and read from its fd 4.
function connect(browser) {
  const writer = browser.stdio[3];
  const reader = browser.stdio[4];
  const decoder = new StringDecoder('utf8');
  const pending = new Map();
  const listeners = new Set();
  let buffer = '';
  let next = 0;
  reader.on('data', (chunk) => {
    buffer += decoder.write(chunk);
    for (let end = buffer.indexOf('\0'); end >= 0; end = buffer.indexOf('\0')) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      const call = pending.get(message.id);
      if (call) {
        pending.delete(message.id);
        if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
        else call.resolve(message.result);
      } else {
        for (const listener of listeners) listener(message);
      }
    }
  });
  browser.on('exit', () => {
    for (const call of pending.values()) call.reject(new Error(`${call.method}: the browser closed`));
    pending.clear();
  });
  return {
    send(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const id = ++next;
        pending.set(id, { method, resolve, reject });
        writer.write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
      });
    },
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// Starts the browser with software WebGL, so every machine draws the same pictures. Resolves to null when there is
// no browser, else to { cdp, work (a scratch folder, removed on close), log(), close() }.
export async function launch() {
  const executable = findBrowser();
  if (!executable) return null;
  const work = await mkdtemp(join(tmpdir(), 'scene-browser-'));
  const browser = spawn(
    executable,
    [
      '--headless',
      '--remote-debugging-pipe',
      `--user-data-dir=${join(work, 'profile')}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--mute-audio',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] },
  );
  let log = '';
  browser.stderr.on('data', (chunk) => {
    log = (log + chunk).slice(-2000);
  });
  try {
    await new Promise((resolve, reject) => {
      browser.once('spawn', resolve);
      browser.once('error', reject);
    });
  } catch (error) {
    await rm(work, { recursive: true, force: true });
    throw new Error(`The browser did not start: ${error.message}`);
  }
  const cdp = connect(browser);
  return {
    cdp,
    work,
    log: () => log,
    async close() {
      await cdp.send('Browser.close').catch(() => {});
      if (browser.exitCode === null && browser.signalCode === null) {
        const gone = new Promise((resolve) => browser.once('exit', resolve));
        browser.kill();
        await gone;
      }
      await rm(work, { recursive: true, force: true });
    },
  };
}

// Resolves true once the page has drawn its scene and loaded its font, false after waitMs.
export const readyScript = (waitMs) => `new Promise((resolve) => {
  const start = performance.now();
  const check = () => {
    if (document.documentElement.dataset.ready === 'true') document.fonts.ready.then(() => resolve(true));
    else if (performance.now() - start > ${waitMs}) resolve(false);
    else requestAnimationFrame(check);
  };
  check();
})`;

export const TWO_FRAMES = 'new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))';

// A new tab. problems collects what should never happen on the page: uncaught errors, console errors and network
// requests that leave the file. on(listener) hears every protocol event of the tab.
export async function openTab(cdp) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  const problems = [];
  const listeners = new Set();
  const stop = cdp.listen((message) => {
    if (message.sessionId !== sessionId) return;
    const { method, params } = message;
    if (method === 'Runtime.exceptionThrown') problems.push(`error: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
    else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') problems.push(`console error: ${params.args.map((a) => a.value ?? a.description).join(' ')}`);
    else if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push(`console error: ${params.entry.text}`);
    else if (method === 'Network.requestWillBeSent' && !/^(file|data|blob|about):/.test(params.request.url)) problems.push(`network request: ${params.request.url}`);
    for (const listener of listeners) listener(message);
  });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`);
  const on = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    send,
    problems,
    on,
    // Runs expression (awaiting a promise) in the page, or in the execution context contextId, and returns its value.
    // userGesture: run it as a user's click would, which a sandboxed frame needs before it may move the focus.
    async evaluate(expression, contextId, { userGesture = false } = {}) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture, ...(contextId ? { contextId } : {}) });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    },
    async navigate(url) {
      let off;
      const loaded = new Promise((resolve) => {
        off = on(({ method }) => method === 'Page.loadEventFired' && resolve());
      });
      await send('Page.navigate', { url });
      await loaded;
      off();
    },
    async close() {
      stop();
      await cdp.send('Target.closeTarget', { targetId });
    },
  };
}
