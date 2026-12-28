// The rig block: a 3D object of simple parts on hinges, played through the model's keyframes. The student plays it at
// full, half or quarter speed, scrubs it, steps from pose to pose and drags to turn it round. It stands on squared paper in soft
// light with a thin ink line round each part (rig/studio.js, rig/model.js); what a pose is about has a name beside it, three at
// most, and a press on any other part says its name. Where the device can't draw 3D (no WebGL), the poses' captions show as a
// numbered list instead. THREE is the inlined three.js (a classic script before this one).
import { poseAt, duration, filled, VIEW } from '../engines/rig.js';
import { look, place, kinds, hiders } from './rignames.js';
import { studio } from './rig/studio.js';
import { modelOf } from './rig/model.js';
import { handsReady } from './rig/hand.js';
import { ROLES } from './palette.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const NAMES = 3; // the most names in a picture; an arrow's words come on top of them
const OPEN = 26; // how wide the camera sees, in degrees: from afar, so that what is near does not look too large
const FILL = 0.92; // how much of the picture the move may take, across and up
const SLOW = 55; // a picture that takes longer than this to draw, in milliseconds, is made simpler
const SIGN = 'M-7 -2H0.5V-6L7 0L0.5 6V2H-7Z'; // the small arrow in a tag
const ROUND = 'M-5.8 5.8A8 8 0 1 1 7.7 1L10 1L5.8 7L1.2 1L4 1A4.6 4.6 0 1 0 -3.3 3.3Z'; // and the one of a turn, clockwise
const BEAT = 32; // what flows is drawn 30 times a second at most: every second time a screen asks, which is 33 ms and a little less now and then
const THIRD = 3; // while it moves the names look for their places in one picture of so many, and go along with their parts in the others
const AWAY = 4000; // for how long nobody has to have seen a drawing before it gives the graphics card back what it has there, in milliseconds
// How a slow device draws it: a coarser shadow, then the least one, nothing that flows while the move stands, and as it moves one
// dot to a pixel.
const EASIER = [{ shadow: 2048 }, { shadow: 1024 }, { shadow: 512, calm: true }];

// Without a graphics card the browser draws with the processor: it says so in the name of the card.
function drawsItself(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
}

// A renderer on the canvas, or null where the device has no WebGL. The context comes first, so a missing one is a plain
// answer rather than an error from three.js.
function rendererFor(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  try {
    return new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  } catch {
    return null;
  }
}

// Without WebGL: the poses in words, in order.
// says: what stands in the picture of each.
function posesList(frames, says, rich, mayAsk) {
  const captions = frames.map((f, k) => [f.caption, says[k].join('. ')]).filter((text) => text.some(Boolean));
  return [
    el('p', { className: 'left-out' }, captions.length ? 'This device can’t draw the 3D model. Here is the move, pose by pose.' : `This device can’t draw the 3D model.${mayAsk ? ' Ask Claude to describe the move.' : ''}`),
    captions.length ? el('ol', { className: 'rig-poses' }, ...captions.map(([text, words]) => el('li', {}, rich(text), words && el('span', { className: 'rig-also' }, `${text ? ' ' : ''}${words}.`)))) : null,
  ].filter(Boolean);
}

// A part's id in words, where it has no better name: "bite-handle" and "biteHandle" read "bite handle".
const words = (id) => id.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

// A name begins with a capital letter, but for one with a capital of its own further on (pH).
const capital = (text) => text.replace(/^\p{Ll}(?!\p{Lu})/u, (first) => first.toUpperCase());

