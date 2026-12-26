export const meta = {
  name: 'pictures-next-four',
  description: 'Four more ready-made 3D pictures for lessons: each drawn by one author, judged once by another, mended once and quickly checked',
  phases: [{ title: 'Draw' }, { title: 'Judge' }, { title: 'Mend' }, { title: 'Check' }],
}
const W = '/home/user/work', K = `${W}/kit`
const REPORT = { type: 'object', required: ['changed', 'checks', 'sources', 'notDone'], properties: {
  changed: { type: 'string' }, sources: { type: 'array', items: { type: 'string' }, description: 'address, and whether the page itself was read or only what a search gave of it' },
  checks: { type: 'array', items: { type: 'object', properties: { check: { type: 'string' }, result: { type: 'string' } }, required: ['check', 'result'] } },
  notDone: { type: 'array', items: { type: 'string' }, description: 'what is weak, not checked, or what the drawing can not do' } } }
const VERDICT = { type: 'object', required: ['verdict', 'mustFix', 'later', 'seen'], properties: {
  verdict: { type: 'string', enum: ['PASS', 'FAIL'] }, mustFix: { type: 'array', items: { type: 'string' }, description: 'what fails one of the five questions: how to see it, its cause, what to do' },
  later: { type: 'array', items: { type: 'string' }, description: 'small and cosmetic things' }, seen: { type: 'string' } } }
