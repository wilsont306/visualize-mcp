// Eight names of two lines at every width and text size: does every name get a place?
import { model } from '../src/scene/model.js'; import { frame, layout } from '../src/scene/names.js';
const box = (id, at, size, more) => ({ id, shape: 'box', at, size, ...more });
const pic = (k, h) => ({ id: 'tank', caption: 'c', guess: { q: 'q', options: ['a', 'b'], answer: 0, because: 'b' }, parts: [
  box('tank', [0, h / 2], [16, h], { name: 'Stone tank' }), ...Array.from({ length: k }, (_, i) => box(`b${i}`, [i * 2 - 7, h + 0.5], [1, 1], { name: `Round lid ${i}` }))] });
let crash = 0, lost = 0, all = 0, letters = 0; const bad = [];
for (const k of [1, 3, 5, 7]) for (const h of [1, 4, 8, 16]) for (const text of [1, 1.25, 1.5, 1.75, 2, 2.5, 3]) for (const W of [230, 322, 480, 560, 620, 717, 900]) for (const lines of [1, 2]) {
  all++;
  try { const l = layout(model(pic(k, h)), W, () => ({ wide: (lines === 1 ? 11 : 6) * 7.6 * text + 8, lines }), text); if (l.small) letters++;
    const off = l.names.some((n) => !(n.end[1] > 0 && n.end[1] < l.H)); if (l.names.length !== k + 1 || off) { lost++; bad.push([k + 1, 'names', W, 'wide', text, 'text', lines, 'lines', l.H, 'high', l.names.length, 'placed', off ? 'outside' : '']); }
    if (!l.small) { for (const side of [0, 1]) { const c = l.names.filter((n) => n.side === side).sort((a, b) => a.end[1] - b.end[1]); for (let i = 1; i < c.length; i++) if (c[i].end[1] - c[i - 1].end[1] < 17 * lines * text) { lost++; bad.push([k + 1, 'names touch', W, text, lines]); break; } const low = c.at(-1); if (c.length && c[0].end[1] - 17 * lines * text / 2 < -1) { lost++; bad.push([k + 1, 'name above the edge', W, text, lines, c[0].end[1]]); } if (low && low.end[1] + 17 * lines * text / 2 > l.H) { lost++; bad.push([k + 1, 'name below the edge', W, text, lines, l.H]); } } }
  } catch (e) { crash++; bad.push([k + 1, 'names', W, 'wide', text, 'text', lines, 'lines CRASH', e.message.slice(0, 40)]); }
}
console.log(all, 'cases,', crash, 'crashes,', lost, 'with a name lost or touching,', letters, 'with letters'); for (const b of bad.slice(0, 14)) console.log(' ', b.join(' '));
