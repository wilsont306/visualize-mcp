// Merge sort on the desk: two sorted halves at the back, one list in order in front. Tap the smaller of the two front numbers
// yourself, or let the code run. Every place and every count comes from really doing it.
import { C, T, V, ease, mat, mix } from '../desk.js';
import { cut, print } from '../parts.js';

const WIDE = [[16, 24, 31, 35, 44, 50], [12, 20, 27, 38, 41, 47]], NARROW = [[16, 24, 35, 50], [12, 27, 41, 47]];
const CODE = ['<b>def</b> merge(<i>left</i>, <u>right</u>):', '    merged = []', '    <b>while</b> <i>left</i> <b>and</b> <u>right</u>:', '        <b>if</b> <i>left</i>[0] &lt;= <u>right</u>[0]:', '            merged.append(<i>left</i>.pop(0))', '        <b>else</b>:', '            merged.append(<u>right</u>.pop(0))', '    <b>return</b> merged + <i>left</i> + <u>right</u>'];
const GAP = .452, SLOT = .468, SIDE = .36, TALL = .0295, BACK = 2.92, FRONT = 4.4, LOOK = .34, MOVE = .42, TOP = .073;

// Where every number stands, on the desk and in the book.
export function places(phone) {
  const halves = phone ? NARROW : WIDE, half = halves[0].length, left = phone ? [-1.86, .5] : [-4.52, -1.469], first = phone ? -1.64 : -4.16;
  return { halves, half, all: half * 2, left, first, home: (b) => left[b.side] + b.i * GAP, place: (k) => first + k * SLOT, BACK, FRONT, SIDE };
}

