// A double click (two presses 150 ms apart, as a mouse makes them) on the main button, from the opening on: which step
// is the student on, and which step did they never see? node walks/start-old-new.mjs <old|new> <w> <h> [lesson]
import { open, stop, lessons } from '../drive.mjs';
const [which = 'new', w = '1280', h = '800', name = 'python'] = process.argv.slice(2);
const kept = lessons(which === 'old' ? `old-${name}` : name);
const S = await open({ lesson: { ...kept, lesson: kept.result.structuredContent.lesson }, width: +w, height: +h, mode: 'full', out: `start-${which}-${name}-${w}x${h}` });
const { frame, card, tab } = S;
const where = () => frame.evaluate(() => document.querySelector('.step[data-state="now"], .cell.now, .step.now')?.id ?? '?');
const head = async () => (await card.innerText()).replace(/\s+/g, ' ').slice(0, 70);
try {
  await S.snap('opening');
  for (let k = 0; k < 5; k++) {
    const from = `${await S.at()} "${await head()}"`; const label = await S.label();
    if (/^(Check|Run|Submit)/.test(label) || !label) { console.log(`${which} at ${from}: main is ${label}`); break; }
    await S.main.scrollIntoViewIfNeeded(); await S.rest(); const b = await S.main.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await tab.mouse.move(x, y); await tab.mouse.down(); await tab.mouse.up(); await tab.waitForTimeout(150); await tab.mouse.down({ clickCount: 2 }); await tab.mouse.up({ clickCount: 2 });
    await S.rest(); await tab.waitForTimeout(400); await S.rest();
    console.log(`${which} ${w}x${h}: ${label} pressed twice at ${from} -> ${await S.at()} "${await head()}", main now "${await S.label()}"`); await S.snap(`after ${k + 1}`);
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
void where; await S.close(); await stop();
