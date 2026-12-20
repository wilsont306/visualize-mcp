const path = process.argv[2];
const Cube = require(path);
let t = Date.now();
Cube.initSolver();
console.log('initSolver ms', Date.now() - t);
const times = [], lens = [];
for (let i = 0; i < 20; i++) {
  const c = Cube.random();
  t = Date.now();
  const s = c.solve();
  times.push(Date.now() - t);
  lens.push(s.split(' ').length);
}
console.log('solve ms avg', times.reduce((a,b)=>a+b)/times.length, 'max', Math.max(...times), 'moves avg', lens.reduce((a,b)=>a+b)/lens.length);
// facelet string round trip
const c = new Cube(); c.move("R U R' U'");
console.log('facelets', c.asString());
