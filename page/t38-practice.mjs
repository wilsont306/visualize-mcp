// The practice page: a set of problems from the practice tool, walked with wrong answers and then right ones, inline.
import { launch, open, log, press, H, sleep, state, shot, W } from './lib.mjs';
import { audit, walk, listen, heard } from './lib2.mjs';
import { readFileSync, existsSync } from 'node:fs';
const set = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/page/practiced.json', 'utf8'));
const browser = await launch();
try {
  for (const [w, touch] of [[717, false], [390, true]]) {
    const host = await open(browser, { width: w, cap: 640, touch, page: 'practice', modes: ['inline', 'fullscreen'] });
    const { frame, bridge, seen } = host;
    await bridge.sendToolInput({ arguments: set.args });
    await bridge.sendToolResult(set.result);
    await H.opened(frame); await listen(frame);
    log('---', w, 'opened', await state(frame), await audit(frame), 'expand there?', await frame.locator('#full-btn').isVisible());
    await shot(host, `t38-${w}-open.png`);
    const told = new Set();
    const end = await walk(host, async (what, s) => { for (const b of await audit(frame)) if (!told.has(b)) { told.add(b); log('AUDIT', w, what, b); } log('  ', what, '| main', s.main, s.off === 'true' ? '(off)' : '', '| beside', s.sec.join(', '), '| band', s.band?.slice(0, 80) ?? '', '|', await heard(frame)); }, { most: 10 });
    log('end', end, await state(frame), 'chat was told', seen.context.length, 'last', seen.context.at(-1)?.slice(0, 500), 'errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
    await shot(host, `t38-${w}-end.png`);
    await host.close();
  }
} finally { await browser.close(); }
