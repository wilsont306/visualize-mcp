// The names of a 3D model's parts, in the picture: where each can stand so that it reads, and names one part. The model is
// looked at through a grid of points: which part is in front at each. A name is a tag beside its part, never on it, with a line to
// it: on the paper where there is room near, else over parts that it does not speak of, as few of them as can be. None is on
// another, and a part that is behind others has none. All of it is plain numbers, so it can be tested without a picture
// (test/rignames.test.js).

const STEP = 8; // pixels from one point of the grid to the next
const GAP = 4; // the least room between two names, and round a name on its part
const FAR = 96; // the longest a line may be, over the size of its part
const OVER = 6; // how much a tag loses for each point of the grid where it is over another part, in pixels of line
const LIES = 90; // and once, for not being on the paper
const SPOKEN = 20; // where that part has a name in the picture too, or a current runs along it
const READ = 300; // and once for each letter it hides that one could read
const ACROSS = 40; // and for each over its own, where there is no other way
const PAST = STEP; // and for each point where its line goes over another part...
const MIXED = 4 * STEP; // ...and over one that has a name too: it would seem to be that one's
const STRIKE = 90; // and for each letter of another part that its line goes through
const CROSS = 400; // and for each line it goes across
const WHOLE = 0.85; // how much of a part shows for it to count as all of it
const FAITH = 1; // how much another place loses for each pixel it is from the one a name had
const HIDDEN = 0.85; // how much of a named part may be hidden before what hides it is seen through: till then its line has a free place to end at
const ROOM = 10; // and how many points of the grid are free, at which a line can end there whatever its share
const ENOUGH = 0.35; // and how much may stay hidden then
const CLEAR = 2; // what touches says of a place with nothing before it
const WAYS = 16; // the directions tried round a part
const TOUCH = 1.5 * STEP; // two lines that end nearer than this look like one: whose name is whose can't be told
const KEEP = 30 * STEP; // how much better another place must be for a name to go there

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

// The rays through the points of the grid: visit(i, tell) tells of each that meets solid i, where on the grid and how far along.
function rays({ solids, eye, ahead, right, up, w, h }) {
  const [cols, rows] = [Math.max(1, Math.floor(w / STEP)), Math.max(1, Math.floor(h / STEP))];
  const partOf = solids.map((solid, i) => solid.part ?? i);
  const parts = Math.max(-1, ...partOf) + 1;
  // Where the middle of each solid is, from the eye. (The matrix only turns and moves, so its turn back is its rows.)
  const tos = solids.map(({ inverse: m }) => [0, 1, 2].map((k) => -(m[4 * k] * m[12] + m[4 * k + 1] * m[13] + m[4 * k + 2] * m[14]) - eye[k]));
  const [aa, rr, uu] = [dot(ahead, ahead), dot(right, right), dot(up, up)];
  // The points of the grid a solid can be at: those in the box round the ball that holds it. All, where the eye is in that.
  const reach = (i) => {
    const far = Math.hypot(...solids[i].size) / 2;
    const deep = dot(tos[i], ahead) / Math.sqrt(aa);
    if (deep <= far * 1.01) return [0, cols, 0, rows];
    const edge = (by, long) => {
      const mid = dot(tos[i], by) / Math.sqrt(long);
      const k = Math.sqrt(aa / long); // how wide the picture is, at one from the eye
      return [Math.min((mid - far) / (deep - far), (mid - far) / (deep + far)) * k, Math.max((mid + far) / (deep - far), (mid + far) / (deep + far)) * k];
    };
    const [[x0, x1], [y0, y1]] = [edge(right, rr), edge(up, uu)];
    return [Math.max(0, Math.floor(((x0 + 1) / 2) * cols)), Math.min(cols, Math.ceil(((x1 + 1) / 2) * cols)), Math.max(0, Math.floor(((1 - y1) / 2) * rows)), Math.min(rows, Math.ceil(((1 - y0) / 2) * rows))];
  };
  function visit(i, tell) {
    const own = inOwn(solids[i]);
    const [o, a, r, u] = [own(eye, 1), own(ahead, 0), own(right, 0), own(up, 0)];
    const enter = ENTER[solids[i].shape];
    const oo = o[0] * o[0] + o[1] * o[1] + o[2] * o[2];
    const [x0, x1, y0, y1] = reach(i);
    for (let row = y0; row < y1; row++) {
      const y = 1 - (2 * (row + 0.5)) / rows;
      for (let col = x0, k = row * cols + x0; col < x1; col++, k++) {
        const x = (2 * (col + 0.5)) / cols - 1;
        const [dx, dy, dz] = [a[0] + x * r[0] + y * u[0], a[1] + x * r[1] + y * u[1], a[2] + x * r[2] + y * u[2]];
        // Most rays pass a part by far: they miss the ball round it.
        const [dd, od] = [dx * dx + dy * dy + dz * dz, dx * o[0] + dy * o[1] + dz * o[2]];
        if (od * od < dd * (oo - 3)) continue;
        const t = enter(o, dx, dy, dz);
        if (!(t > 0) || t === Infinity) continue;
        tell(k, t);
      }
    }
  }
  return { cols, rows, partOf, parts, tos, visit };
}

