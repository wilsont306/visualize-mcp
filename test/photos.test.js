// Lesson photos from Wikimedia Commons: the lesson rules for them, the lookup (with a stand-in for the Commons API),
// and teach passing the photos to the page or refusing a file that does not exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson } from '../src/lesson/check.js';
import { COMMONS, findPhotos, lookForPhotos, photoRefs, filePath } from '../src/media/commons.js';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';
import { kvStore } from '../src/kv-store.js';

const example = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));

// A stand-in for the Commons API: files it knows, and what a search finds. It records every request.
function commons({ files = {}, searches = {}, status = 200 } = {}) {
  const seen = [];
  const info = (title, f) => ({
    title,
    imageinfo: [{ mime: f.mime ?? 'image/jpeg', url: `https://upload.wikimedia.org/x/${encodeURIComponent(title)}`, thumburl: `https://upload.wikimedia.org/thumb/${encodeURIComponent(title)}/960px`, thumbwidth: 960, thumbheight: 640, descriptionurl: `https://commons.wikimedia.org/wiki/${title}`, extmetadata: { Artist: { value: f.artist ?? '<a href="https://example.org">Jane &amp; Co</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' } } }],
  });
  const fetch = async (url, init) => {
    const u = new URL(url);
    seen.push({ params: Object.fromEntries(u.searchParams), headers: init?.headers ?? {} });
    if (status !== 200) return new Response('You are making too many requests to the API.', { status });
    const p = u.searchParams;
    if (p.get('generator') === 'search') {
      const hits = searches[p.get('gsrsearch')] ?? [];
      return Response.json({ query: { pages: hits.map((h, index) => ({ ...info(`File:${h.name}`, h), index: index + 1 })) } });
    }
    const asked = p.get('titles').split('|');
    const normalized = [];
    const pages = asked.map((t) => {
      const canonical = t.replace(/_/g, ' ');
      if (canonical !== t) normalized.push({ from: t, to: canonical });
      const f = files[canonical.replace(/^File:/, '')];
      return f ? info(canonical, f) : { title: canonical, missing: true };
    });
    return Response.json({ query: { normalized, pages } });
  };
  return { fetch, seen };
}

const withPhotos = (lesson) => ({
  ...lesson,
  image: { file: 'Balisong closed.jpg', alt: 'A closed balisong trainer' },
  blocks: lesson.blocks.map((b) => (b.type === 'steps' ? { ...b, items: b.items.map((s, i) => (i === 0 ? { ...s, image: { search: 'balisong basic opening', alt: 'Opening a trainer' } } : s)) } : b)),
});

test('a photo needs a Commons file name or search words, and says what it shows', async () => {
  const { research, lesson } = await example('balisong-y2k');
  const check = (image) => checkLesson({ ...lesson, image }, { brief: research });
  assert.deepEqual(check({ file: 'Balisong closed.jpg', alt: 'A closed trainer' }), []);
  assert.deepEqual(check({ search: 'balisong trainer', alt: 'A trainer', caption: 'Start closed' }), []);
  assert.match(check({ alt: 'nothing to find' }).join(), /needs "file" .* or "search"/);
  assert.match(check({ file: 'a.jpg', search: 'b', alt: 'both' }).join(), /one of the two/);
  assert.match(check({ file: 'https://example.org/cube.jpg', alt: 'a link' }).join(), /not a link/);
  assert.match(check({ file: 'Cube tutorial.pdf', alt: 'not a picture' }).join(), /not a link|jpg, png/);
  assert.match(check({ file: 'Cube.jpg' }).join(), /image\.alt: must be some text/);
  assert.match(check({ file: 'Cube.jpg', alt: 'x', url: 'y' }).join(), /fields it does not take: url/);
});

test('notes and steps can have photos too, and every photo is found by where it goes', async () => {
  const { lesson } = await example('balisong-y2k');
  const l = withPhotos(lesson);
  const note = l.blocks.find((b) => b.type === 'note');
  note.image = { file: 'File:Balisong_open.jpg', alt: 'An open trainer' };
  const steps = l.blocks.find((b) => b.type === 'steps');
  // A block's key has its id and a number, so none can be the goal's "lesson", whatever the block is called.
  assert.deepEqual(photoRefs(l).map(([key]) => key), ['lesson', `${note.id}:0`, `${steps.id}:0`]);
});

