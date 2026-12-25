# Volcano: sources

## The two that carry the picture
1. **Physical Geology**, D. Dunnington's edition of the textbooks by K. Panchuk (University of Saskatchewan) and S. Earle (BCcampus), chapter 11 "Volcanism". **Text read in full; figures 11-4, 11-5 and 11-24 looked at**, from the book's own files on 25 December 2026: https://raw.githubusercontent.com/paleolimbot/physical-geology/master/11-volcanism.Rmd (the book's page: https://opentextbc.ca/geology/chapter/4-3-types-of-volcanoes/ and those beside it; not reachable from here). `sill` and `dike` are in chapter 7, `07-igneous-rocks.Rmd`.
2. **USGS**, two pages, **read only as a search engine quoted them** (the pages can't be opened from here): Soda Bottle Volcano, https://pubs.usgs.gov/gip/19/downloads/Chapter_1/Activities/SodaBottle_volcano.pdf , and Types of Volcanoes, https://pubs.usgs.gov/gip/volc/types.html

   **Not named to the student** (25 December, after the review): nobody here opened them.
3. **OpenStax, Chemistry 2e, 9.2 The Ideal Gas Law**, opened on 25 December 2026 in the publisher's file https://raw.githubusercontent.com/openstax/osbooks-chemistry-bundle/main/modules/m68751/index.cnxml (page: https://openstax.org/books/chemistry-2e/pages/9-2-relating-pressure-volume-amount-and-temperature-the-ideal-gas-law). Of a diver's bubbles, not of magma: "As the bubbles rise, the pressure decreases, so their volume increases as suggested by Boyle’s law." With 1 (gas leaves magma as bubbles when the pressure falls) it carries the answer. The page's `checked.sources` names 1 and 3, 1 by the book's reading page, https://paleolimbot.github.io/physical-geology/volcanism.html, which is made from the file that was read.

`picture.json` has no field for sources (the check refuses one). The lesson's block has `sources`: these two belong there.

| Said or drawn | Where |
|---|---|
| Under high pressure the gas is dissolved; less pressure lets it out as bubbles, as in an opened bottle of pop. Mostly water vapour | 1, "Volcanic Gas" |
| The bubbles swell on the way up, because the pressure falls, and drive the magma up the conduit. **This is the answer to the question** | 2, Soda Bottle; also NPS, Volcanic Eruptions (quoted by the search): https://www.nps.gov/subjects/volcanoes/volcanic-eruptions.htm |
| Bubbles tear the magma to bits; the bits are ash, mineral grains and glass. At about 70 to 80 % bubbles; the picture says no number, since sources differ | 1, "Volcanic Ash" (what ash is); Wikipedia, Volcanic ash, and Gonnermann and Manga 2007 (both quoted by the search): https://en.wikipedia.org/wiki/Volcanic_ash , https://www.eri.u-tokyo.ac.jp/people/ichihara/vp2007plan/Gonnermann_Manga.pdf |
| Chamber, vent "or conduit", crater "the basin above a volcano's vent", a second way out on the flank, layers of lava and of ash; lava over the rim that ends part of the way down | 1, figures 11-4 and 11-24 |
| Layers of lava alternate with ash and stones; steeper near the top; not over 10 km across | 1, "Composite Volcanoes"; 2, Types of Volcanoes |
| Hardened magma fills the vent of a resting volcano, "the volcanic plug" | 2, Types of Volcanoes |
| The plug breaks when gas presses from below; without a way out the pressure grows under it | NPS, Vulcanian Eruptions ("a hardened lava cap"), and USGS on Cordón Caulle (gas breaks the plug), both quoted by the search: https://home.nps.gov/articles/000/vulcanian-eruptions.htm , https://www.usgs.gov/publications/a-reappraisal-explosive-effusive-silicic-eruption-dynamics-syn-eruptive-assembly-lava |
| What is left in the crater sinks back into the vent when an eruption ends. Seen at Kīlauea, whose lava is thinner than that of a composite volcano | USGS, lava drainback, 2024 and 2025 (quoted by the search): https://www.usgs.gov/observatories/hvo/news/photo-and-video-chronology-december-25-2024-kilauea-summit-eruption-pauses , https://www.usgs.gov/media/images/march-19-2025-lava-drainback-north-vent |
| After the blast less gas comes; magma that has lost its gas runs out as lava. Often in this order, not always | Reviews and a study of Cordón Caulle (quoted by the search): https://www.nature.com/articles/s41467-018-05293-3.pdf , https://www.sciencedirect.com/science/article/abs/pii/S0012821X19304285 |
| The chamber gives magma away, the ground over it sinks a little and rises when new magma comes | USGS, Deformation Monitoring at Mount St. Helens (quoted by the search): https://www.usgs.gov/volcanoes/mount-st.-helens/deformation-monitoring-mount-st-helens |
| A dyke cuts across the layers, a sill lies between them | 1, chapter 7 |
| Chamber kilometres down: 5 to 14 km under Mount St. Helens | 1, "Mt. St. Helens" |
| Such volcanoes are active for tens to hundreds of thousands of years | NPS, Composite Volcanoes (quoted by the search): https://www.nps.gov/articles/000/composite-volcanoes.htm |

## Drawn otherwise than it is
- Said in `simplified`: the vent is far too wide, the bubbles too large, the chamber too near, the slope too steep (31 degrees from foot to rim, 51 at the steepest; the first half found 10 to 30 for real ones, in a search extract of BCcampus 4.3), and one eruption adds far too thick a coat.
- Not said: a chamber is mostly a mush of crystals and melt, not a hall full of liquid (from my own knowledge, not looked up). How much smaller it gets is a guess. Dyke, sill, green ground and beds of rock are typical, not those of one volcano. The colours are not those of rock: rose is lava, grey is ash.

## How it was made
`node make.mjs` writes `picture.json`. 63 parts, 72 things: within the limits of a ready-made picture. `old/` holds the first half.
