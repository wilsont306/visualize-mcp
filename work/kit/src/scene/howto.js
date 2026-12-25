// What the author of a lesson reads before drawing. The numbers in it are those of check.js (a test compares them).
export const EXAMPLE = {
  id: 'cone',
  caption: 'A cone and a can, equally wide and high.',
  guess: {
    q: 'How often must you pour {cone}, full of water, into {can} to fill it?',
    options: ['2 times', '3 times', '4 times'],
    answer: 1,
    because: 'A cone gets narrower on all sides, so it holds only a third.',
    after: 2,
  },
  parts: [
    { id: 'cone', name: 'Cone', about: 'Halfway down, a slice is a quarter of the top.', shape: 'path', points: [[-9, 10], [-5, 0], [-1, 10]], round: 'standing', tone: 'straw' },
    { id: 'in', empty: true, in: 'cone', shape: 'path', points: [[-8.6, 10], [-5, 1], [-1.4, 10]] },
    { id: 'water', name: 'Water', in: 'in', shape: 'fill', level: 1, tone: 'blue' },
    { id: 'can', name: 'Can', shape: 'box', at: [6, 5], size: [8, 10], round: 'standing', tone: 'grey' },
    { id: 'room', empty: true, in: 'can', shape: 'box', at: [6, 5.5], size: [7.2, 9] },
    { id: 'poured', in: 'room', shape: 'fill', level: 0, tone: 'blue' },
  ],
  stages: [
    { do: 'Pour once', then: 'A third of the can is full', say: 'Fill the cone again.', change: { poured: { level: 0.333 } } },
    { do: 'Pour twice more', then: 'The can is full', change: { poured: { level: 1 } } },
  ],
};

/** As JSON, but without the quotes round its fields: 112 letters less. */
const shown = (v) => JSON.stringify(v).replace(/"([a-z]+)":/g, '$1:');

export const HOWTO = `A 3D PICTURE, for what a flat drawing hides: what is round, hollow, inside or behind, or happens in it step by step. A plan, map or chart: a diagram. What turns on a pivot: a rig. Faces, animals, cloth, smoke: a photo.
The student sees a flat textbook page, a letter on each named part, and guesses. Then it stands up in 3D, and stages follow, one button each.
You draw only that page: the thing sawn through its middle, x to the right, y up, in true lengths, any unit, with what a textbook draws in it. The tool makes it solid, seen straight on from a little above. In a cut nothing lies in front of anything else: draw side by side, or one in the other.
The scene: { id, caption, simplified?, guess, parts, stages? }
- caption: read before the guess, like the names: no answer there. simplified: what is out of scale or left out.
- guess: { q, options, answer, because, after }. Ask what a stage brings or what the true shape is, with options of one kind: how high, how full, how wide, which part. The page shows where a thing is, what it joins, which way is open: don't ask that. Nor may it draw what the right answer says: if only that speaks of a fold or a hole that is there, or of how it is already, ask another. answer: its number, from 0. after: the stage that shows it, from 1; 0: the 3D itself. It must be seen there, as a shape, a place or a way (a colour proves nothing), before because is read. {id} in these texts is that part's letter, later its name.
- parts: { id, name?, about?, shape, tone?, ... }. Name 2 to 8, each (of a row each copy) at least 1/20 as long as the picture and 1/50 thick. Its letter can point anywhere in it: the name is true of all of it.
  about: one line, what it is or does, true at every stage. small: in place of name, for what is in or beside a named part. Both are read only from near.
  shape: box { size: [width, height], corner? } | oval { size } | path { points, smooth? }, an outline | pipe { points, wide }, along a line | fill { level: 0 to 1 }, the liquid in a space, up to that share of its height | spring { size } | arrow { points }, from what moves to where it comes, both drawn | line { points }, dashed, as for a level. Both are ink on top; there at first, they need a name
  Where: at: [x, y], its middle; with points only to move it. Or on: what it stands on, with x; under: what it hangs from; both: it reaches from one to the other. in: what it is inside (it may stick out), or a list of all it goes through; what sticks out of a liquid floats. with: what it moves with. A part goes with its in, on or with, and hides with in or with.
  empty: true: a space in the part it is in: a room, a hole, the inside of a pipe, open where it meets that edge or another space.
  What has something in it is cut open; so is a large round thing or a layer in a solid or a liquid. The rest, and a ring, is whole and bulges out of the page. cut: true or false says otherwise.
  Solid: round: "standing" (a bottle) or "lying" (a barrel): draw both sides of the cut in one outline; a ring is a box with a space through it. Or deep: how far it goes back. Left out: as deep as what holds it (a small thing: as it is wide), or round with it on its middle line; an oval is a ball or an egg. A round hole elsewhere: a pipe, or round; a box is a slot.
  row: { n, step, rows? }: n to the right, rows of them behind. size, deep, level, tone, print can be lists then, front row first: size: [1, [2, 3, 4]]. "pin.2": the second one, where an id stands, not in a text.
  tone: white cream straw rose red sky blue green violet grey (straw: wood, bone). Materials that touch need two tones.
  print: a word or number on it. hide: not there at first: true, or the side it comes from: "left", "right", "above", "below".
- stages: { do: the button, then: what happens to what is drawn, say: why (not where after points), and what is new: show?, hide?: ids, change?: { id: { at, size, points, level, deep, tone, print } }, lit?: ids to mark, if not what changes }. A change stays.
At most 6 stages, 24 parts, 60 things with all copies, 4 small, 4 options. Letters: name 24, about 80, print 12, do 40, then and option 60, caption 120, q and simplified 160, because and say 200.
Example: ${shown(EXAMPLE)}`;
