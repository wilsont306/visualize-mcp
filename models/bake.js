// Makes the 3D models of the ready-made pictures ahead of time: node models/bake.js heart [more names]
//
// A model is built by models/<name>.js, in fine detail and with three.js. That takes seconds and hundreds of thousands of triangles,
// so it is done here, and the page only unpacks what comes out: src/pictures/models/<name>.json. Here each part is thinned to as few
// points as its shape needs, and how it moves is found as a few ways to go, each with how far along it is at each moment.
// How the file is read is in src/page/solid/unpack.js. This folder isn't published: only what it makes is.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { MeshoptSimplifier as thinner } from 'meshoptimizer';
import { smallNames } from './sight.js';
import { THREE } from './kit/kit.js';

export const MOMENTS = 20; // from one step of a picture to the next
const OFF = 0.017; // how far a thinned surface may be from the fine one, for a model as large as the heart (14 across): half a pixel
const CLOSE = 0.4; // and that much of it for what is small, for one goes near to it
const SMALL = 4; // which is what reaches less far than this
const FINE = 512; // the places are kept in steps of this part of a unit
const WAYS = 6; // the most ways to go for one part

// The builders draw letters and pictures for what is printed on a part: here nobody sees them.
const nothing = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? () => ({ width: 50 }) : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ getContext: () => nothing, style: {}, width: 0, height: 0 }) };

const round = (v, n = 4) => Number(v.toFixed(n));

/** A stream of whole numbers, small ones in little room: each as two bytes, all the low ones first. */
class Stream {
  all = [];
  put(list) {
    for (const v of list) {
      if (!Number.isInteger(v) || Math.abs(v) > 32767) throw new Error(`a number that doesn't fit: ${v}`);
      this.all.push(v);
    }
  }
  /** Numbers in rows of k: by columns, each as its step from the one before. */
  steps(rows, k, scale) {
    for (let c = 0; c < k; c++) {
      const out = [];
      let was = 0;
      for (let i = c; i < rows.length; i += k) {
        const v = Math.round(rows[i] * scale);
        out.push(v - was);
        was = v;
      }
      this.put(out);
    }
  }
  packed() {
    const n = this.all.length;
    const bytes = Buffer.alloc(2 * n);
    this.all.forEach((v, i) => {
      const z = (v << 1) ^ (v >> 31);
      bytes[i] = z & 255;
      bytes[n + i] = (z >> 8) & 255;
    });
    return deflateRawSync(bytes, { level: 9 });
  }
}

/** Ways to go from shape 0, and how far along each at every moment, so that no point is ever off by more than `off`. */
export function waysOf(shapes, off) {
  const [first] = shapes;
  const n = first.length;
  // Moments with the same shape count once.
  const own = [];
  const which = shapes.map((s) => {
    const k = own.findIndex((o) => o.every((v, i) => Math.abs(v - s[i]) < 1e-6));
    return k < 0 ? own.push(s) - 1 : k;
  });
  const rest = own.map((s) => Float64Array.from(s, (v, i) => v - first[i]));
  const ways = [];
  const far = () => Math.max(...rest.map((r) => {
    let most = 0;
    for (let i = 0; i < n; i += 3) most = Math.max(most, Math.hypot(r[i], r[i + 1], r[i + 2]));
    return most;
  }));
  while (far() > off) {
    if (ways.length === WAYS) throw new Error(`a part moves in more than ${WAYS} ways: still off by ${far().toFixed(3)}`);
    // The strongest direction in what is left: how alike the moments are says how far along it each is.
    const alike = rest.map((a) => rest.map((b) => {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += a[i] * b[i];
      return sum;
    }));
    let along = alike.map((row, k) => row[k]);
    for (let turn = 0; turn < 60; turn++) {
      const next = alike.map((row) => row.reduce((sum, v, k) => sum + v * along[k], 0));
      const size = Math.hypot(...next);
      along = next.map((v) => v / size);
    }
    const most = along.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
    along = along.map((v) => v / most);
    const all = along.reduce((sum, v) => sum + v * v, 0);
    const way = new Float64Array(n);
    rest.forEach((r, k) => along[k] && r.forEach((v, i) => (way[i] += (v * along[k]) / all)));
    rest.forEach((r, k) => along[k] && way.forEach((v, i) => (r[i] -= v * along[k])));
    ways.push({ way: Float32Array.from(way), along: which.map((k) => along[k]) });
  }
  return ways;
}

