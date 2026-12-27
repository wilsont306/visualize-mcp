// The place a 3D model stands in: the light, the room that shines in its metal, the squared paper under it with its soft shadow,
// the paints, and the thin ink line round each part. In both looks, a light one and a dark one: a part keeps its colours, and the
// paper, the line and the light change with the look.
//
// The parts' builders (rig/parts.js) get the kit from here and nothing else:
//   kit.paint(tone or role, { metal, rough, coat, clear })  a paint, the same one each time it is asked for
//   kit.solid(geometry, paint, { line, crease })            a mesh with its ink line
//   kit.print(words, height, { color, facing })             letters, a flat sheet (rig/print.js)
//   kit.eye                                                 the side a model is first seen from: [round, up], in radians
//   kit.inkOn(tone or role)                                 which letters read on it, "dark" or "pale"
import { TONES, ROLES, ATOMS, SHEETS, ROOM } from '../palette.js';
import { creased, skin } from './solids.js';
import { printer } from './print.js';

// What a tone is made of, over what every paint has. metal and rough: 0 to 1; coat: a thin layer of gloss; clear: how much one
// sees of it, 1 for all.
const PLAIN = { metal: 0, rough: 0.45, coat: 0.35, clear: 1 };
const METAL = { metal: 0.62, rough: 0.34, coat: 0 };
const MADE = {
  metal: METAL,
  copper: METAL,
  brass: METAL,
  cellPlus: METAL,
  ink: { rough: 0.4, coat: 0.45 },
  wood: { rough: 0.7, coat: 0.1 },
  skin: { rough: 0.62, coat: 0.05 },
  paper: { rough: 0.7, coat: 0.05 },
  glass: { rough: 0.08, coat: 1, clear: 0.32 },
};
const ATOM = { rough: 0.32, coat: 0.7 };

// The colour of a tone, of a role, or of an atom ("atom:Br").
function colourOf(name) {
  if (name.startsWith('atom:')) return ATOMS[name.slice(5)] ?? ATOMS.other;
  return ROLES[name] ?? TONES[name] ?? TONES.metal;
}

const LINES = { line: 1.25, fine: 0.8 }; // how wide the ink line is, in pixels: round a part, and round what is small or thin
const LEVELS = 20; // a part that fades does it in so many steps, each a paint of its own that is kept

