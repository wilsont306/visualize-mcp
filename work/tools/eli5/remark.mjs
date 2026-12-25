// remark.mjs [files…]: what the worktree's plain.js says of each lesson, and how long it takes.
import { readFileSync, existsSync } from 'node:fs';
const W = process.env.TREE ?? '/home/user/work/wt/eli5';
const { hardSentences, plainNotes, everyday } = await import(`${W}/src/lesson/plain.js`);
const S = '/home/user/work';
export const FILES = [
  ...['balisong-y2k', 'quicksort', 'python-basics'].map((n) => `${S}/wt/next/docs/examples/${n}.json`),
  ...['sn2', 'cell', 'sort', 'area', 'pyramid', 'salt'].map((n) => `${S}/lessons/${n}/lesson.json`),
  ...['bowline', 'joins', 'tides'].map((n) => `${S}/improve/make/${n}/lesson.json`),
];
const files = process.argv.length > 2 ? process.argv.slice(2) : FILES;
for (const f of files) {
  const it = JSON.parse(readFileSync(f, 'utf8'));
  const lesson = it.lesson ?? it;
  const dir = f.replace(/\/[^/]*$/, '');
  let brief = it.research;
  for (const n of ['brief.json', 'research.json']) if (!brief && existsSync(`${dir}/${n}`)) brief = JSON.parse(readFileSync(`${dir}/${n}`, 'utf8'));
  const t = performance.now();
  const hard = hardSentences(lesson, brief?.research ?? brief);
  console.log(`\n== ${f.replace(S, '')}: ${hard.length} (${(performance.now() - t).toFixed(0)} ms)`);
  if (process.env.NOTES) console.log(plainNotes(lesson, brief).join('\n'));
  else for (const h of hard) console.log(`- ${h.where}: ${h.sentence}\n     ${h.why.join('; ')}`);
}
if (!process.env.NOTES) {
  const no = ['atom', 'cell', 'molecule', 'electron', 'proton', 'pivot', 'index', 'mutable', 'variable', 'function', 'vesicle', 'hydroxide', 'membrane', 'integral', 'derivative', 'tangent', 'photosynthesis', 'chlorophyll', 'ribosome', 'enzyme', 'nucleus', 'ion', 'isotope', 'recursion', 'algorithm', 'array', 'conductor', 'commutator', 'momentum', 'velocity', 'entropy', 'catalyst', 'capacitor', 'resistor', 'amplitude', 'frequency', 'gradient', 'mitosis', 'chromosome', 'subjunctive', 'conjugation', 'inflation', 'principal', 'tectonic', 'magma', 'embouchure', 'arpeggio', 'comparison', 'partition', 'substitution', 'protein', 'pancreas', 'hydrogen', 'carbon', 'bromine'];
  const yes = ['umbrella', 'grandmother', 'halfway', 'moved', 'mover', 'happier', 'unlocked', 'fingertips', 'stopped', 'backwards', 'heaviest', 'seafront', 'queue', 'tug', 'swing', 'rope', 'pocket', 'squeezed', 'wobbly', 'leftmost', 'untied', 'carries', 'knives', 'leaves', 'slippery', 'upside', 'together', 'something', 'happening', 'shuffled', 'neighbour', 'neighbours', 'biggest', 'tidying', 'watches', 'boxes', 'cupboards', 'doorway', 'seesaw'];
  console.log('\ncourse words taken for everyday:', no.filter((w) => everyday(w)).join(', ') || 'none');
  console.log('everyday words not known:', yes.filter((w) => !everyday(w)).join(', ') || 'none');
}