/** How far a list of places reaches from one end to the other. */
function reach(list) {
  const ends = [0, 1, 2].map((k) => {
    let [least, most] = [Infinity, -Infinity];
    for (let i = k; i < list.length; i += 3) [least, most] = [Math.min(least, list[i]), Math.max(most, list[i])];
    return most - least;
  });
  return Math.hypot(...ends);
}
const colourOf = (c) => `#${c.getHexString()}`;
function paintOf(m, lit) {
  return {
    ...(m.vertexColors ? {} : { color: colourOf(m.color) }),
    rough: round(m.roughness, 2),
    ...(m.clearcoat ? { coat: round(m.clearcoat, 2) } : {}),
    ...(m.metalness ? { metal: round(m.metalness, 2) } : {}),
    shine: round(m.envMapIntensity, 2),
    ...(m.emissiveIntensity && m.emissive.getHex() ? { glow: round(m.emissiveIntensity, 2) } : {}),
    ...(m.side === 2 ? { both: true } : {}),
    ...(lit === undefined ? {} : { lit }),
  };
}
const idOf = (o) => (o ? (o.userData.id ?? idOf(o.parent)) : undefined);
const copyOf = (o) => (o ? (o.userData.copy ?? copyOf(o.parent)) : undefined); // which one it is of a part that stands in a row
const seen = (o) => !o || (o.visible && seen(o.parent));
/** Where the points of a mesh are in the model now. */
function placesOf(o, list, more, share, also = null, too = 0) {
  const e = o.matrixWorld.elements;
  const out = new Float32Array(list.length);
  for (let i = 0; i < list.length; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => list[i + k] + (more ? share * (more[i + k] - list[i + k]) : 0) + (also ? too * (also[i + k] - list[i + k]) : 0));
    for (let k = 0; k < 3; k++) out[i + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k];
  }
  return out;
}

/** The points of a surface with those that lie on each other as one, but for a corner that is to stay sharp. */
function welded(position, normal, extra) {
  const n = position.length / 3;
  const known = new Map();
  const of = new Uint32Array(n);
  const keep = [];
  for (let i = 0; i < n; i++) {
    const key = [
      ...[0, 1, 2].map((k) => Math.round(position[3 * i + k] * 4000)),
      ...(normal ? [0, 1, 2].map((k) => Math.round(normal[3 * i + k] * 5)) : []),
      ...extra.map((list) => Math.round(list[i] * 32)),
    ].join();
    if (!known.has(key)) {
      known.set(key, keep.length);
      keep.push(i);
    }
    of[i] = known.get(key);
  }
  return { of, keep };
}
/** Which way a surface looks at each point, as two numbers up to 127: its place on a ball folded flat into a square. */
function folded(normal) {
  const out = [];
  for (let i = 0; i < normal.length; i += 3) {
    let [x, y, z] = normal.slice(i, i + 3);
    const all = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
    [x, y, z] = [x / all, y / all, z / all];
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    out.push(Math.round(x * 127), Math.round(y * 127));
  }
  return out;
}
function normalOf(g) {
  if (!g.attributes.normal) g.computeVertexNormals();
  return g.attributes.normal.array;
}
/** Which way each point of a mesh looks in the model, the mesh's own turn with it. */
function facing(o) {
  const list = Float32Array.from(normalOf(o.geometry));
  const turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  const n = new THREE.Vector3();
  for (let i = 0; i < list.length; i += 3) n.fromArray(list, i).applyMatrix3(turn).normalize().toArray(list, i);
  return list;
}
const picked = (list, k, keep) => Float32Array.from(keep.flatMap((i) => Array.from(list.subarray(k * i, k * i + k))));

