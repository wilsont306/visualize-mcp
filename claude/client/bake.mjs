// node bake.mjs <lesson.json> <taught log json> <out.html>: a page from a lesson the tools refuse (a scene), with the brief and photos of a lesson they took
import { readFileSync, writeFileSync } from 'node:fs';
const page = await import('/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/src/page.js');
const [lessonFile, logFile, out] = process.argv.slice(2);
const { lesson } = JSON.parse(readFileSync(lessonFile, 'utf8')); const { result } = JSON.parse(readFileSync(logFile, 'utf8')); const { brief, media } = result.structuredContent;
console.log(Object.keys(page)); const html = await page.buildLesson({ brief, lesson, media }); writeFileSync(out, html); console.log(out, html.length);
