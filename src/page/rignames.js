// The names of a 3D model's parts, in the picture: where each can stand so that it reads, and names one part. The model is
// looked at through a grid of points: which part is in front at each. A name stands on its part where that has room for it,
// else on the ground beside it, as near as there is room, with a line to it. None is on another, and a part that is behind
// others has none. All of it is plain numbers, so it can be tested without a picture (test/rignames.test.js).

const STEP = 8; // pixels from one point of the grid to the next
const GAP = 4; // the least room between two names, and round a name on its part
const FAR = 96; // the longest a line may be, over the size of its part
const WHOLE = 0.85; // how much of a part shows for it to count as all of it
const WAYS = 16; // the directions tried round a part
const TOUCH = 1.5 * STEP; // two lines that end nearer than this look like one: whose name is whose can't be told
const KEEP = 20 * STEP; // how much better another place must be for a name to go there

// How far along a ray a solid is entered: Infinity where it is missed. The ray is in the solid's own space, where each
// shape is two units wide, tall and deep: from o, by d for each unit of distance.
const ENTER = {
  sphere: ([x, y, z], u, v, w) => within(u * u + v * v + w * w, x * u + y * v + z * w, x * x + y * y + z * z - 1)[0],
  box: (o, ...d) => span(o.map((from, i) => slab(from, d[i]))),
  cylinder: ([x, y, z], u, v, w) => span([within(u * u + w * w, x * u + z * w, x * x + z * z - 1), slab(y, v)]),
};
const MISS = [Infinity, -Infinity];
function within(a, b, c) {
  const k = b * b - a * c;
  if (k < 0 || a === 0) return c > 0 ? MISS : [-Infinity, Infinity];
  return [(-b - Math.sqrt(k)) / a, (-b + Math.sqrt(k)) / a];
}
function slab(o, d) {
  if (d === 0) return Math.abs(o) > 1 ? MISS : [-Infinity, Infinity];
  const [s, t] = [(-1 - o) / d, (1 - o) / d];
  return s < t ? [s, t] : [t, s];
}
const span = (parts) => {
  const [from, to] = [Math.max(...parts.map((p) => p[0])), Math.min(...parts.map((p) => p[1]))];
  return from <= to ? from : Infinity;
};

// A point of the world (at 1), or a way in it (at 0), in the solid's own space.
const inOwn = ({ size, inverse: m }) => ([x, y, z], at) => [0, 1, 2].map((k) => ((m[k] * x + m[k + 4] * y + m[k + 8] * z + at * m[k + 12]) * 2) / size[k]);
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];

