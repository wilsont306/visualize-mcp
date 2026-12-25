// Two more sentences of the tools held against what they do: "in place of the one they missed ... a different right answer",
// "Options ... why (null for the right one)", "A file that does not exist is refused", "must cite the research's source ids",
// "It is refused unless it holds together: 3+ sources from 2+ websites", "its parts are sources too, with 2+ web pages".
import { server, example } from './lib.mjs';
const ok = (names, missing = []) => new Response(JSON.stringify({ query: { pages: names.map((t) => (missing.includes(t) ? { title: t, missing: true } : { title: t, imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', thumburl: 'https://upload.wikimedia.org/960px-a.jpg', thumbwidth: 960, thumbheight: 640, width: 2000, height: 1300, mime: 'image/jpeg', extmetadata: { ImageDescription: { value: 'A cat on a mat' }, Artist: { value: 'Jane Doe' }, LicenseShortName: { value: 'CC0' } } }] })) } }), { headers: { 'content-type': 'application/json' } });
const s = await server('new', { fetch: async (u) => { const q = new URL(u).searchParams; return q.get('titles') ? ok(q.get('titles').split('|'), ['File:No such.jpg']) : ok([]); } });
const { research, lesson } = example('new', 'quicksort');
const line = (name, r) => console.log(`\n== ${name}\n${r.refused ? 'REFUSED ' : 'taken '}${r.text.split('\n').filter((l, i) => r.refused || /Commons|photo/i.test(l) || i < 1).slice(0, 5).join('\n')}`);
const b = (over) => ({ ...research, ...over });
line('two sources', await s.call('save_research', b({ sources: research.sources.slice(0, 2) })));
line('three sources, one website', await s.call('save_research', b({ sources: research.sources.map((x, i) => ({ ...x, url: `https://en.wikipedia.org/wiki/${i}` })) })));
line('no misconceptions', await s.call('save_research', b({ misconceptions: [] })));
line('a skill without safety', await s.call('save_research', b({ kind: 'skill' })));
line('own notes, one web page', await s.call('save_research', (() => { const e = example('new', 'photosynthesis-notes').research; const web = e.sources.filter((x) => x.url); return { ...e, sources: e.sources.filter((x) => !x.url || x === web[0]) }; })()));
const id = (await s.call('save_research', research)).data.research;
const note = { type: 'note', id: 'n0', title: 'A cat', text: 'A cat.', sources: [1] };
line('a photo that is not there', await s.call('teach', { research: id, lesson: { ...lesson, image: { file: 'No such.jpg', alt: 'A cat' } } }));
line('a photo that is there', await s.call('teach', { research: id, lesson: { ...lesson, image: { file: 'Cat.jpg', alt: 'A cat' } } }));
line('a search that finds nothing', await s.call('teach', { research: id, lesson: { ...lesson, image: { search: 'zzzz', alt: 'A cat' } } }));
line('a block with no sources', await s.call('teach', { research: id, lesson: { ...lesson, blocks: [{ ...note, sources: undefined }] } }));
line('13 blocks', await s.call('teach', { research: id, lesson: { ...lesson, blocks: Array.from({ length: 13 }, (_, i) => ({ ...note, id: `n${i}` })) } }));
line('find_photos with both', await s.call('find_photos', { search: ['cat'], files: ['Cat.jpg'] }));
line('find_photos with neither', await s.call('find_photos', {}));
process.exit(0);
