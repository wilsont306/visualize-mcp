// The 3D side of a ready-made picture that has a model (src/pictures/models/): the thing on squared paper in soft light, its names
// beside it, each with a line to its part. It goes from step to step, turns under a drag, and a press on a part goes near it. The
// textbook side and what is round the picture are in picture.js. THREE is the page's inlined three.js.
import { studio } from '../rig/studio.js';
import { counter } from '../presses.js';
import { bodyOf } from './body.js';
import { atTime, placeAt } from './unpack.js';

export const OPEN = 26; // how wide the camera sees, in degrees
const RAD = Math.PI / 180;
const HIGH = Math.tan((OPEN / 2) * RAD); // half the height of what it sees, one unit away
const GO = 450; // to a part and back, in milliseconds
const STEP = 1100; // from one step to the next
const HELD = 4; // a hand that moved less, in pixels, has pressed
const REACH = { mouse: 26, touch: 40 }; // so far beside a name's dot a press still means its part
const FEW = 4; // so many names beside a part one is near to, on a small picture
const FAR = 48; // a name that had to go farther than this, in pixels, shows that it is tight
const GAP = 6; // between two names, and to the edge
const PASSES = 5; // so near, in pixels, a line may come to a place that has to stay free
const BESIDE = 14; // between a part one is near to and what says what it is
const COVERED = 0.35; // so much of the model before a place hides it
const SLOW = 45; // frames that take longer than this, in milliseconds, are drawn with fewer dots from then on
const LOST = 3000; // milliseconds a browser that took the drawing away has to give it back
const ASIDE = 0.5; // turned farther than this, in radians, there is a button that turns it back to the front
const AWAY = 1.2; // and farther than this, the next step turns it back by itself: from behind, one would not see it
const NS = 'http://www.w3.org/2000/svg';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => x * x * (3 - 2 * x);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Where a line that comes from x, y ends on the edge of a name: a box with round corners, of which a letter alone is so round that it is a circle. */
export function edgeOf({ x, y, lx, ly, hw, hh, round }) {
  const r = Math.min(round, hw, hh);
  const [cx, cy] = [clamp(x, lx - hw + r, lx + hw - r), clamp(y, ly - hh + r, ly + hh - r)];
  const k = Math.min(1, r / (Math.hypot(x - cx, y - cy) || 1));
  return [cx + (x - cx) * k, cy + (y - cy) * k];
}
/**
 * How far a part has to move aside, in pixels, so that nothing lies on it: to the right or up, whichever is less. box: where it lies in a
 * picture of w by h. taken: the corners where something stands, the slip last. Not at all where there is no room for both.
 */
export function clearOf([x0, y0, x1, y1], taken, w, h) {
  const free = ([dx, dy], all) => all.every(([l, t, r, b]) => x0 + dx > r || x1 + dx < l || y0 + dy > b || y1 + dy < t);
  const ways = [[0, 0], ...taken.flatMap(([, t, r]) => [[r + BESIDE - x0, 0], [0, t - BESIDE - y1]])]
    .filter(([dx, dy]) => dx >= 0 && dy <= 0 && (!dx || x1 + dx <= w - GAP) && (!dy || y0 + dy >= GAP))
    .sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
  return ways.find((way) => free(way, taken)) ?? ways.find((way) => free(way, taken.slice(-1))) ?? [0, 0];
}
const el = (tag, className, ...inside) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...inside);
  return node;
};

/**
 * model: as unpack() gives it. parts: the picture's own, by id, with their names. letters: the letter of each name. onNear(part): the
 * student has gone near a part, or, with null, back. onFault(error): it can no longer be drawn.
 */
