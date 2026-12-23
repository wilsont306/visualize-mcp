# Research and lesson format

The model writes both; the server only checks them. The rules are in `src/research/brief.js` and `src/lesson/check.js`, and the tools' input schemas in `src/lesson/schema.js` describe every field. For a lesson they also state how long each text and list may be, the same numbers `check.js` holds it to. Worked examples: [`examples/balisong-y2k.json`](examples/balisong-y2k.json) , [`examples/quicksort.json`](examples/quicksort.json) and [`examples/python-basics.json`](examples/python-basics.json), each `{ research, lesson }`.

## Research brief (`save_research`)

| Field | Rules |
|---|---|
| `topic`, `summary` | text |
| `kind` | `skill`, `algorithm` or `concept` |
| `sources` | 3 to 20 sources with `id` (1, 2, ...), `title`, `url` (full http(s) address), `type` (video, article, docs, paper, book, forum, course) and `note`. From at least 2 websites |
| `facts` | 3 to 40, each `{ text, sources: [ids] }` |
| `misconceptions` | 1 to 15, each cited the same way |
| `steps` | optional, cited |
| `examples` | optional: the sources' own exercises, `{ text, source }`. Practice and quiz questions that copy one are refused |
| `references` | skills only, required: `{ id, source (a video), start, end (s), what }`, the pro moments to study |
| `safety` | skills only, required: cited advice |
| `prerequisites` | optional list of text |

## Lesson (`teach`)

