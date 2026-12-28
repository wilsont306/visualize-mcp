// A hand in a shirt and a coat sleeve, left or right, in one of six poses. It is ONE skin: round bones and pads, melted
// together in a field of distances (how far a point is from the skin, below 0 inside), out of which a mesh is made once for
// each pose, the first time it is needed.
//
// Its own frame, for the right one: the fingers along +x, the palm looks along +y, the thumb is at +z. (thumb × fingers =
// palm: that makes it a right hand.) The left one is its mirror image: its thumb is at -z.
import { TONES, HAND as COLOURS } from '../palette.js';
import { creased } from './solids.js';
import { loft, merged, turned, rounded } from './shapes.js';

const { PI, abs, ceil, cos, hypot, max, min, sin, sqrt } = Math;
const DEG = PI / 180;

// ---------- vectors ----------

const step = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = hypot(...a) || 1;
  return a.map((v) => v / l);
};
const between = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

// ---------- the bones ----------

// Each finger from its knuckle: where that is, how long its three bones are, and how thick it is at each joint and the tip.
const FINGERS = [
  { at: [1.4, 0, 0.445], bones: [0.72, 0.43, 0.28], r: [0.172, 0.15, 0.135, 0.112] },
  { at: [1.47, -0.03, 0.13], bones: [0.79, 0.49, 0.3], r: [0.176, 0.154, 0.138, 0.115] },
  { at: [1.4, -0.02, -0.18], bones: [0.74, 0.46, 0.3], r: [0.17, 0.147, 0.132, 0.111] },
  { at: [1.26, 0.02, -0.465], bones: [0.57, 0.34, 0.26], r: [0.154, 0.131, 0.118, 0.099] },
];
const THUMB = { at: [0.24, 0.05, 0.3], bones: [0.72, 0.5, 0.36], r: [0.24, 0.185, 0.166, 0.138] };

// The poses. bend: how far each finger's three joints bend towards the palm; lean: how far it leans towards the thumb
// (degrees). thumb: the ways of its three bones; nail: the side its nail is on; ball: the flesh at its root; long: how much
// longer a thumb is that has to be seen. In a shut hand, fist: no hollow inside the curled fingers; closed and filled: where
// flesh shuts the hollow under a bent thumb, and the one between it and the first curled finger.
const CURLED = [[87, 108, 74], [88, 109, 74], [88, 109, 72], [84, 108, 70]];
const POSES = {
  open: {
    bend: [[5, 11, 8], [3, 11, 8], [5, 13, 9], [9, 15, 10]], lean: [9, 2, -5, -13],
    thumb: [[0.6, 0.12, 0.79], [0.42, 0.1, 0.9], [0.34, 0.06, 0.94]], nail: [-0.5, -0.86, 0], ball: [0.56, 0.12, 0.42],
  },
  flat: {
    bend: [[1.5, 3.5, 3], [1.5, 3, 3], [2, 3.5, 3], [2.5, 4, 3.5]], lean: [2.2, 0.6, -1.2, -3.6],
    thumb: [[0.56, 0.1, 0.82], [0.24, 0.05, 0.97], [0, -0.02, 1]], nail: [-0.55, -0.83, 0], ball: [0.56, 0.12, 0.42],
  },
  fist: {
    bend: CURLED, lean: [3, 1, -1, -4],
    thumb: [[0.48, 0.4, 0.42], [0.36, 0.38, -0.15], [0.1, 0.03, -0.34]], nail: [0.1, 0.98, 0.1], ball: [0.56, 0.2, 0.36], closed: [0.78, 0.33, 0.3], fist: true, filled: [1.13, 0.37, 0.43],
  },
  point: {
    bend: [[3, 6, 5], ...CURLED.slice(1)], lean: [1, 1, -1, -4],
    thumb: [[0.48, 0.42, 0.4], [0.38, 0.36, -0.22], [0.12, 0.01, -0.33]], nail: [0.1, 0.98, 0.1], ball: [0.56, 0.2, 0.36], closed: [0.78, 0.33, 0.26], fist: true, filled: [1.13, 0.4, 0.16],
  },
  grip: {
    bend: [[62, 66, 52], [63, 66, 52], [63, 67, 52], [64, 70, 52]], lean: [5, 1.5, -2.5, -8],
    thumb: [[0.42, 0.26, 0.87], [0.1, 0.05, 0.99], [0.01, 0, 1]], nail: [-0.85, -0.5, 0], ball: [0.52, 0.14, 0.42], long: 1.16,
  },
  thumb: {
    bend: CURLED, lean: [3, 1, -1, -4],
    thumb: [[0.46, 0.22, 0.86], [0.06, 0.06, 1], [-0.16, -0.04, 0.98]], nail: [-0.93, -0.36, 0], ball: [0.52, 0.16, 0.42], long: 1.16, fist: true,
  },
};
export const HAND_POSES = Object.keys(POSES);

