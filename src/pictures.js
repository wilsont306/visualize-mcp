// Reads the ready-made pictures in 3D, each a file in src/pictures/ named after it: { heart: { v: 1, id: 'heart', … }, … }.
// For Node: a Worker, which cannot read files, takes them in with its page (scripts/build-worker.js).
import { readdir, readFile } from 'node:fs/promises';

const DIR = new URL('./pictures/', import.meta.url);

/** The 3D models some of them have, made ahead by models/bake.js: { heart: '{…}', … }, as text, for they go to the page as they are. Where they aren't read ahead, a function that gives the text may stand in its place. */
export async function readModels() {
  const dir = new URL('./models/', DIR);
  const files = (await readdir(dir)).filter((file) => file.endsWith('.json')).sort();
  return Object.fromEntries(await Promise.all(files.map(async (file) => [file.slice(0, -'.json'.length), (await readFile(new URL(file, dir), 'utf8')).trim()])));
}

export async function readPictures() {
  const files = (await readdir(DIR)).filter((file) => file.endsWith('.json')).sort();
  return Object.fromEntries(await Promise.all(files.map(async (file) => [file.slice(0, -'.json'.length), JSON.parse(await readFile(new URL(file, DIR), 'utf8'))])));
}
