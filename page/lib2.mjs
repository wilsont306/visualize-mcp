// More of my driver: a look at the layout of what shows (audit), one sensible move on the open card (act), and a walk
// through a lesson that makes them and looks after each.
import { H, sleep, state } from './lib.mjs';
export const AUDIT = () => {
  const out = [];
  const W = innerWidth, HH = innerHeight;
  const vis = (e) => Boolean(e?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) && !e.closest('.sr-only, .sizer, [hidden]');
  const name = (e) => `${e.localName}${e.id ? `#${e.id}` : ''}${[...e.classList].slice(0, 3).map((c) => `.${c}`).join('')} "${(e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 34)}"`;
  const root = document.scrollingElement;
  if (root.scrollWidth > W + 1) out.push(`page too wide by ${root.scrollWidth - W}`);
  const open = [...document.querySelectorAll('.step[data-state="now"], #settings:not([hidden]), #step-map:not([hidden]), #head, #foot, .top-row, #next')].filter(vis);
  const scrolls = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  const seen = new Set();
  const texts = [];
  for (const o of open) for (const e of o.querySelectorAll('*')) {
    if (seen.has(e)) continue; seen.add(e);
    if (!vis(e)) continue;
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const inPic = e.closest('svg, .scene, .rig-stage');
    if (!inPic && !scrolls(e) && (r.right > W + 1 || r.left < -1)) out.push(`past the edge: ${name(e)} ${Math.round(r.left)}..${Math.round(r.right)} of ${W}`);
    if (!inPic && /(hidden|clip)/.test(s.overflowX) && s.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 8 && (e.textContent ?? '').trim() && !e.matches('.sr-only') && !e.matches('input, textarea')) out.push(`cut off sideways: ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
    if (!inPic && /(hidden|clip)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 4 && (e.textContent ?? '').trim() && s.webkitLineClamp === 'none' && !e.matches('input, textarea, html, body')) out.push(`cut off below: ${name(e)} ${e.scrollHeight}>${e.clientHeight}`);
    for (const c of e.childNodes) if (c.nodeType === 3 && c.data.trim()) {
      const g = document.createRange(); g.selectNodeContents(c);
      for (const q of g.getClientRects()) if (q.width > 2 && q.height > 2) texts.push({ e, q, t: c.data.trim().slice(0, 24) });
    }
  }
  // Words over words. What sticks (head, foot) lies over the rest on purpose; a list's own box too.
  const layer = (e) => e.closest('#head, .top-row, #foot, #next, .ask-list, #ol-box, .scene-slip, .acts, .foot') ?? null;
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (a.e === b.e || layer(a.e) !== layer(b.e)) continue;
    const w = Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left), h = Math.min(a.q.bottom, b.q.bottom) - Math.max(a.q.top, b.q.top);
    if (w > 3 && h > Math.min(a.q.height, b.q.height) * 0.45) out.push(`words over words: "${a.t}" (${name(a.e).split(' "')[0]}) and "${b.t}" (${name(b.e).split(' "')[0]})`);
  }
  return [...new Set(out)].slice(0, 12);
};
export const audit = (frame) => frame.evaluate(AUDIT);
// One move on the open card. Gives what it did, or null when there is nothing to do but go on.
export async function act(frame, k = 0) {
  const card = H.now(frame);
  const main = card.locator('[data-primary]:visible').last();
  const has = await main.count();
  const off = has ? await main.getAttribute('aria-disabled') : 'true';
  const busy = has ? await main.getAttribute('aria-busy') : null;
  if (has && busy === 'true') { await sleep(150); return 'waits'; }
  if (has && off !== 'true') { const w = (await main.innerText()).trim().replace(/\s+/g, ' '); await main.click(); return `press ${w}`; }
  const opts = card.locator('.opt input:enabled');
  const n = await opts.count();
  if (n) { const free = []; for (let i = 0; i < n; i++) if (!(await opts.nth(i).isChecked())) free.push(i); await opts.nth(free[k % free.length]).check({ force: true }); return 'option'; }
  const sel = card.locator('.label-picks select:enabled');
  if (await sel.count()) { for (const s of await sel.all()) await s.selectOption({ index: 1 + (k % ((await s.locator('option').count()) - 1)) }); return 'labels'; }
  const mv = card.locator('.order-list .moves button:enabled');
  if (await mv.count()) { await mv.first().click(); return 'move'; }
  const box = card.locator('input.answer:not([readonly]):visible, textarea.explain:visible, textarea.reason:not([readonly]):visible, textarea.code-guess:not([readonly]):visible').first();
  if (await box.count()) { await box.fill(String(3 + k)); return 'typed'; }
  return null;
}
// Through the lesson from the open card on. each(what): called after each move. most: moves on one card.
export async function walk(host, each, { most = 14, steps = 40 } = {}) {
  const { frame } = host;
  let last = null, moves = 0;
  for (let k = 0; k < steps * most; k++) {
    const s = await state(frame);
    if (s.step === last) moves++; else { last = s.step; moves = 0; await each(`${s.step} open`, s); }
    if (s.step === 'step-recap') return 'recap';
    let did = moves < most ? await act(frame, moves).catch((e) => `failed: ${String(e.message).split('\n')[0].slice(0, 120)}`) : null;
    if (did === null) { await frame.evaluate(() => document.activeElement?.blur()); await frame.locator('body').press('Alt+ArrowRight'); did = 'Alt+Right'; }
    await sleep(60);
    await each(`${s.step} after ${did}`, await state(frame));
  }
  return 'not at the end';
}
// Everything said aloud, in turn: call listen(frame) once, then heard(frame).
export const listen = (frame) => frame.evaluate(() => { globalThis.__heard = []; const live = [...document.querySelectorAll('#announce, [aria-live], [role="status"], [role="alert"]')]; const add = (n) => { const t = n.innerText?.replace(/\s+/g, ' ').trim() || n.textContent.replace(/\s+/g, ' ').trim(); if (t && globalThis.__heard.at(-1) !== t) globalThis.__heard.push(t); }; new MutationObserver((l) => { for (const m of l) { const n = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('#announce, [aria-live], [role="status"], [role="alert"]'); if (n && (n.id === 'announce' || n.checkVisibility())) add(n); } }).observe(document.documentElement, { subtree: true, childList: true, characterData: true }); return live.length; });
export const heard = (frame) => frame.evaluate(() => globalThis.__heard.splice(0));
