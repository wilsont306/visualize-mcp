// Effects any reel can use: 3D words and logo, lens effects on the picture, and drawn effects on top of it.
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mat, mesh, group } from './cast.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rand = (n) => { const x = Math.sin(n * 91.7 + 1.3) * 24634.6345; return x - Math.floor(x); };
const font = await (await fetch('/marketing/reels/letters.json')).json();
export const LOGO = (await (await fetch('/marketing/reels/claude.svg')).text()).match(/ d="([^"]+)"/)[1];
export const CLAY = '#d97757';
export const logoSvg = (size, spin = 0, color = CLAY) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="display:inline-block;vertical-align:-.16em;transform:rotate(${spin}deg)"><path fill="${color}" d="${LOGO}"/></svg>`;

const loader = new SVGLoader();
// A flat outline made solid, centred, `height` tall. SVG shapes point down, so they are turned over.
function solid(d, height, depth, flip) {
  const shapes = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments: 10 }); g.computeBoundingBox();
  const b = g.boundingBox, k = height / (b.max.y - b.min.y); g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -0.5);
  g.scale(k, k, depth); if (flip) g.rotateX(Math.PI); g.computeVertexNormals(); return g;
}
export function logo(parent, size, depth = 0.5) { const g = group(parent); mesh(solid(LOGO, size, depth, true), mat(0xe07a55, { roughness: 0.45, emissive: 0xd9603a, emissiveIntensity: 0.42 }), 0, 0, 0, g); return g; }
// A word as separate solid letters; each remembers where it belongs (home).
export function word(parent, text, height, color, depth = 0.4) {
  const g = group(parent), k = height / 700, all = [...text].map((c) => font.glyphs[c]), W = all.reduce((s, [w]) => s + w * k, 0); let x = -W / 2;
  g.letters = all.map(([w, d], i) => { const m = mesh(solid(d, height, depth, false), typeof color === 'function' ? color(i) : color, x + w * k / 2, 0, 0, g); m.home = m.position.clone(); x += w * k; return m; });
  return g;
}

// ---------- lens effects: zoom blur, whip blur and colour split, run on the picture only while one is on
export function lens(renderer) {
  const rt = new THREE.WebGLRenderTarget(1080, 1920, { samples: 4, type: THREE.HalfFloatType });
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, blending: THREE.NoBlending, uniforms: { p: { value: rt.texture }, zoom: { value: 0 }, whip: { value: new THREE.Vector2() }, rgb: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.6) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D p; uniform float zoom, rgb; uniform vec2 whip, c; varying vec2 u;
      void main(){ vec4 s = vec4(0.); vec2 d = u - c; for (int i = 0; i < 12; i++) { float k = float(i) / 11. - .5; vec2 q = u - d * zoom * (k + .5) + whip * k; vec2 o = d * rgb + vec2(rgb * .25, 0.);
        vec4 g = texture2D(p, q); s += vec4(texture2D(p, q + o).r, g.g, texture2D(p, q - o).b, g.a); } gl_FragColor = s / 12.; 
        #include <colorspace_fragment>
      }` });
  const scene = new THREE.Scene(), cam = new THREE.Camera(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; scene.add(quad);
  return (world, camera, { zoom = 0, whip = 0, rgb = 0 }) => {
    if (zoom + Math.abs(whip) + rgb < 0.004) { renderer.setRenderTarget(null); renderer.render(world, camera); return; }
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(world, camera); renderer.setRenderTarget(null);
    m.uniforms.zoom.value = zoom; m.uniforms.whip.value.set(whip, 0); m.uniforms.rgb.value = rgb; renderer.render(scene, cam);
  };
}

