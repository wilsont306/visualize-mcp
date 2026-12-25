// Settings' own look against the chat's: Dark in a light chat, Light in a dark one, and back to the chat's; every style. The
// words' colour against what is really painted behind them (a dot of the picture beside the words).
import { launch, open, show, log, press, H, sleep, shot } from './lib.mjs';
const browser = await launch();
try {
  for (const theme of ['light', 'dark']) for (const mode of ['inline', 'fullscreen']) {
    const host = await open(browser, { ...(mode === 'inline' ? { width: 717, cap: 760 } : { mode, view: [1100, 800] }), theme, motion: 'reduce' });
    const { frame, tab, seen } = host; await show(host, 'cell'); await press(frame); await sleep(200); await H.toStep(frame, 1).catch(() => {});
    const pick = (name, v) => frame.evaluate(([name, v]) => { const r = document.querySelector(`#settings input[name="${name}"][value="${v}"]`) ?? document.querySelector(`#settings input[value="${v}"]`); if (!r) return false; r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); return true; }, [name, v]);
    const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    for (const style of ['claude', 'paper', 'bold']) for (const look of ['auto', 'dark', 'paper']) {
      const a = await pick('style', style), b = await pick('look', look); await sleep(250);
      const png = await tab.screenshot();
      const spots = await frame.evaluate(() => { const f = (s) => { const e = document.querySelector(s); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const q = r.getClientRects()[0]; if (!q || !q.width) return null; return { s, x: q.left, y: q.top, w: q.width, h: q.height, ink: getComputedStyle(e).color }; }; return ['.step[data-state="now"] h2', '.step[data-state="now"] p', '.step[data-state="now"] [data-primary] .go-label', '#ask-btn', '.step[data-state="now"] .q', '#title', '.step[data-state="now"] .opt .words, .step[data-state="now"] .opt > span:last-child'].map(f).filter(Boolean); });
      const box = await tab.locator('#f').boundingBox();
      const got = await tab.evaluate(async ([b64, spots, ox, oy]) => { const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return spots.map((p) => { const d = g.getImageData(Math.round(ox + p.x), Math.round(oy + p.y), Math.max(1, Math.round(p.w)), Math.max(1, Math.round(p.h))).data; const n = new Map(); for (let i = 0; i < d.length; i += 4) { const k = `${d[i]},${d[i + 1]},${d[i + 2]}`; n.set(k, (n.get(k) ?? 0) + 1); } const ground = [...n].sort((a, b) => b[1] - a[1])[0][0]; return { s: p.s, ground, ink: p.ink }; }); }, [png.toString('base64'), spots, box.x, box.y]);
      const bad = got.map((p) => { const G = p.ground.split(',').map(Number), I = (p.ink.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number); const [x, y] = [lum(...G), lum(...I)].sort((a, b) => b - a); return { ...p, ratio: Number(((x + 0.05) / (y + 0.05)).toFixed(1)) }; }).filter((p) => p.ratio < 4.5);
      log(`${theme} chat, ${mode}, ${style}, ${look}`, a && b ? '' : 'NO SUCH SETTING', bad.length ? bad : `fine, on ${got[0].ground}`);
      if (bad.length) await shot(host, `t74-${theme}-${mode}-${style}-${look}.png`);
    }
    log('errors', seen.errors); await host.close();
  }
} finally { await browser.close(); }
