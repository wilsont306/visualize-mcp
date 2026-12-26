# Earthquake at a fault: where it comes from

## The four sources in `checked`, text and figures read on 26 December 2026
Read in the publishers' own files (their web pages can't be opened from this machine; the links in the picture are the pages a person reads, and those links were not opened).

1. **Physical Geology, chapter 12 "Earthquakes"** (K. Panchuk, S. Earle; D. Dunnington's edition): https://raw.githubusercontent.com/paleolimbot/physical-geology/master/12-earthquakes.Rmd with figures 12-3, 12-4 and 12-9. **Holds the answer to the question.**
2. **Physical Geology, chapter 13 "Geological Structures and Mountain Building"**: `13-geological-structures-and-mountain-building.Rmd` beside it. Text read, its figures not looked at.
3. **OpenStax, Astronomy 2e, 8.2 Earth's Crust**: https://raw.githubusercontent.com/openstax/osbooks-astronomy/main/modules/m59826/index.cnxml . The sentences on faults read.
4. **OpenStax, College Physics 2e, 17.2 Speed of Sound**: https://raw.githubusercontent.com/openstax/osbooks-college-physics/main/modules/m42256/index.cnxml . The sentences on earthquakes read; so too in 16.9 Waves (m42248) and 16.11 Energy in Waves (m42250).

| Said or drawn | Where |
|---|---|
| **The answer:** the rock bends while the fault is stuck; when it slips the rock springs back to its old shape, and the two sides are displaced. "Elastic rebound" | 1, text and figure 12-3; 2, "Elastic Strain". 3 has the strain that is released by slipping |
| The sides creep by centimetres a year; the stress builds up and is released in sudden slips | 3: "several centimeters per year"; "builds up stresses in the crust that are released in sudden, violent slippages" |
| Bumps lock the fault and break: asperities | 1, text and figure 12-3, below |
| Hanging wall over the fault, footwall under it, names from miners; pushed together, the hanging wall goes up (reverse fault) | 2, "Dip-Slip Faults" |
| The slip begins at one point and spreads from there (the red runs along the fault from the focus) | 1: "It starts at a single point and spreads rapidly from there" |
| Focus or hypocentre on the fault, epicentre straight above it on the ground, not where the fault comes out | 1, text and figure 12-4 |
| P-waves push and pull, like a spring; S-waves shake sideways, like a rope; P is faster and gets further and further ahead | 1, "Body Waves"; 4 |
| P 1.73 times as fast as S, as drawn in steps 3 and 4 | 4: P 4 to 7 km/s, S 2 to 5 km/s |
| Surface waves begin where the others reach the ground; slower; like waves on water; usually most movement and most damage | 1, "Surface Waves", figure 12-9; 4 (16.9) for "similar to surface waves on water" |
| Chimneys fall | 1, table of intensity, VII and VIII; figure 12-2 |
| The longer the wait, the more stress and the more energy | 3 |
| A slip takes only a piece of a fault (in `simplified`) | 1, "Rupture Surfaces" |

## Not said in a source, but worked out
- **The P-wave gets to the epicentre first**: of all places on level ground the one straight above is nearest to the focus. True in even rock and for a slip that begins at one point. In the drawing the epicentre is 7.7 from the focus, the foot of the step 8.9.
- **The house falls when the surface wave is there**: the first ring on the ground appears where the front house begins and runs on under it, and only then does the house lean. The house behind stands outside the rings and keeps still. What fell and what leans stays so in step 6.
- The step in the ground and the bent ground follow from the same movement as the layers (`to` in make.mjs): each side goes by the same amount along the fault, far away slowly and near the fault all at once.
- The ring on the ground is where the round wave in the cut meets it.

## Drawn otherwise than it is
- Said in `simplified`: bends, slip and houses far too big; layers that begin unbroken; the slip runs along almost the whole fault, in reality along a piece of it; the step in the ground hangs over and stays sharp for a hundred years, a real one crumbles (general knowledge: a search gave pages on it, none was opened).
- Not said, for want of room: slip and waves come one after the other in the steps, though the waves set out while it still slips (step 3 says "the moment the rock gave way there"); rock is not even, so real waves bend; the upper edge of the ground reflects them; only two rings of each kind; aftershocks.
- The fault is a reverse fault of 45 degrees. Others are pulled apart or slide past each other sideways; the rebound is the same.
- The colours of layers, waves and fault are only there to tell them apart.
- Every ring is one piece on each side of the fault, and each of its points keeps its angle in all steps, so a ring is closed at every moment. The fault's own colour lies over it where it crosses.
- On the way to step 5 the P-rings get flat above and below, as if pressed against the edges of the block: the drawing moves points in straight lines, and what would be outside is pressed onto the edge. The S-rings stay round and reach the ground. In this one step P is only 1.45 times as far as S, or it would be out of the block at once.
- The surface waves are far too high beside the houses; only three are shown, and only on the side of the hanging wall.

## How it was made
`node make.mjs` writes `picture.json`: 57 parts.
