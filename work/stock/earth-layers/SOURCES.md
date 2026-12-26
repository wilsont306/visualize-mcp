# The layers of the Earth: where the facts come from

## Read, 26 December 2026 (named in `picture.json`, under `checked.sources`)
The web pages themselves can't be opened from this machine; the text was read in the publishers' own files.
1. **Physical Geology, chapter 3 "Earth's Interior"** (D. Dunnington's edition of the books by K. Panchuk and S. Earle): https://raw.githubusercontent.com/paleolimbot/physical-geology/master/03-earths-interior.Rmd , read in full but for the answers to its questions, with its figures 3-4 (the layers to scale, and a cut-out piece), 3-13 (rounds of flow in the mantle) and 3-15 (field lines). A person reads https://paleolimbot.github.io/physical-geology/earths-interior.html
2. **OpenStax, Astronomy 2e, 8.1 The Global Perspective**: https://raw.githubusercontent.com/openstax/osbooks-astronomy/main/modules/m59825/index.cnxml , read in full, with its figure of the inside of the Earth.
3. **OpenStax, Astronomy 2e, 8.2 Earth's Crust**: module `m59826` in the same place, only the passages on plates, their drift, rift and subduction zones and hot spots read.

Not named in `picture.json`, but read for step 3: **Physical Geology, chapter 4 "Plate Tectonics"**, `04-plate-tectonics.Rmd` in the same place as 1, only its passages on mantle plumes and on what drives the plates.

| What the picture says or draws | Source |
|---|---|
| The mantle is solid rock and yet flows; the outer core is liquid and moves. **This is the answer to the question** | 1 ("almost entirely solid rock, but it is in constant motion, flowing very slowly"; "convective movement of liquid iron"), 2 ("can deform and flow slowly"; "the liquid metal inside Earth circulates") |
| Rock behaves like putty: snaps when pulled fast, sags in time | 1 (Silly Putty) |
| Centimetres a year in the mantle | 1 |
| Core heats the lowest rock, it swells and rises, cools and sinks; soup on a stove | 1, 3 |
| Radius 6378 km; mantle down to 2900 km; core 7000 km across, inner core about 2400 km across. So the outer core is 3500 - 1200 = 2300 km thick | 2. In 1 the inner core begins at 5100 km, which makes 2200 |
| Crust under the sea 5 to 10 km, under continents 30 to 50, under high mountains 60 to 80 | 1. In 2: about 6, and 20 to 70 |
| The mantle is 82.5 % of the Earth's volume | 1 |
| Core from 3500 to over 6000 °C; pressure keeps the inner core solid | 1 |
| Crust and the stiff top of the mantle together make a plate; the plates float like rafts | 1 |
| Where plates part, hot rock wells up and new sea floor fills the gap; an old one goes down. A few centimetres a year | 3. The sentence says where, not what drives it: hot rock also rises at hot spots far from any edge (3), and chapter 4 says that many hold the weight of the sinking plates and the slope of the ridges for the main drive |
| The stiff mantle under the crust. It is only the top of what books call the upper mantle, which goes down to 660 km: so the block says "Stiff mantle" | 1 |
| A plate that has gone down can reach the edge of the core | 1 (the Cocos plate) |
| The inner core heats the iron, the iron turns over, moving iron makes the magnetic field; lines out of the south and into the north | 1, 2 |

## Read only as a web search gave it, so not said in the picture
The iron flows some 10 km a year or more, very much faster than the mantle (https://en.wikipedia.org/wiki/Earth%27s_outer_core). In fifty million years it would go round very many times. On 26 December three pages were tried for it (that one, and https://arxiv.org/abs/1912.13158 as a page and as a file): none can be opened from this machine, and sources 1 to 3 give no speed. So the picture doesn't say it; it moves the iron 0.6 of a round, and `simplified` says that its way is not to scale.

## Worked out here
- 50 million years at 4 cm a year are 2000 km: each spot in the mantle moves 2 units, along its own round.
- The continents drift 6 to 14 degrees in step 3, 670 to 1550 km: 1.3 to 3.1 cm a year over the same time. The cold plates slide on by 800 km, 1.6 cm a year.
- At 100 km an hour: 2900 km 29 hours, 2300 km 23, 1200 km 12, together 64 (under three days). Continental crust of 30 to 50 km 18 to 30 minutes, ocean crust of 5 to 10 km 3 to 6.
- General knowledge: that a compass turns with the field, and what a raft or a stove does.

## Drawn otherwise than it is
- In the ball 1 unit is 1000 km: core and inner core are to scale. Crust, sea and the height of the continents are far too thick (`simplified` says so), and so are the cold plates (about 100 km in truth, 280 here: as thick as the crust of the ball, for a cold plate is drawn as that crust turning down).
- In the block 1 unit is 10 km, so it is 100 times as large, as the caption says. Its crust is in scale, 35 to 40 km and 7 km; the depth of the sea (4 km) and the height of the hills (up to 3 km) are typical figures from general knowledge.
- Three places with rising rock and three with sinking plates, evenly spread, are a pattern, not a map; so are the five continents. Whether rock makes the whole way from top to bottom is still debated (1, figure 3-13); `simplified` says that some may turn back.
- The rounds in the iron are a pattern too. The real flow is far less tidy.
- Step 1 leaves the continents where they are. Step 3 says that they were moving all the while.
- The field leans by 10 degrees. Its lines are those of a small magnet in the middle, drawn from the edge of the core out and back to it; inside the core they are left out.
- The hot rock is drawn as a plain column in one red, standing out of the cut, so that it can be told from the rest. It is solid. Colours are not those of rock or iron.

## How it is made
`node make.mjs` writes `picture.json` (`node make.mjs other.json` writes elsewhere). 73 parts, of which 42 are arrows or paths that are not drawn as bodies.
Continents, hot rock and cold plates are each drawn as a `pipe` of one width, tone and `deep`: near a part only such ones go by the same small name, however they are turned.
