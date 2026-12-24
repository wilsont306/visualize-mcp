// The area under a curve: a sheet of the page's grid paper, cut into slices that stand on a ruler, and the same slices stacked beside the exact area.
// Every number is worked out here. The curve is y = x(3 - x)(a + bx), so its exact area is 9a/2 + 27b/4; with a = 0 and b = 1/2 it is y = x²(3 - x)/2 and 27/8.
import { C, T, V, mat } from '../desk.js';
import { cut, many, print } from '../parts.js';

const END = 3, FIRST = 6, MOST = 96, FINE = 384;
const U = .9057, X = 2 * U, FOOT = .2, FRONT = 4.5, DEEP = .62, BACK = FRONT - DEEP, MIDDLE = FRONT - DEEP / 2, LEFT = -4.16;   // four squares of the paper are 1 up and ½ across
const RED = 0xc4513c, BLUE = 0x4a6fbe;
const wide = (x) => LEFT + x * X, high = (y) => FOOT + y * U;
const spots = {};                                                                                                             // where the labels point just now

// Board with something printed on the side that faces the reader: `on` works out how much ink there is at the place `at` on the desk.
const printed = (color, ink, on) => {
  const m = mat(color); m.customProgramCacheKey = () => on;
  m.onBeforeCompile = (s) => {
    s.uniforms.ink = { value: new T.Color(ink) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 at; varying float front;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 place = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        place = instanceMatrix * place;
      #endif
      at = (modelMatrix * place).xy; front = normal.z;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 at; varying float front; uniform vec3 ink;').replace('#include <color_fragment>', `#include <color_fragment>
      float on = 0.; ${on} diffuseColor.rgb = mix(diffuseColor.rgb, ink, on * step(.5, front));`);
  };
  return m;
};
const num = (v) => v.toFixed(4);
const GRID = `vec2 q = (at - vec2(${num(LEFT)}, ${num(FOOT)})) / ${num(U / 4)}, w = fwidth(q), e = abs(fract(q + .5) - .5) / w, g = abs(fract(q / 4. + .5) - .5) * 4. / w;
  on = max(max(1. - smoothstep(.3, 1., e.x), 1. - smoothstep(.3, 1., e.y)) * .34, max(1. - smoothstep(.45, 1.15, g.x), 1. - smoothstep(.45, 1.15, g.y)) * .62);`;
const hatch = (lean) => `float s = (at.x ${lean} at.y) / .06, w = fwidth(s); on = 1. - smoothstep(.45, 1.3, abs(fract(s) - .5) / w);`;

function mount(d) {
  const curve = { a: 0, b: .5 }, f = (x) => Math.max(0, x * (END - x) * (curve.a + curve.b * x)), exact = () => 4.5 * curve.a + 6.75 * curve.b, n = FIRST;
  const add = (geometry, material, p, more = {}) => { const m = new T.Mesh(geometry, material); m.position.copy(p); Object.assign(m.userData, more); d.root.add(m); return m; };
  const crowd = (geometry, material, count, more = {}) => { const m = many(geometry, material, Array.from({ length: count }, () => ({ p: V(), c: 0xffffff }))); Object.assign(m.userData, more); d.root.add(m); return m; };
  const fill = (m, list) => { m.set(list); m.count = list.length; for (const o of m.children) o.count = list.length; };
  const plain = (color) => new T.MeshBasicMaterial({ color, toneMapped: false }), LIP = FRONT + .083;

  // The rulers the slices stand on and beside.
  const board = (x, w, h, deep = DEEP + .16) => add(cut(w, h, deep, .012), mat(C.white), V(x + w / 2, h / 2, MIDDLE));
  const POST = .27; board(LEFT - POST, END * X + POST + .12, FOOT); board(LEFT - POST, POST, high(2.25), .1);
  const ticks = [], mark = (p, w, h) => ticks.push({ p, s: V(w, h, .001), c: C.ink }), digit = (i, x, y, z) => { const word = print(String(i), .125); word.position.set(x, y, z); d.root.add(word); }, side = MIDDLE + .053;
  for (let i = 0; i <= 24; i++) { const long = i % 8 ? i % 4 ? .05 : .07 : .1; mark(V(wide(i / 8), FOOT - long / 2, LIP), i % 8 ? .008 : .014, long); }
  for (let i = 1; i <= 8; i++) { const long = i % 4 ? i % 2 ? .05 : .07 : .1; mark(V(LEFT - long / 2, high(i / 4), side), long, i % 4 ? .008 : .014); }
  for (let i = 0; i <= END; i++) digit(i, wide(i) + (i === END ? -.13 : .025), .072, LIP); for (const i of [1, 2]) digit(i, LEFT - POST + .04, high(i), side);
  const marks = crowd(new T.BoxGeometry(1, 1, 1), plain(0xffffff), ticks.length, { quiet: true }); marks.set(ticks);

  // The slices, printed with the grid they were cut from.
  const boards = crowd(cut(1, 1, 1), printed(0xffffff, BLUE, GRID), MOST);

  // What they miss and what they have too much of, in pen; then the curve itself.
  const patch = (color, ink, lean) => {
    const g = new T.BufferGeometry(), index = []; g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(FINE * 12), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: FINE * 4 }, () => [0, 0, 1]).flat(), 3));
    for (let i = 0; i < FINE; i++) index.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); g.setIndex(index);
    add(g, printed(color, ink, hatch(lean)), V(0, 0, FRONT + .003), { flat: true }).frustumCulled = false; return g.attributes.position;
  };
  const missed = patch(C.rose, RED, '-'), extra = patch(C.navy, BLUE, '+');
  const line = new T.BufferGeometry(); line.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((FINE + 1) * 6), 3)); line.setIndex(Array.from({ length: FINE }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  add(line, new T.MeshBasicMaterial({ color: C.ink, side: T.DoubleSide, toneMapped: false }), V(0, 0, FRONT + .012), { quiet: true }).frustumCulled = false;

  // The sum: the slices again, one on the other, beside the exact area.
  const W = 1.2, B = 4.49 - .12 - W / 2, A = B - W, TALL = .43; board(A - W / 2 - .12, W * 2 + .24, FOOT);
  const pile = add(cut(W, 1, DEEP), mat(C.blue), V(A, 0, MIDDLE)), whole = add(cut(W, 1, DEEP), mat(C.mint), V(B, 0, MIDDLE)), short = add(new T.PlaneGeometry(W, 1), printed(C.rose, RED, hatch('-')), V(A, 0, FRONT + .004), { flat: true });
  const seams = crowd(new T.PlaneGeometry(1, 1), plain(0xffffff), MOST, { quiet: true });

  const text = (name) => { const el = d.names.appendChild(document.createElement('span')); el.className = name; return el; }, pin = (el, p, ax = -50, ay = -100) => { const [x, y, s] = d.spot(p); el.style.transform = `translate(${x}px, ${y}px) scale(${s * d.k / 124.4}) translate(${ax}%, ${ay}%)`; };
  const sum = text('sum'), all = text('sum'), count = text('tag'), off = text('tag off'), same = text('tag'), areas = Array.from({ length: 24 }, () => text('share'));

  function paint() {
    const w = END / n, list = Array.from({ length: n }, (_, i) => ({ x: i * w, w, h: f(i * w) })), total = list.reduce((s, one) => s + one.w * one.h, 0), own = [], cuts = [];
    let up = FOOT;
    for (const el of areas) el.hidden = true;
    list.forEach(({ x, w, h }, i) => {
      const tall = Math.max(.012, h * U), t = w * h * TALL; own.push({ p: V(wide(x + w / 2), FOOT + tall / 2, MIDDLE), s: V(w * X, tall, DEEP), c: C.blue });
      up += t; if (i < n - 1 && t) cuts.push({ p: V(A, up, FRONT + .003), s: V(W, Math.min(.0075, t * .16), 1), c: BLUE });
      if (w * X > .4) for (const [el, p, shown] of [[areas[i], V(wide(x + w / 2), FOOT + .15, FRONT), tall > .25], [areas[i + 12], V(A, up - t / 2, FRONT), t > .12]]) { el.hidden = !shown; el.textContent = (w * h).toFixed(3); pin(el, p, -50, -50); }
    });
    fill(boards, own); fill(seams, cuts);
    for (let i = 0; i < FINE; i++) {
      const x1 = i / FINE * END, x2 = (i + 1) / FINE * END, { h } = list[Math.floor(i / FINE * n)], y1 = f(x1), y2 = f(x2), l = wide(x1), r = wide(x2);
      missed.array.set([l, high(h), 0, r, high(h), 0, l, high(Math.max(h, y1)), 0, r, high(Math.max(h, y2)), 0], i * 12); extra.array.set([l, high(Math.min(h, y1)), 0, r, high(Math.min(h, y2)), 0, l, high(h), 0, r, high(h), 0], i * 12);
    }
    for (let i = 0; i <= FINE; i++) { const x = i / FINE * END, e = 1e-3, sx = X * e * 2, sy = (f(x + e) - f(x - e)) * U, l = Math.hypot(sx, sy), nx = -sy / l * .018, ny = sx / l * .018; line.attributes.position.array.set([wide(x) - nx, high(f(x)) - ny, 0, wide(x) + nx, high(f(x)) + ny, 0], i * 6); }
    missed.needsUpdate = extra.needsUpdate = line.attributes.position.needsUpdate = true;
    const stand = (m, from, to) => { m.scale.y = Math.max(1e-4, to - from) * TALL; m.position.y = FOOT + (from + to) / 2 * TALL; }; stand(pile, 0, total); stand(whole, 0, exact()); stand(short, total, exact());
    sum.textContent = total.toFixed(3); all.textContent = exact().toFixed(3); count.textContent = `${n} slices`; same.textContent = 'exact'; off.textContent = `off by ${(exact() - total).toFixed(3)}`;
    pin(sum, V(A, FOOT + exact() * TALL + .06, BACK)); pin(all, V(B, FOOT + exact() * TALL + .06, BACK)); pin(count, V(A - W / 2, FOOT / 2, LIP), 0, -50); pin(off, V((A + B) / 2, FOOT / 2, LIP), -50, -50); pin(same, V(B + W / 2, FOOT / 2, LIP), -100, -50);
    spots.missed = V(wide(1.36), high(1.2), FRONT); spots.extra = V(wide(2.8), high(1.2), FRONT); spots.curve = V(wide(1.7), high(f(1.7)), FRONT); d.shade();
  }
  d.dress(d.root); const pens = [boards.children[0].material, pile.children[0].material]; boards.children[0].material = pens[n > 24 ? 0 : 1];
  return { size: paint };
}

export default {
  question: 'How do you find the area under a curve?', action: 'Cut it thinner', mount, width: 11.2,
  labels: [
    { text: 'y = ½x²(3 − x)', at: () => spots.curve, pos: [-392, 34] }, { text: 'Missed', at: () => spots.missed, pos: [-404, 92] }, { text: 'Too much', at: () => spots.extra, pos: [140, 34] },
  ],
};