test('named files are checked in one request, with a sized image, the author and the licence', async () => {
  const { lesson } = await example('balisong-y2k');
  const stub = commons({ files: { 'Balisong closed.jpg': {} }, searches: { 'balisong basic opening': [{ name: 'Some diagram.pdf', mime: 'application/pdf' }, { name: 'Balisong opening.jpg' }] } });
  const { media, problems, notes } = await findPhotos(withPhotos(lesson), { fetch: stub.fetch });
  assert.deepEqual(problems, []);
  assert.deepEqual(notes, []);
  assert.equal(media.lesson.file, 'Balisong closed.jpg');
  assert.match(media.lesson.src, /^https:\/\/upload\.wikimedia\.org\/thumb\//);
  assert.equal(media.lesson.author, 'Jane & Co', 'the author as plain text');
  assert.equal(media.lesson.license, 'CC BY-SA 4.0');
  assert.equal(media.lesson.alt, 'A closed balisong trainer');
  const how = lesson.blocks.find((b) => b.type === 'steps').id;
  assert.equal(media[`${how}:0`].file, 'Balisong opening.jpg', 'a search takes the best picture, skipping what is not one');
  assert.equal(media[`${how}:0`].searched, 'balisong basic opening');
  assert.match(stub.seen[0].headers['user-agent'], /^learn-mcp \(https:\/\/github\.com\//, 'it says who is asking, as Wikimedia asks');
});

test('a file that does not exist is a problem to fix; a search that finds nothing is only noted', async () => {
  const { lesson } = await example('balisong-y2k');
  const stub = commons({ files: {} });
  const { media, problems, notes } = await findPhotos(withPhotos(lesson), { fetch: stub.fetch });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^The lesson's photo: there is no file "Balisong closed\.jpg" on Wikimedia Commons/);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /step 1's photo: Wikimedia Commons has no picture for "balisong basic opening"/);
  assert.deepEqual(media, {});
});

test('when Commons cannot be reached, named photos are shown unchecked and searched ones left out', async () => {
  const { lesson } = await example('balisong-y2k');
  const { media, problems, notes } = await findPhotos(withPhotos(lesson), { fetch: commons({ status: 429 }).fetch });
  assert.deepEqual(problems, []);
  assert.match(notes.join(), /^Wikimedia Commons was too busy, so the named photos are shown unchecked/);
  assert.deepEqual(Object.keys(media), ['lesson']);
  assert.equal(media.lesson.src, filePath('Balisong closed.jpg'));
  assert.equal(media.lesson.unchecked, true);
  const offline = await findPhotos(withPhotos(lesson), { fetch: async () => { throw new TypeError('fetch failed'); } });
  assert.equal(offline.media.lesson.unchecked, true);
});

test('a lesson with no photos asks Commons nothing', async () => {
  const { lesson } = await example('quicksort');
  const stub = commons();
  const { media } = await findPhotos(lesson, { fetch: stub.fetch });
  assert.deepEqual(media, {});
  assert.equal(stub.seen.length, 0);
});

test('teach sends the photos to the page with the lesson, and refuses a file that does not exist', async () => {
  const { research, lesson } = await example('balisong-y2k');
  const stub = commons({ files: { 'Balisong closed.jpg': {} }, searches: { 'balisong basic opening': [{ name: 'Balisong opening.jpg' }] } });
  const build = createLearn(hostedStore(), { page: () => '<!doctype html><title>lesson</title>', fetch: stub.fetch });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await build()).connect(a);
  const client = new Client({ name: 'photos-test', version: '0.0.0' });
  await client.connect(b);
  const saved = await client.callTool({ name: 'save_research', arguments: research });
  assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
  const id = saved.structuredContent.research;

  const taught = await client.callTool({ name: 'teach', arguments: { research: id, lesson: withPhotos(lesson) } });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  assert.deepEqual(Object.keys(taught.structuredContent.media).sort(), ['lesson', `${lesson.blocks.find((x) => x.type === 'steps').id}:0`].sort());
  assert.match(taught.content[0].text, /Photos from Wikimedia Commons: "Balisong closed\.jpg", "Balisong opening\.jpg" \(found for "balisong basic opening"\)/);

  const plain = await client.callTool({ name: 'teach', arguments: { research: id, lesson } });
  assert.match(plain.content[0].text, /No photos\. Next time give the goal an "image"/, 'a lesson without photos is told they help');

  const missing = await client.callTool({ name: 'teach', arguments: { research: id, lesson: { ...lesson, image: { file: 'Nothing here.jpg', alt: 'x' } } } });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /Lesson refused[\s\S]*no file "Nothing here\.jpg" on Wikimedia Commons/);

  const { tools } = await client.listTools();
  const ui = await client.readResource({ uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri });
  const domains = ui.contents[0]._meta.ui.csp.resourceDomains;
  for (const host of ['https://upload.wikimedia.org', 'https://thumb.wikimedia.org', 'https://commons.wikimedia.org']) assert.ok(domains.includes(host), `the page may load images from ${host}`);
  await client.close();
});

