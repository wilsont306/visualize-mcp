// The whole lesson at once: answers in any order, the recap's button and its rows, the review cards, back to one step at a
// time and again, Start over in it, and the chat's side panel in width.
import { launch, open, show, log, H, sleep, state, shot, TAUGHT } from './lib.mjs';
import { audit, listen, heard } from './lib2.mjs';
const [lesson = 'cell'] = process.argv.slice(2);
const browser = await launch();
const see = (frame) => frame.evaluate(() => ({ whole: document.getElementById('nb').classList.contains('whole'), cards: [...document.querySelectorAll('.step')].filter((s) => s.checkVisibility()).map((s) => s.id.replace('step-', '')).join(' '), here: document.querySelector('#chips [aria-current="step"]')?.dataset.step, y: Math.round(scrollY), focus: `${document.activeElement.localName}#${document.activeElement.id}`, tally: document.querySelector('#step-recap .tally')?.innerText.replace(/\s+/g, ' ').trim(), main: document.querySelector('#step-recap [data-primary] .go-label')?.textContent, marks: [...document.querySelectorAll('#chips .chip')].map((c) => c.getAttribute('aria-description') ?? c.title.split('\n').at(-1)).join(' | ') }));
const view = async (frame, v) => { await frame.locator('#settings-btn').click(); await frame.locator(`#settings input[value="${v}"]`).check({ force: true }); await sleep(80); await frame.locator('#settings-btn').click(); await sleep(500); };
const top = (frame, id) => frame.evaluate((id) => { const r = document.getElementById(id)?.getBoundingClientRect(); return r && [Math.round(r.top), Math.round(r.bottom), innerHeight]; }, id);
try {
  for (const [w, h, touch] of [[1100, 850, false], [390, 780, true]]) {
    const host = await open(browser, { mode: 'fullscreen', view: [w, h], touch, motion: 'reduce', before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, (r) => r.abort()) });
    const { frame, tab, seen } = host;
    await show(host, lesson); await listen(frame);
    log('---', w, 'opened', await see(frame));
    await view(frame, 'whole');
    log('whole', await see(frame), 'audit', await audit(frame));
    // Wrong answers to the first question of each block, from the last block to the first.
    const blocks = TAUGHT[lesson].result.structuredContent.lesson.blocks.filter((b) => ['quiz', 'practice'].includes(b.type));
    for (const b of [...blocks].reverse()) {
      const card = frame.locator(`#step-${b.id}`);
      const opt = card.locator('.opt input:enabled').first();
      if (await opt.count()) { await opt.check({ force: true }); }
      else if (await card.locator('.label-picks select').count()) { for (const s of await card.locator('.label-picks select').all()) await s.selectOption({ index: 1 }); }
      else if (await card.locator('input.answer').count()) await card.locator('input.answer').first().fill('999');
      else if (await card.locator('.order-list .moves button:enabled').count()) await card.locator('.order-list .moves button:enabled').first().click();
      const main = card.locator('[data-primary]:visible').first(); const words = (await main.innerText()).trim();
      if ((await main.getAttribute('aria-disabled')) !== 'true') await main.click();
      await sleep(120);
      log('  ', b.id, words, '->', (await card.locator('.band').first().innerText().catch(() => 'no band')).replace(/\s+/g, ' ').slice(0, 60), 'main', (await card.locator('[data-primary]:visible').first().innerText().catch(() => 'none')).trim(), 'here', (await see(frame)).here);
    }
    log('answered', await see(frame), await heard(frame));
    // To the recap by the rail or Contents, and its main button.
    if (w < 600) { await frame.locator('#segs').click(); await sleep(150); await frame.locator('#map-list [data-step="recap"]').click(); } else await frame.locator('#chips .chip[data-step="recap"]').click();
    await sleep(500); log('recap', await see(frame), 'its place', await top(frame, 'step-recap'));
    await frame.locator('#step-recap [data-primary]').click(); await sleep(600);
    const s1 = await see(frame); log('its button pressed', s1, 'audit', await audit(frame)); await shot(host, `t60-${w}-review.png`);
    const review = frame.locator('.step[id$="-review"]').first();
    log('first review card', await review.getAttribute('id').catch(() => null), await top(frame, await review.getAttribute('id').catch(() => 'none')));
    // One step at a time from here, and back.
    await view(frame, 'steps'); log('one at a time', await see(frame), await state(frame));
    await view(frame, 'whole'); log('whole again', await see(frame), 'open step at', await top(frame, `step-${(await see(frame)).here}`));
    // Start over in the whole lesson.
    await frame.locator('#settings-btn').click(); await frame.locator('#restart button').first().click(); await sleep(60); await frame.getByRole('button', { name: 'Clear and start again' }).click(); await sleep(600);
    log('started over', await see(frame), await audit(frame), await heard(frame));
    log('errors', seen.errors.filter((e) => !/Failed to load|ERR_/.test(e)));
    await host.close(); void tab;
  }
} finally { await browser.close(); }