// Which parts to see through, so that enough shows of those in watch: the ones before a part of which less than so much is free, and
// each hides some of it. never: parts that stay as they are. before: those that are seen through already. They stay so a little longer, so that none comes and goes.
export function hiders(view, watch, never = new Set(), before = new Set()) {
  const { cols, rows, partOf, visit } = rays(view);
  const found = new Set();
  const its = view.solids.map((_, i) => i);
  for (const part of watch) {
    const near = new Float64Array(cols * rows).fill(Infinity);
    for (const i of its) if (partOf[i] === part) visit(i, (k, t) => (near[k] = Math.min(near[k], t)));
    const all = near.reduce((sum, t) => sum + Number(t < Infinity), 0);
    const hidden = new Set();
    const by = new Map(); // what hides it -> where
    for (const i of its) {
      const other = partOf[i];
      if (watch.includes(other) || never.has(other)) continue;
      visit(i, (k, t) => {
        if (t >= near[k] || near[k] === Infinity) return;
        hidden.add(k);
        (by.get(other) ?? by.set(other, new Set()).get(other)).add(k);
      });
    }
    const was = [...by.keys()].some((other) => before.has(other));
    if (hidden.size <= all * (was ? HIDDEN - 0.12 : HIDDEN) || all - hidden.size >= (was ? 2.5 : 1) * ROOM) continue;
    // The ones that hide most first, and those that were seen through; no more of them than it takes.
    const open = new Set();
    const covered = () => [...hidden].filter((k) => [...by].some(([other, at]) => !open.has(other) && at.has(k))).length;
    for (const [other, at] of [...by].sort(([a, p], [b, q]) => before.has(b) - before.has(a) || q.size - p.size)) {
      if (covered() <= all * ENOUGH) break;
      if (at.size > all * 0.08) open.add(other);
    }
    for (const other of open) found.add(other);
  }
  return found;
}

