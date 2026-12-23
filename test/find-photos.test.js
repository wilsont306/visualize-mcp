// What the server makes of what Wikimedia Commons answers: an error in a 200 answer refuses no lesson, and a credit is a
// name. The server as a chat reaches it, with a stand-in for Wikimedia (the Commons API and the hosts its small copies
// come from).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';
import { COMMONS, filePath } from '../src/media/commons.js';

const BALI = JSON.parse(await readFile(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8'));
const BUSY = { code: 'cirrussearch-too-busy-error', info: 'Search is currently too busy. Please try again later.' };

// A picture's bytes: n of them, different for each seed.
const bytes = (n, seed = 1) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + (i >> 8) + seed * 17) & 255);

// A stand-in for Wikimedia: the Commons API, which knows files and what each search finds (best match first, given back
// in another order with an index, as Commons does), and the hosts that serve small copies. Like Commons it gives only
// the metadata asked for, at the width asked for. renamed says where an old name leads. error is an API error in a 200
// answer, and busy are the searches that get one. A file says how its small copy goes wrong: status, type, late (it never
// comes), src (another address), moved (it answers with a redirect there). It records every request.
function wikimedia({ files = {}, searches = {}, renamed = {}, error = null, status = 200, busy = [] } = {}) {
  const seen = [];
  const known = new Map(Object.entries(files));
  for (const hits of Object.values(searches)) for (const { name, ...f } of hits) known.set(name, f);
  const slug = (name) => encodeURIComponent(name.replace(/ /g, '_'));
  const page = (name, p) => {
    const f = known.get(name);
    if (!f) return { title: `File:${name}`, missing: true };
    const width = Number(p.get('iiurlwidth'));
    const [w, h] = f.size ?? [1600, 1200];
    const meta = {
      ImageDescription: f.says,
      Artist: f.artist ?? '<a href="//commons.wikimedia.org/wiki/User:Jane" title="User:Jane">Jane &amp; Co</a>',
      LicenseShortName: 'CC BY-SA 4.0',
      LicenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    };
    const asked = p.get('iiextmetadatafilter').split('|');
    return {
      title: `File:${name}`,
      imageinfo: [
        {
          mime: f.mime ?? 'image/jpeg',
          width: w,
          height: h,
          url: `https://upload.wikimedia.org/wikipedia/commons/0/00/${slug(name)}`,
          thumburl: f.src ?? `https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/${slug(name)}/${width}px-${slug(name)}?utm_source=commons.wikimedia.org`,
          thumbwidth: width,
          thumbheight: Math.round((width * h) / w),
          descriptionurl: `https://commons.wikimedia.org/wiki/File:${slug(name)}`,
          extmetadata: Object.fromEntries(Object.entries(meta).filter(([k, value]) => asked.includes(k) && value !== undefined).map(([k, value]) => [k, { value }])),
        },
      ],
    };
  };
  const api = (p) => {
    if (error || busy.includes(p.get('gsrsearch'))) return { error: error ?? BUSY, servedby: 'mw-api-ext' };
    if (p.get('generator') !== 'search') {
      const redirects = [];
      const names = p.get('titles').split('|').map((t) => {
        let name = t.replace(/^File:/, '');
        for (; renamed[name]; name = renamed[name]) redirects.push({ from: `File:${name}`, to: `File:${renamed[name]}` });
        return name;
      });
      return { batchcomplete: true, query: { ...(redirects.length ? { redirects } : {}), pages: [...new Set(names)].map((n) => page(n, p)) } };
    }
    const hits = searches[p.get('gsrsearch')] ?? [];
    if (!hits.length) return { batchcomplete: true }; // a search that finds nothing has no "query"
    const pages = hits.slice(0, Number(p.get('gsrlimit'))).map((h, i) => ({ ...page(h.name, p), index: i + 1 }));
    return { batchcomplete: true, query: { pages: pages.reverse() } };
  };
  const small = async (u, init) => {
    const f = known.get(decodeURIComponent(u.pathname.split('/').at(-1)).replace(/^\d+px-/, '').replace(/_/g, ' '));
    if (f.late) return new Promise((_, no) => init.signal.addEventListener('abort', () => no(init.signal.reason), { once: true }));
    if (f.moved && init.redirect !== 'manual') return fetch(f.moved, init);
    if (f.moved) return new Response(null, { status: 302, headers: { location: f.moved } });
    return new Response(f.picture ?? bytes(9000), { status: f.status ?? 200, headers: { 'content-type': f.type ?? 'image/jpeg' } });
  };
  async function fetch(url, init = {}) {
    const u = new URL(url);
    seen.push({ origin: u.origin, url: u.href, params: Object.fromEntries(u.searchParams), agent: init.headers?.['user-agent'], timed: init.signal instanceof AbortSignal });
    if (!COMMONS.domains.includes(u.origin)) return new Response(bytes(9000), { headers: { 'content-type': 'image/jpeg' } });
    if (u.pathname !== '/w/api.php') return small(u, init);
    return status === 200 ? Response.json(api(u.searchParams)) : new Response('Too many requests', { status });
  }
  return { fetch, seen, asked: () => seen.filter((r) => r.url.startsWith(COMMONS.api)), fetched: () => seen.filter((r) => !r.url.startsWith(COMMONS.api)) };
}

