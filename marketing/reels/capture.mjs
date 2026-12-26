// Teaches each lesson through the real server, then films the real lesson page as numbered frames for the reels.
import { mkdir, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';

const { chromium } = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright');
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const OUT = here('./build/shots/');
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const client = new Client({ name: 'reels', version: '0.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [here('../../src/server.js')], env: getDefaultEnvironment() }));
async function teach(file) {
  const ex = JSON.parse(await readFile(here(file), 'utf8'));
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  if (saved.isError) throw new Error(saved.content[0].text);
  const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
  if (taught.isError) throw new Error(taught.content[0].text);
  const m = JSON.stringify(taught).match(/(\/[^"\\\s]*lesson-[\w-]+\.html)/);
  if (!m) throw new Error('no lesson file: ' + JSON.stringify(taught.content).slice(0, 400));
  return m[1];
}
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(file) {
  const page = await browser.newPage({ viewport: { width: 460, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(await teach(file)).href);
  await page.waitForTimeout(1200);
  return page;
}
const now = (p) => p.locator('.step[data-state="now"]');
const shot = (p, name) => p.screenshot({ path: `${OUT}${name}.png` });

// A shot of the open card from its top edge down to the bottom of the given part of it.
async function crop(page, to, name) {
  const card = await now(page).boundingBox();
  const end = await now(page).locator(to).first().boundingBox();
  await page.screenshot({ path: `${OUT}${name}.png`, clip: { x: card.x, y: card.y, width: card.width, height: end.y + end.height - card.y + 10 } });
}
const primary = (p) => now(p).locator('[data-primary]').first();
const pad = (n) => String(n).padStart(3, '0');

async function algorithm() {
  const p = await open('../../docs/examples/quicksort.json');
  for (let i = 0; i < 2; i++) { await primary(p).click(); await p.waitForTimeout(400); }
  await p.addStyleTag({ content: '*{transition:none!important;animation:none!important} .algo-key{visibility:hidden;height:26px;overflow:hidden;margin:0!important} .algo-note{margin-top:30px!important}' });
  for (let i = 0; i <= 37; i++) {
    await crop(p, '.algo-note', `algo-${pad(i)}`);
    if (i < 37) await now(p).getByRole('button', { name: 'Next move' }).click();
  }
}
async function kickflip() {
  const p = await open('./kickflip.json');
  for (let i = 0; i < 2; i++) { await primary(p).click(); await p.waitForTimeout(400); }
  await p.addStyleTag({ content: '.rig-key,.rig-acts{display:none!important}' });
  const scrub = now(p).locator('input[type=range]');
  for (let i = 0; i <= 60; i++) {
    await scrub.evaluate((x, f) => { x.value = String(Number(x.min || 0) + (Number(x.max) - Number(x.min || 0)) * f); x.dispatchEvent(new Event('input', { bubbles: true })); }, i / 60);
    await p.waitForTimeout(40);
    await crop(p, '.rig-scrub', `rig-${pad(i)}`);
  }
  await primary(p).click(); await p.waitForTimeout(400);
  for (let i = 0; i < 2; i++) { await primary(p).click(); await p.waitForTimeout(2500); }
  await p.addStyleTag({ content: 'header,nav,.bar-steps,.topbar{visibility:hidden!important}' });
  await p.setViewportSize({ width: 460, height: 1400 }); await p.waitForTimeout(400);
  await crop(p, '.step-list', 'steps');
  while (!(await now(p).getAttribute('id')).includes('check')) {
    const skip = now(p).getByRole('button', { name: 'Skip', exact: true });
    if (await skip.isVisible().catch(() => false)) await skip.click(); else await primary(p).click();
    await p.waitForTimeout(500);
  }
  await crop(p, 'label >> nth=-1', 'quiz-0');
  await now(p).getByText('Down, hard').click(); await p.waitForTimeout(300);
  await crop(p, 'label >> nth=-1', 'quiz-1');
  await now(p).getByRole('button', { name: /^Think so/ }).click(); await p.waitForTimeout(700);
  await crop(p, '[data-primary]', 'quiz-2');
}
try { await Promise.all([algorithm(), kickflip()]); } finally { await browser.close(); await client.close(); }
