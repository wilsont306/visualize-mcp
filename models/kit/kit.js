// The new look for the 3D models in a lesson: smooth solids in soft light, a thin ink line round each, letters printed on the
// parts, names beside them, arrows for what pushes and what flows. Takes the place of the rig's own canvas and follows its time.
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { THREE };
export const INK = '#1d2433';
export const C = { red: '#e4695a', blue: '#5f8ce8', copper: '#dd8d55', brass: '#e8b956', steel: '#ccd4e0', graphite: '#4b5468', green: '#4fae8a', violet: '#a596ea', yellow: '#f6c945', cream: '#f6ecd4', wood: '#ead7b4', white: '#fbfbf9', navy: '#38435f', brown: '#a9623c' };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hullMat = (px, color) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { px: { value: px }, size: { value: new THREE.Vector2(1, 1) }, color: { value: new THREE.Color(color) } },
  vertexShader: 'uniform float px; uniform vec2 size; void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); vec3 n = normalize(normalMatrix * normal); vec2 d = normalize((projectionMatrix * vec4(n,0.)).xy + 1e-6); p.xy += d * px * 2. / size * p.w; p.z += 0.0006 * p.w; gl_Position = p; }',
  fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.);\n#include <colorspace_fragment>\n }' });
export const LINE = hullMat(1.25, INK), FINE = hullMat(0.8, INK);
export const mats = [LINE, FINE];
const cache = new Map();
export function paint(color, { metal = 0, rough = 0.5, coat = 0.25 } = {}) {
  const key = `${color} ${metal} ${rough} ${coat}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshPhysicalMaterial({ color, metalness: metal, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.35, envMapIntensity: metal ? 1 : 0.55 }));
  return cache.get(key);
}
export const metal = (color) => paint(color, { metal: 0.62, rough: 0.34, coat: 0 });
export function solid(geo, mat, { line = LINE, crease = 0.6, cast = true } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g = toCreasedNormals(g, crease);
  const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true;
  if (line) { const h = geo.clone(); for (const a of Object.keys(h.attributes)) if (a !== 'position') h.deleteAttribute(a); const one = mergeVertices(h, 1e-3); one.computeVertexNormals(); m.add(new THREE.Mesh(one, line)); }
  return m;
}
export const box = (w, h, d, mat, r = 0.08, o) => solid(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, { crease: 1, ...o });
// a rod with its ends rounded off a little, along y
export function rod(r, len, mat, o, b = Math.min(0.06, r / 2)) {
  const p = [V(0, -len / 2, 0)]; for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push(V(r - b + b * Math.sin(a), -len / 2 + b - b * Math.cos(a), 0)); } for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push(V(r - b + b * Math.cos(a), len / 2 - b + b * Math.sin(a), 0)); } p.push(V(0, len / 2, 0));
  return solid(new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(Math.max(q.x, 1e-4), q.y)), 48), mat, { crease: 0.9, ...o });
}
export const ball = (r, mat, o) => solid(new THREE.SphereGeometry(r, 64, 40), mat, { crease: 3, ...o });
export const tube = (points, r, mat, { closed = false, n = 160, line = FINE } = {}) => solid(new THREE.TubeGeometry(points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points, closed, 'centripetal'), n, r, 14, closed), mat, { line, crease: 3 });
export function sector(r0, r1, a0, a1, depth, mat, bevel = 0.06, o) {
  const s = new THREE.Shape(); s.absarc(0, 0, r1 - bevel, a0 + bevel / r1, a1 - bevel / r1, false); s.absarc(0, 0, r0 + bevel, a1 - bevel / r0, a0 + bevel / r0, true); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 40 }); g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return solid(g, mat, { crease: 0.5, ...o });
}
// letters printed on a part: a flat sheet just over it
export function print(text, h, { color = INK, weight = 700, font = 'Figtree, Inter, sans-serif', always = false } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), px = 160; const f = `${weight} ${px}px ${font}`; x.font = f; const w = Math.ceil(x.measureText(text).width) + 24; c.width = w; c.height = px * 1.3; x.font = f; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, 12, c.height * 0.52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (always) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthWrite: false, toneMapped: false })); s.scale.set((h * 1.3 * w) / (px * 1.3), h * 1.3, 1); return s; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry((h * w) / px, h * 1.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false })); return m;
}
// a thick arrow from a to b
export function arrow(a, b, mat, { r = 0.13, head = 0.32, long = 0.55, line = LINE } = {}) {
  const len = a.distanceTo(b), p = [[1e-4, 0], [r * 0.7, 0], [r, r * 0.3], [r, len - long], [head * 0.94, len - long], [head, len - long + 0.05], [0.03, len - 0.02], [1e-4, len]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = solid(new THREE.LatheGeometry(p, 40), mat, { crease: 0.5, line }); const g = new THREE.Group(); g.add(m); g.position.copy(a); g.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return g;
}
function room() { // what shines in the metal: a pale room with a window and a dark floor
  const s = new THREE.Scene(); const add = (w, h, d, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  add(20, 12, 20, 0, 4, 0, '#c9d2e4', 0.75); add(20, 0.1, 20, 0, -1.9, 0, '#8b8f9c', 0.6); add(7, 0.1, 7, -2, 9.8, 1, '#ffffff', 6); add(0.1, 5, 8, -9.8, 4, 2, '#ffffff', 3.2); add(6, 4, 0.1, 6, 4, 9.8, '#fff3df', 2.2); return s;
}
// make(kit) → { model: Object3D, pose(t) , names(t): [{ at: Vector3, text, dx, dy, now }], view: { yaw, pitch, dist, look } , floor }
export function mount(stage, make, { height = 430 } = {}) {
  const canvas = document.createElement('canvas'); canvas.className = 'k3'; const over = document.createElement('div'); over.className = 'k3-names'; const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); over.append(svg);
  for (const n of stage.querySelectorAll('.rig-canvas, .rig-names')) n.style.display = 'none';
  const tall = () => Math.round(Math.min(height, Math.max(280, stage.clientWidth * 0.92))); Object.assign(stage.style, { height: `${tall()}px`, maxHeight: 'none', minHeight: '0', aspectRatio: 'auto' }); stage.prepend(canvas, over);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room(), 0.03).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#cfd3e4', 1.15));
  const sun = new THREE.DirectionalLight('#fff8ee', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.blurSamples = 20; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const back = new THREE.DirectionalLight('#dbe6ff', 0.7); back.position.set(6, 3, -7); scene.add(back);
  const it = make(); scene.add(it.model);
  const R = it.view.reach ?? 6; sun.position.set(-5, 11, 7).multiplyScalar(R / 6); Object.assign(sun.shadow.camera, { left: -R * 1.4, right: R * 1.4, top: R * 1.4, bottom: -R * 1.4, near: 0.1, far: R * 5 }); 
  if (it.floor != null) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(R * 8, R * 8), new THREE.ShadowMaterial({ color: '#24345e', opacity: 0.2 })); f.rotation.x = -Math.PI / 2; f.position.y = it.floor; f.receiveShadow = true; scene.add(f);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(R * 10, R * 10), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { step: { value: R / 7 }, far: { value: R * 3.4 }, col: { value: new THREE.Color('#c9d8f1') } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec3 w; uniform float step, far; uniform vec3 col; void main(){ vec2 q=w.xz/step; vec2 l=abs(fract(q-.5)-.5)/fwidth(q); float a=1.-min(min(l.x,l.y)/1.1,1.); a*=smoothstep(far,far*.25,length(w.xz)); gl_FragColor=vec4(col,a*.9);\n#include <colorspace_fragment>\n }' })); g.rotation.x = -Math.PI / 2; g.position.y = it.floor - 0.004; scene.add(g);
  }
  const cam = new THREE.PerspectiveCamera(it.view.fov ?? 26, 1, 0.1, 400); let { yaw, pitch, dist } = it.view; const look = it.view.look ?? V(0, 0, 0); let tags = [], t = 0;
  function draw() {
    const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); if (!w) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); for (const m of mats) m.uniforms.size.value.set(w, h); }
    const near = w / h < 1.4 ? 1.3 * (h / w) : 1, k = dist * Math.max(1, near); cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(k).add(look); cam.lookAt(look);
    it.pose(t, cam); renderer.render(scene, cam); name(w, h);
  }
  function name(w, h) {
    const want = it.names(t); if (want.length !== tags.length || want.some((n, i) => n.text !== tags[i].text)) { for (const x of tags) { x.node.remove(); x.line.remove(); } tags = want.map((n) => { const node = document.createElement('span'); node.className = 'k3-name'; node.innerHTML = n.text; const line = document.createElementNS(svg.namespaceURI, 'g'); line.innerHTML = '<path class="u"/><path class="o"/><circle r="3"/>'; svg.append(line); over.append(node); return { text: n.text, node, line }; }); }
    want.forEach((n, i) => { const p = n.at.clone().project(cam), x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h, { node, line } = tags[i]; node.classList.toggle('now', !!n.now); const nw = node.offsetWidth, nh = node.offsetHeight; const fit = Math.min(1, w / 560), keep = (v, half, all) => Math.max(half + 5, Math.min(all - half - 5, v)); n = { ...n }; n.dx = keep(x + n.dx * fit, nw / 2, w) - x; n.dy = keep(y + n.dy * fit, nh / 2, h) - y; const lx = x + n.dx, ly = y + n.dy; node.style.transform = `translate(${lx - nw / 2}px,${ly - nh / 2}px)`; const bare = !want[i].dx && !want[i].dy; line.style.display = bare ? 'none' : ''; if (bare) return; // the line ends at the name's edge
      const s = Math.min((nw / 2 + 3) / Math.max(1e-6, Math.abs(n.dx)), (nh / 2 + 1) / Math.max(1e-6, Math.abs(n.dy)), 1), ex = lx - n.dx * s, ey = ly - n.dy * s; for (const q of line.querySelectorAll('path')) q.setAttribute('d', `M${x} ${y}L${ex} ${ey}`); const c = line.querySelector('circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); });
  }
  let d = null; canvas.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); stage.querySelector('.rig-hint')?.remove(); }); canvas.addEventListener('pointermove', (e) => { if (!d) return; yaw = d.yaw - (e.clientX - d.x) * 0.008; pitch = Math.max(it.floor != null ? 0.05 : -1.4, Math.min(1.4, d.pitch + (e.clientY - d.y) * 0.008)); draw(); }); canvas.addEventListener('pointerup', () => (d = null));
  new MutationObserver(() => { t = Number(stage.dataset.t ?? 0); draw(); }).observe(stage, { attributes: true, attributeFilter: ['data-t'] }); new ResizeObserver(draw).observe(stage); t = Number(stage.dataset.t ?? 0); draw(); window.__k3 = { draw, set: (o) => { ({ yaw = yaw, pitch = pitch, dist = dist } = o); draw(); } };
  if (it.runs) { let last = 0; const go = (now) => { requestAnimationFrame(go); if (now - last < 30 || !stage.checkVisibility()) return; const from = performance.now(); it.runs(now / 1000); draw(); last = performance.now() - from > 25 ? now + 400 : now; }; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(go); }
}
export const ease = (x) => x * x * (3 - 2 * x);
export function along(keys, t) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + (y - x) * ease((t - a) / (b - a)); } return keys.at(-1)[1]; }
