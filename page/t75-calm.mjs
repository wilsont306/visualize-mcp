// A student who asked for less motion: on every step, after every press on the main button (and Ask, the names, Settings, the
// whole lesson), what still moves? Counts 3D draws, painted pictures and running CSS animations or transitions for half a second.
import { launch, open, show, log, H, sleep, state, scene, note, TAUGHT } from './lib.mjs';
import { act } from './lib2.mjs';
const init = () => {
  const n = (globalThis.__n = { gl: 0, paint: 0 });
  for (const P of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) if (P) { const c = P.prototype.clear; P.prototype.clear = function (...a) { n.gl++; return c.apply(this, a); }; }
  const put = CanvasRenderingContext2D.prototype.putImageData; CanvasRenderingContext2D.prototype.putImageData = function (...a) { n.paint++; return put.apply(this, a); };
};
const MIX = { blocks: [scene('cone'), ...TAUGHT.quicksort.result.structuredContent.lesson.blocks, scene('lock'), note('b'), scene('plant-cell')] };
const browser = await launch();
const watch = (frame) => frame.evaluate(async () => {
  const a = { ...globalThis.__n }, seen = new Map(), places = new Set(); const t0 = performance.now(); let y = scrollY;
  while (performance.now() - t0 < 500) {
    for (const x of document.getAnimations()) { const t = x.effect?.getTiming?.(); const ms = Number(t?.duration) || 0; if (ms > 20 && x.playState === 'running') { const e = x.effect.target; seen.set(`${e?.localName}.${[...(e?.classList ?? [])].join('.')}${x.effect.pseudoElement ?? ''} ${x.transitionProperty ?? x.animationName ?? ''} ${ms}ms`, 1); } }
    places.add(scrollY); await new Promise((r) => setTimeout(r, 16));
  }
  const b = globalThis.__n; return { gl: b.gl - a.gl, paint: b.paint - a.paint, moving: [...seen.keys()].slice(0, 5), scrolls: places.size };
});
try {
  for (const [name, setup] of [['mix', { width: 717, cap: 760 }], ['balisong-y2k', { width: 717, cap: 760 }], ['motor', { mode: 'fullscreen', view: [1100, 800] }], ['sort', { width: 717, cap: 760 }], ['python-basics', { mode: 'fullscreen', view: [390, 780], touch: true }]]) {
    const host = await open(browser, { ...setup, motion: 'reduce', init, before: (tab) => tab.route(/cdn\.jsdelivr\.net|storage\.googleapis/, (r) => r.abort()) });
    const { frame, tab, seen } = host; await show(host, name === 'mix' ? 'quicksort' : name, name === 'mix' ? MIX : {}); await sleep(500);
    const n = await frame.evaluate(() => document.querySelectorAll('.step').length); let presses = 0; const loud = [];
    const see = async (what) => { const d = await watch(frame); if (d.gl > 4 || d.paint > 4 || d.moving.length || d.scrolls > 3) { loud.push(what); log(`MOVES ${name}: ${what}`, d); } };
    let last = null, moves = 0;
    for (let k = 0; k < 160; k++) {
      const s = await state(frame); if (s.step === 'step-recap') break;
      if (s.step === last) moves++; else { last = s.step; moves = 0; }
      let did = moves < 9 ? await act(frame, moves).catch(() => null) : null;
      if (did === null) { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); did = 'Alt+Right'; }
      if (/^press|Alt/.test(did)) { presses++; await see(`${s.step}: ${did}`); }
    }
    for (const [what, sel] of [['Ask', '#ask-btn'], ['Settings', '#settings-btn'], ['the names', '#map-btn, #segs']]) { const b = frame.locator(sel).filter({ visible: true }).first(); if (await b.count()) { await b.click({ timeout: 2000 }).catch(() => {}); await see(`${what} opened`); await frame.locator('body').press('Escape').catch(() => {}); await see(`${what} closed`); } else log('no button for', what); }
    log(name, presses, 'presses of', n, 'steps, moved at', loud.length, 'errors', seen.errors.filter((e) => !/Failed to load|ERR_/.test(e))); await host.close();
  }
} finally { await browser.close(); }
