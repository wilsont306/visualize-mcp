// Photos for lessons, from Wikimedia Commons: free to reuse with credit, and served from Wikimedia's own image hosts.
// Before the lesson, lookForPhotos (the find_photos tool) shows the model photos to choose from: by a few words or by
// name, each with what Commons says it shows and a small copy of it. A lesson names a photo by its exact Commons file
// name, or by words to search Commons with. When the lesson is taught, findPhotos looks each one up: it checks the file
// exists, gets a sized image address, and the author and licence for the credit line. A file that does not exist is a
// problem the model fixes, like any other. If Commons cannot be reached, named files are still shown (unchecked, credited
// to Commons with a link) and searched ones are left out.

import { cleanText, fileName, IMAGE_FILE } from '../lesson/check.js';
import { clip, quoted } from '../page/asks.js';

export const COMMONS = {
  api: 'https://commons.wikimedia.org/w/api.php',
  // Where photos come from, for the page and for the small copies: the redirect for unchecked files, then the image hosts.
  domains: ['https://commons.wikimedia.org', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org'],
  width: 960,
  timeout: 8000,
};
// What find_photos shows: up to 6 photos, each with a copy 250 px wide (one of Wikimedia's standard widths) of a type
// Claude reads. All the copies together are at most 120,000 characters of base64, since claude.ai and Claude Desktop put
// a reply of about 150,000 in a file instead. A copy over 3,000 px tall is left out too: Claude refuses a chat with more
// than 20 pictures when it holds one.
export const LOOK = { photos: 6, width: 250, height: 3000, characters: 120_000, types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] };
// Wikimedia asks every client to say who it is.
const USER_AGENT = 'learn-mcp (https://github.com/wilsont306/visualize-mcp)';
const HEADERS = { 'user-agent': USER_AGENT, 'api-user-agent': USER_AGENT };
const slug = (name) => encodeURIComponent(name.replace(/ /g, '_'));
export const filePage = (name) => `https://commons.wikimedia.org/wiki/File:${slug(name)}`;
export const filePath = (name, width = COMMONS.width) => `https://commons.wikimedia.org/wiki/Special:FilePath/${slug(name)}?width=${width}`;

// Every photo a lesson asks for, as [key, image, place]. The key says where it goes: "lesson" (the goal), or a block's
// id and a number, "<block id>:<n>": 0 for a note's photo, the step's index for a step of a how-to. A block's key has
// the colon whatever the block is called, so no block's photo can take the goal's. place says where it is in words, for
// a problem or a note.
export function photoRefs(lesson) {
  const refs = [];
  if (lesson?.image) refs.push(['lesson', lesson.image, "The lesson's photo"]);
  for (const b of lesson?.blocks ?? []) {
    if (b?.type === 'note' && b.image) refs.push([`${b.id}:0`, b.image, `Block "${b.id}"'s photo`]);
    // A question's or problem's own, and its new case's.
    (b?.type === 'quiz' ? b.questions : b?.type === 'practice' ? b.problems : undefined)?.forEach((q, i) => {
      const place = `Block "${b.id}", ${b.type === 'quiz' ? 'question' : 'problem'} ${i + 1}'s`;
      if (q?.image) refs.push([`${b.id}:${i}`, q.image, `${place} photo`]);
      if (q?.again?.image) refs.push([`${b.id}:${i}:again`, q.again.image, `${place} photo in "again"`]);
    });
    if (b?.type === 'steps') (b.items ?? []).forEach((s, i) => s?.image && refs.push([`${b.id}:${i}`, s.image, `Block "${b.id}", step ${i + 1}'s photo`]));
  }
  return refs;
}

