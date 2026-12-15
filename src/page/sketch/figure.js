// The figure a template draws: a flat textbook diagram on the paper that lifts into 3D.
//
// Coordinates are the plane's: x to the right, y up the page, z out of it, in scene units. The paper layer is the
// diagram as printed and stays flat on the page. The plane layer holds the objects. At lift 0 it lies on the
// paper with every solid squashed flat, so the two layers read as one drawing. Lifting folds the plane up about
// its bottom edge into the vertical (mode 'fold', for side views) or raises it off the page (mode 'rise', for top
// views), and the solids swell to full depth. The paper's drawing stays behind as their shadow or ground plan.
import { Sketch, strokeGeometry, strokeMaterial } from './strokes.js';
import { hatchMaterial, smudgeMaterial, gridMaterial } from './solids.js';
import { hashSeed } from './random.js';
import { IDEAS } from '../palette.js';
import { formatNumber, typeset } from '../../core/format.js';

// When each kind of stroke is drawn on, in seconds: 0 pencil construction, 1 the paper's ink, 2 the objects,
// 3 arrows and labels. Strokes in a stage start one after another and overlap, as a quick hand draws.
const WINDOWS = [
  [0, 0.85],
  [0.4, 1.5],
  [1.0, 2.05],
  [1.6, 2.6],
];
export const DRAW_SECONDS = 2.7;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

// One grid square: 1, 2 or 5 times a power of ten metres, about 22 px across at the figure's design size.
function gridMetres(metresPerUnit, unit) {
  const want = 22 * unit * metresPerUnit;
  const p = 10 ** Math.floor(Math.log10(want));
  return [1, 2, 5, 10].find((k) => k * p >= want * 0.75) * p;
}

function lengthText(m) {
  if (m >= 1000) return `${formatNumber(m / 1000)} km`;
  if (m >= 1) return `${formatNumber(m)} m`;
  if (m >= 0.01) return `${formatNumber(m * 100)} cm`;
  return `${formatNumber(m * 1000)} mm`;
}

// Label text with subscripts: "θ_0" or "v_{max}". Numbers are set as print sets them (see typeset).
function setText(el, raw) {
  const text = typeset(raw);
  el.replaceChildren();
  let last = 0;
  for (const m of text.matchAll(/_\{([^}]*)\}|_(\S)/g)) {
    if (m.index > last) el.append(text.slice(last, m.index));
    const sub = document.createElement('sub');
    sub.textContent = m[1] ?? m[2];
    el.append(sub);
    last = m.index + m[0].length;
  }
  if (last < text.length) el.append(text.slice(last));
}

// env: { THREE, colours (name -> sRGB triple), shared (uniforms every material reads), labelLayer (DOM) }
export function createKit(env) {
  const kit = {
    current: null,
    figure(options) {
      if (kit.current) throw new Error('a scene draws one figure');
      kit.current = new Figure(env, options);
      return kit.current;
    },
  };
  return kit;
}

// A set of strokes drawn on one object (the paper, the plane, or a movable part of the plane).
class Layer {
  constructor(fig, object, stage) {
    this.fig = fig;
    this.object = object;
    this.stage = stage;
    this.sketch = new Sketch((fig.seed + fig.layers.length * 7919) >>> 0, fig.unit, fig.colours);
    this.material = null;
    this.onTop = false; // drawn over the solids, as annotations are
    fig.layers.push(this);
  }

  style(o = {}) {
    const pen = o.pen ?? 'ink';
    return {
      ...o,
      colour: o.colour ?? (o.idea ? IDEAS[o.idea].colour : undefined),
      stage: o.stage ?? (this.stage === 1 && pen === 'pencil' ? 0 : this.stage),
    };
  }

  line(a, b, o) {
    this.sketch.line(a, b, this.style(o));
    return this;
  }

  dashed(a, b, o = {}) {
    this.sketch.line(a, b, this.style({ pen: 'pencil', dash: 9, ...o }));
    return this;
  }

  path(points, o) {
    this.sketch.path(points, this.style(o));
    return this;
  }

  arc(c, r, a0, a1, o) {
    this.sketch.arc(c, r, a0, a1, this.style(o));
    return this;
  }

