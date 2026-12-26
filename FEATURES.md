# Features

What the lesson page does for a learner, and how to check each part. Every feature has a driver: a page test that walks
the page to the feature's end state in a stand-in MCP Apps host and saves a screenshot of it.

Run every driver and save every screenshot:

```bash
SHOTS=docs/screenshots npm run test:host
```

Run one driver: `SHOTS=docs/screenshots node --test --test-name-pattern="<driver>" <file>`.
Without `SHOTS` the tests run the same and save nothing.

## guidance

Claude is asked for lessons that teach. That means plain words, one small goal, every step named, a guess before the
explanation, a reason with every answer, and about ten minutes long. A question or problem can carry a new case
(`again`) for the review. Order and label questions can say why too, and a diagram can say what to notice. teach shows
the lesson and names what the next one should do better: questions with no reason, steps with no title, right options
that are the longest, new cases with the same right answer, and no key points.

- Driver: `page-tests/host-guidance.js`, "the worked examples follow the guidance"
- Also: `test/rules.test.js`, `test/questions.test.js`, `test/limits.test.js`, `test/server.test.js` (`npm test`);
  `page-tests/host-walk-content.js`, "a balisong order question missed, then shown, says why" and "a Python diagram step
  says what to notice"
- Screenshots: `guidance.png` (the opening card with the goal and every step by name), `walk-content-why.png`,
  `walk-content-diagram.png`

## map

You always know where you are and what comes next.
- Every step has a heading that names it.
- A Next line under the card says where Continue goes.
- The steps' numbers and marks run down the side. Their names and summaries come out over the lesson, for a mouse that
  stays on the numbers, the keyboard or a press of the button on top, and nothing under them moves.
- On a phone a thin bar with a mark per step stands in for them, and a tap on it opens the list.
- "I can already: test me" goes from check to check; a run opens on its practice.

- Driver: `page-tests/host-map.js`, "the steps as a list"
- Also: `page-tests/host-names.js`, "the names come out for a mouse that stays on the numbers"
- Screenshots: `map.png` (the Steps list), `map-next.png`, `map-phone.png`, `map-phone-list.png`, `map-phone-20.png`

## progress

Each step's mark shows what was done there:
- grey: not tried;
- amber: skipped or guessed;
- red: wrong;
- green: right first time.

Going back keeps the marks. Misses, skips and guesses come back in a review, as a new case where the lesson gives one.
The recap names the goal and asks you to explain it in your own words. It counts what was right first time and what is
still to put right, offers "Try again" for each of those, and asks before clearing.

- Driver: `page-tests/host-progress.js`, "the recap names the goal"
- Also: `page-tests/host-walk-page.js`, "Try these again gives a fresh try"
- Screenshots: `progress.png` (the recap), `progress-bar.png` (the marks), `walk-page.png` (Try again)

## feedback

Every checked answer says why the right answer is right, straight under the options. A first miss keeps the answer
back so you can try again. Practice offers the worked solution after two misses, or after one when there is no hint. A
wrong code prediction says why, from the lesson's line notes, and marks only the words that differ. Under the chat's
height cap, what a check says comes into view with the button after it.

- Driver: `page-tests/host-feedback.js`, "a right answer says why it is right"
- Also: `page-tests/host-walk-page.js`, "under the cap, a code step shows what its check says"
- Screenshots: `feedback.png`, `feedback-code.png`, `walk-page-band.png`

## fit

The lesson fits the chat.
- Inline, the frame is as tall as the step and shrinks after a tall one.
- A step taller than the chat allows says so at its top, with one button to full screen.
- On a phone the step gets the room.
- The step bar's buttons are 44px tall to tap.

- Driver: `page-tests/host-fit.js`, "a step taller than the chat"
- Screenshots: `fit.png`, `fit-shrink.png`, `fit-opening.png`, `fit-phone.png`

## algorithm

You watch the run first, with the pivot and the boundary marked and named in the note. Practice comes after the run,
on a fresh list: a first miss gets Try again before the answer shows. The first answer counts as a check. A miss comes
back in the review as the same kind of problem on a new list. In order and Reversed run the same numbers sorted and
largest first, with the comparisons side by side (17 against 28 in the quicksort example).

- Driver: `page-tests/host-algorithm.js`, "try one yourself"
- Also: `page-tests/host-walk-content.js`, "In order and Reversed run the same numbers"
- Screenshots: `algorithm.png` (mid-run), `algorithm-practice.png`, `walk-content.png` (in order, with the counts)

## skill