// The joints of a hand in a pose: for each finger its four points (j), the ways of its bones (d), and which way is out of
// its back at each bone (back).
function skeleton(pose) {
  const fingers = FINGERS.map((f, n) => {
    const side = pose.lean[n] * DEG;
    const j = [f.at];
    let up = 0;
    const d = f.bones.map((long, i) => {
      up += pose.bend[n][i] * DEG;
      const way = [cos(up) * cos(side), sin(up), cos(up) * sin(side)];
      j.push(step(j[i], way, long));
      return way;
    });
    return { r: f.r, j, d, back: d.map((way) => unit(cross(way, [-sin(side), 0, cos(side)]))), bend: pose.bend[n] };
  });
  const j = [THUMB.at];
  const d = pose.thumb.map((way, i) => {
    j.push(step(j[i], unit(way), THUMB.bones[i] * (i ? pose.long ?? 1 : 1)));
    return unit(way);
  });
  const thumb = { r: THUMB.r, j, d, back: d.map((way) => unit(cross(cross(way, pose.nail), way))), bend: [0, 0, 0] };
  return { fingers, thumb };
}

// ---------- the field ----------

// The nearer of two distances, melted together where they are within k of each other.
function melt(a, b, k) {
  const h = k - abs(a - b);
  return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0);
}

// Each solid of the field: its distance function, and a ball round it, so that one far away need not be asked.
const solid = (at, middle, reach) => ({ at, x: middle[0], y: middle[1], z: middle[2], reach });