  circle(c, r, o) {
    this.sketch.circle(c, r, this.style(o));
    return this;
  }

  // An arrowhead at tip pointing along angle (radians): two short barbs.
  head(tip, angle, o = {}) {
    const len = (o.size ?? 10) * this.fig.unit;
    for (const s of [-1, 1]) {
      const a = angle + Math.PI - s * 0.42;
      this.sketch.line(tip, [tip[0] + len * Math.cos(a), tip[1] + len * Math.sin(a), tip[2] ?? 0], this.style({ ...o, overshoot: false }));
    }
    return this;
  }

  // A fixed surface seen edge-on (ceiling, floor, wall): the line a–b, hatched on one side (side 1 is the left of a→b).
  surface(a, b, o = {}) {
    this.line(a, b, o);
    const u = this.fig.unit;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const tx = dx / len;
    const ty = dy / len;
    const side = o.side ?? 1;
    const nx = -ty * side;
    const ny = tx * side;
    const step = (o.spacing ?? 9) * u;
    const tick = (o.tick ?? 8) * u;
    for (let s = step * 0.6; s < len - step * 0.2; s += step) {
      const p = [a[0] + tx * s, a[1] + ty * s];
      this.sketch.line(p, [p[0] + (nx - tx) * tick * 0.75, p[1] + (ny - ty) * tick * 0.75], this.style({ pen: 'fine', width: 1.1, stage: o.stage, overshoot: false }));
    }
    return this;
  }

  // An angle: an arc of radius r about c from a0 to a1 (radians), labelled just beyond its middle: the label keeps
  // clear of the centre, so however wide it is, it never sits on the arc.
  angle(c, r, a0, a1, text, o = {}) {
    this.arc(c, r, a0, a1, { pen: 'fine', ...o });
    if (text) {
      const m = (a0 + a1) / 2;
      this.label(text, [c[0] + r * Math.cos(m), c[1] + r * Math.sin(m)], { ...o.label, away: c, gap: o.labelGap ?? 4 });
    }
    return this;
  }

  // A dimension: a thin line beside a–b (offset to its left, scene units), with end bars, arrowheads and a label.
  dim(a, b, text, o = {}) {
    const u = this.fig.unit;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const off = o.offset ?? 0;
    const A = [a[0] + nx * off, a[1] + ny * off];
    const B = [b[0] + nx * off, b[1] + ny * off];
    const st = { pen: 'pencil', stage: o.stage };
    this.line(A, B, { ...st, overshoot: false });
    const bar = 5 * u;
    for (const P of [A, B]) this.line([P[0] - nx * bar, P[1] - ny * bar], [P[0] + nx * bar, P[1] + ny * bar], { ...st, overshoot: false });
    this.head(A, Math.atan2(-dy, -dx), { ...st, size: 7 });
    this.head(B, Math.atan2(dy, dx), { ...st, size: 7 });
    if (text) this.label(text, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], { side: 'c', tone: 'pencil', ...o.label });
    return this;
  }

  // Labels on the paper annotate the flat diagram, so by default they fade out as it lifts.
  label(text, at, o = {}) {
    const onPaper = this.stage === 1;
    return this.fig.label(this.object, at, text, { stage: onPaper ? 1 : 3, view: onPaper ? 'diagram' : 'both', ...o });
  }

  build() {
    const { THREE, env, extent, unit } = this.fig;
    const plain = this.sketch.strokes.filter((s) => !s.billboard);
    if (plain.length > 0) {
      const geometry = strokeGeometry(THREE, plain);
      const material = strokeMaterial(THREE, env.shared, { bias: 0.0025 * extent, grain: 1 / (2 * unit) });
      this.add(geometry, material);
      this.material = material;
    }
    for (const s of this.sketch.strokes) {
      if (!s.billboard) continue;
      this.add(strokeGeometry(THREE, [s]), strokeMaterial(THREE, env.shared, { billboard: true, radius: s.radius, bias: 0.0025 * extent, grain: 1 / (2 * unit) }));
    }
  }

  add(geometry, material) {
    const mesh = new this.fig.THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; // billboard and screen-width strokes have no useful bounds
    mesh.renderOrder = this.onTop ? 3 : 1;
    material.depthTest = !this.onTop;
    this.object.add(mesh);
    this.fig.own(geometry, material);
  }
}

