# Battery: a galvanic cell of zinc and copper

## Read in full
1. OpenStax, Chemistry 2e, chapter 17, from the publisher's own files (openstax.org itself can't be reached from here): https://raw.githubusercontent.com/openstax/osbooks-chemistry-bundle/main/modules/ and
   - `m68822/index.cnxml` (17.2 Galvanic Cells): two half-cells, joined by a tube with an inert salt; the metal of the anode goes into the water as ions; ions from the bridge make up for it (negative ones to the anode's glass, sodium to the cathode's). Its figure: two glasses just over half full, a strip in each, a U-shaped tube upside down between them with a porous plug at each end, the outer circuit above with an arrow "flow of electrons".
   - `m68825/index.cnxml` (17.5 Batteries): the Daniell cell, Zn + Cu2+ -> Zn2+ + Cu; its figure: zinc on the left (anode), copper on the right (cathode), sulfate goes to the zinc side, plus ions to the copper side. A battery is "dead" when its cell potential is zero.
   - `m68824/index.cnxml` (17.4): cell potential and equilibrium.

## Read only as a search engine gave it (the pages can't be opened from here)
2. LibreTexts, Chem 1403, 19.3 Electrochemical Cells: https://chem.libretexts.org/Courses/University_of_Arkansas_Little_Rock/Chem_1403:_General_Chemistry_2/Text/19:_Electron_Transfer_Reactions/19.03:_Electrochemical_Cells : in the zinc and copper cell the anode loses mass and the cathode gains mass.
3. Nuffield Foundation, Cells and batteries: https://www.nuffieldfoundation.org/wp-content/uploads/2020/01/11_Cells_and_batteries.pdf : zinc dissolves, the copper sulfate gets a lighter blue as copper settles.
4. ScienceInsights, How does a galvanic cell work: https://scienceinsights.org/how-does-a-galvanic-cell-work-redox-voltage-explained/ : without the bridge charge builds up and the current stops within seconds.
5. Jack Westin, Electrochemical Cells: https://jackwestin.com/mcat-books/general-chemistry/electrochemistry/electrochemical-cells : sodium sulfate is a usual filling of the bridge.

## Reckoned, not looked up
- Copper gains 77 % of the room that zinc loses: a mole of zinc is 65.4 g / 7.14 = 9.2 cm3, of copper 63.5 g / 8.96 = 7.1 cm3. The strips are drawn so, to about a tenth.
- One zinc ion out = two electrons round = one copper ion settled = two sodium ions and one sulfate ion from the bridge. The balls are counted so in steps 2 to 4. In steps 1 and 6 only two of each are shown for a great many, and the bridge's share of them is not drawn.
- From general knowledge: one cell gives 1.1 volts, and with a salt bridge only a small current. It does not light a lamp; `simplified` says so.

## How it was made
`make.mjs` writes `picture.json` (node make.mjs picture.json). It has 62 parts and 65 things: over the limits for an author (24 and 60), and over the 48 at which the check stops looking. Checked with a copy of the kit with `parts: 90, things: 160` in src/scene/words.js: good, no fault. With the limits as they are the tool and the page refuse it. see.mjs draws it either way.
`steps-620.png`, `steps-620-dark.png`, `steps-300.png`: question page, then the 3D at the start and after each step (300: light, then dark).