// ---- When Commons is busy --------------------------------------------------------------------------------------------

// A stand-in that turns the first callers away, as Commons does when it is busy, and says for how many seconds.
function busy(times, after, options) {
  const stub = commons(options);
  let turned = 0;
  return { ...stub, turned: () => turned, fetch: async (url, init) => (turned < times ? (turned++, new Response('Too many requests', { status: 429, headers: after === null ? {} : { 'retry-after': String(after) } })) : stub.fetch(url, init)) };
}

test('a busy Commons is asked once more after the time it says, for every photo of the lesson together', async () => {
  const { lesson } = await example('balisong-y2k');
  const known = { files: { 'Balisong closed.jpg': {} }, searches: { 'balisong basic opening': [{ name: 'Balisong opening.jpg' }] } };
  const stub = busy(1, 1, known);
  const began = Date.now();
  const { media, notes } = await findPhotos(withPhotos(lesson), { fetch: stub.fetch });
  assert.ok(Date.now() - began >= 990, 'it waited the second it was told');
  assert.deepEqual(notes, []);
  assert.deepEqual([media.lesson.author, media.lesson.license, media.lesson.unchecked], ['Jane & Co', 'CC BY-SA 4.0', undefined]);
  assert.equal(Object.keys(media).length, 2, 'the searched one is there too');

  const twice = busy(2, 0, known);
  const still = await findPhotos(withPhotos(lesson), { fetch: twice.fetch });
  assert.equal(twice.turned(), 2, 'one wait, not a second');
  assert.equal(still.media.lesson.unchecked, true);

  // Busy again for the search, after the wait for the names.
  const [first, later] = [busy(1, 0, known), busy(9, 0)];
  const { media: found } = await findPhotos(withPhotos(lesson), { fetch: (url, init) => (new URL(url).searchParams.get('generator') ? later : first).fetch(url, init) });
  assert.deepEqual([Object.keys(found), later.turned()], [['lesson'], 1], 'one wait in a call, whatever it asks');
});

test('no question to Commons goes on past the time a call has, however many photos it looks for and after a wait too', async (t) => {
  const { within, timeout } = COMMONS;
  t.after(() => Object.assign(COMMONS, { within, timeout }));
  Object.assign(COMMONS, { within: 1500, timeout: 400 });
  const { lesson } = await example('balisong-y2k');
  const steps = Array.from({ length: 8 }, (_, i) => ({ text: 'Open it.', image: { search: `move ${i}`, alt: 'x' } }));
  const long = { ...lesson, image: { file: 'A.jpg', alt: 'x' }, blocks: [{ type: 'steps', id: 'how', items: steps }] };
  const stub = busy(1, 0, { files: { 'A.jpg': {} }, searches: Object.fromEntries(steps.map((s, i) => [`move ${i}`, [{ name: `Move ${i}.jpg` }]])) });
  // Each answer takes most of the time one question may.
  const slow = (url, init) => new Promise((done, fail) => {
    init.signal.addEventListener('abort', () => fail(init.signal.reason));
    setTimeout(done, 300);
  }).then(() => stub.fetch(url, init));
  const began = Date.now();
  const said = [];
  const { media, problems, notes } = await findPhotos(long, { fetch: slow, log: (message) => said.push(message) });
  const took = Date.now() - began;
  assert.ok(took < 1500 + 150, `${took} ms`);
  assert.deepEqual(problems, []);
  assert.equal(media.lesson.author, 'Jane & Co');
  const left = notes.filter((n) => /the search on Wikimedia Commons failed, so it is left out/.test(n));
  assert.ok(left.length > 3 && Object.keys(media).length + left.length === 9, 'and each photo it had no time for is noted');
  assert.match(said.at(-1), /no time was left to ask/, 'why is for the log');
});

