// How to build a good 3D model (a rig block), for research_plan's answer: the one place with room for it, as every chat reads
// teach's text at the start whether it teaches or not. It goes only with a topic a model can help. What it says of the shapes
// is what page/rig/ draws, and its example is held to the rules and the remarks by test/rigguide.test.js.
// Server only: the page does not load it.

// Topics with stiff parts that turn, slide or join, by the start of a word. They are generous: a guide too many costs a few
// thousand letters, one too few a poor model.
const MODEL = /(?<![\p{L}])(?:3d\b|machin|motor|engine|mechani|gear|cogs?\b|cogwheel|pulley|levers?\b|crank|piston|pump|turbine|generator|dynamo|alternator|transformer|solenoid|electromagnet|magnet|induction|relay|loudspeaker|speaker|valve|lock(?!e|down)|padlock|keys?\b(?! signature)|clutch|brake|gyroscop|flywheel|wheel|bicycle|bike|spring|hooke|faraday|lenz|steam|pendulum|hinge|joints?\b|screw(?!ball)|bolt|bearing|differential(?! (?:equation|calculus|geometry|privacy|operator))|cardan|universal joint|cam\b|camshaft|steering|suspension|clock|watch(?:es|mak)|escapement|robot|crane|torque|inertia|angular|centripetal|circular motion|rotation|projectile|collision|momentum|oscillat|coupled|lens|telescop|microscop|mirror|periscop|atom|molecul|chiral|stereo|isomer|enantiomer|conformation|conformer|cyclohexane|newman projection|nacl\b|sodium chloride|orbital|electric field|magnetic field|field lines|sn1|sn2|vsepr|bond|hybridi[sz]|crystal|lattice|unit cell|allotrope|diamond|graphite|benzene|methane|ethane|substitution reaction|nucleophil|walden|inversion|right.hand|left.hand|hand rule|curl rule|fleming|lorentz|cross product|vectors?\b|solar system|planet|orbit|eclipse|moon phase|phases of the moon|seasons|satellite|gimbal|balisong|butterfly knife|yo-?yo|juggl|nunchuck|baton|pen spin|rubik|cube|polyhedr|tetrahedr|solids? of revolution|rack and pinion|worm drive|syringe|scissors|pliers|drill|turntable|windmill|rotor|propeller|helicopter|hydraulic|euler angle|coulomb)/iu;
// What no model shows, or not one of stiff parts.
const NONE = /(?<![\p{L}])(?:gramma|verbs?\b|nouns?\b|tense|spelling|punctuat|vocabular|pronunciation|translat|essay|poem|poet|novel|literature|histor(?!y of (?:the )?(?:[\p{L}-]+ )?(?:engine|motor|machine|clock|lock|bicycle|wheel|telescope|microscope))|(?:french|russian|american|industrial|digital) revolution|war\b|empire|treaty|a law\b|law (?:school|firm|degree|court|enforcement)|(?:criminal|civil|contract|tort|family|case|common|constitutional|international|property|labou?r|employment|tax|company|business|public|private|islamic|roman|martial|patent|copyright) law\b|lawyer|legal|constitution|politic|econom|inflation|marketing|accounting|philosoph|ethic|religio|psycholog|sociolog|sort(?:ing)?\b|algorithm|recursion|big.o\b|database|sql\b|python|javascript|programming|probabilit|statistic|fractions?\b|percent|algebra|(?:differential|quadratic|linear|cubic|simultaneous|polynomial|chemical) equation|logarithm|knit|crochet|origami|knots?\b|bowline|dough|baking|sewing(?! machine)|singing|dance|swim|yoga|(?:machine|deep) learning|neural|(?:turing|state|virtual|support vector|boltzmann) machine|(?:search|game|storage|recommendation) engine|transformers? (?:model|architecture|attention|in (?:deep|machine|ai\b|nlp\b|language))|(?:proofs? by|mathematical|strong|structural) induction|(?:public|private|foreign|primary|rsa|ssh|api|encryption|piano|musical|major|minor)[ -]keys?\b|(?:government|corporate|treasury|municipal|junk|savings|james) bond|bond (?:price|pricing|yield|market|rating|fund|investing)|bonds? (?:and|vs\.?|or) (?:stock|share)|spring (?:boot|framework|season|break)|cognit|matrix inver|(?:inverse|inversion) of (?:a )?(?:matri|control)|chord inver|cube roots?\b|hash|olap|mutex|deadlock|mechanism design|(?:native|public) speak|speaker of the|joint (?:venture|distribution|account)|relay race|mirror neuron|crop rotation|rotation of crops|momentum (?:trading|investing)|robots\.txt|atomicity)/iu;

