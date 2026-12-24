// The area under a curve: a sheet of the page's grid paper bent into a hill, slices of board standing under it on a ruler, and the same slices stacked beside the exact area.
// A slice is as tall as the curve at its left edge: too short while the curve climbs, too tall where it falls. Every number is worked out here.
// The curve is y = x(3 - x)(a + bx), so its exact area is 9a/2 + 27b/4; it opens with a = 0 and b = 1/2, which is y = x²(3 - x)/2 and 27/8.
import { C, T, V, clamp, ease, mat, mix } from '../desk.js';
import { cut, many, print } from '../parts.js';

const END = 3, FIRST = 6, MOST = 96, FINE = 384, SMOOTH = 128, RED = 0xc4513c, BLUE = 0x4a6fbe;
const CUT = 2.2, FIND = 2.9, MEET = 5, DONE = 5.6;                        // seconds: the lines have run across; the new slices start to move; they stand; their yellow is gone
const spots = {};                                                        // what the labels point at just now

// Board or paper with something printed on it: `on` works out how much ink there is at the place `at` on the desk, on a side that faces `way`.
const printed = (color, ink, on, more) => {
  const m = mat(color, more); m.customProgramCacheKey = () => on;
  m.onBeforeCompile = (s) => {
    s.uniforms.ink = { value: new T.Color(ink) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at, way;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 place = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        place = instanceMatrix * place;
      #endif
      at = (modelMatrix * place).xyz; way = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 at, way; uniform vec3 ink;
      float squares(vec2 q) { vec2 w = fwidth(q), e = abs(fract(q + .5) - .5) / w, g = abs(fract(q / 4. + .5) - .5) * 4. / w; return max((1. - smoothstep(.3, 1., min(e.x, e.y))) * .34, (1. - smoothstep(.45, 1.15, min(g.x, g.y))) * .62); }
      float hatch(float s) { return 1. - smoothstep(.45, 1.3, abs(fract(s) - .5) / fwidth(s)); }`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, ink, ${on});`);
  };
  return m;
};
const num = (v) => v.toFixed(4), places = (v) => (v < .002 ? 4 : 3);

// The sign for it: a long S, for sum, from 0 to 3. Drawn, since the page's fonts have none.
function sign(high) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), H = 300, k = H / 2.3; canvas.width = 420; canvas.height = H; pen.fillStyle = '#1d2433';
  const spine = new T.CatmullRomCurve3([[1.0, .78], [.9, .97], [.72, .98], [.6, .74], [.54, .36], [.5, 0], [.46, -.36], [.4, -.74], [.28, -.98], [.1, -.97], [0, -.78]].map(([x, y]) => V(x, y)));
  for (let i = 0; i <= 600; i++) { const p = spine.getPointAt(i / 600), r = .026 + .034 * Math.sin(i / 600 * Math.PI) ** 2; pen.beginPath(); pen.arc((p.x + .1) * k, H / 2 - p.y * k, r * k, 0, 7); pen.fill(); }
  for (const [x, y] of [[.96, .79], [.04, -.79]]) { pen.beginPath(); pen.arc((x + .1) * k, H / 2 - y * k, .062 * k, 0, 7); pen.fill(); }
  pen.textBaseline = 'middle'; pen.font = '500 62px Newsreader, serif'; pen.fillText('3', 1.2 * k, 40); pen.fillText('0', .72 * k, H - 32); pen.font = 'italic 500 100px Newsreader, serif'; pen.fillText('y dx', 1.42 * k, H / 2 + 4);
  const map = new T.CanvasTexture(canvas); map.anisotropy = 8; map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(high * canvas.width / H, high), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })); m.userData.quiet = true; return m;
}

