# Part 1. The picture in a lesson

> **Changed on 24 December:** in a lesson there is no line to drag: a button turns the page into 3D. `1c-button.md` says how and wins over every sentence here about a line, a grip or a slider.

`<name>` is `scene-page`: branch `claude/rh-scene-page`, worktree `/home/user/wt/scene-page`. Read `COMMON.md` first.

**What is there afterwards:** a lesson that carries a picture shows it: question, flat page, line, proof, steps, review. The six examples can be played. The chat's model is told nothing yet, so no lesson changes by itself. **This is what the owner sees first.**

**Start:** if `git merge-base --is-ancestor origin/claude/rh-d-answers origin/claude/rh-d-base` fails, merge `origin/claude/rh-d-answers` first: it rewrote how a question is asked. The line numbers below are from that branch (6cf6f06).

## Owns

| File | |
|---|---|
| `src/scene/look.js`, `shape.js`, `model.js`, `solid.js`, `view.js`, `raster.js`, `paper.js`, `draw.js`, `names.js`, `check.js` | from the kit |
| `src/page/scene.js` and one block of styles in `src/page/lesson.html` | from the kit's `src/page/scene.js` and `page/scene.css` |
| `docs/examples/scenes/lock.json`, `cone.json`, `plant-cell.json`, `geyser.json`, `roman-bath.json`, `speaker.json` | from `examples/`, each with `"v": 1` first |
| `test/scene.test.js`, `page-tests/host-scene.js` | |
| own sections in `docs/design/system.md` and `docs/lesson-format.md` | |

Named touches: `src/page/lesson.js` and `src/lesson/check.js` (the block). **Leave the list `BLOCK_TYPES` as it is.** The schema and several old tests count it, and it is what the model is told; it should not hear of a picture before it can make one. The type check (561) takes `[...BLOCK_TYPES, 'scene']`, and `FIELDS` gets `scene: ['title', 'picture']`. Part 2 puts `scene` into the list.

Not yours: `src/scene/thumb.js`, `howto.js`, `src/learn.js`, `src/store.js`, `src/lesson/schema.js`.

## What to build

**1. The drawing code**, moved from the kit (COMMON.md), with the names it exports. `page/demo.js` is only the kit's stand-in for a lesson: read it for the order of things, don't move it. **Put one picture into a card of the real page first and look at it**: nobody has seen that yet, only the kit's own page.

**2. The block** in `src/lesson/check.js`: `scene` needs a title and a `picture` with `v` 1. What is wrong inside the picture is what `checkScene(b.picture, { wordsOnly: true }).problems` says; write no rules of your own. The reader then leaves the block out with the usual note, as it does with any other. Tried on a copy: three lines, eight broken pictures, the lesson went on each time. The texts inside `picture` go through the same cleaning as all others.
If drawing fails all the same, the note stands in the card in place of the picture and "Continue" works. **One bad picture never costs the lesson.**

**3. The question.** When a lesson opens, a `scene` block becomes a quiz of one question whose kind is `scene`. So marks, "How sure", Ask, review, "test me", the recap and the outline work as they do for other questions. `viewFor` (1504) gets a view for it. What differs from a choice question:

- *Order on the card:* question, picture, caption, answers, then the comment.
- *Letters and numbers:* `{plug}` in a text is a ringed letter, for a screen reader the part's name; after the answer it is letter and name. The answers' rings show 1, 2, 3, 4, and those keys pick them (keydown, 3466 to 3515). A to H pick nothing on such a card. Letters come from `letters(model)`: a part that isn't there at first comes last.
- *What goes to the chat* (Ask, the summary) has the parts' names, never letters.
- *A screen reader* hears the caption, then, when the line rests, "Now in 3D: Body, Plug, …" (the names of the parts that are there), and each step's words as they come. The drawing itself is silent.
- *Check* takes the answer. The other answers go away at once. The main button already shows the first step's name, or "Continue", and can't be pressed until the line rests; it keeps the keyboard's focus. Then `enter()`.
- *The proof* (`guess.after`): with 0 the verdict comes when the line rests. Else the main button is the next step, up to that one. At the proving step `then` shows at once, in bold, and the verdict when `show()` is over. Nowhere on the page, the outline included, is there a mark of right or wrong before that. If the student goes to another step of the lesson first, the answer counts as it was given.
- *One try.* No "Try again", no hint. After a wrong answer the right one comes back beside the picked one, both marked as elsewhere. "Correct, but you weren't sure" works as elsewhere.
- *"Show me"* stands where other questions have "Skip". It needs no answer, goes the same way to the proof, and then gives "The answer" and why. The question counts as skipped and comes back.
- *Steps after the proof:* the main button carries `do`; `then` in bold and `say` stand under the picture. "Back" beside it goes one back, never before the proof. After the last: "Continue".
- *In the review* the page is flat again and the answers are in another order. After the proof comes "Continue"; the steps after it are not repeated.

A way that keeps `ask()` (1355) one function: `check()` takes the answer; what comes after it moves into `judge(r)`; `v.prove ? v.prove(c, judge) : judge(r)`.

