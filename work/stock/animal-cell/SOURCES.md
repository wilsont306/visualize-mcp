# Animal cell: how a protein is made and sent out

## The sources, read on 25 December 2026
openstax.org, NCBI and amigo.geneontology.org can't be reached from this machine. What was read is the same text in the publishers' own files on GitHub; the picture's `checked` links the pages a person reads. **Those links were not opened from here.**
1. **OpenStax, Anatomy and Physiology 2e**: 3.1 The Cell Membrane (`m46021`), 3.2 The Cytoplasm and Cellular Organelles (`m46023`), 3.3 (`m46073`), 3.4 Protein Synthesis (`m46032`). https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/modules/ and `<number>/index.cnxml`
2. **Gene Ontology** (the GO Consortium, another publisher; its definitions name textbooks, mostly by ISBN): https://raw.githubusercontent.com/geneontology/go-ontology/master/src/ontology/go-edit.obo
3. **OpenStax, Biology 2e**: 4.3 (`m66449`), 4.4 The Endomembrane System and Proteins (`m66452`), 4.5 The Cytoskeleton (`m66454`), 5.4 Bulk Transport (`m66376`), in `openstax/osbooks-biology-bundle`.

| Step | What the picture says | OpenStax | Gene Ontology |
|---|---|---|---|
| 1, **the answer** | The vesicle's skin becomes a piece of the cell membrane; only the protein leaves | A&P 3.1: "The vesicle membrane then becomes part of the cell membrane." | GO:0045054: "the membrane proteins and lipids in these vesicles provide new components for the plasma membrane, and the soluble proteins inside the vesicles are released". GO:0006887: full fusion, "the vesicle collapses into the plasma membrane" |
| 1, who joins the skins | Helper proteins pull the two skins tight together until they run into one | | GO:0005484: "joining two lipid bilayers to form a single membrane, driven by the exergonic zippering of a multi-helix bundle … releasing the energy needed to overcome the lipid bilayer merger energy barrier"; the proteins are anchored in both skins |
| 1, shape | The bag opens to the outside: its inner face ends up outside | Biology 4.4: "it turns inside out" | |
| 2 | DNA stays; a copy of one gene, mRNA, goes out through a pore to a ribosome | A&P 3.4: mRNA carries "a copy of the genetic code for a single gene out of the nucleus"; 3.3: pores | GO:0005643 pore; GO:0006406 mRNA export |
| 3 | The ribosome reads the mRNA in words of three letters, one link each; the chain goes into the ER and folds | A&P 3.4: triplets, "building the polypeptide chain one-by-one"; Biology 4.4: into the lumen, folding | GO:0006613: most secretory proteins go into the ER while they are made; GO:0005840: a large and a small subunit |
| 4 | A bag of the ER's own membrane buds off with the protein | Biology 4.4: "transport vesicles that bud from the RER's membrane" | GO:0030134: such vesicles carry proteins from the rough ER to the Golgi; GO:0048208: the coat is put together on the ER's own membrane while the vesicle forms |
| 5 | It fuses with the near side of the Golgi and empties into it; sacs change the protein, often with short sugar chains; new vesicles leave the far side | Biology 4.4: cis and trans face; "The most frequent modification is adding short sugar molecule chains". A&P 3.2: "much like a post-office", "in sequential steps as they travel from one disc to the next" | GO:0005801: the cis side is the convex one, next to the ER; GO:0005802: vesicles leave the far side |
| 6 | The full vesicle waits at the membrane | A&P 3.2: it "migrates to the cell surface and fuses to the cell membrane" | GO:0045055: stored in vesicles for later release. GO:0006887: some open only for a moment ("kiss-and-run") |

Parts: ER continuous with the nuclear envelope, two membranes with pores, nucleolus, lysosome, two centrioles at right angles, folds of a mitochondrion, ATP (Biology 4.3); rails for vesicles are microtubules, which start at the centrosome (4.3, 4.5); two skins of a nucleus 20 to 40 nm apart, a ribosome about 20 nm (GO:0005635, GO:0005840).

## From general knowledge, not looked up
- Proportions: a cell of 23 by 16 with a nucleus of 5.6 and mitochondria of 3 by 1.2, in micrometres. No textbook drawing could be opened; the layout follows the website's own cell (`look/home-page-cell.jpg`).
- "Like two drops of oil on soup", "as a soap bubble comes off its ring": comparisons of ours. They hold for how it looks (two become one, a bubble comes off), not for what drives it. That proteins do it is said for the joining (`because`), and for the pinching off only in `simplified` ("helper proteins" are left out).
- That real knots are rare in proteins: the judge's note, so the texts no longer say "knot".
- A protein can't slip through a membrane by itself (step 4). Biology 5.4 says it of "a large particle"; proteins do go into the ER through a channel, at the ribosome.
- That the patch mixes with the rest of the membrane. The picture takes it away in step 2 without a word.

## What is drawn otherwise than it is
- Vesicles are about 1.8 across, ten or more times too large; so are ribosomes (0.36) and proteins (0.44). Skins are 0.2 to 0.4 thick, for about 0.01. The named ribosome is about four times as large as the others. `simplified` says so.
- How wide the patch gets is reckoned: a ball of radius r has as much skin as a flat patch of radius 2r. All patches are drawn so: 1.6 at the cell membrane and the last sac, 1.36 at the ER and the first sac.
- Three proteins stand for many. In step 5 those that come from the ER end in the first sac, and three others go into the new vesicle; no protein is seen going from sac to sac. The words of the step say that they are many, each at another point.
- The ER's skin stays as a pale blue patch in the first sac. In life it mixes with the rest.
- In 3D a hole in a wall shows its rim as an upright line across the neck, for as long as the neck is open. The textbook page shows the neck open.
- Left out: smooth ER, cytoskeleton (both in `simplified`), peroxisomes, the proteins that bend and join the skins (in `simplified`), the signal that brings the ribosome to the ER, tRNA.
- mRNA is a string of beads: only so it goes round bends. It is far longer in life.

## How it was made
`node make.mjs [other.json]` writes the picture; change it there. 90 parts (the most there may be), 130 things with all copies, 7 names, 7 small names, 6 steps.
- **A bag** (`ring`) is one outline that goes round outside and back inside; it is shut, with no gap, and can open at its right. To lie down in a wall on its right its points go to that wall (`laid`). To bulge out of a wall on its left (`bud`) it begins as a patch of that wall; the skin that shuts it at the end is cut away by a `door` that gets narrower as fast as the hole in the wall (`mouth`). At the end both have no height at all.
- **Two moves in one step**: a part that is a row of one (`once`) has two names. `first` and `change` with `"cab.1"` are its first move, `change` with `cab` its second.
- Step 1: the bag opens (`open`), then lies flat while the proteins leave. Step 3: the chain grows, then the proteins come off its end, grow and go down the sac. Step 4: the ER bulges and the bag comes off. Step 5: the bag goes to the first sac; then it lies flat there while the last sac makes a new one.
- All bags are round about the cell's long axis, so in 3D a ball becomes a bowl and then a cap. In step 2 the vesicle goes away, in step 3 it is moved unseen to the last sac.

Small balls have `round: "standing"`: near the axis they would else be made round with the cell, as long sausages.
Ribosomes stop short of the ER's upper bends: so the line of "Rough ER" comes from the left and does not cross the Golgi.