`{ topic, goal, image?, level?, pace?, blocks: [1 to 12] }`. The page opens on the goal (one sentence, at most 160 characters: what the student will be able to do) and its photo, with **Show me step 1** and **I can already: test me**, which goes to the first quiz, practice or code block. The list of steps is folded under it. Every block has a unique `id`, an optional `title` (a few words that name its idea, shown as the step's heading and in the outline of steps) and an optional `summary` (a short line, about 40 characters and at most 100, that says what the step is for without repeating its name, shown under the name in the outline). Written blocks (`note`, `steps`, `cycle`, `compare`, `flashcards`, `quiz`, `practice`, `code`) need `sources: [ids]` from the brief; `diagram` may have them.

A lesson that breaks a rule is refused with every problem listed, each with the field it is in. A list with too many entries, or too few, is named with its count, and what is wrong inside it is listed too.

Write for someone who wants to learn this now:

- One goal, small enough for about ten minutes in 4 to 8 blocks. For a bigger topic, teach the first part and offer the next in the chat.
- The goal in words a newcomer knows, and each term explained in plain words the first time it appears.
- `level` (`beginner`, `intermediate` or `advanced`) is where the lesson really starts; if it builds on a skill, the first block says so.
- A `title` on every block that names its idea: "Partition around a pivot", not "Quiz".
- A `summary` on every block that says what the step is for: "Guess first: what does a sorted list do?".
- One idea per note, and one action per step, starting with a verb. Short, direct sentences and no filler. A note is at most 360 characters and a step at most 200.
- A path: a short idea, then something to do with it, then the next idea.
- A predict question before the block that shows its answer. Quiz and practice ask only about what an earlier block taught; a question on something new is a predict whose `because` teaches it.
- The last question or problem is the goal itself, on a new case: new numbers or a new situation.
- A `because` on every choice and predict question.
- An `again` on choice and predict questions and number and text problems where you can (see `quiz` and `practice` below).
- An `ask` on the blocks where a curious student would wonder something (see **Questions to ask** below). Not every block needs one.
- The goal and every step's title and summary show from the start, and a step's `ask` when it opens (on a quiz, practice or code block, once it is answered; on flashcards, once the card is turned), so none of them may give away the answer to a question the lesson asks.

`title`, `summary`, `because` and `again` are optional, so a lesson without them is shown. When `teach` shows a lesson, its result names the choice and predict questions with no `because` and the blocks with no `title`, one line each, so the next lesson has them. A block with no `summary` gets a short line made from what it has, such as "2 problems to work out". An `again` is checked like the question or problem it stands in for; the page drops one it cannot read and shows the question or problem without it. It does the same with a block's `summary`, an order or label question's `because` and a diagram's `text`.

**Photos.** The lesson, a `note`, and each item of a `steps` block can have an `image`: `{ file, alt, caption? }` or `{ search, alt, caption? }`. Photos come from Wikimedia Commons. `file` is the exact name of a file there (the part after "File:", at most 240 characters, the longest Commons takes); `search` is a few words, and the server picks the best match. `alt` says what the photo shows. When the lesson is taught, the server looks each photo up: a file that does not exist refuses the lesson, and the page gets a sized image with its author and licence for the credit line. If Commons cannot be reached, named photos are shown unchecked and searched ones are left out. Give the lesson a photo of the goal, and steps a photo where it shows the move or the state better than words.

**Questions to ask.** Any block can have `ask`: up to 2 questions, each about 60 characters (at most 120), two lines on a button, that a curious student would ask at that step ("Why does the duckling follow the first thing it sees?"). The page's **Ask** button opens a short list to tap: the question for where the student is (a hint on a check, why after a miss), then the block's `ask`, then a few the page makes for the kind of step. The one they tap goes to the chat as their message, with the lesson's topic, the step and what they did there. On a quiz, practice or code block, the block's `ask` shows once the block is answered, so it may build on the answer; on flashcards, once the card in play is turned. The page drops an `ask` it cannot read and shows the block without it.

`pace` is `steps` (the default) or `page`. With `steps`, the page grows one step at a time: each block opens in its own cell, and a finished one folds to a line that keeps how it went. Quizzes and practice ask one question at a time. After the last block, each question and practice problem the student missed or skipped comes back in its own cell (as its `again`, if it has one), then a recap asks the student to explain the lesson in their own words for the tutor to check. With `page`, every block is open at once. Either way the student can move freely (the outline of steps jumps to any step, and any question can be skipped) and switch between the two in the page's settings.

In any text, code written in backticks, like `` `len(x)` ``, is shown as code.

- **note** `{ text, image? }`. A blank line in `text` starts a new paragraph. Any other line break becomes a space, as in every text but code.
- **diagram** `{ view: [w, h], shapes, labels?, text? }`. Shapes are `circle {at, r}`, `ellipse {at, r: [rx, ry]}`, `rect {at, size, corner?}`, `path {points, curve?, closed?}`, `arrow {points, curve?}` and `region {points}`, each with an `id` and an optional `style` (thin, dashed, filled, shaded); they must fit in the view. Labels are `{ on: shapeId, text, side? }`. `text` is one or two sentences under the drawing that say what to notice in it, such as what a shaded part is or which way to read it; a diagram with a text cites its `sources` too.
- **steps** `{ diagram?, items: [{ text, image?, highlight?, rig?, t?, tip?, mistake?, why? }], tries? }`. The student walks the steps one at a time, and the step in play shows its tip, mistake, why and photo. When the steps name moments of a rig (`rig`, `t`), the 3D model takes the diagram's place in the card and each step plays its moment.
  - `tries?: { count, target, what? }`: **Try it**, after the last step. The student does the whole thing `count` times (2 to 30) and says how many worked; `target` is how many should (8 for a goal of "8 times out of 10"), and `what` says what counts as a try that worked. Below the target, they pick the step where it went wrong and go over it again. The recap shows the count. Give it to skills, with the numbers from the research.
- **rig** `{ parts, keyframes }`. Parts: `{ id, parent?, shape: box | cylinder | sphere, size: [x, y, z], at?, offset?, axis?: x | y | z, tone? }`. There is exactly one root (no parent); every other part has a hinge `axis`, sits at `at` in its parent's frame, and has its centre at `offset` from the hinge. Keyframes: `{ t, caption?, joints?: { partId: degrees }, turn?: [x, y, z] degrees, move?: [x, y, z] }`. The first `t` is 0, times rise, at most 60 s; a joint left out keeps its last angle. It suits anything made of stiff parts that turn (gears, a lock, planets, a balisong), and the whole of it can slide (`move`); not rope, cloth, dough, paper or a whole body.
  - `tone` is `ink` (dark blue-grey), `metal` (light grey, also a part with no tone), `wood` (brown), `skin` (tan), `accent` (orange) or `paper` (cream).
  - The key under the model names every part: by the label on the shape with the same id, in the steps' diagram or another one, or by the part's own id ("bite-handle" reads "bite handle"). So give parts ids a student can read.
- **algorithm** `{ algorithm: bubble | insertion | selection | merge | quick | heap, input?: 3 to 12 whole numbers from 1 to 99 }`. Under More controls, **In order** and **Reversed** run the same numbers sorted and largest first, and the comparisons each order took show side by side. A lesson about best and worst cases can send the student there, for example in a question's `because`.
- **footage** `{ track: hands | body, references: [brief reference ids], checkpoints?: [{ name, what }] }`. Needs a skill brief.
- **cycle** `{ loop, stages: [{ name, text, diagram?, highlight? }] }`: stages in order. With `loop`, the last leads back to the first, as in a life cycle.
- **compare** `{ columns: [2 to 4], rows: [{ aspect, cells }] }`: things side by side, with a row for each `aspect`. It also holds a small table: the columns' names in `columns`, and a row for each row of data, or of what a query gives. `aspect` is the row's name, on its left.
- **flashcards** `{ cards: [{ front, back, diagram?, highlight? }] }`: cards to turn over, for what has to be known by heart.
- **quiz** `{ questions }`. Questions are `choice {q, options, answer, why}`, `predict {..., reveal?}`, `order {q, items, because?}` (in the right order) and `label {q, diagram, targets, because?}`. `why` has one entry per option: the misconception for each wrong one, and `null` for the right one. Choice and predict questions may add `because` (why the right answer is right, in a sentence, shown with the answer), `hint` (a nudge shown when the student asks after a miss; without one, a question with four or more options rules out one more wrong option and says why) and `again`: the same idea on a new case, as `{q, options, answer, why, because?, hint?}` (no `kind`, and no `reveal` on a predict), which the review asks in place of the one the student missed, so they cannot answer from memory. The first check asks how sure the student is (**Not sure**, **Think so**, **Sure**), and the answer is marked ✓ correct, ✗ not quite, or **?** correct but not sure. A **?** asks the student to explain why it is right before moving on, then shows `because` beside their reason, and the question comes back in the review. A wrong answer they were sure of says so, with its `why`. So write each `why` to name the misconception and say what is true instead. Order and label questions may add `because` too: why the order is what it is (what has to happen before what), or what tells the parts apart, shown with the answer.
- **code** `{ language: python, task: predict | run | modify | make, prompt, code, solution?, hint? }`. The page runs the Python in the browser. `predict`: the student types what the code prints, then runs it to check, and can then change it and run it again. `run`: they run it and experiment. `modify`: they change the code to do what the prompt asks. `make`: they write it (`code` may be empty, or a start). `modify` and `make` need a `solution`: the attempt is marked against what the solution prints, so no expected output is written by hand. A hint shows after the first miss and the solution after the second. Code is at most 60 lines and may not use `input()`. Python's standard library works, so `import sqlite3` runs real SQL on a small table the code makes; numpy, pandas, turtle, threads and the network do not. A `modify` or `make` prompt must not copy a source exercise.
  - `notes?: [{ line, text }]`: at most 8 notes on lines of `code` (200 characters each), read by tapping the line number. A `predict` block's notes open after the guess, and must not give away what the code prints.
  - `also?: [{ language, code, match?: [{ python, line }], differs?: [{ line, text }] }]`: the same program in up to 3 other languages, in tabs beside the Python. `match` pairs the lines that do the same job; `differs` marks lines that look alike but behave differently (at most 8). On a predict block they show after the guess too, as its notes do. They are shown, not run.
  - When the code stops with an error, the page explains the common ones in plain words and marks the line.
- **practice** `{ problems }`. Problems are `number {q, answer, tolerance?, unit?}`, `text {q, accept}` (1 to 20 answers to accept) and `choice {q, options, answer, why}`, each with `solution: [lines]` and an optional `hint`. Number and text problems may add `again`, a new case in the problem's own fields without `kind`, as quiz questions do. Choice problems do not take one.

## What is computed

Only the `algorithm` block (the engine runs the algorithm, so the animation, predictions and practice answers come from the run), the `code` block (the student's prediction and attempt are marked against what Python really prints) and the `footage` comparison (joint angles from tracked landmarks, aligned with dynamic time warping). Everything else comes from the model's research, and the page says so.
