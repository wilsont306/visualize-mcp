// A lesson in a right-to-left script: every step of three lessons, looked at in a chat of 717px and on a phone, answered or shown.
import { launch, open, show, log, H, sleep, scene, TAUGHT, press, shot, state } from './lib.mjs';
import { arabicLesson, arabic } from './arabic.mjs';
import { mkdirSync } from 'node:fs';
mkdirSync('rtl', { recursive: true });
const browser = await launch();
const lessons = {
  knife: ['balisong-y2k', arabicLesson(TAUGHT['balisong-y2k'].result.structuredContent.lesson)],
  mix: ['quicksort', arabicLesson({ ...TAUGHT.quicksort.result.structuredContent.lesson, blocks: [scene('cone'), scene('plant-cell'), scene('speaker'), ...TAUGHT.quicksort.result.structuredContent.lesson.blocks] })],
  python: ['python-basics', arabicLesson(TAUGHT['python-basics'].result.structuredContent.lesson)],
};
try {
  for (const [name, [base, lesson]] of Object.entries(lessons)) for (const [size, setup] of [['chat', { width: 717 }], ['phone', { width: 390, view: [390, 900], touch: true }]]) {
    const host = await open(browser, { ...setup, motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis/, (r) => r.abort()) });
    const { frame, tab, seen } = host;
    await show(host, base, lesson);
    const pic = async (what) => { await H.steady(frame).catch(() => {}); await tab.locator('#f').screenshot({ path: `rtl/${name}-${size}-${what}.png` }).catch((e) => log('no picture', what, String(e.message).slice(0, 80))); };
    await pic('00-goal'); await press(frame);
    for (let k = 1; k < 14; k++) {
      const id = await H.at(frame);
      const card = H.now(frame);
      await sleep(200);
      if (await card.locator('.scene').count()) { await sleep(500); await pic(`${k}-${id}-asked`); await card.getByRole('button', { name: 'Show me' }).click(); await sleep(900); }
      if (id === 'step-how') { await card.locator('.step-list > li > button').last().click(); await sleep(200); }
      await pic(`${k}-${id}`);
      if (id === 'step-recap') break;
      await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight');
    }
    log(name, size, 'errors', seen.errors.filter((e) => !/Failed to load/.test(e)), 'left out', await frame.evaluate(() => [...document.querySelectorAll('.left-out')].map((x) => x.textContent)));
    await host.close();
  }
} finally { await browser.close(); }
