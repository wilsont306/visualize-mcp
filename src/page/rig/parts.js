// The parts a lesson's 3D model is made of: one builder for each shape. Each gives a group whose content fills the part's box,
// p.size, centred on 0. How each looks, which way it faces and what its kind, n, arc, hole and print do is told beside its
// builder: rig/plain.js, machine.js, electric.js, lab.js and hand.js. Paint, ink line and letters come from the kit
// (rig/studio.js, rig/print.js).
import { arrow, arrowOutline, box, cone, cylinder, ring, sphere, tube, arcOf, tubeLine } from './plain.js';
import { bolt, gear, pulley, spring, springLine, wheel } from './machine.js';
import { battery, bulb, coil, coilLine, magnet } from './electric.js';
import { atom, beaker, lens } from './lab.js';
import { hand } from './hand.js';
import { finely, rounded, turned, wire } from './shapes.js';

const BUILDERS = { box, cylinder, sphere, cone, ring, tube, coil, spring, gear, wheel, bolt, battery, magnet, atom, arrow, hand, lens, pulley, bulb, beaker };

export const SHAPES = Object.keys(BUILDERS);

// How many triangles a part of each shape has at most, in thousands; one of many teeth or turns counts for more, as they can't be left out.
const COST = { box: 0.5, cylinder: 1.2, cone: 1.2, sphere: 2.3, atom: 2.3, magnet: 1.6, arrow: 1.6, bolt: 5, ring: 3.1, battery: 4, tube: 4.3, hand: 19, bulb: 13, beaker: 10.4, lens: 9 };
const MOST = 135; // and how many all of a model may have, with some room to its limit of 150
// How finely the parts of a model are made, from 1 down: where all of them together would be too much for a slow device, with fewer
// pieces. A hand is always the same.
export function fineOf(parts) {
  const all = (its) => its.reduce((sum, p) => sum + (p.shape === 'none' ? 0 : (COST[p.shape] ?? 8) + (p.n ?? 0) / 16), 0);
  const [hands, others] = [all(parts.filter((p) => p.shape === 'hand')), all(parts.filter((p) => p.shape !== 'hand'))];
  return Math.min(1, Math.max(0.3, (Math.max(0, MOST - hands) / Math.max(others, 1)) ** 0.8));
}

export function buildPart(p, kit, fine = 1) {
  if (p.shape === 'none') return new THREE.Group(); // it only holds what hangs from it
  const build = BUILDERS[p.shape];
  if (!build) throw new Error(`No such shape: ${p.shape}`);
  const group = finely(fine, () => build(p, kit));
  group.name = p.id ?? p.shape;
  return group;
}

// ---------- parts between two others ----------

// A part that reaches from one point to another and is made longer and shorter without being built anew: only what lies
// between its ends is drawn out, so that round ends, an arrow's head and a spring's wire keep their form.
export function buildLink(p, kit, fine = 1) {
  const thick = p.thick;
  const group = new THREE.Group();
  const { mesh, share, rest, least } = finely(fine, () => LINKS[p.shape](p, thick, kit));
  group.add(mesh);
  // Every point of the solid and of its ink line: where it lies at rest, and what share of a change in length it goes with.
  const skins = new Set();
  mesh.traverse((o) => o.geometry && skins.add(o.geometry));
  const moved = [...skins].map((geo) => {
    const at = geo.attributes.position;
    at.setUsage(THREE.DynamicDrawUsage);
    return { geo, at, y: Array.from({ length: at.count }, (_, i) => at.getY(i)), k: Array.from({ length: at.count }, (_, i) => share(at.getX(i), at.getY(i), at.getZ(i))) };
  });
  const way = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let long = rest;
  const stretch = (to) => {
    if (Math.abs(to - long) < 1e-6 * rest) return;
    long = to;
    for (const { geo, at, y, k } of moved) {
      for (let i = 0; i < y.length; i++) at.setY(i, y[i] + (to - rest) * k[i]);
      at.needsUpdate = true;
      geo.computeBoundingSphere();
      geo.computeBoundingBox();
    }
  };
  const set = (a, b, visible = true) => {
    way.subVectors(b, a);
    const far = way.length();
    group.visible = visible && far > 1e-5 * thick;
    if (!group.visible) return;
    stretch(Math.max(far, least));
    group.scale.setScalar(Math.min(1, far / least)); // shorter than its ends need: all of it smaller
    group.position.addVectors(a, b).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(UP, way.normalize());
  };
  return { group, set };
}

// An arrow that shows a turn: most of a ring round z, from the lower right over the top to the lower left, as wide as r and with a
// line as thick as thick. ends: the last piece of its way, up to its tip.
export function buildTurn({ r, thick }, kit) {
  const group = new THREE.Group();
  const paint = kit.paint('move', { rough: 0.45, coat: 0.4 });
  const [from, long] = [-Math.PI / 4, 1.5 * Math.PI];
  const tip = Math.min(0.9, (4.4 * thick) / r); // how much of the way its head takes
  const at = (a) => new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0);
  const line = through(Array.from({ length: 49 }, (_, i) => at(from + ((long - 0.8 * tip) * i) / 48)));
  const body = kit.solid(wire(line.getPoints(72).map((q) => q.toArray()), thick / 2, { sides: 12 }), paint, { crease: 1.4 });
  // Its head lies along the straight way from where the line ends to the tip.
  const [neck, end] = [at(from + long - tip), at(from + long)];
  const far = neck.distanceTo(end);
  const head = kit.solid(turned([[0, -far / 2], [1.35 * thick, -far / 2, 0.12 * thick], [0, far / 2]], { segs: 32 }), paint, { crease: 0.5 });
  head.position.copy(neck).add(end).multiplyScalar(0.5);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(neck).normalize());
  group.add(body, head);
  return { group, ends: [neck, end], along: Array.from({ length: 13 }, (_, i) => at(from + (long * i) / 12)) };
}

