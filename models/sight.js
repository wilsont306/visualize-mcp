// What one sees of a model from the front, to find where on a part its name can point. For models/bake.js.
import * as THREE from 'three';

const ACROSS = 110; // so many looks from left to right
const OPEN = 26; // as the page's camera (src/page/solid/stage.js)

/**
 * For each id: the place on it that lies deepest inside what shows of it, and how far that is from its edge: { id, at, room }. One that
 * does not show from the front is left out, and said.
 */
export function smallNames(pieces, view, ids) {
  if (!ids.length) return [];
  const meshes = pieces.map(({ id, index, place }) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(place, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return Object.assign(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { userData: { id } });
  });
  const camera = new THREE.PerspectiveCamera(OPEN, 1.6, 0.1, 400);
  const { yaw, pitch, dist, look } = view;
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(look);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  const down = Math.round(ACROSS / camera.aspect);
  const ray = new THREE.Raycaster();
  const seen = Array.from({ length: ACROSS * down }, (_, i) => {
    ray.setFromCamera(new THREE.Vector2((2 * ((i % ACROSS) + 0.5)) / ACROSS - 1, 1 - (2 * (Math.floor(i / ACROSS) + 0.5)) / down), camera);
    const [first] = ray.intersectObjects(meshes, false);
    return first && { id: first.object.userData.id, at: first.point };
  });
  return ids.flatMap((id) => {
    const cells = seen.flatMap((it, i) => (it?.id === id ? [i] : []));
    if (!cells.length) return console.warn(`${id} does not show from the front: it gets no name from near`), [];
    const other = seen.flatMap((it, i) => (it?.id === id ? [] : [[i % ACROSS, Math.floor(i / ACROSS)]]));
    const [best, room] = cells
      .map((i) => [i, Math.min(...other.map(([x, y]) => Math.hypot(x - (i % ACROSS), y - Math.floor(i / ACROSS))))])
      .reduce((a, b) => (b[1] > a[1] ? b : a));
    const wide = (2 * Math.tan((OPEN * Math.PI) / 360) * camera.aspect * camera.position.distanceTo(seen[best].at)) / ACROSS;
    return [{ id, at: seen[best].at, room: Number((room * wide).toFixed(2)) }];
  });
}
