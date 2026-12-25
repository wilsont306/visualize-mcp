// find_photos, and teach with photos, with a stand-in for Wikimedia Commons (answers of about the size of its own).
import http from 'node:http';
import { start, bundle, middle } from './run.mjs';
import { example } from '../lib.mjs';
const html = (i) => `<div class="description mw-content-ltr en" dir="ltr" lang="en"><span class="language en" title="English"><b>English: </b></span> Bowline knot, step ${i}, tied in a <a href="https://en.wikipedia.org/wiki/Rope">rope</a> of 10 mm. ${'The tail passes behind the long part and goes back down the small loop. '.repeat(4)}</div>`;
const page = (title, index, w) => ({ pageid: 1000 + index, ns: 6, title, index, imagerepository: 'local', imageinfo: [{ size: 2_400_000, width: 4000, height: 3000, thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(title.slice(5).replace(/ /g, '_'))}/${w}px-${encodeURIComponent(title.slice(5).replace(/ /g, '_'))}`, thumbwidth: Number(w), thumbheight: Math.round(w * 0.75), responsiveUrls: { '1.5': 'https://upload.wikimedia.org/x1', 2: 'https://upload.wikimedia.org/x2' }, url: 'https://upload.wikimedia.org/x', descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`, descriptionshorturl: 'https://commons.wikimedia.org/w/index.php?curid=1', mime: 'image/jpeg', extmetadata: { ImageDescription: { value: html(index), source: 'commons-desc-page' }, Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Jane" title="User:Jane">Jane Doe</a>', source: 'commons-desc-page' }, LicenseShortName: { value: 'CC BY-SA 4.0', source: 'commons-desc-page', hidden: '' }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0', source: 'commons-desc-page', hidden: '' } } }] });
const small = Buffer.alloc(14_000, 0x5a); // a copy 250 px wide is about this long
let asked = 0;
const server = http.createServer((req, res) => {
  asked++;
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.endsWith('api.php')) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return res.end(small); }
  const w = u.searchParams.get('iiurlwidth');
  const pages = u.searchParams.get('titles') ? u.searchParams.get('titles').split('|').map((t, i) => page(t, i + 1, w)) : Array.from({ length: Number(u.searchParams.get('gsrlimit')) }, (_, i) => page(`File:${u.searchParams.get('gsrsearch')} ${i + 1}.jpg`, i + 1, w));
  const body = JSON.stringify({ batchcomplete: true, query: { pages } });
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const id = 'r-000000000000000000000001';
const { research, lesson } = example('new', 'quicksort');
const withPhotos = structuredClone(lesson);
withPhotos.image = { file: 'Goal photo.jpg', alt: 'A row of numbers in order' };
withPhotos.blocks.unshift({ type: 'steps', id: 'steps', title: 'Do it by hand', sources: [1], items: [1, 2, 3].map((i) => ({ text: `Move card ${i} to its side.`, image: { file: `Card ${i}.jpg`, alt: 'A card on a table' } })) });
const runs = [
  ['find_photos, 1 search', 'find_photos', () => ({ search: ['bowline knot'] })],
  ['find_photos, 3 searches', 'find_photos', () => ({ search: ['bowline knot', 'tying a bowline', 'rope loop'] })],
  ['find_photos, 6 names', 'find_photos', () => ({ files: [1, 2, 3, 4, 5, 6].map((i) => `Bowline ${i}.jpg`) })],
  ['teach quicksort + 4 photos', 'teach', (k) => { const l = structuredClone(withPhotos); l.image.file = `Goal photo ${k}.jpg`; l.blocks[0].items.forEach((s, i) => (s.image.file = `Card ${k} ${i}.jpg`)); return { research: id, lesson: l }; }],
];
let k = 0;
for (const [name, tool, args] of runs) {
  const cold = []; let warm, text, got;
  for (let i = 0; i < 3; i++) {
    const w = await start(bundle('new'), { seed: { [id]: research }, commons: port });
    await w.measured('floor');
    cold.push((await w.call(tool, args(++k))).main);
    if (i === 2) { const next = []; for (let j = 0; j < 12; j++) { const r = await w.call(tool, args(++k)); next.push(r.main); text = r.text; got = r.got; if (r.refused) console.log('REFUSED', r.text.slice(0, 300)); } warm = middle(next.slice(1)); }
    await w.stop();
  }
  console.log(`${name.padEnd(28)} reply ${(got / 1000).toFixed(0)} kB  cold ${middle(cold).toFixed(1).padStart(5)}  warm ${warm.toFixed(1).padStart(5)}  (${text.split('\n').find((l) => /Photos from|Use the exact/.test(l))?.slice(0, 90)})`);
}
console.log('questions to the stand-in', asked);
server.close(); process.exit(0);
