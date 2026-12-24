// The area under a curve. A sheet of the page's grid paper is bent into a hill, slices of board stand under it on a ruler, and the same slices are stacked beside the exact area.
// A slice is as tall as the curve at its left edge: too short while the curve climbs, too tall where it falls. Every number is worked out here.
// The curve is y = x(3 - x)(a + bx), so its exact area is 9a/2 + 27b/4. It opens with a = 0 and b = 1/2: y = x²(3 - x)/2, and 27/8.
import { C, T, V, clamp, ease, mat, mix } from '../desk.js';
import { cut, many, plate, print } from '../parts.js';

const END = 3, FIRST = 6, MOST = 96, FINE = 384, SMOOTH = 128, RED = 0xc4513c, BLUE = 0x4a6fbe, MISSED = [-404, 70], EXTRA = [160, 92];
// Seconds into a cut: the knife is at the first slice; every line has run down; the new slices start to move; they stand; all are blue again. JOIN puts six together again.
const GO = .6, CUT = 2.8, FIND = 3.6, MEET = 6.1, DONE = 6.5, JOIN = 1.1;
// Two arrangements, in units of the desk. U is 1 up, and ½ across; the ruler is FOOT high, and the slices stand on it from FRONT back by DEEP, with 0 at LEFT; POST is the upright ruler, TYPE the size of the digits.
// The two sums are W wide, TALL for each unit of area and THICK; `glow` lies behind the name of the exact one, the knife waits at `rest`. On a narrow page the sums lie behind the hill and the knife comes from outside.
const WIDE = { U: .84, FOOT: .2, FRONT: 4.65, DEEP: .85, LEFT: -4.18, POST: .27, TYPE: .125, W: 1, TALL: .43, THICK: .85, at: [3.33, .2, 4.65], glow: [.82, .56, .55, .35], rest: [1.36, .062, 3.3] };
const NARROW = { U: .61, FOOT: .24, FRONT: 5.25, DEEP: .56, LEFT: -1.83, POST: 0, TYPE: .155, W: .33, TALL: .86, THICK: .13, at: [-1.8, .33, 1.72], glow: [.25, 1.87, .165, .995], rest: [3.6, 1.2, 4.2] };
const spots = {};                                                        // what the labels point at just now

// Board or paper with something printed on it: `on` is how much ink there is `at` a place on the desk, or at `own` place on a thing one unit large, on a side that faces `way`.
const printed = (color, ink, on, more) => {
  const m = mat(color, more); m.customProgramCacheKey = () => on;
  m.onBeforeCompile = (s) => {
    s.uniforms.ink = { value: new T.Color(ink) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at, own, way;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 place = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        place = instanceMatrix * place;
      #endif
      at = (modelMatrix * place).xyz; own = position; way = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 at, own, way; uniform vec3 ink;
      float squares(vec2 q) { vec2 w = fwidth(q), e = abs(fract(q + .5) - .5) / w, g = abs(fract(q / 4. + .5) - .5) * 4. / w; return max((1. - smoothstep(.3, 1., min(e.x, e.y))) * .34, (1. - smoothstep(.45, 1.15, min(g.x, g.y))) * .62); }
      float hatch(float s) { return 1. - smoothstep(.45, 1.3, abs(fract(s) - .5) / fwidth(s)); }
      float rim(float q) { float w = max(fwidth(q), 1e-4); return (1. - smoothstep(.2, 1.1, (.5 - abs(q)) / w)) * clamp((1. / w - 3.) / 36., 0., .85); }`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, ink, ${on});`);
  };
  return m;
};
const num = (v) => v.toFixed(4), places = (v) => (v < .002 ? 4 : 3);

