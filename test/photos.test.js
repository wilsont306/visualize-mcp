// Lesson photos from Wikimedia Commons: the lesson rules for them, the lookup (with a stand-in for the Commons API),
// and teach passing the photos to the page or refusing a file that does not exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson } from '../src/lesson/check.js';
import { findPhotos, photoRefs, filePath } from '../src/media/commons.js';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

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
  assert.match(notes.join(), /could not be reached \(it answered 429\)/);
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
  assert.match(plain.content[0].text, /No photos\. A photo of the goal/, 'a lesson without photos is told they help');

  const missing = await client.callTool({ name: 'teach', arguments: { research: id, lesson: { ...lesson, image: { file: 'Nothing here.jpg', alt: 'x' } } } });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /Lesson refused[\s\S]*no file "Nothing here\.jpg" on Wikimedia Commons/);

  const { tools } = await client.listTools();
  const ui = await client.readResource({ uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri });
  const domains = ui.contents[0]._meta.ui.csp.resourceDomains;
  for (const host of ['https://upload.wikimedia.org', 'https://thumb.wikimedia.org', 'https://commons.wikimedia.org']) assert.ok(domains.includes(host), `the page may load images from ${host}`);
  await client.close();
});