// What the camera sees. solids: { shape, size, inverse } with inverse the matrix from the world to the part's own space, 16
// numbers by columns; clear: a part that is faded, seen through by those that are not. eye: where the camera is; ahead,
// right, up: from it to the middle of the picture, and on to its right edge and its top. Gives, for each point of the grid,
// the part in front (-1 for none); for each part how many points it shows at (shown) and would without the others (all); and
// where its middle is in the picture, null where another part is before that (middles).
export function look({ solids, eye, ahead, right, up, w, h }) {
  const [cols, rows] = [Math.max(1, Math.floor(w / STEP)), Math.max(1, Math.floor(h / STEP))];
  const front = new Int16Array(cols * rows).fill(-1);
  const near = new Float64Array(cols * rows).fill(Infinity);
  const [shown, all] = [solids.map(() => 0), solids.map(() => 0)];
  // A part that is not faded is in front of any that is, whatever the distance.
  const order = solids.map((_, i) => i).sort((a, b) => Number(solids[a].clear ?? false) - Number(solids[b].clear ?? false));
  for (const i of order) {
    const { shape, clear } = solids[i];
    const own = inOwn(solids[i]);
    const [o, a, r, u] = [own(eye, 1), own(ahead, 0), own(right, 0), own(up, 0)];
    const enter = ENTER[shape];
    const oo = o[0] * o[0] + o[1] * o[1] + o[2] * o[2];
    for (let row = 0, k = 0; row < rows; row++) {
      const y = 1 - (2 * (row + 0.5)) / rows;
      for (let col = 0; col < cols; col++, k++) {
        const x = (2 * (col + 0.5)) / cols - 1;
        const [dx, dy, dz] = [a[0] + x * r[0] + y * u[0], a[1] + x * r[1] + y * u[1], a[2] + x * r[2] + y * u[2]];
        // Most rays pass a part by far: they miss the ball round it.
        const [dd, od] = [dx * dx + dy * dy + dz * dz, dx * o[0] + dy * o[1] + dz * o[2]];
        if (od * od < dd * (oo - 3)) continue;
        const t = enter(o, dx, dy, dz);
        if (!(t > 0) || t === Infinity) continue;
        all[i] += 1;
        if (t >= near[k] || (clear && front[k] >= 0 && !solids[front[k]].clear)) continue;
        near[k] = t;
        front[k] = i;
      }
    }
  }
  for (const i of front) if (i >= 0) shown[i] += 1;
  // Each part is looked at once more, straight at its middle: a small one can fall between the points of the grid, and what
  // stands by the middle itself moves evenly, not from point to point.
  const middles = solids.map(({ inverse: m, clear }, i) => {
    // Where the middle is in the world, and from the eye to it. (The matrix only turns and moves, so its turn back is its rows.)
    const to = [0, 1, 2].map((k) => -(m[4 * k] * m[12] + m[4 * k + 1] * m[13] + m[4 * k + 2] * m[14]) - eye[k]);
    const deep = dot(to, ahead);
    if (!(deep > 0)) return null;
    const at = { x: ((dot(to, right) / dot(right, right) / deep + 1) / 2) * w, y: ((1 - dot(to, up) / dot(up, up) / deep) / 2) * h };
    if (at.x < 0 || at.y < 0 || at.x > w || at.y > h) return null;
    let [first, who] = [Infinity, -1];
    solids.forEach((solid, k) => {
      if (solid.clear && !clear) return;
      const own = inOwn(solid);
      const t = ENTER[solid.shape](own(eye, 1), ...own(to, 0));
      if (t > 0 && t < first) [first, who] = [t, k];
    });
    return who === i ? at : null;
  });
  return { cols, rows, dx: w / cols, dy: h / rows, w, h, front, shown, all, middles };
}

const apart = (a, b) => a.x + a.w + GAP <= b.x || b.x + b.w + GAP <= a.x || a.y + a.h + GAP <= b.y || b.y + b.h + GAP <= a.y;
// Whether the line from p to q goes through a box.
function crosses(p, q, box) {
  let [from, to] = [0, 1];
  for (const [at, by, low, high] of [[p.x, q.x - p.x, box.x, box.x + box.w], [p.y, q.y - p.y, box.y, box.y + box.h]]) {
    if (by === 0 && (at < low || at > high)) return false;
    if (by === 0) continue;
    const [s, t] = [(low - at) / by, (high - at) / by].sort((a, b) => a - b);
    [from, to] = [Math.max(from, s), Math.min(to, t)];
  }
  return from <= to;
}
const turn = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
const meet = ([p, q], [r, s]) => turn(p, q, r) !== turn(p, q, s) && turn(r, s, p) !== turn(r, s, q);

