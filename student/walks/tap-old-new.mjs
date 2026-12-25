// The same quiz in the version people have (0.5.0) and in this one, on a phone: a wrong answer, then Check tapped twice.
// Is the "why" still there? PAGE_HTML=… node walks/tap-old-new.mjs <old|new> <width> <height>
import { open, stop, lessons } from '../drive.mjs';
const [which = 'new', w = '390', h = '700'] = process.argv.slice(2);
const kept = lessons(which === 'old' ? 'old-python' : 'python');
const quiz = kept.result.structuredContent.lesson.blocks.filter((b) => b.type === 'quiz');
const lesson = { ...kept, lesson: { ...kept.result.structuredContent.lesson, blocks: quiz } };
const S = await open({ lesson, width: +w, height: +h, mode: 'full', out: `tap-${which}-${w}x${h}` });
const { card, tab } = S;
const text = async () => (await card.innerText()).replace(/\s+/g, ' ');
try {
  await S.snap('opening');
  await S.go(); await S.snap('question');
  for (let q = 0; q < 4; q++) {
    // the first wrong option of each question
    const opts = card.locator('.opt:visible'); const n = await opts.count(); const right = quiz[0].questions[q].answer;
    const say = await opts.allInnerTexts();
    const wrong = say.findIndex((t) => !t.replace(/\s+/g, ' ').includes(quiz[0].questions[q].options[right]));
    await opts.nth(wrong).click(); await S.rest();
    await S.main.scrollIntoViewIfNeeded(); await S.rest();
    const b = await S.main.boundingBox(); const x = b.x + b.width * 0.62, y = b.y + b.height / 2;
    await tab.touchscreen.tap(x, y); await tab.waitForTimeout(120); await tab.touchscreen.tap(x, y); await S.rest(); await tab.waitForTimeout(300); await S.rest();
    const t = await text(); const b2 = await S.main.boundingBox();
    console.log(`question ${q + 1} of ${n} options, ${which}: the reason ${/Not quite/.test(t) ? 'is there' : 'IS GONE'}; main was at ${Math.round(b.y)}, now "${await S.label()}" at ${Math.round(b2.y)}`);
    await S.snap(`question ${q + 1} after two taps`);
    // on to the next question: show the answer
    for (let k = 0; k < 6 && !/^(Next question|Continue)/.test(await S.label()); k++) {
      const help = card.getByRole('button', { name: /^(Show answer|Need a hint\?|Skip)$/ });
      if (await help.count()) { await help.first().click(); await S.rest(); }
      if (/^Check/.test(await S.label())) { const o2 = card.locator('.opt:visible'); await o2.nth(wrong).click().catch(() => {}); await S.rest(); await S.main.click({ force: true }).catch(() => {}); await S.rest(); }
    }
    if (q < 3) { await S.go(); }
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 400), await S.label().catch(() => '')); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
