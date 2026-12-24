// Shapes for things on the desk.
import { RoundedBoxGeometry } from '../vendor/three.js';
import { T } from './desk.js';

// A block cut from board: the edge only catches the light. It stands up out of the book in one piece.
export const cut = (w, h, d, r = .014) => { const g = new RoundedBoxGeometry(w, h, d, 2, r); g.userData.whole = true; return g; };
// Words printed on something, `size` units high, from their left edge.
export function print(text, size = .15, { color = '#1d2433', font = '600 {}px Geist, sans-serif' } = {}) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), px = 72, set = font.replace('{}', px); pen.font = set; canvas.width = Math.ceil(pen.measureText(text).width) + 8; canvas.height = Math.round(px * 1.3); pen.font = set; pen.fillStyle = color; pen.textBaseline = 'middle'; pen.fillText(text, 4, canvas.height / 2);
  const map = new T.CanvasTexture(canvas); map.anisotropy = 8; map.colorSpace = T.SRGBColorSpace; const w = canvas.width / px * size, m = new T.Mesh(new T.PlaneGeometry(w, canvas.height / px * size), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })); m.geometry.translate(w / 2, 0, 0); m.userData.quiet = true; return m;
}
