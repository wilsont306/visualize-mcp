// The foot that sticks: is there the hairline at its inner edge that system.md asks for? Read from the picture itself,
// then again with the ground behind the foot taken off, and on a white host ground.
import { open, stop, HERE } from '../drive.mjs';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
for (const [theme, ground] of [['light', null], ['light', '#FFFFFF'], ['dark', null], ['dark', '#30302E']]) {
  const S = await open({ name: 'photosynthesis', theme, width: 1280, height: 800, mode: 'full', out: 'hairline' });
  const { frame, tab } = S;
  if (ground) await tab.evaluate((g) => { document.body.style.background = g; }, ground);
  await frame.locator('#chips .chip').nth(4).click(); await S.rest();
  const at = await frame.evaluate(() => { const a = document.querySelector('.step[data-state="now"] .acts.stuck'); if (!a) return null; const r = a.getBoundingClientRect(); const c = getComputedStyle(a); return { top: r.top, left: r.left, width: r.width, border: `${c.borderTopWidth} ${c.borderTopColor}`, z: c.zIndex, before: getComputedStyle(a, '::before').zIndex, inset: getComputedStyle(a, '::before').inset }; });
  console.log(theme, ground ?? 'chat ground', JSON.stringify(at));
  if (!at) { console.log('  the foot does not stick here'); await S.close(); continue; }
  for (const how of ['as it is', 'without the ground behind the foot']) {
    if (how !== 'as it is') { await frame.addStyleTag({ content: '.acts.stuck::before { display: none !important; }' }); await S.rest(); }
    const p = join(HERE, 'shots', `hairline-${theme}-${ground ? 'white' : 'chat'}-${how === 'as it is' ? 'as' : 'off'}.png`);
    await tab.screenshot({ path: p, clip: { x: Math.round(at.left) - 30, y: Math.round(at.top) - 40, width: 420, height: 90 } });
    // the colours down one line where nothing is written: 6px in from the foot's left end
    const px = execFileSync('python3', ['-I', '-c', `
from PIL import Image
im = Image.open(${JSON.stringify(p)}).convert('RGB'); last = None
for y in range(im.height):
    c = '#%02x%02x%02x' % im.getpixel((36, y))
    if c != last: print(y, c, end='  '); last = c
`], { encoding: 'utf8' });
    console.log(`  ${how}: down the line ->`, px);
  }
  await S.close();
}
await stop();
