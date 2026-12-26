# Car engine: where it comes from

## What `checked` names, read on 26 December 2026
The three OpenStax pages were read in the publisher's own files; openstax.org can't be opened from this machine. A web search listed the first two addresses, the third (14.6) is built after the same pattern and its number comes from the book's table of contents. They are chapters of two sister books, so not independent of each other.

1. **OpenStax, College Physics 2e, 15.3**: https://raw.githubusercontent.com/openstax/osbooks-college-physics-bundle/main/modules/m42234/index.cnxml , text, and the figure of the four strokes looked at (`Figure_16_03_04-beb2.jpg`: the model for how a textbook draws it).
2. **OpenStax, University Physics Volume 2, chapter 4, Challenge Problems**: https://raw.githubusercontent.com/openstax/osbooks-university-physics-bundle/main/modules/m58408/index.cnxml , the problem on the Otto cycle in six parts. **Holds the answer to the question.**
3. **OpenStax, College Physics 2e, 14.6 Convection**: `m42229`, one sentence on the cooling water.
4. **"Otto Engine Cutaway" by Jonas Blattgerste, 2026, CC BY 4.0**: https://github.com/jblattgerste/OttoEngine-3D-Animation , its README, outlines cut out of the model and its picture of the four strokes. **Shapes and movement only.** Changed: redrawn with few points, in other colours (list below). The page with the running model was not opened, only the files behind it.

| Said or drawn | Where |
|---|---|
| **The answer:** the piston compresses the mixture, then a spark ignites it; the combustion is so fast that "there is essentially no motion of the piston" | 2; 1: power stroke in two parts, first the ignition, then the piston descends; figure |
| Intake: the piston goes down, a mixture of air and petrol is drawn in | 2; 1 |
| Compression: both valves shut, the piston rises, work is done on the gas, temperature and pressure rise | 1; 2 |
| The fire raises the pressure and the temperature much further | 1, 2 |
| Power stroke: the hot gas pushes the piston down; it delivers most of the power to the crankshaft | 2; 1 |
| The crankshaft also does work on the gas (it pushes the piston up) | 1 |
| The exhaust valve opens with the piston at the bottom: some of the burnt gas escapes at once, the piston drives out the rest | 2 |
| Then the intake stroke begins again | 1 |
| Four strokes are two turns of the crankshaft; one spark, one push | 4; follows from the drawing |
| Clockwise, intake and exhaust valve at a slant in the roof, plug between them | 1, figure (intake on the left there, on the right here as in 4) |
| Water keeps the engine cool | 3 |
| Names of connecting rod, wrist pin, ports; bore 80, stroke 80, rod 130 mm; lean of the valves; water jacket; counterweight | 4 |

Read and not named: University Physics Volume 2, 3.6 (`m58401`), an example with an engine that squeezes the mixture to a sixth: 12 times the pressure, 328 °C. College Physics 2e, 15.0 (`m42231`): the work of the gas becomes movement of the car.

## General knowledge, in no page I read
- That a spring pressed together pushes back, that a syringe draws in, that a foot turns a pedal: the comparisons.
- In `simplified`: that a real spark comes a little earlier than at the very top. 2 has only the "finely timed spark"; 1 says that the real strokes don't fit the cycle exactly; 4 gives the valve times (intake 6 to 224 degrees, exhaust 496 to 714).

## Drawn otherwise than it is
- Said in `simplified`: no cams and no springs; the front half of the crankshaft and its counterweight left out; drops of petrol, bits of burnt gas, the spark and the gap of an open valve far too big (the valves open 12 mm, in 4 it is 6.8); valves and spark exactly at the top or the bottom.
- The crankshaft's cheek is a full disc of 119 mm with an arm on it. In 4 it is a fan with a counterweight. A disc looks the same however it turns, so it stays true on the way between two steps. The white spot marks the middle it turns about (24 mm; the crank pin 31).
- The crown of the piston is 5 mm lower on the pin than in 4, so that the squeezed gas and the spark can be seen. An oil pan closes the crankcase below; 4 is open there. The cylinder is a tube of its own, in 4 it is one piece with the block.
- The head is lower and flat on top, and valve stems and plug stand further out of it than in 4: so the lines of their names run through free air. The big end of the rod is slimmer, so that the rod's letter lands on its shank on a phone.
- The spark plug has a white core, a steel shell, and a gap between the core and a hook. That is general knowledge: no page I read shows a plug from near.
- Few drops of petrol, bits of burnt gas. Colours of the gas (blue fresh, red burning, pink burnt) only tell them apart.
- The exhaust port is empty until the valve opens; in a running engine burnt gas from the last round is still in it.
- The flame starts at the spark and spreads. That it starts there is general knowledge; that it is almost instant stands in 1 and 2.
- Two piston rings, unnamed: no page I could open says what they do.

## How the gas is drawn
Air and petrol in the cylinder and in the intake port are one outline (`gas`) that runs through the seat of the valve; so are the burnt gases on the other side (`spent`). With a valve open nothing lies across the gap; with it shut its lid covers the neck and is what parts them. At step 5 the burnt gas grows out of the gap: each corner of its outline starts on the seat, at a place from which the straight way to its goal stays clear of the port's lower wall.

## On the way between two steps
From step to step the crank turns a quarter: half a turn at once would go straight through the axle. The kit moves points in straight lines, so halfway the crank pin is 28 mm from the axle instead of 40, and the rod 1.2 % too short; at every step both are exact. The gas touches the piston at every moment. In steps 1, 3 and 5 the piston moves first, then the valve or the spark; in step 4 the spark goes out first, then the piston moves. In step 5 two bits of burnt gas go through the gap into the port while the valve opens, a third is in the gap at the end; in step 6 six are in the port. No drop and no bit goes into a wall on its way; two bits just touch the edge of the lid.

## How it was made
`node make.mjs` writes `picture.json`.
