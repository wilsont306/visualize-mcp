export const meta = {
  name: 'lesson-page-work',
  description: 'Lesson page: list over the lesson, five-year-old wording, better questions, small faults; builder, one separate review, one repair, a quick check; then joined',
  phases: [{ title: 'Page' }, { title: 'Words' }, { title: 'Questions' }, { title: 'Small' }, { title: 'Join' }],
}
const W = '/home/user/work', T = '/home/user/wt'
const REPORT = {
  type: 'object',
  properties: {
    branch: { type: 'string' }, commit: { type: 'string' }, changed: { type: 'string' },
    checks: { type: 'array', items: { type: 'object', properties: { check: { type: 'string' }, result: { type: 'string' } }, required: ['check', 'result'] } },
    pictures: { type: 'array', items: { type: 'string' } },
    testsChanged: { type: 'string', description: 'existing tests changed on purpose, and why' },
    notDone: { type: 'array', items: { type: 'string' } },
  },
  required: ['branch', 'commit', 'changed', 'checks', 'notDone'],
}
const VERDICT = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['PASS', 'FAIL'] },
    mustFix: { type: 'array', items: { type: 'string' }, description: 'broken, untrue, or stops or misleads a student: how to see it, its cause, what to do' },
    later: { type: 'array', items: { type: 'string' }, description: 'small and cosmetic things, for after' },
    seen: { type: 'string' },
  },
  required: ['verdict', 'mustFix', 'later', 'seen'],
}
const list = (a) => a.map((f, i) => `${i + 1}. ${f}`).join('\n')
const READ = `Read ${W}/README.md, ${W}/common.md and what they name for your track before anything else.`
const AIM = 'The aim is a lesson that helps someone learn something now, with little friction, and that works right inside Claude. Speed counts: while you work run only the checks of what you change; the full page suite once, on the last commit; no new measuring tools where a picture or a test will do; no polishing that only a script can see. Say plainly what you did not check.'
const TRACKS = [
  { key: 'page', phase: 'Page', branch: 'claude/rh-page-wip', task: `parts A and B of ${W}/wishes.md (the list of steps over the lesson, the wider card, the names in the 3D picture)`, more: `Finish or take out the older open work in the "Unfinished" commit first, test it, and commit. Look at every step kind at 390, 620, 717, 1280, 1440 and 1920, with a lesson of 7 steps and one of 20. Bring docs/design/system.md and FEATURES.md up to date. Pictures at 1280x800, deviceScaleFactor 2, of ${W}/lessons/sn2: step 2 with the list closed and open, a question, a step with text and picture, in ${W}/out/page/.`, look: 'Is the lesson plainly the main thing, is the list quiet, does it open when wanted and never when the pointer only passes by, does anything jump, does each step use the wider card well? Are the names in the 3D picture readable, at the right parts, never on each other while it turns and plays? Then keyboard alone, touch, Esc, a press beside it, 20 steps in a low window, right-to-left, larger text, the chat at 717 and 390, the side panel at 620.' },
  { key: 'words', phase: 'Words', branch: 'claude/rh-eli5', task: `part C of ${W}/wishes.md, which is ${W}/eli5.md (what teaches is written for a bright five-year-old, what asks stays at the level of the course)`, more: `The rule in the tool is there: read it once more, then "Explain it like I'm 5" in the Ask list if it is not in yet, then the lessons: copy ${W}/lessons/sn2 to sn2-eli5 and rewrite there what teaches (questions, choices, numbers and sources stay), run it through the tools with its make.mjs, and write BEFORE-AFTER.md beside it; then docs/examples/, cell, sort and area the same way. Put the rewritten folders (without lesson.html) into work/lessons/ on the branch claude/lesson-work in a commit of its own (the checkout in /home/user/visualize-mcp is on it) and push it, so that the other machine can fetch them; not on your own branch.`, look: 'Read the teaching texts of the rewritten lessons as three people: someone who left school at ten (follows every sentence at first reading), the student (can still answer every question from what was taught, with the course\'s words known by then), a professor (nothing false, also in the comparisons). Quote each sentence that fails, with a better one. Compare questions, choices, numbers and sources with the old files by program. Then write one lesson yourself from the tool\'s text alone: does it come out this way, do the remarks help or nag?' },
  { key: 'questions', phase: 'Questions', branch: 'claude/rh-ask-better', task: `"Part questions" of ${W}/weak.md (pictures beside questions, help after a miss for order and label)`, more: '', look: 'Take questions of each kind with a picture and without, at 390, 620 and 1280: get them wrong twice, ask for help, meet them again in the review. Does the picture ever give the answer away, does the help say more than was asked, does anything jump or leave the view? Then write three questions with pictures from the tools\' texts alone, one of which gives itself away: is it caught?' },
  { key: 'small', phase: 'Small', branch: 'claude/rh-small', task: `"Part small" of ${W}/weak.md (an honest time, photo credits, Ask where there is no chat), and after it the last section (part "rest")`, more: 'Commit each of the three, and each fault of the rest, by itself.', look: 'Time: walk two lessons by the stopwatch and compare. Photos: a stand-in for Commons that answers 429, late, half, or not at all: how long does the whole call take, what does the credit line say? Ask: the lesson as a file, in the test host that takes messages, in one that takes none; read what Claude would get from the address. The rest: each number seen on the page before and after.' },
]
const track = async (t) => {
  const about = `${t.task}, for the "learn" MCP server. Branch ${t.branch}, worktree ${T}/${t.key}.`
  let report = await agent(`You build ${about} ${READ}\n${t.more}\nTests for what is new. Commit and push. ${AIM} Return the report.`, { label: `build:${t.key}`, phase: t.phase, schema: REPORT, effort: 'high' })
  if (!report) return { key: t.key, verdict: 'NONE' }
  const first = await agent(`You review ${about} You did not write it; don't edit its files; scratch files go to ${W}/review/${t.key}/. ${READ}\nThe builder says:\n${JSON.stringify(report)}\nThis is the ONE full review: look for everything now. Check in the browser and by calling the tools, not in the report. ${t.look}\nDo the new tests fail without the change; is an old one weaker? Is the builder's full page log for this commit, and does it pass? Run yourself the page test files that cover the change, one at a time, and the quick suites. mustFix: only what is broken, untrue, or stops or misleads a student. Everything else goes to later.`, { label: `review:${t.key}`, phase: t.phase, schema: VERDICT, effort: 'max' })
  if (!first) return { key: t.key, verdict: 'NOT REVIEWED', report }
  if (first.verdict === 'PASS') return { key: t.key, verdict: 'PASS', report, later: first.later }
  report = await agent(`You repair ${about} ${READ}\nThe last report:\n${JSON.stringify(report)}\nA separate reviewer found:\n${list(first.mustFix)}\nMend each at its cause, with a test that fails without it, or show the evidence where you are sure a point is wrong. Of these only what is quick and safe:\n${list(first.later)}\nNo check may get weaker. Commit and push. ${AIM} Return the report.`, { label: `repair:${t.key}`, phase: t.phase, schema: REPORT, effort: 'high' }) ?? report
  const check = await agent(`A quick check of a repair: ${about} You did not write it; change nothing. The points to be mended:\n${list(first.mustFix)}\nThe repairer says:\n${JSON.stringify(report)}\nSee each point yourself the way the reviewer saw it, and look at what the repair touched. No new full review. mustFix: only points not mended, or something the repair broke.`, { label: `check:${t.key}`, phase: t.phase, schema: VERDICT, effort: 'high' })
  if (check && check.verdict !== 'PASS') {
    report = await agent(`Last repairs: ${about} ${READ}\nStill open:\n${list(check.mustFix)}\nMend each, see it mended, test it, commit and push. ${AIM} Return the report.`, { label: `last:${t.key}`, phase: t.phase, schema: REPORT, effort: 'high' }) ?? report
  }
  return { key: t.key, verdict: check?.verdict === 'PASS' ? 'PASS' : 'MENDED, LAST POINTS NOT CHECKED AGAIN', open: check?.mustFix ?? [], report, later: first.later }
}
const done = await parallel(TRACKS.map((t) => () => track(t)))
const joined = await agent(`You join the finished tracks of the lesson page of the "learn" MCP server into claude/rh-next, worktree ${T}/next (from origin/claude/rh-next). ${READ} Then: ${JSON.stringify(done)}
Real merges, in this order: claude/rh-page-wip, claude/rh-small, claude/rh-ask-better, claude/rh-eli5, and origin/claude/rh-notes if its last commit is not marked "Unfinished". The work folder stays out of claude/rh-next. Keep what both sides meant; teach's entry stays under 47,000 (node ${W}/entry.mjs <worktree>). Where a track was not checked again, see its open points yourself first. Then play three lessons to the end in the browser (${W}/lessons/sn2 in its new words, code with Python, a how-to with photos) in the chat at 717 and 390, the side panel at 620 and full screen at 1280, and open the pictures: what falls between two parts shows only here. Run all suites on the last commit. Push. ${AIM} Return the report.`, { label: 'join', phase: 'Join', schema: REPORT, effort: 'high' })
return { done, joined }
