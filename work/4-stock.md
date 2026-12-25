# Part 4. Ready-made 3D pictures that a lesson takes by name

The owner chose this (24 December): ready-made pictures, made and checked before anyone uses them; the AI adds the finished picture instead of drawing its own. It replaces part 2 (a model that draws in the chat): its three trials missed their bar (0, 2 and 2 of 8 right at first).

Start: now, on a machine of its own, beside the page part (`claude/rh-scene-page`).

## The stock
There already: cone, geyser, lock, plant-cell, roman-bath, speaker (`docs/examples/scenes/`).
To make: animal-cell, heart, eye, ear, lungs, tooth, skin, leaf | volcano, earth-layers, earthquake-fault | battery, electric-motor, car-engine | salt-dissolving, water-molecules | sphere-volume, area-under-curve | pyramid, roman-aqueduct.
If the owner names something they study, it comes first.

## A picture is ready when
A separate judge, who did not make it, finds all five true (the trials' five, unchanged): it is true as drawn, looked up in two sources that are named in the file; the question can't be answered from the page alone; the proof shows that the right answer is right; every name points at the right thing at every step; nothing looks like a mistake. And the judge has seen it from near, part by part, on a phone's width and in the dark look. Unlike in the trials an author here has all the time: look things up, look at the drawing at every step, mend, ask the judge again (one full look by the judge, one repair, a quick check of the repair; what still fails is left out and told, never let through).

## First four, then the rest
heart, eye, volcano, battery first: a hard one with soft shapes, one with many parts, one with steps, one plain. They are shown to the owner before the others are begun. What the drawing can't do (below) is decided on these four, not on twenty.
Known limits (`LATER.md`): a pyramid can't be drawn (a triangle goes back like a tent): needs a shape of its own, "to a point", in src/scene; things in a circle (coils of a motor) can't be a row.

## How a lesson gets one
- `{ type: 'scene', id, title, picture: 'heart' }`: a name instead of the data; the server puts the data in (nothing of the stock goes into the page's own size). Question and steps come with the picture; a lesson may give its own `q` only later, not now.
- The model learns which there are from the answer of `research_plan` (those that fit the topic, each with one line), not from the schema: `teach` has 5 letters left of its 47,000.
- An unknown name: the message names the nearest ones, and says to use a diagram or a photo.
- A topic without a picture: nothing changes, diagrams and photos as now.
- Tests: every picture of the stock passes the check, draws at three widths and every step; a lesson with each one builds; docs/lesson-format.md lists them.
Not live, not on npm, not on the hosted tool without the owner's word.
