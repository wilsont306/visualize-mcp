import { launch, open, show, state, log, press, H, sleep, goTo, TAUGHT } from './lib.mjs';
const only = process.argv.slice(2);
const want = (k) => !only.length || only.includes(k);
const browser = await launch();
const keyOn = async (frame) => { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); };
try {
  if (want('H3')) { // the test path after a look at a teaching step
    const host = await open(browser, { width: 717 }); const { frame } = host;
    await show(host, 'python-basics');
    await H.now(frame).getByRole('button', { name: 'Test me first' }).click();
    log('H3 test me:', (await state(frame)).step);
    await H.toStep(frame, 1);
    log('  by the rail to', (await state(frame)).step, 'next line', await H.nextLine(frame));
    await press(frame);
    log('  Continue ->', (await state(frame)).step);
    await host.close();
  }
  if (want('H4')) { // Just check, on a question in play
    const host = await open(browser, { width: 717 }); const { frame } = host;
    await show(host, 'cell');
    await press(frame);
    const card = H.now(frame);
    await card.locator('.opt').first().click();
    log('H4 before: sure row', await card.locator('.sure').isVisible());
    await frame.locator('#settings-btn').click();
    await frame.locator('#settings').getByRole('radio', { name: 'Just check' }).check({ force: true });
    await frame.locator('#settings-done').click();
    log('  after Just check: sure row', await card.locator('.sure').isVisible(), await state(frame));
    await press(frame);
    log('  checked', await state(frame));
    await H.toStep(frame, 3);
    await H.now(frame).locator('.opt').first().click().catch(() => {});
    log('  on step 3:', (await state(frame)).step, 'sure row', await H.now(frame).locator('.sure').isVisible());
    await host.close();
  }
  if (want('H9')) { // a second result for the same call, and an error after a lesson
    const host = await open(browser, { width: 717 }); const { frame, bridge } = host;
    await show(host, 'cell');
    await press(frame);
    await H.now(frame).locator('.opt').first().click();
    await press(frame);
    log('H9 answered', (await state(frame)).band);
    const t = TAUGHT.cell;
    await bridge.sendToolResult(t.result);
    await sleep(800);
    log('  the same result again ->', (await state(frame)).step, 'answers kept?', await frame.evaluate(() => document.querySelectorAll('#chips .disc').length));
    await press(frame);
    await bridge.sendToolCancelled?.({ reason: 'stopped' });
    await sleep(800);
    log('  cancelled after a lesson ->', await H.msg(frame), await state(frame));
    await host.close();
  }
  if (want('H7')) { // Skip in the whole lesson
    const host = await open(browser, { view: [1100, 900], mode: 'fullscreen' }); const { frame } = host;
    await show(host, 'python-basics');
    await press(frame);
    await frame.locator('#settings-btn').click();
    await frame.locator('#settings').getByRole('radio', { name: 'Whole lesson' }).check({ force: true });
    await frame.locator('#settings-btn').click();
    await sleep(500);
    for (const id of ['cards', 'predict-list', 'squares', 'practice', 'check']) {
      const step = frame.locator(`#step-${id}`);
      await step.scrollIntoViewIfNeeded();
      const read = () => step.evaluate((s) => ({ foot: [...s.querySelectorAll('.acts button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()), out: s.querySelector('.band')?.innerText.slice(0, 80), said: document.getElementById('announce').textContent, focus: document.activeElement?.className, top: Math.round(s.getBoundingClientRect().top) }));
      const a = await read();
      const skip = step.locator('.acts .sec button').filter({ hasText: /skip/i });
      if (!(await skip.count())) { log('H7', id, 'no skip', a); continue; }
      await skip.first().click();
      await sleep(400);
      log('H7', id, a, '->', await read());
    }
    log('H7 marks', await frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].map((c) => c.getAttribute('aria-label'))));
    await host.close();
  }
} finally { await browser.close(); }
