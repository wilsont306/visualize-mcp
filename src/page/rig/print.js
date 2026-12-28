// Letters printed on a part of a 3D model: a flat sheet that lies just over it, with the words in the page's own font. The same
// words in the same ink are drawn once, however many parts carry them.
import { PRINT } from '../palette.js';

const HIGH = 160; // how fine the letters are drawn: this many dots to their height, enough for the largest on a sharp screen
const PAD = 12;
const SHEET = [[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]]; // the corners of a sheet, the lower left first

// Gives print(words, height, { color, facing }) and turnTo(camera). color: "pale", the colour from PRINT that a dark part wants, or "dark",
// or a colour of the palette. facing: how far from the middle of its part the sheet stands, for a ball: it is then always on the
// side one looks from, and turned to who looks (turnTo).
export function printer() {
  const sheets = new Map(); // "ink words" -> { material, wide }
  const turned = []; // the ones that face who looks
  const plane = new THREE.PlaneGeometry(1, 1);

  function sheet(words, ink) {
    const key = `${ink} ${words}`;
    if (sheets.has(key)) return sheets.get(key);
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d');
    const font = `700 ${HIGH}px ${getComputedStyle(document.body).fontFamily}`;
    g.font = font;
    canvas.width = Math.ceil(g.measureText(words).width) + 2 * PAD;
    canvas.height = HIGH * 1.3;
    g.font = font; // a canvas forgets it as its size changes
    g.fillStyle = ink;
    g.textBaseline = 'middle';
    g.fillText(words, PAD, canvas.height * 0.52);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8; // sharp where one looks at it from the side
    // In front of the part it lies on, by a hair, so that the two don't fight for the same place.
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
    const made = { material, wide: canvas.width / HIGH, high: canvas.height / HIGH };
    sheets.set(key, made);
    return made;
  }

  function print(words, height, { color = 'dark', facing = 0 } = {}) {
    const { material, wide, high } = sheet(words, PRINT[color] ?? color);
    const mesh = new THREE.Mesh(plane, material);
    mesh.scale.set(height * wide, height * high, 1);
    mesh.renderOrder = 1;
    mesh.userData.print = true;
    mesh.userData.corners = [SHEET];
    if (facing) turned.push({ mesh, facing });
    return mesh;
  }

  // Turns the letters that face who looks to the eye, and not only the way the camera looks: a ball at the edge of the picture is
  // seen from its side, and a sheet that did not turn with that would dip into it there. So each lies flat against the point of its
  // ball that is nearest to the eye, and stands upright in the picture. The model's places have to be worked out first
  // (updateMatrixWorld).
  const [eye, middle, above] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [right, up, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [spin, own] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const sides = new THREE.Matrix4();
  function turnTo(camera) {
    camera.getWorldPosition(eye);
    above.setFromMatrixColumn(camera.matrixWorld, 1);
    for (const { mesh, facing } of turned) {
      if (!mesh.parent) continue;
      mesh.parent.getWorldQuaternion(own).invert();
      mesh.parent.getWorldPosition(middle);
      way.copy(eye).sub(middle).normalize();
      right.crossVectors(above, way).normalize();
      up.crossVectors(way, right);
      spin.setFromRotationMatrix(sides.makeBasis(right, up, way));
      mesh.position.copy(way).multiplyScalar(facing).applyQuaternion(own);
      mesh.quaternion.copy(own).multiply(spin);
    }
  }

  return { print, turnTo };
}