// The rig in its own card (c), as a figure: the drawing, with the pose's number in its corner, and the pose's caption; then the time in
// the move, the speed, and a pose back or on (on a phone right under the drawing). The card's main button plays it,
// and once the move has been seen to its end that is Continue, with Play again beside it. With compact set, inside a
// steps card: the drawing and under it a list for what the card adds (view), and Play this step with the speed (controls), while the
// steps move it with go(from, to), which plays the move from one moment to the next (or shows the second at once, without animate), and
// light the parts each is about with highlight(ids), and stop() ends what plays. names: what each part is called, by id; said: the
// lesson's words, which may tell parts of one kind apart. drawn is false where the device can't draw it: the card lists the poses
// instead, and a steps card keeps its flat diagram.
export function rigBlock(b, { c, tell, rich, plain, btn, player, choice, mayAsk }, { compact = false, names = Object.create(null), said = '' } = {}) {
  const frames = filled(b);
  const nameOf = (p) => capital(plain(Object.hasOwn(names, p.id) ? names[p.id] : words(p.id)));
  const parts = kinds(b.parts, nameOf, said).filter((l) => b.parts[l.parts[0]].shape !== 'none'); // that one only holds others
  const canvas = el('canvas', { className: 'rig-canvas', tabIndex: 0, role: 'img' }); // its label is below, with what the captions speak of
  const renderer = rendererFor(canvas);
  // The words that stand in the picture of each pose, for who hears the page or has no picture: the names it gives, and what its
  // arrows say.
  const says = frames.map((f) => {
    const named = Object.entries(f.names).flatMap(([id, text]) => b.parts.filter((p) => p.id === id).map((p) => (text ? capital(plain(text)) : nameOf(p))));
    return [...new Set([...named, ...f.arrows.filter((a) => a.says).map((a) => capital(plain(a.says)))])];
  });
  if (!renderer) return { nodes: compact ? [] : posesList(frames, says, rich, mayAsk), drawn: false };
  const stage = el('div', { className: 'rig-stage' }, canvas);
  // The pose's caption, said aloud as it changes (a live region), from the buttons and the slider as while it plays. It
  // keeps the height of the longest one (each is under the shown one, out of sight), so what is under it stays put as
  // the captions change.
  // After it, out of sight, come the words in the picture. Beside a step there is no caption, and they are said by themselves.
  const caption = el('span', { className: 'now' });
  const inWords = el('span', { className: 'sr-only' });
  const live = el('span', { ariaLive: 'polite', ariaAtomic: 'true' }, compact ? null : caption, inWords);
  if (compact) stage.append(live);
  const captions = el('figcaption', { className: 'rig-caption' }, live, ...frames.map((f) => el('span', { className: 'sizer', ariaHidden: 'true' }, rich(f.caption))));
  const speed = choice('Speed', [['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']], '0.5');

  const seenFrom = (b.view ?? VIEW).map((degrees) => (degrees * Math.PI) / 180);
  const place3d = studio(renderer, seenFrom);
  const T = duration(b);
  let model = null; // it comes once the card has shown its frame (build)
  const dark = () => document.documentElement.dataset.theme === 'dark';
  place3d.look(dark());

  // ---- The camera. It stands as near as the whole move allows, so nothing leaves the picture as it plays, and looks at the middle
  // of what there is to see from that side. Turning the model takes the camera back only where the move would not fit from that side,
  // and never nearer, so a drag turns the model and does not zoom.
  const camera = new THREE.PerspectiveCamera(OPEN, 16 / 10, 0.01, 1000);
  let [yaw, pitch] = seenFrom;
  let dist = 0;
  function aim() {
    const from = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const across = new THREE.Vector3(0, 1, 0).cross(from).normalize();
    const up = from.clone().cross(across);
    const tall = Math.tan((OPEN * Math.PI) / 360) * FILL;
    // For each of the four sides of the picture, the point that is nearest to going out of it: how far the camera has to stand
    // back for the left and the right one, and for the top and the bottom one, and where between them it stands.
    const [x, y] = [[across, tall * camera.aspect], [up, tall]].map(([way, open]) => {
      let [least, most] = [Infinity, -Infinity];
      for (const p of model.points) {
        const [at, near] = [p.dot(way), p.dot(from) * open];
        least = Math.min(least, at - near);
        most = Math.max(most, at + near);
      }
      return { back: (most - least) / (2 * open), at: (most + least) / 2 };
    });
    dist = Math.max(dist, x.back, y.back, 1e-3);
    camera.position.copy(from).multiplyScalar(dist).addScaledVector(across, x.at).addScaledVector(up, y.at);
    camera.lookAt(camera.position.clone().sub(from));
    camera.near = dist / 20;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  // ---- Drawing, only when something has changed, and never while it is out of sight
  const gl = renderer.getContext();
  let ease = drawsItself(gl) ? 1 : 0; // which of EASIER
  let inSight = true;
  let late = false; // something changed while nobody saw it
  let flowed = 0; // for how long what flows has done so, in seconds
  let sized = ''; // the picture's size when it was last drawn, and the screen's dots to a pixel (zoom changes them): new ones are a new shape to draw at
  const moves = () => playing || drag !== null;
  const dotsNow = () => (EASIER[ease].calm && moves() ? 1 : Math.min(2, window.devicePixelRatio || 1));
  let since = 0; // how many pictures ago the names looked for their places
  function draw(named = true) {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h || !model) return;
    const began = performance.now();
    const dots = dotsNow();
    if (sized !== `${w} ${h} ${dots}`) {
      if (!sized.startsWith(`${w} ${h} `)) {
        camera.aspect = w / h;
        dist = 0;
        spots.clear();
        since = 0;
      }
      sized = `${w} ${h} ${dots}`;
      renderer.setPixelRatio(dots);
      renderer.setSize(w, h, false);
      place3d.lineAt(w, h);
    }
    aim();
    place3d.turnTo(camera); // first, as the names keep off the letters
    if (named) {
      since = moves() ? since % THIRD : 0;
      if (since) shiftNames();
      else nameParts();
      since += 1;
    }
    late = !inSight;
    if (late || gl.isContextLost()) return;
    model.glide(flowed, camera, h);
    renderer.render(place3d.scene, camera);
    timed(began);
  }
  // How long a picture takes, with all that the page itself does for it: a fence behind it says when it is done. Two slow ones one after another, but for the first, which is
  // slow anywhere, and it is drawn more simply from then on.
  let waits = null;
  let drawn = 0;
  let slow = 0;
  function timed(from) {
    drawn += 1;
    if (waits || drawn < 3 || ease === EASIER.length - 1) return;
    waits = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const ask = () => {
      const state = gl.isContextLost() ? gl.WAIT_FAILED : gl.clientWaitSync(waits, 0, 0);
      if (state === gl.TIMEOUT_EXPIRED) return setTimeout(ask, 4);
      gl.deleteSync(waits);
      waits = null;
      if (state === gl.WAIT_FAILED) return;
      slow = performance.now() - from > SLOW ? slow + 1 : 0;
      if (slow < 2) return;
      slow = 0;
      ease += 1;
      place3d.shadow(EASIER[ease].shadow);
      draw(false);
    };
    setTimeout(ask);
  }
  place3d.shadow(EASIER[ease].shadow);

  // What flows goes on while the move stands, where the student has not asked for less motion: one picture after another, for as
  // long as there is something that flows and somebody can see it.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let running = 0;
  const runs = () => inSight && !document.hidden && !calm.matches && !EASIER[ease].calm && !playing && canvas.clientWidth > 0 && model?.flowing();
  function run() {
    if (running || !runs()) return;
    let before = performance.now();
    const step = (at) => {
      running = 0;
      if (!runs()) return;
      if (at - before >= BEAT) {
        flowed += Math.min(0.1, (at - before) / 1000);
        before = at;
        draw(false);
      }
      running = requestAnimationFrame(step);
    };
    running = requestAnimationFrame(step);
  }

  // ---- The names in the picture: each a tag beside its part, with a line to it that ends in a dot, moved as the model turns and
  // plays. They are the ones the pose gives, the first of them the one to look at; where it gives none, those of the parts its
  // caption speaks of; and beside a step, those of the parts it is about. Then what the arrows say, and the part under the pointer or
  // the one last pressed.
  const layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  layer.setAttribute('class', 'rig-lines');
  const overlay = el('div', { className: 'rig-names', ariaHidden: 'true' }, layer);
  stage.append(overlay);
  const at = new Map(b.parts.map((p, i) => [p.id, i]));
  let lit = new Set(); // the parts picked out (highlight)
  let pointed = -1; // the part under the pointer
  let pressed = -1; // and the one pressed last
  let shownPose = frames[0];
  // Where some words speak of a part: "the brushes" are the top brush and the bottom brush.
  const spokenAt = (name, text) => {
    const whole = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const last = whole.split(/\s+/).at(-1);
    return text.search(new RegExp(`(?<![\\p{L}\\p{N}])(?:${whole}(?:e?s)?|${last}e?s)(?![\\p{L}\\p{N}])`, 'iu'));
  };
  const one = parts.filter((l) => !l.many);
  const kindOf = (i) => one.find((l) => l.parts.includes(i)) ?? { name: nameOf(b.parts[i]), parts: [i] };
  const spoken = frames.map((f) => {
    const found = one.map((l) => ({ l, at: spokenAt(l.name, plain(f.caption)) })).filter((x) => x.at >= 0).sort((x, y) => x.at - y.at).map((x) => x.l);
    return found.length ? found : one.length <= NAMES ? one : []; // a model of a few parts has them named whatever is said
  });
  // For who hears the page: the parts that the captions speak of or a pose names, called as in those, and no other. The rest only
  // holds the model up, or fills it. A name that a pose gives can say more than what the part is ("Methyl, CH₃"): so far as its
  // comma. Of a model that nothing is said of, all of them.
  const spokenOf = b.parts.flatMap((p, i) => {
    const line = spoken.flat().find((l) => l.parts.includes(i));
    const given = frames.flatMap((f) => (Object.hasOwn(f.names, p.id) ? [f.names[p.id]] : []));
    return line ? [line.name] : !given.length ? [] : given.includes('') ? [kindOf(i).name] : [capital(plain(given[0])).split(/,\s/)[0]];
  });
  const shows = [...new Set(spokenOf.length ? spokenOf : parts.map((l) => l.name))];
  canvas.ariaLabel = `3D model, ${plain(b.title ?? b.id)}. It shows ${shows.join(', ')}. Drag or use the arrow keys to turn it.`;
  function wanted() {
    const arrows = model.saying(); // a part whose arrow says something needs no name beside that
    const own = Object.entries(shownPose.names).filter(([id]) => at.has(id)).map(([id, text], k) => ({ text: text ? capital(plain(text)) : nameOf(b.parts[at.get(id)]), parts: [at.get(id)], now: k === 0, must: k === 0, wish: true }));
    let list = own.length ? own : spoken[lastIndex].map((l) => ({ text: l.name, parts: l.parts.filter((i) => !arrows.some((a) => a.on === i)) }));
    if (lit.size) {
      const its = (n) => n.parts.some((i) => lit.has(b.parts[i].id));
      const named = list.filter(its);
      const rest = one.filter((l) => its(l) && !named.some((n) => n.parts.some((i) => l.parts.includes(i))));
      list = [...named, ...rest.map((l) => ({ text: l.name, parts: l.parts.filter((i) => lit.has(b.parts[i].id)) }))].map((n) => ({ ...n, wish: true }));
    }
    list = list.map((n) => ({ ...n, parts: n.parts.filter(model.there) })).filter((n) => n.parts.length).slice(0, NAMES);
    list.splice(1, 0, ...arrows.map(({ part, says, kind, ends, axis }) => ({ arrow: { kind, ends, axis }, text: capital(plain(says)), parts: [part], must: true })));
    for (const i of new Set([pointed, pressed])) {
      if (i >= 0 && model.there(i) && !list.some((n) => n.parts.includes(i))) list.push({ text: kindOf(i).name, parts: [i], must: true, asked: true });
    }
    return list;
  }
  const tags = new Map(); // what a tag says and of what -> { node, line, w, h }
  function tagOf(key, text, arrow) {
    if (tags.has(key)) return tags.get(key);
    // The line, over a wider one in the paper's colour, so that it can be followed over other parts; and a dot on its part.
    const line = document.createElementNS(layer.namespaceURI, 'g');
    line.append(...['path', 'path', 'circle'].map((tag) => document.createElementNS(layer.namespaceURI, tag)));
    const tag = { node: el('span', { className: 'rig-name' }, text), line };
    if (arrow) {
      // What an arrow says has a small one before it, of the same colour, that points the same way.
      tag.sign = document.createElementNS(layer.namespaceURI, 'svg');
      tag.sign.setAttribute('viewBox', '-8 -8 16 16');
      tag.sign.append(document.createElementNS(layer.namespaceURI, 'path'));
      tag.sign.firstChild.setAttribute('d', arrow.axis ? ROUND : SIGN);
      tag.sign.firstChild.setAttribute('fill', ROLES[arrow.axis ? 'move' : arrow.kind]);
      tag.node.prepend(tag.sign);
    }
    layer.append(line);
    overlay.append(tag.node);
    [tag.w, tag.h] = [tag.node.offsetWidth, tag.node.offsetHeight];
    resized.observe(tag.node);
    tags.set(key, tag);
    return tag;
  }
  let taken = []; // the corners that say other things
  function findTaken() {
    const box = stage.getBoundingClientRect();
    taken = [...stage.querySelectorAll(':scope > .caption')].map((n) => n.getBoundingClientRect()).map((r) => ({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }));
  }
  function viewNow() {
    const m = camera.matrixWorld.elements;
    const tall = Math.tan((OPEN * Math.PI) / 360);
    const axis = (k, by) => [m[k] * by, m[k + 1] * by, m[k + 2] * by];
    return { solids: model.sights(), eye: [m[12], m[13], m[14]], ahead: axis(8, -1), right: axis(0, tall * camera.aspect), up: axis(4, tall), w: canvas.clientWidth, h: canvas.clientHeight };
  }
  // Where a point of the world is in the picture.
  function inPicture(point) {
    if (!point) return null;
    const { x, y } = point.clone().project(camera);
    return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight };
  }
  const touches = (part, { x, y }) => {
    ray.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera);
    return model.meets(ray, part);
  };
  // What there is to read on the parts, as boxes in the picture: the letters that face who looks.
  const readable = () => model.letters().flatMap(({ part, corners }) => {
    const spots = corners.map(inPicture);
    const [from, right, , up] = spots;
    if ((right.x - from.x) * (up.y - from.y) >= (right.y - from.y) * (up.x - from.x)) return [];
    const [xs, ys] = [spots.map((p) => p.x), spots.map((p) => p.y)];
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return [{ part, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }];
  });
  // What hides much of a part that the pose names goes pale, so that one sees what is spoken of. (An arrow shows through by itself.)
  let before = new Set();
  let paling = 0;
  function makeWay(list) {
    const about = list.filter((n) => n.must || n.wish);
    const arrows = model.pointing();
    const watch = [...new Set(about.map((n) => (n.parts.length === 1 ? n.parts[0] : -1)).filter((i) => i >= 0 && !arrows.includes(i) && !model.goesOn(i)))];
    before = watch.length ? hiders(viewNow(), watch, new Set(model.solid()), before) : new Set();
    if (model.part(before, calm.matches || !drawn ? 1 : 0.12) || paling || playing) return;
    paling = requestAnimationFrame(() => {
      paling = 0;
      draw();
    });
  }
  let spots = new Map(); // where each tag stands, by its key, as the names last looked for their places
  let points = new Map(); // and where in the picture the middle of its part was then
  const middle = (part) => inPicture(model.middleOf(part));
  function nameParts() {
    if (!model) return;
    const list = wanted().map((n) => {
      const key = [n.arrow ? (n.arrow.axis ? 'turn' : n.arrow.kind) : '', ...n.parts, n.text].join(' ');
      return { ...n, key, tag: tagOf(key, n.text, n.arrow) };
    });
    makeWay(list);
    findTaken();
    const found = list.length ? place(list.map(({ parts: of, text, must, wish, tag }) => ({ parts: of, must, wish, at: model.spotsOf(of[0], text, camera.position).map(inPicture), aside: of.some(model.lettered), w: tag.w, h: tag.h })), look(viewNow()), taken, list.map(({ key }) => spots.get(key)), touches, readable(), Object.keys(shownPose.flow).map((id) => at.get(id))) : [];
    spots = new Map(list.map(({ key }, k) => [key, found[k]]));
    points = new Map([...spots].flatMap(([key, spot]) => (spot?.box ? [[key, middle(spot.on)]] : [])));
    for (const [key, { node, line }] of tags) {
      const spot = spots.get(key);
      line.removeAttribute('transform');
      node.style.visibility = spot?.box ? '' : 'hidden';
      line.style.display = spot?.box ? '' : 'none';
      if (!spot?.box) continue;
      const { box, line: ends } = spot;
      node.style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
      const [under, over, dot] = line.children;
      for (const path of [under, over]) path.setAttribute('d', `M${ends.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`);
      dot.setAttribute('cx', ends[0].x.toFixed(1));
      dot.setAttribute('cy', ends[0].y.toFixed(1));
    }
    for (const { tag, now, asked, arrow } of list) {
      if (arrow) {
        const [from, to] = arrow.ends.map(inPicture);
        if (arrow.axis) {
          // Round the way one sees it go.
          const against = arrow.axis.dot(camera.position.clone().sub(arrow.ends[0])) > 0;
          tag.sign.firstChild.setAttribute('transform', `scale(${against ? -0.9 : 0.9} 0.9)`);
        } else tag.sign.firstChild.setAttribute('transform', `rotate(${((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI).toFixed(0)})`);
      }
      tag.node.classList.toggle('first', Boolean(now));
      tag.node.classList.toggle('asked', Boolean(asked));
    }
  }
  // Each goes along with its part, with its line.
  function shiftNames() {
    for (const [key, before] of points) {
      const [{ node, line }, { box, on }] = [tags.get(key), spots.get(key)];
      const to = middle(on);
      const [x, y] = [to.x - before.x, to.y - before.y];
      node.style.transform = `translate(${(box.x + x).toFixed(1)}px, ${(box.y + y).toFixed(1)}px)`;
      line.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    }
  }

  // ---- The move
  let t = 0;
  let end = T; // where playing stops
  let playing = false;
  let lastIndex = 0;
  let told = false; // whether the caption is there yet
  let shown = () => {}; // what the controls say of the pose shown (its place in the move), and of playing: set below
  let played = () => {};
  function show(time) {
    t = Math.max(0, Math.min(T, time));
    const f = model?.pose(t) ?? poseAt(b, t);
    place3d.moved();
    stage.dataset.t = t.toFixed(2);
    if (f.index !== lastIndex || !told) {
      told = true;
      since = 0;
      lastIndex = f.index;
      shownPose = frames[f.index];
      pressed = -1;
      caption.replaceChildren(rich(f.caption));
      inWords.textContent = says[f.index].length ? ` In the picture it says ${says[f.index].join(', ')}.` : '';
    }
    shown(f.index);
    draw();
    run();
  }
  let last = 0;
  function tick(now) {
    if (!playing) return;
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // a frame's time can be a little before playFrom's
    last = now;
    flowed += dt * Number(speed.value);
    show(Math.min(end, t + dt * Number(speed.value)));
    if (t < end) requestAnimationFrame(tick);
    else stop();
  }
  function setPlaying(on) {
    const was = playing;
    playing = on;
    stage.dataset.playing = String(on);
    played();
    if (was && !on) draw(); // as it stands now: the names at their places, and what hides a part that is named pale all the way
    else rest();
    run();
  }
  // At rest it is as sharp as the screen, however slow the device.
  function rest() {
    if (sized && !moves() && !sized.endsWith(` ${dotsNow()}`)) draw(false);
  }
  function playFrom(from, to) {
    show(from);
    end = to;
    setPlaying(true);
    last = performance.now();
    requestAnimationFrame(tick);
  }
  const stop = () => setPlaying(false);

  // ---- Turning it round: drag, or the arrow keys when the drawing has focus. And a press on a part, or a pointer that rests on it,
  // says its name.
  let drag = null;
  const hint = el('span', { className: 'caption rig-hint', ariaHidden: 'true' }, 'Drag to turn'); // until it has been
  const ray = new THREE.Raycaster();
  function partUnder(e) {
    if (!model) return -1;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    return model.hit(ray);
  }
  const tip = (yawTo, pitchTo) => {
    yaw = yawTo;
    pitch = Math.max(-1.4, Math.min(1.4, pitchTo));
    draw();
  };
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw, pitch, far: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType === 'touch' || playing) return;
      const on = partUnder(e);
      if (on === pointed) return;
      pointed = on;
      return nameParts();
    }
    drag.far ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
    if (!drag.far) return;
    pointed = -1;
    hint.remove(); // the names may have its corner
    tip(drag.yaw - (e.clientX - drag.x) * 0.01, drag.pitch + (e.clientY - drag.y) * 0.01);
  });
  canvas.addEventListener('pointerup', (e) => {
    const press = drag && !drag.far;
    drag = null;
    if (!press) return draw();
    rest();
    const on = partUnder(e);
    pressed = on === pressed ? -1 : on;
    nameParts();
  });
  // The browser has taken the swipe, to scroll the page: it was not meant for the model.
  canvas.addEventListener('pointercancel', () => {
    const from = drag;
    drag = null;
    if (from?.far) tip(from.yaw, from.pitch);
    else rest();
  });
  canvas.addEventListener('pointerleave', () => {
    if (pointed < 0) return;
    pointed = -1;
    nameParts();
  });
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] }[e.key];
    if (!k || e.altKey || e.ctrlKey || e.metaKey) return; // those are the page's and the browser's
    e.preventDefault();
    tip(yaw + k[0], pitch + k[1]);
  });

  // ---- What the browser does to it
  // It may take the drawing away (a phone's, while the app is out of sight), and gives it back empty.
  canvas.addEventListener('webglcontextrestored', () => {
    if (!model) return; // it is not made yet (build)
    place3d.renew();
    draw();
    run();
    stage.dataset.drawn = 'true';
  });
  // The names are as large as the text: with another size of it, or the chat's font, they are placed anew.
  const resized = new ResizeObserver(() => {
    for (const tag of tags.values()) {
      const [w, h] = [tag.node.offsetWidth, tag.node.offsetHeight];
      if (w === tag.w && h === tag.h) continue;
      [tag.w, tag.h] = [w, h];
      spots.clear();
      since = 0; // in the next picture, not the one after next: until then no name has a place to go on from
    }
    draw();
    run();
  });
  resized.observe(canvas);
  // What the page around it says: the look, light or dark; a zoom, which changes how many dots there are to draw with; and whether
  // the page is seen at all. Heard only while the figure is on the page, so that one that is gone holds on to nothing.
  const themed = new MutationObserver(() => {
    place3d.look(dark());
    draw(false);
  });
  const zoomed = () => canvas.clientWidth && !sized.endsWith(` ${dotsNow()}`) && draw(false);
  const roomy = matchMedia('(min-width: 600px)');
  let placePoses = () => {}; // where the buttons from pose to pose stand, by the room there is: set below
  const putPoses = () => placePoses();
  let heard = false;
  function hear(on) {
    if (heard === on) return;
    heard = on;
    if (on) themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    else themed.disconnect();
    const listen = on ? 'addEventListener' : 'removeEventListener';
    window[listen]('resize', zoomed);
    document[listen]('visibilitychange', run);
    calm[listen]('change', run);
    roomy[listen]('change', putPoses);
  }
  hear(true);
  // Out of sight nothing is drawn; as it comes back it is drawn as it is by then. A browser has room for few drawings, and takes away
  // the oldest when there are more: so one that nobody has seen for some seconds, or that has left the page, gives the graphics card
  // back what it had there, and asks for it again when it comes back.
  let given = null;
  let leaving = 0;
  let failed = false; // the model could not be made
  function give() {
    if (inSight || given) return;
    if (!model && !failed) return (leaving = setTimeout(give, AWAY)); // it is still being made
    stop();
    hear(false);
    place3d.free();
    stage.dataset.drawn = 'away';
    given = gl.getExtension('WEBGL_lose_context');
    given?.loseContext();
  }
  new IntersectionObserver((seen) => {
    inSight = seen.at(-1).isIntersecting;
    clearTimeout(leaving);
    if (inSight) {
      if (!heard) {
        hear(true);
        putPoses();
        place3d.look(dark());
      }
      if (given) {
        delete stage.dataset.drawn;
        given.restoreContext();
        given = null;
      } else {
        if (late) draw();
        run();
      }
    } else leaving = setTimeout(give, canvas.isConnected ? AWAY : 1000);
  }).observe(canvas);

  // Picks out the parts named, in the drawing and its names: the rest fade, so a part behind them shows through. With none of
  // this rig's parts named, every part shows as it is.
  function highlight(ids = []) {
    lit = new Set(ids.filter((id) => at.has(id)));
    model?.highlight(lit);
    place3d.moved();
    stage.dataset.lit = [...lit].join(' ');
    draw();
  }

  // The model itself is made once the card stands there with its words and its buttons, and in pieces, so that the page never stops
  // for it. Where it fails, the card says the poses in words.
  async function build() {
    await new Promise((go) => {
      requestAnimationFrame(() => setTimeout(go));
      setTimeout(go, 250); // out of sight there is no frame to wait for
    });
    place3d.renew();
    await handsReady(b.parts); // a hand takes longest
    const made = await modelOf(b, place3d);
    made.highlight(lit);
    made.pose(t);
    model = made;
    place3d.moved();
    draw();
    run();
    stage.dataset.drawn = 'true';
  }
  build().catch((err) => {
    console.error(err);
    failed = true;
    stop();
    stage.replaceWith(...posesList(frames, says, rich, mayAsk));
  });

  if (compact) {
    const play = player(['Play this step', 'Play the move'], 'compact');
    let moment = null; // the step in play's own part of the move, [from, to]; for none, or all of it, the whole move
    played = () => play.playing(playing, moment && (moment[0] > 0 || moment[1] < T) ? 'Play this step' : 'Play the move');
    play.addEventListener('click', () => (playing ? stop() : playFrom(...(moment ?? [0, T]))));
    const go = (from, to, { animate = false } = {}) => {
      moment = from < to ? [from, to] : null;
      stop();
      if (animate && moment) playFrom(from, to);
      else show(to);
    };
    go(0, 0);
    highlight();
    return { view: [stage, el('ul', { className: 'rig-key' })], controls: el('div', { className: 'actions rig-acts' }, play, speed), drawn: true, go, stop, highlight, duration: T };
  }

  const scrub = el('input', { type: 'range', min: 0, max: 1000, step: 1, ariaLabel: 'Time in the move' });
  const count = el('span', { className: 'caption rig-count' });
  const prev = btn('Previous pose', 'compact');
  const next = btn('Next pose', 'compact');
  const again = player(['Play again']);
  let watched = false; // the move has been seen to its end, played or gone through
  shown = (index) => {
    scrub.value = String(Math.round((1000 * t) / T));
    scrub.setAttribute('aria-valuetext', `${t.toFixed(1)} of ${T} seconds`);
    count.textContent = `Pose ${index + 1} of ${frames.length}`;
    // At either end the button that goes no further is off, and keeps the keyboard.
    for (const [button, off] of [[prev, t <= 0], [next, t >= T]]) button.setAttribute('aria-disabled', String(off));
    watched ||= t >= T;
  };
  played = () => {
    if (!watched) return c.primary(playing ? 'Pause' : 'Play', toggle);
    again.playing(playing);
    if (again.isConnected) return;
    c.secondary(again);
    c.primary('Continue');
  };
  function toggle() {
    if (playing) return stop();
    playFrom(t >= T ? 0 : t, T);
    tell({ block: b.id, type: 'rig', playing: true, speed: Number(speed.value) });
  }
  again.addEventListener('click', toggle);
  scrub.addEventListener('input', () => {
    show((Number(scrub.value) / 1000) * T);
    stop();
  });
  const times = frames.map((f) => f.t);
  const jump = (to) => {
    if (to === undefined) return;
    show(to);
    stop();
    tell({ block: b.id, type: 'rig', at: to, caption: caption.textContent });
  };
  prev.addEventListener('click', () => jump(times.findLast((x) => x < t - 1e-6)));
  next.addEventListener('click', () => jump(times.find((x) => x > t + 1e-6)));
  c.free = true; // the step can be left without playing it
  c.leave = stop;
  show(0);
  stop();
  stage.append(count, hint);
  const figure = el('figure', { className: 'figure' }, stage, captions);
  const row = el('div', { className: 'rig-scrub' }, scrub, speed);
  // On a phone the drawing would be out of sight by the time one gets down to the row, so there the two are right under it.
  const poses = el('div', { className: 'rig-poses-acts', role: 'group', ariaLabel: 'Pose by pose' }, prev, next);
  placePoses = () => {
    const on = document.activeElement;
    if (roomy.matches) row.append(poses);
    else stage.after(poses);
    if (poses.contains(on)) on.focus({ preventScroll: true });
  };
  putPoses();
  return { nodes: [figure, row], drawn: true };
}
