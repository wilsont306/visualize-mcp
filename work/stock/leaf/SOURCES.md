# Leaf: where the facts come from

## The four sources in `checked`, read on 26 December 2026
From the publisher's own files (openstax.org itself is closed to this machine, so the web addresses in `picture.json` were not opened; they are the pages a person reads). The first three are chapters of one book and the fourth is its sister, so they are not independent of each other. Files: https://raw.githubusercontent.com/openstax/osbooks-biology-bundle/main/modules/

1. **OpenStax, Biology 2e, 8.1 Overview of Photosynthesis**: `m66473/index.cnxml`, the parts on the leaf, on the guard cells and the questions at the end; figure 08_01_04 (the equation).
   - **Holds the answer to the question:** guard cells "regulate the opening and closing of the stomata by swelling or shrinking in response to osmotic changes".
   - "On a hot, dry day, the guard cells of plants close their stomata to conserve water ... Levels of carbon dioxide will fall. As a result, the rate of photosynthesis will decrease."
2. **OpenStax, Biology 2e, 30.4 Leaves**: `m66599/index.cnxml`, the part on structure and function, with its figures 30_04_04 (pores from outside and cut), B30_04_03 (the leaf cut open: the model of this drawing, with a photograph of a real one and its scale) and 30_04_07 (a vein, xylem above, phloem below).
3. **OpenStax, Biology 2e, 30.5 Transport of Water and Solutes in Plants**: `m66600/index.cnxml`, from Movement of Water and Minerals in the Xylem to the summary.

4. **OpenStax, Biology for AP Courses, chapter 9, Science Practice Challenge Questions**: `m62799/index.cnxml` (the file of the second edition). A web search gave the address of the page and quoted the same passage from it. It says outright what 8.1 only names in a row: "The osmotic state within the guard cells determines their turgor; when the guard cells are flaccid, stomata close." Water deficit and darkness can shut the pores, light can open them.

Read and not named to the student, of Biology 2e: 8.3 (`m66475`), only the passage on the way of carbon dioxide, and 30.6 (`m66601`), only the lines on light that opens stomata.

| What the picture says | Source |
|---|---|
| Upper and lower skin, mostly one cell thick, wax on it that keeps water in | 2 |
| Palisade cells: columns, close together. Spongy cells: irregular, loose, with air between | 2 |
| The pores are mostly in the lower skin; two guard cells round each | 1, 2 |
| The pore is nearly shut at dawn, light opens it | 4, 30.6 |
| The guard cells swell and the pore opens; they shrink and it shuts (the guess) | 1, 4 |
| Carbon dioxide comes in by the pore and goes through the gaps to the cells | 2, 8.3 |
| Water comes from the roots through the xylem, upper half of the vein; the leaf's cells draw it | 2 (figure), 3 |
| In the chloroplasts light, water and carbon dioxide become sugar; oxygen is left over | 1 |
| The phloem, lower half of the vein, takes sugar to the roots and to what grows | 2 (figure), 3 |
| Oxygen goes out by the pore, and water vapour too | 30.2 (`m66597`, one passage), 3 |
| Hot, dry day: the pore shuts, water is saved, less sugar; a balance | 1, 3 |

## Only as a web search gave it (pages not opened)
- **How the two cells bend apart**: threads in their walls let them grow longer, not fatter. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5640513/ and others beside it. OpenStax says that they swell and that the pore opens, and its photographs show two bowed cells joined at their ends "like lips"; it does not say why they bow. So the words say only that the two part like lips when they are full; how they bend is seen in the drawing and not explained.
- **How much a guard cell grows**: about a quarter in volume, thicker as well as longer (measured on broad bean; quoted by a web search to the judge). Here the one on the right grows by 28% in area.

## From general knowledge, not looked up
- Light goes through the upper skin. Water soaks from cell to cell. The juice in a straw. The vein leads back into the stem.

## Drawn otherwise than it is
- One unit is about 10 micrometres: the leaf is about 160 thick (the photograph in source 2 shows one of about 250), a palisade cell about 56 high and 21 wide.
- Few cells, six tubes in the vein, four grains in a palisade cell (one of them twice as large, for there sugar is made) and one in a spongy cell. Nucleus, vacuole and the ring of cells round the vein are left out; so are the grains in the guard cells, which have some.
- Pores and grains are too big. The two guard cells on the right are about a fifth larger than those in the cut, their pore still wider. A pore at rest is drawn a little open: shut all the way it could not be pointed at, and the words say "nearly".
- Balls, beads and cubes stand for very many. In each of the two cells one carbon dioxide and one water become one sugar cube and one oxygen: that is the proportion for each carbon, not a whole sugar (six, six, one and six).
- Carbon dioxide is a long bead and water a smaller ball than oxygen, so that they can be told apart on the grey page too.
- Lost water leaves as balls; the words say that it goes off as vapour.
- Only two cells make sugar here. In a leaf all green cells do, and light, gas and water come at once, not one after the other.
- Sugar travels as cubes and through the cells' walls; in a leaf it goes through fine channels between them, as sucrose.
- The arrows for sunlight end at the top of the cells. They are ink, so they lie over the skin.

# How it is made
`node make.mjs` writes `picture.json` (`node make.mjs other.json` writes elsewhere). Check it with `node tools/check.mjs` in the kit.
- 87 parts, 135 things with all copies (limits 90 and 140), and 8 small names, which is the limit too: `Cuticle` went out for `Water`, and the wax is told at `Upper epidermis`.
- `grown` from 0 to 1 is how full of water the guard cells are: `guardCut` for the two in the cut, `bean` for the two on the right, `skin` for the skin cells round them, which give way. A full cell has to be thicker than a limp one and the pore wider all the same: `outer` grows by more than `gap`.
- `LAP`: the hole on the right is a little smaller than the two cells in it. As large as they are, its yellow marker shows in dashes round them.
- `lit` never names what small balls lie in (guard cells, green grains, sugar tubes): the marker runs round each ball too and covers it. So the pore, the two palisade cells and the vein are lit.
- `upA`, `upB`, `fromVein`, `toVein`: the ways. Where cell and vein nearly touch (x about 5.5) water and sugar go across.
- The pore on the right stands high, so that the lines of `Air space` and `Vein` do not run over it. The vein is on the left for the same reason.
- The way `Air space` points: the gaps between the vein and the cells beside and below it are kept shut (`SPONGE`, fourth and sixth cell), or the name goes there and not to the wide gap over the pore.
- Movement: `first` in every step where one thing causes the other. Balls on one line keep their order, or they run through each other.