const ALL = {
  'animal-cell': 'an animal cell and how it makes and sends out a protein: nucleus, ribosomes, rough endoplasmic reticulum, Golgi apparatus, vesicles, mitochondria, cell membrane. The stock has a plant cell already (/home/user/wt/stock/src/pictures/plant-cell.json): this one must ask something else',
  ear: 'how the ear hears: ear canal, eardrum, the three small bones, cochlea, hearing nerve, and how a sound travels from one to the next',
  lungs: 'how the lungs breathe: windpipe, bronchi, air sacs, diaphragm and ribs, and why air comes in when the diaphragm goes down',
  tooth: 'what a tooth is made of and how a hole in it grows: enamel, dentin, pulp with nerve and vessels, root, gum, jaw bone, and when it begins to hurt',
  skin: 'the layers of the skin and what they do: epidermis, dermis, fat, hair, sweat gland, vessels, and how the skin cools the body',
  leaf: 'a leaf cut open and how it makes sugar: upper skin, palisade cells, spongy cells, vein, stomata with guard cells, and what goes in and out',
  'earth-layers': 'the layers of the Earth: crust, mantle, outer and inner core, how thick each is, and what moves in them',
  'earthquake-fault': 'how an earthquake starts at a fault: two blocks, strain that builds up, the sudden slip, focus and epicentre, and the waves',
  'electric-motor': 'how a simple direct-current motor turns: magnets, coil, commutator, brushes, current, and why the coil keeps turning the same way',
  'car-engine': `one cylinder of a four-stroke petrol engine: piston, connecting rod, crankshaft, valves, spark plug, and the four strokes. This one is built on somebody's free model: read ${W}/otto/README.md first and take the proportions, the outlines and the way everything moves from there, in the look of our own set (few clean points, our colours, crank and rod at the right angle at every step, valves that really sit shut and really open, gas shown inside the cylinder and in the ports). On the way between two steps the kit moves points in straight lines, while a crank pin goes round: choose steps and helper stages so that nothing leaves its place or passes through a wall, and look at the way with tools/mid.mjs. Name the model last in checked.sources, with the title '“Otto Engine Cutaway” by Jonas Blattgerste, CC BY 4.0 (shapes and movement, redrawn and simplified)' and the url https://jblattgerste.github.io/OttoEngine-3D-Animation/ , after two textbook sources that carry the facts (OpenStax physics and chemistry books on the Otto cycle, or others that open)`,
  'salt-dissolving': 'how table salt dissolves in water: the crystal of sodium and chloride ions, and how water molecules turn and pull them out',
  'water-molecules': 'why water holds together: the bent molecule, its slightly charged ends, hydrogen bonds, and what happens when it freezes',
  'sphere-volume': 'why a ball fills two thirds of the cylinder round it, and how its volume follows from that',
  'area-under-curve': 'how thin strips give the area under a curve, and what happens when they get thinner',
  pyramid: 'how a pyramid of ancient Egypt is built inside: chambers, passages, casing, and how the blocks may have been raised; what is not known is said to be not known',
  'roman-aqueduct': 'how a Roman aqueduct brings water to a city: the spring, the channel with its small fall, the bridge of arches, the tank in the city',
}
const list = (a) => a.map((f, i) => `${i + 1}. ${f}`).join('\n')
const READ = `Read ${W}/common.md, ${W}/4-stock.md, ${W}/design.md, ${W}/eli5.md, ${W}/stock-lessons.md and ${K}/NEW.md before anything else, and the how-to: node ${K}/tools/draw_scene.mjs.`
const RULES = `Change no code and no tool: they are shared, and other authors work at the same time. Scratch files go into a folder of your own under /tmp. The machine has four processors for everybody: run one drawing at a time, and nothing that takes more than two minutes.`
const JUDGED = `The five questions of a judge: 1. Is what it shows true, at every step, and on the way between the steps; look it up in two sources yourself. 2. Can the question not be answered from the page alone? 3. Does the proof show that the right answer is right? 4. Does every name point at the right thing at every step, and can it be read? 5. Would somebody who knows the thing know it again, and does nothing look like a mistake? Look at page and 3D at every step at 620 and at 300, light and dark, and near each part.`
const one = async (key) => {
  const what = ALL[key], at = `${W}/stock/${key}`
  let done = await agent(`You draw one ready-made 3D picture for lessons: ${what}. ${READ} Look at the finished ones first, ${W}/stock/{eye,ear,volcano,lungs,skin}/picture.json with their pictures in ${W}/out/stock/: yours belongs to the same set, in the same look and as rich, and it must not ask what one of those in /home/user/wt/stock/src/pictures/ asks already. Work only in ${at}/ (picture.json, SOURCES.md, small pictures). ${RULES}
Look the thing up in two good sources or more that you can really open, and look at how textbooks draw it; what neither carries is no step and no text. Ask the student something the flat page can't answer and the 3D shows. Then draw it with right proportions, the parts a textbook names, and steps that show it at work; ${W}/look/home-page-cell.jpg is what it should come near to. A picture in its own words teaches: caption, about, then, because, as for a bright five-year-old, true, short. Read each text once with 'the <name>' in the place of {id}, and put no adjective straight before {id}. Name the two sources in the file as 4-stock.md asks. Where the drawing can't do something, find another true way to show it, or leave it out and say so in simplified.
Look at your own drawing often, mend, and at the end ask yourself what the judge will ask. ${JUDGED} Before you end: tools/check.mjs, letters.mjs, spots.mjs and lines.mjs are clean. Return the report.`, { label: `draw:${key}`, phase: 'Draw', schema: REPORT, effort: 'high' })
  if (!done) return { key, verdict: 'NOT DRAWN' }
  const first = await agent(`You are the judge of a ready-made 3D picture for lessons: ${what}. File: ${at}/picture.json. You did not make it and change nothing. Read "A picture is ready when" in ${W}/4-stock.md, ${W}/stock-lessons.md and the table of tools in ${W}/common.md; make your own drawings in a folder of your own under /tmp and open each. ${RULES} ${JUDGED} Don't be kind: a student learns this from the picture. Everything in this one pass. mustFix: what fails one of the five.`, { label: `judge:${key}`, phase: 'Judge', schema: VERDICT, effort: 'xhigh' })
  if (!first || first.verdict === 'PASS') return { key, verdict: first?.verdict ?? 'NOT JUDGED', later: first?.later ?? [], done }
  done = await agent(`Mend the ready-made picture "${key}" (${what}) in ${at}/. ${READ} ${RULES} The judge found:\n${list(first.mustFix)}\nSmall things, where quick:\n${list(first.later)}\nEach at its cause; look at every step and the way between them again. Return the report.`, { label: `mend:${key}`, phase: 'Mend', schema: REPORT, effort: 'high' }) ?? done
  const again = await agent(`A quick check of a ready-made picture, ${at}/picture.json; change nothing. These faults were to be mended:\n${list(first.mustFix)}\nThe one who mended says: ${JSON.stringify(done)}\nMake the drawings yourself (tools: ${W}/common.md) in a folder of your own under /tmp and look: is each gone, did the mending break another thing? ${RULES} mustFix: only that.`, { label: `check:${key}`, phase: 'Check', schema: VERDICT, effort: 'high' })
  return { key, verdict: again?.verdict ?? 'MENDED, NOT CHECKED AGAIN', open: again?.mustFix ?? [], later: [...first.later, ...(again?.later ?? [])], done }
}
const unknown = args.filter((key) => !ALL[key])
if (unknown.length) throw new Error(`no such picture: ${unknown.join(', ')}`)
return await parallel(args.map((key) => () => one(key)))