// Text from the HTML Commons uses for authors and descriptions ("<a href=…>Jane Doe</a>"), as a reader sees it there: on
// one line, with entities read, without styles, hidden elements or characters that no one sees (cleanText). Only the
// start of a very long one is read.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const LONGEST = 10_000;
// A character by its name or its code (&amp; &#38; &#x26;). One that stands for no character stays as it is written.
function entity(written, e) {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? written;
  const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : written;
}
// A tag: the "/" of an end tag, its name, and the rest of it. The last one can be cut short.
const TAG = /<(\/?)([a-z!?][^\s/>]*)([^>]*)(?:>|$)/gi;
// Comments, and the elements that hold nothing: Commons writes these with no end tag.
const ALONE = /^(?:[!?].*|area|br|col|hr|img|input|link|meta)$/;
// The text between the tags, without that of hidden elements. One with no end tag hides nothing, unless the text was cut
// before its end (cut): then it hides all that is left. It goes from tag to tag once and keeps the text in pieces, so its
// time grows evenly with the text, however long. Anyone can write a description, and a pattern that looks for an end from
// every "<" took seconds over one made for it, with nobody else answered meanwhile.
function visible(html, cut) {
  const pieces = [];
  const open = []; // the elements it is in, each with its name and, when it is hidden, how many pieces come before it
  const count = new Map(); // how many of each name are open
  let at = 0;
  for (const match of html.matchAll(TAG)) {
    const [tag, end, written, rest] = match;
    pieces.push(html.slice(at, match.index));
    at = match.index + tag.length;
    const name = written.toLowerCase();
    if (ALONE.test(name)) continue;
    if (!end) {
      // An empty <li> comes without an end tag: the next one takes its place.
      if (name === 'li' && open.at(-1)?.name === name) open.pop();
      else count.set(name, (count.get(name) ?? 0) + 1);
      open.push({ name, before: /\bdisplay:\s*none\b/i.test(rest) ? pieces.length : undefined });
    } else if (count.get(name)) {
      // What is still open in the element ends with it.
      let last;
      do {
        last = open.pop();
        count.set(last.name, count.get(last.name) - 1);
      } while (last.name !== name);
      pieces.length = last.before ?? pieces.length;
    }
  }
  const hiding = cut && open.find((e) => e.before !== undefined);
  return (hiding ? pieces.slice(0, hiding.before) : [...pieces, html.slice(at)]).join(' ');
}
function plain(html) {
  const whole = String(html ?? '');
  const read = whole.slice(0, LONGEST).replace(/<style\b[\s\S]*?(?:<\/style>|$)/gi, ' ');
  const text = visible(read, whole.length > LONGEST).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, entity);
  return cleanText(text)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

const nameOf = (page) => page.title.replace(/^File:/, '');
// What Commons says a photo shows, in about 200 characters; null when it says nothing.
const saysOf = (page) => clip(plain(page.imageinfo[0].extmetadata?.ImageDescription?.value), 200) || null;
// Who made it and its licence, for the credit. When a file names no author, Commons says who it takes it to be, in a
// sentence that reads like an error; the credit is the name in it.
const ASSUMED = /^No machine-readable author provided\. (.+) assumed \(based on copyright claims\)\.$/;
// The first 120 characters, without half of one at the end.
const start = (text) => text.slice(0, 120).replace(/[\uD800-\uDBFF]$/, '') || null;
function creditOf(page) {
  const meta = page.imageinfo[0].extmetadata ?? {};
  return {
    author: start(plain(meta.Artist?.value).replace(ASSUMED, '$1')),
    license: start(plain(meta.LicenseShortName?.value)),
    licenseUrl: meta.LicenseUrl?.value || null,
  };
}
function fromPage(page, image) {
  const info = page.imageinfo[0];
  return {
    file: nameOf(page),
    src: info.thumburl ?? info.url,
    page: info.descriptionurl ?? filePage(nameOf(page)),
    width: info.thumbwidth ?? info.width ?? null,
    height: info.thumbheight ?? info.height ?? null,
    ...creditOf(page),
    alt: image.alt,
    caption: image.caption ?? null,
  };
}
const isPicture = (page) => Boolean(page?.imageinfo?.[0]) && /^image\//.test(page.imageinfo[0].mime ?? '');
// A picture a lesson can name: Commons also counts a scanned book (.djvu) as one.
const isPhoto = (page) => isPicture(page) && IMAGE_FILE.test(nameOf(page));

// ---- Asking Commons ------------------------------------------------------------------------------------------------