// Each at rest, centred on 0 along y.
const LINKS = {
  cylinder(p, thick, kit) {
    const rest = 2 * thick;
    const b = 0.1 * thick;
    const solid = turned(rounded([[0, -rest / 2], [thick / 2, -rest / 2, b], [thick / 2, rest / 2, b], [0, rest / 2]], { steps: 3 }), { segs: 32 });
    const mesh = kit.solid(solid, kit.paint(p.tone ?? 'metal', { rough: 0.4, coat: 0.4 }), { crease: 0.6 });
    return { mesh, rest, least: 0.25 * thick, share: (x, y) => Math.sign(y) / 2 };
  },
  // a string or a wire: its ends are round
  tube(p, thick, kit) {
    const rest = 2 * thick;
    const half = Array.from({ length: 5 }, (_, i) => [(thick / 2) * Math.sin((i * Math.PI) / 8), -rest / 2 + (thick / 2) * (1 - Math.cos((i * Math.PI) / 8))]);
    const solid = turned([...half, ...half.map(([r, y]) => [r, -y]).reverse()], { segs: 20 });
    const mesh = kit.solid(solid, kit.paint(p.tone ?? 'paper', { rough: 0.6, coat: 0.1 }), { line: 'fine', crease: 1 });
    return { mesh, rest, least: 1.01 * thick, share: (x, y) => Math.sign(y) / 2 };
  },
  arrow(p, thick, kit) {
    const head = 2.4 * thick;
    const rest = 2 * head;
    const kind = ['push', 'move', 'current'].includes(p.kind) ? p.kind : 'push';
    const mesh = kit.solid(turned(arrowOutline(rest, thick / 2, 1.15 * thick, head), { segs: 40 }), kit.paint(p.tone ?? kind, { rough: 0.45, coat: 0.4 }), { crease: 0.5 });
    return { mesh, rest, least: 1.35 * head, share: (x, y) => (y > -head / 2 ? 0.5 : -0.5) };
  },
  // thick is how wide the spring is, not its wire
  spring(p, thick, kit) {
    const n = Math.max(2, Math.min(40, Math.round(p.n ?? 8)));
    const line = 0.12 * thick;
    const rest = line * 2.6 * (n + 2);
    const path = springLine((thick - line) / 2, (thick - line) / 2, rest, line, n);
    const sides = Math.max(5, Math.min(8, Math.floor(3000 / path.length)));
    const mesh = kit.solid(wire(path.map((q) => q.at), line / 2, { sides }), kit.paint(p.tone ?? 'metal', { rough: 0.3 }), { line: 'fine', crease: 1.4 });
    // a point goes with the piece of wire nearest to it
    const share = (x, y, z) => {
      let least = Infinity;
      let of = 0;
      for (const { at, share: s } of path) {
        const d = (at[0] - x) ** 2 + (at[1] - y) ** 2 + (at[2] - z) ** 2;
        if (d < least) [least, of] = [d, s];
      }
      return of - 0.5;
    };
    return { mesh, rest, least: line * (n + 2.6), share };
  },
};

// ---------- the way something runs ----------

// The line along which things flow in a part, in the part's own frame (a tube's: its parent's), from its first point to its
// last, or anticlockwise as seen from +z. `thick` on it is how thick the part is round that line. Null where nothing runs.
export function pathOf(p) {
  if (p.shape === 'tube' && p.path) return Object.assign(tubeLine(p), { thick: p.thick });
  if (p.shape === 'coil') {
    const { points, thick } = coilLine(p);
    return Object.assign(through(points.map((q) => new THREE.Vector3(...q))), { thick });
  }
  if (p.shape === 'ring') {
    const { from, to } = arcOf(p) ?? { from: 0, to: 2 * Math.PI };
    const r = (1 + (p.hole ?? 0.6)) / 4;
    const at = (u) => {
      const a = from + (to - from) * u;
      return new THREE.Vector3(p.size[0] * r * Math.cos(a), p.size[1] * r * Math.sin(a), 0);
    };
    return Object.assign(through(Array.from({ length: 97 }, (_, i) => at(i / 96))), { thick: p.size[2] });
  }
  if (p.shape === 'cylinder' && p.size) {
    const half = new THREE.Vector3(0, p.size[1] / 2, 0);
    return Object.assign(new THREE.LineCurve3(half.clone().negate(), half), { thick: Math.min(p.size[0], p.size[2]) });
  }
  return null;
}

// A curve through points that lie close to each other.
function through(points) {
  const curve = new THREE.Curve();
  curve.arcLengthDivisions = Math.min(2000, 2 * points.length);
  curve.getPoint = (u, into = new THREE.Vector3()) => {
    const f = Math.max(0, Math.min(1, u)) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(f));
    return into.lerpVectors(points[i], points[i + 1], f - i);
  };
  return curve;
}
