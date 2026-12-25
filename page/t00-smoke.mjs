import { launch, open, show, state, TAUGHT, scene, note, log, press, H, sleep } from './lib.mjs';
const browser = await launch();
try {
  for (const name of Object.keys(TAUGHT)) {
    const host = await open(browser, { width: 717 });
    await show(host, name);
    await H.steady(host.frame);
    log(name, await state(host.frame), host.seen.errors);
    await host.close();
  }
  const host = await open(browser, { width: 717 });
  await show(host, 'quicksort', { blocks: [scene('cone'), note('a'), scene('lock')] });
  await press(host.frame);
  await sleep(1500);
  log('scene', await state(host.frame), host.seen.errors);
  await host.close();
} finally { await browser.close(); }
