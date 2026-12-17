// Where research briefs (and, locally, lesson files) are kept.
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Local: one private directory per server process. Briefs stay in memory and on disk; each lesson is also written as a
// standalone page the student can open in a browser.
export function localStore() {
  let dir;
  const getDir = () =>
    (dir ??= mkdtemp(join(tmpdir(), 'learn-mcp-')).catch((err) => {
      dir = undefined;
      throw err;
    }));
  // Writes a file and returns its path. If the directory was removed while the server ran, it makes a new one once.
  async function save(name, data) {
    for (let attempt = 1; ; attempt++) {
      const d = getDir();
      const file = join(await d, name);
      try {
        await writeFile(file, data, { flag: 'wx', mode: 0o600 });
        return file;
      } catch (err) {
        if (err.code !== 'ENOENT' || attempt > 1) throw err;
        if (dir === d) dir = undefined;
      }
    }
  }
  const briefs = new Map();
  return {
    async saveBrief(id, brief) {
      await save(`${id}.json`, JSON.stringify(brief));
      briefs.set(id, brief);
    },
    async loadBrief(id) {
      if (briefs.has(id)) return briefs.get(id);
      try {
        const brief = JSON.parse(await readFile(join(await getDir(), `${id}.json`), 'utf8'));
        briefs.set(id, brief);
        return brief;
      } catch {
        return null;
      }
    },
    saveLesson: save,
  };
}

// Hosted: many people share one server, so briefs are kept for a while and then dropped, oldest first past a cap.
// With dir, they are also written there, so a restart (or a deploy) does not lose them; without it they live in memory
// only. No lesson files: a hosted page is shown only in the chat.
export function hostedStore({ dir = null, max = 5000, days = 30, now = Date.now } = {}) {
  const ttl = days * 24 * 60 * 60 * 1000;
  const briefs = new Map(); // id -> { brief, at }, oldest first
  const ready = dir ? mkdir(dir, { recursive: true, mode: 0o700 }) : null;
  const fresh = (at) => now() - at < ttl;
  function remember(id, brief, at) {
    briefs.delete(id);
    briefs.set(id, { brief, at });
    while (briefs.size > max) briefs.delete(briefs.keys().next().value);
  }
  return {
    async saveBrief(id, brief) {
      const at = now();
      if (dir) {
        await ready;
        await writeFile(join(dir, `${id}.json`), JSON.stringify({ at, brief }), { flag: 'wx', mode: 0o600 });
      }
      remember(id, brief, at);
    },
    async loadBrief(id) {
      const kept = briefs.get(id);
      if (kept) return fresh(kept.at) ? kept.brief : (briefs.delete(id), null);
      if (!dir) return null;
      try {
        const { at, brief } = JSON.parse(await readFile(join(dir, `${id}.json`), 'utf8'));
        if (!fresh(at)) return null;
        remember(id, brief, at);
        return brief;
      } catch {
        return null;
      }
    },
  };
}
