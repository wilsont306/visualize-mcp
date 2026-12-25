// The lesson on own notes, played by a beginner: sure of what the notes say, wrong, impatient.
// node walks/photo.mjs <theme> <width> <height> <mode> [name of the run]
import { open, stop } from '../drive.mjs';
const [theme = 'light', w = '1280', h = '800', mode = 'full', tag] = process.argv.slice(2);
const S = await open({ name: 'photosynthesis', theme, width: +w, height: +h, mode, out: tag ?? `photo-${mode}-${w}-${theme}` });
const { card, frame } = S;
const say = (label) => S.snap(label);
try {
  await say('opening');
  await S.go(); await say('1 note');
  await S.go(); await say('2 question, untouched');
  await S.main.click({ force: true }); await say('2 Check pressed with no answer');
  await S.pick(0); await say('2 picked the wrong one');
  await S.sure('Sure'); await say('2 sure');
  await S.go(); await say('2 wrong and sure');
  await S.btn('Need a hint?'); await say('2 hint');
  await S.go(); await say('2 try again');
  await S.pick(2); await S.go(); await say('2 wrong again');
  console.log(await S.label(), await card.locator('.acts button:visible').allTextContents());
  const show = card.getByRole('button', { name: 'Show answer' });
  if (await show.isVisible().catch(() => false)) { await show.click(); await say('2 answer shown'); }
  await S.go(); await say('3 diagram');
  await S.go(); await say('4 cycle');
  const rows = card.locator('.stage-card');
  for (let k = 0; k < await rows.count(); k++) { await rows.nth(k).click(); await say(`4 stage ${k + 1}`); }
  console.log(await S.label());
  await S.go(); await say('5 note dark');
  await S.go(); await say('6 table');
  await S.go(); await say('7 label question');
  console.log(await S.label(), await card.locator('select').count());
} catch (e) { console.log('STOPPED', e.message.slice(0, 600)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