export function stageOf(model, { parts, letters, onNear, onFault }) {
  const canvas = el('canvas', 'solid-canvas');
  const lines = document.createElementNS(NS, 'svg');
  lines.setAttribute('class', 'solid-lines');
  const tags = el('div', 'solid-names');
  const hint = el('span', 'solid-hint', 'Drag to turn');
  for (const it of [lines, hint]) it.setAttribute('aria-hidden', 'true');
  Object.assign(canvas, { tabIndex: 0, role: 'img' });
  const toFront = el('button', 'btn solid-front', 'Turn back');
  Object.assign(toFront, { type: 'button', hidden: true });
  const node = el('div', 'solid-stage', canvas, lines, tags, hint, toFront);

  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  const { view: home, steps } = model;
  const body = bodyOf(model);
  const place3d = studio(renderer, [home.yaw, home.pitch]);
  place3d.scene.add(body.group);
  const middle = new THREE.Box3().setFromPoints(body.points).getCenter(new THREE.Vector3());
  place3d.stand({ middle, reach: home.reach, floor: model.floor });
  place3d.shadow(1024);
  // On a thing with rooms in it, its own shadow falls into them: a softer and paler one leaves them open to the eye.
  place3d.scene.traverse((o) => o.isDirectionalLight && o.castShadow && Object.assign(o.shadow, { intensity: 0.62, radius: 8, blurSamples: 16 }));
  place3d.renew(); // the light from all round: without it everything is dull

  const camera = new THREE.PerspectiveCamera(OPEN, 1, 0.1, 400);
  const look = new THREE.Vector3(...home.look);
  let [yaw, pitch] = [home.yaw, home.pitch];
  let [w, h] = [0, 0];
  let small = false; // only letters have room on it
  let t = 0; // the moment it shows, in steps
  let lit = { from: new Set(), to: new Set(), share: 1 }; // what a step is about, and how far that has taken over from the one before
  let front = null; // while it grows out of the page: { share, look, dist }, the place from which it lies on the page's drawing
  let near = null; // { id, part, at, dist, aside }, where aside is how far off the middle it stands, in pixels, to be clear of the slip
  let zoom = 0; // how far one has gone there
  let pointed = null; // the id of the part under a hand, or whose name the keyboard is on
  let easy = 1; // dots to a pixel while something moves: fewer on a slow device
  let wide = 0; // how far it reaches to the sides of where the camera looks, from home

  // ---- The camera
  const eyeFrom = (a, b) => new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
  /** How far the camera stands: so near that the thing fills the height, and so far that the names have room beside it. */
  function away() {
    if (!wide) {
      const across = new THREE.Vector3(Math.cos(home.yaw), 0, -Math.sin(home.yaw));
      for (const p of body.points) wide = Math.max(wide, Math.abs(p.clone().sub(look).dot(across)));
    }
    const beside = small ? 14 : Math.min(150, 0.2 * w);
    return Math.max(home.dist, wide / (HIGH * (w / h) * (1 - (2 * beside) / w)));
  }
  const turned = () => Math.hypot(yaw - home.yaw, pitch - home.pitch);
  /** Where the camera stands, and which part of what it sees is the picture: aside moves all there is in it, as it is, by so many pixels. */
  function stand(at, dist, [a, b], [x, y]) {
    camera.setViewOffset(w, h, -x, -y, w, h);
    camera.position.copy(eyeFrom(a, b)).multiplyScalar(dist).add(at);
    camera.lookAt(at);
    camera.updateMatrixWorld();
  }
  const farOf = (n, dist) => Math.min(n.dist, dist) * (small ? 1.25 : 1); // how far off it stands from a part it is near to
  function aim() {
    const off = smooth(clamp(turned() / 0.8)); // turned, it can reach nearer to the eye: a little farther off then
    let at = look.clone().add(new THREE.Vector3(0, -0.35 * off, 0));
    const signs = model.signs?.some(({ from, to }) => t >= from && t <= to); // on a small picture they need room too
    let dist = away() * (1 + 0.1 * off) * (small && signs ? 1.22 : 1);
    let [a, b] = [yaw, pitch];
    if (front) {
      const k = front.share;
      [a, b] = [yaw * k, pitch * k];
      at = front.look.clone().lerp(at, k);
      dist = front.dist * (dist / front.dist) ** k;
    }
    let aside = [0, 0];
    if (near && zoom) {
      at.lerp(near.at, zoom);
      dist += (farOf(near, dist) - dist) * zoom;
      aside = near.aside.map((v) => v * zoom);
    }
    stand(at, dist, [a, b], aside);
  }

  /** How far off the middle a part has to stand to be clear of the slip. */
  function asideOf(n) {
    stand(n.at, farOf(n, away()), [yaw, pitch], [0, 0]);
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const p = new THREE.Vector3();
    body.places(n.id, (list, i) => {
      if (p.fromArray(list, i).project(camera).z > 1) return; // behind the eye
      const [x, y] = [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
      box.splice(0, 4, Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y));
    });
    return clearOf(box, taken, w, h);
  }

  // ---- Drawing: only when something has changed
  let asked = 0;
  let moving = 0; // how many movements run
  let dots = 0;
  let gone = false;
  function draw() {
    cancelAnimationFrame(asked);
    asked = 0;
    if (!w || gone || gl.isContextLost()) return;
    const now = moving || drag ? Math.min(easy, devicePixelRatio || 1) : clamp(devicePixelRatio || 1, 1, 2);
    if (now !== dots) {
      dots = now;
      renderer.setPixelRatio(dots);
      renderer.setSize(w, h, false);
    }
    try {
      aim();
      if (body.pose(t / steps)) place3d.moved();
      body.light((id, copy) => {
        const one = copy ? `${id}.${copy}` : id;
        return Math.max((lit.from.has(one) ? 1 - lit.share : 0) + (lit.to.has(one) ? lit.share : 0), id === pointed ? 0.45 : 0);
      });
      renderer.render(place3d.scene, camera);
      setNames();
    } catch (err) {
      gone = true;
      onFault(err);
    }
  }
  const ask = () => (asked ||= requestAnimationFrame(draw));
  /** A movement of so many milliseconds: each(share). Over when it is, or when wanted() says that it no longer counts. */
  function run(ms, each, wanted) {
    if (!ms || calm()) {
      if (wanted()) each(1);
      draw();
      return Promise.resolve();
    }
    moving++;
    return new Promise((over) => {
      const from = performance.now();
      let last = from;
      let late = 0;
      const frame = (at) => {
        if (!wanted() || gone) return end();
        const share = clamp((at - from) / ms);
        each(smooth(share));
        draw();
        late = at - last > SLOW ? late + 1 : 0;
        last = at;
        if (late === 3 && easy > 0.75) {
          easy = 0.75;
          place3d.shadow(512);
        }
        if (share === 1) return end();
        requestAnimationFrame(frame);
      };
      const end = () => {
        moving--;
        if (!moving) draw(); // sharp again
        over();
      };
      requestAnimationFrame(frame);
    });
  }
  easy = Math.min(2, devicePixelRatio || 1);

  // ---- The names
  const share = () => t / steps;
  const ray = new THREE.Raycaster();
  const inPicture = (p) => {
    const q = p.clone().project(camera);
    return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h];
  };
  const partAt = (x, y) => {
    ray.setFromCamera(new THREE.Vector2((2 * x) / w - 1, 1 - (2 * y) / h), camera);
    return body.hit(ray, (id) => !/^flow\d*$/.test(id));
  };
  /** Whether something of the model stands before a place. */
  function covered(p) {
    const to = p.clone().sub(camera.position);
    const far = to.length();
    ray.set(camera.position, to.normalize());
    const first = body.hit(ray, (id) => !/^flow\d*$/.test(id));
    return Boolean(first) && first.far < far - COVERED;
  }
  const point = (list) => new THREE.Vector3(...placeAt(list, share()));
  const aside = (list) => [0, 1].map((k) => atTime(list.map((b) => b[k]), share())); // to which side of it the name stands
  const made = new Map(); // of each name or sign { node, line }
  function tagOf(key, id, sign) {
    if (made.has(key)) return made.get(key);
    const part = parts.get(id);
    const tag = sign ? el('span', 'solid-sign', part.print) : el('button', 'solid-name', el('b', '', letters.get(id) ?? ''), el('span', '', part.name ?? part.small), el('em', ''));
    if (!sign) {
      tag.type = 'button';
      tag.dataset.id = id;
      tag.firstChild.setAttribute('aria-hidden', 'true');
      if (!letters.has(id)) tag.firstChild.remove();
    }
    const line = document.createElementNS(NS, 'g');
    line.append(...['path', 'path', 'circle'].map((name) => document.createElementNS(NS, name)));
    line.children[0].setAttribute('class', 'under');
    line.children[2].setAttribute('r', 3);
    if (!sign) lines.append(line);
    tags.append(tag);
    const it = { node: tag, line, round: null };
    made.set(key, it);
    return it;
  }
  let shown = []; // where each name points and stands: { id, x, y, lx, ly, hw, hh }
  let hidden = new Map(); // what was covered at the last look, for a turning thing: looked at anew when it rests
  /** The names there are now, each with the place it points at. */
  function wanted() {
    const all = model.names.map((n) => ({ key: n.id, id: n.id, at: point(n.at), more: n.spots ? n.spots[0].map((_, k) => point(n.spots.map((s) => s[k]))) : [], beside: aside(n.beside), state: n.state ? n.state[Math.round(share() * (n.state.length - 1))] : '' }));
    // The names that are there only from near, and those of them that the model wants to be seen on the whole picture too.
    const now = (when) => when.some(([from, to]) => t >= from && t <= to), out = (n) => (n.whole && !now(n.whole)) || (small && n.wide && !(n.wide !== true && now(n.wide)));
    const close = model.small.filter((n) => (near || (n.beside && !out(n))) && (!n.during || now(n.during)));
    return [...all, ...close.map((n) => ({ key: n.id, id: n.id, at: point(n.at), more: [], beside: n.beside ? aside(n.beside) : [0, 0], close: !n.beside || out(n) }))];
  }
  function setNames() {
    if (front && front.share < 0.6) {
      tags.style.opacity = lines.style.opacity = 0;
      return;
    }
    tags.style.opacity = lines.style.opacity = front ? (front.share - 0.6) / 0.4 : 1;
    const per = h / (2 * HIGH * camera.position.distanceTo(look)); // pixels to a unit
    const fit = small ? 0.42 : Math.min(1, per / 27);
    const busy = moving || drag;
    const look3d = near || turned() > 0.12;
    if (!busy) hidden = new Map();
    for (const { node: tag, line } of made.values()) for (const it of [tag, line]) it.classList.add('off');
    const list = wanted().map((n) => {
      if (look3d && !hidden.has(n.key)) {
        const seen = [n.at, ...n.more].findIndex((p) => !covered(p));
        hidden.set(n.key, seen);
      }
      const which = hidden.get(n.key) ?? 0;
      const [x, y] = inPicture([n.at, ...n.more][Math.max(0, which)]);
      // Near a part, a name whose place lies under the slip or the way back would point at that.
      const inside = x > 14 && x < w - 14 && y > 14 && y < h - 14 && !(near && taken.some(([x0, y0, x1, y1]) => x > x0 - GAP && x < x1 + GAP && y > y0 - GAP && y < y1 + GAP));
      const it = tagOf(n.key, n.id);
      const { node: tag, line } = it;
      const state = tag.querySelector('em');
      if (state.textContent !== (n.state ?? '')) state.textContent = n.state ?? '';
      // On a small picture only the letter is seen: who hears the page gets the name.
      const called = [parts.get(n.id).name ?? parts.get(n.id).small, n.state].filter(Boolean).join(' ');
      if (tag.getAttribute('aria-label') !== called) tag.setAttribute('aria-label', called);
      // Near a part its slip says its name, and beside it stand the names of what else is there. Meanwhile none do.
      const off = near ? zoom < 1 || n.id === near.id || which < 0 || !inside : n.close || (look3d && which < 0);
      const away = body.away(n.id);
      tag.classList.toggle('now', lit.to.has(n.id));
      tag.classList.toggle('on', pointed === n.id);
      let [dx, dy] = n.beside.map((v) => v * fit);
      if (near) [dx, dy] = [(x < w / 2 ? -1 : 1) * 64, y < h / 2 ? -34 : 34];
      it.round ??= parseFloat(getComputedStyle(tag).borderTopLeftRadius);
      return { id: n.id, tag, line, x, y, hw: tag.offsetWidth / 2, hh: tag.offsetHeight / 2, round: it.round, lx: x + dx, ly: y + dy, off: off || away };
    });
    if (near && small) {
      // There is room for a few: those nearest to the part.
      const [mx, my] = inPicture(near.at);
      const far = (a) => Math.hypot(a.x - mx, a.y - my);
      for (const a of list.filter((it) => !it.off).sort((p, q) => far(p) - far(q)).slice(FEW)) a.off = true;
    }
    clear = model.free?.filter(({ from, to }) => t >= from && t <= to).map(({ at, room }) => {
      const p = new THREE.Vector3(...at);
      return { at: inPicture(p), r: room * (h / (2 * HIGH * camera.position.distanceTo(p))) };
    }) ?? [];
    bare = clear.map(({ at: [x, y], r }) => [x - r, y - r, x + r, y + r]);
    for (const { id, at, from, to, arrow } of model.signs ?? []) {
      const { node: tag } = tagOf(`${id} ${at}`, id, true);
      const [x, y] = inPicture(new THREE.Vector3(...at));
      const hw = tag.offsetWidth / 2;
      list.push({ id, tag, sign: true, x, y, lx: x + (x < w / 2 ? -hw : hw), ly: y, hw, hh: tag.offsetHeight / 2, off: Boolean(near) || t < from || t > to });
      if (!arrow || list.at(-1).off) continue;
      const ends = arrow.map((p) => inPicture(new THREE.Vector3(...p)));
      const wide = 0.42 * (h / (2 * HIGH * camera.position.distanceTo(look))); // half as wide as its head
      bare.push([Math.min(ends[0][0], ends[1][0]) - wide, Math.min(ends[0][1], ends[1][1]) - wide, Math.max(ends[0][0], ends[1][0]) + wide, Math.max(ends[0][1], ends[1][1]) + wide]);
    }
    const on = list.filter((a) => !a.off);
    apart(on);
    for (const a of list) {
      const { tag, line, x, y, hw, hh, lx, ly, off, sign } = a;
      tag.classList.toggle('off', off);
      tag.style.transform = `translate(${(lx - hw).toFixed(1)}px, ${(ly - hh).toFixed(1)}px)`;
      if (sign) continue;
      line.classList.toggle('off', off);
      const [ex, ey] = edgeOf(a);
      for (const path of [line.children[0], line.children[1]]) path.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`);
      line.children[2].setAttribute('cx', x.toFixed(1));
      line.children[2].setAttribute('cy', y.toFixed(1));
    }
    shown = on.filter((a) => !a.sign);
    toFront.hidden = Boolean(near || front) || turned() < ASIDE;
  }
  let clear = []; // the places the model wants free: { at, r }. No line may cross them either
  let bare = []; // what neither names nor signs may cover: those places, and the arrows with a sign, for they say which way it goes
  let hintSize = null; // it has one only once it is seen
  let taken = []; // the corners where something else stands: [left, top, right, bottom]
  /** Moves names that touch each other, the edge or a taken corner. */
  function apart(on) {
    const boxOf = (a) => [a.lx - a.hw, a.ly - a.hh, a.lx + a.hw, a.ly + a.hh];
    if (!hintSize?.[0] && hint.isConnected) hintSize = [hint.offsetWidth, hint.offsetHeight];
    const held = hint.isConnected && !near ? [...taken, [w - hintSize[0] - 12, h - hintSize[1] - 8, w, h]] : taken; // no name under the hint either
    const keep = (a) => {
      a.lx = clamp(a.lx, a.hw + GAP, w - a.hw - GAP);
      a.ly = clamp(a.ly, a.hh + GAP, h - a.hh - GAP);
      const boxes = [...held, ...bare, ...fixed];
      const free = (x, y) => boxes.every(([x0, y0, x1, y1]) => x + a.hw <= x0 - GAP + 1 || x - a.hw >= x1 + GAP - 1 || y + a.hh <= y0 - GAP + 1 || y - a.hh >= y1 + GAP - 1);
      if (free(a.lx, a.ly)) return;
      // Over what is in its way, under it or beside it: the nearest place that is free.
      const [best] = boxes
        .flatMap(([x0, y0, x1, y1]) => [[a.lx, y0 - GAP - a.hh], [a.lx, y1 + GAP + a.hh], [x0 - GAP - a.hw, a.ly], [x1 + GAP + a.hw, a.ly], [x1 + GAP + a.hw, y0 - GAP - a.hh], [x1 + GAP + a.hw, y1 + GAP + a.hh]])
        .filter(([x, y]) => x >= a.hw + GAP && x <= w - a.hw - GAP && y >= a.hh + GAP && y <= h - a.hh - GAP && free(x, y))
        .sort((p, q) => Math.hypot(p[0] - a.lx, p[1] - a.ly) - Math.hypot(q[0] - a.lx, q[1] - a.ly));
      if (best) [a.lx, a.ly] = best;
    };
    // The signs stand where their arrows end, and the names keep off them.
    const fixed = [];
    for (const a of on.filter((it) => it.sign)) {
      keep(a);
      fixed.push(boxOf(a));
    }
    on = on.filter((a) => !a.sign);
    const wish = on.map((a) => [a.lx, a.ly]);
    on.forEach((a) => keep(a));
    let touch = true;
    for (let round = 0; round < 24 && touch; round++) {
      touch = false;
      for (const a of on) {
        for (const b of on) {
          if (a === b || a.ly > b.ly || (a.ly === b.ly && a.id > b.id) || Math.abs(a.lx - b.lx) >= a.hw + b.hw + GAP) continue;
          const over = a.hh + b.hh + GAP - (b.ly - a.ly);
          if (over <= 0.5) continue;
          touch = true;
          a.ly -= over / 2;
          b.ly += over / 2;
        }
      }
      if (touch) on.forEach((a) => keep(a));
    }
    const moved = (a, k) => Math.hypot(a.lx - wish[k][0], a.ly - wish[k][1]);
    const crosses = (a) => {
      const [ex, ey] = edgeOf(a);
      const [dx, dy] = [ex - a.x, ey - a.y];
      return clear.some(({ at: [x, y] }) => {
        const k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1));
        return Math.hypot(a.x + k * dx - x, a.y + k * dy - y) < PASSES;
      });
    };
    if (!touch && on.every((a, k) => moved(a, k) < FAR && !crosses(a))) return;
    // Where it is as tight as that, pushing doesn't come right. Then one after the other takes the best of the free places: near to where
    // it wants to be and to what it names, and not over what another one names. The widest come first, for they fit in the fewest.
    const put = [...held, ...bare, ...fixed];
    on.forEach((a, k) => ([a.lx, a.ly] = wish[k]));
    for (const a of [...on].sort((p, q) => q.hw - p.hw)) {
      let best = null;
      let least = Infinity;
      for (let x = a.hw + 2; x <= w - a.hw - 2; x += 8) {
        for (let y = a.hh + 2; y <= h - a.hh - 2; y += 6) {
          let cost = Math.hypot(x - a.lx, y - a.ly) + 0.7 * Math.hypot(x - a.x, y - a.y);
          if (cost >= least) continue;
          for (const b of on) if (Math.abs(b.x - x) < a.hw + 12 && Math.abs(b.y - y) < a.hh + 12) cost += 120;
          if (clear.length && crosses({ ...a, lx: x, ly: y })) cost += 240;
          if (cost >= least || put.some(([x0, y0, x1, y1]) => x + a.hw > x0 - 3 && x - a.hw < x1 + 3 && y + a.hh > y0 - 3 && y - a.hh < y1 + 3)) continue;
          [best, least] = [[x, y], cost];
        }
      }
      if (best) [a.lx, a.ly] = best;
      put.push(boxOf(a));
    }
  }

  // ---- Near a part and back
  let trip = 0;
  const known = (id) => Boolean(parts.get(id)?.name ?? parts.get(id)?.small);
  /** Goes near a part. at: the place on it that was pressed, else where its name points. */
  async function visit(id, at = null) {
    const mine = ++trip;
    const n = model.names.find((it) => it.id === id);
    const tiny = model.small.find((it) => it.id === id);
    const around = body.around(id);
    const was = near && zoom ? near : null;
    const next = { id, part: parts.get(id), at: n ? point(n.at) : at ?? (tiny ? point(tiny.at) : around.center.clone()), dist: n?.near ?? clamp(around.radius * 4.2, 10, 19) };
    pointed = null;
    onNear(next.part);
    next.aside = asideOf(next);
    if (was) {
      // On to another: straight there.
      near = { ...next, at: was.at.clone(), dist: was.dist, aside: was.aside };
      const start = zoom;
      await run(GO, (k) => {
        near.at.lerpVectors(was.at, next.at, k);
        near.dist = was.dist + (next.dist - was.dist) * k;
        near.aside = was.aside.map((v, i) => v + (next.aside[i] - v) * k);
        zoom = start + (1 - start) * k;
      }, () => mine === trip);
    } else {
      near = next;
      await run(GO, (k) => (zoom = k), () => mine === trip);
    }
  }
  async function leave(ms = GO) {
    if (!near) return;
    const mine = ++trip;
    const from = zoom;
    onNear(null);
    await run(ms, (k) => (zoom = from * (1 - k)), () => mine === trip);
    if (mine !== trip) return;
    near = null;
    zoom = 0;
    draw();
  }

  // ---- A hand on it
  let drag = null;
  const place = (e) => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  /** What a press at a place means: a name's dot close by, for a small part is hard to hit, else the part that is there. */
  function meant([x, y], kind) {
    const close = shown.map((a) => ({ a, far: Math.hypot(a.x - x, a.y - y) })).sort((a, b) => a.far - b.far)[0];
    const on = partAt(x, y);
    const own = on && known(on.id);
    if (close && close.far < (own ? 9 : REACH[kind] ?? REACH.mouse)) return { id: close.a.id };
    if (own && !model.names.some((n) => n.id === on.id)) return { id: on.id, at: on.at };
    return own ? { id: on.id } : close && close.far < 2 * REACH.mouse ? { id: close.a.id } : null;
  }
  const aimAt = (id) => {
    if (id === pointed) return;
    pointed = id;
    canvas.style.cursor = id ? 'zoom-in' : '';
    ask();
  };
  const turn = (a, b) => {
    yaw = a;
    pitch = clamp(b, -0.35, 1.1);
    hint.remove();
    ask();
  };
  /** Back to where one sees it from the front. */
  let turning = 0;
  function straight(ms = GO) {
    const mine = ++turning;
    const [a, b] = [Math.atan2(Math.sin(yaw - home.yaw), Math.cos(yaw - home.yaw)), pitch - home.pitch];
    return run(ms, (k) => ([yaw, pitch] = [home.yaw + a * (1 - k), home.pitch + b * (1 - k)]), () => mine === turning && !drag);
  }
  toFront.addEventListener('click', () => {
    canvas.focus({ preventScroll: true });
    straight();
  });
  const counts = counter();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { at: [e.clientX, e.clientY], yaw, pitch, far: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType !== 'touch' && !moving && !front) aimAt(meant(place(e), 'mouse')?.id ?? null);
      return;
    }
    const [dx, dy] = [e.clientX - drag.at[0], e.clientY - drag.at[1]];
    if (!drag.far && Math.hypot(dx, dy) < HELD) return;
    if (!drag.far) canvas.setPointerCapture(e.pointerId);
    drag.far = true;
    pointed = null;
    turn(drag.yaw - dx * 0.008, drag.pitch + dy * 0.008);
  });
  const drop = () => {
    const was = drag;
    drag = null;
    if (was?.far) draw();
    return was;
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('pointerleave', () => aimAt(null));
  let dragged = false; // the press that comes after a drag is none
  canvas.addEventListener('pointerdown', () => (dragged = false), true);
  canvas.addEventListener('pointermove', () => (dragged ||= Boolean(drag?.far)));
  canvas.addEventListener('click', (e) => {
    if (dragged || front || !counts(e)) return;
    const on = meant(place(e), e.pointerType);
    if (on && on.id !== near?.id) visit(on.id, on.at);
    else leave();
  });
  tags.addEventListener('click', (e) => {
    const id = e.target.closest('button')?.dataset.id;
    if (id && counts(e)) visit(id);
  });
  for (const [kind, on] of [['focusin', true], ['pointerover', true], ['focusout', false], ['pointerout', false]]) tags.addEventListener(kind, (e) => {
    const it = e.target.closest('button');
    if (it && !moving && (kind !== 'focusin' || it.matches(':focus-visible'))) aimAt(on ? it.dataset.id : null);
  });
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
    if (!k) return;
    e.preventDefault();
    turn(yaw + k[0], pitch + k[1]);
  });
  let lost = 0;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    clearTimeout(lost);
    if (!gone) lost = setTimeout(() => !gone && onFault(new Error('the browser took the drawing away')), LOST);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    place3d.renew();
    draw();
  });

  let last = 0; // the last way that was asked for
  return {
    node,
    get near() {
      return near;
    },
    /** What the picture says of itself to who can't see it. */
    say: (words) => canvas.setAttribute('aria-label', words),
    /** The size it is drawn at, whether it is a small one, and the corners that something else stands in. */
    size(W, H, isSmall, corners) {
      const other = W !== w || H !== h || isSmall !== small;
      [w, h, small, taken] = [W, H, isSmall, corners];
      for (const it of made.values()) it.round = null;
      wide = 0;
      dots = 0;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      place3d.lineAt(w, h);
      body.lineAt(w, h);
      if (near && other) near.aside = asideOf(near);
      ask();
    },
    look(dark) {
      place3d.look(dark);
      body.look(dark);
      ask();
    },
    /** Draws it once, unseen, for the first picture is the one that takes long: its paints are got ready beside the page's own work. */
    async warm() {
      cancelAnimationFrame(asked);
      asked = 0;
      aim();
      await renderer.compileAsync(place3d.scene, camera);
      if (!gone) draw();
    },
    /** Grows out of the page. page: { s, x, y }, the pixels to a unit there and where the middle of the thing's own measure lies in the picture. */
    async rise(page, ms) {
      const dist = h / (2 * HIGH * page.s);
      front = { share: 0, dist, look: new THREE.Vector3((w / 2 - page.x) / page.s, (page.y - h / 2) / page.s, 0) };
      await run(ms, (k) => (front.share = k), () => Boolean(front));
      front = null;
      draw();
    },
    /** To a step. ms: 0 for at once. about: the ids of the parts it is about, and of a row the copies too, as pin.3. */
    async show(to, about, { ms = (to > t && model.times?.[to - 1]) || STEP, from = t } = {}) {
      const mine = ++last;
      if (Math.abs(to - t) <= 1) from = t; // from where it is, also in the middle of a step
      if (turned() > AWAY) straight(ms);
      lit = { from: lit.share < 1 ? new Set() : lit.to, to: new Set(about), share: 0 };
      await run(Math.abs(to - from) > 1 ? 0 : ms, (k) => {
        t = from + (to - from) * k;
        lit.share = k;
      }, () => mine === last);
    },
    visit,
    leave,
    draw: ask,
    free() {
      gone = true;
      body.free();
      place3d.free();
      renderer.dispose();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