// The line round a part: its skin blown up by some pixels, whatever its distance, of which only the far side is drawn. So it shows
// past the part all round and nowhere else.
const LINE_POINTS = `
uniform float wide;
uniform vec2 size;
void main() {
  vec4 at = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec4 way = projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0);
  at.xy += normalize(way.xy + 1e-6) * wide * 2.0 / size * at.w;
  at.z += 0.0006 * at.w; // a little behind the part itself
  gl_Position = at;
}`;
const LINE_COLOUR = `
uniform vec3 color;
uniform float opacity;
void main() {
  gl_FragColor = vec4(color, opacity);
  #include <colorspace_fragment>
}`;
// The squares of the paper: lines a pixel wide at any distance, that fade out away from the model.
const PAPER_POINTS = `
varying vec3 at;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  at = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const PAPER_COLOUR = `
varying vec3 at;
uniform float square, far, strong;
uniform vec3 color, middle;
void main() {
  vec2 q = (at.xz - middle.xz) / square;
  vec2 off = abs(fract(q - 0.5) - 0.5) / fwidth(q);
  float line = 1.0 - min(min(off.x, off.y) / 1.1, 1.0);
  gl_FragColor = vec4(color, line * strong * smoothstep(far, far * 0.25, length(at.xz - middle.xz)));
  #include <colorspace_fragment>
}`;

// The room, only ever seen as it shines in what is glossy.
function room() {
  const scene = new THREE.Scene();
  const wall = ([colour, bright], size, at) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(bright), side: THREE.DoubleSide }));
    mesh.position.set(...at);
    scene.add(mesh);
  };
  wall(ROOM.walls, [20, 12, 20], [0, 4, 0]);
  wall(ROOM.floor, [20, 0.1, 20], [0, -1.9, 0]);
  wall(ROOM.above, [7, 0.1, 7], [-2, 9.8, 1]);
  wall(ROOM.left, [0.1, 5, 8], [-9.8, 4, 2]);
  wall(ROOM.warm, [6, 4, 0.1], [6, 4, 9.8]);
  return scene;
}

// eye: the side it is first seen from, how far round and how far from above: what is printed on round parts stands there.
export function studio(renderer, eye) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false; // it is drawn anew only when a part has moved (moved)
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  let shining = null;
  function shine() {
    shining?.dispose();
    const maker = new THREE.PMREMGenerator(renderer);
    const walls = room();
    shining = maker.fromScene(walls, 0.03);
    scene.environment = shining.texture;
    maker.dispose();
    walls.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }

  // ---- The light: from all round, the sun from above at the left, which casts the shadow, and one from behind
  const around = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  Object.assign(sun.shadow, { radius: 7, blurSamples: 16, bias: -0.0004 });
  const behind = new THREE.DirectionalLight();
  scene.add(around, sun, sun.target, behind, behind.target);

  // ---- The paper: the squares, and over them the shadow. From below one sees through it.
  const flat = new THREE.PlaneGeometry(1, 1);
  const squares = new THREE.Mesh(flat, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: PAPER_POINTS, fragmentShader: PAPER_COLOUR,
    uniforms: { square: { value: 1 }, far: { value: 1 }, strong: { value: 1 }, color: { value: new THREE.Color() }, middle: { value: new THREE.Vector3() } },
  }));
  const shaded = new THREE.Mesh(flat, new THREE.ShadowMaterial({ depthWrite: false }));
  shaded.receiveShadow = true;
  squares.renderOrder = -2;
  shaded.renderOrder = -1;
  for (const sheet of [squares, shaded]) sheet.rotation.x = -Math.PI / 2;
  scene.add(squares, shaded);

  // Puts the paper and the light where the model is: its middle, how far it reaches from there, and how high the paper lies.
  function stand({ middle, reach, floor }) {
    for (const sheet of [squares, shaded]) {
      sheet.position.set(middle.x, floor, middle.z);
      sheet.scale.setScalar(reach * 10);
    }
    squares.material.uniforms.square.value = reach / 9;
    squares.material.uniforms.far.value = reach * 3.4;
    squares.material.uniforms.middle.value.copy(middle);
    sun.target.position.copy(middle);
    sun.position.set(-5, 11, 7).multiplyScalar(reach / 6).add(middle);
    sun.shadow.normalBias = 0.005 * reach;
    const wide = 1.4 * reach;
    Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 0.02 * reach, far: 5 * reach });
    sun.shadow.camera.updateProjectionMatrix();
    behind.target.position.copy(middle);
    behind.position.set(6, 3, -7).multiplyScalar(reach / 6).add(middle);
  }

  // ---- The paints and the line. A paint that is half there is a copy of it, kept for the next time.
  const size = { value: new THREE.Vector2(1, 1) };
  const ink = { value: new THREE.Color() };
  const lines = Object.fromEntries(Object.entries(LINES).map(([name, wide]) => [name, new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: LINE_POINTS, fragmentShader: LINE_COLOUR,
    uniforms: { wide: { value: wide }, size, color: ink, opacity: { value: 1 } },
  })]));
  const paints = new Map();
  function paint(name, how = {}) {
    const { metal, rough, coat, clear } = { ...PLAIN, ...(name.startsWith('atom:') ? ATOM : MADE[name]), ...how };
    const key = [name, metal, rough, coat, clear].join(' ');
    if (!paints.has(key)) {
      paints.set(key, new THREE.MeshPhysicalMaterial({
        color: colourOf(name), metalness: metal, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.35, envMapIntensity: metal ? 1 : 0.55,
        ...(clear < 1 ? { transparent: true, opacity: clear, depthWrite: false } : {}),
      }));
    }
    return paints.get(key);
  }
  // Which letters read on a colour: dark ones on a light part.
  function inkOn(name) {
    const { r, g, b } = new THREE.Color(colourOf(name)); // as light, not as it is written
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42 ? 'dark' : 'pale';
  }

  // A mesh with its ink line. line: "line", "fine" for what is small or thin, or null for none. crease: corners sharper than this
  // angle (in radians) are sharp; left out, a geometry of rig/solids.js keeps the normals it has, and any other gets 0.6.
  function solid(geometry, material, { line = 'line', crease } = {}) {
    const own = crease === undefined && geometry.userData.smooth;
    const mesh = new THREE.Mesh(own ? geometry : creased(geometry, crease ?? 0.6), material);
    const through = material.transparent; // glass: it casts no shadow, and its line is drawn after what is in it
    mesh.castShadow = !through;
    mesh.receiveShadow = !through;
    if (line) {
      const edge = new THREE.Mesh(skin(geometry), lines[line]);
      edge.userData.line = true;
      mesh.add(edge);
    }
    return mesh;
  }

  // How much of a part is there, from 0 to 1: it and its line fade together. One that is half there still hides its own far side and
  // its line there, so it is a pale shape with an edge and not a tangle, and everything that is whole shows through it. What one
  // sees through anyway, glass and what goes with it, stays as it is drawn, only paler.
  const faded = new Map();
  function half(material, level) {
    if (!faded.has(material)) faded.set(material, []);
    const kept = faded.get(material);
    if (!kept[level]) {
      const copy = material.clone();
      if (copy.uniforms) copy.uniforms = { ...material.uniforms, opacity: { value: level / LEVELS } };
      else copy.opacity = (material.opacity * level) / LEVELS;
      copy.transparent = true;
      kept[level] = copy;
    }
    return kept[level];
  }
  // dark: whether it still has its shadow.
  function fade(group, there, dark = there > 0.5) {
    const level = Math.round(there * LEVELS);
    group.visible = level > 0;
    const now = `${level} ${dark}`;
    if (group.userData.level === now) return;
    group.userData.level = now;
    group.traverse((o) => {
      if (!o.isMesh || o.userData.through) return;
      o.userData.whole ??= { material: o.material, order: o.renderOrder, casts: o.castShadow, takes: o.receiveShadow };
      const { material, order, casts, takes } = o.userData.whole;
      const all = level === LEVELS;
      o.material = all ? material : half(material, Math.max(1, level));
      if (o.userData.print) o.renderOrder = all ? order : 4;
      else if (!material.transparent) o.renderOrder = all ? order : 2 + Number(Boolean(o.userData.line));
      // With soft shadows whatever takes a shadow casts one too.
      o.castShadow = casts && dark;
      o.receiveShadow = takes && dark;
    });
  }

  // An arrow says something wherever it is: where a part is before it, it shows through, faintly.
  function through(group) {
    const seen = [];
    group.traverse((o) => o.isMesh && !o.userData.line && seen.push(o));
    for (const o of seen) {
      const material = Object.assign(o.material.clone(), { transparent: true, opacity: 0.45, depthWrite: false, depthFunc: THREE.GreaterDepth });
      const mesh = new THREE.Mesh(o.geometry, material);
      mesh.userData.through = true;
      mesh.renderOrder = 5;
      o.add(mesh);
    }
  }

  function look(dark) {
    const sheet = SHEETS[dark ? 'dark' : 'light'];
    ink.value.set(sheet.line);
    squares.material.uniforms.color.value.set(sheet.rule);
    squares.material.uniforms.strong.value = sheet.rules;
    shaded.material.color.set(sheet.shade);
    shaded.material.opacity = sheet.shadow;
    around.color.set(sheet.sky);
    around.groundColor.set(sheet.bounce);
    around.intensity = sheet.fill;
    sun.color.set(sheet.sun);
    sun.intensity = sheet.strong;
    behind.color.set(sheet.rim);
    behind.intensity = sheet.back;
    scene.environmentIntensity = sheet.shine;
  }

  // How fine the shadow is, in dots to a side: fewer on a slow device.
  function shadow(dots) {
    if (sun.shadow.mapSize.x === dots) return;
    sun.shadow.mapSize.set(dots, dots);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapPass?.dispose();
    sun.shadow.mapPass = null;
    sun.shadow.radius = (7 * dots) / 2048;
    sun.shadow.blurSamples = dots > 1024 ? 16 : 8;
    moved();
  }
  const moved = () => (renderer.shadowMap.needsUpdate = true);

  const { print, turnTo } = printer();
  // What takes a moment to make, before the first picture; and what a browser took with the drawing and does not give back by itself:
  // the room's shine, and the shadow.
  function renew() {
    shine();
    moved();
  }
  // Gives the graphics card back what it had. Shapes and paints that the parts share between models would hold on to this drawing
  // else. Should it be drawn again, all of it is made anew by itself.
  function free() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) for (const material of [o.material, o.userData.whole?.material]) material?.dispose();
    });
    for (const copies of faded.values()) for (const copy of copies) copy?.dispose();
    shining?.dispose();
    renderer.renderLists.dispose();
  }
  return { scene, kit: { paint, solid, print, inkOn, eye }, stand, look, fade, through, shadow, moved, turnTo, renew, free, lineAt: (w, h) => size.value.set(w, h) };
}