// A movable rigid piece of the plane, with its own strokes.
class Part extends Layer {
  constructor(fig, parent, stage) {
    const group = new fig.THREE.Group();
    parent.add(group);
    super(fig, group, stage);
    this.group = group;
  }

  at(x, y, z = 0) {
    this.group.position.set(x, y, z);
    return this;
  }

  turn(angle) {
    this.group.rotation.z = angle;
    return this;
  }

  show(on) {
    this.group.visible = on;
    return this;
  }

  // Shows strokes drawn in time order (path option along) up to fraction f of the run.
  reveal(f) {
    if (this.material) this.material.uniforms.uReveal.value = f;
    return this;
  }
}

class Figure {
  // foldAt: the plane's y that stands on the table when it folds up (a floor), the bottom of bounds by default.
  constructor(env, { mode = 'fold', bounds, foldAt = bounds[1], depth = 0.5, rise = 1, metresPerUnit = 1, seed = 'figure', grid = true }) {
    const { THREE } = env;
    this.env = env;
    this.THREE = THREE;
    this.colours = env.colours;
    this.mode = mode;
    this.bounds = bounds;
    this.depth = depth;
    this.riseHeight = rise;
    const [x0, y0, x1, y1] = bounds;
    this.extent = Math.max(x1 - x0, y1 - y0);
    this.aspect = (y1 - y0) / (x1 - x0);
    this.unit = this.extent / 540; // scene units per CSS pixel when the figure fills a 600 px stage
    this.seed = typeof seed === 'number' ? seed >>> 0 : hashSeed(String(seed));
    this.layers = [];
    this.solids = [];
    this.footprints = [];
    this.posts = [];
    this.labels = [];
    this.owned = [];
    this.tilt = 0;
    this.fold = 0;
    this.swell = 0;
    this.v = new THREE.Vector3();
    // Fit corners: the paper's rectangle, and the plane's box from -depth to depth.
    this.cornerList = [];
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      this.cornerList.push([x, y, 0, 0]);
      this.cornerList.push([x, y, -depth, 1], [x, y, depth, 1]);
    }

    this.scene = new THREE.Scene();
    this.paperGroup = new THREE.Group();
    this.paperGroup.rotation.x = -Math.PI / 2;
    this.paperInner = new THREE.Group();
    this.paperInner.position.y = -foldAt; // the fold line
    this.paperGroup.add(this.paperInner);
    this.planeGroup = new THREE.Group();
    this.planeGroup.rotation.x = -Math.PI / 2;
    this.planeInner = new THREE.Group();
    this.planeInner.position.y = -foldAt;
    this.planeGroup.add(this.planeInner);
    this.scene.add(this.paperGroup, this.planeGroup);