test('a wait that would keep the student too long, or that Commons does not name, is not taken', async () => {
  const { lesson } = await example('balisong-y2k');
  for (const after of [60, null, 'soon']) {
    const stub = busy(9, after);
    const began = Date.now();
    const { media, notes } = await findPhotos(withPhotos(lesson), { fetch: stub.fetch });
    assert.ok(Date.now() - began < 900, `retry-after ${after}`);
    assert.equal(stub.turned(), 1);
    assert.equal(media.lesson.unchecked, true);
    assert.match(notes.join(), /shown unchecked, with a link to where their author and licence are/);
  }
});

test('a photo looked up a moment ago needs no second question, whatever store keeps it', async () => {
  const { lesson } = await example('balisong-y2k');
  const one = { ...lesson, image: { file: 'Balisong closed.jpg', alt: 'A closed trainer', caption: 'Closed' } };
  const kv = new Map();
  const KV = { put: async (k, v) => void kv.set(k, v), get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null) };
  const onKV = kvStore(KV);
  for (const store of [hostedStore(), onKV]) {
    const stub = commons({ files: { 'Balisong closed.jpg': {} } });
    const first = await findPhotos(one, { fetch: stub.fetch, store });
    const again = await findPhotos(one, { fetch: async () => { throw new Error('asked again'); }, store });
    assert.deepEqual(again, first);
    assert.equal(stub.seen.length, 1);
  }
  await lookForPhotos({ files: ['Balisong closed.jpg'] }, { fetch: commons({ files: { 'Balisong closed.jpg': {} } }).fetch, store: onKV });
  assert.equal(kv.size, 0, 'KV has few writes a day, and they are for the research');
  let time = 0;
  const store = hostedStore({ now: () => time });
  await store.savePhoto('a.jpg', { file: 'a.jpg' });
  assert.deepEqual(await store.loadPhoto('a.jpg'), { file: 'a.jpg' });
  time = 25 * 60 * 60 * 1000;
  assert.equal(await store.loadPhoto('a.jpg'), null, 'for a day');
});

test('the links of a wiki signature are no part of a name', async () => {
  const { lesson } = await example('balisong-y2k');
  const named = async (artist) => (await findPhotos({ ...lesson, image: { file: 'A.jpg', alt: 'x' } }, { fetch: commons({ files: { 'A.jpg': { artist } } }).fetch })).media.lesson.author;
  assert.equal(await named('<a href="#">Jane Doe</a> (<a href="#">talk</a>)'), 'Jane Doe');
  assert.equal(await named('<a href="#">Jane Doe</a> (<a href="#">talk</a> · <a href="#">contribs</a>)'), 'Jane Doe');
  assert.equal(await named('<a href="#">Jane Doe</a> (<a href="#">talk</a>) (<a href="#">Uploads</a>)'), 'Jane Doe');
  assert.equal(await named('<a href="#">Jane Doe</a> ( talk | contribs, uploads )'), 'Jane Doe');
  assert.equal(await named('Jane Doe (talk show host)'), 'Jane Doe (talk show host)');
  // Anyone can write a name, and nobody else is answered while one is read.
  for (const made of [`Jane (${'talk '.repeat(1900)}page)`, `Jane ${'(talk '.repeat(1600)}`, `Jane (${'talk'.repeat(2400)}`, `Jane (${'talk · '.repeat(1400)}`]) {
    const began = performance.now();
    assert.match(await named(made), /^Jane \(talk/);
    assert.ok(performance.now() - began < 200, `${made.slice(0, 20)}: ${Math.round(performance.now() - began)} ms`);
  }
});
