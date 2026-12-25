# 3D pictures in lessons: the design

> **Changed on 24 December:** in a lesson there is no line to drag: a button turns the page into 3D. `1c-button.md` says how and wins over every sentence here about a line, a grip or a slider.

24 December 2026, second version. The owner wants 3D in the lessons. A first version was tried by a fresh author and attacked by a sceptic. This version goes through everything they found (the table at the end) and is the one to build.

**Try it:** open `/home/user/work/play.html` in any browser: six pictures with their questions. Add `?dark` for the dark look, `?text=1.5` for large text. It is one file of 64 kB and needs no network.
**Look at it:** in `/home/user/work/pictures/`: `flow.png` (question, line, proof; and on a phone), `six-light.png`, `six-dark.png` and `large-text.png`.

## 1. In short

- **A picture is a question.** The student sees a flat page as in a textbook, with a letter on each part, and picks an answer. Then a line crosses the page and the same thing stands up in 3D. The picture itself shows who was right. Only then come "Correct" or "Not quite" and the reason.
- **The model draws only the flat page**: the thing sawn through its middle, in true lengths. The tool makes it solid and sets the eye, the light, the letters, the names and the line. The page lies in the 3D picture, so the two always fit.
- **It draws with a new tool, `draw_scene`.** The tool answers with everything that is wrong and how to mend it, or with a small picture to look at. The lesson then only names the picture.
- **Our own small code draws it**: no graphics card, no three.js. Every device can show it, any number of pictures fit on a page, and the server can draw too.

What is different from the first version:

| Before | Now |
|---|---|
| "Correct" came before any proof | The picture shows the answer first. The author says which moment does (`guess.after`) |
| Cuts, and plans from above | Only cuts. The view from above broke the line |
| Plain pastel things with blue lines | Stacked paper sheets, each colour with its own dark line, as in the website's newest picture |
| Names could be pressed, parts told their job, label questions | Gone from this version: too much at once |
| A press froze the page for up to 0.9 seconds | The next frame comes within 11 to 37 ms, also on a device slowed four times |
| The model read 4,352 letters about 3D in every concept lesson | One line. It reads the rest only when it wants to draw |

## 2. What the student sees and does

1. **The question** stands on top: "This key fits the slot, but one of its notches is too deep. What happens when you push it in?" Below it is the flat page in ink and greys, a ringed letter for each part, and the tag "Textbook". Then a line of caption and two to four answers, numbered 1, 2, 3 (letters belong to the parts).
2. **The student picks one** and says how sure they are, as in every other question. The main button is "Check". Beside it, instead of "Skip", is "Show me": it goes the same way and gives the answer, and the question comes back at the end.
3. **Check.** The other answers go away. After 0.6 seconds a line comes in from the right and crosses in 1.6 seconds. Behind it stands the thing in 3D. Letters turn into names on the spot.
4. **The proof.** If the 3D itself shows the answer, the verdict comes now. If a step shows it, the main button is that step: "Push this key in". The student presses it and sees what happens. Then: what happened in bold, "Correct" or "Not quite", and why. There is one try, because the picture is the answer.
5. **The steps after it**, one button each: "Try the right key". What is new gets a yellow line round it and a yellow name. "Back" goes one step back, never before the proof. After the last one the button says "Continue".
6. **The line stays.** Its yellow grip can be pulled at any time, all the way to both ends, to compare page and thing. The page shows the same step as the 3D. A step leaves the line where the student put it.
7. **It comes back** in the review if it was missed or skipped: flat again, with the answers in another order.

Why in this order: a guess first makes the answer stick (Brod 2021), a moving picture alone teaches no more than a still one (Hegarty 2003), one good view teaches as much as many (Garg 1999), small steps with a stop after each help (Rey 2019). Guess, see, explain is an old and tested way to teach science (White and Gunstone 1992).

## 3. What the author writes

One picture is one JSON object, usually 1,100 to 2,500 letters. The one the model gets to read is `EXAMPLE` in `kit/src/scene/howto.js`: a cone and a can.

**The picture**

