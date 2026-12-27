# Your job: one 3D model for a ready-made picture

You build ONE model, `models/<id>.js`, in your own git worktree /home/user/wt/look-<id> (branch look-<id>, ready, node_modules there).
The product shows lessons in a chat. A picture in a lesson starts as a textbook page with a question; after "Check in 3D" the 3D side stands there with steps and names.
Today's 3D side is a flat, coarse drawing, and students find these hard to understand. The heart already has the new look; yours is to be as good.

Read first: models/README.md (the contract), models/heart.js and models/kit/ (how it is done), src/pictures/<id>.json (words, facts, steps, sources: NOT to be changed),
test/models.test.js. Look at (Read tool) /home/user/wt/look-<id>/page-tests/… nothing yet: make the pictures yourself, below. The goal in looks:
/tmp/claude-0/s/786270899612/scratchpad/hh-1.png and hh-near-ra.png (the heart in the page), and today's version of yours: /tmp/claude-0/s/786270899612/scratchpad/eighteen/<id>-0.png and <id>-1.png.

What it has to do
- Look like the real thing, detailed and exact like the best textbook or museum model: true shape, proportions, thickness, texture made by shape and by colours at the points. Not childish, not photo-real, no flat slabs with a face drawn on.
- Somebody who doesn't know the thing finds every named part, and SEES what each step says happens, large enough on a phone.
- All steps of the picture, in the same order, with the arrows or movement they talk about. The start (t = 0) shows the state that the question is about, without giving away the answer.
- Every part of the picture that has a `name` is in names(t); every part that has a `small` name exists in the model with that id and can be seen from the front (from near is enough if it is small). A name for something that shows only at some steps still stands in the list; the page hides it while no piece with its id shows.
- True to the sources in the JSON. Nothing that they don't carry. Open them if you are unsure (WebFetch); if one can't be opened, say so. What is simpler than the real thing goes into `simplified`: short plain sentences for a beginner, no long dashes, no colons, no semicolons.
- About 14 units across, under 300 KB zipped (say the number), at most six ways of moving in one part.
- Yellow marks what a step is about and goes over the part's own colour. For water, steam, light rays, glowing lava give `lit: { id: 0.1 to 0.3 }` in what make() returns, so their colour stays. A step that needs longer than 1.1 s has `times: [..]`. Signs by arrows (`signs`) have `arrow: [[x,y,z],[x,y,z]]`, its two ends, so no name covers it. Arrows and sound lines: `castShadow = receiveShadow = false`.
- Dots of names lie on a clear, empty place of their part, not beside another part one could take it for. On the phone (390) nothing important lies under the switch at the lower left or the words at the lower right.
- Same colour for the same idea as on the textbook page. Nothing yellow by itself: yellow means "look here", and the page adds it.

How to work
1. Decide in a few lines what one should see at each step, then build roughly, bake, look, and improve. Look early and often, at your pictures with the Read tool: whole at each step, near each named part, from the side and from behind (one can turn it), light and dark, wide and phone.
2. Bake: `node models/bake.js <id>`, then add '<id>' to MODELS in src/page/solid/unpack.js.
3. Quick look at the steps, from your worktree's model: `WT=/home/user/wt/look-<id> /home/user/work/look/view/six.sh <id> /tmp/claude-0/s/786270899612/scratchpad/<id>/six.png "0 0.25 0.5 0.75 1"` (its times are a share of ALL steps, from 0 to 1); other views with `MORE='"yaw":0.8,"pitch":0.2,"dist":20,"look":[0,1,0],"dark":true'` in front.
4. In the real page: page-tests/zz-see.js in your worktree; its head says how. Run it from your worktree. Save into /tmp/claude-0/s/786270899612/scratchpad/<id>/.
5. `node --test test/models.test.js` (one test there is only about the heart).

Rules
- The machine has 4 processors and others work on it: every browser run through `bash /home/user/work/slot.sh timeout 110 …` (six.sh does it itself), one run of yours at a time, bakes one at a time and well under two minutes. Make fine geometry only where it is needed.
- Change only models/<id>.js, src/pictures/models/<id>.json (baked), the MODELS line, and, if you need a shape others could use, NEW functions in models/kit/ (don't change those that are there: the heart uses them). If the bake tool or the page (src/page/solid/) can't do something you need or has a fault, don't work round it silently: say so in your report, with what you'd change.
- Commit in your worktree on your branch: `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`, with these last two lines in the message:
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Q5p1tzoRZ9WGpsWfLgRkxo
  Don't commit page-tests/zz-see.js. Commit a first version early and again when better. Don't push, don't deploy, don't publish, don't merge, touch no other branch or worktree, start no further agents. Stop only programs you started.
- Comments in the code are short and plain. No names of people, no model names.

Report at the end: the commit, size zipped, what each step shows, what you simplified, which sources you opened and what you checked in them, what you are not happy with, and the paths of four pictures: wide at the step that says most, phone, one from near, one dark.

Newer things (after the second four): `at` of a `small` name may be a function of the step, so the name goes along with a thing that moves. `beside` with `wide` gives a
moving thing or a second view its name on the whole wide picture. `models/kit/solids.js` has solids with clean cut faces and tubes. Read models/plant-cell.js, models/lungs.js and
models/roman-bath.js as good examples. `page-tests/zz-see.js` lies ready in your worktree, never commit it.
From the second readers: yellow light must not change a part's own colour where the colour means something (blood, metal, water): keep `lit` for
such parts at 0.02 to 0.12, the name turns yellow anyway. `wide: [[from, to]]` on a small name leaves it out on a phone but for those moments: use it so that each step has on the phone the
name it talks about. A name's dot must not cover the very change a step is about. Two arrows of the same thing have the same colour.
