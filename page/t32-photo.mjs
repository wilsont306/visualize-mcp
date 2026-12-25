// Photos that never answer, and that fail: on the opening card, on a photo step, on a question about a photo.
import { launch, open, show, log, press, H, sleep, state, goTo, shot, TAUGHT } from './lib.mjs';
import { audit } from './lib2.mjs';
const browser = await launch();
const pics = (frame) => frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] figure.photo, .step[data-state="now"] .small-note')].map((f) => ({ c: f.className, h: Math.round(f.getBoundingClientRect().height), hidden: !f.checkVisibility(), t: f.innerText.replace(/\s+/g, ' ').slice(0, 90) })));
try {
  for (const lesson of Object.keys(TAUGHT)) {
    const { structuredContent: c } = TAUGHT[lesson].result;
    log(lesson, 'photos at', Object.keys(c.media ?? {}).join(' '), 'questions with a photo', JSON.stringify(c.lesson.blocks.flatMap((b) => [...(b.questions ?? []), ...(b.problems ?? [])].map((q, i) => q.image && `${b.id}:${i}`).filter(Boolean))));
  }
  for (const how of ['never', 'fail']) for (const lesson of ['balisong-y2k', 'photosynthesis-notes', 'cell']) {
    const c = TAUGHT[lesson].result.structuredContent;
    const host = await open(browser, { width: 717, cap: 700, before: (tab) => tab.route(/wikimedia\.org|images\.|photos\./, (r) => (how === 'fail' ? r.abort() : undefined)) });
    const { frame, seen } = host;
    await show(host, lesson); await sleep(400);
    log('---', how, lesson, 'opening', await pics(frame), 'audit', await audit(frame));
    await shot(host, `t32-${how}-${lesson}.png`);
    await press(frame);
    for (let k = 0; k < c.lesson.blocks.length; k++) {
      const p = await pics(frame); const s = await state(frame);
      if (p.length) log('  ', s.step, 'main', s.main, p, await audit(frame));
      await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); await sleep(200);
    }
    log('  errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
    await host.close();
  }
} finally { await browser.close(); }
