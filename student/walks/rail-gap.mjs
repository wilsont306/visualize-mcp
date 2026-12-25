// The rail of a lesson with ten steps or more: how far does the mark stand from a number of two digits?
import { open, stop } from '../drive.mjs';
for (const [w, h, mode] of [[1280, 800, 'full'], [760, 900, 'chat']]) {
  const S = await open({ name: 'python', width: w, height: h, mode, dots: 3, out: `rail-gap-${w}` });
  const { frame, card } = S;
  for (const k of [2, 10, 11]) {
    const c = frame.locator('#chips .chip').nth(k); if (!(await c.isVisible())) { await frame.locator('#map-btn').click(); await S.rest(); } for (let q = 0; q < 6 && !(await c.isVisible()); q++) { await frame.locator((await frame.locator('#more-down').isVisible()) ? '#more-down' : '#more-up').click(); await S.rest(); } await c.click(); await S.rest();
    if (k !== 2) { await card.getByRole('button', { name: 'Skip', exact: true }).click().catch(() => {}); await S.rest(); }
  }
  await frame.locator('#chips .chip').nth(12).click().catch(() => {}); await S.rest(); await S.tab.mouse.move(700, 700); await S.tab.waitForTimeout(700);
  console.log(w, JSON.stringify(await frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].filter((c) => c.querySelector('.disc') && c.checkVisibility()).map((c) => {
    const d = c.querySelector('.disc').getBoundingClientRect(); const r = document.createRange(); const n = [...c.querySelectorAll('*')].find((e) => !e.children.length && /^\d+$/.test(e.textContent.trim())); if (!n) return null; r.selectNodeContents(n); const t = r.getBoundingClientRect(); return { n: n.textContent.trim(), from: Math.round((d.left - t.right) * 10) / 10, disc: Math.round(d.width) };
  }))));
  const box = await frame.locator('#chips').boundingBox();
  await S.tab.screenshot({ path: `/tmp/claude-0/s/187930985799/scratchpad/whole/student/shots/rail-gap-${w}/rail.png`, clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y + box.height - 330), width: 70, height: 330 } });
  await S.close();
}
await stop();