// A bone: a round stick, r1 thick at a and r2 at b.
function bone(a, b, r1, r2) {
  const [ax, ay, az] = a;
  const [bx, by, bz] = minus(b, a);
  const l2 = bx * bx + by * by + bz * bz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const at = (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const h = px * bx + py * by + pz * bz;
    const q = h - l2;
    const ux = px * l2 - bx * h;
    const uy = py * l2 - by * h;
    const uz = pz * l2 - bz * h;
    const x2 = ux * ux + uy * uy + uz * uz;
    const y2 = h * h * l2;
    const z2 = q * q * l2;
    const k = (rr < 0 ? -1 : 1) * rr * rr * x2;
    if ((q < 0 ? -1 : 1) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if ((h < 0 ? -1 : 1) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + h * rr) * il2 - r1;
  };
  return solid(at, between(a, b, 0.5), sqrt(l2) / 2 + max(r1, r2));
}

// A pad: an egg with half-lengths s, turned round y.
function pad([cx, cy, cz], [sx, sy, sz], turn = 0) {
  const c = cos(turn);
  const s = sin(turn);
  const at = (x, y, z) => {
    const px = x - cx;
    const py = y - cy;
    const pz = z - cz;
    const u = c * px + s * pz;
    const w = -s * px + c * pz;
    const k0 = sqrt((u / sx) ** 2 + (py / sy) ** 2 + (w / sz) ** 2);
    const k1 = sqrt((u / (sx * sx)) ** 2 + (py / (sy * sy)) ** 2 + (w / (sz * sz)) ** 2);
    return k1 < 1e-9 ? -min(sx, sy, sz) : (k0 * (k0 - 1)) / k1;
  };
  return solid(at, [cx, cy, cz], 2 * max(sx, sy, sz)); // its distance is a guess far out: ask it from further away
}
const knob = (p, r) => bone(p, step(p, [1, 0, 0], 1e-3), r, r);

// All of a hand, as one list in the order it is melted together, each with how softly.
function fieldOf({ fingers, thumb }, pose) {
  const knuckles = fingers.map((f) => f.j[0]);
  const all = [
    // the palm: four bones to the knuckles, the wrist bent back a little, the pads
    [bone([0.2, 0, 0.16], knuckles[0], 0.2, 0.178), 0],
    [bone([0.18, -0.03, 0.05], knuckles[1], 0.21, 0.182), 0.12],
    [bone([0.18, -0.02, -0.08], knuckles[2], 0.21, 0.176), 0.12],
    [bone([0.2, 0, -0.2], knuckles[3], 0.2, 0.162), 0.12],
    [bone([-0.9, -0.17, 0.15], [0.18, -0.01, 0.13], 0.265, 0.225), 0.22],
    [bone([-0.9, -0.17, -0.14], [0.18, -0.01, -0.13], 0.26, 0.225), 0.22],
    [pad([0.56, 0.11, -0.4], [0.52, 0.17, 0.2], 0.06), 0.16],
    [pad([1.3, 0.09, -0.02], [0.2, 0.1, 0.53], 0.12), 0.14],
    ...knuckles.map((k) => [pad([k[0] - 0.02, k[1] - 0.085, k[2]], [0.15, 0.12, 0.115]), 0.09]),
    // the thumb's root and its ball
    [bone(thumb.j[0], thumb.j[1], thumb.r[0], thumb.r[1]), 0.2],
    [pad(pose.ball, [0.5, 0.2, 0.25], 0.62), 0.18],
    [bone(thumb.j[1], thumb.j[2], thumb.r[1], thumb.r[2]), 0.07],
    ...(pose.closed ? [[pad(pose.closed, [0.34, 0.19, 0.25]), 0.24]] : []),
  ];
  // The first bone of a finger grows out of the palm; its outer ones hardly melt with what they lie on, in a fist.
  for (const f of fingers) {
    const k = f.r[1] / 0.154;
    all.push([bone(f.j[0], f.j[1], f.r[0], f.r[1]), 0.1]);
    all.push([knob(step(between(f.j[0], f.j[1], 0.66), f.back[0], -0.044 * k), 0.125 * k), 0.05]);
  }
  for (const f of fingers) {
    const k = f.r[1] / 0.154;
    const soft = [
      [bone(f.j[1], f.j[2], f.r[1] * 0.97, f.r[2]), 0.035],
      [bone(f.j[2], f.j[3], f.r[2] * 0.98, f.r[3]), 0.035],
      [knob(step(between(f.j[1], f.j[2], 0.5), f.back[1], -0.038 * k), 0.118 * k), 0.05],
      [knob(step(between(f.j[2], f.j[3], 0.72), f.back[2], -0.026 * k), 0.106 * k), 0.05],
      [knob(step(f.j[1], unit(f.back[0].map((v, i) => v + f.back[1][i])), 0.044 * k), 0.118 * k), 0.05],
      [knob(step(f.j[2], unit(f.back[1].map((v, i) => v + f.back[2][i])), 0.038 * k), 0.1 * k), 0.05],
    ];
    all.push(...soft);
  }
  // a shut fist has no hollow: flesh between the curled fingers and the palm, as wide as the fingers that are curled
  const shut = fingers.filter((f) => f.bend[0] > 40);
  if (pose.fist) {
    const core = (f) => between(between(f.j[0], f.j[1], 0.55), f.j[3], 0.6);
    const [first, last] = [core(shut[0]), core(shut.at(-1))];
    all.push([bone(between(first, last, 0.12), between(first, last, 0.9), 0.18, 0.14), 0.03]);
  }
  if (pose.filled) all.push([pad(pose.filled, [0.33, 0.36, 0.17]), 0.06]);
  const root = thumb.back[2];
  all.push([bone(thumb.j[2], thumb.j[3], thumb.r[2], thumb.r[3]), 0.05]);
  all.push([bone(step(between(thumb.j[2], thumb.j[3], 0.4), root, -0.035), step(between(thumb.j[2], thumb.j[3], 0.85), root, -0.03), 0.145, 0.13), 0.05]);

  const parts = all.map(([part]) => part);
  const soft = all.map(([, k]) => k);
  return (x, y, z) => {
    let d = 9;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const far = d + soft[i] + p.reach;
      const px = x - p.x;
      const py = y - p.y;
      const pz = z - p.z;
      if (far < 0 || px * px + py * py + pz * pz > far * far) continue; // too far off to change anything
      const e = p.at(x, y, z);
      d = soft[i] ? melt(d, e, soft[i]) : min(d, e);
    }
    return d;
  };
}