// A client of a server that reaches Wikimedia through the stand-in given.
async function connect(stub) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>', fetch: stub.fetch })()).connect(a);
  const client = new Client({ name: 'learn-find-photos-test', version: '0.0.0' });
  await client.connect(b);
  return client;
}
// What teach answers to the balisong lesson with the photos given: one for the goal, one for the first step.
async function teach(stub, { goal, step } = {}) {
  const client = await connect(stub);
  try {
    const saved = await client.callTool({ name: 'save_research', arguments: BALI.research });
    const lesson = structuredClone(BALI.lesson);
    if (goal) lesson.image = { alt: 'A closed trainer', ...goal };
    if (step) lesson.blocks.find((b) => b.type === 'steps').items[0].image = { alt: 'Opening a trainer', ...step };
    const r = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson } });
    return { refused: r.isError === true, text: r.content[0].text, lines: r.content[0].text.split('\n'), media: r.structuredContent?.media };
  } finally {
    await client.close();
  }
}

// ---- teach, with what Commons says --------------------------------------------------------------------------------

test('an API error in a 200 answer refuses no lesson: a named photo is shown unchecked, and a search says it failed', async () => {
  const named = await teach(wikimedia({ error: BUSY }), { goal: { file: 'Balisong closed.jpg' } });
  assert.equal(named.refused, false, named.text);
  assert.match(named.text, /Wikimedia Commons could not be reached \(it answered cirrussearch-too-busy-error\), so the named photos are shown unchecked/);
  assert.equal(named.media.lesson.unchecked, true);
  assert.equal(named.media.lesson.src, filePath('Balisong closed.jpg'));
  assert.match(named.media.lesson.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, 'credited to Commons with a link');

  const searched = await teach(wikimedia({ error: BUSY }), { step: { search: 'balisong opening' } });
  assert.equal(searched.refused, false, searched.text);
  assert.match(searched.text, /step 1's photo: the search on Wikimedia Commons failed \(it answered cirrussearch-too-busy-error\)/);
  assert.doesNotMatch(searched.text, /has no picture for/);
  assert.deepEqual(searched.media, {});
});

test('a name Commons says is not there is still refused, in the same words', async () => {
  const r = await teach(wikimedia(), { goal: { file: 'Nothing here.jpg' } });
  assert.equal(r.refused, true);
  assert.equal(r.lines[1], '- The lesson\'s photo: there is no file "Nothing here.jpg" on Wikimedia Commons. Give the exact name of a file you found on commons.wikimedia.org (the part after "File:"), or give "search" with a few words instead.');
});

test('where Commons assumed the author, the credit is the name alone; other credits are as they were', async () => {
  const assumed = (who) => `<span class="int-own-work" lang="en">No machine-readable author provided. ${who} assumed (based on copyright claims).</span>`;
  const link = '<a href="//commons.wikimedia.org/wiki/User:Patricio.lorente" title="User:Patricio.lorente">Patricio.lorente</a>';
  const long = 'A very long name '.repeat(6).trim();
  for (const [artist, author] of [
    [assumed(link), 'Patricio.lorente'],
    [assumed('Anna Smith'), 'Anna Smith'],
    [assumed(long), long],
    ['Jane Doe, assumed by all to be the author', 'Jane Doe, assumed by all to be the author'],
    ['No machine-readable author provided.', 'No machine-readable author provided.'],
  ]) {
    const stub = wikimedia({ files: { 'Balisong closed.jpg': { artist } } });
    assert.equal((await teach(stub, { goal: { file: 'Balisong closed.jpg' } })).media.lesson.author, author);
  }
});