function mount(d) {
  const U = .87, X = 2 * U, SQUARE = U / 4, FOOT = .2, FRONT = 4.6, DEEP = .85, BACK = FRONT - DEEP, MIDDLE = FRONT - DEEP / 2, LIP = FRONT + .083, POST = .27, LEFT = -4.46 + POST;   // four squares of the paper are 1 up and ½ across
  const wide = (x) => LEFT + x * X, high = (y) => FOOT + y * U;
  let a = 0, b = .5; const f = (x) => Math.max(0, x * (END - x) * (a + b * x)), exact = () => 4.5 * a + 6.75 * b;
  const add = (geometry, material, p, more = {}) => { const m = new T.Mesh(geometry, material); m.position.copy(p); Object.assign(m.userData, more); d.root.add(m); return m; };
  const crowd = (geometry, material, count, more = {}) => { const m = many(geometry, material, Array.from({ length: count }, () => ({ p: V(), c: 0xffffff }))); Object.assign(m.userData, more); d.root.add(m); return m; };
  const fill = (m, list) => { m.set(list); m.visible = list.length > 0; m.count = list.length; for (const o of m.children) o.count = list.length; };
  const plain = (color) => new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide });

  // The rulers: one the slices stand on, one beside them.
  const board = (x, w, h, deep = DEEP + .16) => add(cut(w, h, deep, .012), mat(C.white), V(x + w / 2, h / 2, MIDDLE)), side = MIDDLE + .053, ticks = [];
  const mark = (p, w, h) => ticks.push({ p, s: V(w, h, .001), c: C.ink }), digit = (i, x, y, z) => { const word = print(String(i), .125); word.position.set(x, y, z); d.root.add(word); };
  board(LEFT - POST, END * X + POST + .12, FOOT); board(LEFT - POST, POST, high(2.2), .1);
  for (let i = 0; i <= 24; i++) { const long = i % 8 ? i % 4 ? .05 : .07 : .1; mark(V(wide(i / 8), FOOT - long / 2, LIP), i % 8 ? .008 : .014, long); }
  for (let i = 1; i <= 8; i++) { const long = i % 4 ? i % 2 ? .05 : .07 : .1; mark(V(LEFT - long / 2, high(i / 4), side), long, i % 4 ? .008 : .014); }
  for (let i = 0; i <= END; i++) digit(i, wide(i) + (i === END ? -.13 : .025), .072, LIP);
  for (const i of [1, 2]) digit(i, LEFT - POST + .04, high(i), side);
  crowd(new T.BoxGeometry(1, 1, 1), plain(0xffffff), ticks.length, { quiet: true }).set(ticks);

  // The slices, printed with the grid they were cut from, and the lines that cut them.
  const boards = crowd(cut(1, 1, 1), printed(0xffffff, BLUE, `squares((at.xy - vec2(${num(LEFT)}, ${num(FOOT)})) / ${num(SQUARE)}) * step(.5, way.z)`), MOST), blades = crowd(new T.BoxGeometry(1, 1, 1), mat(C.yellow, { roughness: 1 }), MOST / 2, { flat: true });

  // A flat shape that is worked out again whenever the curve or the slices change: `rows` pairs of points, joined up.
  const web = (material, rows, z, joined, more) => {
    const g = new T.BufferGeometry(), index = []; for (let i = 0; i < rows - 1; i += joined ? 1 : 2) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(rows * 6), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: rows * 2 }, () => [0, 0, 1]).flat(), 3)); g.setIndex(index);
    add(g, material, V(0, 0, z), more).frustumCulled = false; return g.attributes;
  };
  const both = { side: T.DoubleSide }, missed = web(printed(C.rose, RED, 'hatch((at.x - at.y) / .06)', both), FINE * 2, FRONT + .003, false, { flat: true }), extra = web(printed(C.navy, BLUE, 'hatch((at.x + at.y) / .06)', both), FINE * 2, FRONT + .003, false, { flat: true });
  // The paper, and its near and far edge in ink: the near one is the curve.
  const sheet = web(printed(C.white, BLUE, `squares((at.xz - vec2(${num(LEFT)}, ${num(FRONT)})) / ${num(SQUARE)}) * .8`, both), SMOOTH + 1, 0, true, { bare: true });
  const edges = [[FRONT + .012, .018], [BACK, .0055]].map(([z, r]) => ({ r, place: web(plain(C.ink), SMOOTH + 1, z, true, { quiet: true }).position }));

  // The sum: the slices again, one on the other, beside the exact area.
  const W = 1, B = 4.46 - .12 - W / 2, A = B - W, TALL = .43; board(A - W / 2 - .12, W * 2 + .24, FOOT);
  const pile = add(cut(W, 1, DEEP), mat(C.blue), V(A, 0, MIDDLE)), whole = add(cut(W, 1, DEEP), printed(C.white, BLUE, `squares((at.xy - vec2(${num(B - W / 2)}, ${num(FOOT)})) / ${num(TALL / 4)}) * step(.5, way.z) * .7`), V(B, 0, MIDDLE));
  const short = add(new T.PlaneGeometry(W, 1), printed(C.rose, RED, 'hatch((at.x - at.y) / .06)'), V(A, 0, FRONT + .004), { flat: true }), layers = crowd(new T.PlaneGeometry(1, 1), mat(0xffffff), MOST, { flat: true }), seams = crowd(new T.PlaneGeometry(1, 1), plain(0xffffff), MOST, { quiet: true });
  const name = sign(.5), glow = add(new T.PlaneGeometry(.86, .3), mat(C.yellow, { roughness: 1 }), V(B, FOOT + .27, FRONT + .003), { flat: true }); name.position.set(B, FOOT + .36, FRONT + .006); d.root.add(name); glow.visible = false;

  const text = (kind) => { const el = d.names.appendChild(document.createElement('span')); el.className = kind; el.setAttribute('aria-hidden', 'true'); return el; };
  const pin = (el, p, ax = -50, ay = -50) => { const [x, y, s] = d.spot(p); el.style.transform = `translate(${x}px, ${y}px) scale(${s * d.k / 125}) translate(${ax}%, ${ay}%)`; };
  const sum = text('sum'), all = text('sum'), count = text('tag'), off = text('tag off'), same = text('tag'), shares = Array.from({ length: FIRST * 2 }, () => text('share')), formula = text('formula'); same.textContent = 'exact';

  // The hand: a grip on the top of the curve. Two sliders do the same from the keyboard.
  const grip = d.names.appendChild(document.createElement('div')), top = { x: 2, y: 2 }; grip.className = 'grip'; grip.dataset.touch = '';
  const slider = (label, key, min, max) => { const el = grip.appendChild(document.createElement('input')); Object.assign(el, { type: 'range', min, max, step: .05, value: top[key] }); el.setAttribute('aria-label', label); el.addEventListener('input', () => { bend(key === 'x' ? +el.value : top.x, key === 'y' ? +el.value : top.y); d.wake(); }); return el; };
  const across = slider('Where the curve is highest', 'x', 1, 2), upward = slider('How high the curve goes', 'y', .7, 2); grip.insertAdjacentHTML('beforeend', '<i></i>');

  let n = FIRST, time = -1, pace = 1, last = 0, merge = -1, stale = true, held = null, used = false, told;
  const say = (words) => { if (words !== told) d.say(told = words); };

  // The curve with its top at (x, y); a and b are kept to two places, so that the formula shown is the curve drawn.
  function bend(x, y) {
    top.x = clamp(x, 1, 2); top.y = clamp(y, .7, 2); const p = top.x, A1 = END - 2 * p, B1 = 2 * END * p - END * p * p, A0 = p * (END - p), k = top.y / (A0 * B1 - p * A0 * A1);
    b = Math.round(-A1 * k * 100) / 100; a = Math.max(Math.round(B1 * k * 100) / 100, -END * b, 0); used = stale = true; if (time < 0 && merge < 0) say('Any curve will do: the slices follow it');
  }
  const written = () => { const [p, q] = [a, Math.abs(b)].map((v) => String(+v.toFixed(2))); return a && b ? `y = x(3 − x)(${p} ${b < 0 ? '−' : '+'} ${q}x)` : a ? `y = ${p}x(3 − x)` : `y = ${b === .5 ? '½' : q}x²(3 − x)`; };

  // The slices as they stand now, from left to right: left edge, width and height; `cut` is how far a line has come down its middle, `mark` how much of that line is left at its right, `now` how much it is changing.
  function slices() {
    const list = [], push = (x, w, h, more) => list.push({ x, w, h, cut: 0, mark: 0, now: 0, ...more }), w = END / n;
    if (merge >= 0) for (let i = 0; i < MOST; i++) push(i * END / MOST, END / MOST, mix(f(i * END / MOST), f(Math.floor(i * FIRST / MOST) * END / FIRST), ease(merge / 1.1)));
    else for (let i = 0; i < n; i++) {
      const x = i * w, h = f(x), cut = time < 0 ? 0 : ease((time - i / n * (CUT - .6)) / .6); if (cut < 1) { push(x, w, h, { cut }); continue; }
      const now = ease((time - CUT) / .4) * (1 - ease((time - MEET) / (DONE - MEET))); push(x, w / 2, h, { mark: 1 - ease((time - CUT) / .4) }); push(x + w / 2, w / 2, mix(h, f(x + w / 2), ease((time - FIND) / (MEET - FIND))), { now });
    }
    return list;
  }

  const blue = new T.Color(C.blue), yellow = new T.Color(C.yellow);
  function paint() {
    const list = slices(), size = list.length, seen = size < MOST || time >= 0, total = list.reduce((s, one) => s + one.w * one.h, 0), rest = exact() - total, own = [], lines = [], bands = [], cuts = []; let up = FOOT, red = 0, over = 0;
    list.forEach(({ x, w, h, cut, mark, now }, i) => {
      const tall = Math.max(.004, h * U), t = w * h * TALL, c = now ? blue.clone().lerp(yellow, now).getHex() : C.blue, line = cut || mark, r = Math.min(.026, w * X * .3);
      own.push({ p: V(wide(x + w / 2), FOOT + tall / 2, MIDDLE), s: V(w * X, tall, DEEP), c });
      if (line) { const l = (cut || 1) * (tall + .01); lines.push({ p: V(wide(x + (cut ? w / 2 : w)), FOOT + tall + .01 - l / 2, MIDDLE), s: V(cut ? r : r * mark, l, DEEP + .012) }); }
      if (now && t) bands.push({ p: V(A, up + t / 2, FRONT + .002), s: V(W, t, 1), c }); up += t; if (i < size - 1 && t) cuts.push({ p: V(A, up, FRONT + .003), s: V(W, Math.min(.0075, t * .16), 1), c: BLUE });
      if (i < FIRST) for (const [el, p, shown] of [[shares[i], V(wide(i ? x + w / 2 : .16), FOOT + .13, FRONT), h > .2 || !i], [shares[i + FIRST], V(A, up - t / 2, FRONT), t > .115]]) { el.hidden = !shown || size > FIRST || time >= 0; if (!el.hidden) { el.textContent = h ? (w * h).toFixed(3) : '0'; pin(el, p); } }
      const rise = f(x + w) - h; if (rise > red) { red = rise; spots.missed = V(wide(x + w * .7), high(mix(h, f(x + w * .7), .5)), FRONT); } if (-rise > over) { over = -rise; spots.extra = V(wide(x + w * .72), high(mix(h, f(x + w * .72), .5)), FRONT); }
    });
    if (!seen) spots.missed = spots.extra = null;
    fill(boards, own); fill(blades, lines); fill(layers, bands); fill(seams, cuts);
    for (let i = 0, k = 0; i < FINE; i++) {
      const x1 = i / FINE * END, x2 = (i + 1) / FINE * END; while (list[k].x + list[k].w < x2 - 1e-6) k++;
      const h = high(list[k].h), y1 = high(f(x1)), y2 = high(f(x2)), l = wide(x1), r = wide(x2);
      missed.position.array.set([l, h, 0, l, Math.max(h, y1), 0, r, h, 0, r, Math.max(h, y2), 0], i * 12); extra.position.array.set([l, Math.min(h, y1), 0, l, h, 0, r, Math.min(h, y2), 0, r, h, 0], i * 12);
    }
    for (let i = 0; i <= SMOOTH; i++) {
      const x = i / SMOOTH * END, e = 1e-3, way = V(-(f(x + e) - f(x - e)) * U, X * e * 2, 0).normalize(), px = wide(x), py = high(f(x)) + .014;
      sheet.position.array.set([px, py, FRONT + .002, px, py, BACK], i * 6); sheet.normal.array.set([way.x, way.y, 0, way.x, way.y, 0], i * 6);
      for (const { r, place } of edges) place.array.set([px - way.x * r, py - way.y * r, 0, px + way.x * r, py + way.y * r, 0], i * 6);
    }
    for (const one of [missed.position, extra.position, sheet.position, sheet.normal, ...edges.map((e) => e.place)]) one.needsUpdate = true;
    const stand = (m, from, to) => { m.scale.y = Math.max(1e-4, to - from) * TALL; m.position.y = FOOT + (from + to) / 2 * TALL; }; stand(pile, 0, total); stand(whole, 0, exact()); stand(short, total, exact());
    sum.textContent = total.toFixed(3); all.textContent = exact().toFixed(3); count.textContent = `${size} slices`; off.textContent = `off by ${rest.toFixed(places(rest))}`; formula.textContent = written();
    const level = FOOT + exact() * TALL + .07; pin(sum, V(A, level, BACK), -50, -100); pin(all, V(B, level, BACK), -50, -100); pin(count, V(A - W / 2, FOOT / 2, LIP), 0); pin(off, V((A + B) / 2, FOOT / 2, LIP)); pin(same, V(B + W / 2, FOOT / 2, LIP), -100);
    pin(formula, V(LEFT + .2, high(2.12), FRONT), 0); spots.top = V(wide(top.x), high(f(top.x)) + .014, FRONT); const [gx, gy] = d.spot(spots.top); grip.style.transform = `translate(${gx}px, ${gy}px) translate(-50%, -50%)`;
    across.value = top.x; upward.value = top.y; const now = `Exact area ${exact().toFixed(3)}, ${size} slices make ${total.toFixed(3)}`; across.setAttribute('aria-valuetext', `at ${top.x.toFixed(2)}. ${now}`); upward.setAttribute('aria-valuetext', `${top.y.toFixed(2)} high. ${now}`); d.shade();
  }

  // One press cuts every slice in two; after the finest it starts again.
  const gap = () => exact() - Array.from({ length: n }, (_, i) => f(i * END / n) * END / n).reduce((s, v) => s + v, 0);
  function settle() { n *= 2; time = -1; stale = true; const now = gap(), k = places(now); say(`${n} slices. Off by ${now.toFixed(k)}, it was ${last.toFixed(k)}`); d.button(n === MOST ? 'Start again' : 'Cut it thinner'); }
  const finest = () => { say('Infinitely thin is exact: an integral'); glow.visible = stale = true; };
  let after = -1;
  d.dress(d.root); const fine = boards.children[0].material; boards.children[0].material = pile.children[0].material;

  return {
    size() { stale = true; },
    act() {
      after = -1; glow.visible = false; stale = true; if (time >= 0) settle();
      if (n === MOST) { if (d.still) { n = FIRST; d.say(); told = null; d.button('Cut it thinner'); } else { merge = 0; say('Six thick slices again'); } return; }
      last = gap(); if (d.still) { settle(); if (n === MOST) finest(); return; } time = 0; pace = n === FIRST ? 1 : 1.35;
    },
    tick(t, dt) {
      if (time >= 0 && dt) { time += dt * pace; stale = true; say(time < CUT ? 'Cut every slice in two' : time < DONE ? 'Each left edge must touch the curve' : told); if (time >= DONE) { settle(); if (n === MOST) after = 0; } }
      if (merge >= 0 && dt) { merge += dt; stale = true; if (merge > 1.1) { merge = -1; n = FIRST; d.say(); told = null; d.button('Cut it thinner'); } }
      if (after >= 0 && dt) { after += dt; if (after > 6) { after = -1; finest(); } else if (after > 3) say('Thinner slices, smaller mistakes'); }
      if (stale) { stale = false; boards.children[0].material = n > 24 ? fine : pile.children[0].material; paint(); }
    },
    press(x, y) { const [gx, gy] = d.spot(spots.top); if (Math.hypot(x - gx, y - gy) > 28) return false; held = [gx - x, gy - y]; d.stage.classList.add('holding'); return true; },
    drag(x, y) { const [ox, oy, s] = d.spot(V(LEFT, FOOT, FRONT)); bend((x + held[0] - ox) / X / d.k / s, (oy - y - held[1]) / U / d.k / s); },
    drop() { held = null; d.stage.classList.remove('holding'); if (time < 0 && merge < 0) { d.say(); told = null; } },
    off() { d.stage.classList.remove('holding'); },
  };
}

export default {
  question: 'How do you find the area under a curve?', action: 'Cut it thinner', mount, width: 11.2,
  labels: [
    { text: 'Missed', at: () => spots.missed, pos: [-404, 104] }, { text: 'Too much', at: () => spots.extra, pos: [160, 92] }, { text: 'Drag the curve', at: () => spots.top, pos: [34, 25] },
  ],
};