/** it: what a model's make() gives: { model, pose(t), names(t), view, floor, steps, squeeze }, t from 0 to its last step. small: the ids of the parts that get their name only from near. */
export function bake(it, id, { off = OFF, small = [] } = {}) {
  const { squeeze = { value: 0 }, steps = 1, also, signs = [], free = [], simplified, times } = it;
  const moments = MOMENTS * steps + 1;
  const thinned = []; // to see what shows from the front

  const surfaces = [];
  const drawn = [];
  it.model.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry.isInstancedBufferGeometry) drawn.push({ o, shapes: [], shows: [] });
    else if (o.material.type !== 'ShaderMaterial') surfaces.push({ o, shapes: [], shows: [] });
  });
  const names = [];
  const moves = {}, sides = {}; // the small names whose place goes along with its part, and those that change sides
  for (let k = 0; k < moments; k++) {
    const t = k / MOMENTS;
    it.pose(t);
    it.model.updateMatrixWorld(true);
    if (!k) for (const s of surfaces) s.normal = facing(s.o); // as it is at rest
    for (const s of surfaces) {
      const g = s.o.geometry;
      s.shapes.push(placesOf(s.o, g.attributes.position.array, g.morphAttributes.position?.[0].array, squeeze.value, s.o.userData.also, also?.value));
      s.shows.push(seen(s.o));
    }
    for (const s of drawn) {
      const pairs = (x, y) => Float32Array.from({ length: 6 * s.o.geometry.instanceCount }, (_, i) => s.o.geometry.attributes[i % 6 < 3 ? x : y].data.array[i]);
      s.shapes.push(placesOf(s.o, pairs('a', 'b'), pairs('a1', 'b1'), squeeze.value, s.o.userData.also, also?.value));
      s.shows.push(seen(s.o));
    }
    names.push(it.names(t));
    for (const [one, n] of Object.entries(it.small ?? {})) {
      if (typeof n.at === 'function') (moves[one] ??= []).push(n.at(t).clone());
      if (typeof n.beside === 'function') (sides[one] ??= []).push(n.beside(t));
    }
  }

  it.pose(0); // the paints are taken as they are at rest
  const stream = new Stream();
  const pieces = [];
  let [faces, points] = [0, 0];
  for (const { o, shapes, shows, normal } of surfaces) {
    const g = o.geometry;
    const at = (name) => g.attributes[name]?.array;
    const ones = ['fin', 'ink'].filter(at);
    const colours = o.material.vertexColors ? ['color', 'col2'].filter(at) : [];
    const { of, keep } = welded(shapes[0], normal, ones.map(at));
    const index = Uint32Array.from(g.index ? g.index.array : { length: shapes[0].length / 3 }, (v, i) => of[g.index ? v : i]).filter((_, i, all) => {
      const f = i - (i % 3);
      return all[f] !== all[f + 1] && all[f + 1] !== all[f + 2] && all[f] !== all[f + 2];
    });
    const ways = waysOf(shapes.map((s) => picked(s, 3, keep)), 0.006);
    const place = picked(shapes[0], 3, keep);
    // What the thinning has to keep beside the shape: where a point goes, its colours, where a mouth begins, and how the light falls.
    const minds = [
      ...ways.map(({ way }) => [way, 3, 1]),
      ...colours.map((c) => [picked(at(c), 3, keep), 3, 0.35]),
      ...ones.map((c) => [picked(at(c), 1, keep), 1, c === 'ink' ? 2 : 0.5]),
      [picked(normal, 3, keep), 3, 0.12],
    ];
    const wide = minds.reduce((sum, [, k]) => sum + k, 0);
    const beside = new Float32Array(keep.length * wide);
    let c = 0;
    for (const [list, k] of minds) {
      for (let i = 0; i < keep.length; i++) for (let j = 0; j < k; j++) beside[i * wide + c + j] = list[k * i + j];
      c += k;
    }
    const [thin] = index.length > 600 ? thinner.simplifyWithAttributes(index, place, 3, beside, wide, minds.flatMap(([, k, w]) => Array(k).fill(w)), null, 0, off * (reach(place) < SMALL ? CLOSE : 1), ['ErrorAbsolute']) : [index];
    const used = new Map();
    const order = [];
    const from = []; // each corner of a face: how far back from the newest point
    let next = 0;
    for (const i of thin) {
      if (!used.has(i)) {
        used.set(i, order.length);
        order.push(i);
      }
      const now = used.get(i);
      from.push(next - now);
      if (now === next) next++;
    }
    thinned.push({ id: idOf(o), index: thin, place });
    stream.put(from);
    stream.steps(picked(place, 3, order), 3, FINE);
    for (const { way, along } of ways) {
      stream.steps(along, 1, 1000);
      stream.steps(picked(way, 3, order), 3, FINE);
    }
    stream.steps(folded(picked(picked(normal, 3, keep), 3, order)), 2, 1);
    for (const name of colours) stream.steps(picked(picked(at(name), 3, keep), 3, order).map((v) => Math.sqrt(Math.max(0, v))), 3, 127);
    for (const name of ones) stream.steps(picked(picked(at(name), 1, keep), 1, order), 1, 64);
    const edge = o.children.find((line) => line.material.uniforms?.px && line.material.side === 1);
    pieces.push({
      id: idOf(o),
      ...(copyOf(o) ? { copy: copyOf(o) } : {}),
      points: order.length,
      faces: thin.length / 3,
      paint: paintOf(o.material, it.lit?.[idOf(o)]),
      ...(edge ? { line: edge.material.uniforms.px.value } : {}),
      ...(colours.length ? { colours: colours.length } : {}),
      ...(ones.length ? { ones } : {}),
      ...(ways.length ? { ways: ways.length } : {}),
      ...(shows.every(Boolean) ? {} : { shows: shows.map(Number).join('') }),
      ...(o.castShadow ? {} : { pale: true }),
      ...(o.receiveShadow ? {} : { bare: true }),
      ...(o.userData.over ? { over: true } : {}),
    });
    faces += thin.length / 3;
    points += order.length;
  }

  // The lines: as runs of points, for each goes on where the one before ended. A point that lies between its neighbours goes.
  const lines = [];
  for (const { o, shapes, shows } of drawn) {
    if (!shapes[0].length) continue;
    const all = shapes[0];
    // Every shape it takes, each once: a line that is straight at its first and last moment may be bent between them.
    const own = shapes.filter((p, i) => shapes.findIndex((q) => q.every((v, k) => Math.abs(v - p[k]) < 1e-6)) === i);
    const same = (i, j) => own.every((p) => [0, 1, 2].every((k) => Math.abs(p[i + k] - p[j + k]) < 1e-5));
    const runs = [];
    for (let s = 0; s < all.length; s += 6) {
      if (!s || !same(s, s - 3)) runs.push([s]);
      runs.at(-1).push(s + 3);
    }
    const straight = (run) => {
      const kept = [run[0]];
      const offBy = (a, b, i) =>
        Math.max(
          ...own.map((p) => {
            const ab = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
            const ai = [0, 1, 2].map((k) => p[i + k] - p[a + k]);
            const u = Math.max(0, Math.min(1, ab.reduce((sum, v, k) => sum + v * ai[k], 0) / (ab.reduce((sum, v) => sum + v * v, 0) || 1)));
            return Math.hypot(...ai.map((v, k) => v - u * ab[k]));
          }),
        );
      for (let i = 2; i < run.length; i++) if (run.slice(run.indexOf(kept.at(-1)) + 1, i).some((j) => offBy(kept.at(-1), run[i], j) > off / 3)) kept.push(run[i - 1]);
      return [...kept, run.at(-1)];
    };
    const kept = runs.map(straight);
    const order = kept.flat();
    const at = (list) => Float32Array.from(order.flatMap((i) => Array.from(list.subarray(i, i + 3))));
    const ways = waysOf(shapes.map(at), 0.006);
    stream.steps(at(all), 3, FINE);
    for (const { way, along } of ways) {
      stream.steps(along, 1, 1000);
      stream.steps(way, 3, FINE);
    }
    const { px, color, lift } = o.material.uniforms;
    const mine = colourOf(color.value);
    lines.push({ id: idOf(o), runs: kept.map((r) => r.length), wide: px.value, ...(mine === '#1d2433' ? {} : { color: mine }), lift: Math.max(lift.value, 0.0012), ...(ways.length ? { ways: ways.length } : {}), ...(shows.every(Boolean) ? {} : { shows: shows.map(Number).join('') }) });
  }

  const place = (v) => v.toArray().map((x) => round(x, 2));
  const once = (list) => (list.every((v) => JSON.stringify(v) === JSON.stringify(list[0])) ? list.slice(0, 1) : list); // what never changes is told once
  const own = names[0].map((n) => n.id);
  const said = names[0].map((n, i) => ({
    id: n.id,
    at: once(names.map((all) => place(all[i].at))),
    ...(n.spots?.length ? { spots: once(names.map((all) => all[i].spots.map(place))) } : {}),
    beside: once(names.map((all) => [round(all[i].dx, 0), round(all[i].dy, 0)])),
    near: n.near,
    ...(names.some((all) => all[i].state) ? { state: names.map((all) => all[i].state ?? '') } : {}),
  }));
  const view = { ...it.view, look: place(it.view.look) };
  // Where a small name points is looked for, or told by the model: { slot: { at: V(…), room: 0.4 } }. A place that moves is a list of places.
  const told = it.small ?? {};
  const close = [
    ...smallNames(thinned, it.view, small.filter((one) => !own.includes(one) && !told[one])),
    ...Object.entries(told).map(([id, n]) => ({ id, room: 0.5, ...n })),
  ].map(({ at, beside, ...n }) => ({ ...n, ...(beside ? { beside: once(sides[n.id] ?? [beside]) } : {}), at: moves[n.id] ? once(moves[n.id].map(place)) : [place(at)] }));
  const packed = stream.packed();
  return { model: { v: 1, id, moments: MOMENTS, steps, fine: FINE, floor: it.floor, view, names: said, small: close, signs, ...(free.length ? { free: free.map((one) => ({ ...one, at: place(one.at) })) } : {}), ...(simplified ? { simplified } : {}), ...(times ? { times } : {}), pieces, lines, numbers: stream.all.length, data: packed.toString('base64') }, faces, points };
}

if (import.meta.filename === process.argv[1]) {
  await thinner.ready;
  for (const name of process.argv.slice(2)) {
    const from = performance.now();
    const picture = JSON.parse(readFileSync(new URL(`../src/pictures/${name}.json`, import.meta.url), 'utf8'));
    const { model, faces, points } = bake((await import(`./${name}.js`)).make(), name, { small: picture.parts.filter((p) => p.small).map((p) => p.id) });
    const text = JSON.stringify(model);
    writeFileSync(new URL(`../src/pictures/models/${name}.json`, import.meta.url), `${text}\n`);
    console.log(`${name}: ${faces} faces, ${points} points, ${model.pieces.length} parts, ${model.lines.length} lines, ${Math.round(text.length / 1000)} KB (${Math.round(deflateRawSync(text).length / 1000)} zipped), ${((performance.now() - from) / 1000).toFixed(1)} s`);
  }
}
