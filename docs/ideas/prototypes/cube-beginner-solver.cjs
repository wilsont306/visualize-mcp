// Prototype: solve a random cube stage by stage with ONLY beginner-method moves, to see whether
// "teach the beginner method on the learner's own cube" is computable in the browser.
const Cube = require(process.argv[2]);
const FACES = ['U','R','F','D','L','B'];
const turns = (f) => [f, f + "'", f + '2'];
const shift = (alg, k) => alg.replace(/[FRBL]/g, (c) => 'FRBL'[('FRBL'.indexOf(c) + k) % 4]);
const variants = (alg) => [0,1,2,3].map((k) => shift(alg, k));
const U = ['U', "U'", 'U2'];
// Stage goals on cubejs pieces. D = first layer (white), U = last layer (yellow).
const edgeOk = (c, i) => c.ep[i] === i && c.eo[i] === 0;
const cornerOk = (c, i) => c.cp[i] === i && c.co[i] === 0;
const cross = (c, n) => [5,4,7,6].slice(0, n).every((i) => edgeOk(c, i));
const stages = [
  ...[1,2,3,4].map((n) => ({ name: `cross edge ${n}`, goal: (c) => cross(c, n), moves: FACES.flatMap(turns), depth: 7 })),
  ...[1,2,3,4].map((n) => ({ name: `corner ${n}`, goal: (c) => cross(c, 4) && [4,5,6,7].slice(0, n).every((i) => cornerOk(c, i)),
      moves: [...U, ...variants("R U R' U'"), ...variants("U R U' R'")], depth: 8 })),
  ...[1,2,3,4].map((n) => ({ name: `middle edge ${n}`, goal: (c) => cross(c, 4) && [4,5,6,7].every((i) => cornerOk(c, i)) && [8,9,10,11].slice(0, n).every((i) => edgeOk(c, i)),
      moves: [...U, ...variants("U R U' R' U' F' U F"), ...variants("U' L' U L U F U' F'")], depth: 6 })),
  { name: 'yellow cross', goal: (c) => f2l(c) && [0,1,2,3].every((i) => c.eo[i] === 0), moves: [...U, "F R U R' U' F'"], depth: 6 },
  { name: 'yellow edges', goal: (c) => f2l(c) && [0,1,2,3].every((i) => edgeOk(c, i)), moves: [...U, ...variants("R U R' U R U2 R'")], depth: 5 },
  { name: 'place corners', goal: (c) => f2l(c) && [0,1,2,3].every((i) => edgeOk(c, i)) && [0,1,2,3].every((i) => c.cp[i] === i), moves: variants("U R U' L' U R' U' L"), depth: 4 },
  { name: 'twist corners', goal: (c) => c.isSolved(), moves: [...U, "R' D' R D"], depth: 26 },
];
function f2l(c) { return cross(c, 4) && [4,5,6,7].every((i) => cornerOk(c, i)) && [8,9,10,11].every((i) => edgeOk(c, i)); }
// Breadth-first over the stage's moves (each "move" is a named move or algorithm).
function search(start, stage) {
  if (stage.goal(start)) return [];
  if (stage.name === 'twist corners') return twist(start);
  let frontier = [{ c: start, path: [] }];
  const seen = new Set([key(start)]);
  for (let d = 0; d < stage.depth; d++) {
    const next = [];
    for (const { c, path } of frontier) for (const m of stage.moves) {
      if (path.length && sameFace(path[path.length - 1], m)) continue;
      const n = c.clone(); n.move(m);
      const k = key(n); if (seen.has(k)) continue; seen.add(k);
      const p = [...path, m];
      if (stage.goal(n)) return p;
      next.push({ c: n, path: p });
    }
    frontier = next;
  }
  return null;
}
// The last stage, done as beginners do it: twist each top corner with (R' D' R D) x2 or x4, then U to bring the next.
function twist(c) {
  const path = []; c = c.clone();
  for (let k = 0; k < 4; k++) {
    let n = 0; while (c.co[0] !== 0 && n < 3) { c.move("R' D' R D R' D' R D"); path.push("R' D' R D R' D' R D"); n++; }
    c.move('U'); path.push('U');
  }
  while (!c.isSolved() && path.length < 60) { c.move('U'); path.push('U'); }
  return c.isSolved() ? path : null;
}
const sameFace = (a, b) => a.length <= 2 && b.length <= 2 && a[0] === b[0];
const key = (c) => c.cp.join() + c.co.join() + c.ep.join() + c.eo.join();
let fails = 0, tot = 0, worst = 0, algs = 0;
const N = Number(process.argv[3] || 30);
for (let i = 0; i < N; i++) {
  let c = Cube.random();
  const t = Date.now();
  let ok = true;
  for (const s of stages) {
    const p = search(c, s);
    if (!p) { ok = false; console.log('stuck at', s.name); break; }
    for (const m of p) c.move(m);
    algs += p.length;
  }
  const ms = Date.now() - t; tot += ms; worst = Math.max(worst, ms);
  if (!ok || !c.isSolved()) fails++;
}
console.log({ cubes: N, fails, avgMs: Math.round(tot / N), worstMs: worst, stepsPerSolve: Math.round(algs / N) });