function mount(d) {
  const { halves, half, all, left, first, home, place } = places(d.phone);
  const add = (geometry, material, p, more = {}) => { const m = new T.Mesh(geometry, material); m.position.copy(p); Object.assign(m.userData, more); d.root.add(m); return m; };
  const tint = [mat(C.blue), mat(C.red)], tray = mat(C.card), slot = mat(C.pale);

  const boards = [];
  for (const [x, z, n, gap, name] of [[left[0], BACK, half, GAP, 'left half'], [left[1], BACK, half, GAP, 'right half'], [first, FRONT, all, SLOT, 'merged, in order']]) {
    boards.push(add(cut((n - 1) * gap + .52, .07, .76, .01), tray, V(x + (n - 1) * gap / 2, .035, z + .1)));
    for (let i = 0; i < n; i++) add(new T.BoxGeometry(SIDE + .02, .004, SIDE + .02), slot, V(x + i * gap, .0715, z), { flat: true });
    const word = print(name, d.phone ? .19 : .15); word.rotation.x = -Math.PI / 2; word.position.set(x - .2, .0735, z + .34); d.root.add(word);
  }
  const marks = [0, 1].map(() => add(new T.BoxGeometry(GAP, .006, .5), mat(C.yellow, { roughness: 1 }), V(0, .0735, BACK), { flat: true }));
  const bars = halves.flatMap((numbers, side) => numbers.map((n, i) => { const h = n * TALL, tag = d.names.appendChild(document.createElement('span')); tag.className = 'num'; tag.textContent = n; return { n, side, i, h, tag, v: 0, k: 0, lift: 0, block: add(cut(SIDE, h, SIDE), tint[side], V()) }; }));
  const picks = [0, 1].map((side) => { const b = d.names.appendChild(document.createElement('button')); b.type = 'button'; b.className = 'pick'; b.addEventListener('click', () => pick(side)); for (const [on, up] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) b.addEventListener(on, () => { over[side] = up; d.wake(); }); return b; });
  const hint = d.names.appendChild(document.createElement('b')); hint.className = 'name hint'; hint.append('Take the', document.createElement('br'), 'smaller one');
  const W = 3.12, H = 2.2, sheet = d.phone ? null : add(cut(W, H, .05, .012), mat(C.white), V(), { clean: true }), code = sheet && d.names.appendChild(document.createElement('pre'));
  if (code) { code.className = 'code-sheet'; code.innerHTML = `${CODE.map((line) => `<span>${line}</span>`).join('')}<span class="count"></span>`; }
  if (sheet) { const s = 1.226; sheet.position.set(5.6 / s - W / 2, H / 2, 23 - 23 / s); }
  const lines = code ? [...code.children].slice(0, -1) : [], over = [0, 0];

  // `done` numbers stand in front; `move` is what is under way: look at the pair, then carry one over.
  let done = 0, compared = 0, running = false, fresh = true, move = null, clock = 0, line = 3, rewind = null;
  const front = (side) => bars.find((b) => b.side === side && !b.k), pair = () => { const two = [front(0), front(1)]; return two[0] && two[1] ? two : null; }, smaller = () => { const two = pair(); return two ? (two[0].n <= two[1].n ? two[0] : two[1]) : front(0) ?? front(1); };
  const names = () => { const two = pair(); picks.forEach((b, side) => { b.hidden = !two || running; if (two) b.setAttribute('aria-label', `${two[side].n}, first of the ${side ? 'right' : 'left'} half. Take it if it is the smaller one.`); }); };

  function carry(look) {
    const two = pair(), b = smaller(); if (two) { compared++; line = look ? 3 : b.side ? 6 : 4; } else line = 7;
    b.k = ++done; move = { b, two, at: clock, look: look && two ? LOOK : 0 };
    d.say(!two ? 'One half is empty: the rest just follows' : look ? `${two[0].n} or ${two[1].n}? ${b.n} is smaller` : `Yes, ${b.n} is smaller`); names(); d.changed(); if (d.still) land();
  }
  function land() { move.b.v = 1; if (move.two) line = move.b.side ? 6 : 4; move = null; if (done === all) { running = false; line = 7; d.say(`In order, after ${compared} comparisons`); d.button('Run it again'); } names(); d.changed(); d.shade(); if (running || (done < all && !pair())) carry(true); }
  // What one can go up to: the code, either half, and the place where the next number goes.
  const NEAR = {
    code: () => [V(sheet.position.x, H / 2, sheet.position.z), 1.2, 'Merge sort', 'Compare the two in front, take the smaller, do it again'],
    left: () => [V(boards[0].position.x, .75, BACK), half * .215, 'Left half', 'Already in order, smallest first'], right: () => [V(boards[1].position.x, .75, BACK), half * .215, 'Right half', 'Already in order, smallest first'],
    merged: () => [V(place(Math.min(all - 3, Math.max(2, done))), .5, FRONT), half * .25, 'Merged list', 'The smaller one always goes in next'],
  };
  function visit(x, y) {
    const thing = d.hit(x, y, [sheet, ...boards, ...bars.map((b) => b.block)].filter(Boolean))?.object, bar = bars.find((b) => b.block === thing), id = !thing ? null : thing === sheet ? 'code' : bar ? (bar.k ? 'merged' : ['left', 'right'][bar.side]) : ['left', 'right', 'merged'][boards.indexOf(thing)];
    if (!id || id === d.near) { d.zoom(); return; } const [place, r, name, line] = NEAR[id](); d.zoom(place, r, { id, name, line });
  }
  function pick(side) {
    if (move && !running) land();   // the next choice does not wait for the bar on its way
    if (running || move) return; fresh = false; const b = smaller(); if (b.side === side) { carry(false); if (done < all) d.button('Run the rest'); } else d.say(`No, ${front(side).n} is bigger than ${b.n}`); d.wake();
  }
  // Puts everything back: the right half goes first and passes behind the left one.
  function clear() { rewind = clock; for (const b of bars) { b.from = b.v; b.k = 0; } done = compared = 0; line = 3; move = null; d.say(); if (d.still) { bars.forEach((b) => { b.v = 0; }); rewind = null; } names(); d.changed(); d.shade(); }
  for (let k = 0; k < Math.floor(half / 2); k++) { const b = smaller(); b.k = ++done; b.v = 1; compared++; } names();   // the picture at rest: under way, with a pair to choose from

  // Writing on a thing: it stands up with it.
  const pin = (el, p, on, dx = 0, dy = 0, size = 1) => { const up = d.up(on), [x, y, s] = d.spot(p, up), k = s * d.k / 100; el.style.transform = `translate(${x + dx * k}px, ${y + dy * k * up}px) scale(${k * size}, ${k * size * up})`; };
  return {
    // for the page: every number with its place in the new list (0: still in its half), the two that are compared now, whether all of it is done, and a choice made there
    get list() { return bars; }, get pair() { return running || rewind !== null ? null : pair(); }, get full() { return done === all && !move; }, pick, tap: visit,
    act() {
      if (d.still) { if (done === all) clear(); fresh = false; carry(true); if (done < all) d.button('Next'); return; }
      if (running) { running = false; d.button('Go on'); names(); return; }
      if (fresh || done === all) clear(); fresh = false; running = true; d.button('Pause'); names(); if (!move && rewind === null) carry(true);
    },
    tick(t, dt) {
      clock = t; let moved = false;
      if (rewind !== null) { for (const b of bars) b.v = b.from * (1 - ease((t - rewind) / .5 - (b.side ? 0 : .8))); moved = true; if (t - rewind >= .9) { rewind = null; if (running) carry(true); } }
      if (move) { const u = (t - move.at - move.look) / MOVE; if (u > 0) { move.b.v = ease(u); if (move.two) line = move.b.side ? 6 : 4; moved = true; } if (u >= 1) land(); }
      const two = running && !move?.look ? null : pair();
      for (const b of bars) {
        const up = two?.includes(b) && over[b.side] && !running ? .1 : 0; if (b.lift !== up) { b.lift = d.still ? up : Math.abs(up - b.lift) < .004 ? up : mix(b.lift, up, Math.min(1, dt * 14)); moved = true; }
        const slotted = b.k || b.last || 1; if (b.k) b.last = b.k; const x = mix(home(b), place(slotted - 1), b.v), y = TOP + (rewind === null ? Math.sin(b.v * Math.PI) * .5 : 0) + b.lift, z = mix(BACK, FRONT, b.v); b.block.position.set(x, y + b.h / 2, z);
        pin(b.tag, V(x, y + b.h, z + SIDE / 2), b.block.position, -9.6, 9, .94);
      }
      // a number does not show through a bar that passes in front of it
      const spots = bars.map((b) => ({ z: b.block.position.z, x: d.spot(b.block.position)[0], top: d.spot(V(b.block.position.x, b.block.position.y + b.h / 2, b.block.position.z + SIDE / 2))[1] })), near = SIDE * d.k * .8;
      bars.forEach((b, i) => { const s = spots[i]; b.tag.style.visibility = spots.some((o) => o.z > s.z + .05 && Math.abs(o.x - s.x) < near && o.top < s.top + 34 * d.k / 100) ? 'hidden' : ''; });
      if (code) pin(code, V(sheet.position.x - W / 2, H, sheet.position.z + .03), sheet.position);
      hint.hidden = !fresh || !!d.near || d.up(V(-1.4, 0, BACK)) < 1; const [hx, hy] = d.spot(V((home(bars[half - 1]) + home(front(1) ?? bars[half])) / 2, .62, BACK)); hint.style.transform = `translate(${hx}px, ${hy}px) translate(-50%, -50%)`;
      const shown = (running && move?.two) || pair(); marks.forEach((m, side) => { m.visible = !!shown; if (!shown) return; picks[side].classList.toggle('waits', d.covered > d.spot(V(home(shown[side]), TOP, BACK))[0]); const b = shown[side]; m.position.x = home(b); const [x, y, s] = d.spot(V(home(b), TOP, BACK + SIDE / 2)), w = Math.max(44, SIDE * d.k * s), h = Math.max(44, b.h * d.k * s); Object.assign(picks[side].style, { transform: `translate(${x - w / 2}px, ${y - h}px)`, width: `${w}px`, height: `${h}px` }); });
      lines.forEach((el, j) => el.classList.toggle('now', j === line)); if (code) code.lastChild.textContent = `${compared} comparison${compared === 1 ? '' : 's'}`; if (moved) d.shade();
    },
  };
}

export default { question: 'How does a computer sort a list?', action: 'Run it', mount, width: 11.2, phone: 4.2 };
