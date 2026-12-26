# Skin: where it comes from

## The four sources in `checked`, text read and figures looked at
From the publisher's own files (openstax.org itself is closed to this machine; the links are the pages a person reads), 26 December 2026:

1. **OpenStax, Anatomy and Physiology 2e, 5.3 Functions of the Integumentary System**: https://openstax.org/books/anatomy-and-physiology-2e/pages/5-3-functions-of-the-integumentary-system , read at https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/modules/m46064/index.cnxml with the figure 515_Thermoregulation.
   - **Holds the answer to the question:** "arterioles in the dermis dilate so that excess heat carried by the blood can dissipate through the skin and into the surrounding environment. This accounts for the skin redness". In the cold "the arterioles constrict to minimize heat loss".
   - The figure is the model for the vessels: artery up, loop under the surface, vein down, and lower down a short way from one to the other. Hot: "Blood circulates to surface of skin to dispel heat". Cold: "Blood circulation avoids surface of skin to retain heat".
   - Sweat: "When the sweat evaporates from the skin surface, the body is cooled". The corpuscle with layers like an onion (Pacinian) feels vibration. Fat insulates and cushions.
2. **OpenStax, College Physics 2e, 14.6 Convection**: https://openstax.org/books/college-physics-2e/pages/14-6-convection , read at https://raw.githubusercontent.com/openstax/osbooks-college-physics/main/modules/m42229/index.cnxml.
   - **Holds the answer too:** "when the body overheats, the blood vessels in the skin expand (dilate), which increases the blood flow to the skin where it can be cooled by sweating. These vessels become smaller when it is cold outside".
   - "Heat from the skin is required for sweat to evaporate from the skin, but without air flow, the air becomes saturated and evaporation stops": why wet skin feels cold in the wind, and why damp air does not cool.
3. **OpenStax, Anatomy and Physiology 2e, 5.1 Layers of the Skin**: https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin , read at .../modules/m46060/index.cnxml with the figure 501_Structure_of_the_skin (the model of the whole drawing).
   - Epidermis without blood vessels; new cells made at its base, pushed up, flatter, full of keratin, dead; the top layer keeps microbes out and water in and is replaced in about 4 weeks. Dermis with collagen and elastin, vessels, nerves, glands. Hypodermis with fat. Blood with little oxygen is dark red.
4. **The same book, 5.2 Accessory Structures of the Skin**: https://openstax.org/books/anatomy-and-physiology-2e/pages/5-2-accessory-structures-of-the-skin (module m46062, figures 506_Hair and 508_Eccrine_gland): follicle, root, dead shaft; the arrector pili muscle makes the hair stand up, "to trap a layer of air", goose bumps, a cat's fur; the sweat gland is coiled, its duct goes up to a pore; sweat is mostly water with some salt; the oil gland keeps the skin soft.

## Also read, not in `checked`
- OpenStax, College Physics 2e, 14.3 Phase Change and Latent Heat (module m42225): perspiration needs 2428 kJ/kg to evaporate, "This heat comes from the skin". High humidity hinders it.
- OpenStax, Biology 2e, 33.3 Homeostasis (module m66613): vasodilation "brings more blood and heat to the body surface"; arrector pili and goose bumps in the cold.

## Only as a web search gave it (page not opened)
- The hair muscle runs from the top of the dermis to the follicle. (Figure 501 shows the same.)

## From general knowledge, not looked up
- The comparisons: hot water in a radiator, a cup of tea, wet skin in the wind.
- "Your blood is mostly warmer than the air": in air hotter than the body this way out is shut, and only sweat cools.
- The outer layers are thinner than drawn: in most places the epidermis is about a tenth of a millimetre and the dermis one or two. No number is told to the student.

## In the drawing (no common scale; textbooks draw it like this too)
| | in the skin | drawn |
|---|---|---|
| epidermis | a small share of the skin's depth | about a sixth of the block |
| small arteries, capillaries | far finer than a hair | thicker than the hair |
| blood cells | about a hundredth of a millimetre | a third of a vessel |
| loops | very many, side by side, each from an artery to a vein | one tube with two loops |
| hair | much deeper and longer | short |

Said to the student: the outer layers, tubes, blood cells and sweat are far too big, one loop stands for a net, most nerves and most cells of the epidermis are left out. Not said, for want of room:
- How much wider the small artery gets (1.5 times) and how many more balls come are a drawing, not a measurement. The vein widens less. In truth the loops fill more too; here they stay as they are. The big vessels in the fat are always as wide as the small artery is at its widest.
- The short way is the same at every step: only the blood cells change their way. OpenStax's figure shows the lower way and does not say that it gets wider or narrower. (A web search says that direct links from small arteries to small veins shut in the cold and open in the heat; that page was not opened, so nothing of it is drawn or said.)
- In the cold the balls turn from red to blue in the middle of the short way, as in the figure, though that blood has fed no tissue.
- In the cold there are fewer blood cells ("reduced circulation", OpenStax 5.3), and one of them is still in the loops ("most blood" in the words).
- The small bump round an upright hair, the goose bump itself, is not drawn. The words name it.
- The skin is cut along one hair, one gland, one artery. Pegs of the epidermis run back as ridges; in truth they surround fingers of dermis.
- Vapour cannot be seen in truth. Two small balls over each drop stand for it.
- Only the lowest cells and four on their way up are drawn; that most are left out is said. In truth the lowest row is closed. The two columns that rise stand for all.
- The sweat gland starts empty. In truth some sweat comes all the time.
- In step 6 the hair, the vessels and the gland are back as at rest: that part is not marked, the cells are.
- Left out: lymph vessels, the nerve round the hair root, touch sensors near the surface, the large scent glands of the armpit, muscle and bone below.
- The top of the epidermis (dead cells) has the colour of the epidermis, with a line between them, as in figure 501. The follicle has it too.
- Colours: red and blue blood by custom; violet for the vessels between them and for the living cells; green for touch.

`make.mjs` works out the outlines and writes `picture.json`.
