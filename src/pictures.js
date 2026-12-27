// Reads the ready-made pictures in 3D, each a file in src/pictures/ named after it: { heart: { v: 1, id: 'heart', … }, … }.
// For Node: a Worker, which cannot read files, takes them in with its page (scripts/build-worker.js).
import { readdir, readFile } from 'node:fs/promises';

const DIR = new URL('./pictures/', import.meta.url);

export async function readPictures() {
  const files = (await readdir(DIR)).filter((file) => file.endsWith('.json')).sort();
  return Object.fromEntries(await Promise.all(files.map(async (file) => [file.slice(0, -'.json'.length), JSON.parse(await readFile(new URL(file, DIR), 'utf8'))])));
}
