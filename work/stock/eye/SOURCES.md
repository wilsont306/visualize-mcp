# Eye: where it comes from

## The two sources, text and figures read in full
From the publisher's own files (openstax.org itself can't be reached from this machine):

1. **OpenStax, College Physics 2e, 26.1 Physics of the Eye**: https://openstax.org/books/college-physics-2e/pages/26-1-physics-of-the-eye, read at https://raw.githubusercontent.com/openstax/osbooks-college-physics-bundle/main/modules/m42482/index.cnxml with its figures Figure_27_01_01 to _03.
   - The cornea gives about two thirds of the bending, the lens the rest.
   - Light from a far point comes in nearly parallel; light from a near one spreads, so a stronger lens is needed. "To be more converging, the lens is made thicker by the action of the ciliary muscle surrounding it."
   - The picture on the retina is upside down; the brain makes it seem upright. The nerve carries the signals to the brain. The eye is most relaxed when it looks far away.
   - Figures: the same cut as here (lens in layers, threads, ciliary muscle, nerve below on the right), and the object also drawn much too near ("drawn smaller than scale").
2. **OpenStax, Anatomy and Physiology 2e, 14.1 Sensory Perception, Vision**: https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception, read at https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/modules/m46577/index.cnxml with the figure 1413_Structure_of_the_Eye.
   - Sclera, cornea, choroid ("provides a blood supply"), ciliary body ("a muscular structure that is attached to the lens by suspensory ligaments, or zonule fibers"), iris (muscle that opens and closes the pupil), pupil (the hole), retina.
   - Rods and cones lie behind the nerve fibres and the blood vessels of the retina. The fibres leave as the optic nerve.
   - Figure: artery in the nerve, vessels branching over the bowl of the retina.

Also read in full: OpenStax, Biology 2e, 36.5 Vision (module m66408): muscles "stretch it flat or allow it to thicken".

## Read only as a web search gave it (the pages can't be opened from here)
Neither book says in words why a tight muscle makes the lens thick. That the ring gets smaller and the threads go slack was read here:
- StatPearls, Eye Ciliary Muscles: https://www.ncbi.nlm.nih.gov/books/NBK482132/ : "contraction reduces the diameter of the ciliary body ring, relaxing the zonular fibers"; the lens gets rounder.
- Purves, Neuroscience, The Formation of Images on the Retina: https://www.ncbi.nlm.nih.gov/books/NBK11079/ : the muscle is a ring round the lens; tightening moves the ends of the threads towards the middle.
- Kenhub, Ciliary muscle: https://www.kenhub.com/en/library/anatomy/ciliary-muscle : the same, and for far away: muscle at rest, threads tight, lens flattened.
- Sizes: https://pmc.ncbi.nlm.nih.gov/articles/PMC3567753 (for each dioptre the lens gets 0.064 mm thicker and 0.075 mm less across, the ring of muscle 0.105 mm less across); https://orca.cardiff.ac.uk/31069/1/Sheppard%202011.pdf (lens 9.49 mm across at rest); ball about 24 mm, cornea radius about 7.7 mm: https://en.wikipedia.org/wiki/Human_eye.

- The pupil gets smaller for something near (with the lens and the turning in of both eyes): StatPearls, Physiology, Accommodation: https://www.ncbi.nlm.nih.gov/books/NBK542189/
- How far each side of the lens moves: the studies differ. In one with children both sides move nearly the same (https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4506922/), in one with adults the back moves only slightly (https://pmc.ncbi.nlm.nih.gov/articles/PMC6835499/). Drawn is a middle: the front does about seven tenths.
- Not looked up, from general knowledge: the fovea (a pit about 1.5 mm across where the eye sees sharpest).

This is the account of Helmholtz, which textbooks teach. A few researchers (Schachar) hold another.

## In the drawing (1 unit = 1 mm, but for the ring from the front, which is smaller)
| | real | drawn |
|---|---|---|
| ball, cornea radius, cornea across | 24, 7.7, 11.7 | 24.7 long, 7.8, 11.7 |
| cornea, sclera thick | 0.5; 0.4 to 1 | 1.0; 0.9 |
| choroid, retina thick | a few tenths (not looked up) | 0.55, 1.25 |
| lens at rest | 9.5 across, about 3.6 thick | 8.9 across, 3.75 |
| lens near | about 0.3 less across and 0.25 thicker for a pencil 25 cm away (4 dioptres times the figures above) | 0.9 less across, 0.9 thicker: the front 0.65 forwards, the back 0.25 backwards |
| pupil near | gets smaller | stays as it is, and the words under the picture say so |
| fovea | about 1.5 across (not looked up) | 3.2 across, so that it can be pressed |
| threads | very fine and very many | 0.38 thick, three circles of 10; 16 in the ring from the front. The last circle is the longest, so that the line of its name has something to end at on a phone |
| pencil | about 250 away | 5 away |
| nerve | towards the nose, out of this cut | below, as in the figures of the physics book |

- Light: the bends are drawn, not worked out. At rest the cornea does two thirds of the bending. With the pencil so near it bends the light far more than a real cornea could.
- Steps 1 to 4: the light of the tip is the same up to the lens. Only what comes out of the lens changes when it gets thick. The light of the pencil's foot goes through its own place on the cornea.
- Step 1: the dashed lines go straight on from where the light meets the retina, to one point behind the eye.
- Iris: brown, only so that it is not blue like the cornea and the light.
- The blood vessels on the bowl are typical, not those of one eye. Only arteries are drawn, no veins.
- The ring from the front changes a little more than the one in the cut, so that it can be seen on a phone.

## How it was made
`node make.mjs make-from.json picture.json`. The two halves of what is round have to mirror each other exactly: with 2.23 above and 2.22 below, the lens shrank by a third half-way to the next step.

What the judge found is mended in one block of `make.mjs`, "After the judge". The ring from the front stands where the lines of the names cross the least at the widths tried; `C=x,y` and `R=` move and size it for a try. Move it, or change the height of the picture, and the names find other places: look again at 300, 390 and 620.