| Field | What it is | Limit | Left out |
|---|---|---|---|
| `id` | a short name | 24 letters, digits, `-`, `_` | refused |
| `caption` | the line under the picture, read before the guess | 120 letters | refused |
| `simplified` | what is out of scale or left out; shown after the answer | 160 | nothing is said |
| `guess` | `{ q, options, answer, because, after }` | q 160, 2 to 4 options of 60, because 200 | refused |
| `guess.after` | what shows the answer: 0 the 3D itself, 1 the first stage, and so on | up to the number of stages | refused if there are stages, else 0 |
| `parts` | what is there; a part comes after those it names | 24, and 60 things with all copies | refused |
| `stages` | the steps | 6 | no steps |

`{plug}` in a question, an answer or the reason is that part's letter, and after the answer letter and name.

**A part**

| Field | What it is |
|---|---|
| `id`, `name` | 2 to 8 parts have a name (24 letters); the student learns those |
| `shape` | `box` (size, corner), `oval` (size), `path` (points, smooth), `pipe` (points, wide), `fill` (level), `spring` (size), `arrow` (points) |
| `at` | `[x, y]`, its middle. Or another part places it: |
| `on` with `x`, `under` | what it stands on, what it hangs from. Both: it reaches from one to the other |
| `in` | what it is inside: one part or a list |
| `with` | what it moves along with |
| `empty` | `true`: a space in the part it is in |
| `round` | `"standing"` like a bottle, `"lying"` like a barrel on its side |
| `deep` | how far it goes back from the page |
| `row` | `{ n, step, rows }`: n to the right, `rows` of them behind |
| `tone` | white, cream, straw, rose, red, sky, blue, green, violet, grey |
| `print` | a word or number on it, 12 letters |
| `hide` | not there at first: `true`, or the side it comes in from: `"left"`, `"right"`, `"above"`, `"below"` |

In a row, `size`, `deep`, `level`, `tone` and `print` can be lists, one value for each copy, the front row first: `[1, [2, 3, 4]]` or `[[1, 2], [1, 3], [1, 4]]`.

**A stage**: `do` (the button, 40), `then` (what happens, 60), `say` (why, 200; not needed at the stage that shows the answer), and what is new: `show`, `hide`, `change` (at, x, size, points, level, deep, tone, print), `lit`. A change stays.

**In the lesson** the model writes only the name: `{ "type": "scene", "id": "lock-ef63", "title": "What the key does", "sources": [1] }`. The server puts the kept picture into the block: `"picture": { "v": 1, … }`. A lesson written by hand carries `picture` itself. The page always gets a whole block and never has to look anything up.

## 4. From flat to solid

The first line that fits counts:

| Part | Becomes |
|---|---|
| arrow | ink in the page itself |
| spring | a coil |
| pipe without `deep` | a round pipe |
| fill | what its space is, up to `level` |
| `round` given | spun about its middle line |
| `deep` given | goes straight back that far |
| on the middle line of a round thing that holds it | round with it |
| oval | a ball, or an egg about its longer line |
| the rest | goes straight back, as deep as what holds it, else 4 tenths of the picture's size |

What has something in it is cut open along the page. The rest stays whole, so a ball stands half out of the page.

**The eye never moves.** It looks straight at the cut from a little above (12.5 up for 23 away, as on the website). Because it looks straight ahead, everything that lies in the page keeps its shape and place. That is why page and 3D fit to the pixel at the line. Only when a thin plate would be seen from its edge does the eye stand to one side.

**Size.** From 480 pixels wide: 250 to 340 high, names left and right. Narrower, or when large text leaves no room: 190 to 300 high, letters in the picture, and after the answer the names in a list below it. The height is known as soon as the card is built, so nothing jumps.

**Names.** Each has one place for the whole picture. Its line ends well inside its part, at a spot that is the same on the page and in 3D where there is one. Two dots are at least 14 pixels apart.

## 5. The line

- The page is a sheet over the finished 3D picture. The line is the sheet's edge. Moving it draws nothing, so it is smooth on every device.
- It waits until the 3D picture is there. It crosses once by itself and rests just left of the thing.
- It moves by as much as the finger moves. A press without moving does nothing. If the student takes it while it crosses, it is theirs from then on. The page still scrolls under one finger.
- With the keyboard it is a range input: arrow keys, "42% textbook, 58% 3D".
- With less motion it stands in its place at once.

`docs/design/system.md` says "Only opacity and colour animate. Nothing slides, grows or moves." The line and the steps of a picture are written there as the one exception, because the movement is what is being taught.

## 6. The look

