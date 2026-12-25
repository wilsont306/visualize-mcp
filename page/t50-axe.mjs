// axe over every state of the lessons (opened, answered, reviewed, recap), Settings, Contents, Ask's list and the names: node t50-axe.mjs <lessons> <theme> <width>
import { readFileSync } from 'node:fs';
import { launch, open, show, log, press, H, sleep, state, scene, note } from './lib.mjs';
import { walk } from './lib2.mjs';
const AXE = readFileSync('/tmp/claude-0/s/187930985799/scratchpad/audit/access/node_modules/axe-core/axe.min.js', 'utf8');
const [lessons = 'cell,sort,sn2,motor,python-basics,balisong-y2k,photosynthesis-notes,pics', themes = 'light,dark', width = '760'] = process.argv.slice(2);
const browser = await launch();
const all = new Map();
try {
  for (const lesson of lessons.split(',')) for (const theme of themes.split(',')) {
    const W = Number(width);
    const host = await open(browser, { mode: 'fullscreen', view: [W, 900], theme, motion: 'reduce', touch: W < 600, before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame } = host;
    try {
      if (lesson === 'pics') await show(host, 'quicksort', { blocks: [scene('lock'), scene('cone'), note('b')] }); else await show(host, lesson);
      await frame.evaluate(AXE);
      let n = 0;
      const look = async (what) => {
        n++;
        await sleep(60);
        const v = await frame.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, resultTypes: ['violations'] }).then((r) => r.violations.flatMap((x) => x.nodes.map((q) => ({ id: x.id, impact: x.impact, t: q.target.join(' '), h: q.html.slice(0, 140), why: (q.any[0] ?? q.all[0] ?? q.none[0])?.message?.slice(0, 200) })))));
        for (const x of v) { const key = `${x.id} ${x.t.replace(/[\d]+/g, '#').replace(/step-[a-z-]+/g, 'step-*')}`; if (!all.has(key)) { all.set(key, 1); log('AXE', `[${lesson} ${theme} ${what}]`, x.id, x.impact, x.t, x.h, '|', x.why); } }
      };
      await look('opening');
      await frame.locator('#settings-btn').click(); await look('settings'); await frame.locator('#settings-btn').click();
      await press(frame);
      await frame.locator('#ask-btn').click(); await look('ask list'); await frame.locator('#ask-btn').click();
      const names = frame.locator(W < 600 ? '#segs' : '#map-btn'); await names.click(); await look('names'); await names.click();
      const end = await walk(host, async (what) => look(what), { most: 9 });
      log(lesson, theme, 'states', n, 'ended', end);
    } catch (e) { log('STOPPED', lesson, theme, String(e.message).slice(0, 300)); }
    await host.close();
  }
} finally { await browser.close(); }
log('different violations', all.size);
