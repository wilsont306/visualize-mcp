# Lungs: where the facts come from

## Read, 25 December 2026
From the publisher's own files on GitHub (openstax.org itself can't be reached from here, so the web addresses in `picture.json` were not opened). The first page of each book is named in `picture.json`, under `checked.sources`.

1. **OpenStax, Anatomy and Physiology 2e**: https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/modules/
   - `m46549/index.cnxml` (22.3 The Process of Breathing, on the web https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing): read down to the control of breathing, not the end
   - `m46548/index.cnxml` (22.1 Organs and Structures of the Respiratory System): read from the trachea on
   - `m46551/index.cnxml` (22.2 The Lungs)
   - its figures 2301 (respiratory organs), 2309 (respiratory zone), 2312 (the lungs), 2316 (breathing in and out: the model of this drawing)
2. **OpenStax, Biology 2e**: https://raw.githubusercontent.com/openstax/osbooks-biology-bundle/main/modules/
   - `m66647/index.cnxml` (39.3 Breathing, on the web https://openstax.org/books/biology-2e/pages/39-3-breathing): most of it, with its figure of breathing in and out
   - `m66645/index.cnxml` (39.1): only the lines on windpipe, bronchi and air sacs

3. **For words that were mended, only these passages**, in the same book's files `m46049` (4.3), `m46597` (20.1), `m46548` (22.1) and `m46545` (Transport of Gases):
   - the rings of the windpipe and the wall in the nose are hyaline cartilage, which in the nose is flexible; elastic cartilage is another kind
   - a capillary is 5 to 10 micrometres wide inside, an air sac about 200
   - an alveolar duct opens into a cluster of air sacs
   - blood that comes back to the lungs still has some oxygen, as a reserve; without oxygen it is darker

## Read only as a web search gave it
4. A study of the diaphragm by ultrasound, https://pubmed.ncbi.nlm.nih.gov/19017880/: it moves about 2 cm in calm breathing, about 5 cm in a deep breath.
5. Kenhub and Radiopaedia on the main bronchus: the right one is shorter, wider and steeper. Reviews in PubMed Central: the right half of the diaphragm lies a little higher.

| What the picture says | Source |
|---|---|
| The diaphragm tightens, flattens and goes down; the chest gets more room | 1 (22.3), 2 (39.3) |
| The lungs cling to the chest wall and are stretched with it (the guess) | 1 (22.2, 22.3) |
| More room, so less pressure than outside, so air flows in | 1 (22.3), 2 (39.3) |
| The muscles between the ribs lift them up and out, the chest gets wider | 1 (22.3), 2 (39.3) |
| Calm breathing out: the muscles let go, the lungs shrink by themselves | 1 (22.3), 2 (39.3) |
| The left lung is smaller, with room for the heart | 1 (22.2) |
| C-shaped rings of cartilage hold the windpipe open, with a gap at the back | 1 (22.1) |
| Windpipe, two bronchi, ever smaller branches, bronchioles, air sacs with capillaries round them | 1 (22.1), 2 (39.1) |
| Oxygen goes into the blood, carbon dioxide out; the wall between is about half a thousandth of a millimetre | 1 (22.1) |

From general knowledge, not looked up: ribs like the handle of a bucket; blood drawn blue is really dark red; a hair is about a hundred times as thick as that wall; the squeezed bottle; the tip of the nose is firm but bendy, as cartilage is.

## Drawn otherwise than it is
- Air follows at step 2, after the diaphragm. In the body both happen at once; the step says so.
- The chest is spun round its middle line, so it is as deep as it is wide. A real one is flatter from front to back. The ribs lie level here; real ones slant down to the front. No breastbone, spine, collarbones or first rib's real shape.
- Ten pairs of ribs are cut, not twelve; five rings on the windpipe, not 16 to 20.
- The diaphragm is thicker than it is, and both its domes are equally high. Its top goes down between a calm and a deep breath.
- The gap round the lungs is far too wide. Only the first branches of the bronchi are drawn, and no lung vessels. The clefts between the lobes are left out: no word of the lesson needs them, and without a name they looked like cracks. The tubes run out in points; real ones fork many more times and end in air sacs.
- One vessel stands for the net of capillaries round the air sacs, it is far too thick beside them (`simplified` says so), and it changes from blue to red at one place. The balls in it are out of scale too, and oxygen and red cells travel apart (in blood the oxygen sits in the cells).
- The heart is drawn from outside, its vessels cut short. It goes down with the diaphragm it rests on, in one piece (a real one is also stretched a little), and it doesn't beat.

# How it is made
`node make.mjs` writes `picture.json` (`node make.mjs other.json` writes elsewhere). It is a ready-made picture: check it with `node tools/check.mjs` in the kit.
- `to(p, { d, r })` moves every point of the chest: `d` is how tight the diaphragm is, `r` how far the ribs are lifted. Lungs, tubes and balls go through it; the heart only sinks (`SINK`), so nothing comes apart on the way.
- In `to`, the ribs lift the diaphragm only at its feet. Lifted as a whole it went up a third of its way while the words said that air comes in.
- The tubes: `MAIN` is the fork with both bronchi, `LOBES` the branches, one outline for each lobe. A bag's depth is worked out on 44 by 44 places over its whole outline: with one outline for a whole lung the hollow broke through the back of its tube. The hollows (`ROOMS`) are outlines too, from the inner radii in the same lists, and run out in the last twigs.
- How deep each tube and its hollow are (`deep` in the parts) was tried out: deeper hollows of the upper lobes get grey specks, shallower ones of the right lower lobe a red speck where the bronchus ends.
- The two bronchi are two pipes, but the first goes round the fork into the left one (`boreAt`). As one pipe its letter lay in the fork itself on a phone; as two that meet in the fork there was a ragged edge.
- The air sacs' wall and hollow both have a neck that ends inside the bronchiole. Their lengths (2.4 and 4.4) matter: a longer one shows as a rose plate behind the tube, a shorter one leaves a hole.
- `BALL` has to be smaller than the hollow of the narrowest tube it goes into. The balls in the lungs lie where no line of the names `Left lung` and `Right lung` ends beside one from near, as far as that could be had (683 and 350 px).
- `wall` has no name of its own and a small piece of it, `muscle`, has. Otherwise each rib without a name is called a muscle from near.
- `RIB` and `MUSCLE` say which rib and which gap have the names. They were chosen so that a name's dot stays put from step to step at most widths. Move them, and lay out the widths from 230 to 700 px again.
- `Air sacs` is the name of the hollow (`sacRoom`), and the blood runs a little nearer the sacs than the middle of the vessel (`SHIFT`). Without these two, on a phone both dots lie on the thin seam between sac and vessel, and one can't tell which is meant.
- Step 4 lights the wall of the air sacs, not their hollow: with the hollow lit, the balls in it are filled yellow, and the green and the grey are gone. So the name `Air sacs` itself isn't marked at that step.