/** How to build a 3D model for a topic, or '' where its words tell of nothing a model shows. Who wants it all the same puts "3D model" in the topic, as teach's text says. */
export function rigGuide(topic, kind) {
  if (/\b3d model/i.test(topic)) return GUIDE;
  return kind !== 'algorithm' && MODEL.test(topic) && !NONE.test(topic) ? GUIDE : '';
}

// A crank: the wheel turns, the piston slides, and the rod follows both. The piston's way is worked out: with the pin 1 from
// the middle of the wheel and a rod of 3, it stands at cos a + √(9 - sin² a) over the wheel, which is 4, 2.83 and 2.
export const EXAMPLE = {
  type: 'rig',
  id: 'crank',
  title: 'From up and down to round',
  view: [24, 14],
  parts: [
    { id: 'board', shape: 'box', size: [6.4, 0.36, 3.6], offset: [0, -1.98, 0], tone: 'wood' },
    { id: 'post', parent: 'board', shape: 'box', size: [0.8, 6.6, 0.3], at: [0, 1.5, -0.85], tone: 'paper' },
    { id: 'wheel', parent: 'board', shape: 'wheel', size: [2.9, 2.9, 0.3], n: 5, axis: 'z', tone: 'blue' },
    { id: 'shaft', parent: 'wheel', shape: 'cylinder', size: [0.36, 1.1, 0.36], at: [0, 0, -0.4], tilt: [90, 0, 0] },
    { id: 'pin', parent: 'wheel', shape: 'cylinder', size: [0.34, 0.8, 0.34], at: [0, 1, 0.45], tilt: [90, 0, 0] },
    { id: 'piston', parent: 'board', shape: 'cylinder', size: [1.5, 1, 1.5], at: [0, 4, 0.45] },
    { id: 'rod', shape: 'cylinder', between: ['pin', 'piston'], thick: 0.32, tone: 'red' },
    { id: 'cylinder', parent: 'board', shape: 'cylinder', size: [1.7, 3.2, 1.7], at: [0, 3.15, 0.45], tone: 'glass' },
    { id: 'holder', parent: 'board', shape: 'box', size: [0.9, 0.3, 0.5], at: [0, 3.2, -0.5], tone: 'brass' },
  ],
  keyframes: [
    { t: 0, caption: 'The red rod joins the piston to a pin on the wheel.', names: { rod: '', piston: '', pin: '' } },
    { t: 2, caption: 'Hot gas pushes the piston down. The rod pushes the pin, so the wheel has to turn.', joints: { wheel: -90 }, slide: { piston: [0, -1.17, 0] }, arrows: [{ on: 'piston', way: [0, -1.4, 0], says: 'Pushed down' }] },
    { t: 4, caption: 'Now the rod stands straight, so a push down would turn nothing. The heavy wheel keeps going by itself.', joints: { wheel: -180 }, slide: { piston: [0, -2, 0] }, arrows: [{ on: 'wheel', kind: 'turn', says: 'Keeps turning' }] },
    { t: 6, caption: 'The pin lifts the piston again. Books call this wheel with its pin a crank.', joints: { wheel: -270 }, slide: { piston: [0, -1.17, 0] }, names: { wheel: 'Crank' }, arrows: [{ on: 'piston', way: [0, 1.4, 0], kind: 'move', says: 'Lifted' }] },
  ],
};

