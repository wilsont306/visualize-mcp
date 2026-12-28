// Where research briefs and lessons are kept.
import { lstat, mkdir, mkdtemp, readdir, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, posix, win32 } from 'node:path';
import { photoMemory } from './media/commons.js';

const DAYS = 30; // how long research is kept, and each lesson's page on the student's own computer
const DAY = 24 * 60 * 60 * 1000;

// The files Visualize makes, by the names it gives them: a brief (r- and 24 hex digits), a lesson behind a link (l- and 32) and
// a lesson's page. Nothing else is ever deleted: a folder may hold other things of the user's.
const BRIEF_FILE = /^r-[0-9a-f]{24}\.json$/;
const LESSON_FILE = /^l-[0-9a-f]{32}\.json$/;
const PAGE_FILE = /^lesson-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.html$/;
// Deletes those of dir that were written before a time.
async function deleteOld(dir, before) {
  const files = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const file of files.filter((f) => f.isFile() && [BRIEF_FILE, LESSON_FILE, PAGE_FILE].some((ours) => ours.test(f.name)))) {
    const path = join(dir, file.name);
    try {
      if ((await lstat(path)).mtimeMs <= before) await unlink(path);
    } catch {
      // deleted by another server, or not allowed: the rest still go
    }
  }
}
// The same in the private temporary folders of earlier servers of this user, and the folder too once it is empty and no
// server can be about to write to it.
const TEMP = 'learn-mcp-';
async function deleteOldTemps(root, before) {
  const all = await readdir(root, { withFileTypes: true }).catch(() => []);
  for (const { name } of all.filter((f) => f.isDirectory() && /^learn-mcp-[A-Za-z0-9]{6}$/.test(f.name))) {
    const dir = join(root, name);
    try {
      const { uid, mtimeMs } = await lstat(dir);
      if (process.getuid && uid !== process.getuid()) continue;
      await deleteOld(dir, before);
      if (mtimeMs <= before) await rmdir(dir);
    } catch {
      // not empty, or not allowed
    }
  }
}
// Once a day, for as long as the server runs (it does not keep it running).
const daily = (clean) => void setInterval(clean, DAY).unref();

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

// Local: briefs are kept in dir, on hostedStore's terms (30 days), so a student can come back to one after a restart.
// Where dir can't be made or written, or there is none, they go to a private temporary directory, one per server
// process, and last as long as the server does. Each lesson is also written there, as a standalone page the student can
// open in a browser. What is older than 30 days is deleted at each start and once a day, there too.
export function localStore({ dir = null, now = Date.now, temps = tmpdir() } = {}) {
  const old = () => now() - DAYS * DAY;
  const clean = () => deleteOldTemps(temps, old());
  const cleaned = clean(); // settles once the first round is over
  daily(clean);
  let temp;
  const getTemp = () =>
    (temp ??= mkdtemp(join(temps, TEMP)).catch((err) => {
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
  const kept = dir ? hostedStore({ dir, now }) : null;
  kept?.ready.catch(() => {}); // saveBrief meets the same error, and turns to the temporary directory
  const briefs = new Map(); // id -> { brief, at }, for those in the temporary directory
  return {
    ...photoMemory(),
    cleaned,
    keeps: { days: DAYS, where: "on the student's own computer" },
    async saveBrief(id, brief) {
      if (kept) {
        try {
          return await kept.saveBrief(id, brief);
        } catch {
          // dir can't be made or written
        }
      }
      await save(`${id}.json`, JSON.stringify(brief));
      briefs.set(id, { brief, at: now() });
    },
    async loadBrief(id) {
      const own = briefs.get(id);
      if (own) return own.at > old() ? own.brief : (briefs.delete(id), null);
      return (await kept?.loadBrief(id)) ?? null;
    },
    saveLesson: save,
  };
}

// Hosted: many people share one server, so briefs and lessons are kept for a while and then dropped, oldest first past a cap.
// With dir, they are also written there, so a restart (or a deploy) does not lose them; without it they live in memory
// only. ready settles once dir is made, or can't be; those past their days are then deleted in the background, and again
// once a day. In memory there are at most max of them, and as many as make up MEMORY letters. A lesson is kept as data, for
// the page behind its link (link.js).
const MEMORY = 100e6;
export function hostedStore({ dir = null, max = 5000, days = DAYS, now = Date.now, memory = MEMORY } = {}) {
  const ttl = days * DAY;
  const all = new Map(); // name -> { value, at, size }, oldest first
  let held = 0; // letters, in all of them
  const forget = (name) => {
    held -= all.get(name)?.size ?? 0;
    all.delete(name);
  };
  const fresh = (at) => now() - at < ttl;
  const clean = () => {
    for (const [name, { at }] of all) if (!fresh(at)) forget(name);
    return dir ? deleteOld(dir, now() - ttl) : undefined;
  };
  daily(clean);
  const ready = dir ? mkdir(dir, { recursive: true, mode: 0o700 }).then(() => void clean()) : null;
  function remember(name, value, at, size) {
    forget(name);
    all.set(name, { value, at, size });
    held += size;
    while (all.size > max || (held > memory && all.size > 1)) forget(all.keys().next().value);
  }
  // kind: what the value is called in its file.
  async function keep(kind, name, value) {
    const at = now();
    if (dir) {
      await ready;
      await writeFile(join(dir, `${name}.json`), JSON.stringify({ at, [kind]: value }), { flag: 'wx', mode: 0o600 });
    }
    remember(name, value, at, JSON.stringify(value).length);
  }
  async function load(kind, name) {
    const kept = all.get(name);
    if (kept && fresh(kept.at)) return kept.value;
    forget(name);
    if (!dir) return null;
    const path = join(dir, `${name}.json`);
    try {
      const text = await readFile(path, 'utf8');
      const { at, [kind]: value } = JSON.parse(text);
      if (!fresh(at)) return await unlink(path).then(() => null);
      remember(name, value, at, text.length);
      return value;
    } catch {
      return null;
    }
  }
  return {
    ...photoMemory({ now }),
    ready,
    keeps: { days, where: 'on the server, under ids nobody can guess' },
    saveBrief: (id, brief) => keep('brief', id, brief),
    loadBrief: (id) => load('brief', id),
    keepLesson: (id, lesson) => keep('lesson', `l-${id}`, lesson),
    loadLesson: (id) => load('lesson', `l-${id}`),
  };
}