All of it is in `kit/src/scene/look.js`: ten tones (colour, dark line, grey on the page), the sheet in light and dark, line widths, lamp, shadow. A solid thing is a stack of thin paper sheets: a fine line and a little shadow at each. The outline of the whole is dark ink, lines inside a part are its own darker colour. Insides of spaces are paler. The page is ink and greys on plain paper; the squared paper is only on the 3D side. In the dark chat the desk is dark too and the lines are light; the paper things keep their colours, a little dimmer.

**One look with the website.** The website's scenes are made by hand with three.js and are richer than a model can write. So the code is not shared, but what makes them look alike is: ink `#1d2433`, yellow `#ffe27a`, paper `#fbfcfe`, shadow `#1c2f5c`, the names' lines, the words "Textbook" and "3D", the grip. A test reads these from both sides. No other file of the lesson page may hold a colour of a picture.

## 7. What the check refuses

There is one check, and three use it: the tool before it says "Drawn" (all of it), the lesson page when it opens a lesson (words and numbers, up to 6 ms a picture), and the tests.

The check lays the picture out as a phone 230 pixels wide would, and looks at the page and the 3D at every stage. All faults come at once, each with where it is and what to do. The words are in `kit/src/scene/check.js`.

| Fault | From where on | The way out it names |
|---|---|---|
| two parts in one place | more than 12 % of the smaller | move one, or give the smaller `in` the larger |
| through the wall of its space | more than 6 % | make it fit |
| a space that goes on into another part | more than 6 % | name every part in `in` |
| not in what holds it | almost all of it is outside | move it, or leave out `in` |
| not on what it stands on | less than 20 % over it | another `x` |
| round, but not the same on both sides | more than 12 % | draw both sides |
| can't be seen on the page, or in 3D | hidden at every stage | which part hides it, and what to change |
| too small, or a word that doesn't fit | on the phone | how large it must be |
| nothing changes at a stage | nothing the eye can see | change more, or `lit` |
| much too wide or too high | 8 times as wide as high, 6 times as high as wide | a shorter piece, or thicker things |
| `view`, `tall`, `angle` … | always | use a diagram, a row or a rig |

It also remarks, without refusing: the right answer is much longer than the others; everything goes straight back, so the 3D itself shows nothing new.

Two tests keep the words honest. One has 113 wrong pictures, at least one for every message there is, and each gets its message. The other does word for word what the messages about the drawing advise: 19 of 19 wrong pictures are good after one correction.

## 8. What the model is told

**The tool's description** (`draw_scene`, "Draw a 3D picture"):
```text
Makes a 3D picture for a lesson from the flat page a textbook would have: a cut through the thing. The student guesses on the flat page, then a line crosses it and the thing stands up in 3D. For what a flat drawing hides: what is round, hollow, inside or behind, or what happens in there step by step. Call it without "scene" first to read how to write one; with one, it is checked, kept and shown to you, and gets the name to use in teach.
```
It takes `research` and `scene` (`The picture. Leave it out to read how to write one`).

**How to write one**: `HOWTO` in `kit/src/scene/howto.js`, 4,784 letters with the example. Only `draw_scene` gives it: without a scene, and after a refusal with more than five faults.

**In `save_research`'s answer**, one line:
```text
draw_scene makes a 3D picture of what a flat drawing hides (what is round, hollow, inside or behind, or what happens in there step by step). Call it without a scene to read how.
```
and for a concept, in its list of blocks, `a diagram or a 3D picture`.

**In `teach`**, in the list of blocks:
```text
- scene: a 3D picture you made with draw_scene, by the name it gave. The student guesses on a flat page as in a textbook; then a line crosses it, the same thing stands up in 3D and shows the answer, and its stages follow. For what a flat drawing hides: round, hollow, inside, behind, or what happens in there step by step.
```

In the schema, for the same block:
```text
A 3D picture made with draw_scene, by its name as id: a guess on the flat page, then it stands up in 3D
```
**There is room for this, but only just.** On the server's newest branch `teach` has 46,826 letters, and 47,000 is the limit. Two descriptions there are repeated on every kind of block (what an id is, 13 times; what sources are, 9 times). Said once in the text instead, `teach` with the 3D picture in it has 46,600. Tried on a copy.

