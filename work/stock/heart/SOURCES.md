# Heart: where the facts come from

## Read in full, 25 December 2026
From the publisher's own files on GitHub (openstax.org itself can't be reached from here). These two are named in `picture.json`, under `checked.sources`.

1. **OpenStax, Anatomy and Physiology 2e**: https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/modules/
   - `m46676/index.cnxml` (19.1 Heart Anatomy, on the web https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy), with its figures `2008_Internal_Anatomy_of_the_HeartN.jpg` (the cut from the front: the model of this drawing), `2012_Blood_Flow_Relaxed_Ventricles.jpg` and `2013_Blood_Flow_Contracted_Ventricles.jpg` (all four valves in both states, strings and papillary muscles)
   - `m46661/index.cnxml` (19.3 Cardiac Cycle)
2. **OpenStax, Biology 2e**: https://raw.githubusercontent.com/openstax/osbooks-biology-bundle/main/modules/m66653/index.cnxml (40.3 Mammalian Heart and Blood Vessels). One slip in it: two review sentences call the blood in the pulmonary vein "deoxygenated"; they are answers to choose from, and wrong ones.

## Read only as a web search gave it
3. TeachMeAnatomy, https://teachmeanatomy.info/thorax/organs/heart/great-vessels-heart/, Radiopaedia, https://radiopaedia.org/articles/pulmonary-trunk, and Dartmouth, https://humananatomy.host.dartmouth.edu/BHA/public_html/part_4/chapter_24.html: the pulmonary trunk lies in front of the aorta's root; its right branch runs behind the aorta and the upper vena cava; the right lung veins run behind the vena cava and the right atrium.

| What the picture says | Source |
|---|---|
| Four rooms, which vessel joins which, blue and red | 1 (19.1 and its figure), 2 |
| Resting: tricuspid and mitral open, pulmonary and aortic shut. Squeezing: the other way round | 1 (figures 2012, 2013), 2 |
| First the inlets shut, the ways out open only when the pressure is high enough | 1 (19.3, isovolumic contraction, then ejection) |
| Tricuspid three flaps, mitral two, the two others three pockets that fill with blood that falls back | 1 (19.1) |
| Strings (chordae tendineae) from the flaps to papillary muscles, which pull with the ventricle and keep the flaps from being blown back | 1 (19.1) |
| Both sides pump the same amount, the left pushes much harder and has the thicker wall (no number is said) | 1 (19.1, 19.3) |
| Three of six drops leave each ventricle | 1 (19.3): 70 to 80 mL of about 130 |
| Most of the blood runs down by itself, the atria add the last 20 to 30 % ("the last quarter or so"): at step 4 the ventricles are drawn three quarters full (`FULL`) | 1 (19.3) |
| Blood falls back into the pockets and shuts the ways out (step 4: two drops lie in each pair of pockets) | 1 (19.1, 19.3) |
| Four pulmonary veins | 1 (19.1) |

From general knowledge, not looked up: two lung veins from each lung (the usual number, it varies); in the body the blood gives off only a part of its oxygen.

## Drawn otherwise than it is
Flaps and strings are too thick; there are fewer strings, and only two flaps or pockets of each valve lie in the cut; the band and the ridges in the ventricles are left out; the lower vena cava lies in the cut although it comes in further back; the right ventricle has three papillary muscles, two are drawn; the strings are drawn tight at rest too, when they are loose; the vessels behind the cut end as solid rods (the tool draws no hollow pipe that lies behind); the squeeze is about as large as it is, but the muscle does not get thicker outward; drops stand for blood that fills every room.

# How it is made
`node make.mjs` writes `picture.json`. It is a ready-made picture: check it with `node tools/check.mjs` in the kit, which allows 90 parts and 140 things.
It takes `curve` from the kit (`../../kit/src/scene/shape.js`), so the kit must lie beside `stock`.
- Where the drops are at each step stands in one table, `PLACES`: a lane and a place on it. Which side a name stands on hangs on them: move one, and look at all widths again. The same table decides what a drop is called from near.
- The pocket flaps are 0.28 thick and the shut ones at least 1.2 high for a reason: thinner, their letters G and H are lost on some phones, and smaller, their lines end without a dot. After a change lay out every width from 230 to 480 px.
- The linings run on inside the vessels' walls (`VEINS`, `ARTERY`), or muscle shows in the vessels' mouths.
