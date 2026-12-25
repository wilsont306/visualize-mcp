# Part 1b. A click goes near

> **Changed on 24 December:** in a lesson there is no line to drag: a button turns the page into 3D. `1c-button.md` says how and wins over every sentence here about a line, a grip or a slider.

The owner wants it (24 December). A lesson's picture gets what the website's first screen has (`briefs/site-paper/DRAWN.md` point 3; code in `wt/drawn/site/hero/picture.js` and `slip.js`; try it: `node now/hand.cjs`, look at `show/drawn-2-zoomed-in.png`, `now/h-d-2.png`).

Read `COMMON.md` and `design.md` first. This changes section 13 of the design ("Later: zoom into a part"): it is wanted now.

## What the student meets
1. **From when the line has come to rest after the answer**, every named part and its name can be pressed, on both sides of the line. Before the answer nothing can: the page with the question stays as it is. The hand and the part show it (pointing at a name or a part marks both). Once in a lesson, under the first picture, in the caption's place and size: "Press a part to go nearer."
2. **A press goes there** in about 700 ms: the part fills well over half of the box, at 2 to 6 times the size, never cut by the edge if it fits. The line glides out to the left meanwhile, so near is all 3D, and comes back to where it stood on the way back.
3. **Near**: a small slip with the part's name and one line that says what it is or does; the names of what else is in view; and names of smaller things that have none from far, where the author gave some. "Whole picture" at the top left, Escape, or a press beside the thing goes back. A press on another part or name goes on to that one.
4. **There has to be more to see near than from far**, sharp and still drawn: the picture is drawn again for that place, not blown up. Look at what the kit's sheets, lines, springs, liquids and prints look like at 6 times and make them worth it (line widths in pixels, finer sheets, sheet edges, more points on curves). Nothing new for the author to draw for that.
5. **Steps**: pressing the next step or Back while near goes to the whole picture first, quickly, then does the step. The zoom never gets in the way of "Continue".
6. **Phone**: the list of names under the picture are the buttons (at least 44 pixels high), a press on the part or its letter works too. One finger over the picture still scrolls the page; a press that moved is no press; the line's handle is never taken for a part.
7. **Keys**: names are real buttons in reading order; Enter goes near, Escape back, and the focus comes back to the name it left from. **A screen reader** hears name and line. **Less motion**: it switches at once.

## How
- The eye never moves (design, section 4). So near is the same picture, cut out and larger: `scaled()` in `view.js` with a place. Page and 3D stay equal to the pixel, and the check needs no new geometry. While it glides the drawn picture is only moved and enlarged (a transform), then it is drawn sharp for its place, in pieces as now.
- **What the author writes**, all optional: `about` on a named part: one line, 80 letters, what it is or does. And one short way to name up to about four smaller things that show only near. If `about` is missing the slip has the name alone. The how-to may grow by at most 400 letters (its limit becomes 5,200); the example in it gets two `about`s.
- `check.js` is the only place that says what is wrong with them (too long; a small name whose thing is not in view near, or can't be seen; an `about` that gives the answer to the question away is no matter, it comes after).
- Limits: a press to the next frame under 50 ms, also slowed four times; the sharp picture of a place within about 600 ms here, in pieces of 8 ms; the page grows by at most 9 kB; nothing runs at rest; going near ten times leaves nothing behind.
- All six examples get `about`s for every named part, and small names where there is something real to see (the plant cell's chloroplast and nucleus, the lock's pins, the speaker's coil). True ones: look up what you are not sure of.

## First step: in the kit, to try (now)
Someone is moving the kit into the lesson page at this moment (part 1, `wt/scene-page`), and fresh authors are trying the how-to (part 2, step 1), after which someone may mend the how-to or the check in the kit. So:
1. Work in a copy: `cp -r kit kit-zoom`, and there build all of the above in `src/scene/`, `src/page/scene.js`, `page/scene.css`, `page/demo.js`. Keep every tool of the kit passing (`check`, `messages`, `advice`, `grid`, `fuzz`, `large`, `same` where it applies; new messages get their cases).
2. **As soon as it can be tried**, build `zoom/play.html` with `tools/page.mjs` (the six examples, one file) and pictures beside it (`near-*.png`, wide and phone, light and dark). The owner gets this before anything else.
3. When a separate critic has passed it: bring it into `kit/` (merge with what has changed there since you copied, by looking, not by overwriting), run the tools again, and add to `kit/CHANGES.md` under the heading "Zoom" what changed, file by file, and what the builder of part 1 has to do with it in the real page. If the builder has already moved a file, their file in `wt/scene-page` is theirs: don't touch it.

## Then: in the real page (the builder of part 1)
Read "Zoom" in `CHANGES.md`, take the files over, and join it with the question: names can be pressed only from the proof on, "Whole picture" and Escape live together with the page's own Escape, the outline and "Whole lesson", review and recap; the slip uses the page's own tokens. Tests in `page-tests/host-scene.js`: near by mouse, touch and keys at 390 and 717; on to another part; back in all ways; the next step while near; less motion; a width change while near; before the answer nothing happens; the review; what a screen reader is told.

## The zoom critic's last word (24 December 18:18 UTC), for whoever finishes the page part
The work in `kit-zoom` has ended; `wt/scene-page` is the only source. `zoom-critic-2.json` has the second review in full: the seven faults of the first are gone, one is left, and it is to be repaired in the page before the review:
- **A second press on the thing itself goes back**, as the hand with the minus promises and as the website does it: the same thing, seen whole, or with the new place almost the one where one stands, means `leave()`. Farther along a thing that is cut off it may go on gliding.
And from its small remarks at least: `if (!wanted()) return;` after `await shown();` in `visit()` (an error in the console when the width changes), a small name for the water in the can, the unused `wide` in `put()` of `names.js`.
