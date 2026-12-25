// Real Python (the local copy) that comes late, as on a slow line: what the student meets who goes on, or starts over, meanwhile.
import { launch, open, show, log, press, H, sleep, state, goTo, shot } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
const browser = await launch();
const slow = () => { let go; const wait = new Promise((r) => (go = r)); return { go, before: async (tab) => { await H.servePython(tab); await tab.context().route(/pyodide\.mjs/, async (route) => { await wait; await route.fallback(); }); } }; };
const marks = (frame) => frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].map((c) => c.getAttribute('aria-label')));
const card = (frame, id) => frame.evaluate((id) => { const s = document.getElementById(`step-${id}`); return { status: s?.querySelector('.status')?.textContent, band: s?.querySelector('.band')?.textContent.slice(0, 80), main: s?.querySelector('[data-primary] .go-label')?.textContent, busy: s?.querySelector('[data-primary]')?.getAttribute('aria-busy') }; }, id);
try {
  { // on to another step
    const s = slow(); const host = await open(browser, { width: 760, before: s.before }); const { frame, tab, seen } = host;
    await show(host, 'python-basics'); await listen(frame); await press(frame); await goTo(frame, 'predict-list');
    await H.now(frame).locator('textarea.code-guess').fill('6'); await press(frame); await sleep(300);
    log('1. Run to check, Python still loading', await card(frame, 'predict-list'));
    await goTo(frame, 'practice'); const box = H.now(frame).locator('input.answer'); await box.click(); await tab.keyboard.type('1'); await heard(frame);
    const y = await frame.evaluate(() => scrollY); s.go();
    await H.until(() => card(frame, 'predict-list'), (c) => c.busy === null, 'Python to answer', 30000);
    await sleep(500); await tab.keyboard.type('2');
    log('   Python came while the student types on the practice:', { box: await box.inputValue(), focus: (await state(frame)).focus, scrolled: (await frame.evaluate(() => scrollY)) - y, step: (await state(frame)).step }, 'heard', await heard(frame));
    log('   the code card', await card(frame, 'predict-list'), 'marks', await marks(frame), 'errors', seen.errors);
    await host.close();
  }
  { // Start over
    const s = slow(); const host = await open(browser, { width: 760, before: s.before }); const { frame, seen } = host;
    await show(host, 'python-basics'); await listen(frame); await press(frame); await goTo(frame, 'predict-list');
    await H.now(frame).locator('textarea.code-guess').fill('99'); await press(frame); await sleep(300);
    await frame.locator('#settings-btn').click(); await frame.getByRole('button', { name: 'Start over' }).click(); await frame.getByRole('button', { name: 'Clear and start again' }).click(); await sleep(400);
    log('2. started over', (await state(frame)).step, await marks(frame)); await heard(frame);
    s.go(); await sleep(9000);
    log('   Python came', await marks(frame), 'heard', await heard(frame), 'the chat was told', seen.context.at(-1)?.replace(/\s+/g, ' ').slice(0, 700));
    await press(frame); await goTo(frame, 'predict-list');
    log('   the code card of the new start', await card(frame, 'predict-list'));
    await H.now(frame).locator('textarea.code-guess').fill('6'); await press(frame); await H.until(() => card(frame, 'predict-list'), (c) => c.busy === null && c.band, 'the check', 20000);
    log('   answered right this time', await card(frame, 'predict-list'), await marks(frame));
    await goTo(frame, 'recap'); log('   recap', await frame.locator('.tally').innerText(), (await state(frame)).main, (await H.now(frame).locator('.look-again').innerText()).replace(/\s+/g, ' ').slice(0, 300));
    await shot(host, 't42-recap.png'); log('   errors', seen.errors);
    await host.close();
  }
  { // Settings while it runs, then back
    const s = slow(); const host = await open(browser, { width: 760, before: s.before }); const { frame, seen } = host;
    await show(host, 'python-basics'); await listen(frame); await press(frame); await goTo(frame, 'predict-list');
    await H.now(frame).locator('textarea.code-guess').fill('6'); await press(frame); await sleep(200);
    await frame.locator('#settings-btn').click(); await heard(frame); s.go(); await H.until(() => card(frame, 'predict-list'), (c) => c.busy === null, 'Python', 30000); await sleep(400);
    log('3. Python came with Settings open:', { focus: (await state(frame)).focus }, 'heard', await heard(frame));
    await frame.locator('#settings-btn').click(); await sleep(400); log('   back', await state(frame), seen.errors);
    await host.close();
  }
} finally { await browser.close(); }
