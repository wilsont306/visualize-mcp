export const meta = {
  name: 'pictures-in-3d',
  description: '3D pictures in lessons: the page part joined with the newest lesson page and finished; the first four ready-made pictures (heart, eye, volcano, battery); how a lesson takes one by name; each with one separate review, one repair, a quick check',
  phases: [{ title: 'Page' }, { title: 'Drafts' }, { title: 'Drawing' }, { title: 'Pictures' }, { title: 'By name' }],
}
const W = '/home/user/work', T = '/home/user/wt', K = `${W}/kit`
const REPORT = { type: 'object', required: ['branch', 'commit', 'changed', 'checks', 'notDone'], properties: {
  branch: { type: 'string' }, commit: { type: 'string' }, changed: { type: 'string' },
  checks: { type: 'array', items: { type: 'object', properties: { check: { type: 'string' }, result: { type: 'string' } }, required: ['check', 'result'] } },
  pictures: { type: 'array', items: { type: 'string' } }, testsChanged: { type: 'string', description: 'existing tests changed on purpose, and why' }, notDone: { type: 'array', items: { type: 'string' } } } }
const VERDICT = { type: 'object', required: ['verdict', 'mustFix', 'later', 'seen'], properties: {
  verdict: { type: 'string', enum: ['PASS', 'FAIL'] }, mustFix: { type: 'array', items: { type: 'string' }, description: 'broken, untrue, or stops or misleads a student: how to see it, its cause, what to do' },
  later: { type: 'array', items: { type: 'string' }, description: 'small and cosmetic things, for after' }, seen: { type: 'string' } } }
const DRAFT = { type: 'object', required: ['file', 'sources', 'wants', 'weak'], properties: {
  file: { type: 'string' }, sources: { type: 'array', items: { type: 'string' }, description: 'address and what was read there' },
  wants: { type: 'array', items: { type: 'string' }, description: 'what the drawing can\'t do and this picture really needs, each with what a student would then see' }, weak: { type: 'array', items: { type: 'string' } } } }
const list = (a) => a.map((f, i) => `${i + 1}. ${f}`).join('\n')
const READ = `Read ${W}/README.md, ${W}/common.md and what they name for your part before anything else.`
const AIM = 'The aim is a lesson that helps someone learn something now, with little friction. Speed counts: while you work run only the checks of what you change; the full page suite once, on the last commit; no new measuring tools where a picture or a test will do; no polishing that only a script can see. Say plainly what you did not check.'

// One full review, one repair, a quick check of the repair
async function track({ key, phase, about, build, look }) {
  let report = await agent(`You build ${about} ${READ}\n${build}\nTests for what is new. Commit and push. ${AIM} Return the report.`, { label: `build:${key}`, phase, schema: REPORT, effort: 'high' })
  if (!report) return { key, verdict: 'NONE' }
  const first = await agent(`You review ${about} You did not write it; don't edit its files; scratch files go to ${W}/review/${key}/. ${READ}\nThe builder says:\n${JSON.stringify(report)}\nThis is the ONE full review: look for everything now. Check in the browser and by calling the tools, not in the report. ${look}\nDo the new tests fail without the change; is an old one weaker? Does the builder's full page log for this commit exist and pass? Run yourself the page test files that cover the change, one at a time, and the quick suites. mustFix: only what is broken, untrue, or stops or misleads a student. Everything else goes to later.`, { label: `review:${key}`, phase, schema: VERDICT, effort: 'max' })
  if (!first) return { key, verdict: 'NOT REVIEWED', report }
  if (first.verdict === 'PASS') return { key, verdict: 'PASS', report, later: first.later }
  report = await agent(`You repair ${about} ${READ}\nThe last report:\n${JSON.stringify(report)}\nA separate reviewer found:\n${list(first.mustFix)}\nMend each at its cause, with a test that fails without it, or show the evidence where you are sure a point is wrong. Of these only what is quick and safe:\n${list(first.later)}\nNo check may get weaker. Commit and push. ${AIM} Return the report.`, { label: `repair:${key}`, phase, schema: REPORT, effort: 'high' }) ?? report
  const check = await agent(`A quick check of a repair: ${about} You did not write it; change nothing. The points to be mended:\n${list(first.mustFix)}\nThe repairer says:\n${JSON.stringify(report)}\nSee each point yourself the way the reviewer saw it, and look at what the repair touched. No new full review. mustFix: only points not mended, or something the repair broke.`, { label: `check:${key}`, phase, schema: VERDICT, effort: 'high' })
  if (check && check.verdict !== 'PASS') report = await agent(`Last repairs: ${about} ${READ}\nStill open:\n${list(check.mustFix)}\nMend each, see it mended, test it, commit and push. ${AIM} Return the report.`, { label: `last:${key}`, phase, schema: REPORT, effort: 'high' }) ?? report
  return { key, verdict: check?.verdict === 'PASS' ? 'PASS' : 'MENDED, LAST POINTS NOT CHECKED AGAIN', open: check?.mustFix ?? [], report, later: first.later }
}

