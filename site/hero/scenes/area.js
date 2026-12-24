// The area under a curve. A sheet of the page's grid paper is bent into a hill, slices of board stand under it on a ruler, and the same slices are put together beside the exact area.
// A slice is as tall as the curve at its left edge: too short while the curve climbs, too tall where it falls. Every number comes from the plan.
import { C, T, V, clamp, ease, mat, mix, rising } from '../desk.js';
import { cut, many, plate, print } from '../parts.js';
import { END, FIRST, FOOT, LEAST, MOST, OPENING, bent, figures, height, most, places, settled, share, sliced, written } from '../plans/area.js';

const FINE = 384, SMOOTH = 128, RED = 0xc4513c, BLUE = 0x4a6fbe;
// Seconds into a cut: the knife is at the first slice; every line has run down; the new slices start to move; they stand; all are blue again. JOIN puts six together again.
const GO = .8, CUT = 3, FIND = 3.7, MEET = 6.1, DONE = 6.5, JOIN = 1.1;

// Board or paper with something printed on it: `on` is how much ink there is `at` a place on the desk, or at its `own` place on a box one unit large, on a side that faces `way`.
const printed = (color, ink, on, more) => {
  const m = mat(color, more), rises = m.onBeforeCompile; m.customProgramCacheKey = () => on;
  m.onBeforeCompile = (s) => {
    rises(s); s.uniforms.ink = { value: new T.Color(ink) };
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
const grid = (axes, [x, y], unit) => `squares((at.${axes} - vec2(${x.toFixed(4)}, ${y.toFixed(4)})) / ${(unit / 4).toFixed(4)})`;

// The sign for it: a long S, for sum, from 0 to 3. Drawn, since the page's fonts have none.
function sign(high) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), H = 300, k = H / 2.3; canvas.width = 420; canvas.height = H; pen.fillStyle = '#1d2433';
  const spine = new T.CatmullRomCurve3([[1.0, .78], [.9, .97], [.72, .98], [.6, .74], [.54, .36], [.5, 0], [.46, -.36], [.4, -.74], [.28, -.98], [.1, -.97], [0, -.78]].map(([x, y]) => V(x, y)));
  const blot = (x, y, r) => { pen.beginPath(); pen.arc((x + .1) * k, H / 2 - y * k, r * k, 0, 7); pen.fill(); }; blot(.96, .79, .062); blot(.04, -.79, .062);
  for (let i = 0; i <= 600; i++) { const p = spine.getPointAt(i / 600); blot(p.x, p.y, .026 + .034 * Math.sin(i / 600 * Math.PI) ** 2); }
  pen.textBaseline = 'middle'; pen.font = '500 62px Newsreader, serif'; pen.fillText('3', 1.2 * k, 40); pen.fillText('0', .72 * k, H - 32); pen.font = 'italic 500 100px Newsreader, serif'; pen.fillText('y dx', 1.42 * k, H / 2 + 4);
  const map = new T.CanvasTexture(canvas); map.anisotropy = 8; map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(high * canvas.width / H, high), rising(new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })));
}

