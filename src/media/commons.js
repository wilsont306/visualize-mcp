// Photos for lessons, from Wikimedia Commons: free to reuse with credit, and served from Wikimedia's own image hosts.
// A lesson names a photo by its exact Commons file name, or by words to search Commons with. When the lesson is taught,
// findPhotos looks each one up: it checks the file exists, gets a sized image address, and the author and licence for
// the credit line. A file that does not exist is a problem the model fixes, like any other. If Commons cannot be
// reached, named files are still shown (unchecked, credited to Commons with a link) and searched ones are left out.

import { fileName } from '../lesson/check.js';

export const COMMONS = {
  api: 'https://commons.wikimedia.org/w/api.php',
  // Where the page loads photos from: the redirect for unchecked files, then the image hosts.
  domains: ['https://commons.wikimedia.org', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org'],
  width: 960,
  timeout: 8000,
};
// Wikimedia asks every client to say who it is.
const USER_AGENT = 'learn-mcp (https://github.com/wilsont306/visualize-mcp)';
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
    if (b?.type === 'steps') (b.items ?? []).forEach((s, i) => s?.image && refs.push([`${b.id}:${i}`, s.image, `Block "${b.id}", step ${i + 1}'s photo`]));
  }
  return refs;
}

// Text from the HTML Commons uses for authors ("<a href=…>Jane Doe</a>"), with entities read.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function plain(html) {
  return String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? m))
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

// When a file names no author, Commons says who it takes it to be, in a sentence that reads like an error; the credit is
// the name in it.
const ASSUMED = /^No machine-readable author provided\. (.+) assumed \(based on copyright claims\)\.$/;

function fromPage(page, image) {
  const info = page.imageinfo[0];
  const meta = info.extmetadata ?? {};
  const author = plain(meta.Artist?.value).replace(ASSUMED, '$1').slice(0, 120) || null;
  return {
    file: page.title.replace(/^File:/, ''),
    src: info.thumburl ?? info.url,
    page: info.descriptionurl ?? filePage(page.title.replace(/^File:/, '')),
    width: info.thumbwidth ?? info.width ?? null,
    height: info.thumbheight ?? info.height ?? null,
    author,
    license: plain(meta.LicenseShortName?.value) || null,
    licenseUrl: meta.LicenseUrl?.value || null,
    alt: image.alt,
    caption: image.caption ?? null,
  };
}
const isPicture = (page) => Boolean(page?.imageinfo?.[0]) && /^image\//.test(page.imageinfo[0].mime ?? '');

async function ask(params, fetchImpl) {
  const url = new URL(COMMONS.api);
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: '2', ...params })) url.searchParams.set(k, String(v));
  const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, 'api-user-agent': USER_AGENT }, signal: AbortSignal.timeout(COMMONS.timeout) });
  if (!res.ok) throw new Error(`it answered ${res.status}`);
  const answer = await res.json();
  // Commons also answers 200 with an error in the body, for example when its search is too busy.
  if (answer.error) throw new Error(`it answered ${answer.error.code}`);
  return answer;
}
const INFO = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: COMMONS.width, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl' };

// Looks up every photo the lesson asks for. Returns { media: { key: photo }, problems: [...], notes: [...] }: problems
// refuse the lesson (a file that does not exist), notes are told to the model (Commons could not be reached, a search
// found nothing).
export async function findPhotos(lesson, { fetch: fetchImpl = globalThis.fetch } = {}) {
  const refs = photoRefs(lesson);
  const media = {};
  const problems = [];
  const notes = [];
  if (!refs.length) return { media, problems, notes };

  // Named files: one request for up to 50. Commons may normalise a name (or follow a redirect): map each back.
  const named = [...new Set(refs.filter(([, r]) => r.file).map(([, r]) => fileName(r.file)))];
  const found = new Map(); // file name as given -> page, or null when it does not exist
  let reached = true;
  for (let i = 0; i < named.length && reached; i += 50) {
    try {
      const batch = named.slice(i, i + 50);
      const j = await ask({ ...INFO, redirects: 1, titles: batch.map((n) => `File:${n}`).join('|') }, fetchImpl);
      const back = new Map();
      for (const n of j.query?.normalized ?? []) back.set(n.to, n.from);
      for (const r of j.query?.redirects ?? []) back.set(r.to, back.get(r.from) ?? r.from);
      for (const page of j.query?.pages ?? []) {
        const asked = fileName(back.get(page.title) ?? page.title);
        found.set(asked, page.missing || !page.imageinfo ? null : page);
      }
      for (const n of batch) if (!found.has(n)) found.set(n, null);
    } catch (err) {
      reached = false;
      notes.push(`Wikimedia Commons could not be reached (${err.message}), so the named photos are shown unchecked, credited to Commons with a link, and photos asked for by search are left out.`);
    }
  }

  for (const [key, image, place] of refs) {
    if (image.file) {
      const name = fileName(image.file);
      if (!reached) {
        media[key] = { file: name, src: filePath(name), page: filePage(name), width: null, height: null, author: null, license: null, licenseUrl: null, alt: image.alt, caption: image.caption ?? null, unchecked: true };
        continue;
      }
      const page = found.get(name);
      if (!page) problems.push(`${place}: there is no file "${name}" on Wikimedia Commons. Give the exact name of a file you found on commons.wikimedia.org (the part after "File:"), or give "search" with a few words instead.`);
      else if (!isPicture(page)) problems.push(`${place}: "${name}" on Wikimedia Commons is not a picture.`);
      else media[key] = fromPage(page, image);
      continue;
    }
    if (!reached) continue;
    try {
      const j = await ask({ ...INFO, generator: 'search', gsrnamespace: 6, gsrlimit: 8, gsrsearch: image.search }, fetchImpl);
      const best = (j.query?.pages ?? []).filter(isPicture).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))[0];
      if (best) media[key] = { ...fromPage(best, image), searched: image.search };
      else notes.push(`${place}: Wikimedia Commons has no picture for "${image.search}", so it is left out. Try other words, or an exact file name.`);
    } catch (err) {
      notes.push(`${place}: the search on Wikimedia Commons failed (${err.message}), so it is left out.`);
    }
  }
  return { media, problems, notes };
}