**The answer to a good picture**, here the lock:
```text
Drawn, and kept as "lock-ef63". In teach: { "type": "scene", "id": "lock-ef63", ... }.
How each part was understood (the letter is the one the student sees):
- A Body (body): straight, goes 9 back, cut open
- B Plug (plug): round, lying, cut open
- cap: straight, goes 9 back
- F Key (key): straight, goes 0.8 back, comes in from the left
- C Lower pin (lower): round, standing, 5 of them
- D Upper pin (upper): round, standing, 5 of them
- E Spring (spring): a spring, 5 of them
The picture, from top to bottom:
1. The flat page with the question. If it answers the question, ask another.
2. After "Push this key in". Here the student learns that this is right: "One pin still blocks {plug}". If the picture doesn't show it, change guess.after or the stage.
3. The end.
If something is not as you meant it, change it and send the whole picture again: it gets a new name.
```
With `after: 0` line 2 begins "As it stands up in 3D." If the proof is the last stage, there is no line 3. Remarks of the check stand before the last line. If a part has `print`: "Printed words are not in this picture."

**The answer to a picture with faults:**
```text
Not drawn. Mend these, then send the whole picture again:
- ⟨one line for each fault, 12 at most⟩
- and ⟨n⟩ more
```
**In `teach`, a name that isn't there:**
```text
blocks[⟨n⟩].id: there is no 3D picture "⟨name⟩" for this research. Make it with draw_scene first, and use the name it gives
```

The tool puts the answers in another order, so that the right one is not always the first. It leaves the order alone when all answers are amounts that rise or fall ("2 times", "3 times", "4 times").

`node kit/tools/draw_scene.mjs` answers exactly like this today, without a server.

## 9. Where things live

New files, all of them written and tried in `/home/user/work/kit/`:

| File | What it does | Lines |
|---|---|---|
| `src/scene/look.js` | the look | 26 |
| `src/scene/shape.js` | outlines | 114 |
| `src/scene/model.js` | from what the author wrote to outlines, at every moment | 273 |
| `src/scene/solid.js` | from outlines to solids | 268 |
| `src/scene/view.js`, `raster.js`, `paper.js` | the eye, rows of dots, squares and arrows | 120 |
| `src/scene/draw.js` | the 3D picture and the flat page | 456 |
| `src/scene/names.js` | places for letters, names and printed words | 316 |
| `src/scene/check.js` | what is wrong; how each part was understood | 443 |
| `src/scene/thumb.js` | the author's small picture, as PNG | 99 |
| `src/scene/howto.js` | what the author reads | 42 |
| `src/page/scene.js`, `page/scene.css` | the picture in the page: line, steps, names | 297 |

Touched in small, named places: `src/page/lesson.js` (the question round the picture), `src/page/lesson.html` (its styles), `src/lesson/check.js` and `schema.js` (the block), `src/learn.js` (the tool), `src/store.js` (kept pictures), `docs/lesson-format.md`, `docs/design/system.md`.

Part 1 leaves the list of block types (`BLOCK_TYPES` in `src/lesson/check.js`) as it is: the schema and several tests count it, and the model should not hear of a picture before the tool is there. Part 2 adds it.

A kept picture lies beside its research, as `⟨research⟩.⟨name⟩`, in the same store and for as long. Its name is its id and four signs made from what is in it, so a changed picture gets a new name. It carries `"v": 1`: the page leaves out a version it doesn't know, with the usual note.

## 10. Phone, dark, keys and the rest

| | |
|---|---|
| **Letters** | A, B, C belong to parts. Answers are 1, 2, 3, and those keys pick them |
| **Screen reader** | hears the question and answers with the part's name for each letter, the caption, "Now in 3D: Body, Plug …", and each step's words as they come. The drawing itself is silent |
| **Less motion** | the line and the steps switch at once |
| **Slow device** | a frame that would take over 50 ms doesn't move: the step switches |
| **Several pictures** | each is drawn when it comes near the view, one after another, in pieces of 8 ms. Nothing runs at rest |
| **A picture that can't be shown** | only that block is left out, with the note every other block has: "What the key does" couldn't be shown on this page. Ask the tutor about it. The lesson goes on |
| **The chat** | reads the parts' names, not their letters |

## 11. Numbers

Measured on this machine, which about 18 agents share.