function mount(d) {
  const { U, X, FRONT, DEEP, LEFT, POST, TYPE, W, TALL, THICK, SUMS, REST, wide, high } = places(d.phone), MIDDLE = FRONT - DEEP / 2, FACE = FRONT + .083;
  let curve = OPENING; const f = (x) => height(curve, x), spots = {};   // what the labels point at just now

  const sums = new T.Group(), knife = new T.Group(), flat = { flat: true }, quiet = { quiet: true }, both = { side: T.DoubleSide }, box = () => new T.BoxGeometry(1, 1, 1); d.root.add(sums, knife);
  const [add, beside, part] = [d.root, sums, knife].map((group) => (geometry, material, p, more) => { const m = new T.Mesh(geometry, material); m.position.copy(p); Object.assign(m.userData, more); group.add(m); return m; });
  const plain = (color) => rising(new T.MeshBasicMaterial({ color, toneMapped: false, ...both }));
  const crowd = (geometry, material, count, more, group = d.root) => { const m = many(geometry, material, Array.from({ length: count }, () => ({ p: V(), c: 0xffffff }))); Object.assign(m.userData, more); group.add(m); return m; };
  const fill = (m, list) => { m.set(list); m.visible = list.length > 0; m.count = list.length; for (const o of m.children) o.count = list.length; };
  // Drawn as if a little further back, the more so the more edge-on: a side seen edge-on is thinner than a pixel and would show through what covers it.
  const back = (factor) => ({ polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: factor });
  const block = (w, h, deep) => { const g = cut(w, h, deep, .012); g.userData.whole = false; return g; };   // stands up point by point, like what lies on it

  // The rulers: one the slices stand on and, where there is room, one beside them, in line with their faces.
  const ticks = [], long = (i, unit) => (i % unit ? i % (unit / 2) ? .05 : .07 : .1), mark = (x, y, z, w, h) => ticks.push({ p: V(x, y, z), s: V(w, h, .001), c: C.ink }), digit = (i, x, y, z) => { const word = print(String(i), TYPE); word.position.set(x, y, z); d.root.add(word); };
  const start = LEFT - (POST || .12), base = add(block(wide(END) + .12 - start, FOOT, DEEP + .16), mat(C.white), V((start + wide(END) + .12) / 2, FOOT / 2, MIDDLE));
  for (let i = 0; i <= 24; i++) mark(wide(i / 8), FOOT - long(i, 8) / 2, FACE, i % 8 ? .008 : .014, long(i, 8));
  for (let i = 0; i <= END; i++) digit(i, wide(i) + (i === END ? -TYPE * .85 : .025), FOOT * .38, FACE);
  if (POST) {
    add(block(POST, high(2.4), .1), mat(C.white), V(LEFT - POST / 2, high(2.4) / 2, FRONT - .038)); for (const i of [1, 2]) digit(i, LEFT - POST + .03, high(i), FRONT + .015);
    for (let i = 1; i <= 9; i++) mark(LEFT - long(i, 4) / 2, high(i / 4), FRONT + .015, long(i, 4), i % 4 ? .008 : .014);
  }
  crowd(box(), plain(0xffffff), ticks.length, quiet).set(ticks);

  // The slices, printed with the grid they were cut from; the lines that cut them; and a mark where each left edge has to touch the curve.
  const boards = crowd(box(), printed(0xffffff, BLUE, `max(${grid('xy', [LEFT, FOOT], U)} * step(.5, way.z), rim(own.x) * step(abs(way.x), .5))`, back(1)), MOST), lines = crowd(box(), mat(C.yellow, { roughness: 1 }), MOST / 2, flat), dots = crowd(new T.CircleGeometry(1, 24), plain(0xffffff), 48, quiet);

  // A flat shape that is worked out again whenever the curve or the slices change: `rows` pairs of points, joined up.
  const web = (material, rows, z, joined, more) => {
    const g = new T.BufferGeometry(), index = []; for (let i = 0; i < rows - 1; i += joined ? 1 : 2) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(rows * 6), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: rows * 2 }, () => [0, 0, 1]).flat(), 3)); g.setIndex(index);
    add(g, material, V(0, 0, z), more).frustumCulled = false; return g.attributes;
  };
  const missing = web(printed(C.rose, RED, 'hatch((at.x - at.y) / .06)', both), FINE * 2, FRONT + .003, false, flat).position, spare = web(printed(C.navy, BLUE, 'hatch((at.x + at.y) / .06)', both), FINE * 2, FRONT + .003, false, flat).position;
  // The paper, and its near and far edge in ink: the near one is the curve.
  const sheet = web(printed(C.white, BLUE, `${grid('xz', [LEFT, FRONT], U)} * .8`, both), SMOOTH + 1, 0, true, { bare: true }), [near, far] = [FRONT + .012, FRONT - DEEP].map((z) => web(plain(C.ink), SMOOTH + 1, z, true, quiet).position);

  // The sums: the slices again, one on the other, and beside them the exact area with its units. On a narrow page both lie on their sides.
  // The slices have no ends, since each covers the next; the block inside them gives the whole its outline and its top.
  sums.position.set(...SUMS); sums.rotation.z = d.phone ? -Math.PI / 2 : 0; sums.updateMatrixWorld();
  const open = box(); open.setIndex([...open.index.array].filter((_, i) => i < 12 || i >= 24));
  const pile = beside(block(W, 1, THICK), mat(C.blue, back(1)), V(-W / 2, 0, -THICK / 2)), layers = crowd(open, printed(0xffffff, BLUE, 'min(.85, rim(own.y) * (1. + 2. * abs(way.x)))'), MOST, flat, sums);
  const real = beside(block(W, 1, THICK), printed(C.white, BLUE, `${grid('xy', SUMS, TALL)} * step(.5, way.z) * .7`), V(W / 2, 0, -THICK / 2)), short = beside(new T.PlaneGeometry(W, 1), printed(C.rose, RED, 'hatch((at.x - at.y) / .06)'), V(-W / 2, 0, .004), flat);
  const glow = beside(new T.PlaneGeometry(.76, .53), mat(C.yellow, { roughness: 1 }), V(.57, .31, .003), flat), units = []; glow.visible = false;
  if (!d.phone) {
    beside(block(W * 2 + .24, FOOT, THICK + .16), mat(C.white), V(0, -FOOT / 2, -THICK / 2)); const name = sign(.48); name.position.set(.58, .31, .006); Object.assign(name.userData, quiet); sums.add(name);
    for (const i of [1, 2, 3]) { const word = print(String(i), .165, { color: '#4a6fbe' }); word.position.set(.025, i * TALL - .085, .006); sums.add(word); units.push(word); }
  }

  // The knife lies beside the hill, and goes along the tops of the slices to cut them. Its place is that of its tip; its handle points along its own y, and the flat of its blade faces its own z.
  const round = (r, from, to, color, more) => part(new T.CylinderGeometry(r, r, to - from, 28), mat(color), V(0, (from + to) / 2, 0), more); if (d.phone) knife.scale.setScalar(.7);
  part(plate([[.04, 0], [.04, .4], [-.03, .4], [-.03, .33], [-.054, .3], [-.054, .21]], .03, .008), mat(C.white), V()); round(.05, .37, .43, C.white); round(.06, .43, .73, C.navy); round(.051, .73, 1.32, C.sky);
  for (let i = 0; i < 4; i++) round(.0615, .475 + i * .062, .5 + i * .062, C.white, flat);
  const reach = part(new T.CylinderGeometry(.16, .16, 1.5), plain(C.ink), V(0, .68, 0), quiet); reach.visible = false;   // what a pointer has to touch: a little more than the knife
  const pose = (along, face) => { const y = V(...along).normalize(), x = y.clone().cross(V(...face)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
  const lying = pose([.36, 0, .93], [0, 1, 0]), held = pose([.5, .66, .5], [.3, -.3, -1]);

  // Words and numbers. What is written on a thing, or stands over it, comes up with it. Three of the labels also say how much.
  const text = (kind, words = '') => { const el = d.names.appendChild(document.createElement('span')); el.className = kind; el.textContent = words; el.setAttribute('aria-hidden', 'true'); return el; };
  const pin = (el, p, ax = -50, ay = -50, dx = 0) => { const up = p.y > FOOT ? d.up(p) : 1, [x, y] = d.spot(p, up); el.style.transform = `translate(${x + dx}px, ${y}px) scale(1, ${up}) translate(${ax}%, ${ay}%)`; };
  const [sum, exact, count, same] = ['sum on-blue', 'sum', 'tag on-blue', 'tag'].map((kind) => text(d.phone ? `${kind} on-bar` : kind, 'exact')), formula = text('formula'), shares = Array.from({ length: FIRST * 2 }, () => text('share'));
  const named = (words, kind) => { const tag = d.names.appendChild(document.createElement('b')); tag.className = 'name'; tag.append(words, ' '); return [tag, tag.appendChild(text(kind))]; };
  const [offBy, off] = named('Off by', 'share off'), [less, missed] = named('Missed', 'share off below'), [more, over] = named('Too much', 'share below');
  const labels = [
    { tag: less, at: () => spots.missed, pos: [-417, 40], phone: { pos: [-158, 77] } }, { tag: more, at: () => spots.over, pos: [138, 88], phone: { pos: [220, 96] } },
    { text: 'Drag the curve', at: () => (used || busy() ? null : spots.top), pos: [34, 25], phone: { pos: [50, 77] } }, ...(d.phone ? [] : [{ tag: offBy, at: () => spots.off, pos: [404, 0] }]),
  ];

  // The hand: a grip on the top of the curve, with an arrowhead for each way it can go. Two sliders do the same from the keyboard.
  const grip = d.names.appendChild(document.createElement('div')), top = { x: 2, y: 2 }; grip.className = 'grip'; grip.dataset.touch = '';
  const slider = (key, min, max, label, help) => {
    const el = grip.appendChild(document.createElement('input')); Object.assign(el, { type: 'range', min, max, step: .1, value: top[key] }); el.setAttribute('aria-label', label);
    el.addEventListener('input', () => { bend(key === 'x' ? +el.value : top.x, key === 'y' ? +el.value : top.y); d.wake(); }); el.addEventListener('focus', () => busy() || say(help)); el.addEventListener('blur', () => busy() || say()); return el;
  };
  const across = slider('x', 1, 2, 'Where the curve is highest', 'Arrow keys move the top sideways'), upward = slider('y', LEAST, 2, 'How high the curve goes', 'Arrow keys change its height');
  grip.insertAdjacentHTML('beforeend', `<svg viewBox="-14 -14 28 28"><circle r="12"/>${[0, 90, 180, 270].map((turn) => `<path transform="rotate(${turn})" d="M-3 -5.2 0 -8.4 3 -5.2"/>`).join('')}</svg>`); const ways = [...grip.querySelectorAll('path')];

  // `n` slices stand, and for `time` seconds the scene has been `doing` something: 'cut' or 'join', which move them, 'end' after the finest, or 'rest'.
  let n = FIRST, doing = 'rest', time = 0, stale = true, up = 1, hold = null, used = false, told;
  const busy = () => doing === 'cut' || doing === 'join', say = (words) => { if (words !== told) d.say(told = words); };

  // Bends the curve so that its top is at (x, y). While it is held it follows the hand; let go, it takes the closest shape whose rounded numbers add up.
  function bend(x, y) {
    top.x = clamp(x, 1, 2); top.y = clamp(y, LEAST, most(top.x)); stale = true; const next = hold ? bent(top.x, top.y) : settled(bent(top.x, top.y)); if (next.a === curve.a && next.b === curve.b) return;
    curve = next; used = true; if (!busy()) { time = 0; say('Slices work for any curve'); }   // after the finest cut the last words wait for the hand
  }

  // The slices as they stand now, from left to right: left edge, width and height; `cut` is how far a line has come down the middle, `now` how much the slice is changing.
  function slices() {
    if (doing === 'join') { const thick = sliced(curve, FIRST); return sliced(curve, MOST).map((one, i) => ({ ...one, h: mix(one.h, thick[Math.floor(i * FIRST / MOST)].h, ease(time / JOIN)) })); }
    if (doing !== 'cut') return sliced(curve, n);
    if (time < CUT) return sliced(curve, n).map((one) => ({ ...one, cut: ease((time - GO - (one.x + one.w / 2) / END * (CUT - GO - .5)) / .5) }));
    const now = ease((time - CUT) / .2) * (1 - ease((time - DONE + .2) / .2)), found = ease((time - FIND) / (MEET - FIND)); return sliced(curve, n * 2).map((one, i, all) => (i % 2 ? { ...one, h: mix(all[i - 1].h, one.h, found), now } : one));
  }

  // The slices, the lines, the marks and the stack. Each reaches a hair into the next, so that no crack is left between them.
  const blue = new T.Color(C.blue), yellow = new T.Color(C.yellow);
  function setSlices(list) {
    const own = [], cuts = [], touch = [], stack = [], size = list.length; let from = 0;
    list.forEach(({ x, w, h, cut = 0, now = 0 }, i) => {
      const tall = Math.max(.004, h * U), t = w * h * TALL, middle = wide(x + w / 2), c = now ? blue.clone().lerp(yellow, now).getHex() : C.blue, long = cut * (tall + .01);
      own.push({ p: V(middle, FOOT + tall / 2, MIDDLE), s: V(w * X + .002, tall, DEEP), c }); if (cut) cuts.push({ p: V(middle, FOOT + tall + .01 - long / 2, MIDDLE), s: V(Math.min(.026, w * X * .15), long, DEEP + .012) });
      if (t) stack.push({ p: V(-W / 2, from + t / 2, -THICK / 2), s: V(W, t, THICK), c }); from += t;
      if (i && size <= 24 && (size <= 12 || now)) for (const [r, z, c] of [[1, .014, C.ink], [.6, .016, now ? C.yellow : 0xffffff]]) touch.push({ p: V(wide(x), high(f(x)) + .014, FRONT + z), s: Math.min(.036, w * X * .16) * r, c });
      // The labels point into the gap between slice and curve, as long as it can be seen: near a right edge, where it is widest, and clear of the grip.
      for (const [key, to] of [['missed', top.x < 1.2 ? .72 : .96], ['over', 2.85]]) if (x <= to && x + w > to) spots[key] = n < MOST ? V(wide(to), high((h + f(to)) / 2), FRONT) : null;
      // The first six say how large they are, on themselves and in the stack, where there is room.
      if (i < FIRST) for (const [el, p, room] of [[shares[i], V(wide(i ? x + w * .48 : .16), FOOT + .13, FRONT), i ? Math.min(h, f(x + w * .8)) > .3 : f(.25) < .1], [shares[i + FIRST], sums.localToWorld(V(-W / 2, from - t / 2)), t * d.k > 11 && !d.phone]]) { el.hidden = !room || size > FIRST || doing === 'cut'; el.textContent = share({ w, h }); pin(el, p); }
    });
    fill(boards, own); fill(lines, cuts); fill(dots, touch); fill(layers, stack); pile.material.color.setHex(stack.at(-1).c);
  }

  // What is missed and what is too much, between the tops of the slices and the curve; and the paper, which ends at the brow, where the slices come to stand above it.
  function setCurve(list) {
    let brow = top.x;
    for (let i = 0, k = 0; i < FINE; i++) {
      const x1 = i / FINE * END, x2 = (i + 1) / FINE * END; while (list[k].x + list[k].w < x2 - 1e-6) k++;
      const h = high(list[k].h), y1 = high(f(x1)), y2 = high(f(x2)), l = wide(x1), r = wide(x2); if (y2 > h + 1e-4) brow = Math.max(brow, x2);
      missing.array.set([l, h, 0, l, Math.max(h, y1), 0, r, h, 0, r, Math.max(h, y2), 0], i * 12); spare.array.set([l, Math.min(h, y1), 0, l, h, 0, r, Math.min(h, y2), 0, r, h, 0], i * 12);
    }
    const at = (x) => { const e = 1e-3; return [wide(x), high(f(x)) + .014, V(-(f(x + e) - f(x - e)) * U, X * e * 2, 0).normalize()]; };
    const line = (to, i, [x, y, way], r) => to.array.set([x - way.x * r, y - way.y * r, 0, x + way.x * r, y + way.y * r, 0], i * 6);
    for (let i = 0; i <= SMOOTH; i++) {
      const here = at(i / SMOOTH * brow), [x, y, way] = here; line(far, i, here, .0055); line(near, i, at(i / SMOOTH * END), .018);
      sheet.position.array.set([x, y, FRONT + .002, x, y, FRONT - DEEP], i * 6); sheet.normal.array.set([way.x, way.y, 0, way.x, way.y, 0], i * 6);
    }
    for (const one of [missing, spare, sheet.position, sheet.normal, near, far]) one.needsUpdate = true;
  }

  // The two sums, and everything that is said in words and numbers.
  function setSums(list) {
    const now = figures(curve, list), size = list.length + list.filter((one) => one.cut === 1).length, part = now.total * TALL, end = now.exact * TALL, put = (el, x, y, z, ...more) => pin(el, sums.localToWorld(V(x, y, z)), ...more);
    for (const [m, from, to] of [[pile, 0, part], [real, 0, end], [short, part, end]]) { m.scale.y = Math.max(1e-4, to - from); m.position.y = (from + to) / 2; } units.forEach((word, i) => { word.visible = i + 1 < now.exact; });
    for (const [el, words] of [[count, `${size} slices`], [sum, now.sum], [exact, now.all], [off, now.off], [missed, now.missed], [over, now.over], [formula, written(curve)]]) el.textContent = words;
    if (d.phone) {
      // The numbers are at the end of the bars where there is room beside the names, and after them where there is none. Last comes what the sum is off by.
      // Words on the slices hold back the lines behind them, but never what is yellow.
      const fits = count.offsetWidth + sum.offsetWidth + 14 < part * d.k, blue = !list.some((one) => one.now); count.classList.toggle('on-blue', blue); sum.classList.toggle('on-blue', blue && fits);
      for (const [name, el, x] of [[count, sum, -W / 2], [same, exact, W / 2]]) { put(name, x, 0, 0, 0, -50, 4); put(el, x, fits ? part : end, 0, fits ? -100 : 0, -50, fits ? -4 : 3); }
      put(offBy, -W / 2, end, 0, 0, -50, fits ? 4 : 1 + sum.offsetWidth);
    } else { for (const [name, el, x] of [[count, sum, -W / 2], [same, exact, W / 2]]) { put(name, x, -FOOT / 2, .083); put(el, x, end + .06, -THICK, -50, -100); } spots.off = sums.localToWorld(V(-.13, (part + end) / 2, .004)); }
    spots.top = V(wide(top.x), high(f(top.x)) + .014, FRONT); const [x, y] = d.spot(spots.top); grip.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    [top.y < most(top.x), top.x < 2, top.y > LEAST, top.x > 1].forEach((free, i) => { ways[i].style.opacity = +free; }); upward.max = most(top.x);
    for (const [el, v, where] of [[across, top.x, 'at '], [upward, top.y, 'height ']]) { el.value = v; el.setAttribute('aria-valuetext', `${where}${v.toFixed(1)}. Exact area ${now.all}, ${size} slices make ${now.sum}`); }
  }

  // The knife comes forward first and then goes along, so that it never passes through the hill. It is over each slice's middle when that is cut, so the height it wants there is the curve's half a slice back.
  function setKnife() {
    const lift = doing === 'cut' ? clamp(time / GO) * (1 - clamp((time - CUT + .4) / .9)) : 0, x = clamp((time - GO) / (CUT - GO - .5)) * END, arc = Math.sin(lift * Math.PI) * .3, go = (key, to, u) => mix(REST[key], to, ease(u));
    knife.position.set(go(0, wide(x), lift * 1.4 - .4), go(1, high(f(x - END / n / 2)) + .02, lift) + arc * 2, go(2, FRONT + .04, lift * 2.5) + arc); knife.quaternion.slerpQuaternions(lying, held, ease(lift));
  }

  // One press cuts every slice in two; after the finest it starts again.
  const shine = (on) => { same.classList.toggle('now', on); glow.visible = on && !d.phone; };
  function settle() {
    n *= 2; time = 0; doing = n === MOST ? 'end' : 'rest'; const [now, was] = [n, n / 2].map((count) => figures(curve, sliced(curve, count)).off);
    say(`${d.phone ? '' : `${n} slices. `}Off by ${now}, it was ${was}`); d.button(n === MOST ? 'Start again' : 'Cut it thinner');
  }
  function begin() { n = FIRST; doing = 'rest'; say(); d.button('Cut it thinner'); }
  function finest() { doing = 'rest'; shine(true); say('Infinitely thin is exact: an integral'); }
  // The outline of the slices is further back again, so that it shows round them all and not between them. It shares the pen's uniforms, which make it rise with the rest.
  d.dress(d.root); const pen = base.children[0].material; Object.assign(boards.children[0], { material: Object.assign(pen.clone(), back(8), { uniforms: pen.uniforms }), geometry: cut(1, 1, 1) });

  return {
    labels,
    size() { stale = true; formula.hidden = d.phone; formula.style.transform = `translate(${d.W / 2 - 4.95 * d.k}px, ${d.F - .1 * d.k}px) translateY(-50%)`; },
    act() {
      if (doing === 'join') begin(); else if (doing === 'cut') { settle(); if (n === MOST) return; }   // a press while something is under way finishes that first
      time = 0; if (n < MOST) doing = 'cut'; else { doing = 'join'; shine(false); }
    },
    // Where nothing may move, everything is over at once.
    tick(t, dt) {
      time += dt * (doing === 'cut' && n > FIRST ? 1.35 : 1); if (busy()) stale = true;
      if (doing === 'cut') { if (d.still || time > DONE) settle(); else say(time < CUT ? 'Cut every slice in two' : 'Each left edge must touch the curve'); }
      if (doing === 'join') { if (d.still || time > JOIN) begin(); else say('Six thick slices again'); }
      if (doing === 'end') { if (d.still || time > 6) finest(); else if (time > 3) say('Thinner slices, smaller mistakes'); }
      if (stale) d.shade(); const was = up; up = d.up(V(LEFT)); if (!stale && up === 1 && was === 1) return;   // the words follow what still rises behind the line
      const list = slices(); setSlices(list); setCurve(list); setSums(list); setKnife(); stale = false;
    },
    move(x, y) { d.stage.classList.toggle('on-knife', !!d.hit(x, y, [reach])); },
    leave() { d.stage.classList.remove('on-knife'); },
    // A tap on the knife cuts too.
    tap(x, y) { if (d.hit(x, y, [reach])) d.act(); },
    press(x, y) { const [gx, gy] = d.spot(spots.top); if (Math.hypot(x - gx, y - gy) > 26) return false; hold = [gx - x, gy - y]; d.stage.classList.add('holding'); return true; },
    drag(x, y) { const [ox, oy, s] = d.spot(V(LEFT, FOOT, FRONT)); bend((x + hold[0] - ox) / X / d.k / s, (oy - y - hold[1]) / U / d.k / s); },
    drop() { hold = null; curve = settled(curve); stale = true; d.stage.classList.remove('holding'); if (!busy()) say(); },
    off() { d.stage.classList.remove('holding', 'on-knife'); },
  };
}

export default { question: 'How do you find the area under a curve?', action: 'Cut it thinner', mount, width: 12.4, phone: 4.88, deep: 3.44, head: .36, ground: FOOT };
