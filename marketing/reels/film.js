// What film.mjs films, without the paper it stands on: window.shot(k) draws moment k (0 to 1) and gives the picture.
const q = new URLSearchParams(location.search), id = q.get('id'), W = Number(q.get('w')), H = Number(q.get('h')), FOV = 26;
const mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const path = (list, t) => { const i = Math.max(0, list.findLastIndex(([at]) => t >= at)), [a, ...from] = list[i], [b, ...to] = list[i + 1] ?? list[i]; return from.map((v, n) => mix(v, to[n], b > a ? ease((t - a) / (b - a)) : 1)); };
const stand = (camera, [x, y, z], far, rise, turn) => { camera.fov = FOV; camera.aspect = W / H; camera.position.set(x + Math.sin(turn) * Math.cos(rise) * far, y + Math.sin(rise) * far, z + Math.cos(turn) * Math.cos(rise) * far); camera.lookAt(x, y, z); camera.near = 0.2; camera.far = far + 40; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };

// What reaches over the lower edge goes out softly there.
const soft = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'), out = soft.createLinearGradient(0, H * 0.86, 0, H); out.addColorStop(0, '#000'); out.addColorStop(1, '#0000');
const faded = (canvas) => { soft.globalCompositeOperation = 'copy'; soft.drawImage(canvas, 0, 0); soft.globalCompositeOperation = 'destination-in'; soft.fillStyle = out; soft.fillRect(0, 0, W, H); return soft.canvas; };

// The merge sort of the website's first screen, with a camera that goes down the page with the numbers.
async function merge() {
  const [{ studio }, { default: scene }, { parts }] = await Promise.all(['studio.js', 'scenes/sort.js', 'scenes/sort-parts.js'].map((f) => import(`/site/hero/${f}`)));
  const light = studio({ ...scene.ground(true), fine: true }), told = scene.story(true); for (const part of parts(true)) light.add(part);
  light.resize(W, H, 1); stand(light.camera, [0, 0, 0], 21, 1, 0); told.put(light, 0); await light.prepare();
  // When, in seconds of its story: where it looks (across, down the page), how far off, how steeply, from which side.
  const WAY = [[0.9, 0, -1.9, 16.5, 0.8, -0.13], [1.9, 0, -1.7, 17.2, 0.82, -0.1], [3.2, 0, -1.1, 19.8, 0.86, -0.04], [4.4, 0, -0.9, 20.2, 0.88, 0.02], [7.5, 0, -0.4, 20.6, 0.9, 0.1], [11, 0, 0.1, 20.8, 0.92, 0.05], [15, 0, 0.15, 21, 0.92, -0.06], [16.2, 0, 0.1, 21.6, 0.92, -0.1]];
  return (k) => { const t = mix(0.9, 16.2, k), [x, z, far, rise, turn] = path(WAY, t); told.put(light, t); stand(light.camera, [x, 0.1, z], far, rise, turn); light.draw(H / 2 / Math.tan(FOV * Math.PI / 360) / far, 1); return faded(light.renderer.domElement); };
}

// A ready-made picture's finer model, as the lesson shows it: its story from the first step to the last, while one goes a little round it.
async function model() {
  const THREE = (window.THREE = await import('three')); // the page's modules find it there
  const [{ studio }, { bodyOf }, { unpack }] = await Promise.all(['/src/page/rig/studio.js', '/src/page/solid/body.js', '/src/page/solid/unpack.js'].map((f) => import(f)));
  const it = await unpack(await (await fetch(`/src/pictures/models/${id}.json`)).json()), canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); const { view: home } = it, body = bodyOf(it), place = studio(renderer, [home.yaw, home.pitch]), camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 400);
  place.scene.add(body.group); const box = new THREE.Box3().setFromPoints(body.points), middle = box.getCenter(new THREE.Vector3()); place.stand({ middle, reach: home.reach, floor: it.floor }); place.shadow(1024); place.renew(); place.look?.(false); body.look?.(false);
  place.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) Object.assign(o.shadow, { intensity: 0.62, radius: 8, blurSamples: 16 }); if (o.isMesh && (o.material.isShadowMaterial || o.material.uniforms?.square)) o.visible = false; });
  body.lineAt?.(W, H);
  // So far off and so aimed that all of it is in the picture, from whichever side one sees it.
  const side = (k) => home.yaw + 0.42 * Math.sin((k - 0.5) * Math.PI), p = new THREE.Vector3(), look = [...home.look]; let far = home.dist;
  for (let i = 0; i < 6; i++) { const b = [9, 9, -9, -9]; for (const k of [0, 0.25, 0.5, 0.75, 1]) { stand(camera, look, far, home.pitch, side(k)); for (const q of body.points) { p.copy(q).project(camera); b[0] = Math.min(b[0], p.x); b[1] = Math.min(b[1], p.y); b[2] = Math.max(b[2], p.x); b[3] = Math.max(b[3], p.y); } } look[1] += (b[1] + b[3]) / 2 * far * Math.tan(FOV * Math.PI / 360); far *= Math.max((b[2] - b[0]) / 2, (b[3] - b[1]) / 2, -b[0], b[2]) / 0.96; }
  return (k) => { const turn = side(k); if (body.pose(k)) place.moved(); body.light(() => 0); stand(camera, look, far, home.pitch, turn); renderer.render(place.scene, camera); return canvas; };
}
const draw = await (id === 'merge' ? merge() : model());
window.shot = (k) => draw(k).toDataURL('image/png').split(',')[1]; window.ready = true;