    this.paper = new Layer(this, this.paperInner, 1);
    this.plane = new Layer(this, this.planeInner, 2);
    if (grid) this.addGrid(metresPerUnit);
  }

  own(...things) {
    this.owned.push(...things);
  }

  addGrid(metresPerUnit) {
    const { THREE } = this;
    const [x0, y0, x1, y1] = this.bounds;
    const pad = 0.12 * this.extent;
    const rect = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
    const metres = gridMetres(metresPerUnit, this.unit);
    const geometry = new THREE.PlaneGeometry(rect[2] - rect[0], rect[3] - rect[1]);
    geometry.translate((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, 0);
    const material = gridMaterial(THREE, this.colours, { cell: metres / metresPerUnit, rect, fade: pad * 1.6 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = -2;
    this.paperInner.add(mesh);
    this.own(geometry, material);
    this.gridMaterial = material;
    this.gridNote = this.paper.label(`1 square = ${lengthText(metres)}`, [x1, y0], { side: 'sw', gap: 2, tone: 'pencil', small: true, stage: 0, view: 'both' });
  }

  part({ parent = this.planeInner, stage = 2 } = {}) {
    return new Part(this, parent, stage);
  }

  solid(part, geometry, stage) {
    const material = hatchMaterial(this.THREE, this.env.shared, this.colours, this.seed + this.solids.length * 31);
    const mesh = new this.THREE.Mesh(geometry, material);
    part.group.add(mesh);
    this.own(geometry, material);
    this.solids.push({ mesh, material, appear: WINDOWS[stage][0] });
    return material;
  }

  // wash(idea, amount) tints a solid with its idea's colour, amount 0..1.
  washable(part, material) {
    part.wash = (idea, amount) => {
      material.uniforms.uWash.value.fromArray(this.colours[IDEAS[idea].colour]);
      material.uniforms.uWashAmount.value = 0.7 * Math.min(1, Math.max(0, amount)); // a wash, never a solid fill
      return part;
    };
    return part;
  }

  // A sphere: paper-white, hatched where it turns from the light, outlined in ink.
  ball({ r, at = [0, 0], stage = 2 }) {
    const part = this.part({ stage });
    this.washable(part, this.solid(part, new this.THREE.SphereGeometry(r, 48, 24), stage));
    part.sketch.ring(r, { pen: 'ink', width: 2.2, stage });
    part.radius = r;
    return part.at(at[0], at[1]);
  }

  // A box centred on its part's origin, outlined in ink along all twelve edges.
  block({ w, h, d = Math.min(w, h), at = [0, 0], stage = 2 }) {
    const part = this.part({ stage });
    this.washable(part, this.solid(part, new this.THREE.BoxGeometry(w, h, d), stage));
    const [hw, hh, hd] = [w / 2, h / 2, d / 2];
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    // Front and back faces wobble alike, so while the block is flat they are one outline.
    const seed = (this.seed + 977 * this.solids.length) >>> 0;
    for (const z of [hd, -hd]) {
      const face = new Sketch(seed, this.unit, this.colours);
      for (let i = 0; i < 4; i++) face.line([...corners[i], z], [...corners[(i + 1) % 4], z], part.style({ pen: 'ink', stage }));
      part.sketch.strokes.push(...face.strokes);
    }
    for (const [x, y] of corners) part.line([x, y, -hd], [x, y, hd], { pen: 'ink', stage });
    return part.at(at[0], at[1]);
  }

  // A 3D-only support, absent from the flat diagram: a box with one corner at `at` (plane coords) and the given
  // size. It fades in as the figure starts to swell and thickens with the other solids.
  post({ at, size, stage = 2 }) {
    const part = this.part({ stage });
    const [w, h, d] = size;
    const geometry = new this.THREE.BoxGeometry(w, h, d);
    geometry.translate(w / 2, h / 2, d / 2);
    const material = this.solid(part, geometry, stage);
    material.transparent = true;
    const c = [[0, 0], [w, 0], [w, h], [0, h]];
    for (let i = 0; i < 4; i++) {
      for (const z of [0, d]) part.line([...c[i], z], [...c[(i + 1) % 4], z], { pen: 'ink', stage, width: 1.6 });
      part.line([...c[i], 0], [...c[i], d], { pen: 'ink', stage, width: 1.6 });
    }
    part.at(at[0], at[1], at[2] ?? 0);
    this.posts.push({ part, material });
    return part;
  }

  // An arrow for a vector, in its idea's colour. set(ox, oy, vx, vy) in scene units; a vector too short to draw
  // hides the arrow and its label. from: how far along the vector from (ox, oy) the arrow starts, such as the
  // radius of the body it acts on. place: where the label goes, 'tip' (beyond the tip), 'beside' (off the tip to
  // the arrow's left, for an arrow that runs along a line of the drawing) or 'over' (above its middle, for arrows
  // that point at each other). Arrows are drawn over the solids, as annotations.
  arrow({ idea = 'velocity', label, width = 2.6, stage = 3, from = 0, place = 'tip' } = {}) {
    const part = this.part({ stage });
    const shaft = this.part({ parent: part.group, stage });
    shaft.line([0, 0], [1, 0], { pen: 'felt', idea, width, overshoot: false });
    const head = this.part({ parent: part.group, stage });
    head.head([0, 0], 0, { pen: 'felt', idea, width, size: 11 });
    shaft.onTop = true;
    head.onTop = true;
    const over = place === 'over';
    const tag = label ? this.label(part.group, [0, 0], label, { idea, stage, away: over ? null : [0, 0], side: 'n', gap: 5 }) : null;
    const shortest = 0.004 * this.extent;
    part.set = (ox, oy, vx, vy) => {
      const len = Math.hypot(vx, vy);
      part.group.visible = len > shortest;
      if (!part.group.visible) return part;
      part.group.position.set(ox + (from * vx) / len, oy + (from * vy) / len, 0);
      part.group.rotation.z = Math.atan2(vy, vx);
      shaft.group.scale.x = len;
      head.group.position.x = len;
      if (tag) {
        tag.local.set(over ? len / 2 : len, 0, 0);
        if (place === 'beside') tag.away.set(0.6 * len, -0.4 * len, 0);
      }
      return part;
    };
    return part;
  }

  // A coil spring from x = 0 to 1 along its part, set to run from x0 to x1 with span(x0, x1). Flat it draws the
  // loops of a textbook spring; lifted it is a helix. radius across, in scene units.
  coil({ y = 0, radius = 0.2, turns = 9, stage = 2, width = 1.8 } = {}) {
    const part = this.part({ stage });
    const lead = 0.06;
    const body = 1 - 2 * lead;
    const loop = (1.25 * body) / (turns * 2 * Math.PI); // turns lean back on themselves, so the flat view loops
    const pts = [[0, 0, 0]];
    const n = turns * 28;
    for (let i = 0; i <= n; i++) {
      const phi = (i / n) * turns * 2 * Math.PI;
      pts.push([lead + (body * i) / n + loop * (Math.cos(phi) - 1), radius * Math.sin(phi), radius * (Math.cos(phi) - 1) * 0.5]);
    }
    pts.push([1, 0, 0]);
    part.path(pts, { pen: 'ink', width, stage });
    part.at(0, y);
    part.span = (x0, x1) => {
      part.group.position.x = x0;
      part.group.scale.x = Math.max(1e-3, x1 - x0);
      return part;
    };
    return part;
  }

  // A path drawn in time order: along gives each point's time as a share of the run, and reveal(f) shows it up
  // to f. On the paper (layer 'paper') it stays flat; on the plane it lifts with the objects.
  trail(points, { along, pen = 'ink', idea, width, dash, stage = 2, layer = 'plane' } = {}) {
    const part = this.part({ parent: layer === 'paper' ? this.paperInner : this.planeInner, stage });
    part.path(points, { pen, idea, width, dash, along });
    return part;
  }

  // A graphite smudge on the paper under a body: its shadow once the figure lifts. half: half-size, scene units.
  footprint({ half, round = Math.min(half[0], half[1]), soft = 0.3 * Math.min(half[0], half[1]) + 5 * this.unit }) {
    const geometry = new this.THREE.PlaneGeometry(2 * (half[0] + soft), 2 * (half[1] + soft));
    const material = smudgeMaterial(this.THREE, this.colours, { half, round, soft });
    const mesh = new this.THREE.Mesh(geometry, material);
    mesh.renderOrder = -1;
    mesh.position.z = 0.001 * this.extent;
    this.paperInner.add(mesh);
    this.own(geometry, material);
    const fp = {
      mesh,
      material,
      strength: 1,
      at(x, y) {
        mesh.position.x = x;
        mesh.position.y = y;
        return fp;
      },
      set(k) {
        fp.strength = k;
        return fp;
      },
    };
    this.footprints.push(fp);
    return fp;
  }

  // A label at point `at` of object (a layer's or part's), in handwriting. Options: side (n, s, e, w, ne, nw, se,
  // sw, c), gap in px, idea (its colour), tone 'pencil', small, stage, view ('diagram', 'lift' or 'both'), away
  // (a point of the same object the label keeps clear of, such as an arrow's tail).
  label(object, at, text, o = {}) {
    const el = document.createElement('span');
    el.className = o.small ? 'label small' : 'label';
    if (o.idea) el.dataset.idea = o.idea;
    if (o.tone) el.dataset.tone = o.tone;
    if ((o.view ?? 'both') === 'diagram') el.dataset.printed = ''; // printed on the paper: lines under it break, as in a drawing
    setText(el, text);
    el.style.opacity = '0';
    this.env.labelLayer.append(el);
    const { Vector3 } = this.THREE;
    const rec = {
      el,
      object,
      text,
      local: new Vector3(at[0], at[1], at[2] ?? 0),
      side: o.side ?? 'n',
      gap: o.gap ?? 6,
      away: o.away ? new Vector3(o.away[0], o.away[1], o.away[2] ?? 0) : null,
      appear: WINDOWS[o.stage ?? 3][0] + 0.05 * this.labels.length,
      view: o.view ?? 'both',
      w: 0,
      h: 0,
      x: 0,
      y: 0,
      alpha: 0,
      shownX: NaN,
      shownY: NaN,
      shownAlpha: 0,
    };
    this.labels.push(rec);
    return rec;
  }

  // Gives every stroke its draw-on time and builds the meshes. The app calls this once the scene is drawn.
  finish() {
    const all = this.layers.flatMap((l) => l.sketch.strokes);
    WINDOWS.forEach(([a, b], stage) => {
      const list = all.filter((s) => s.stage === stage);
      let longest = 1e-9;
      for (const s of list) longest = Math.max(longest, s.length);
      list.forEach((s, i) => {
        s.dur = 0.16 + 0.42 * Math.sqrt(s.length / longest);
        s.start = a + (list.length > 1 ? (Math.max(0, b - a - s.dur) * i) / (list.length - 1) : 0);
      });
    });
    for (const layer of this.layers) layer.build();
    return this;
  }

  // Sets the lift, 0 (flat diagram) to 1 (3D): first the camera tilts, then the plane folds up or rises, then
  // the solids swell.
  lift(L) {
    this.tilt = ease(clamp01(L / 0.85));
    this.fold = ease(clamp01((L - 0.1) / 0.75));
    this.swell = ease(clamp01((L - 0.3) / 0.7));
    // While flat, the plane floats a hair above the paper so its solids hide the lines beneath them.
    const hover = 0.006 * this.extent * (1 - this.fold);
    if (this.mode === 'fold') {
      this.planeGroup.rotation.x = (-Math.PI / 2) * (1 - this.fold);
      this.planeGroup.position.y = hover;
    } else {
      this.planeGroup.position.y = hover + this.fold * this.riseHeight;
    }
    this.planeGroup.scale.z = Math.max(0.003, this.swell);
    if (this.paper.material) this.paper.material.uniforms.uOpacity.value = 1 - 0.45 * this.fold;
    for (const fp of this.footprints) fp.material.uniforms.uOpacity.value = 0.42 * fp.strength * this.fold;
    const shown = clamp01(this.swell * 6);
    for (const p of this.posts) {
      p.part.group.visible = shown > 0;
      p.material.uniforms.uOpacity.value = shown;
      if (p.part.material) p.part.material.uniforms.uOpacity.value = shown;
    }
  }

  // Solids appear when their outline starts to draw.
  draw(seconds) {
    for (const s of this.solids) s.mesh.visible = seconds >= s.appear;
  }

  // World-space corners the camera must keep in frame, written into out (12 Vector3). Returns the count.
  corners(out) {
    this.scene.updateMatrixWorld();
    const paper = this.paperInner.matrixWorld;
    const plane = this.planeInner.matrixWorld;
    this.cornerList.forEach(([x, y, z, onPlane], i) => out[i].set(x, y, z).applyMatrix4(onPlane ? plane : paper));
    return this.cornerList.length;
  }

  // Hatching is laid from each solid's centre on screen; width and height are the drawing buffer's, in pixels.
  aim(camera, width, height) {
    const v = this.v;
    for (const s of this.solids) {
      v.setFromMatrixPosition(s.mesh.matrixWorld).project(camera);
      s.material.uniforms.uAnchor.value.set((v.x + 1) * 0.5 * width, (v.y + 1) * 0.5 * height);
    }
  }

  dispose() {
    for (const thing of this.owned) thing.dispose();
    for (const l of this.labels) l.el.remove();
    this.owned.length = 0;
    this.labels.length = 0;
  }
}