// Which way is out of the skin at a point.
function slope(field, [x, y, z], e = 0.004) {
  const a = field(x + e, y - e, z - e);
  const b = field(x - e, y - e, z + e);
  const c = field(x - e, y + e, z - e);
  const d = field(x + e, y + e, z + e);
  return unit([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

// ---------- the skin ----------

const CELL = 0.0495; // how fine the mesh is
const BLOCK = 4;

// One point in each small cube the skin passes through, drawn onto the skin, joined to its neighbours. It stops at every
// yield, where who builds it may let the page breathe (as all that is a function* here).
function* skinOf(field, bones) {
  const joints = [...bones.fingers, bones.thumb].flatMap((f) => f.j);
  const low = [0, 1, 2].map((i) => min(...joints.map((p) => p[i])) - 0.3);
  const high = [0, 1, 2].map((i) => max(...joints.map((p) => p[i])) + 0.3);
  low[0] = -0.62; // the wrist goes on into the sleeve
  low[1] = min(low[1], -0.45);
  low[2] = min(low[2], -0.86);
  const [nx, ny, nz] = low.map((l, i) => ceil((high[i] - l) / CELL) + 1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const far = new Float32Array(nx * ny * nz);
  for (let k0 = 0; k0 < nz; k0 += BLOCK) {
    yield;
    for (let j0 = 0; j0 < ny; j0 += BLOCK) {
      for (let i0 = 0; i0 < nx; i0 += BLOCK) {
        // a block far from the skin is filled in one go
        const middle = field(low[0] + (i0 + 1.5) * CELL, low[1] + (j0 + 1.5) * CELL, low[2] + (k0 + 1.5) * CELL);
        const away = abs(middle) > 3.6 * CELL;
        for (let k = k0; k < min(nz, k0 + BLOCK); k++) {
          for (let j = j0; j < min(ny, j0 + BLOCK); j++) {
            for (let i = i0; i < min(nx, i0 + BLOCK); i++) far[at(i, j, k)] = away ? middle : field(low[0] + i * CELL, low[1] + j * CELL, low[2] + k * CELL);
          }
        }
      }
    }
  }

  // where the skin is a little rosier: the tips, the backs of the middle joints, the pads of the palm
  const { fingers, thumb } = bones;
  const warm = [
    ...fingers.map((f) => [f.j[3], 0.2]), [thumb.j[3], 0.24],
    ...fingers.map((f) => [step(f.j[1], f.back[1], 0.14), 0.14]),
    [[0.55, 0.3, 0.45], 0.34], [[0.55, 0.28, -0.42], 0.3],
    ...fingers.map((f) => [step(f.j[0], [0, 1, 0], 0.18), 0.17]),
  ];
  const [skin, rose, fold] = [new THREE.Color(TONES.skin), new THREE.Color(COLOURS.rose), new THREE.Color(COLOURS.fold)];
  const colour = new THREE.Color();
  const corners = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, c >> 2]);
  const edges = corners.flatMap((_, a) => [1, 2, 4].filter((b) => !(a & b)).map((b) => [a, a | b]));
  const v = new Float32Array(8);
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const normal = [];
  const colours = [];
  for (let k = 0; k < nz - 1; k++) {
    yield;
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let q = 0; q < 8; q++) {
          v[q] = far[at(i + corners[q][0], j + corners[q][1], k + corners[q][2])];
          if (v[q] < 0) inside++;
        }
        if (!inside || inside === 8) continue;
        const p = [0, 0, 0];
        let m = 0;
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue;
          const u = v[a] / (v[a] - v[b]);
          for (let c = 0; c < 3; c++) p[c] += corners[a][c] + (corners[b][c] - corners[a][c]) * u;
          m++;
        }
        const start = [low[0] + (i + p[0] / m) * CELL, low[1] + (j + p[1] / m) * CELL, low[2] + (k + p[2] / m) * CELL];
        const out = slope(field, start);
        const spot = step(start, out, -max(-CELL / 2, min(CELL / 2, field(...start))));
        const n = slope(field, spot);
        id[at(i, j, k)] = pos.length / 3;
        pos.push(...spot);
        normal.push(...n);
        // darker where something is close over the skin, as between two fingers
        const open = max(0, min(1, field(spot[0] + n[0] * 0.12, spot[1] + n[1] * 0.12, spot[2] + n[2] * 0.12) / 0.12));
        let glow = 0;
        for (const [w, r] of warm) {
          const q = ((spot[0] - w[0]) ** 2 + (spot[1] - w[1]) ** 2 + (spot[2] - w[2]) ** 2) / (r * r);
          if (q < 1) glow = max(glow, (1 - q) * (1 - q));
        }
        colour.copy(skin).lerp(rose, glow * 0.42).lerp(fold, (1 - open) * 0.85);
        colours.push(colour.r, colour.g, colour.b);
      }
    }
  }
  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (min(a, b, c, d) < 0) return;
    if (flip) index.push(a, c, b, b, c, d);
    else index.push(a, b, c, b, d, c);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const s = far[at(i, j, k)] < 0;
        if (s !== far[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !s);
        if (!i) continue;
        if (s !== far[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k - 1)], id[at(i, j, k)], !s);
        if (s !== far[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !s);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geo.setIndex(index);
  geo.userData.smooth = true; // the kit takes the normals as they are
  return geo;
}