const GUIDE = `How to build a 3D model (a rig block), if one shows what the lesson is about.
It has to be understood at a glance.
- Few parts beat true ones. 8 to 25 are enough.
- What it is about takes a third of the picture and stands in the middle, with air round it. All parts have to fit in, so far ones make all small. Only a flat board and a very long wire may run out.
- "view" is [round, up], in degrees to the right and up. See what matters broad side on, what moves towards the viewer from the side, and wires slanting. A flat coil wants [20, 45], a wheel that faces z [20, 15]. What a pose names must not stand behind other parts.
- Nothing hangs in the air but atoms and planets. A machine has a board and stands.
Places. x goes right, y up, z towards the viewer. The root has no parent, all others hang from it. "at" is the place in the parent. "tilt" sets a part in, about z first, then y, then x. A turn above 0 goes anticlockwise, seen from the + end of the axis. So [0, 0, 90] points a tip that was up to -x, [0, 0, -90] to +x and [90, 0, 0] to +z. "joints" turn a part about its "axis", which is the parent's, whatever its own tilt. "slide" goes by the parent too. What hangs from a part goes with all of this, not with its "offset". "between" joins the middles of two parts and follows them, with no parent, for a bond, a rod or a spring. A wire is a tube with a "path".
Shapes. Cylinder, bolt, battery, spring, cone, arrow, bulb and beaker stand along y, with the tip, plus or head up. Ring, gear, wheel, pulley, lens and coil face z. A coil with "tilt" [-90, 0, 0] lies flat, its ends towards the viewer.
- A magnet has N at -x and S at +x, already lettered. "kind" N or S makes it one pole. The bent ones of a motor have "arc" [145, 215] and [-35, 35], a horseshoe [180, 360]. With "arc", "size" is still that of the whole ring.
- To show the inside, make the shell "glass" or give a ring an "arc" open to the front.
- For teeth of one size m a gear is m × (n + 2) wide, and two stand m × (n1 + n2) / 2 apart. The right one has "tilt" [0, 0, 180 / n2] if n2 is even, and turns -n1 / n2 times as far.
- Atoms are 2 to 2.8 apart. H is 1 wide, C, N and O 1.5, Cl and S 1.8, Br 2.1. C is dark, H white, O red, N blue, Cl green, Br brown, S yellow. Bonds are cylinders "between" them, 0.3 thick.
- A hand has its fingers at +x and its palm at +y. The thumb is at +z on a right hand, at -z on a left one. Sizes are [4.5, 1.25, 2.6] open, [4.55, 1.1, 2.55] flat, [3.05, 1.7, 1.55] fist, [4.3, 1.7, 1.55] point, [3.4, 1.95, 2.7] grip and [3.05, 1.65, 2.7] thumb, or a multiple. For the push on a wire take "right flat". Its thumb is the current, its fingers the field, its palm the push. It lies close under the wire, palm up, or close above it, palm down. A grip holds a rod up to 0.4 thick along its z, with "offset" [-0.77, -0.2, 0]. Round an upright wire "tilt" [-90, 0, 180] points the right thumb up.
Colours. Two parts to tell apart have strong tones, and the captions call them by these. Neighbours never share one. Stands are paper, wood or metal.
Poses. 3 to 6. Each teaches one new thing. The student stops at every one, with a caption or not. Let thumb, fingers and palm of a hand come one after another.
- The change is seen, not told, so no two poses look alike. What has moved leaves something at its old place, or has an arrow.
- An arrow starts on its part's surface. "way" is its direction and length, in the root's frame, whatever the part's own turn. A push is green, a move yellow, a current white, so not on a part of that tone.
- What turns gets an arrow of "kind" turn, and a bolt or pedal in another tone on its rim. "way" is then the axis, by the right hand. Without it that is the axis of the part, or of the nearest it hangs from, the way it turns next.
- "flow" 1 runs from the first point of a path to the last, from the first part of "between" to the second, up a rod, and anticlockwise round a ring or coil seen from +z. -1 runs back.
- "names" has 1 to 3 parts, "" for the part's own name. An arrow that speaks names its part too. "half" is for a bond half made, "hide" for what is not there. Both fade from pose to pose.
- Work out where parts are, so that a rod stays as long as it was. With the pin r from the wheel's middle and a rod of L, the piston stands r cos a + √(L² - r² sin² a) over it, and slides by the change of that. Set a pose every 90 degrees then.
Captions are for a child. Say what happens and why, in one to three short sentences, the course's word last, with no dashes, colons or semicolons.
A whole one, to go by and not to copy:
${JSON.stringify(EXAMPLE)}`;