| What | Limit | Now |
|---|---|---|
| the page grows by | 140 kB, 45 zipped | 126.4, 40.9 with drawing, line and check, 4 % of the page; the question round it comes on top. (First version: 96.8, 32.4, without the check) |
| a press to the next frame | 50 ms | 11 to 23 ms; slowed four times 17 to 37 |
| six pictures at once: longest task | 200 ms, slowed four times | none over 50 ms; slowed 193 |
| all six sharp | | 3.3 s; slowed 5.2 |
| a sharp picture at 620 pixels, 2 dots each | | 271 ms in the middle, 440 at most, in pieces |
| the whole check, first call | 200 ms | 44 to 179 ms, in pieces of at most 61; later 3 to 30 |
| words and numbers alone, first call | 10 ms | 2 to 5 ms |
| the author's small picture | 45 kB | 8 to 40 kB, 0.2 to 0.6 s |
| the how-to | 4,800 letters | 4,784 |
| `teach`, all the model reads | 47,000 letters | 46,600 with the picture in it (section 8) |

## 12. The parts, in order

| Part | What it brings | Needs |
|---|---|---|
| **1. The picture in a lesson** (`1-picture.md`) | A lesson that carries a picture shows it, with question, line, proof and steps. **The owner sees this first** | the drawing code from the kit, moved into the repo |
| **2. The tool that draws it** (`2-tool.md`) | Any chat can draw one for any topic. Begins with a test by a fresh author | part 1's files; the test needs only the kit and can start at once |
| **3. Online and in a real chat** (`3-online.md`) | The same on the web server, within its time; seen in a real chat on a computer and a phone | part 2, and the owner's yes to a test copy |

Part 1 alone is worth having: the lessons on the home page and the examples can carry pictures written by hand.

## 13. Later, and not at all

**Wanted now, not later** (the owner, 24 December 08:38): going near a part. Its design is `1b-zoom.md`.

**Later, each with its own design:** plans and maps from above, pressing a part to hear what it does, questions that ask for the names, half an outline mirrored, a stage with two moments.

**Not:** a free camera (one good view teaches as much, and the page would no longer fit), see-through things, smoke and flames, ready-made models, 3D charts. `rig` stays: it moves stiff parts on hinges over time, pictures don't.

## 14. Weak points

1. **No fresh author has tried this version.** The first try gave 2 right of 10. What made the others fail is mended, but I mended it, and I know the rules. That is why part 2 begins with this test and stops if it fails.
2. **A picture can still ask a poor question.** The check can't know whether the 3D proves the answer. The tool shows the author that moment and asks.
3. **Plainer than the website.** A model writes 24 parts; the website's cell has thousands made by hand.
4. **Not everything is round or straight.** A face, a hand, a knot can't be drawn. The how-to sends the model to a photo.
5. **The web server** may only have time to check words and numbers. Then the student's page does the rest of the check, and leaves the picture out when something lies wrongly. The student never sees a wrong one, but the author never hears of it.

## 15. The six examples

In `/home/user/work/examples/`. In each the picture shows the answer.

| File | The question | What shows it |
|---|---|---|
| `lock.json` | One notch of the key is too deep. What happens? | the key goes in: one pin stands across the edge |
| `cone.json` | How often can you pour the cone into the can? | pouring: a third, then full |
| `plant-cell.json` | A leaf in salty water: what shrinks? | the vacuole shrinks, the wall stays |
| `geyser.json` | Bubbles push some water out. What does the hot water do? | it shoots up |
| `roman-bath.json` | What is between the stacks of tiles? | the 3D itself: free room on all sides |
| `speaker.json` | The coil looks like two bars. What is it? | the 3D itself: one ring |

## 16. What the author and the sceptic found, and what became of it

A: the fresh author. S: the sceptic. Tried: I ran it. Written: it stands in the design and a brief, and the builder does it.

