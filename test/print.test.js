// Letters on the parts of a 3D model (src/page/rig/print.js, plain.js, electric.js): none dips into what it is printed on. A ball's
// letter is a flat sheet that turns with who looks, whatever part of the picture the ball is in; the others lie on their part for good.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE; // as on the page
globalThis.getComputedStyle = () => ({ fontFamily: 'sans-serif' });
const pen = { measureText: (words) => ({ width: 105 * words.length }), fillText() {} }; // about as wide as the page's own letters
globalThis.document = { body: null, createElement: () => ({ getContext: () => pen }) };
const { printer } = await import('../src/page/rig/print.js');
const { buildPart } = await import('../src/page/rig/parts.js');

const { print, turnTo } = printer();
const kit = { eye: [0.5, 0.4], paint: () => new THREE.MeshBasicMaterial(), solid: (geometry, material) => new THREE.Mesh(geometry, material), print, inkOn: () => 'dark' };
const vector = (...at) => new THREE.Vector3(...at);
const cornersOf = (sheet) => [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => sheet.localToWorld(vector(x, y, 0)));

test('the letter of a ball never dips into it, stands upright, and is on the side one looks from: at the middle and at the edge of the picture, however large it is and however it is turned', () => {
  const scene = new THREE.Scene();
  const balls = ['C', 'Br'].flatMap((kind) => [0.2, 1, 3].map((size) => {
    const group = buildPart({ id: 'ball', shape: 'atom', kind, size: [size, size, size] }, kit);
    group.rotation.set(0.7, 2.1, -1.2); // what it is part of has turned
    scene.add(group);
    let sheet = null;
    group.traverse((o) => o.userData.print && (sheet = o));
    return { group, sheet, r: size / 2 };
  }));
  for (const open of [26, 70]) for (const aspect of [0.7, 1.2, 3.1]) for (const [round, up] of [[0.5, 0.3], [-2.4, 1.3], [0, -0.8]]) {
    const camera = new THREE.PerspectiveCamera(open, aspect, 0.1, 1000);
    camera.position.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(14);
    camera.lookAt(0.4, -0.2, 0.3);
    camera.updateMatrixWorld(true);
    for (const [x, y] of [[0, 0], [0.95, 0], [-0.95, 0], [0, 0.95], [0.95, 0.95], [-0.95, -0.95]]) for (const { group, sheet, r } of balls) {
      // So far to the right and so far up in the picture, 14 from the eye.
      group.position.copy(vector(x, y, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(14).add(camera.position));
      scene.updateMatrixWorld(true);
      turnTo(camera);
      scene.updateMatrixWorld(true);
      const what = `a ball of ${2 * r} at ${x}, ${y} of a picture ${aspect} wide, seen ${open} degrees wide`;
      const corners = cornersOf(sheet);
      // The point of the whole sheet nearest to the middle of the ball: on a plane it is where a line at right angles to it meets it.
      const plane = new THREE.Plane().setFromCoplanarPoints(...corners.slice(0, 3));
      const off = Math.abs(plane.distanceToPoint(group.position));
      assert.ok(off > 1.01 * r && off < 1.2 * r, `${what}: its sheet is ${off / r} of the way out`);
      const [low, high, left, right] = [[0, -0.5], [0, 0.5], [-0.5, 0], [0.5, 0]].map((at) => sheet.localToWorld(vector(...at, 0)).project(camera));
      assert.ok(Math.abs(high.x - low.x) * aspect < 0.02 * (high.y - low.y), `${what}: it stands upright`);
      assert.ok(right.x > left.x, `${what}: and is not seen from behind`);
      // Whole before the ball: nothing of that is nearer to the eye than the sheet, on any line of sight through it.
      const ball = new THREE.Sphere(group.position, r);
      for (const p of [...corners, plane.projectPoint(group.position, vector())]) {
        const ray = new THREE.Ray(camera.position, p.clone().sub(camera.position).normalize());
        const meets = ray.intersectSphere(ball, vector());
        assert.ok(!meets || meets.distanceTo(camera.position) > p.distanceTo(camera.position), `${what}: the ball is behind it`);
      }
    }
  }
});

// How far out a point is, where 1 is on the skin of the part: of its round side, or of its ball.
const round = ([x, y, z]) => (p) => Math.max(Math.hypot((2 * p.x) / x, (2 * p.z) / z), (2 * Math.abs(p.y)) / y);
const ball = ([x, y, z]) => (p) => Math.hypot((2 * p.x) / x, (2 * p.y) / y, (2 * p.z) / z);
const bent = ([x, y, z]) => (p) => Math.max(Math.hypot((2 * p.x) / x, (2 * p.y) / y), (2 * Math.abs(p.z)) / z);
const flat = ([, , z]) => (p) => (2 * Math.abs(p.z)) / z;
test('what is printed on a part lies over its skin all through, between its points as well', () => {
  const parts = [
    ...[[1, 1, 1], [0.2, 3, 0.2], [3, 1, 2]].flatMap((size) => ['A', 'IRON'].flatMap((words) => [['cylinder', round], ['sphere', ball], ['battery', round], ['box', flat]].map(([shape, out]) => ({ shape, size, print: words, out: out(size) })))),
    ...[[163, 197], [-17, 17], [20, 160], [180, 360]].flatMap((arc) => [undefined, 'N', 'S'].map((kind) => ({ shape: 'magnet', kind, size: [4, 4, 1.5], arc, hole: 0.6, out: bent([4, 4, 1.5]) }))),
  ];
  for (const { out, ...part } of parts) {
    const group = buildPart({ id: 'part', ...part }, kit);
    let looked = 0;
    group.traverse((o) => {
      if (!o.userData.print) return;
      const { position } = o.geometry.attributes;
      const { array } = o.geometry.index;
      for (let i = 0; i < array.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => vector().fromBufferAttribute(position, array[i + k]));
        for (const p of [a, a.clone().add(b).divideScalar(2), b.clone().add(c).divideScalar(2), c.clone().add(a).divideScalar(2), a.clone().add(b).add(c).divideScalar(3)]) {
          looked += 1;
          assert.ok(out(p) > 1, `${part.shape} ${part.size}, ${part.print ?? part.kind}: a point of the letters at ${out(p)} of the way out`);
        }
      }
    });
    assert.ok(looked > 0, part.shape);
  }
});
