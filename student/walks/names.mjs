// The drawing of the photosynthesis lesson at several widths, with the page of PAGE_HTML. node walks/names.mjs <tag>
import { open, stop } from '../drive.mjs';
const [tag = 'names'] = process.argv.slice(2);
for (const [w, h, mode] of [[1280, 800, 'full'], [1100, 800, 'full'], [760, 900, 'chat'], [390, 844, 'full']]) {
  const S = await open({ name: 'photosynthesis', width: w, height: h, mode, out: `${tag}-${w}` });
  const { frame, card, tab } = S;
  for (const k of [3, 4]) {
    if (w < 600) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); } else await frame.locator('#chips .chip').nth(k).click();
    await S.rest(); await tab.waitForTimeout(400);
    const pic = card.locator('svg.doodle:visible, .doodle svg:visible, figure svg:visible, svg[role="img"]:visible').first(); const b = await pic.boundingBox(); console.log(tag, w, k, JSON.stringify(b));
    if (b) await tab.screenshot({ path: `/tmp/claude-0/s/187930985799/scratchpad/whole/student/shots/${tag}-${w}/step${k}.png`, clip: { x: Math.max(0, b.x - 6), y: Math.max(0, b.y - 6), width: b.width + 12, height: b.height + 12 } });
  }
  await S.close();
}
await stop();