async function ask(params, fetchImpl) {
  const url = new URL(COMMONS.api);
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: '2', ...params })) url.searchParams.set(k, String(v));
  const res = await fetchImpl(url, { headers: HEADERS, signal: AbortSignal.timeout(COMMONS.timeout) });
  if (!res.ok) throw Object.assign(new Error(`it answered ${res.status}`), { status: res.status });
  const answer = await res.json();
  // Commons also answers 200 with an error in the body, for example when its search is too busy.
  if (answer.error) throw new Error(`it answered ${answer.error.code}`);
  return answer;
}
// What to ask about each file, with the address of a copy of the width given.
const about = (width) => ({ prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: width, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription', iiextmetadatalanguage: 'en' });

// Files by name, up to 50 in one request: a map from each name given to its page, or to null when there is no such file.
// Commons may normalise a name, or follow a redirect, so each name is followed to the page it leads to.
async function pagesNamed(names, width, fetchImpl) {
  const found = new Map();
  for (let i = 0; i < names.length; i += 50) {
    const batch = names.slice(i, i + 50);
    const { query } = await ask({ ...about(width), redirects: 1, titles: batch.map((n) => `File:${n}`).join('|') }, fetchImpl);
    const leads = new Map([...(query?.normalized ?? []), ...(query?.redirects ?? [])].map(({ from, to }) => [from, to]));
    const pages = new Map((query?.pages ?? []).map((page) => [page.title, page]));
    for (const name of batch) {
      let title = `File:${name}`;
      for (let hops = 0; hops < leads.size && leads.has(title); hops++) title = leads.get(title);
      const page = pages.get(title);
      found.set(name, page?.imageinfo && !page.missing ? page : null);
    }
  }
  return found;
}

// The pictures among the first files a search finds, best match first.
async function picturesFor(words, { width, first }, fetchImpl) {
  const { query } = await ask({ ...about(width), generator: 'search', gsrnamespace: 6, gsrlimit: first, gsrsearch: words }, fetchImpl);
  return (query?.pages ?? []).filter(isPicture).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}

// ---- Before the lesson: photos to choose from ------------------------------------------------------------------------

// Bytes as base64, with btoa, which Node and Cloudflare Workers both have. Each piece is a multiple of three bytes, so
// the pieces join up. apply takes a fifth of the processor time that spreading the bytes does; on Cloudflare's free plan a
// request has about 10 ms.
function base64(bytes) {
  const piece = 3 * 8192;
  let out = '';
  for (let i = 0; i < bytes.length; i += piece) out += btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + piece)));
  return out;
}

// A photo's small copy, as { data (base64), type }. Throws when there is none to show, with the reason.
async function smallCopy({ thumburl, url, thumbheight, height }, fetchImpl) {
  const src = new URL(thumburl ?? url);
  if (!COMMONS.domains.includes(src.origin)) throw new Error('it is not on Wikimedia');
  // A file narrower than the width asked for comes as it is, though Commons gives its height as if it were scaled up.
  if (Math.min(thumbheight, height) > LOOK.height) throw new Error('it is too big');
  // A redirect could lead anywhere, so none is followed.
  const res = await fetchImpl(src, { headers: HEADERS, redirect: 'manual', signal: AbortSignal.timeout(COMMONS.timeout) });
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!res.ok || !LOOK.types.includes(type)) {
    await res.body?.cancel();
    throw new Error(res.ok ? `it came as ${type || 'no type'}, not as a picture` : `Wikimedia answered ${res.status}`);
  }
  const bytes = new Uint8Array(LOOK.characters * (3 / 4));
  let size = 0;
  for await (const part of res.body ?? []) {
    if (size + part.length > bytes.length) throw new Error('it is too big'); // the rest is not fetched
    bytes.set(part, size);
    size += part.length;
  }
  if (!size) throw new Error('it is empty');
  return { data: base64(bytes.subarray(0, size)), type };
}