// ---------- drawn effects: each is [name, when it starts, x, y] in pixels
const DRAW = {
  ring(c, a, x, y) { for (const [d, w, col] of [[0, 46, '#ffffff'], [0.05, 22, '#ffcf3f']]) { const k = clamp((a - d) / 0.42); if (k <= 0 || k >= 1) continue; c.globalAlpha = 1 - k; c.lineWidth = w * (1 - k); c.strokeStyle = col; c.beginPath(); c.ellipse(x, y, 60 + 900 * (1 - (1 - k) ** 3), 60 + 900 * (1 - (1 - k) ** 3), 0, 0, 7); c.stroke(); } },
  spark(c, a, x, y) { const k = clamp(a / 0.38); if (k >= 1) return; const o = 1 - (1 - k) ** 3; c.lineCap = 'round'; for (let i = 0; i < 22; i++) { const r = i / 22 * 6.283 + rand(i) * 0.2, far = 260 + rand(i + 40) * 420; c.strokeStyle = ['#ffcf3f', '#ffffff', '#ff6b4a'][i % 3]; c.lineWidth = (10 + rand(i + 9) * 12) * (1 - k); c.beginPath(); c.moveTo(x + Math.cos(r) * far * o, y + Math.sin(r) * far * o); c.lineTo(x + Math.cos(r) * far * Math.max(0, o - 0.28), y + Math.sin(r) * far * Math.max(0, o - 0.28)); c.stroke(); } },
  speed(c, a, x, y) { const k = clamp(a / 0.5); if (k >= 1) return; const f = Math.floor(a * 24); c.globalAlpha = 0.8 * (1 - k * k); c.fillStyle = '#fff'; for (let i = 0; i < 64; i++) { const r = (i + rand(i + f * 7)) / 64 * 6.283, w = 0.006 + rand(i + f * 3) * 0.018, near = 520 + rand(i + f) * 420; c.beginPath(); c.moveTo(x + Math.cos(r) * near, y + Math.sin(r) * near); c.lineTo(x + Math.cos(r - w) * 2300, y + Math.sin(r - w) * 2300); c.lineTo(x + Math.cos(r + w) * 2300, y + Math.sin(r + w) * 2300); c.fill(); } },
  bolt(c, a, x) { if (a > 0.34 || (a > 0.09 && a < 0.14)) return; c.globalAlpha = 1 - a / 0.34; c.shadowColor = '#a9c8ff'; c.shadowBlur = 50; for (const s of [0, 1]) { c.strokeStyle = '#fff'; c.lineWidth = s ? 7 : 17; c.beginPath(); let px = x + s * 60, py = s ? 330 : -20; c.moveTo(px, py); for (let i = 0; i < 9; i++) { px += (rand(i + s * 20) - 0.5) * 210 + s * 34; py += 95; c.lineTo(px, py); } c.stroke(); } },
  crack(c, a, x, y) { const k = clamp(a / 0.07), out = 1 - clamp((a - 0.45) / 0.3); if (!out) return; c.globalAlpha = 0.9 * out; c.lineJoin = 'round'; for (let i = 0; i < 13; i++) { let r = i / 13 * 6.283 + rand(i) * 0.3, px = x, py = y; c.beginPath(); c.moveTo(px, py); for (let j = 0; j < 6; j++) { const d = (60 + rand(i * 9 + j) * 130) * k; r += (rand(i * 5 + j) - 0.5) * 0.7; px += Math.cos(r) * d; py += Math.sin(r) * d; c.lineTo(px, py); } c.strokeStyle = '#0b142055'; c.lineWidth = 14; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); } },
  what(c, a, x, y) { const k = clamp(a / 0.12), o = 1 - clamp((a - 0.7) / 0.15); if (!o) return; c.globalAlpha = o; c.translate(x, y); c.rotate(-0.12 + Math.sin(a * 30) * 0.05); c.scale(0.4 + 0.6 * k + 0.25 * Math.sin(k * 3.14), 0.4 + 0.6 * k); c.font = '900 210px R'; c.textAlign = 'center'; c.lineWidth = 34; c.lineJoin = 'round'; c.strokeStyle = '#10201f'; c.strokeText('?!', 0, 0); c.fillStyle = '#ffcf3f'; c.fillText('?!', 0, 0); },
};
export function drawFx(c, list, t) {
  c.clearRect(0, 0, 1080, 1920);
  for (const [n, at, x = 540, y = 760, until = 1e9] of list) { const a = t - at; if (a < 0 || t >= until || a > 1 || !DRAW[n]) continue; c.save(); DRAW[n](c, a, x, y); c.restore(); }
}
// How hard the picture is hit right now: a punch at each impact, a softer one at each cut.
export function hits(list, cuts, t) {
  const o = { zoom: 0, whip: 0, rgb: 0, flash: 0, shake: 0 };
  for (const [n, at] of list) { const a = t - at; if (n === 'hit' && a >= 0 && a < 0.6) { o.zoom += 0.3 * Math.exp(-a * 15); o.rgb += 0.045 * Math.exp(-a * 9); o.flash += 0.6 * Math.exp(-a * 26); o.shake += 0.34 * Math.exp(-a * 8); } if (n === 'glitch' && a >= 0 && a < 0.3) o.rgb += 0.035 * (Math.floor(a * 30) % 2 ? 1 : 0.3); }
  cuts.forEach((at, i) => { const a = t - at; if (a > -0.07 && a < 0.14) { const k = a < 0 ? 1 + a / 0.07 : 1 - a / 0.14; if (i % 2) o.whip += 0.22 * k * k * (i % 4 === 1 ? 1 : -1); else o.zoom += 0.16 * k * k; } });
  return o;
}