**4. The picture in the page.** `size()` as soon as the width is known, `draw()` when it comes within 400 pixels of the view. Again on another width, theme or text size. When Check or a step is pressed and the picture is not wholly in view, it is brought into view with the card's own means (`inView`). Letters under a narrow picture become a list of names after the answer; it holds only parts that are there now.
The kit's page part doesn't have these yet: a change of theme, width or text size while it is shown; a fault in drawing caught and answered with the note; what a screen reader hears; what happens when the student leaves the card half-way.

**5. The contract.** Your section in system.md: the picture's own properties, its sizes, the ten tones, and this exception to "Only opacity and colour animate. Nothing slides, grows or moves.": "In a 3D picture the line and the steps move, because the movement is what is being taught."

**6. One look with the website.** A test reads ink, yellow, paper and shadow from `look.js` and from `site/hero/` where the drawn first screen is on the branch, and fails when they differ. Where it is not yet, the test says it was skipped and why.

**7. A click goes near** (added 24 December 08:45, asked for). It is made and tried in the kit by someone else at the same time: `1b-zoom.md`, last section. When `kit/CHANGES.md` has a heading "Zoom", take it over and do what "Then: in the real page" in `1b-zoom.md` asks. Do everything else of this part first; this part is not done without it.

**8. A lesson to show the owner**, not in the repo: `/home/user/work/first/lesson.json`, about how a door lock works, four or five steps, two of them pictures (the lock, and one you draw), with real sources. Bake it into `lesson.html` beside it the way `teach` does (`src/learn.js`, 151 to 156): `buildLesson({ brief, lesson, media })`, where the brief has `references` and `safety` even when they are empty. Without them the page stops before the first card. Play it through once, wrong on purpose the first time.

## Done when

Commands run in the worktree. `KIT` is `/home/user/work/kit`.

| | What | How to check |
|---|---|---|
| 1 | The code draws as the kit does | `node $KIT/tools/same.mjs src/scene` ends with "0 differ", or each difference is explained with a picture before and after |
| 2 | `test/scene.test.js`, in `npm test`: the six examples are laid out and drawn at 230, 345 and 620 pixels at every stage and half-way to it; every point of a cut face lies on the same dot on the page and in 3D (a hundredth of a pixel); an eighth of `grid.mjs`, no crash; no stretch without a pause over 60 ms (middle of three, 620 pixels, 2 dots); eight names of two lines at text sizes 1 to 3 and widths 230 to 900 all have a place and don't touch (`large.mjs` as a pattern); no colour of a picture outside `look.js` | `node --test test/scene.test.js` |
| 3 | `page-tests/host-scene.js`, with the lock (a step proves), the bath (the 3D proves) and the cone (the last step proves), at 390 and 717 pixels, light and dark: right, wrong, "Show me", unsure; steps, Back, Continue; the review; keys alone from the question to Continue, 1 to 3 pick, B picks nothing; less motion; what a screen reader is told, in order; theme, width and text size changed while a picture is shown; the card left half-way and opened again; the line pulled to both ends with mouse, finger and arrow keys; one finger over the picture scrolls the page | `bash …/slot.sh node --test page-tests/host-scene.js` |
| 4 | Before the answer: no name of a part can be seen, `simplified` isn't there, the line isn't there. Before the proof: no verdict, no reason, no mark, also not in the outline | tests in the same file; the reviewer looks |
| 5 | The words come first: after a press on Check or a step the button and the words have changed in the next frame, before anything is drawn | a test; and by hand with `$KIT/tools/look2.cjs` as a pattern: a press to the next frame under 50 ms, no task over 200 ms with six pictures at once, slowed four times |
| 6 | Nothing jumps: the picture is as high before it is drawn as after | a test |
| 7 | A lesson with a broken picture between two good blocks opens, shows the note, and goes on. Broken in six ways: `v` 2, no picture, no `parts`, a row of a million, a `size` made of words, a part `in` one that isn't there. One that only looks odd must show: a part with the id `constructor`. And when drawing itself fails (the test makes `putImageData` throw), the note stands in the card and Continue works | tests |
| 8 | Old lessons look and work as before, and the model is told what it was told before | all suites; no old test changed |
| 9 | The page grew by at most 150 kB, 48 zipped (the kit alone takes 126.4 and 40.9; the page had 3,260,775 letters, 753,706 zipped, on 6cf6f06) | `node -e "import('./src/page.js').then(async (p) => { const h = await p.buildLesson(); console.log(h.length, require('zlib').gzipSync(h).length) })"` here and on `origin/claude/rh-d-base` with d-answers |
| 10 | It looks like `pictures/flow.png` and belongs beside the website's first screen | `docs/screenshots/scene-*.png`: question, half-way, proof, last step, at 390 and 717, light and dark; one "Whole lesson" with three pictures; one with large text |
| 11 | Every fact in the six examples is true | **the reviewer**, not the builder, looks each up in a source and lists it: how a key's notch and the pins work; what a leaf cell loses in salt water and what keeps its shape; why a geyser erupts; what stood under a Roman bath's floor, and how the hot air left; that a cone holds a third; what moves a loudspeaker's cone |
| 12 | Going near works in the real page as `1b-zoom.md` says, points 1 to 7 | the tests named there, and the reviewer by hand at 390 and 717 |
| 13 | The lesson for the owner exists and can be played in any browser | open `first/lesson.html` |

**For the owner afterwards**, through the coordinator: `first/lesson.html`, a light and a dark picture side by side with the question which of the two darks they like (dark desk, or paper-white as on the website), and what comes next.