// What the camera sees. solids: { shape, size, inverse } with inverse the matrix from the world to the solid's own space, 16
// numbers by columns; part: which part it belongs to, where a part is made of several, which stand together in the list (else each
// is a part of its own); clear: a part that is faded, seen through by those that are not; through: a part that shows through those before it. eye: where the camera is; ahead,
// right, up: from it to the middle of the picture, and on to its right edge and its top. Gives, for each point of the grid,
// the part in front (-1 for none); for each part how many points it shows at (shown) and would without the others (all); and
// where its middle is in the picture (of several solids, that of the one in the middle), null where another part is before that
// (middles).
export function look(view) {
  const { solids, eye, ahead, right, up, w, h } = view;
  const { cols, rows, partOf, parts, tos, visit } = rays(view);
  const front = new Int16Array(cols * rows).fill(-1);
  const near = new Float64Array(cols * rows).fill(Infinity);
  const counted = new Int16Array(cols * rows).fill(-1); // the part last counted at a point, so that two solids of one count once
  const [shown, all, faded] = [new Array(parts).fill(0), new Array(parts).fill(0), new Array(parts).fill(false)];
  const over = new Map(); // where the parts are that show through what is before them
  solids.forEach(({ clear, through }, i) => {
    if (clear) faded[partOf[i]] = true;
    if (through && !over.has(partOf[i])) over.set(partOf[i], new Set());
  });
  const [aa, rr, uu] = [dot(ahead, ahead), dot(right, right), dot(up, up)];
  // A part that is not faded is in front of any that is, whatever the distance.
  const order = solids.map((_, i) => i).sort((a, b) => Number(faded[partOf[a]]) - Number(faded[partOf[b]]));
  for (const i of order) {
    const part = partOf[i];
    visit(i, (k, t) => {
      if (counted[k] !== part) all[part] += 1;
      counted[k] = part;
      over.get(part)?.add(k);
      if (t >= near[k] || (faded[part] && front[k] >= 0 && !faded[front[k]])) return;
      near[k] = t;
      front[k] = part;
    });
  }
  // One that shows through is where it is, though others are before it, once they hide most of it.
  const faint = new Set();
  for (const [part, points] of over) {
    if (front.reduce((sum, i) => sum + Number(i === part), 0) >= 0.4 * all[part]) continue;
    faint.add(part);
    for (const k of points) front[k] = part;
  }
  for (const i of front) if (i >= 0) shown[i] += 1;
  // Each part is looked at once more, straight at its middle: a small one can fall between the points of the grid, and what
  // stands by the middle itself moves evenly, not from point to point.
  const middles = Array.from({ length: parts }, (_, part) => {
    const its = partOf.flatMap((of, i) => (of === part ? [i] : []));
    if (!its.length) return null;
    const to = tos[its[its.length >> 1]];
    const deep = dot(to, ahead) / aa;
    if (!(deep > 0)) return null;
    const at = { x: ((dot(to, right) / rr / deep + 1) / 2) * w, y: ((1 - dot(to, up) / uu / deep) / 2) * h };
    if (at.x < 0 || at.y < 0 || at.x > w || at.y > h) return null;
    let [first, who] = [Infinity, -1];
    solids.forEach((solid, k) => {
      if (faded[partOf[k]] && !faded[part]) return;
      const own = inOwn(solid);
      const t = ENTER[solid.shape](own(eye, 1), ...own(to, 0));
      if (t > 0 && t < first) [first, who] = [t, partOf[k]];
    });
    return who === part || faint.has(part) ? at : null;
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

// Where the names stand. names: { parts, w, h, must, aside }: the parts it names (it goes to the one that shows most), its size as a
// tag, and whether it has to be there: such a name is given even to a part of which a sliver shows, and lies on its own part where
// there is no other way; wish: so is this one, but it gives way where there is no room for all. at: the places on the part that it may mean, the best first. aside: there is something to read in the middle of the part, so its line starts nearer to the edge. taken: boxes that are not free ({ x, y, w, h }). was: what this gave for the picture before, so that a name
// keeps its place by its part while it can. Gives for each name null where none of its parts shows, else { on, box, line }: the
// part it is at, its box (null where there is no room for it), and the line from its part to it.
// touches(part, point): how well one sees the part itself there, where that can be asked: 0 not at all, 1 through something, 2 with
// nothing before it. A line never ends on nothing.
// letters: what is printed on the parts, and faces who looks ({ part, x, y, w, h }).
// busy: the parts along which something runs, so that its arrowheads stay in sight.
export function place(names, seen, taken = [], was = [], touches = () => CLEAR, letters = [], busy = []) {
  const { cols, rows, dx, dy, w, h, front, all, middles } = seen;
  const shown = seen.shown.map((n, i) => (middles[i] ? Math.max(1, n) : n));
  const cells = (box, pad = 0) => [Math.floor((box.x - pad) / dx), Math.ceil((box.x + box.w + pad) / dx), Math.floor((box.y - pad) / dy), Math.ceil((box.y + box.h + pad) / dy)];
  // What a tag there would lie over: how many points of its own part, and what it loses for those of others.
  const spoken = new Set([...names.flatMap((name) => name.parts), ...busy]);
  const under = (box, pad, on) => {
    const [x0, x1, y0, y1] = cells(box, pad);
    let [own, others] = [0, 0];
    for (let row = Math.max(0, y0); row < Math.min(rows, y1); row++) {
      for (let col = Math.max(0, x0); col < Math.min(cols, x1); col++) {
        const part = front[row * cols + col];
        if (part === on) own += 1;
        else if (part >= 0) others += spoken.has(part) ? SPOKEN : OVER;
      }
    }
    return [own, others + READ * read.filter((letter) => box.x < letter.x + letter.w && letter.x < box.x + box.w && box.y < letter.y + letter.h && letter.y < box.y + box.h).length];
  };
  // The letters with nothing before them.
  const read = letters.filter(({ part, x, y, w: wide, h: high }) => front[Math.floor((y + high / 2) / dy) * cols + Math.floor((x + wide / 2) / dx)] === part);
  const inside = (box) => box.x >= GAP && box.y >= GAP && box.x + box.w <= w - GAP && box.y + box.h <= h - GAP;
  const boxes = [...taken];
  const lines = [];
  const out = names.map((name, i) => {
    // Of several parts it stays with the one it had for as long as that shows.
    const had = was[i]?.box && shown[was[i].on] >= Math.max(1, all[was[i].on] * 0.2) ? was[i].on : null;
    const on = had ?? name.parts.reduce((best, k) => (shown[k] > shown[best] ? k : best), name.parts[0]);
    // A part that shows a sliver from behind others is not one to name; one that had its name keeps it a little longer.
    if (!shown[on] || shown[on] < all[on] * (name.must || name.wish ? 0.05 : was[i]?.box ? 0.2 : 0.3)) return null;
    const own = [];
    front.forEach((k, at) => k === on && own.push({ x: ((at % cols) + 0.5) * dx, y: (Math.floor(at / cols) + 0.5) * dy }));
    if (middles[on] && !own.length) own.push(middles[on]);
    // Where most of it shows, its own middle; else the middle of what does.
    const middle = name.at?.[0] ?? ((shown[on] >= all[on] * WHOLE && middles[on]) || { x: own.reduce((sum, p) => sum + p.x, 0) / own.length, y: own.reduce((sum, p) => sum + p.y, 0) / own.length });
    // The point of the part that is nearest its middle, which can be off it, or behind another part. In what shows of a wide part it
    // stands well on it, not on its edge.
    const within = own.filter((p) => [[dx, 0], [-dx, 0], [0, dy], [0, -dy]].every(([x, y]) => p.x + x > 0 && p.x + x < w && front[Math.floor((p.y + y) / dy) * cols + Math.floor((p.x + x) / dx)] === on));
    const off = (p) => Math.hypot(p.x - middle.x, p.y - middle.y);
    const held = (at, by, step) => Math.min(Math.max(at, by - step / 2.1), by + step / 2.1);
    const near = (middle !== middles[on] && within.length > own.length * 0.3 ? within : own).sort((p, q) => off(p) - off(q));
    // With nothing before it, if there is such a place: on one of those that it means, else as near the middle as can be.
    let heart = (name.at ?? []).find((at) => at.x > 0 && at.x < w && at.y > 0 && at.y < h && front[Math.min(rows - 1, Math.floor(at.y / dy)) * cols + Math.min(cols - 1, Math.floor(at.x / dx))] === on && Number(touches(on, at)) >= CLEAR);
    let tries = 0;
    let half = null; // one sees it there, through something
    for (let k = 0; k < near.length && !heart && (!half || tries < 16); k += k < 3 ? 1 : Math.ceil(near.length / 24)) {
      const at = { x: held(middle.x, near[k].x, dx), y: held(middle.y, near[k].y, dy) };
      const how = Number(touches(on, at));
      tries += 1;
      if (how >= CLEAR) heart = at;
      else if (how) half ??= at;
    }
    heart ??= half;
    if (!heart) return null;
    return { on, own, heart, box: null, line: null };
  });
  const boxAt = ({ x, y }, name) => ({ x: x - name.w / 2, y: y - name.h / 2, w: name.w, h: name.h });
  const free = (box) => inside(box) && boxes.every((other) => apart(box, other)) && lines.every(([p, q]) => !crosses(p, q, box));
  // The way that takes the shortest line, over as little of the parts as can be, and neither across another line nor to where one
  // ends.
  const beside = out.map((spot, i) => {
    if (!spot) return null;
    const { heart, on, own } = spot;
    const most = FAR + Math.sqrt(own.length) * STEP;
    // The name this way and this far: no box where it can't be, and whether further out is no better (end). pad: the room round it.
    // over: it may lie on its own part.
    const stand = (way, far, pad, over = false) => {
      const [c, s] = [Math.cos((2 * Math.PI * way) / WAYS), Math.sin((2 * Math.PI * way) / WAYS)];
      const box = boxAt({ x: heart.x + c * (far + names[i].w / 2), y: heart.y + s * (far + names[i].h / 2) }, names[i]);
      const to = { x: Math.min(Math.max(heart.x, box.x - GAP / 2), box.x + box.w + GAP / 2), y: Math.min(Math.max(heart.y, box.y), box.y + box.h) };
      const long = Math.hypot(to.x - heart.x, to.y - heart.y);
      if (long > most || !inside(box)) return { end: true };
      if (!free(box)) return { end: false };
      const [mine, others] = under(box, pad, on);
      if (mine && !over) return { end: false };
      if (boxes.some((other) => crosses(heart, to, other))) return { end: true };
      const line = [heart, to];
      let across = 0;
      for (let k = 1; k * STEP < long; k++) {
        const [x, y] = [heart.x + ((to.x - heart.x) * k * STEP) / long, heart.y + ((to.y - heart.y) * k * STEP) / long];
        const part = front[Math.min(rows - 1, Math.floor(y / dy)) * cols + Math.min(cols - 1, Math.floor(x / dx))];
        if (part >= 0 && part !== on) across += spoken.has(part) ? MIXED : PAST;
      }
      return { end: !mine && !others, box, line, way, far, over, cost: long + ACROSS * mine + others + (others ? LIES : 0) + across + STRIKE * read.filter((letter) => letter.part !== on && crosses(heart, to, letter)).length + CROSS * lines.filter((other) => meet(line, other) || Math.hypot(other[1].x - to.x, other[1].y - to.y) < TOUCH).length };
    };
    return { stand, kept: was[i]?.line && was[i].on === on ? was[i] : null, held: null };
  });
  // The points of its part along its line, from most of the way out to its edge on in: the edge is only known so well as the grid is
  // fine, which on a small part can be a point beside it.
  const nearEdge = ([from, to], on) => {
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    const at = (far) => ({ x: from.x + ((to.x - from.x) * far) / long, y: from.y + ((to.y - from.y) * far) / long });
    let far = 0;
    for (let p = at(far); far < long && front[Math.min(rows - 1, Math.floor(p.y / dy)) * cols + Math.min(cols - 1, Math.floor(p.x / dx))] === on; far += 2) p = at(far + 2);
    return [0.86, 0.7, 0.54, 0.38].map((out) => at(Math.max(0, out * far - 2)));
  };
  const hold = (at) => {
    boxes.push(at.box);
    lines.push(at.line);
  };
  const drop = (at) => {
    boxes.splice(boxes.indexOf(at.box), 1);
    lines.splice(lines.indexOf(at.line), 1);
  };
  // The places names have already are theirs before any looks for another, so one that moves pushes no other away.
  function stay() {
    for (const name of beside) {
      if (!name?.kept) continue;
      const at = name.stand(name.kept.way, name.kept.far, 0, name.kept.over);
      if (at.box) hold((name.held = at));
    }
  }
  function settle(i) {
    const name = beside[i];
    if (!name) return;
    const { stand, kept, held } = name;
    const { heart } = out[i];
    if (held) drop(held);
    // Where it was, or near that, unless another place is a good deal better: a name that moves is hard to read.
    let best = held && stand(kept.way, kept.far, 0, kept.over);
    if (!best?.box) best = null;
    else best.cost -= KEEP;
    const better = (at) => {
      if (!at.box) return;
      // One that has to move goes no further than it must.
      if (kept) at.cost += FAITH * Math.hypot(at.box.x - heart.x - kept.box.x + kept.heart.x, at.box.y - heart.y - kept.box.y + kept.heart.y);
      if (!best || at.cost < best.cost) best = at;
    };
    // Near where it was, in small steps, so that it is pushed aside and does not hop.
    if (kept) for (const by of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75]) for (const on of [0, 4, -4, STEP, -STEP]) better(stand(kept.way + by, Math.max(4, kept.far + on), 0));
    const search = (over) => {
      for (let way = 0; way < WAYS; way++) {
        let at = { end: false };
        for (let far = STEP; !at.end; far += STEP) {
          better((at = stand(way, far, GAP, over)));
        }
      }
    };
    search(false);
    if (!best && (names[i].must || names[i].wish)) search(true);
    if (!best) return;
    const edge = names[i].aside && nearEdge(best.line, out[i].on).find((at) => touches(out[i].on, at));
    if (edge) best.line = [edge, best.line[1]];
    Object.assign(out[i], { box: best.box, line: best.line, way: best.way, far: best.far, over: best.over });
    hold(best);
  }
  // One after another. One that has to be there and found no room comes first the next time, as long as that helps.
  let order = names.map((_, i) => i);
  for (let round = 0; round <= names.length; round++) {
    boxes.splice(taken.length);
    lines.length = 0;
    for (const spot of out) if (spot) spot.box = spot.line = null;
    stay();
    order.forEach(settle);
    const without = order.find((i) => names[i].must && out[i] && !out[i].box);
    if (without === undefined || without === order[0]) break;
    order = [without, ...order.filter((i) => i !== without)];
  }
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