// Where the names stand. names: { parts, w, h }: the solids it names (it goes to the one that shows most), and its size as
// text. taken: boxes that are not free ({ x, y, w, h }). was: what this gave for the picture before, so that a name keeps
// its place by its part while it can. Gives for each name null where none of its parts shows, else { on, box, line }: the
// part it is at, its box (null where there is no room for it), and the line from its part to it, none for one on its part.
export function place(names, seen, taken = [], was = []) {
  const { cols, rows, dx, dy, w, h, front, all, middles } = seen;
  const shown = seen.shown.map((n, i) => (middles[i] ? Math.max(1, n) : n));
  const cells = (box, pad = 0) => [Math.floor((box.x - pad) / dx), Math.ceil((box.x + box.w + pad) / dx), Math.floor((box.y - pad) / dy), Math.ceil((box.y + box.h + pad) / dy)];
  const every = (box, pad, ok) => {
    const [x0, x1, y0, y1] = cells(box, pad);
    for (let row = Math.max(0, y0); row < Math.min(rows, y1); row++) for (let col = Math.max(0, x0); col < Math.min(cols, x1); col++) if (!ok(front[row * cols + col])) return false;
    return true;
  };
  const inside = (box) => box.x >= GAP && box.y >= GAP && box.x + box.w <= w - GAP && box.y + box.h <= h - GAP;
  const boxes = [...taken];
  const lines = [];
  const out = names.map((name, i) => {
    // Of several parts it stays with the one it had for as long as that shows.
    const had = was[i]?.box && shown[was[i].on] >= Math.max(1, all[was[i].on] * 0.2) ? was[i].on : null;
    const on = had ?? name.parts.reduce((best, k) => (shown[k] > shown[best] ? k : best), name.parts[0]);
    // A part that shows a sliver from behind others is not one to name; one that had its name keeps it a little longer.
    if (!shown[on] || shown[on] < all[on] * (was[i]?.box ? 0.2 : 0.3)) return null;
    const own = [];
    front.forEach((k, at) => k === on && own.push({ x: ((at % cols) + 0.5) * dx, y: (Math.floor(at / cols) + 0.5) * dy }));
    if (middles[on] && !own.length) own.push(middles[on]);
    // Where most of it shows, its own middle; else the middle of what does.
    const middle = (shown[on] >= all[on] * WHOLE && middles[on]) || { x: own.reduce((sum, p) => sum + p.x, 0) / own.length, y: own.reduce((sum, p) => sum + p.y, 0) / own.length };
    // The point of the part that is nearest its middle, which can be off it, or behind another part.
    const heart = own.reduce((best, p) => (Math.hypot(p.x - middle.x, p.y - middle.y) < Math.hypot(best.x - middle.x, best.y - middle.y) ? p : best));
    const held = (at, by, step) => Math.min(Math.max(at, by - step / 2.1), by + step / 2.1);
    return { on, own, heart: { x: held(middle.x, heart.x, dx), y: held(middle.y, heart.y, dy) }, box: null, line: null };
  });
  const boxAt = ({ x, y }, name) => ({ x: x - name.w / 2, y: y - name.h / 2, w: name.w, h: name.h });
  const free = (box) => inside(box) && boxes.every((other) => apart(box, other)) && lines.every(([p, q]) => !crosses(p, q, box));
  // On their parts first: they stand where nothing else can.
  out.forEach((spot, i) => {
    if (!spot) return;
    const stays = was[i]?.box && !was[i].line && was[i].on === spot.on;
    // One that is there needs no more than itself; one that comes to its part as the model moves needs room to stay.
    const room = stays ? 0 : was.length ? GAP * 2 : GAP / 2;
    const fits = (at) => {
      const box = boxAt(at, names[i]);
      return free(box) && every(box, room, (k) => k === spot.on) ? box : null;
    };
    const kept = stays ? fits({ x: spot.heart.x + was[i].by.x, y: spot.heart.y + was[i].by.y }) : null;
    spot.box = kept ?? fits(spot.heart);
    if (!spot.box) {
      let least = Infinity;
      for (const p of spot.own) {
        const far = Math.hypot(p.x - spot.heart.x, p.y - spot.heart.y);
        if (far >= least) continue;
        const box = fits(p);
        if (box) [spot.box, least] = [box, far];
      }
    }
    if (!spot.box) return;
    spot.by = { x: spot.box.x + spot.box.w / 2 - spot.heart.x, y: spot.box.y + spot.box.h / 2 - spot.heart.y };
    boxes.push(spot.box);
  });
  // Then beside them, on the ground: the way that takes the shortest line, over as little of the other parts as can be, and
  // neither across another line nor to where one ends.
  const beside = out.map((spot, i) => {
    if (!spot || spot.box) return null;
    const { on, heart, own } = spot;
    const most = FAR + Math.sqrt(own.length) * STEP;
    // The name this way and this far: null where it can't be, and further out no better (end). pad: the room round it.
    const stand = (way, far, pad) => {
      const [c, s] = [Math.cos((2 * Math.PI * way) / WAYS), Math.sin((2 * Math.PI * way) / WAYS)];
      const box = boxAt({ x: heart.x + c * (far + names[i].w / 2), y: heart.y + s * (far + names[i].h / 2) }, names[i]);
      const to = { x: Math.min(Math.max(heart.x, box.x - GAP / 2), box.x + box.w + GAP / 2), y: Math.min(Math.max(heart.y, box.y), box.y + box.h) };
      const long = Math.hypot(to.x - heart.x, to.y - heart.y);
      if (long > most || !inside(box)) return { end: true };
      if (!free(box) || !every(box, pad, (k) => k < 0)) return { end: false };
      if (boxes.some((other) => crosses(heart, to, other))) return { end: true };
      const line = [heart, to];
      let across = 0;
      for (let k = 1; k * STEP < long; k++) {
        const [x, y] = [heart.x + ((to.x - heart.x) * k * STEP) / long, heart.y + ((to.y - heart.y) * k * STEP) / long];
        const part = front[Math.min(rows - 1, Math.floor(y / dy)) * cols + Math.min(cols - 1, Math.floor(x / dx))];
        if (part >= 0 && part !== on) across += 1;
      }
      return { end: true, box, line, way, far, cost: long + 6 * STEP * across + 200 * lines.filter((other) => meet(line, other) || Math.hypot(other[1].x - to.x, other[1].y - to.y) < TOUCH).length };
    };
    return { stand, kept: was[i]?.line && was[i].on === on ? was[i] : null, held: null };
  });
  const hold = (at) => {
    boxes.push(at.box);
    lines.push(at.line);
  };
  const drop = (at) => {
    boxes.splice(boxes.indexOf(at.box), 1);
    lines.splice(lines.indexOf(at.line), 1);
  };
  // The places names have already are theirs before any looks for another, so one that moves pushes no other away.
  for (const name of beside) {
    if (!name?.kept) continue;
    const at = name.stand(name.kept.way, name.kept.far, 0);
    if (at.box) hold((name.held = at));
  }
  beside.forEach((name, i) => {
    if (!name) return;
    const { stand, kept, held } = name;
    if (held) drop(held);
    // Where it was, or near that, unless another place is a good deal better: a name that moves is hard to read.
    let best = held && stand(kept.way, kept.far, 0);
    if (!best?.box) best = null;
    else best.cost -= KEEP;
    for (let way = 0; way < WAYS; way++) {
      let at = { end: false };
      for (let far = STEP; !at.end; far += STEP) at = stand(way, far, GAP);
      if (!at.box) continue;
      if (kept && Math.cos((2 * Math.PI * (way - kept.way)) / WAYS) > 0.9) at.cost -= 4 * STEP;
      if (!best || at.cost < best.cost) best = at;
    }
    if (!best) return;
    Object.assign(out[i], { box: best.box, line: best.line, way: best.way, far: best.far });
    hold(best);
  });
  return out;
}

