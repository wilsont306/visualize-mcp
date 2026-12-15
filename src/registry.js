// Finds the templates: each folder in src/templates is one, with a physics.js and a scene.js. Adding a template
// is adding a folder; nothing here, in the server, the page builder or the shared tests names one.
import { readdir } from 'node:fs/promises';
import { makeCatalog } from './core/catalog.js';

export const TEMPLATES_DIR = new URL('./templates/', import.meta.url);

// Folders in name order, so the tool description and the enum come out the same on every machine.
export async function discover(dir = TEMPLATES_DIR) {
  const listing = await readdir(dir, { withFileTypes: true });
  const names = listing.filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const entries = [];
  for (const name of names) {
    const folder = new URL(`${name}/`, dir);
    try {
      const [physics, scene] = await Promise.all([import(new URL('physics.js', folder)), import(new URL('scene.js', folder))]);
      entries.push({ name, physics, scene, folder });
    } catch (err) {
      throw new Error(`template "${name}": ${err.message}`, { cause: err });
    }
  }
  return makeCatalog(entries);
}

export const catalog = await discover();
export const { TEMPLATES, SPECS, get, withDefaults, checkParams, resultRows, liveRows, liveScales, lesson, sheet } = catalog;