// The sign for it: a long S, for sum, from 0 to 3. Drawn, since the page's fonts have none.
function sign(high) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), H = 300, k = H / 2.3; canvas.width = 420; canvas.height = H; pen.fillStyle = '#1d2433';
  const spine = new T.CatmullRomCurve3([[1.0, .78], [.9, .97], [.72, .98], [.6, .74], [.54, .36], [.5, 0], [.46, -.36], [.4, -.74], [.28, -.98], [.1, -.97], [0, -.78]].map(([x, y]) => V(x, y)));
  const blot = (x, y, r) => { pen.beginPath(); pen.arc((x + .1) * k, H / 2 - y * k, r * k, 0, 7); pen.fill(); }; blot(.96, .79, .062); blot(.04, -.79, .062);
  for (let i = 0; i <= 600; i++) { const p = spine.getPointAt(i / 600); blot(p.x, p.y, .026 + .034 * Math.sin(i / 600 * Math.PI) ** 2); }
  pen.textBaseline = 'middle'; pen.font = '500 62px Newsreader, serif'; pen.fillText('3', 1.2 * k, 40); pen.fillText('0', .72 * k, H - 32); pen.font = 'italic 500 100px Newsreader, serif'; pen.fillText('y dx', 1.42 * k, H / 2 + 4);
  const map = new T.CanvasTexture(canvas); map.anisotropy = 8; map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(high * canvas.width / H, high), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })); m.userData.quiet = true; return m;
}

