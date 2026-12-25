// Where research briefs (and, locally, lesson files) are kept.
import { mkdir, mkdtemp, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, posix, win32 } from 'node:path';
import { COMMONS } from './media/commons.js';

// Where a local server keeps research unless it is told otherwise: a folder of its own in the user's data folder, which
// each system has in its own place. Null when the user's home can't be told. (A fixed name in the shared temporary
// directory would not do: another user could make it first.)
export function userDataDir({ platform = process.platform, env = process.env, home = homedir } = {}) {
  const path = platform === 'win32' ? win32 : posix;
  let own = '';
  try {
    own = home();
  } catch {
    // a user with no home folder
  }
  const places = {
    win32: [env.LOCALAPPDATA, path.join(own, 'AppData', 'Local')],
    darwin: [path.join(own, 'Library', 'Application Support')],
    other: [env.XDG_DATA_HOME, path.join(own, '.local', 'share')],
  };
  const data = (places[platform] ?? places.other).find((p) => p && path.isAbsolute(p));
  return data ? path.join(data, 'learn-mcp') : null;
}

// What Wikimedia Commons said about photos, by file name: in memory for as long as COMMONS.days says, so the lesson asks for a photo the model has
// just seen only once. Each of the stores here has one of its own.
function photoMemory({ max = 2000, now = Date.now } = {}) {
  const photos = new Map(); // name -> { facts, at }, oldest first
  return {
    async savePhoto(name, facts) {
      photos.delete(name);
      photos.set(name, { facts, at: now() });
      while (photos.size > max) photos.delete(photos.keys().next().value);
    },
    async loadPhoto(name) {
      const kept = photos.get(name);
      return kept && now() - kept.at < COMMONS.days * 24 * 60 * 60 * 1000 ? kept.facts : null;
    },
  };
}

// Local: briefs are kept in dir, on hostedStore's terms (30 days), so a student can come back to one after a restart.
// Where dir can't be made or written, or there is none, they go to a private temporary directory, one per server
// process, and last as long as the server does. Each lesson is also written there, as a standalone page the student can
// open in a browser.
export function localStore({ dir = null } = {}) {
  let temp;
  const getTemp = () =>
    (temp ??= mkdtemp(join(tmpdir(), 'learn-mcp-')).catch((err) => {
      temp = undefined;
      throw err;
    }));
  // Writes a file there and returns its path. If the directory was removed while the server ran, makes a new one once.
  async function save(name, data) {
    for (let attempt = 1; ; attempt++) {
      const d = getTemp();
      const file = join(await d, name);
      try {
        await writeFile(file, data, { flag: 'wx', mode: 0o600 });
        return file;
      } catch (err) {
        if (err.code !== 'ENOENT' || attempt > 1) throw err;
        if (temp === d) temp = undefined;
      }
    }
  }
  const kept = dir ? hostedStore({ dir }) : null;
  kept?.ready.catch(() => {}); // saveBrief meets the same error, and turns to the temporary directory
  const briefs = new Map(); // id -> brief, for those in the temporary directory
  return {
    ...photoMemory(),
    async saveBrief(id, brief) {
      if (kept) {
        try {
          return await kept.saveBrief(id, brief);
        } catch {
          // dir can't be made or written
        }
      }
      await save(`${id}.json`, JSON.stringify(brief));
      briefs.set(id, brief);
    },
    loadBrief: async (id) => briefs.get(id) ?? (await kept?.loadBrief(id)) ?? null,
    saveLesson: save,
  };
}

// Hosted: many people share one server, so briefs are kept for a while and then dropped, oldest first past a cap.
// With dir, they are also written there, so a restart (or a deploy) does not lose them; without it they live in memory
// only. ready settles once dir is made, or can't be; the briefs in it that are past their days are then deleted in the
// background. No lesson files: a hosted page is shown only in the chat.
export function hostedStore({ dir = null, max = 5000, days = 30, now = Date.now } = {}) {
  const ttl = days * 24 * 60 * 60 * 1000;
  const briefs = new Map(); // id -> { brief, at }, oldest first
  const fresh = (at) => now() - at < ttl;
  const ready = dir ? mkdir(dir, { recursive: true, mode: 0o700 }).then(() => void deleteOld()) : null;
  // Only files named as learn.js names a brief (r- and 24 hex digits): dir may hold other things of the user's.
  async function deleteOld() {
    const files = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const file of files.filter((f) => f.isFile() && /^r-[0-9a-f]{24}\.json$/.test(f.name))) {
      const path = join(dir, file.name);
      try {
        if (!fresh((await stat(path)).mtimeMs)) await unlink(path);
      } catch {
        // deleted by another server, or not allowed: the rest still go
      }
    }
  }
  function remember(id, brief, at) {
    briefs.delete(id);
    briefs.set(id, { brief, at });
    while (briefs.size > max) briefs.delete(briefs.keys().next().value);
  }
  return {
    ...photoMemory({ now }),
    ready,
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
