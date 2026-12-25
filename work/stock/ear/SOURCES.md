# Ear: where it comes from

## The three sources in `checked`, text and figures read
From the publisher's own files (openstax.org itself is closed to this machine; the links are the pages a person reads):

1. **OpenStax, Anatomy and Physiology 2e, 14.1 Sensory Perception, Audition (Hearing)**: https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception, read at https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/modules/m46577/index.cnxml with the figures 1404_The_Structures_of_the_Ear, 1405_Sound_Waves_and_the_Ear, 1406_Cochlea.
   - **Holds the answer to the question:** the lower channel "ends at the round window, which is covered by a membrane"; "The membrane covering the round window will bulge out or pucker in with the movement of the fluid". Figure 1405 has the same arrows as here: in at the oval window, across the soft strip, out at the round window.
   - Canal, eardrum, hammer, anvil, stirrup, which joins which; stirrup on the oval window; tube to the throat; high notes shake the strip near the start, low ones near the tip; hair cells, hairs that bend, signals in the nerve; sound as high and low pressure in turn.
   - "The semicircular canals are three ring-like extensions of the vestibule": so both ends of each loop stand in the vestibule, and the words say three.
   - The strip lies between the two channels, one above it and one below ("travelling above the cochlear duct", "under the cochlear duct"): `simplified`.
   - Figure 1404 is the model of the drawing: the ear, the leaning eardrum, the bones, the cochlea and the loops lying free.
2. **OpenStax, Biology 2e, 36.4 Hearing and Vestibular Sensation**: https://openstax.org/books/biology-2e/pages/36-4-hearing-and-vestibular-sensation, read at https://raw.githubusercontent.com/openstax/osbooks-biology-bundle/main/modules/m66407/index.cnxml.
   - The same way of the sound; the strip is "thicker, tauter, and narrower" at the start and "thinner, floppier, and broader" at the tip; about 3,500 inner and 12,000 outer hair cells ("thousands"); the loops feel turning, not sound.
   - It never mentions the round window: no source for the answer.
3. **OpenStax, College Physics 2e, 17.6 Hearing**: https://openstax.org/books/college-physics-2e/pages/17-6-hearing, read at https://raw.githubusercontent.com/openstax/osbooks-college-physics/main/modules/m42297/index.cnxml with the figures 18_06_05 to _07.
   - **Its last figure holds the answer too:** arrows in at one window, over the strip where it gives way, out at the other. Bones as a lever; the round window named in figure 18_06_05.

## Only as a web search gave it (pages not opened)
- The round window goes out when the stirrup goes in: a lecture at UCSD, https://wstyler.ucsd.edu/talks/l113_5_middlecochleaanatomy.html
- Canal about 25 mm long and 7 mm wide: Wikipedia, Ear canal.

## From general knowledge, not looked up
- A liquid can hardly be squeezed, and bone gives very little (said in `because`; OpenStax says that the window bulges, not why).
- Sizes: eardrum 9 to 10 mm across, hammer about 8 mm, stirrup about 3 mm, snail about 9 mm across with two and a half turns.
- The two channels of the snail lie one over the other along its axis (figure 1406 shows it too). Hammer and anvil turn together about a line near their heads. A thin band holds the head of the hammer.

## In the drawing (about 1 unit = 1 mm in canal, eardrum and hammer)
| | real | drawn |
|---|---|---|
| canal | about 25 long, 7 wide | about 17 with the bowl, 8 wide: shorter |
| eardrum | 9 to 10, leans | 9.8, leans |
| hammer | 8 | 11 |
| stirrup | 3 | 5.3 long |
| snail | 9 across | about 20 across |
| outer ear | about 63 high | 36 high |
| movements | far too small to see | 1 to 2 units |
| sound waves | centimetres to metres apart | 2 to 9 units |

Said to the student: inner parts and movements too big, waves too short, the third loop and the bone round the cochlea left out, how the strip really lies, only ten hair cells and those too big. Not said, for want of room: shorter canal, outer ear seen from its side and too small, the third channel (cochlear duct), the strip gets wider to its far end (its width goes back into the picture, so nobody sees it), the nerve of balance, the small muscles.

`make.mjs` works out the outlines and writes `picture.json`.
