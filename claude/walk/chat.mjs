// My own lessons inside the project's stand-in chat: what the page sends back to Claude, and how much of it there is.
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { useHost, openHost, opened, press, now, at, until, client } from '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/page-tests/harness.js';
useHost([]);
const BOTH = { message: { text: {} }, updateModelContext: { text: {} } };
const L = '/tmp/claude-0/s/187930985799/scratchpad/whole/claude/logs/head/';
const taught = (f) => JSON.parse(readFileSync(L + f, 'utf8'));
const out = (seen, from) => { for (const m of seen.messages.slice(from.m)) console.log(`>>> MESSAGE TO CLAUDE (${m.length} letters)\n${m}\n<<<`); for (const c of seen.context.slice(from.c)) console.log(`... CONTEXT (${c.length} letters) ${c.slice(0, 1500)}`); from.m = seen.messages.length; from.c = seen.context.length; };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

for (const [name, file, tool, wrong, right] of [['c', '019-teach.json', 'teach', 'About 1 time in 10', 'About 1 time in 100']]) {
  test(`lesson ${name}`, { timeout: 90000 }, async () => {
    const { args, result } = taught(file);
    const { tab, frame, bridge, seen } = await openHost(BOTH);
    const from = { m: 0, c: 0 };
    try {
      await bridge.sendToolInput({ arguments: args });
      await bridge.sendToolResult(result);
      await opened(frame);
      console.log('## opened'); await pause(1200); out(seen, from);
      await tab.screenshot({ path: `shots/chat/${name}-1-opening.png` });
      await press(frame); console.log('## started, at', await at(frame)); await pause(1200); out(seen, from);
      await now(frame).locator('.opt', { hasText: wrong }).first().click(); await press(frame);
      console.log('## a wrong guess'); await pause(1500); out(seen, from);
      await frame.locator('#ask-btn').click(); await pause(400);
      console.log('## Ask offers', JSON.stringify(await now(frame).locator('.ask-list button').allInnerTexts()));
      await tab.screenshot({ path: `shots/chat/${name}-2-ask.png` });
      await now(frame).locator('.ask-list button').first().click(); await pause(1200); out(seen, from);
      await frame.locator('.chip').nth(2).click(); await pause(1200); console.log('## step', await at(frame)); out(seen, from);
      await frame.locator('#ask-btn').click(); await pause(400);
      console.log('## Ask offers', JSON.stringify(await now(frame).locator('.ask-list button').allInnerTexts()));
      await now(frame).locator('.ask-list button').nth(1).click(); await pause(1200); out(seen, from);
      await frame.locator('.chip').last().click(); await pause(800); console.log('## step', await at(frame)); out(seen, from);
      await now(frame).locator('#explain-text').fill('A p-value of 0.03 means there is a 3 percent chance that the plant food does nothing.');
      await now(frame).getByRole('button', { name: 'Send to Claude' }).click(); await pause(1500); console.log('## explained back, with the usual mistake'); out(seen, from);
      await tab.screenshot({ path: `shots/chat/${name}-3-recap.png` });
      console.log('## the page says', JSON.stringify(await now(frame).locator('.inline-acts').innerText()));
      console.log('## errors', JSON.stringify(seen.errors), 'violations', seen.violations.length, 'contexts', seen.context.length, 'letters of context sent in all', seen.context.reduce((a, c) => a + c.length, 0));
    } finally { await tab.close(); }
  });
}

test('the practice set', { timeout: 90000 }, async () => {
  const { args, result } = taught('020-practice.json');
  const { tools } = await client.listTools();
  const page = (await client.readResource({ uri: tools.find((t) => t.name === 'practice')._meta.ui.resourceUri })).contents[0].text;
  const { tab, frame, bridge, seen } = await openHost(BOTH, undefined, { page });
  const from = { m: 0, c: 0 };
  try {
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    console.log('## practice opened', await at(frame)); await pause(1200); out(seen, from);
    await tab.screenshot({ path: 'shots/chat/d-1-opening.png' });
    if (!(await now(frame).locator('.opt').count())) await press(frame);
    console.log('## at', await at(frame));
    const opts = await now(frame).locator('.opt').allInnerTexts(); console.log(JSON.stringify(opts));
    const p = args.problems[0]; const wrong = p.options ? p.options.findIndex((_, i) => i !== p.answer) : -1;
    if (wrong >= 0) { await now(frame).locator('.opt').nth(wrong).click(); await press(frame); await pause(1500); console.log('## a wrong answer'); out(seen, from); }
    await frame.locator('#ask-btn').click(); await pause(400);
    console.log('## Ask offers', JSON.stringify(await now(frame).locator('.ask-list button').allInnerTexts()));
    await now(frame).locator('.ask-list button').first().click(); await pause(1200); out(seen, from);
    await frame.locator('.chip').last().click(); await pause(800); console.log('## step', await at(frame)); out(seen, from);
    console.log('## the recap reads', JSON.stringify(await now(frame).innerText()));
    await tab.screenshot({ path: 'shots/chat/d-2-recap.png' });
    const more = now(frame).getByRole('button', { name: /new problems|more practice/i }); console.log('## buttons', JSON.stringify(await now(frame).locator('button').allInnerTexts()));
    if (await more.count()) { await more.first().click(); await pause(1200); console.log('## asked for more'); out(seen, from); }
    console.log('## errors', JSON.stringify(seen.errors));
  } finally { await tab.close(); }
});