| | Finding | Answer |
|---|---|---|
| A1 | Only 2 of 10 right at the first try | **Accepted.** What caused it is mended (A2 to A9). New authors and another judge test it before the tool is built (part 2, step 1): of ten new questions, eight need a picture. At least 6 right at the first try, 7 after one correction, and no picture for the other two |
| A2 | Parts sank into the ground, and the tool said "Drawn" | **Accepted.** The check compares page and 3D and names what hides a part. The view it happened in is gone |
| A3 | Sizes in a row could not be written as told | **Accepted.** Both ways work, the message shows both. Tried |
| A4 | `deep` was ignored in rows | **Accepted.** Tried |
| A5 | A larger copy in a back row crashed the check | **Accepted.** 10,240 shapes in holders and 10,000 damaged pictures: no crash. Going through every message found one more, with more than eight names or very large text. Mended |
| A6 | "Say that A is in B" went in a circle | **Accepted.** It says that nothing lies in front in a cut, and offers `in` only for the smaller in the larger |
| A7 | Never told where the eye stands | **Accepted.** In the how-to. The eye steps aside for thin walls too |
| A8 | Printed words vanished silently | **Accepted.** Refused when too small; one size in a row |
| A9 | Arrows were cut off | **Accepted.** They count in the frame and are in the author's picture |
| A10 | Moved twice with `with` | **Accepted.** Its own place counts, then it moves along. Tried |
| A11, A12, A13, A14 | Turning, "deep", 3D charts, order of copies: not said | **Accepted.** All four in the how-to; the check answers `angle`, `view` and `tall` with the way out |
| A15 | Untrue sentences in the how-to | **Accepted.** Rewritten |
| A16 | Mirrored half, two moments in a stage, mixed corners | **Refused for now.** Each needs one more field, and half outlines would save only 9 to 22 % of the letters. On the later list |
| A17 | The order of rising amounts was mixed | **Accepted.** Written |
| S1 | "Correct" came before any proof | **Accepted**, the largest change: `guess.after`. All six examples now show their answer. The well is out, the cone is the example |
| S2 | Poor beside the website's picture | **Accepted.** New look, settled before the code is moved. Seen in about 30 drawings and in a browser |
| S3 | The view from above broke the line | **Accepted.** Out of this version |
| S4 | Liquid in a pipe crashed; a fault stopped the lesson | **Accepted.** No crash in the same grid of shapes. An eighth of the grid goes into the suite, all of it takes 90 seconds. The page catches faults block by block |
| S5 | Messages led in circles | **Accepted.** A solid part can be in several things. A test follows every advice |
| S6 | The largest risks came last | **Accepted.** The fresh author comes first in part 2. The online server is its own part, and words and numbers alone (2 to 5 ms) are its way out |
| S7 | The page froze | **Accepted.** Tried in a browser, see section 11 |
| S8 | Two examples were false | **Accepted.** Both mended. The reviewer of part 1 checks every fact in the six against a source |
| S9 | Damaged pictures ended the whole lesson | **Accepted.** `v: 1`, and only the block is left out. Tried on a copy: the repo's own reader with this check left out eight broken pictures and kept the lesson each time |
| S10 | Bright box in the dark chat | **Accepted.** Dark desk. The owner sees both |
| S11 | "Push the key in" pushed nothing | **Accepted.** `hide: "left"`: it slides in. Tried |
| S12 | The picture jumped in height | **Accepted.** Same heights before and after drawing, measured on all six |
| S13 | Letter keys picked wrong answers | **Accepted.** Rings and keys are 1, 2, 3 |
| S14 | Too much at once | **Accepted.** No jobs, no pressing, no label questions; wrong answers go away |
| S15 | Every concept lesson paid for the how-to | **Accepted.** One line; seconds measured in part 3 |
| S16, S17 | Check at 230 pixels, dots 14 apart, letters when text is large | **Accepted.** Tried, also in 1,568 mixtures of width, text size and number of names: none lost, none touching |
| S18 | The right answer was the longest | **Accepted.** A line in the how-to and a remark |
| S19 | Odd ids, deep nesting, equal answers, a lost canvas, the jumping line, the rule in system.md | **Accepted.** All but the last tried or written; the last is in part 1 |

One rule of the task is only half kept: "one source for the kit shared by site and tool". Section 6 says why, and what is shared.

## 17. What was tried

- **In a browser, 5 runs** at 717, 345 and 322 pixels, light and dark, also slowed four times: six pictures at once, the line by itself and by hand, steps, arrow keys, a finger on the line, scrolling over the picture, an answer given before anything was drawn, less motion, text one and a half and two times as large. No errors.
- **The real lesson page** was built with these files in it, on a copy: the repo's own way of putting files together takes them as they are, and no name in the styles is used twice (but `.arrow`, which only sets a text colour). A sixth browser run was to show a picture in it. It stopped on a mistake in my trial (the research was not in the form the page expects) before a picture came. **So a picture has not been seen inside the real page yet.** That is part 1's first job.
- **Drawn without a browser:** the six examples and 60 older drafts; 44 of the 60 pass, and each of the others is told what to change.
- **Not tried:** the question inside the real lesson page (part 1), a fresh author (part 2), the online server and a real chat (part 3), a real phone.