How-to steps have one forward button, and the 3D move plays each step's moment beside it, with the step's parts lit.
The names of the parts stand at them in the picture and go with them as it turns; a key has only what the picture does not
say (and any part the model doesn't have). On a phone the model stays in view while the steps scroll under it. Try it counts how many
tries worked against a target, goes over the step that went wrong, and shows in the recap. The 3D card opens with its
caption and Play. The footage step starts with what to look for, and on a phone says Load my clip can film the try.

- Driver: `page-tests/host-skill.js`, "Try it: the student counts how many tries worked"
- Also: `page-tests/host-walk-skill.js`, "on a phone the model stays in view"
- Also: `page-tests/host-names.js`, "parts have their names in the picture"
- Screenshots: `skill.png`, `skill-steps.png`, `skill-footage.png`, `walk-skill.png` (a phone, mid-steps),
  `walk-skill-rig.png`, `walk-skill-steps.png`, `walk-skill-glass.png`

## test me

A test shows what you know and what to go over. Claude sets one from the same research as a lesson, or on its own.
- One question at a time, with no help and no marks. You can skip, go back, say "Not sure", or hand it in early.
- Handed in, it shows topic by topic how it went, the weakest first, and why each answer is right. "Teach me" asks Claude
  for a short lesson on one topic.
- A word or a close number that was marked wrong and means the same, you can count as right, and take that back. The results
  say how many you counted. Where the right answer stands in yours with more words, the page asks if yours means the same.
- The page keeps your answers when it loads again, where the browser lets it.
- A lesson with enough new cases ends with a short test of its own, which opens at once.

- Driver: `page-tests/host-exam.js`, "a word marked wrong can be counted by the student’s own word"
- Also: `test/exam.test.js` (`npm test`), what a test must hold to and what is left out of one

## come back tomorrow

A chat forgets the lesson. After a miss, or a set of practice problems, you can have a reminder for another day, for
3 new questions on what you missed. On a computer that is a press, a pick and Save; on a phone one press asks Claude.
- It opens Google Calendar filled in, gives a file for any other calendar, or asks Claude to remind you: whichever the chat
  can do. The page never says that a reminder is set, as you save it yourself.
- What stands in the calendar brings Claude back to the same research, for the 30 days it is kept. After that Claude
  looks it up again.
- The event is private and its title names no subject. The server keeps nothing new.

- Driver: `page-tests/host-come-back.js`, "its list says the hour and what each way needs"
- Also: `test/come-back.test.js` (`npm test`), the hour, the words, the link, the file and what `research_plan` gives back

## tutor

Ask sends a whole question to Claude in one press, in plain words with no JSON. Where you are still reaches Claude
through the model context. What happened to a message shows right by the button that sent it. If it did not reach the
chat, it is offered to copy. While the lesson is written the page says so. A lesson that can't be shown offers "Ask
Claude to make it again".

- Driver: `page-tests/host-tutor.js`, "Ask’s first question is one full request"
- Screenshots: `tutor.png`, `tutor-check.png`, `tutor-retry.png`, `tutor-loading.png`

## robust

The page holds up when things go wrong, and on small screens.
- Code wider than its box fades at the right edge, with a note to swipe.
- Esc, then Tab, leaves the code editor.
- When Python can't load, a code step says so in one line, can try again, and can ask Claude to check the guess.
- A loop that never ends is stopped after 5 seconds, even one that catches the stop.
- If Python itself breaks while code runs, nothing is marked: the step says so, and the next run starts Python afresh.
- Larger text scales the answers, code and tables too.
- On a phone, long words wrap and diagram labels stay at 13px or more.

- Driver: `page-tests/host-robust.js`, "code wider than its box shows a fade"
- Also: `page-tests/python.js` (`npm run test:python`), with real Python
- Screenshots: `robust.png` (code on a phone), `robust-python-failed.png`, `robust-diagram-phone.png`

## Also checked

`page-tests/host.js` covers the main paths: the bridge, the step bar, the review, the recap, the chat look, and the
screens for lessons that can't be shown. Its screenshots are `lesson-newer-fields.png`, `lesson-left-out.png` and
`lesson-cannot-show.png`. `page-tests/python.js` runs code steps with real Python.

`npm test` also covers what comes before the page: `test/sooner.test.js`, what the research asks for, when it stops and
where it is kept; `test/find-photos.test.js`, the photos the model looks at before it uses one; `test/limits.test.js`,
the limits the tools state and hold a lesson to, and that no call holds the server up. `page-tests/worker.js`
(`npm run test:worker`) runs the tools in Cloudflare's runtime, with a stand-in for Wikimedia Commons.