// ---------- what is drawn on the skin ----------

// From a point inside, straight out to the skin; null where it does not come out near by.
function outTo(field, p, d) {
  let t = 0;
  for (let i = 0; i < 40; i++) {
    const f = field(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t);
    if (abs(f) < 4e-4) break;
    t -= f * 0.85;
    if (t > 0.6) return null;
  }
  return step(p, d, t);
}

// A thin line on the skin, widest in its middle and pointed at its ends (closed: as wide all round).
function stroke(field, points, wide, closed = false) {
  const n = points.length;
  const pos = [];
  const index = [];
  points.forEach((p, i) => {
    const a = points[closed ? (i + n - 1) % n : max(0, i - 1)];
    const b = points[closed ? (i + 1) % n : min(n - 1, i + 1)];
    const up = slope(field, p);
    const side = unit(cross(unit(minus(b, a)), up));
    const w = closed ? wide : wide * max(0.1, sin((i / (n - 1)) * PI) ** 0.6);
    const top = step(p, up, 0.5 * wide + 0.004);
    pos.push(...step(step(p, up, 0.002), side, w), ...top, ...step(step(p, up, 0.002), side, -w));
    if (i === n - 1 && !closed) return;
    const [here, next] = [3 * i, 3 * ((i + 1) % n)];
    for (const k of [0, 1]) index.push(here + k, next + k, here + k + 1, here + k + 1, next + k, next + k + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return geo;
}

// The creases of the palm, by x and z, each with how wide it is: round the ball of the thumb, across, under the fingers.
const PALM = [
  [[[1.1, 0.5], [0.98, 0.3], [0.8, 0.12], [0.56, 0.03], [0.32, 0.04], [0.14, 0.1]], 0.0115],
  [[[1.11, 0.5], [1.04, 0.24], [0.94, 0], [0.82, -0.22], [0.7, -0.38]], 0.01],
  [[[1.02, -0.52], [1.05, -0.38], [1.12, -0.18], [1.22, 0.02], [1.37, 0.2]], 0.0105],
];

function* drawnOn(field, bones) {
  const lines = [];
  const nails = [];
  const add = (points, wide, closed) => {
    const good = points.filter(Boolean);
    if (good.length > 3 && (!closed || good.length === points.length)) lines.push(stroke(field, good, wide, closed));
  };
  const curled = bones.fingers.some((f) => f.bend[0] > 30);
  if (!curled) {
    for (const [points, wide] of PALM) {
      const smooth = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getPoints(26);
      add(smooth.filter((p) => field(p.x, 0, p.z) < -0.05).map((p) => outTo(field, [p.x, 0, p.z], [0, 1, 0])), wide);
    }
  }
  for (const f of [...bones.fingers, bones.thumb]) {
    yield;
    const isThumb = f === bones.thumb;
    const k = f.r[1] / 0.154;
    // round a finger a part of the way, by the angle from its back; bow: how far the line's middle is drawn along the bone
    const round = (o, d, back, from, to, bow = 0) => {
      const side = cross(d, back);
      return Array.from({ length: 11 }, (_, i) => {
        const a = (from + ((to - from) * i) / 10) * DEG;
        return outTo(field, step(o, d, bow * (1 - (i / 5 - 1) ** 2)), back.map((v, q) => v * cos(a) + side[q] * sin(a)));
      });
    };
    for (const i of isThumb ? [2] : [1, 2]) {
      if (f.bend[i] > 40) continue; // bent, the skin is smooth over the joint and the crease is shut
      const [o, d, b] = [f.j[i], f.d[i], f.back[i]];
      add(round(o, d, b, 122, 238), 0.0095);
      const folds = i === 1 || isThumb ? [[-0.035, 34], [0.012, 42], [0.056, 32]] : [[0, 32]];
      for (const [s, a] of folds) add(round(step(o, d, s * k), d, b, -a, a, s < 0 ? -0.012 : 0.012), 0.0068);
    }
    if (!isThumb && f.bend[0] < 40) add(round(between(f.j[0], f.j[1], 0.52), f.d[0], f.back[0], 128, 232), 0.0095);

    if (f.bend[0] + f.bend[1] + f.bend[2] > 240) continue; // the tip is pressed into the palm: its nail hardly shows
    // the nail: a small shield that follows the round back of the finger
    const [d, b] = [f.d[2], f.back[2]];
    const side = cross(d, b);
    const half = (isThumb ? 56 : 52) * DEG;
    const long = (isThumb ? 0.13 : 0.104) * k;
    const middle = step(f.j[3], d, (isThumb ? -0.045 : -0.03) * k);
    const spot = (q, a, lift) => {
      const square = (v) => Math.sign(v) * abs(v) ** 0.62;
      const x = square(cos(a)) * q;
      const w = square(sin(a)) * q * half * (x > 0 ? 1 : 1 - 0.08 * x * x);
      const n = b.map((v, i) => v * cos(w) + side[i] * sin(w));
      const p = outTo(field, step(middle, d, x * long), n);
      return p && step(p, n, lift);
    };
    const [rings, around] = [4, 24];
    const plate = Array.from({ length: rings + 1 }, (_, i) => {
      const q = i / rings;
      if (!q) return [spot(0, 0, 0.018 * k)];
      return Array.from({ length: around }, (_, j) => spot(q, (j / around) * 2 * PI, 0.016 * k * (1 - q ** 5) + 0.002));
    });
    if (plate.flat().some((p) => !p)) continue;
    // under its edge the plate goes into the finger, so that it is a closed solid
    plate.push(plate.at(-1).map((p) => step(p, b, -0.03)));
    nails.push(loft(plate));
    add(Array.from({ length: 32 }, (_, j) => spot(1, (j / 32) * 2 * PI, 0.002)), 0.0065, true);
  }
  return { lines: merged(lines), nails: merged(nails) };
}

// ---------- the sleeve ----------

const WRIST = 10 * DEG; // how far the hand is bent back from the arm

// A white shirt cuff, and the end of a coat's sleeve with its two buttons.
function sleeveOf() {
  const lay = (geo) => geo.rotateZ(WRIST).translate(0, -0.03, 0);
  // an outline [along the arm, how far out], turned round the arm and pressed flat a little
  const round = (outline, wide, high) => lay(turned(rounded(outline.map(([x, r, e]) => [r, x, e]), { steps: 3 }), { segs: 44 }).rotateZ(-PI / 2).scale(1, high, wide));
  // Cuff and sleeve end in cones inside: a flat end seen from its edge would glint through.
  const linen = round([[-1.1, 0], [-0.55, 1.03], [-0.25, 1.05, 0.05], [-0.25, 0.93, 0.05], [-0.4, 0.9], [-1, 0]], 0.5, 0.4);
  const coat = round([[-1.32, 0], [-1.32, 1.2, 0.05], [-0.49, 1.15, 0.06], [-0.49, 0.99, 0.05], [-0.62, 0.96], [-1.15, 0]], 0.52, 0.42);
  const a = 52 * DEG;
  const buttons = [-0.68, -0.86].map((x) => {
    const button = turned(rounded([[0, -0.02], [0.046, -0.02], [0.046, 0.02, 0.014], [0, 0.02]], { steps: 2 }), { segs: 18 });
    const out = new THREE.Vector3(0, -cos(a) / 0.42, -sin(a) / 0.52).normalize();
    button.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out));
    return lay(button.translate(x, -1.175 * 0.42 * cos(a), -1.175 * 0.52 * sin(a)));
  });
  return { linen, coat, buttons: merged(buttons) };
}

// ---------- the hand ----------

const made = new Map(); // pose -> its solids, and the box they fill

function* solidsInSlices(name) {
  if (made.has(name)) return made.get(name);
  const pose = POSES[name];
  const bones = skeleton(pose);
  const field = fieldOf(bones, pose);
  const solids = { skin: yield* skinOf(field, bones), ...(yield* drawnOn(field, bones)) };
  yield;
  Object.assign(solids, sleeveOf());
  for (const key of ['nails', 'linen', 'coat', 'buttons']) {
    yield;
    solids[key] = creased(solids[key], key === 'nails' ? 0.9 : 0.6); // once for all, so that the kit need not
  }
  const box = new THREE.Box3();
  for (const geo of Object.values(solids)) box.union(new THREE.Box3().setFromBufferAttribute(geo.attributes.position));
  if (!made.has(name)) made.set(name, { solids, box }); // someone may have built it at once in the meantime
  return made.get(name);
}

function solidsOf(name) {
  const work = solidsInSlices(name);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

// Makes ready what the hands among these parts are made of, a little at a time, so that the page goes on meanwhile: after it
// each hand is built at once by buildPart. Without it buildPart makes them itself, and the page waits for it. slice: how long
// it works at a stretch, in ms. It gives true when all is ready, and false once `stop()` says that nobody waits for it.
export async function handsReady(parts, { slice = 8, stop = () => false } = {}) {
  const poses = new Set(parts.filter((p) => p.shape === 'hand').map((p) => handKind(p.kind).pose));
  for (const name of poses) {
    const work = solidsInSlices(name);
    let from = performance.now();
    while (!work.next().done) {
      if (performance.now() - from < slice) continue;
      await new Promise((go) => setTimeout(go));
      if (stop()) return false;
      from = performance.now();
    }
  }
  return true;
}

// "right fist" → its side and its pose; an open right hand where a word is missing.
export function handKind(kind = '') {
  const words = kind.toLowerCase().split(/\s+/);
  return { left: words.includes('left'), pose: HAND_POSES.find((name) => words.includes(name)) ?? 'open' };
}

// How long, high and wide each pose is by itself. A box in these proportions leaves the hand its own form.
export function handSize(kind) {
  return solidsOf(handKind(kind).pose).box.getSize(new THREE.Vector3()).toArray();
}

// Where in its box the thumb is and where the fingers are, as shares of the box from its middle.
export function handSpots(kind) {
  const { left, pose } = handKind(kind);
  const { box } = solidsOf(pose);
  const { fingers, thumb } = skeleton(POSES[pose]);
  const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
  const share = (...at) => {
    const all = at.reduce((sum, p) => sum.add(new THREE.Vector3(...p)), new THREE.Vector3()).divideScalar(at.length).sub(middle).divide(size);
    return [all.x, all.y, left ? -all.z : all.z];
  };
  return { thumb: share(thumb.j[2], thumb.j[3]), fingers: share(fingers[1].j[1], fingers[1].j[2], fingers[2].j[1], fingers[2].j[2]), palm: share(fingers[1].j[0], fingers[2].j[0], thumb.j[0]), thumbTip: share(thumb.j.at(-1)), fingerTips: share(fingers[1].j.at(-1), fingers[2].j.at(-1)) };
}

export function hand(p, kit) {
  const { left, pose } = handKind(p.kind);
  const paint = kit.paint('skin', { rough: 0.62, coat: 0.12 });
  const { solids, box } = solidsOf(pose);
  const body = new THREE.Group();
  const flesh = paint.clone();
  flesh.color.setScalar(1); // the skin's colours are in its points
  flesh.vertexColors = true;
  const plain = new THREE.MeshBasicMaterial({ color: COLOURS.line, side: THREE.DoubleSide, toneMapped: false });
  body.add(
    kit.solid(solids.skin, flesh),
    new THREE.Mesh(solids.lines, plain),
    kit.solid(solids.nails, kit.paint('nail', { rough: 0.32, coat: 0.6 }), { line: null }),
    kit.solid(solids.linen, kit.paint('current', { rough: 0.8, coat: 0 })),
    kit.solid(solids.coat, kit.paint('cuff', { rough: 0.85, coat: 0 })),
    kit.solid(solids.buttons, kit.paint('brass'), { line: 'fine' }),
  );
  // into its box; the left hand is the right one in a mirror
  const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
  body.scale.set(p.size[0] / size.x, p.size[1] / size.y, ((left ? -1 : 1) * p.size[2]) / size.z);
  body.position.copy(middle).multiply(body.scale).negate();
  const g = new THREE.Group();
  g.add(body);
  return g;
}
