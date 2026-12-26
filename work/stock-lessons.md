# What the judges of the first four pictures found
Look for these in your own picture before the judge does.
1. **Things in walls.** A flap, a drop or a line that lies partly in a wall, at rest or on its way (`mid.mjs` shows the way: look at 0.3, 0.6 and 0.9 of every step). The checks of the kit don't see it.
2. **Blind ends.** A tube or channel that ends in a dead end where the real one goes on. Let it go on, dive behind something, or show an open mouth.
3. **A cause shown too late or too early.** Light that bends before the lens, ash before the vent is open. Look at each step alone: does what happens first come first?
4. **Arrows that go through a wall or lie on another thing** than what they are the path of.
5. **Loose ends**: vessels or wires that begin nowhere.
6. **Words that say more than the drawing**: "two spots" where there is a patch, "about five times" without a source that says so. Every number needs a source that you read.
7. **`simplified`** must say what is drawn too big, too few or left out, as far as a student could take it for true.
8. **Letters on a phone.** Anything a question or its answer names needs its letter at every width: `node tools/letters.mjs picture.json 270 480 3` must say `LOST {}`. Make thin parts about 0.3 thick.
9. **Names at 300 px** that point beside their part, and two hollow rooms that overlap (it looks like a valve or a skin).
10. **Speed.** The more points and `round: "all"`, the slower each frame. 60 parts are plenty for most pictures.

## Sources (from the review of taking a picture by name)
- `checked.sources` names only pages you opened and read yourself. What a search engine quotes of a page is no source: the volcano named such a page, and the lesson told the student it had been checked. If a page can't be opened, look for another that can.
- One of the sources has to hold the answer to the question itself, not only the parts' names.
- Link the page a person reads, not a raw file on GitHub.
- The ready-made pictures are now in `src/pictures/` of the branch, no longer in `docs/examples/scenes/`.

## From animal cell, ear, lungs and tooth
11. **No source, no step.** The tooth had steps on pain that no page anybody could open carried: they had to come out at the end, with the parts that belonged to them. Before you draw, find two pages or publisher's files you can really read, and plan the steps from what they carry, the question first. Many medical and government sites can't be opened from this machine, and a refusal is not to be got round: take another source or another step. OpenStax books can be read in the publisher's own files (https://raw.githubusercontent.com/openstax/osbooks-.../main/modules/m…/index.cnxml, figures beside them); the picture then names the page a person reads. SOURCES.md says what was read, what only a search said, and what is general knowledge.
12. **Lines of the names.** `node tools/lines.mjs picture.json` lists where two lines cross, run over another's dot, or are missing, from 250 to 480 px. On common phones a picture is 260, 284, 292, 307, 316, 322, 325, 334, 343, 344, 346, 360, 362 or 372 px wide: those must be clean. Give each named part free room for its dot, with no small ball or drop beside it.
13. **A thing that goes through a skin or opens into another** (a vesicle, a duct, a bronchiole) is shown really open at that moment, and shut afterwards. No tube may end blind.
14. **One movement per step, the cause first** (`first`). Two causes at once make a third part move the wrong way: the diaphragm rose while the ribs lifted.
15. **90 parts are the limit and slow; 60 are plenty.** A frame over 50 ms makes the page leave the movement out.
16. **A changed state needs a source too**: grey for "dead", green for "infected".
17. **Read every text once more against the last drawing.** After a mend the words often still tell the old one.
18. **A part's name inside a sentence.** The texts are also printed without the drawing, and {id} then reads as "the mantle". Read each text once with "the <name>" in its place, and put no adjective straight before {id} ("The rock of {mantle}", not "Hot {mantle}").