function mount(d) {
  const L = d.phone ? NARROW : WIDE, { U, FOOT, FRONT, DEEP, LEFT, POST, W, TALL, THICK } = L, X = 2 * U, SQUARE = U / 4, BACK = FRONT - DEEP, MIDDLE = FRONT - DEEP / 2, LIP = FRONT + .083;
  const wide = (x) => LEFT + x * X, high = (y) => FOOT + y * U; let a = 0, b = .5; const f = (x) => Math.max(0, x * (END - x) * (a + b * x)), exact = () => 4.5 * a + 6.75 * b;

  const sums = new T.Group(), knife = new T.Group(), flat = { flat: true }, quiet = { quiet: true }, both = { side: T.DoubleSide }; d.root.add(sums, knife);
  const into = (group) => (geometry, material, p, more = {}) => { const m = new T.Mesh(geometry, material); m.position.copy(p); Object.assign(m.userData, more); group.add(m); return m; };
  const add = into(d.root), beside = into(sums), part = into(knife), plain = (color) => new T.MeshBasicMaterial({ color, toneMapped: false, ...both });
  const crowd = (geometry, material, count, more = {}, group = d.root) => { const m = many(geometry, material, Array.from({ length: count }, () => ({ p: V(), c: 0xffffff }))); Object.assign(m.userData, more); group.add(m); return m; };
  const fill = (m, list) => { m.set(list); m.visible = list.length > 0; m.count = list.length; for (const o of m.children) o.count = list.length; };
  // Drawn as if a little further back, the more so the more edge-on: a side seen edge-on is thinner than a pixel and would show through what covers it.
  const back = (factor) => ({ polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: factor });

  // The rulers: one the slices stand on and, where there is room, one beside them.
  const board = (x, w, h, deep) => add(cut(w, h, deep, .012), mat(C.white), V(x + w / 2, h / 2, MIDDLE)), side = MIDDLE + .053, ticks = [], long = (i, most) => (i % most ? i % (most / 2) ? .05 : .07 : .1);
  const mark = (x, y, z, w, h) => ticks.push({ p: V(x, y, z), s: V(w, h, .001), c: C.ink }), digit = (i, x, y, z) => { const word = print(String(i), L.TYPE); word.position.set(x, y, z); d.root.add(word); };
  board(LEFT - (POST || .12), END * X + (POST || .12) + .12, FOOT, DEEP + .16);
  for (let i = 0; i <= 24; i++) mark(wide(i / 8), FOOT - long(i, 8) / 2, LIP, i % 8 ? .008 : .014, long(i, 8));
  for (let i = 0; i <= END; i++) digit(i, wide(i) + (i === END ? -L.TYPE * .85 : .025), FOOT * .36, LIP);
  if (POST) {
    board(LEFT - POST, POST, high(2.2), .1); for (const i of [1, 2]) digit(i, LEFT - POST + .04, high(i), side);
    for (let i = 1; i <= 8; i++) mark(LEFT - long(i, 4) / 2, high(i / 4), side, long(i, 4), i % 4 ? .008 : .014);
  }
  crowd(new T.BoxGeometry(1, 1, 1), plain(0xffffff), ticks.length, quiet).set(ticks);

  // The slices, printed with the grid they were cut from; the lines that cut them; and a mark where each left edge has to touch the curve.
  const boards = crowd(new T.BoxGeometry(1, 1, 1), printed(0xffffff, BLUE, `max(squares((at.xy - vec2(${num(LEFT)}, ${num(FOOT)})) / ${num(SQUARE)}) * step(.5, way.z), rim(own.x) * step(abs(way.x), .5))`, back(1)), MOST);
  const cores = crowd(new T.BoxGeometry(1, 1, 1), mat(C.soft, back(1)), MOST, flat);   // a little smaller, behind the slits while they stand apart
  const blades = crowd(new T.BoxGeometry(1, 1, 1), mat(C.yellow, { roughness: 1 }), MOST / 2, flat), dots = crowd(new T.CircleGeometry(1, 24), plain(0xffffff), 48, quiet);

  // A flat shape that is worked out again whenever the curve or the slices change: `rows` pairs of points, joined up.
  const web = (material, rows, z, joined, more) => {
    const g = new T.BufferGeometry(), index = []; for (let i = 0; i < rows - 1; i += joined ? 1 : 2) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(rows * 6), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: rows * 2 }, () => [0, 0, 1]).flat(), 3)); g.setIndex(index);
    add(g, material, V(0, 0, z), more).frustumCulled = false; return g.attributes;
  };
  const missed = web(printed(C.rose, RED, 'hatch((at.x - at.y) / .06)', both), FINE * 2, FRONT + .003, false, flat), extra = web(printed(C.navy, BLUE, 'hatch((at.x + at.y) / .06)', both), FINE * 2, FRONT + .003, false, flat);
  // The paper, and its near and far edge in ink: the near one is the curve.
  const sheet = web(printed(C.white, BLUE, `squares((at.xz - vec2(${num(LEFT)}, ${num(FRONT)})) / ${num(SQUARE)}) * .8`, both), SMOOTH + 1, 0, true, { bare: true });
  const [near, far] = [FRONT + .012, BACK].map((z) => web(plain(C.ink), SMOOTH + 1, z, true, quiet).position);

  // The sums: the slices again, one on the other, and beside them the exact area.
  sums.position.set(...L.at); sums.rotation.z = d.phone ? -Math.PI / 2 : 0; sums.updateMatrixWorld();
  beside(cut(W * 2 + .24, .2, THICK + .16, .012), mat(C.white), V(0, -.1, -THICK / 2));
  const pile = beside(cut(W, 1, THICK), mat(C.blue), V(-W / 2, 0, -THICK / 2)), whole = beside(cut(W, 1, THICK), printed(C.white, BLUE, `squares((at.xy - vec2(${num(L.at[0])}, ${num(L.at[1])})) / ${num(TALL / 4)}) * step(.5, way.z) * .7`), V(W / 2, 0, -THICK / 2));
  const short = beside(new T.PlaneGeometry(W, 1), printed(C.rose, RED, 'hatch((at.x - at.y) / .06)'), V(-W / 2, 0, .004), flat), layers = crowd(new T.BoxGeometry(1, 1, 1), printed(0xffffff, BLUE, 'min(.85, rim(own.y) * (1. + 2. * abs(way.x))) * step(abs(way.y), .5)'), MOST, flat, sums);
  const glow = beside(new T.PlaneGeometry(L.glow[0], L.glow[1]), mat(C.yellow, { roughness: 1 }), V(L.glow[2], L.glow[3], .003), flat); glow.visible = false;
  const scale = d.phone ? [] : [1, 2, 3].map((i) => { const word = print(String(i), .1, { color: '#4a6fbe' }); word.position.set(.025, i * TALL + .05, .006); sums.add(word); return word; });   // the units of area, on their lines
  if (!d.phone) { const name = sign(.5); name.position.set(W / 2 + .03, .33, .006); sums.add(name); }

  // The knife lies beside the hill, and goes along the tops of the slices to cut them. Its place is that of its tip; its handle points along its own y, and the flat of its blade faces its own z.
  const round = (r, from, to, color, more) => part(new T.CylinderGeometry(r, r, to - from, 28), mat(color), V(0, (from + to) / 2, 0), more);
  part(plate([[.04, 0], [.04, .4], [-.03, .4], [-.03, .33], [-.054, .3], [-.054, .21]], .03, .008), mat(C.white), V()); round(.05, .37, .43, C.white); round(.06, .43, .73, C.navy); round(.051, .73, 1.32, C.sky);
  for (let i = 0; i < 4; i++) round(.0615, .475 + i * .062, .5 + i * .062, C.white, flat);
  const reach = part(new T.CylinderGeometry(.16, .16, 1.5), plain(C.ink), V(0, .68, 0), quiet); reach.visible = false;   // what a pointer has to touch: a little more than the knife
  const pose = (along, face) => { const y = V(...along).normalize(), x = y.clone().cross(V(...face)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
  const lying = pose([.36, 0, .93], [0, 1, 0]), held = pose([.62, .62, .4], [.3, -.3, -1]), rest = V(...L.rest);

  const text = (kind, words = '') => { const el = d.names.appendChild(document.createElement('span')); el.className = kind; el.textContent = words; el.setAttribute('aria-hidden', 'true'); return el; };
  const pin = (el, p, ax = -50, ay = -50, least = .82) => { const [x, y, s] = d.spot(p); el.style.transform = `translate(${x}px, ${y}px) scale(${d.phone ? 1 : Math.max(least, s * d.k / 125)}) translate(${ax}%, ${ay}%)`; };
  const sum = text('sum on-blue'), right = text('sum'), count = text('tag on-blue'), off = text('tag off'), same = text('tag', 'exact'), formula = text('formula'), less = text('share off'), more = text('share'), shares = Array.from({ length: FIRST * 2 }, () => text('share'));

  // The hand: a grip on the top of the curve. Two sliders do the same from the keyboard.
  const grip = d.names.appendChild(document.createElement('div')), top = { x: 2, y: 2 }; grip.className = 'grip'; grip.dataset.touch = '';
  const slider = (key, min, max, label, help) => {
    const el = grip.appendChild(document.createElement('input')); Object.assign(el, { type: 'range', min, max, step: .05, value: top[key] }); el.setAttribute('aria-label', label);
    el.addEventListener('input', () => { bend(key === 'x' ? +el.value : top.x, key === 'y' ? +el.value : top.y); d.wake(); }); el.addEventListener('focus', () => idle() && say(help)); el.addEventListener('blur', () => idle() && say()); return el;
  };
  const across = slider('x', 1, 2, 'Where the curve is highest', 'Arrow keys move the top left or right'), upward = slider('y', .7, 2, 'How high the curve goes', 'Arrow keys make the curve higher or lower'); grip.append(document.createElement('i'));

  // `n` slices stand; `time` runs while they are cut, `merge` while six are put together again, `after` when the finest stand.
  let n = FIRST, time = -1, merge = -1, after = -1, pace = 1, last = 0, stale = true, hold = null, used = false, told = null, cast = '';
  const say = (words = null) => { if (words !== told) d.say(told = words); }, idle = () => time < 0 && merge < 0;

  // Bends the curve so that its top is at (x, y): it is that high there, and level. a and b are kept to two places, so that the formula shown is the curve drawn.
  function bend(x, y) {
    top.x = clamp(x, 1, 2); top.y = clamp(y, .7, 2); const p = top.x, tall = p * (END - p), slope = END - 2 * p, turn = 2 * END * p - END * p * p, k = top.y / tall / (turn - p * slope);
    b = Math.round(-slope * k * 100) / 100; a = Math.max(Math.round(turn * k * 100) / 100, -END * b, 0); used = stale = true; if (idle()) say('Any curve will do: the slices follow it');
  }
  const written = () => { const [p, q] = [a, Math.abs(b)].map((v) => String(+v.toFixed(2))); return a && b ? `y = x(3 − x)(${p} ${b < 0 ? '−' : '+'} ${q}x)` : a ? `y = ${p}x(3 − x)` : `y = ${b === .5 ? '½' : q}x²(3 − x)`; };

  // The slices as they stand now, from left to right: left edge, width and height; `cut` is how far a line has come down its middle, `mark` how much of that line is left at its right, `now` how much it is changing.
  function slices() {
    const list = [], push = (x, w, h, more) => list.push({ x, w, h, cut: 0, mark: 0, now: 0, ...more }), w = END / n;
    if (merge >= 0) for (let i = 0; i < MOST; i++) push(i * END / MOST, END / MOST, mix(f(i * END / MOST), f(Math.floor(i * FIRST / MOST) * END / FIRST), ease(merge / JOIN)));
    else for (let i = 0; i < n; i++) {
      const x = i * w, h = f(x), cut = ease((time - GO - (x + w / 2) / END * (CUT - GO - .5)) / .5); if (cut < 1) { push(x, w, h, { cut }); continue; }
      const now = ease((time - CUT) / .2) * (1 - ease((time - DONE + .2) / .2)); push(x, w / 2, h, { mark: 1 - ease((time - CUT) / .4) }); push(x + w / 2, w / 2, mix(h, f(x + w / 2), ease((time - FIND) / (MEET - FIND))), { now });
    }
    return list;
  }

  // The slices, the lines that cut them, the marks where they have to touch the curve, and the stack. Each reaches a hair into the next, so that no crack is left between them. Gives back how tall they stand.
  const blue = new T.Color(C.blue), yellow = new T.Color(C.yellow);
  function setSlices(list, seen) {
    const own = [], inner = [], lines = [], touch = [], stack = [], size = list.length; let up = 0;
    list.forEach(({ x, w, h, cut, mark, now }, i) => {
      const tall = Math.max(.004, h * U), t = w * h * TALL, c = now ? blue.clone().lerp(yellow, now).getHex() : C.blue, end = x + w;
      own.push({ p: V(wide(x + w / 2), FOOT + tall / 2, MIDDLE), s: V(w * X + .002 - now * Math.min(.04, w * X * .16), tall, DEEP), c }); if (time > CUT) inner.push({ p: V(wide(x + w / 2), FOOT + tall / 2 - .01, MIDDLE - .005), s: V(w * X, Math.max(.001, tall - .02), DEEP - .01) }); if (t) stack.push({ p: V(-W / 2, up + t / 2, -THICK / 2), s: V(W + .004, t, THICK + .004), c }); up += t;
      if (cut || mark) { const l = (cut || 1) * (tall + .01); lines.push({ p: V(wide(cut ? x + w / 2 : end), FOOT + tall + .01 - l / 2, MIDDLE), s: V(Math.min(.026, w * X * .3) * (cut ? 1 : mark), l, DEEP + .012) }); }
      if (i && size <= 24 && (size <= 12 || now)) for (const [r, z, c] of [[1, .014, C.ink], [.6, .016, now ? C.yellow : 0xffffff]]) touch.push({ p: V(wide(x), high(f(x)) + .014, FRONT + z), s: Math.min(.036, w * X * .16) * r, c });
      // The labels point into the gap over the slice that ends at 1, and into the one under the last.
      const inside = seen ? V(wide(x + w * .72), high((h + f(x + w * .72)) / 2), FRONT) : null; if (Math.abs(end - 1) < 1e-6) spots.missed = inside; if (i === size - 1) spots.extra = inside;
      // The first six say how large they are, on themselves and in the stack, where there is room.
      if (i < FIRST) for (const [el, p, room] of [[shares[i], V(wide(i ? x + w * .48 : .16), FOOT + .13, FRONT), i ? Math.min(h, f(x + w * .8)) > .3 : f(.25) < .1], [shares[i + FIRST], sums.localToWorld(V(-W / 2, up - t / 2)), t > .115 && !d.phone]]) { el.hidden = !room || size > FIRST || time >= 0; el.textContent = h ? (w * h).toFixed(3) : '0'; pin(el, p, -50, -50, .89); }
    });
    fill(boards, own); fill(cores, inner); fill(blades, lines); fill(dots, touch); fill(layers, stack); return own.map((one) => one.s.y);
  }

  // What is missed and what is too much, between the tops of the slices and the curve; and the paper, which ends at the brow, where the slices come to stand above it. Gives back how much is too much.
  function setCurve(list) {
    let brow = top.x, over = 0;
    for (let i = 0, k = 0; i < FINE; i++) {
      const x1 = i / FINE * END, x2 = (i + 1) / FINE * END; while (list[k].x + list[k].w < x2 - 1e-6) k++;
      const h = high(list[k].h), y1 = high(f(x1)), y2 = high(f(x2)), l = wide(x1), r = wide(x2); if (y2 > h + 1e-4) brow = Math.max(brow, x2); over += Math.max(0, h - (y1 + y2) / 2) / U * END / FINE;
      missed.position.array.set([l, h, 0, l, Math.max(h, y1), 0, r, h, 0, r, Math.max(h, y2), 0], i * 12); extra.position.array.set([l, Math.min(h, y1), 0, l, h, 0, r, Math.min(h, y2), 0, r, h, 0], i * 12);
    }
    const at = (x) => { const e = 1e-3; return [wide(x), high(f(x)) + .014, V(-(f(x + e) - f(x - e)) * U, X * e * 2, 0).normalize()]; };
    const line = (to, i, [x, y, way], r) => to.array.set([x - way.x * r, y - way.y * r, 0, x + way.x * r, y + way.y * r, 0], i * 6);
    for (let i = 0; i <= SMOOTH; i++) {
      const here = at(i / SMOOTH * brow), [x, y, way] = here; line(far, i, here, .0055); line(near, i, at(i / SMOOTH * END), .018);
      sheet.position.array.set([x, y, FRONT + .002, x, y, BACK], i * 6); sheet.normal.array.set([way.x, way.y, 0, way.x, way.y, 0], i * 6);
    }
    for (const one of [missed.position, extra.position, sheet.position, sheet.normal, near, far]) one.needsUpdate = true; return over;
  }

  // The two sums side by side, and everything that is said in words and numbers.
  function setWords(size, total, over, seen) {
    const all = exact(), gone = all - total, k = places(gone), long = all * TALL, [ours, real, wrong] = [total, all, gone].map((v) => v.toFixed(k));
    for (const [m, from, to] of [[pile, 0, total - .01], [whole, 0, all], [short, total, all]]) { m.scale.y = Math.max(1e-4, to - from) * TALL; m.position.y = (from + to) / 2 * TALL; }
    scale.forEach((word, i) => { word.visible = i + 1.3 < all; });
    const put = (el, words, x, y, z, ax, ay) => { el.textContent = words; pin(el, sums.localToWorld(V(x, y, z)), ax, ay); };
    if (d.phone) { put(count, `${size} slices`, -W / 2, .1, 0, 0); put(sum, ours, -W / 2, 1.14, 0, 0); put(same, 'exact', W / 2, .1, 0, 0); put(right, real, W / 2, 1.14, 0, 0); put(off, `off by ${wrong}`, -W / 2, long + .12, 0, 0); }
    else { put(sum, ours, -W / 2, long + .07, -THICK, -50, -100); put(right, real, W / 2, long + .07, -THICK, -50, -100); put(count, `${size} slices`, -W - .05, -.1, .083, 0); put(off, `off by ${wrong}`, .08, -.1, .083); put(same, 'exact', W + .05, -.1, .083, -100); }
    // Under the two labels, how much: the one less the other is what the sum is off by.
    for (const [el, v, [x, y], way] of [[less, over + gone, MISSED, -1], [more, over, EXTRA, 1]]) { el.hidden = !seen || d.phone; el.textContent = v.toFixed(k); el.style.transform = `translate(${d.W / 2 + x * d.k / 100 + way * 8}px, ${d.F + y * d.k / 100 + 11}px) translate(${way < 0 ? -100 : 0}%, 0)`; }
    formula.hidden = d.phone && used; formula.textContent = written(); pin(formula, V(LEFT + (POST ? .2 : 0), high(d.phone ? 2.45 : 2.62), FRONT), 0);
    spots.top = V(wide(top.x), high(f(top.x)) + .014, FRONT); spots.hint = used ? null : spots.top; const [x, y] = d.spot(spots.top); grip.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    for (const [el, v, where] of [[across, top.x, 'at '], [upward, top.y, 'height ']]) { el.value = v; el.setAttribute('aria-valuetext', `${where}${v.toFixed(2)}. Exact area ${all.toFixed(3)}, ${size} slices make ${total.toFixed(3)}`); }
  }

  // The knife is over each slice's middle when that is cut, so the height it wants there is the curve's half a slice back. Gives back what moved it.
  function setKnife() {
    const lift = time < 0 ? 0 : ease(time / GO) * (1 - ease((time - CUT + .4) / .9)), x = clamp((time - GO) / (CUT - GO - .5)) * END;
    knife.position.lerpVectors(rest, V(wide(x), high(f(x - END / n / 2)) + .02, FRONT + .04), lift); knife.position.y += Math.sin(lift * Math.PI) * .4; knife.quaternion.slerpQuaternions(lying, held, lift); return [lift, x];
  }

  function paint() {
    const list = slices(), size = list.length, seen = size < MOST || time >= 0, total = list.reduce((s, one) => s + one.w * one.h, 0);
    const form = [...setSlices(list, seen), ...setKnife()].map(num).join(); setWords(size, total, setCurve(list), seen);
    if (form !== cast) { cast = form; d.shade(); }   // the shadows are thrown again only when what throws them has moved
  }

  // One press cuts every slice in two; after the finest it starts again.
  const gap = () => exact() - Array.from({ length: n }, (_, i) => f(i * END / n) * END / n).reduce((s, v) => s + v, 0);
  function settle() { n *= 2; time = -1; stale = true; const now = gap(), k = places(now); say(`${n} slices. Off by ${now.toFixed(k)}, it was ${last.toFixed(k)}`); d.button(n === MOST ? 'Start again' : 'Cut it thinner'); if (n === MOST) after = 0; }
  function begin() { n = FIRST; merge = -1; stale = true; say(); d.button('Cut it thinner'); }
  function finest() { after = -1; glow.visible = stale = true; say('Infinitely thin is exact: an integral'); }
  // The outline of what stands side by side is further back again, so that it shows round them all and not between them.
  d.dress(d.root); const pen = Object.assign(pile.children[0].material.clone(), back(8)); for (const m of [boards, pile, whole]) m.children[0].material = pen; boards.children[0].geometry = cut(1, 1, 1);

  return {
    size() { stale = true; },
    act() {
      if (merge >= 0) begin(); else if (time >= 0) { settle(); if (n === MOST) return; }   // a press while something is under way finishes that first
      if (n === MOST) { after = -1; glow.visible = false; stale = true; if (d.still) begin(); else { merge = 0; say('Six thick slices again'); } return; }
      last = gap(); if (d.still) { settle(); if (n === MOST) finest(); } else { time = 0; pace = n === FIRST ? 1 : 1.35; }
    },
    tick(t, dt) {
      if (time >= 0 && dt) { time += dt * pace; stale = true; if (time >= DONE) settle(); else say(time < CUT ? 'Cut every slice in two' : 'Each left edge must touch the curve'); }
      if (merge >= 0 && dt) { merge += dt; stale = true; if (merge > JOIN) begin(); }
      if (after >= 0 && dt) { after += dt; if (after > 6) finest(); else if (after > 3) say('Thinner slices, smaller mistakes'); }
      if (stale) { stale = false; paint(); }
    },
    move(x, y) { d.stage.classList.toggle('on-knife', !!d.hit(x, y, [reach])); },
    leave() { d.stage.classList.remove('on-knife'); },
    // Pressing the knife cuts too.
    press(x, y) { const [gx, gy] = d.spot(spots.top); if (Math.hypot(x - gx, y - gy) > 26) { if (d.hit(x, y, [reach])) d.act(); return false; } hold = [gx - x, gy - y]; d.stage.classList.add('holding'); return true; },
    drag(x, y) { const [ox, oy, s] = d.spot(V(LEFT, FOOT, FRONT)); bend((x + hold[0] - ox) / X / d.k / s, (oy - y - hold[1]) / U / d.k / s); },
    drop() { hold = null; d.stage.classList.remove('holding'); if (idle()) say(); },
    off() { d.stage.classList.remove('holding', 'on-knife'); },
  };
}

export default {
  question: 'How do you find the area under a curve?', action: 'Cut it thinner', mount, width: 11.2, phone: 4.6,
  labels: [
    { text: 'Missed', at: () => spots.missed, pos: MISSED, phone: { pos: [-178, 180] } }, { text: 'Too much', at: () => spots.extra, pos: EXTRA, phone: { pos: [225, 157] } }, { text: 'Drag the curve', at: () => spots.hint, pos: [34, 25], phone: { pos: [79, 133] } },
  ],
};