// Photos to choose from, for up to three searches, or for up to six exact file names. Returns { photos, notes }: each
// photo is { file, says, width, height, moves, author, license, searched, picture, without }, where moves is true for a
// GIF, searched is the words that found it, picture is its small copy, and without says why there is none; notes say
// which names and which searches gave nothing. Throws when Commons could not be reached at all.
export async function lookForPhotos({ search = [], files = [] }, { fetch: fetchImpl = globalThis.fetch } = {}) {
  const notes = [];
  const lists = []; // { pages, words }: the files named, or what each search found
  if (files.length) {
    const names = [...new Set(files.map(fileName))];
    const found = await pagesNamed(names, LOOK.width, fetchImpl);
    for (const name of names) {
      if (!found.get(name)) notes.push(`There is no file "${name}" on Wikimedia Commons.`);
      else if (!isPhoto(found.get(name))) notes.push(`"${name}" on Wikimedia Commons is not a picture a lesson can show.`);
    }
    lists.push({ pages: names.map((name) => found.get(name)).filter(isPhoto) });
  }
  let failed;
  for (const words of search) {
    try {
      if (failed?.status === 429) throw failed; // "too many requests" asks for a pause, so the others are not sent
      const pages = (await picturesFor(words, { width: LOOK.width, first: 20 }, fetchImpl)).filter(isPhoto);
      if (!pages.length) notes.push(`Wikimedia Commons has no picture for "${words}".`);
      lists.push({ pages, words });
    } catch (err) {
      failed = err;
      notes.push(`The search for "${words}" on Wikimedia Commons failed (${err.message}).`);
    }
  }
  if (!lists.length) throw failed;

  // Searches take turns, so each has its best matches in. A photo that two of them find is there once.
  const chosen = new Map();
  const turns = Math.max(...lists.map(({ pages }) => pages.length));
  for (let i = 0; i < turns; i++) {
    for (const { pages, words } of lists) {
      const page = pages[i];
      if (page && !chosen.has(page.title) && chosen.size < LOOK.photos) chosen.set(page.title, { page, words });
    }
  }
  const photos = await Promise.all(
    [...chosen.values()].map(async ({ page, words }) => {
      const { width, height, mime } = page.imageinfo[0];
      const photo = { file: nameOf(page), says: saysOf(page), width, height, moves: mime === 'image/gif', ...creditOf(page), searched: words ?? null, picture: null, without: null };
      try {
        photo.picture = await smallCopy(page.imageinfo[0], fetchImpl);
      } catch (err) {
        photo.without = err.message;
      }
      return photo;
    }),
  );
  // All the copies together stay within what a chat takes: the smallest go in first, so the biggest are left out.
  let room = LOOK.characters;
  for (const photo of photos.filter((p) => p.picture).sort((a, b) => a.picture.data.length - b.picture.data.length)) {
    room -= photo.picture.data.length;
    if (room >= 0) continue;
    photo.picture = null;
    photo.without = 'it is too big to send with the others; give its name in "files" to see it on its own';
  }
  return { photos, notes };
}

// ---- When the lesson is taught -----------------------------------------------------------------------------------------

// Looks up every photo the lesson asks for. Returns { media: { key: photo }, says: [...], problems: [...], notes: [...] }:
// says is what Commons says each photo shows, beside where the lesson uses it; problems refuse the lesson (a file that
// does not exist); notes are told to the model (Commons could not be reached, a search found nothing).
export async function findPhotos(lesson, { fetch: fetchImpl = globalThis.fetch } = {}) {
  const refs = photoRefs(lesson);
  const media = {};
  const says = [];
  const problems = [];
  const notes = [];
  const use = (key, place, page, image) => {
    media[key] = fromPage(page, image);
    const words = saysOf(page);
    says.push(`${place}, "${media[key].file}": ${words ? quoted(words) : 'Commons says nothing about it'}`);
  };

  let found; // file name as given -> page, or null when it does not exist; undefined when Commons was not reached
  try {
    found = await pagesNamed([...new Set(refs.filter(([, r]) => r.file).map(([, r]) => fileName(r.file)))], COMMONS.width, fetchImpl);
  } catch (err) {
    notes.push(`Wikimedia Commons could not be reached (${err.message}), so the named photos are shown unchecked, credited to Commons with a link, and photos asked for by search are left out.`);
  }

  for (const [key, image, place] of refs) {
    if (image.file) {
      const name = fileName(image.file);
      if (!found) {
        media[key] = { file: name, src: filePath(name), page: filePage(name), width: null, height: null, author: null, license: null, licenseUrl: null, alt: image.alt, caption: image.caption ?? null, unchecked: true };
        continue;
      }
      const page = found.get(name);
      if (!page) problems.push(`${place}: there is no file "${name}" on Wikimedia Commons. Give the exact name of a file you found on commons.wikimedia.org (the part after "File:"), or give "search" with a few words instead.`);
      else if (!isPicture(page)) problems.push(`${place}: "${name}" on Wikimedia Commons is not a picture.`);
      else use(key, place, page, image);
      continue;
    }
    if (!found) continue;
    try {
      const [best] = await picturesFor(image.search, { width: COMMONS.width, first: 8 }, fetchImpl);
      if (best) {
        use(key, place, best, image);
        media[key].searched = image.search;
      } else notes.push(`${place}: Wikimedia Commons has no picture for "${image.search}", so it is left out. Try other words, or an exact file name.`);
    } catch (err) {
      notes.push(`${place}: the search on Wikimedia Commons failed (${err.message}), so it is left out.`);
    }
  }
  return { media, says, problems, notes };
}
