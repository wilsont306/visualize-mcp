# Heart: where the facts come from

No page below could be opened from this machine (its network refuses openstax.org, NCBI and Wikipedia). What is written here was read in the extracts that a web search gave of these pages on 25 December 2026. Whoever judges the picture should open the pages.

| What the picture says | Read in |
|---|---|
| The heart cut from the front, its right side on the viewer's left; blue for blood with little oxygen, red for blood with much; the pulmonary artery is blue and the pulmonary veins red | circulation handout of CSUN, http://www.csun.edu/science/ref/reference/graphics_sources/circulatory-system.pdf |
| Tricuspid valve between right atrium and ventricle, three flaps; mitral valve between left atrium and ventricle, two; aortic and pulmonary valve with three pockets each | University of Washington, https://uw.pressbooks.pub/pbio376/chapter/anatomy-of-the-heart/ and Kenhub, https://www.kenhub.com/en/library/anatomy/heart-valves |
| Strings run from finger muscles on the wall to the flaps; the finger muscles pull with the ventricle, so the flaps can't turn over into the atrium; both ventricles have them | StatPearls, https://www.ncbi.nlm.nih.gov/books/NBK557802/ and TeachMeAnatomy, https://teachmeanatomy.info/thorax/organs/heart/heart-valves/ |
| When the ventricles squeeze, all valves are shut for a moment; then the two valves out open. The ventricles are 70 to 80 % full before the atria squeeze, and that adds 20 to 30 % ("about a quarter") | OpenStax Anatomy and Physiology 2e, Cardiac Cycle, at https://open.oregonstate.education/anatomy2e/chapter/cardiac-cycle/ and https://med.libretexts.org (19.04) |
| Both ventricles pump the same amount; the left has much the thicker muscle | OpenStax 2e, Heart Anatomy, at https://open.oregonstate.education/anatomy2e/chapter/heart-anatomy/ |
| About 120 against 25 mmHg, "about five times"; left wall about 6 to 11 mm, right wall about 3 to 5 | extracts of https://en.wikipedia.org/wiki/Ventricle_(heart) and others; the ranges differ a little |
| The pulmonary artery begins in front of the aorta and goes over to its left; its right branch runs behind the aorta and the vena cava | Kenhub, https://www.kenhub.com/en/library/anatomy/pulmonary-trunk and LibreTexts, Textbook of Cardiology 1.5 |

From general knowledge, not found in an extract: falling blood fills the pockets and shuts them; four pulmonary veins; the lie and the sizes of the parts in the drawing (units are about centimetres). No textbook drawing could be looked at: the layout is the usual one from memory.

Drawn otherwise than it is: flaps and strings are too thick; one step shuts two valves and opens the others at once, though a moment lies between (the reason in the question says so); six and three drops stand for a room full of blood; hidden behind the heart are left out: two pulmonary veins, the right branch of the pulmonary artery, the aorta on its way down.

# How it is made
72 parts, each one thing, 8 names, 4 small names, 5 steps. An author's limits are 24 and 60, so `check.js` and `draw_scene.mjs` refuse it as they are. With `LIMITS.parts` 100 and `LIMITS.things` 140 in a copy of the kit nothing else is refused, at 230 pixels too.
The two flaps of a valve have the same `wide` and `deep`, and every valve its own: from near, a flap without a name takes the name of a part just like it. The places of the drops decide on which side the names stand: move one, and look at all steps again.
