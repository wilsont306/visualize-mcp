// The small picture the author gets to see: every moment of it, for an author can't mend what he hasn't seen. 1 is the flat page as
// the student first sees it, 2 the same in 3D, and then one after each stage; a letter is on each named part. Plain dots to a PNG, in Node and in Workers.
import { draw, print, rgb, stroke } from './draw.js';
import { LOOKS } from './look.js';
import { inked } from './model.js';
import { layout } from './names.js';
import { arrow } from './paper.js';
import { clamp, mix } from './shape.js';
import { view } from './view.js';

const GLYPHS = { A: '0e1111111f1111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e', E: '1f10101e10101f', F: '1f10101e101010', G: '0e11101711110f', H: '1111111f111111', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e', 4: '02060a121f0202', 5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e' };
const GAP = 4;
const FEW = 8; // so far apart are two shades: a file of a quarter less

/** rgb: the dots, three bytes each, of the pictures 1, 2, 3 ... in rows from the top left. */
export function thumb(m, W = 300) {
  const look = LOOKS.light;
  const room = { left: 8, right: 8, top: 8, bottom: 8 };
  const { edge } = view(m, W, W, room);
  const H = Math.round(Math.min(230, Math.max(110, ((edge[3] - edge[1]) * (W - 16)) / (edge[2] - edge[0]) + 16)));
  const v = { ...view(m, W, H, room), dots: 1 };
  const l = layout(m, 620, (name) => ({ wide: name.length * 7.6 + 8, lines: 1 }));
  const paper = rgb(look.paper);
  const ink = rgb(look.ink);
  const pics = [[0, print(m.at(0), v)], ...Array.from({ length: m.count + 1 }, (_, n) => [n, draw(m.at(n), v, { quick: true, lit: n > 0, turns: () => 6 })])];
  const across = pics.length > 2 ? 2 : 1;
  const wide = across * (W + GAP) - GAP;
  const high = Math.ceil(pics.length / across) * (H + GAP) - GAP;
  const out = new Uint8Array(wide * high * 3).fill(40);
  pics.forEach(([n, pic], k) => {
    const pieces = m.at(n);
    for (const g of pieces) {
      if (!inked(g) || g.hidden) continue;
      for (const d of Object.values(arrow(g, v)))
        for (const l of d.split('M').slice(1)) {
          const run = l.replace('Z', '').split('L').map((p) => p.split(' ').map(Number));
          stroke(pic, l.endsWith('Z') ? [...run, run[0]] : run, 0.9, ink);
        }
    }
    const from = (Math.floor(k / across) * (H + GAP) * wide + (k % across) * (W + GAP)) * 3;
    const put = (x, y, C) => {
      if (x >= 0 && y >= 0 && x < W && y < H) out.set(C, from + (y * wide + x) * 3);
    };
    const glyph = (letter, x0, y0) => {
      for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if ((parseInt(GLYPHS[letter].slice(y * 2, y * 2 + 2), 16) >> (4 - x)) & 1) put(x0 + x, y0 + y, ink);
    };
    for (let o = 0; o < W * H; o++) {
      const a = pic.rgba[o * 4 + 3] / 255;
      put(o % W, Math.floor(o / W), [0, 1, 2].map((c) => Math.min(255, Math.ceil((pic.rgba[o * 4 + c] * a + paper[c] * (1 - a)) / FEW) * FEW)));
    }
    // Its number, in the corner.
    for (let y = 0; y < 13; y++) for (let x = 0; x < 11; x++) if (x === 10 || y === 12) put(x, y, ink);
    glyph(k + 1, 3, 3);
    // Each letter where its line will point in the lesson: a dot there, and the letter beside it.
    const taken = [];
    for (const q of l.names) {
      const tip = q.tips[n]?.[k ? 'solid' : 'page'];
      if (!tip) continue;
      const [x, y] = v.px(...l.v.page(tip[0], tip[1]));
      const far = Math.hypot(q.end[0] - tip[0], q.end[1] - tip[1]) || 1;
      const at = (d) => [x + ((q.end[0] - tip[0]) / far) * d, y + ((q.end[1] - tip[1]) / far) * d].map((c, i) => Math.round(clamp(c, 8, (i ? H : W) - 9)));
      const [cx, cy] = [15, 24, 33].map(at).find((p) => taken.every((o) => Math.hypot(p[0] - o[0], p[1] - o[1]) > 15)) ?? at(15);
      taken.push([cx, cy], [x, y]);
      const free = tip[4] === undefined ? 0 : (tip[4] * v.s) / l.v.s + 1; // at something fine the line ends at its edge, without a dot
      for (let d = free / Math.hypot(cx - x, cy - y); d < 1; d += 0.02) put(Math.round(mix(x, cx, d)), Math.round(mix(y, cy, d)), ink);
      for (let b = -7; b <= 7; b++)
        for (let a = -7; a <= 7; a++) {
          const d = Math.hypot(a, b);
          if (d < 2.6 && !free) put(Math.round(x) + a, Math.round(y) + b, ink);
          if (d < 7.6) put(cx + a, cy + b, d > 6.4 ? ink : [255, 255, 255]);
        }
      glyph(q.letter, cx - 2, cy - 3);
    }
  });
  return { W: wide, H: high, rgb: out };
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
/** The dots as a PNG file. CompressionStream is in Node and in Workers. */
export async function png({ W, H, rgb: px }) {
  const line = W * 3;
  const raw = new Uint8Array((line + 1) * H);
  for (let y = 0, o = 0; y < H; y++) {
    raw[o++] = y ? 2 : 0; // each row as what differs from the row above
    for (let x = y * line; x < (y + 1) * line; x++) raw[o++] = px[x] - (y ? px[x - line] : 0);
  }
  const data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const out = new Uint8Array(data.length + 57);
  const eye = new DataView(out.buffer);
  let at = 8;
  out.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunk = (type, body) => {
    eye.setUint32(at, body.length);
    for (let i = 0; i < 4; i++) out[at + 4 + i] = type.charCodeAt(i);
    out.set(body, at + 8);
    let c = 0xffffffff;
    for (let i = at + 4; i < at + 8 + body.length; i++) c = TABLE[(c ^ out[i]) & 255] ^ (c >>> 8);
    eye.setUint32(at + 8 + body.length, (c ^ 0xffffffff) >>> 0);
    at += 12 + body.length;
  };
  const head = new Uint8Array(13);
  const h = new DataView(head.buffer);
  h.setUint32(0, W);
  h.setUint32(4, H);
  head[8] = 8;
  head[9] = 2;
  chunk('IHDR', head);
  chunk('IDAT', data);
  chunk('IEND', new Uint8Array(0));
  return out;
}
