// The paper's grain: tooth and the odd fibre, drawn once into a tile and repeated over a fixed canvas behind the
// whole page. The page's own background is the paper colour; this only adds texture, so it can stay faint.
import { rng } from './sketch/random.js';

const TILE = 256;

export function createPaper(canvas, colours) {
  const tile = document.createElement('canvas');
  tile.width = TILE;
  tile.height = TILE;
  const g = tile.getContext('2d');
  const rand = rng(0x9a9e7);
  const img = g.createImageData(TILE, TILE);
  const [r, gr, b] = colours.graphite.map((c) => Math.round(c * 255));
  const [lr, lg, lb] = colours.paperLight.map((c) => Math.round(c * 255));
  for (let i = 0; i < TILE * TILE; i++) {
    const v = rand();
    const k = i * 4;
    if (v > 0.5) {
      // tooth: tiny dark pits
      img.data.set([r, gr, b, Math.round((v - 0.5) ** 2 * 4 * 22)], k);
    } else {
      // and the light tops between them
      img.data.set([lr, lg, lb, Math.round((0.5 - v) ** 2 * 4 * 40)], k);
    }
  }
  g.putImageData(img, 0, 0);
  // a few long fibres
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rand() * TILE;
    const y = rand() * TILE;
    const a = rand() * Math.PI;
    const len = 6 + rand() * 18;
    g.strokeStyle = `rgba(${r},${gr},${b},${0.05 + rand() * 0.06})`;
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rand() - 0.5) * 4, y + Math.sin(a) * len * 0.5 + (rand() - 0.5) * 4, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }

  const ctx = canvas.getContext('2d');
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, w, h);
  }
  window.addEventListener('resize', resize);
  resize();
}
