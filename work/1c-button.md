# Part 1c. In a lesson a button turns the page into 3D

A lesson's picture has **no line to drag**. A press turns the whole textbook page into the 3D thing. This wins over every sentence in `COMMON.md`, `1-picture.md`, `1b-zoom.md` and `design.md` (sections 1, 2 and 5) that speaks of a line, a grip, a slider or "both sides of the line". The slider stays as it is on the website's first screen: nothing in `site/` changes.

## What the student meets

1. **The question**: the flat page in ink with its letters, the answers, "How sure". No sign yet that hides or gives away the 3D.
2. **One press does both**: the main button of such a question says **"Check in 3D"** (grey until an answer is picked, as "Check" is elsewhere). It takes the answer and turns the page into 3D. No extra press compared with before. "Show me" beside it goes the same way without an answer.
3. **The change** is the moment to be proud of. The drawing stays where it is, dot for dot, because the eye looks straight at the cut; its body grows out of the page: every depth goes from nothing to full, ink and greys turn into the colours, shadows come, letters become names. About 1.1 seconds, calm at both ends. At its start it is exactly the page, at its end exactly the 3D picture: no jump in either. (Depth is one factor on z about the cut plane; colours and lines mix by the same t.) The next frame after the press comes at once, as "Done when" 5 asks. Each frame must stay fluid: on a phone's width under 40 ms of processor time, slowed four times under 120; draw it with fewer sheets while it moves, as the steps do. If, honestly measured, that can't be had, a plain sweep across the page without a grip is the way out: say so, with numbers.
4. **Afterwards a small switch lies on the picture, "Textbook | 3D"**, at the foot of the box where the grip was: two words, the shown one marked, one press to the other side. Back to the page takes about half a second, the same change the other way round. It stays through all steps: the page shows the same step as the 3D, and a step does its movement on whichever side is shown. It belongs to the picture, never louder than the card's main button; at least 44 pixels high to the finger; a segment control as system.md has it (keys: Tab, arrows; for a screen reader two radio buttons, "Textbook page" and "3D", and the change is said once).
5. **Click to go near** (`1b-zoom.md`) stays, from the answer on. Near is always 3D. From the textbook side a press on a part goes near in 3D too, and "Whole picture" brings back the side the student was on. While near the switch is away.
6. **Less motion**: the change happens at once. **The review**: flat again, then as in 2. **A card left half-way and opened again** shows the side it was on.

## What goes

The line, the grip, the range input, dragging, everything that reports or remembers where the line is, its styles, its tests, its words ("42% textbook"), `onLine`. Nothing dead stays behind, in the code or in `docs/design/system.md` and `docs/lesson-format.md`. The exception in system.md now says: "In a 3D picture the change from page to 3D, the steps and going near move, because the movement is what is being taught." The page/3D words "Textbook" and "3D" stay the website's words.
The drawing code for an author's small picture and the judge (`see.mjs`, `thumb.js`) may keep showing half and half where that helps an author; a sentence of the how-to or the tool that promises the student a line must be put right (the tool's builder, part 2).

## How to go about it

1. First something to play, within the first hour: `button/play.html` (one file, the six examples, built like `zoom/play.html`), with the button, the change and the switch. Replace it when it is better. Beside it pictures of the change (`change-<name>.png`: page, a third, two thirds, 3D, in one row; light and dark, 620 and 345 wide). Look at them as someone who has never seen it: is it the same thing turning solid, or two pictures fading into each other?
2. Then the same in `wt/scene-page`: `src/scene/`, `src/page/scene.js`, the card's button and words, tests. A test proves that the change begins at the page and ends at the 3D picture, dot for dot, that it goes both ways, that a second press in the middle turns it round without a jump, and that nothing runs once it is over.

## Done when

- Points 1 to 6 hold at 390, 620 and 717 pixels, light and dark, with mouse, finger and keys.
- `grep -rniE "grip|slider|drag|range" src/page/scene.js src/scene` finds nothing about a line; the page is smaller than before, by how much is in the report.
- `test/scene.test.js` and `page-tests/host-scene.js` pass; checks about the line are replaced by checks as strict about the change and the switch.
The zoom critic's second review is in ../zoom-critic-2.json; what is to be done about it stands at the end of 1b-zoom.md.

## Changed by the coordinator, 24 December 19:50 UTC: going near works as soon as the picture stands in 3D
Played as a newcomer: "Check in 3D" is pressed, the lock stands there in 3D with its names, one presses a name or a part, and nothing happens. Going near only wakes at the verdict, after "Push this key in". The owner asked for the click twice; one who meets a dead picture thinks it is broken. So `picture.wake()` comes as soon as `enter()` is over (also from a card left half-way), and the hint "Press a part to go nearer." comes with it. The answer has been given by then, so nothing is lost. The main button still brings the proof, and from near a part it goes back first, as it does now. Check: what a slip says of a part must not say the verdict word for word before the proof is shown; where one of the six examples does, change the slip's line. A page test: after `enter`, before the proof, a press on a part goes near, and the main button then goes on to the proof with the picture whole.

## For the one who finishes the page (after the button): the drawing's last mends (coordinator, 24 December 20:05 UTC)
After trial 2 the drawing was mended once more, in `kit-2` (its `CHANGES.md` says file by file what and why; a joined copy with the branch as it stood at 19:17 is in `scene3d-mend2/join`). Join those changes into the branch (three ways, never copy a file over), run the kit's `same` and the unit tests once, then go on with your list. The trials are over: **the third missed its bar (2 of 8 at first, 2 of 8 after a correction), so a lesson's model will not draw such pictures itself.** The likely way is ready-made, checked pictures that a lesson takes by name (the owner is being asked). So what only an author in a chat needs (long how-to, messages, fuzz) need not grow any more; the page part, the six pictures and the check of a picture's data stay as they are.
