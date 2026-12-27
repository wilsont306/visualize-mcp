// Unpacks the 3D model of a ready-made picture (src/pictures/models/, made by models/bake.js): numbers only, nothing of the page.
// The numbers lie in one stream, each as two bytes, all the low ones first; a list of them is mostly the steps from one to the next.
export const FORMAT = 1;
/** The pictures that have a model. test/models.test.js holds that these are the files there are. */
export const MODELS = ['heart', 'speaker', 'geyser', 'eye', 'volcano', 'leaf', 'roman-bath', 'plant-cell', 'lungs', 'battery', 'lock', 'animal-cell', 'ear', 'skin', 'earth-layers', 'tooth', 'earthquake-fault', 'car-engine', 'cone', 'electric-motor', 'water-molecules', 'salt-dissolving'];

async function bytesOf(data) {
  const packed = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const open = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(open).arrayBuffer());
}

// Which way a surface looks, from its two numbers.
function unfolded(two) {
  const n = two.length / 2;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    let x = two[2 * i] / 127;
    let y = two[2 * i + 1] / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    const size = Math.hypot(x, y, z) || 1;
    out[3 * i] = x / size;
    out[3 * i + 1] = y / size;
    out[3 * i + 2] = z / size;
  }
  return out;
}

/**
 * The model with its numbers read: each piece gets index, base (its places at rest), ways (each way it can go: how far each point
 * goes, and how far along it is at each moment), normal, tints (lists of colours) and ones (lists of single numbers by name); each line gets base and ways.
 */
export async function unpack(model) {
  if (model?.v !== FORMAT) throw new Error(`a model of format ${model?.v}, and this page reads ${FORMAT}`);
  const bytes = await bytesOf(model.data);
  const n = model.numbers;
  if (bytes.length !== 2 * n) throw new Error('a model that is not whole');
  let at = 0;
  const next = () => {
    const z = bytes[at] | (bytes[n + at] << 8);
    at++;
    return (z >>> 1) ^ -(z & 1);
  };
  const steps = (count, k, scale) => {
    const out = new Float32Array(count * k);
    for (let c = 0; c < k; c++) {
      let v = 0;
      for (let i = c; i < out.length; i += k) out[i] = (v += next()) / scale;
    }
    return out;
  };
  const moments = model.moments * model.steps + 1;
  const goes = (piece, points) => Array.from({ length: piece.ways ?? 0 }, () => ({ along: steps(moments, 1, 1000), way: steps(points, 3, model.fine) }));
  const pieces = model.pieces.map((piece) => {
    const { points, faces, colours = 0, ones = [] } = piece;
    const index = new (points > 65535 ? Uint32Array : Uint16Array)(3 * faces);
    let newest = 0;
    for (let i = 0; i < index.length; i++) {
      const back = next();
      index[i] = newest - back;
      if (!back) newest++;
    }
    return {
      ...piece,
      index,
      base: steps(points, 3, model.fine),
      ways: goes(piece, points),
      normal: unfolded(steps(points, 2, 1)),
      tints: Array.from({ length: colours }, () => steps(points, 3, 127).map((v) => v * v)),
      ones: Object.fromEntries(ones.map((name) => [name, steps(points, 1, 64)])),
    };
  });
  const lines = model.lines.map((line) => {
    const points = line.runs.reduce((sum, run) => sum + run, 0);
    return { ...line, base: steps(points, 3, model.fine), ways: goes(line, points) };
  });
  if (at !== n) throw new Error('a model with numbers left over');
  return { ...model, data: null, pieces, lines };
}

/** A list of numbers, one for each moment, at a share t of the way from the first (0) to the last (1). */
export function atTime(list, t) {
  if (list.length === 1) return list[0];
  const u = Math.min(1, Math.max(0, t)) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(u));
  return list[i] + (list[i + 1] - list[i]) * (u - i);
}
/** The same for places. */
export const placeAt = (list, t) => [0, 1, 2].map((k) => atTime(list.map((p) => p[k]), t));
/** Where the points of a piece or a line are at t. */
export function moved({ base, ways }, t, out = new Float32Array(base.length)) {
  out.set(base);
  ways.forEach(({ along, way }) => {
    const share = atTime(along, t);
    if (share) for (let i = 0; i < out.length; i++) out[i] += share * way[i];
  });
  return out;
}
/** Whether a piece or a line is there at t. */
export const shows = ({ shows: all }, t) => !all || all[Math.round(Math.min(1, Math.max(0, t)) * (all.length - 1))] === '1';