// What to call them: a line for each kind of part, { name, parts, tone, many }, in the order of the parts. Parts of one colour
// and one shape that have one name are one ("wheel 1", "wheel 2"), and so are those that say what each goes with ("bond to
// hydrogen", "bond to methyl"): many things in one line, which is for the key and not for the picture. said: the lesson's words. Where they tell one of
// a kind from the others ("turn gear b"), each keeps a name of its own.
export function kinds(parts, nameOf, said = '') {
  const lines = new Map();
  const oneOf = (name) => /^(.*\S)[\s-]+(?:\d+|[a-z])$/i.exec(name)?.[1] ?? name;
  const isSaid = (name) => new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(said);
  const told = new Set(parts.map(nameOf).filter((name) => oneOf(name) !== name && isSaid(name)).map(oneOf));
  for (const [i, p] of parts.entries()) {
    const name = nameOf(p);
    const one = told.has(oneOf(name)) ? name : oneOf(name);
    const [, head, rest] = /^(\S.*? (?:to|of|for|from|with|between|at|on|in)) (.+)$/.exec(name) ?? [null, null, null];
    const key = [p.tone ?? 'metal', p.shape, head ?? one].join('|');
    const line = lines.get(key) ?? { names: [], head, one, parts: [], tone: p.tone ?? 'metal' };
    line.names.push(name);
    if (head) line.rest = [...(line.rest ?? []), rest];
    line.parts.push(i);
    lines.set(key, line);
  }
  return [...lines.values()].map(({ names, head, one, rest, parts: of, tone }) => {
    const alone = names.length === 1;
    return { name: alone ? names[0] : head ? `${head} ${rest.join(', ')}` : one, parts: of, tone, many: !alone && Boolean(head) };
  });
}
