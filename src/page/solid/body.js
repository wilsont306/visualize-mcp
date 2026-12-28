// A ready-made picture's 3D model as things to draw: its parts with their paints and their ink line, moved to any time between two
// steps, and lit where a step is about them. It stands in the studio that the 3D models of a lesson stand in (rig/studio.js).
// THREE is the page's inlined three.js.
import { SHEETS, SOLID } from '../palette.js';
import { moved, shows } from './unpack.js';

const HOW = 0.6; // so far a part that a step is about goes over to its lit colour, where its paint doesn't say otherwise: water has to stay blue, and steam white
const COLOUR = `
uniform vec3 color;
void main() {
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;
// The ink line: the part blown up by some pixels, of which only the far side is drawn. ink: whether a point belongs to the outside, for
// a hollow thing has a line round it and none inside.
const ROUND = `
attribute float ink;
uniform float wide;
uniform vec2 size;
void main() {
  vec4 eye = modelViewMatrix * vec4(position, 1.0);
  eye.xyz *= 1.0022;
  vec4 at = projectionMatrix * eye;
  vec2 way = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy;
  at.xy += normalize(way + 1e-6) * wide * 2.0 / size * at.w;
  gl_Position = ink > 0.5 ? at : vec4(0.0, 0.0, 2.0, 1.0);
}`;
// A line of an even width from one point to the next.
const ALONG = `
attribute vec3 from, to;
uniform float wide, lift;
uniform vec2 size;
void main() {
  vec4 p = modelViewMatrix * vec4(from, 1.0);
  vec4 q = modelViewMatrix * vec4(to, 1.0);
  p.xyz *= 1.0 - lift;
  q.xyz *= 1.0 - lift;
  p = projectionMatrix * p;
  q = projectionMatrix * q;
  vec2 way = (q.xy / q.w - p.xy / p.w) * size;
  float far = length(way);
  way = far > 1e-4 ? way / far : vec2(1.0, 0.0);
  vec4 at = position.x < 0.5 ? p : q;
  at.xy += (vec2(-way.y, way.x) * position.y + way * (position.x - 0.5) * 0.7) * wide / size * at.w;
  gl_Position = at;
}`;
const STRIP = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0];

/** model: what unpack() gave. Gives { group, pose(t), light(share), look(dark), lineAt(w, h), hit(ray), points, free() }. */
export function bodyOf(model) {
  const group = new THREE.Group();
  const size = { value: new THREE.Vector2(1, 1) };
  const ink = { value: new THREE.Color() };
  const litTo = { value: new THREE.Color(SOLID.lit) };
  const paints = new Map();
  const inks = new Map();
  const gone = []; // what is given back at the end

  // One paint for all that look alike and are lit together.
  function paintOf({ id, copy, paint, tints, over = false }) {
    const key = JSON.stringify([id, copy, paint, tints.length, over]);
    if (paints.has(key)) return paints.get(key).material;
    const { color = SOLID.bare, rough, coat = 0, metal = 0, shine, glow = 0, both } = paint;
    const material = new THREE.MeshPhysicalMaterial({
      color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.4, envMapIntensity: shine,
      vertexColors: tints.length > 0, emissive: glow ? color : SOLID.off, emissiveIntensity: glow, side: both ? THREE.DoubleSide : THREE.FrontSide,
      depthTest: !over, transparent: over, // over: it shows through what stands before it, as dashes do in a book
    });
    // Two colours at a point: the second one from where the mouth of a pipe begins, with a sharp edge at any size. And over all of it, as far
    // as a step is about the part, the colour that says so.
    const lit = { value: 0 };
    const deep = tints.length > 1;
    material.customProgramCacheKey = () => `solid ${deep}`;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { lit, litTo });
      if (deep) shader.vertexShader = `attribute vec3 deep;\nattribute float fin;\nvarying vec3 vDeep;\nvarying float vFin;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeep = deep;\nvFin = fin;');
      const mouth = deep ? 'float edge = max(fwidth(vFin), 1e-5);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vDeep, smoothstep(-edge, edge, vFin));\n' : '';
      shader.fragmentShader = `${deep ? 'varying vec3 vDeep;\nvarying float vFin;\n' : ''}uniform float lit;\nuniform vec3 litTo;\n${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>\n${mouth}diffuseColor.rgb = mix(diffuseColor.rgb, litTo, lit);`);
    };
    paints.set(key, { id, copy, material, plain: new THREE.Color(color), glow, lit, most: paint.lit ?? HOW });
    gone.push(material);
    return material;
  }
  function inkOf(shader, wide, more = {}, color = ink) {
    const key = JSON.stringify([shader === ROUND, wide, more, color === ink || color]);
    if (!inks.has(key)) {
      const material = new THREE.ShaderMaterial({
        side: shader === ROUND ? THREE.BackSide : THREE.DoubleSide, vertexShader: shader, fragmentShader: COLOUR,
        uniforms: { wide: { value: wide }, size, color: color === ink ? ink : { value: new THREE.Color(color) }, ...Object.fromEntries(Object.entries(more).map(([name, value]) => [name, { value }])) },
      });
      inks.set(key, material);
      gone.push(material);
    }
    return inks.get(key);
  }

  const list = (numbers, k) => new THREE.BufferAttribute(numbers, k);
  const solids = model.pieces.map((piece) => {
    const g = new THREE.BufferGeometry();
    const position = list(piece.ways.length ? piece.base.slice() : piece.base, 3);
    g.setAttribute('position', position);
    g.setAttribute('normal', list(piece.ways.length ? piece.normal.slice() : piece.normal, 3));
    g.setIndex(list(piece.index, 1));
    if (piece.tints[0]) g.setAttribute('color', list(piece.tints[0], 3));
    if (piece.tints[1]) g.setAttribute('deep', list(piece.tints[1], 3));
    if (piece.ones.fin) g.setAttribute('fin', list(piece.ones.fin, 1));
    const mesh = new THREE.Mesh(g, paintOf(piece));
    mesh.castShadow = !piece.pale;
    mesh.receiveShadow = !piece.bare; // what takes no shadow throws none either: a line of sound, an arrow
    mesh.userData.id = piece.id;
    if (piece.over) mesh.renderOrder = 2;
    if (piece.line) {
      g.setAttribute('ink', list(piece.ones.ink ?? new Float32Array(piece.points).fill(1), 1));
      const edge = new THREE.Mesh(g, inkOf(ROUND, piece.line));
      edge.raycast = () => {};
      edge.frustumCulled = false;
      mesh.add(edge);
    }
    mesh.frustumCulled = false;
    group.add(mesh);
    gone.push(g);
    return { piece, mesh, rest: null };
  });
  const strip = list(new Float32Array(STRIP), 3);
  const lines = model.lines.map((line) => {
    const count = line.runs.reduce((sum, run) => sum + run - 1, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', strip);
    const ends = new THREE.InstancedInterleavedBuffer(new Float32Array(6 * count), 6, 1);
    g.setAttribute('from', new THREE.InterleavedBufferAttribute(ends, 3, 0));
    g.setAttribute('to', new THREE.InterleavedBufferAttribute(ends, 3, 3));
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, inkOf(ALONG, line.wide, { lift: line.lift }, line.color ?? ink));
    mesh.raycast = () => {};
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    gone.push(g);
    const lay = (places) => {
      let [at, out] = [0, 0];
      for (const run of line.runs) {
        for (let i = 0; i < run - 1; i++, out += 6) ends.array.set(places.subarray(3 * (at + i), 3 * (at + i) + 6), out);
        at += run;
      }
      ends.needsUpdate = true;
    };
    lay(line.base);
    return { line, mesh, lay };
  });

  // How the light falls on what moves: as it does at rest, turned by as much as the shape itself has turned since.
  function turned(it, t) {
    const { piece, mesh: { geometry: g } } = it;
    const { position, normal } = g.attributes;
    const flat = (places) => {
      position.array.set(places);
      g.computeVertexNormals();
      return normal.array.slice();
    };
    it.rest ??= flat(piece.base);
    moved(piece, t, position.array);
    position.needsUpdate = true;
    g.computeVertexNormals();
    const n = normal.array;
    for (let i = 0; i < n.length; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => piece.normal[i + k] + n[i + k] - it.rest[i + k]);
      const far = Math.hypot(x, y, z) || 1;
      n[i] = x / far;
      n[i + 1] = y / far;
      n[i + 2] = z / far;
    }
    g.boundingSphere = null;
  }

  let now = null;
  return {
    group,
    /** t: a share of the way through all steps. */
    pose(t) {
      if (t === now) return false;
      now = t;
      for (const it of solids) {
        it.mesh.visible = shows(it.piece, t);
        if (it.mesh.visible && it.piece.ways.length) turned(it, t);
      }
      for (const { line, mesh, lay } of lines) {
        mesh.visible = shows(line, t);
        if (mesh.visible && line.ways.length) lay(moved(line, t));
      }
      return true;
    },
    /** Takes each part so far over to the colour of what happens now: share(id, copy), from 0 to 1. copy: which one of a row, where it matters. */
    light(share) {
      for (const { id, copy, material, plain, glow, lit, most } of paints.values()) {
        lit.value = share(id, copy) * most;
        if (glow) material.emissive.copy(plain).lerp(litTo.value, lit.value);
      }
    },
    /** Whether a part is not to be seen now, for its time hasn't come or is over. A room has no body of its own, and is always there. */
    away(id) {
      const own = solids.filter(({ piece }) => piece.id === id);
      return own.length > 0 && own.every(({ mesh }) => !mesh.visible);
    },
    look: (dark) => ink.value.set(SHEETS[dark ? 'dark' : 'light'].line),
    lineAt: (w, h) => size.value.set(w, h),
    /** What a ray meets first of the parts whose id counts: { id, at, far }, or null. */
    hit(ray, counts = () => true) {
      const [first] = ray.intersectObjects(solids.filter(({ mesh }) => mesh.visible && counts(mesh.userData.id)).map(({ mesh }) => mesh), false);
      return first ? { id: first.object.userData.id, at: first.point, far: first.distance } : null;
    },
    /** Some of its points at rest, enough to tell how far it reaches. */
    points: model.pieces.flatMap(({ base }) => {
      const out = [];
      for (let i = 0; i < base.length; i += 3 * 7) out.push(new THREE.Vector3(base[i], base[i + 1], base[i + 2]));
      return out;
    }),
    /** How far the parts of an id reach from their middle, at rest: a sphere. */
    around(id) {
      const box = new THREE.Box3();
      for (const { piece } of solids) if (piece.id === id) box.union(new THREE.Box3().setFromArray(piece.base));
      return box.isEmpty() ? null : box.getBoundingSphere(new THREE.Sphere());
    },
    /** Places all over a part as it stands now, about so far from one to the next: each(place), always the same vector. */
    places(id, far, each) {
      const [a, b, c, at] = Array.from({ length: 4 }, () => new THREE.Vector3());
      for (const { piece: { id: own, index }, mesh } of solids) {
        if (own !== id || !mesh.visible) continue;
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < index.length; i += 3) {
          [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index[i + k]));
          // A large face has as many of them as smaller ones in its place would.
          const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / far));
          for (let j = 1 / 3; j < n; j++) {
            for (let k = 1 / 3; j + k < n; k++) each(at.set(0, 0, 0).addScaledVector(a, 1 - (j + k) / n).addScaledVector(b, j / n).addScaledVector(c, k / n));
          }
        }
      }
    },
    free: () => gone.forEach((it) => it.dispose()),
  };
}
