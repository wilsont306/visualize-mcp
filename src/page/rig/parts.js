// The parts of a 3D model: a builder for each shape. Each fills its box, size [x, y, z], centred on 0. They take paints, meshes and
// letters from the kit (rig/studio.js) and their geometry from rig/solids.js.
import { roundedBox, rod, ball, sweep, line, sector, lathe, placed } from './solids.js';

const tone = (p) => p.tone ?? 'metal';

const BUILD = {
  box: (p, kit) => kit.solid(roundedBox(...p.size), kit.paint(tone(p))),
  cylinder: (p, kit) => kit.solid(placed(rod(p.size[0] / 2, p.size[1]), { scale: [1, 1, p.size[2] / p.size[0]] }), kit.paint(tone(p))),
  sphere: (p, kit) => kit.solid(placed(ball(0.5), { scale: p.size }), kit.paint(tone(p), { rough: 0.32, coat: 0.7 })),
};

export function buildPart(p, kit) {
  const group = new THREE.Group();
  if (p.shape === 'tube') group.add(kit.solid(sweep(pathOf(p), p.thick / 2), kit.paint(tone(p)), { line: 'fine' }));
  else if (p.shape === 'ring') group.add(kit.solid(sector((p.size[0] / 2) * (p.hole ?? 0.6), p.size[0] / 2, ...(p.arc ?? [0, 360]), p.size[2]), kit.paint(tone(p))));
  else if (p.shape === 'atom') {
    const role = `atom:${p.kind}`;
    group.add(kit.solid(placed(ball(0.5), { scale: p.size }), kit.paint(role)));
    group.add(kit.print(p.kind, p.size[1] * 0.44, { color: kit.inkOn(role), facing: p.size[1] * 0.58 }));
  } else group.add((BUILD[p.shape] ?? BUILD.box)(p, kit));
  if (p.print) {
    const letters = kit.print(p.print, Math.min(p.size[0], p.size[1]) * 0.6, { color: kit.inkOn(tone(p)) });
    letters.position.z = p.size[2] / 2;
    group.add(letters);
  }
  return group;
}

// The line something runs along in a part, or null.
export function pathOf(p) {
  if (p.shape === 'tube') return line(p.path);
  if (p.shape !== 'ring') return null;
  const [from, to] = p.arc ?? [0, 360];
  const far = (p.size[0] / 4) * (1 + (p.hole ?? 0.6));
  const points = Array.from({ length: 33 }, (_, k) => ((from + ((to - from) * k) / 32) * Math.PI) / 180).map((a) => [far * Math.cos(a), far * Math.sin(a), 0]);
  return to - from >= 360 ? line(points.slice(0, -1), { closed: true }) : line(points);
}

// A part between two others: set(a, b) lays it from the one point to the other, in its group's parent's own space.
const UP = new THREE.Vector3(0, 1, 0);
export function buildLink(p, kit) {
  const group = new THREE.Group();
  const r = p.thick / 2;
  const paint = kit.paint(p.shape === 'arrow' ? (p.kind ?? 'push') : tone(p));
  const shaft = kit.solid(rod(r, 1, 0.01), paint, { line: 'fine' });
  group.add(shaft);
  const long = 4 * r;
  const head = p.shape === 'arrow' ? kit.solid(lathe([[0, 0], [2.3 * r, 0], [2.4 * r, 0.12 * r], [0.12 * r, long], [0, long]], { crease: 0.5 }), paint) : null;
  if (head) group.add(head);
  const way = new THREE.Vector3();
  return {
    group,
    set(a, b, visible = true) {
      way.copy(b).sub(a);
      const far = Math.max(1e-6, way.length());
      group.visible = visible;
      group.position.copy(a);
      group.quaternion.setFromUnitVectors(UP, way.normalize());
      const top = head ? Math.min(long, far * 0.6) : 0;
      shaft.scale.y = far - top;
      shaft.position.y = (far - top) / 2;
      if (!head) return;
      head.scale.y = top / long;
      head.position.y = far - top;
    },
  };
}
