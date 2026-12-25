// A question's photo whose caption or alt text is the right answer; and what the server says.
import { server } from './lib.mjs';
const { hardSentences } = await import('./new/src/lesson/plain.js');
const image = (url) => { const u = new URL(url); const names = (u.searchParams.get('titles') ?? '').split('|').filter(Boolean); return new Response(JSON.stringify({ query: { pages: names.map((t) => ({ title: t, imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', thumburl: 'https://upload.wikimedia.org/960px-a.jpg', thumbwidth: 960, thumbheight: 640, width: 2000, height: 1300, mime: 'image/jpeg', descriptionurl: 'https://commons.wikimedia.org/wiki/' + t, extmetadata: { Artist: { value: 'Jane Doe' }, LicenseShortName: { value: 'CC0' } } }] })) } }), { headers: { 'content-type': 'application/json' } }); };
const s = await server('new', { fetch: async (u) => image(u) });
const id = (await s.call('save_research', { topic: 'Garden birds', kind: 'concept', summary: 'Birds of the garden.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about birds.`, sources: [i] })), misconceptions: [{ text: 'All small birds are sparrows.', sources: [1] }] })).data.research;
const lesson = (q, type = 'quiz') => ({ topic: 'Garden birds', goal: 'Name a garden bird.', blocks: [{ type, id: 'p', title: 'Which bird', sources: [1], ...(type === 'quiz' ? { questions: [q] } : { problems: [q] }) }] });
const say = async (name, l) => { const r = await s.call('teach', { research: id, lesson: l }); console.log(`${name}: ${r.refused ? 'REFUSED ' + r.text.split('\n').slice(1).join(' / ') : 'taken'}`); return r; };
const choice = (img) => ({ kind: 'choice', q: 'Which bird is this?', options: ['Robin', 'Sparrow', 'Blackbird'], answer: 0, why: [null, 'A sparrow is brown all over.', 'A blackbird is black.'], because: 'Its breast is red.', image: img });
await say('caption is the answer (choice)', lesson(choice({ file: 'Robin 1.jpg', alt: 'A small bird with a red breast', caption: 'Robin' })));
await say('caption holds the answer', lesson(choice({ file: 'Robin 1.jpg', alt: 'A small bird with a red breast', caption: 'A robin on a branch' })));
await say('alt is the answer', lesson(choice({ file: 'Robin 1.jpg', alt: 'A robin on a branch' })));
const text = (img) => ({ kind: 'text', q: 'Which bird is this?', accept: ['robin'], solution: ['Its breast is red.'], image: img });
await say('caption is the answer (typed)', lesson(text({ file: 'Robin 1.jpg', alt: 'A small bird with a red breast', caption: 'Robin' }), 'practice'));
await say('alt is the answer (typed)', lesson(text({ file: 'Robin 1.jpg', alt: 'A robin on a branch' }), 'practice'));
process.exit(0);
