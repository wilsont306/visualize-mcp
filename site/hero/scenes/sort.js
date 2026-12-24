// Merge sort on the desk: two sorted halves at the back, one list in order in front. Every place comes from a real run.
import { C, T, V, ease, mat, mix } from '../desk.js';
import { cut, print } from '../parts.js';

const LEFT = [16, 24, 31, 35, 44, 50], RIGHT = [12, 20, 27, 38, 41, 47], BEAT = 1.5, REST = 3;
const CODE = ['<b>def</b> merge(<i>left</i>, <u>right</u>):', '    merged = []', '    <b>while</b> <i>left</i> <b>and</b> <u>right</u>:', '        <b>if</b> <i>left</i>[0] &lt;= <u>right</u>[0]:', '            merged.append(<i>left</i>.pop(0))', '        <b>else</b>:', '            merged.append(<u>right</u>.pop(0))', '    <b>return</b> merged + <i>left</i> + <u>right</u>'];

// Which numbers were compared at each step, and which one moved.
function run() {
  const left = LEFT.map((n, i) => ({ n, side: 0, i })), right = RIGHT.map((n, i) => ({ n, side: 1, i })), steps = [];
  while (left.length && right.length) { const pair = [left[0], right[0]], first = left[0].n <= right[0].n; steps.push({ pair, line: first ? 4 : 6, moved: (first ? left : right).shift() }); }
  for (const moved of [...left, ...right]) steps.push({ line: 7, moved });
  return steps;
}

function mount(d) {
  const steps = run(), GAP = .452, SIDE = .36, TALL = .0295, BACK = 2.92, FRONT = 4.4, SLOT = .468, start = [-4.52, -1.469], from = (b) => start[b.side] + b.i * GAP, to = (k) => -4.16 + k * SLOT;
  const add = (geometry, material, p, more = {}) => { const m = new T.Mesh(geometry, material); m.position.copy(p); Object.assign(m.userData, more); d.root.add(m); return m; };
  const tint = [mat(C.blue), mat(C.red)], tray = mat(C.card), slot = mat(C.pale);

  for (const [x, z, n, gap, name] of [[start[0], BACK, 6, GAP, 'left half'], [start[1], BACK, 6, GAP, 'right half'], [to(0), FRONT, 12, SLOT, 'merged, in order']]) {
    add(cut((n - 1) * gap + .52, .07, .76, .01), tray, V(x + (n - 1) * gap / 2, .035, z + .1));
    for (let i = 0; i < n; i++) add(new T.BoxGeometry(SIDE + .02, .004, SIDE + .02), slot, V(x + i * gap, .0715, z), { flat: true });
    const word = print(name, .15); word.rotation.x = -Math.PI / 2; word.position.set(x - .2, .0735, z + .34); d.root.add(word);
  }
  const marks = [0, 1].map(() => add(new T.BoxGeometry(GAP, .006, .5), mat(C.yellow, { roughness: 1 }), V(0, .0735, BACK), { flat: true }));
  const bars = steps.map(({ moved }, k) => { const h = moved.n * TALL, tag = d.names.appendChild(document.createElement('span')); tag.className = 'num'; tag.textContent = moved.n; return { ...moved, k, h, tag, block: add(cut(SIDE, h, SIDE), tint[moved.side], V()) }; });
  const W = 3.12, H = 2.2, sheet = add(cut(W, H, .05, .012), mat(C.white), V(), { clean: true }), code = d.names.appendChild(document.createElement('pre')); code.className = 'code-sheet'; code.innerHTML = `${CODE.map((line) => `<span>${line}</span>`).join('')}<span class="count"></span>`;
  const lines = [...code.children].slice(0, -1), count = code.lastChild, pin = (el, p, dx = 0, dy = 0, size = 1) => { const [x, y, s] = d.spot(p), k = s * d.k / 100; el.style.transform = `translate(${x + dx * k}px, ${y + dy * k}px) scale(${k * size})`; };
  let began = 0, told = -1;

  return {
    act() { began = null; },
    size() { const s = 1.226; sheet.position.set(5.6 / s - W / 2, H / 2, 23 - 23 / s); pin(code, V(sheet.position.x - W / 2, H, sheet.position.z + .03)); },
    tick(t) {
      began ??= t; const now = d.still ? 5.42 * BEAT : (t - began) % (steps.length * BEAT + REST), i = Math.min(steps.length - 1, Math.floor(now / BEAT)), u = now / BEAT - i, { pair, line } = steps[i];
      for (const b of bars) { const v = b.k < i ? 1 : b.k === i ? ease((u - .4) / .5) : 0, x = mix(from(b), to(b.k), v), y = .073 + Math.sin(v * Math.PI) * .5, z = mix(BACK, FRONT, v); b.block.position.set(x, y + b.h / 2, z); pin(b.tag, V(x, y + b.h, z + SIDE / 2), -9.6, 9, .94); }
      marks.forEach((m, side) => { m.visible = !!pair; if (pair) m.position.x = from(pair[side]); });
      const at = pair && u < .3 ? 3 : line; if (at !== told) { lines.forEach((el, j) => el.classList.toggle('now', j === at)); told = at; }
      count.textContent = `${steps.slice(0, i + 1).filter((step) => step.pair).length} comparisons`; d.shade();
    },
  };
}

export default { question: 'How does a computer sort a list?', action: 'Run it', mount, width: 11.2 };
