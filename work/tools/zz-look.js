import { test } from 'node:test';
import { useHost, load, openHost, until, now, press, checkAs, show, claude, paintChat, steady, setWidth } from './harness.js';
useHost(['quicksort']);
const pic = await load('scenes/lock');
const OUT = process.env.OUT;
const blocks = [{ id: 'lock', type: 'scene', title: 'What the key does', picture: pic, sources: [1] }, ...Array.from({ length: 5 }, (_, k) => ({ id: `n${k}`, type: 'note', title: `Note ${k + 1}`, text: 'A few words between the pictures.', sources: [1] }))];
for (const theme of ['light', 'dark']) for (const width of [1280, 760, 390])
  test(`${theme} ${width}`, async () => {
    const touch = width < 600, full = width === 1280;
    const h = await openHost({ updateModelContext: { text: {} }, message: { text: {} } }, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) }, { width, touch });
    const { tab, frame } = h;
    await tab.setViewportSize({ width: Math.max(width, touch ? 390 : 800), height: 800 });
    if (full) { await tab.setViewportSize({ width, height: 800 }); h.setContext({ displayMode: 'fullscreen' }); }
    await paintChat(tab, theme);
    await show(h, { lesson: { blocks } });
    await press(frame);
    const shot = async (n) => { await steady(frame); await tab.waitForTimeout(500); await tab.screenshot({ path: `${OUT}/${theme}-${width}-${n}.png`, fullPage: true }); };
    await until(() => now(frame).locator('.scene').count(), (n) => n);
    await shot('1-ask');
    await now(frame).locator('.opt').first().click();
    await checkAs(frame, 'Think so');
    await tab.waitForTimeout(800);
    await shot('2-3d');
    await frame.locator(touch ? '#segs' : '#map-btn').click();
    await shot('3-list');
    await tab.close();
  });