const page = () => track({ key: 'scene-page', phase: 'Page',
  about: `the picture in a lesson (${W}/1-picture.md, 1b-zoom.md, 1c-button.md) for the "learn" MCP server. Branch claude/rh-scene-page, worktree ${T}/scene-page.`,
  build: `First bring in the open change of claude/unfinished-scene-page and merge origin/claude/rh-next: a real merge that keeps what both sides meant, by reading both, with the newest page's card, buttons, tokens and words wherever they differ. Run the page tests of both sides that the merge touches. Then go down "Done when" of 1-picture.md line by line on the code as it is, look at each, and finish what is open: the pictures for docs/screenshots, the texts in system.md and lesson-format.md, the page's size (say what a lesson without pictures now costs to open, and take out what the page never uses, such as the half of the check that only an author needs), and first/lesson.html for the owner (the door lock, its teaching words after eli5.md, by its make.mjs): put a copy into ${W}/out/. What the scripts of 1-picture.md call $KIT is ${K}. Don't go on polishing after that.`,
  look: 'Play a lesson with three pictures as a student who is wrong the first time, in the chat at 717 and 390, the side panel at 620, full screen at 1280, light and dark: is it plain what to press, does the drawing turn solid, does one find the switch and that a part can be pressed, is anything given away before the answer, does anything jump? Then keys alone, less motion, a broken picture between two good blocks, a theme change in the middle, leaving half-way. Look up every fact in the six pictures in a source. Do old lessons look and work as before; did the merge lose anything of claude/rh-next (its page tests on this branch)?' })

