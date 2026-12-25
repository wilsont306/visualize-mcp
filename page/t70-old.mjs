// Lessons and practice sets as the version people have today (0.5.0) made them, opened on the new page: a chat of last week,
// opened again. Walked to the end; what the page left out, and errors.
import { readFileSync } from 'node:fs';
import { launch, open, log, H, sleep, state, press, shot } from './lib.mjs';
import { walk, audit } from './lib2.mjs';
const OLD = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/page/taught-old.json', 'utf8'));
const browser = await launch();
try {
  for (const [name, t] of Object.entries(OLD)) for (const w of [717, 390]) {
    const host = await open(browser, { width: w, touch: w < 600, motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame, bridge, seen } = host;
    await bridge.sendToolInput({ arguments: t.args }); await bridge.sendToolResult(t.result); await H.opened(frame);
    const first = await state(frame); const told = new Set();
    if (w === 717) await shot(host, `t70-${name}.png`);
    const end = await walk(host, async (what) => { for (const b of await audit(frame)) { const key = b.replace(/\d+/g, '#'); if (!told.has(key)) { told.add(key); log('AUDIT', name, w, what, b); } } }, { most: 9 });
    const c = JSON.parse(seen.context.at(-1).replace(/^[^{]*/, ''));
    log(name, w, 'opened with', first.main, '| walked to', end, '| left out', c.leftOut ?? 'nothing', '| shown as left out', await frame.evaluate(() => [...document.querySelectorAll('.left-out')].map((x) => x.textContent)), '| errors', seen.errors.filter((e) => !/Failed to load|ERR_/.test(e)));
    await host.close();
  }
} finally { await browser.close(); }
