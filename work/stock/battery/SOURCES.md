# Battery: a galvanic cell of zinc and copper

## The two sources, both read directly on 25 December 2026
1. **OpenStax, Chemistry 2e, chapter 17** (the publisher's own files; openstax.org can't be reached from here): https://raw.githubusercontent.com/openstax/osbooks-chemistry-bundle/main/modules/ and `m68822/index.cnxml` (17.2 Galvanic Cells), `m68825/index.cnxml` (17.5 Batteries).
2. **Siyavula, Chemistry, grade 12, chapter 13 Electrochemical reactions** (the publisher's own files; another publisher): https://raw.githubusercontent.com/Siyavula/ieb-chemistry/master/EPUB/xhtml/chemistry-12/ and `13-Electrochemical-reactions.section-01.html`, `-02.html`, `-04.html`. Section 01 is the experiment that the picture shows.

| Step | What the picture says | OpenStax | Siyavula |
|---|---|---|---|
| start | Zinc strip in zinc sulfate, copper strip in copper sulfate, joined by a U-tube with sodium sulfate jelly and cotton wool at its ends | 17.5, figure of the Daniell cell: zinc is the anode, copper the cathode, "porous plug" | 01: the list of materials: ZnSO4, CuSO4, Na2SO4 or NaCl paste, U-tube, cotton wool |
| 1 | After a day the zinc is thinner, the copper thicker | 17.2, exercises: an electrode loses mass where it is oxidized, at the anode | 01, observations: left for a day, "the mass of the zinc plate decreased, while the mass of the copper plate increased" |
| 2, 3 | Zinc goes into the water as ions and leaves two electrons; they run through the wire to the copper; copper ions take two and settle | 17.5: Zn + Cu2+ -> Zn2+ + Cu; figure: "flow of e-" from zinc | 01: electrons flow from the zinc plate towards the copper plate; 04: "The electrons remain on the zinc plate, giving it a negative charge"; ions "deposited onto the plate as atoms" |
| 4 | Without the bridge the current stops, because one water has got plus and the other has lost it. (Step 5: a shop battery has a thin layer that lets ions through) | 17.2: "no current could flow"; 17.5, figure of the alkaline battery: zinc, manganese dioxide, between them an "ion conducting separator" | 01: "Without the salt bridge, the flow of electrons in the outer circuit stops completely"; it lets ions through "without allowing the different solutions to mix" |
| 5 | The bridge is back, and the lamp burns again. Sulfate goes to the zinc side, sodium to the copper side, and the charge is even again | 17.2: minus ions flow to the anode's glass, Na+ to the cathode's; 17.5, figure: sulfate to the zinc | 01: sulfate moves to the zinc half-cell "in order to neutralise the solution" |
| 6 | Fewer copper ions, more copper, and in the end no current: flat, at equilibrium | 17.5: "dead" when its cell potential is zero | 02: "more and more solid copper and less and less copper ions"; at equilibrium the cell is "said to be 'flat'", "no more current will flow" |

Read only in a search engine's extract: the blue gets paler as copper settles (Nuffield Foundation, https://www.nuffieldfoundation.org/wp-content/uploads/2020/01/11_Cells_and_batteries.pdf). That the blue is the copper ions is in OpenStax's figure (blue solution of copper nitrate).

## Reckoned or from general knowledge, not looked up
- Copper gains 77 % of the room that zinc loses: a mole of zinc is 65.4 g / 7.14 = 9.2 cm3, of copper 63.5 g / 8.96 = 7.1 cm3. The strips are drawn so in step 1 (0.65 off, 0.5 on).
- One cell gives about 1.1 volts, and through a salt bridge only a small current. It does not light a lamp like this; `simplified` says so.

## What is drawn otherwise than it is
- Steps 2 to 5 count true: one zinc ion out = two electrons = one copper ion settled = one sulfate and two sodium ions from the bridge. In step 6 two zinc ions come, two copper ions go and four electrons run, but the bridge's share of that is not drawn. In step 1 one ion stands for a great many. `simplified` says "one stands for many".
- The lamp is lit and nothing runs while a step stands still: the arrows at the wire say that the electrons run.
- The sulfate that is in both waters from the start is not drawn (`simplified` says so); the one from the bridge is.
- There are always eleven electrons: two in each strip, seven on the wire. Those that a copper ion takes at the lower end of the copper come in again at the lower end of the zinc, from the next zinc atoms (step 3 says so).
- The thread of the lamp is a zigzag, for a coil seen from its side.

## How it was made
`node make.mjs picture.json` writes the picture; change it there. 50 parts, 7 names, 7 small names, 6 steps. `node tools/check.mjs` in the kit says "good", as a ready-made picture (more than 24 parts). Its notes that a sign has no room are about 230 px; from 260 px on every ball shows its sign, on the page and in 3D, at every step.
Ions stand off the middle line of their glass: on it the tool makes a ball round with the glass, and so too wide.
The picture's data has no field for sources (the check refuses one), so they are named here; a lesson names them in its block's `sources`.
The bridge's feet are 1.3 deep in the water and stand 1.05 over it when it is out. Off, the lamp is grey: white would be the brightest thing on the dark page. On the dark Textbook page grey is a little lighter than the lit lamp's tone; there the rays tell the two apart.
The new zinc ions push the others on and the copper ions go up side by side, so that no ball runs through another.