const FIRST = [
  { key: 'heart', what: 'how the heart pumps: the four chambers, the valves, which side sends blood to the lungs and which to the body, and what the valves do when a chamber squeezes' },
  { key: 'eye', what: 'how the eye makes a picture: cornea, lens, iris and pupil, retina, optic nerve, and what happens to the lens or the light when one looks at something near' },
  { key: 'volcano', what: 'what is inside a volcano and why it erupts: magma chamber, vent, layers of ash and lava, and what the gas does as the magma comes up' },
  { key: 'battery', what: 'how a battery drives a current: the two sides, what lies between them, which way the electrons and the ions go, and why it runs down' },
]
const start = (p) => agent(`You draw one ready-made 3D picture for lessons: ${p.what}. ${READ} Then ${W}/4-stock.md, ${W}/design.md, and the how-to: node ${K}/tools/draw_scene.mjs. Work only in ${W}/stock/${p.key}/ (picture.json, SOURCES.md, small pictures).
This is the first half. Look the thing up in two good sources or more, and look at how textbooks draw it. Choose what the student is asked: something the flat page can't answer and the 3D shows. Then draw it as richly as the drawing allows, in the look of the six, with ${W}/look/home-page-cell.jpg as what it should come near to: right proportions, the parts a textbook names, steps that show it at work. Look at it with see.mjs at 620 and 300, page and 3D, every step, light and dark, and mend. You may go over the limits for an author in a chat (24 parts, 60 things) if the picture needs it: draw it that way and say so.
At the end say what the drawing itself can't do that this picture really needs: only what a student would miss or take for a mistake.`, { label: `draft:${p.key}`, phase: 'Drafts', schema: DRAFT, effort: 'high' })
const finish = async (p, draft, drawing) => {
  const J = `The five questions of a judge: 1. Is what it shows true, at every step; look it up in two sources yourself. 2. Can the question not be answered from the page alone? 3. Does the proof show that the right answer is right? 4. Does every name point at the right thing at every step, and can it be read? 5. Would somebody who knows the thing know it again, and does nothing look like a mistake? Look at page and 3D at every step at 620 and at 300, light and dark, and near each part.`
  let done = await agent(`You finish the ready-made picture "${p.key}" (${p.what}) in ${W}/stock/${p.key}/. ${READ} Then ${W}/4-stock.md. The first half: ${JSON.stringify(draft)}\nThe drawing has been given what the first four needed: ${JSON.stringify(drawing)}\nUse it, mend what the first half calls weak, bring every teaching text in line with ${W}/eli5.md, name the two sources in the file as 4-stock.md asks. Then ask yourself what the judge will ask. ${J}\nPictures of every step into ${W}/out/stock/${p.key}-*.png. Report with the folder in place of a commit.`, { label: `finish:${p.key}`, phase: 'Pictures', schema: REPORT, effort: 'high' })
  const first = await agent(`You are the judge of a ready-made 3D picture for lessons: ${p.what}. File: ${W}/stock/${p.key}/picture.json. You did not make it and change nothing. Read "A picture is ready when" in ${W}/4-stock.md and the table of tools in ${W}/common.md; make your own drawings into ${W}/stock/${p.key}/judge/ and open each. ${J} Don't be kind: a student learns this from the picture. Everything in this one pass. mustFix: what fails one of the five.`, { label: `judge:${p.key}`, phase: 'Pictures', schema: VERDICT, effort: 'max' })
  if (!first || first.verdict === 'PASS') return { key: p.key, verdict: first?.verdict ?? 'NOT JUDGED', later: first?.later ?? [], done }
  done = await agent(`Mend the ready-made picture "${p.key}" in ${W}/stock/${p.key}/. ${READ} The judge found:\n${list(first.mustFix)}\nSmall things, where quick:\n${list(first.later)}\nEach at its cause; look at every step again; new pictures into ${W}/out/stock/. Report.`, { label: `mend:${p.key}`, phase: 'Pictures', schema: REPORT, effort: 'high' }) ?? done
  const again = await agent(`A quick check of a ready-made picture, ${W}/stock/${p.key}/picture.json; change nothing. These faults were to be mended:\n${list(first.mustFix)}\nThe one who mended says: ${JSON.stringify(done)}\nMake the drawings yourself (tools: ${W}/common.md) and look: is each gone, did the mending break another thing? mustFix: only that.`, { label: `check:${p.key}`, phase: 'Pictures', schema: VERDICT, effort: 'high' })
  return { key: p.key, verdict: again?.verdict ?? 'MENDED, NOT CHECKED AGAIN', open: again?.mustFix ?? [], later: first.later, done }
}
const stock = async () => {
  const drafts = await parallel(FIRST.map((p) => () => start(p))) // all wants together: the drawing is changed once
  const drawing = await track({ key: 'drawing', phase: 'Drawing',
    about: `what the ready-made 3D pictures need from the drawing code of the "learn" MCP server (src/scene/). Branch claude/rh-scene-stock, started from origin/claude/rh-scene-page, worktree ${T}/stock.`,
    build: `Four authors drew first versions (${W}/stock/) and say what they miss:\n${JSON.stringify(drafts)}\nDecide what is worth it for these four and for the rest of the list in ${W}/4-stock.md (known: something that comes to a point, such as a pyramid; things in a circle, such as the coils of a motor), and build that, small and general, in the way the code is written. Also: a ready-made picture may have more parts than one from a chat (say how many the page can draw in time: 1b-zoom.md and 1c-button.md have the times), without a chat being allowed more. The six pictures and all that is drawn today stay the same to the dot (same.mjs). Bring ${K}/src up to your state, so that the authors can use it, and write into ${K}/NEW.md in a few lines what is new and how one writes it.`,
    look: `Draw something with each new thing yourself, wrong and right, and look at page, 3D, the change between them and from near. Do the six look as before? Are the times kept with the largest picture that is allowed? Is a wrong use told to the author in words that help?` })
  const pictures = await parallel(FIRST.map((p, i) => () => finish(p, drafts[i], drawing.report)))
  return { drafts, drawing, pictures }
}
const [pagePart, stockPart] = await parallel([page, stock])
const ready = (stockPart?.pictures ?? []).filter((p) => p?.verdict === 'PASS').map((p) => p.key)
log(`Ready pictures: ${ready.join(', ') || 'none'}; page: ${pagePart?.verdict}`)
const named = await track({ key: 'by-name', phase: 'By name',
  about: `how a lesson takes a ready-made 3D picture by its name (${W}/4-stock.md, "How a lesson gets one") in the "learn" MCP server. Branch claude/rh-scene-stock, worktree ${T}/stock.`,
  build: `Merge origin/claude/rh-scene-page as it is by now. The page part ended so: ${JSON.stringify({ verdict: pagePart?.verdict, open: pagePart?.open })}. Ready pictures, to go into docs/examples/scenes/ or wherever the server reads them best beside the six: ${ready.join(', ') || 'none yet, use the six'} (from ${W}/stock/<name>/picture.json); one that has not passed stays out. Then build what 4-stock.md asks, on the local server and on the worker, and a lesson with the heart (or another ready one) through the real tools: ${W}/out/lesson-with-picture.html.`,
  look: 'Be the model: call research_plan for the heart, for a topic near one, and for a topic without a picture, and write a lesson from what the tools say alone; is the right picture offered, taken, shown; is a wrong name answered helpfully; is nothing said where nothing fits? Play that lesson to the end. Does a lesson without a picture open as fast as before? The worker too.' })
return { page: pagePart, stock: stockPart, named }
