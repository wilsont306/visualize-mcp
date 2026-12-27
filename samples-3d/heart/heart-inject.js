import { mount } from './heart-mount.js'; import { heart } from './heart.js';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches; let stage = null, going = 0;
// to a moment of the heartbeat, 0 filled, 1 squeezed: over a second and a half, or at once
const to = (t, ms = 1500) => { if (!stage) return; cancelAnimationFrame(going); const from = Number(stage.dataset.t), t0 = performance.now(); if (calm()) { stage.dataset.t = t; return; } const go = (now) => { const u = Math.min(1, Math.max(0, now - t0) / ms); stage.dataset.t = (from + (t - from) * u).toFixed(4); if (u < 1) going = requestAnimationFrame(go); }; going = requestAnimationFrame(go); };
// lays the new heart over the drawing in the lesson's own card; the switch between the page and 3D stays, and so do its steps
window.newHeart = (height = 470) => {
  const scene = document.querySelector('.step[data-state=now] .scene'); if (!scene || scene.classList.contains('k3-scene')) return; scene.style.setProperty('height', `${height}px`, 'important'); scene.style.setProperty('--k3-high', `${height}px`); scene.classList.add('k3-scene');
  const words = document.createTreeWalker(scene.closest('.step'), NodeFilter.SHOW_TEXT); for (let n; (n = words.nextNode());) if (/a few drops stand for it/.test(n.data)) n.data = n.data.replace('a few drops stand for it', 'the arrows show where it goes'); // this heart has arrows where the old one has drops
 
  stage = document.createElement('div'); stage.className = 'rig-stage'; stage.dataset.t = 0; const hint = document.createElement('span'); hint.className = 'rig-hint'; hint.textContent = 'Drag to turn'; stage.append(hint); scene.prepend(stage); mount(stage, heart); window.heartStage = stage;
};
document.addEventListener('click', (e) => { const words = e.target.closest?.('button')?.textContent ?? ''; if (/Squeeze both/.test(words)) to(1); else if (/Let the ventricles rest/.test(words)) to(0); }, true);
if (window.HEART_LIVE) setInterval(() => { if (document.querySelector('.step[data-state=now] .scene[data-side=solid]:not(.k3-scene, [data-turning])')) window.newHeart(); }, 150);
