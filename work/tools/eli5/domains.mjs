// Plain texts on many topics (written without looking at the check), and the same in a textbook's words: how many of each
// the remark names. Each topic: [topic, research, plain texts, textbook texts].
const W = process.env.TREE ?? '/home/user/work/wt/eli5';
const { hardSentences } = await import(`${W}/src/lesson/plain.js`);
export const TOPICS = [
  ['Play a C chord on the guitar', 'A chord is three or more notes played together. Press the string just behind the fret. Muted strings come from fingers touching neighbour strings. The C chord uses the first three fingers; the low E string is not strummed.', [
    'Hum one note. Now have two friends hum along with two others that fit. Three notes at once sound full, like a small choir. Musicians call this a chord.',
    'The thin metal bars across the neck are frets. Press the string right behind a bar, not on it. The bar does the holding, so your finger needs less strength.',
    'If a string goes “thud”, a finger next door is leaning on it. Stand your fingers up on their tips, like legs of a spider.',
    'Strum down slowly, one string after the other. Listen for the one that does not ring. Then mend that finger only.',
  ], [
    'The execution of the C major chord requires the simultaneous depression of the strings at the first, second and third frets, which results in the production of a major triad.',
    'Muting occurs when the flexion of the distal phalanges is insufficient. The attenuation of the vibration of the string is undesirable. The phalanges are the bones of the finger.',
  ]],
  ['How compound interest grows', 'Compound interest is interest paid on the principal and on earlier interest. The rule of 72 estimates the doubling time. At 6% money doubles in about 12 years. Inflation lowers what money buys.', [
    'Roll a small snowball down a hill. It picks up snow as it goes. The bigger it gets, the more snow it picks up on each turn. Money in the bank can grow the same way.',
    'You put in 100 dollars. After a year the bank adds 6. Next year it pays you for 106, so it adds a little more than 6. Banks call the extra money interest.',
    'Interest on the old interest is what makes the snowball. The word for it is compound interest.',
    'How long until it doubles? Divide 72 by the number in front of the percent sign. At 6 percent that gives 12 years. It is a rough rule, and it works best for small numbers.',
  ], [
    'Compound interest is calculated on the initial principal, which also includes all of the accumulated interest of previous periods of a deposit or loan, whereas simple interest is calculated only on the principal.',
    'The accumulation of interest on the principal leads to exponential growth of the principal.',
  ]],
  ['Why leaves are green', 'Chlorophyll absorbs red and blue light and reflects green. Photosynthesis uses light, water and carbon dioxide to make sugar and oxygen. Chloroplasts hold the chlorophyll.', [
    'A leaf is a small kitchen. It cooks sugar for the plant, and sunlight is the fire on the stove.',
    'The cooking needs two things: water from the roots, and air that comes in through tiny holes in the leaf.',
    'Sunlight looks white, but all the colours of a rainbow are mixed in it. The leaf eats the red and the blue. It throws the green back, and that is the part that reaches your eye.',
    'The green stuff that catches the light has a name: chlorophyll. The cooking is called photosynthesis.',
    'In autumn the tree takes its chlorophyll apart and stores it. Then the yellow that was there all along shows.',
  ], [
    'Chlorophyll exhibits strong absorption of photons in the red and blue regions of the visible spectrum, while the reflection of green wavelengths gives leaves their colour.',
    'The synthesis of glucose occurs in the stroma of the chloroplasts. The chloroplasts contain chlorophyll and are bounded by a double membrane.',
  ]],
  ['Tu or vous in French', 'Tu is used with family, friends and children; vous with strangers, elders and groups. Vous takes the plural verb form. Switching to tu is called tutoyer.', [
    'You talk one way to your best friend and another way to the king. French has a word for each.',
    'To a friend, a child or your dog you say *tu*. To a teacher, a shopkeeper or anyone new you say *vous*.',
    'Two people or more are always *vous*, even when all of them are friends. It works like “you all”.',
    'Not sure? Take *vous*. Nobody is hurt by too much politeness, and they will tell you when to change.',
  ], [
    'The selection of the pronoun depends on the degree of formality of the relationship between the interlocutors, with the tutoiement being reserved for intimate acquaintances and the vouvoiement signalling deference.',
  ]],
  ['Bake a sourdough loaf', 'A starter is flour and water with wild yeast and bacteria. Yeast makes gas that raises the dough. Gluten holds the gas. Proofing takes 4 to 12 hours depending on temperature.', [
    'Flour is full of sleeping yeast, tiny living things too small to see. Water wakes them up, and they start to eat.',
    'When they eat, they breathe out gas, the same gas that makes the bubbles in lemonade. The dough holds the bubbles in, so it swells like a balloon.',
    'What holds the bubbles is a stretchy net inside the dough. Bakers call it gluten. Folding the dough makes the net stronger.',
    'Warm yeast eats fast and cold yeast eats slowly. So the wait can be 4 hours in a hot kitchen and 12 in a cold one. Bakers call the wait proofing.',
    'Press a finger in. If the dent comes back slowly, the loaf is ready for the oven.',
  ], [
    'Fermentation results in the production of carbon dioxide by the yeast, and the retention of the gas by the gluten network causes the expansion of the dough.',
  ]],
  ['Fork two pieces in chess', 'A fork is one piece attacking two at once. The knight forks best because it jumps. A fork works when both targets are worth more or undefended.', [
    'One dog runs at two sheep. The shepherd can save only one of them. That is the whole trick.',
    'In chess your knight can be the dog. Put it where it can jump to the king and to the queen. The king has to move, and then you take the queen. Players call this a fork.',
    'It only pays if the piece you win is worth more than what you may lose. So look first: can anything take your knight there?',
  ], [
    'The execution of a fork entails the simultaneous attack of two enemy pieces by a single unit, thereby exploiting the opponent’s inability to parry both threats with one tempo.',
  ]],
  ['What a vaccine does', 'Vaccines show the immune system a harmless piece of a germ. White blood cells make antibodies and memory cells. A second dose strengthens the memory. Common side effects are a sore arm and tiredness.', [
    'A guard dog barks at a burglar only if it knows he is one. Show it his old hat once, and next time it barks at the first sniff.',
    'Your body has guards too: white cells in your blood. A vaccine shows them a harmless piece of the germ. That piece is the hat.',
    'The guards then build tools that fit this one germ and stick to it. These tools are called antibodies. Some guards remember for years how to make them.',
    'A sore arm the next day means the guards are at work. It goes away by itself in a day or two.',
  ], [
    'The administration of the vaccine leads to the activation of B lymphocytes and the secretion of antibodies. Lymphocytes with memory persist and antibodies wane.',
  ]],
  ['Git branches', 'A branch is a movable name for a commit. Commits store a snapshot and their parent. Merging joins two histories. A conflict happens when both changed the same lines.', [
    'You write a story, and you want to try another ending. So you photocopy it and write on the copy. The first one stays as it was.',
    'Git keeps a photo of all your files each time you ask it to. Each photo is a commit, and it knows which photo came before it.',
    'A branch is only a sticky note on one of the photos. Take a new photo, and the note moves along to it.',
    'To bring the two endings together, git lays them side by side and takes what changed in each. That is a merge.',
    'If both changed the same line, git cannot know which one you like. It stops and asks you. This is called a conflict, and nothing is lost.',
  ], [
    'Branches are lightweight movable pointers to commits, and the creation of a branch results in the instantiation of a new reference, whereas the merge of divergent branches necessitates the reconciliation of conflicting modifications.',
  ]],
  ['Why the ground shakes', 'Earth’s crust is broken into plates that move a few centimetres a year. Plates stick at faults and slip suddenly. The point where the slip starts is the focus; above it lies the epicentre. The San Andreas fault moves about 4 cm a year.', [
    'Press your two palms together hard and try to slide one up. Nothing moves, nothing moves, and then they jump. The ground does this too.',
    'The hard shell of the Earth is cracked like an old plate. The pieces drift, about as fast as your fingernails grow.',
    'At the cracks the pieces catch on each other. They bend a little more each year, until the rock lets go with a jerk. You feel the jerk as an earthquake.',
    'A crack where pieces slide past each other is a fault. The spot on the map right above the first slip is the epicentre.',
  ], [
    'Tectonic plates undergo displacement along faults, and the release of the accumulated elastic strain energy leads to the propagation of seismic waves from the hypocentre. Seismic hazards depend on the faults and plates.',
  ]],
  ['How an electric motor turns', 'A current in a magnetic field feels a force. The commutator swaps the current each half turn. The coil turns on an axle. The brushes touch the commutator.', [
    'Hold two magnets close. One pushes the other away without touching it. A motor is made of that push.',
    'A wire turns into a magnet while electricity runs through it. So the magnet beside it pushes the wire. One side of the loop is pushed up and the other is pushed down, and the loop turns.',
    'After half a turn the push would turn it back. So the electricity has to swap sides just then.',
    'A ring cut in two does the swapping. It turns with the loop, and two springs with carbon tips slide on it. Books call the ring a commutator and the tips brushes.',
  ], [
    'A force acts on the conductor owing to the interaction of the current with the magnetic field, and the rotation of the coil is maintained by the commutator, which carries out the inversion of the current every half revolution.',
  ]],
  ['Knit a row', 'The knit stitch pulls a loop through a loop. Cast on puts the first loops on the needle. Dropped stitches unravel downward. Tension decides the size of the fabric.', [
    'Knitting is pulling a loop of yarn through another loop, again and again. Each new loop holds the one before it, like children holding hands.',
    'Push the right needle into the first loop from left to right. Wrap the yarn round the tip once. Pull that yarn back through, and let the old loop slide off.',
    'If a loop slips off, the ones under it open like a ladder. Catch it with a spare needle before you go on.',
    'Pull the yarn as firmly as you hold an egg. Too tight, and the needle will not go in. Too loose, and the cloth gets holes.',
  ], [
    'The formation of the stitch takes place by insertion of the needle into the loop of the preceding course and the extraction of a new loop.',
  ]],
  ['Why the moon has phases', 'The sun always lights half of the moon. The moon goes round Earth in about 29.5 days. Phases are not Earth’s shadow. A waxing moon grows.', [
    'Hold up a ball beside a lamp in a dark room. Half of the ball is bright, always the half that faces the lamp. Now walk round it. The ball does not change, but you see more or less of the bright half.',
    'The moon is that ball and the sun is the lamp. The moon walks round us in about a month.',
    'When it stands between us and the sun, its dark side faces us. That is the new moon. Two weeks later the whole bright half faces us: the full moon.',
    'Many people think our shadow makes the shape. It does not. Our shadow only reaches the moon in an eclipse, and that is rare.',
  ], [
    'The lunar phases result from the variation of the angle of illumination as the moon undergoes revolution about the Earth over the course of one synodic month.',
  ]],
  ['Weighing up a loan', 'APR includes fees. A longer term lowers the payment and raises the total. A fixed rate stays the same. Missing payments hurts the credit score.', [
    'Borrowing money is like renting a bike. You give it back, and you pay for the time you had it.',
    'Two shops ask different prices for the same bike. One hides a fee for the bell. So compare the price with everything in it. For loans that number is called the APR.',
    'Pay back a little each month, and each payment is easy. But you rent for longer, so you pay more in the end.',
  ], [
    'The utilisation of a longer amortisation period results in a reduction in the monthly payment but an increase in the aggregate interest expenditure over the life of the instrument.',
  ]],
];
const lesson = (topic, texts) => ({
  topic,
  goal: 'Do it.',
  blocks: [
    ...texts.slice(0, 2).map((text, i) => ({ type: 'note', id: `n${i}`, title: 'A', text, sources: [1] })),
    ...(texts.length > 2 ? [{ type: 'steps', id: 's', title: 'B', items: texts.slice(2).map((text) => ({ text })), sources: [1] }] : []),
  ],
});
let plainNamed = 0, plainAll = 0, bookNamed = 0, bookAll = 0;
for (const [topic, research, plain, book] of TOPICS) {
  const brief = { summary: research, facts: [{ text: research }, { text: book.join(' ') }] };
  const a = hardSentences(lesson(topic, plain), brief);
  const b = hardSentences(lesson(topic, book), brief);
  plainAll += plain.length; bookAll += book.length; plainNamed += a.length; bookNamed += new Set(b.map((x) => x.where)).size;
  console.log(`${topic}: plain ${a.length}, textbook ${b.length} of ${book.length}`);
  for (const h of a) console.log(`   FALSE? ${h.sentence}\n       ${h.why.join('; ')}`);
  if (process.env.ALL) for (const h of b) console.log(`   hard: ${h.sentence}\n       ${h.why.join('; ')}`);
}
console.log(`plain texts named: ${plainNamed} in ${plainAll}; textbook texts named: ${bookNamed} of ${bookAll}`);
