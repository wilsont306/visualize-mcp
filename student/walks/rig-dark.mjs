// The 3D model of the SN2 lesson in the dark and in the light: how well do its parts stand out from the ground?
import { open, stop, HERE } from '../drive.mjs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
for (const [theme, w, h, mode] of [['dark', 1280, 800, 'full'], ['light', 1280, 800, 'full'], ['dark', 760, 900, 'chat'], ['dark', 390, 844, 'full']]) {
  const S = await open({ name: 'sn2', theme, width: w, height: h, mode, dots: 2, out: 'rig-dark' });
  const { frame, card, tab } = S;
  if (w < 600) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(2).click(); } else await frame.locator('#chips .chip').nth(2).click();
  await S.rest(); await tab.waitForTimeout(900);
  await card.locator('canvas').first().scrollIntoViewIfNeeded();
  const p = join(HERE, 'shots', 'rig-dark', `model-${theme}-${w}.png`);
  await card.locator('canvas').first().screenshot({ path: p });
  console.log(theme, w, execFileSync('python3', ['-I', '-c', `
from PIL import Image
from collections import Counter
im = Image.open(${JSON.stringify(p)}).convert('RGB')
def lum(c):
    f = lambda v: (v/255/12.92) if v/255 <= 0.04045 else ((v/255+0.055)/1.055)**2.4
    return 0.2126*f(c[0]) + 0.7152*f(c[1]) + 0.0722*f(c[2])
def ratio(a, b):
    a, b = sorted((lum(a), lum(b)), reverse=True); return (a+0.05)/(b+0.05)
ground = im.getpixel((6, im.height // 3))
px = [im.getpixel((x, y)) for y in range(0, im.height, 2) for x in range(0, im.width, 2)]
# the pixels of the ink parts: bluish and dark
ink = [c for c in px if c[2] > c[0] + 8 and lum(c) < 0.09]
c = Counter(ink)
r = sorted(ratio(k, ground) for k in ink)
print('ground', ground, 'ink pixels', len(ink), 'contrast with the ground: least %.2f middle %.2f most %.2f' % (r[0], r[len(r)//2], r[-1]) if r else 'none', c.most_common(4))
`], { encoding: 'utf8' }).trim());
  await S.close();
}
await stop();
