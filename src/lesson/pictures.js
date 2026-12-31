// The ready-made pictures in 3D (src/pictures/), as the tools offer them. research_plan names those that fit the topic, a
// lesson takes one by its name ({ type: 'scene', picture: 'heart' }), and teach puts the picture itself in its place, with
// the sources it was checked against. The model never writes the drawing: it reads what the picture asks and shows.

import { asSentence } from '../scene/sentence.js';

// What a topic is about when a picture may fit it: how a word in it begins, or a whole word where a space follows, or a few
// words in a row. Rather a picture too many than one missed: the model reads what each shows, and leaves out what doesn't fit.
export const ABOUT = {
  'animal-cell': ['animal cell', 'plant and animal cell', 'eukaryot', 'cell structure', 'cell biology', 'cell membrane', 'parts of a cell', 'parts of the cell', 'inside a cell', 'organelle', 'ribosom', 'endoplasmic', 'golgi', 'vesicle', 'exocyto', 'protein synthesis', 'make proteins', 'makes proteins', 'proteins are made', 'secretory pathway'],
  battery: ['battery', 'batteries', 'galvanic', 'voltaic', 'daniell cell', 'dry cell', 'half cell', 'electrochem', 'electroly', 'redox', 'anode', 'cathode', 'salt bridge'],
  'car-engine': ['car engine', 'engine of a car', 'petrol engine', 'gasoline engine', 'gas engine', 'combustion engine', 'internal combustion', 'four stroke', '4 stroke', 'otto cycle', 'otto engine', 'heat engine', 'engines work ', 'engine works ', 'engine work ', 'piston', 'crankshaft', 'spark plug', 'cars work ', 'car works ', 'car work '],
  cone: ['cone ', 'cones ', 'conical', 'volume of a cylinder', 'volume of a pyramid', 'volume of solid', 'volumes of'],
  ear: ['ear ', 'ears ', 'eardrum', 'hearing ', 'we hear ', 'cochlea', 'auditory', 'ossicle'],
  'earth-layers': ['layers of the earth', 'layers of earth', 'earth s layers', 'earths layers', 'earth layers', 'inside the earth', 'inside of the earth', 'interior of the earth', 'earth s interior', 'structure of the earth', 'earth s structure', 'center of the earth', 'centre of the earth', 'earth s core', 'earths core', 'earth s crust', 'earth s mantle', 'inner core', 'outer core', 'mantle convection', 'mantle plume', 'tectonic', 'continental drift', 'continents move', 'continents drift', 'seafloor spread', 'sea floor spread', 'subduct', 'lithosphere', 'asthenosphere', 'earth s magnet', 'geomagnet', 'geodynamo'],
  'earthquake-fault': ['earthquake', 'seismic', 'seismolog', 'seismograph', 'seismomet', 'fault line', 'geological fault', 'geologic fault', 'reverse fault', 'thrust fault', 'epicent', 'hypocent', 'elastic rebound', 'san andreas'],
  'electric-motor': ['electric motor', 'electrical motor', 'motors ', 'motor work ', 'motor works ', 'motor turns ', 'motor spins ', 'motor run ', 'motor runs ', 'simple motor', 'dc motor', 'brushed motor', 'motor effect', 'motor rule', 'electromagnetism', 'split ring', 'commutator', 'left hand rule', 'lorentz', 'magnetic force', 'force on a wire', 'force on a current', 'current carrying', 'wire in a magnetic field', 'current in a magnetic field', 'current loop'],
  eye: ['eye ', 'eyes ', 'eyeball', 'eyesight', 'lens', 'retina', 'cornea', 'pupil ', 'vision ', 'ciliary', 'optic nerve', 'nearsight', 'shortsight', 'short sight', 'farsight', 'longsight', 'long sight', 'myopi', 'how we see ', 'need glasses'],
  geyser: ['geyser', 'old faithful', 'hot spring', 'geotherm', 'superheat'],
  heart: ['heart ', 'hearts ', 'heartbeat', 'cardiac', 'cardio', 'atrium', 'atria', 'atrio', 'ventric', 'systol', 'diastol', 'blood circul', 'blood flow', 'blood pressure', 'circulatory', 'arteries', 'mitral', 'aort'],
  leaf: ['leaf ', 'leaves ', 'photosynthe', 'stoma ', 'stomata', 'guard cell', 'transpir', 'mesophyll', 'chloroplast', 'xylem', 'phloem'],
  lock: ['lock ', 'locks ', 'lockpick', 'locksmith', 'pin tumbler', 'keys work'],
  lungs: ['lung ', 'lungs ', 'breath', 'respirat', 'diaphragm', 'alveol', 'bronch', 'windpipe', 'trachea', 'gas exchange', 'inhal', 'exhal', 'asthma', 'pneumonia', 'oxygen gets into', 'oxygen get into'],
  'plant-cell': ['plant cell', 'plant and animal cell', 'eukaryot', 'leaf cell', 'cell structure', 'cell biology', 'cell wall', 'cell membrane', 'parts of a cell', 'parts of the cell', 'osmo', 'wilt', 'vacuole', 'turgor', 'plasmolys', 'organelle', 'chloroplast'],
  'roman-bath': ['roman bath', 'romans heat', 'roman build', 'roman engineer', 'roman times', 'ancient rom', 'hypocaust', 'thermae', 'underfloor'],
  'salt-dissolving': ['dissolve', 'dissolving', 'dissolution of salt', 'dissolution of ion', 'dissolution in water', 'solubil', 'soluble', 'solute', 'solvent', 'solvation', 'hydration shell', 'ion dipole', 'table salt', 'sea salt', 'salt crystal', 'salt in water', 'salt water', 'saltwater', 'sea salty', 'seawater salty', 'ocean salty', 'oceans salty', 'sodium chloride', 'sodium and chlor', 'nacl', 'electrolyte', 'aqueous solution', 'saturated solution', 'chemical bond', 'ionic compound', 'ionic bond', 'ionic and covalent', 'ionic solid', 'ionic crystal', 'crystal lattice', 'dissociation of salt', 'dissociation of ion'],
  skin: ['skin ', 'epiderm', 'dermis ', 'sweat ', 'sweats ', 'sweating ', 'perspir', 'goose bump', 'goosebump', 'integument', 'body temperature', 'thermoregulat', 'vasodilat', 'vasoconstrict'],
  speaker: ['speaker', 'loudspeaker', 'headphone', 'voice coil', 'electromagnet', 'lorentz'],
  tooth: ['tooth ', 'teeth ', 'toothache', 'dentin', 'dental ', 'enamel', 'root canal', 'caries ', 'cavities '],
  volcano: ['volcan', 'stratovolcan', 'supervolcan', 'magma', 'lava ', 'erupt'],
  'water-molecules': ['water molecule', 'molecule of water', 'molecules of water', 'h2o', 'chemical bond', 'hydrogen bond', 'covalent bond', 'polar bond', 'polar molecule', 'polar covalent', 'nonpolar', 'molecular polarity', 'polarity of mol', 'intermolecular', 'dipole dipole', 'ion dipole', 'dipole moment', 'structure of water', 'structure of ice', 'properties of water', 'polarity of water', 'density of water', 'density of ice', 'heat capacity of water', 'cohesion and adhesion', 'adhesion and cohesion', 'cohesion of water', 'surface tension', 'ice float', 'ice melts ', 'ice expands', 'ice is less dense', 'ice and water', 'ice water and steam', 'water expand', 'water freez', 'freezing water', 'water boils ', 'boiling water', 'boiling point', 'states of matter', 'states of water', 'phases of matter', 'phase change', 'solids liquids', 'solid liquid and gas'],
};
// What has one of these words and means something else.
const ELSEWHERE = ['aerobic respirat', 'alveolar conson', 'anaerobic respirat', 'assault and battery', 'camera lens', 'cell respirat', 'cellular respirat', 'commutator of matri', 'commutator of operator', 'commutator of two', 'commutator relation', 'commutator subgroup', 'commutators in group', 'commutators in quantum', 'commutators of matri', 'commutators of operator', 'computer vision', 'court hearing', 'database lock', 'diaphragm pump', 'diesel engine', 'dissolved oxygen', 'dissolving a marriage', 'dissolving parliament', 'ear of corn', 'ears of corn', 'enamel pin', 'guitar by ear', 'ear training', 'game engine', 'gear teeth', 'gear tooth', 'general motors', 'gold leaf', 'heart sutra', 'jet engine', 'leaf epiderm', 'leaf node', 'leaf spring', 'leaves of a binary', 'leaves the', 'loose leaf', 'lorentz contract', 'lorentz factor', 'lorentz invarian', 'lorentz transform', 'magnetic dipole', 'molecular motor', 'outboard motor', 'parliament is dissol', 'plant epiderm', 'play by ear', 'playing by ear', 'resonant cavit', 'rocket engine', 'rocket motor', 'respiration in plant', 'saw teeth', 'saw tooth', 'search engine', 'skin effect', 'skin in the game', 'speaker of the house', 'steam engine', 'better speaker', 'public speaker', 'teeth of a gear', 'tooth erupt', 'tooth fairy'];
// And what means another of the pictures than its words say.
const RATHER = { 'electric car': 'electric motor', 'gas exchange in lea': 'stomata', 'gas exchange in plant': 'stomata', 'photosynthesis and respirat': 'photosynthesis' };
const MOST = 3; // pictures named at a time

const words = (text) => ` ${text.toLowerCase().split(/[^\p{L}\p{N}]+/u).join(' ')} `;
/** How many letters to change, add or take away to make one word of another. */
function steps(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const x of a) row = b.split('').reduce((next, y, i) => [...next, Math.min(next[i] + 1, row[i + 1] + 1, row[i] + (x !== y))], [row[0] + 1]);
  return row.at(-1);
}

/** A picture's text as the student reads it after the answer: each part, {plug} in it, by its name. */
function reader({ parts }) {
  const names = new Map(parts.map((p) => [p.id, p.name]));
  return (text) => asSentence(text, names);
}

// The course's own words, which a step tells last: "The coat is called a hydration shell."
const CALLED = /\b(?:is|are) called (?:an? |the )?([\p{L}\p{N} -]+?)(?=[.,;:]| and )/gu;
// What a 3D model says is simplified in it, out of its file, which is too large to be read whole for that.
const SIMPLIFIED = /"simplified":\s*("(?:[^"\\]|\\.)*")/;

/**
 * What the tools do with pictures, { heart: the picture, … }. models: the 3D models some of them have, each as text, or as a
 * function that gives it, or a promise of it.
 */
export function pictureStock(pictures, models = {}) {
  const all = Object.keys(pictures);
  const known = (name) => Object.hasOwn(pictures, name);
  /** The names of those that may fit a topic. */
  function fitting(topic) {
    const meant = Object.entries(RATHER).reduce((text, [said, other]) => text.replace(` ${said}`, ` ${other} `), words(topic));
    const about = ELSEWHERE.reduce((text, other) => text.replace(` ${other}`, ' '), meant);
    return all.filter((name) => ABOUT[name]?.some((start) => about.includes(` ${start}`))).slice(0, MOST);
  }

  /** The names nearest to one that there is not: what fits it as a topic; else what shares a word with it, or is spelled nearly so. */
  function nearest(asked) {
    const said = words(asked.slice(0, 60)).trim();
    const fits = fitting(said);
    if (fits.length) return fits;
    const shares = (name) => name.split('-').some((word) => said.split(' ').includes(word));
    return all.filter((name) => shares(name) || steps(said, name.replace('-', ' ')) <= (said.length > 4 ? 2 : 1)).slice(0, MOST);
  }

  /** What is wrong with a picture that a lesson names, or ''. */
  function wrong(name) {
    if (typeof name !== 'string') return 'must be the name of a ready-made picture, as research_plan gives it';
    if (known(name)) return '';
    const near = nearest(name);
    return `there is no ready-made picture ${JSON.stringify(name.slice(0, 60))}${near.length ? `. The nearest: ${near.map((n) => `"${n}"`).join(', ')}. Take one only if it shows what the step teaches; otherwise` : ', nor one near it:'} use a diagram, or a photo from find_photos`;
  }

  /** What one asks and shows, in a line. */
  function told(name) {
    const { caption, guess, stages = [] } = pictures[name];
    const read = reader(pictures[name]);
    const right = read(guess.options[guess.answer]);
    const names = [...new Set(stages.flatMap(({ say = '' }) => [...say.matchAll(CALLED)].map(([, it]) => it)))];
    return `"${name}": ${caption} It asks: "${read(guess.q)}" Right: "${right}". ${read(guess.because)}${stages.length ? ` Its steps: ${stages.map((s) => `${s.do} (${s.then.replace(/\.$/, '')})`).join('; ')}.` : ''}${names.length ? ` It names: ${names.join(', ')}. Use the same ${names.length === 1 ? 'word' : 'words'}.` : ''}`;
  }

  /** The 3D model of a picture that has one, as text. */
  const modelText = async (name) => (typeof models[name] === 'function' ? models[name]() : models[name]);

  /** The 3D models of a lesson's pictures, for a page that has nobody to ask for them: { heart: the text, … }. */
  async function modelsOf(lesson) {
    const ids = [...new Set((lesson?.blocks ?? []).map((b) => b.picture?.id))].filter((id) => Object.hasOwn(models, id));
    return Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await modelText(id)])));
  }

  /** What is drawn otherwise than it is, in the words the page has for it: the model's own, where there is one, as it leaves out other things than the drawing. */
  async function simplifiedIn(name) {
    if (Object.hasOwn(models, name)) {
      const own = (await modelText(name).catch(() => ''))?.match(SIMPLIFIED);
      if (own) return JSON.parse(own[1]);
    }
    return pictures[name].simplified;
  }

  /** The same for the tutor, with what is drawn otherwise than it is. */
  async function explained(name) {
    const simplified = await simplifiedIn(name);
    return `${told(name)}${simplified ? ` Simplified in it: ${simplified}` : ''}`;
  }

  /** A lesson with each picture in the place of its name, and the sources of its research with those that the pictures were checked against: { lesson, sources }. */
  function filled(lesson, given) {
    const sources = [...given];
    const idOf = ({ title, url }) => {
      let source = sources.find((s) => s.url === url);
      if (!source) sources.push((source = { id: Math.max(0, ...sources.map((s) => s.id)) + 1, title, url, type: 'book', note: 'The 3D picture was checked against it.' }));
      return source.id;
    };
    const blocks = lesson.blocks.map((b) => {
      if (b.type !== 'scene') return b;
      const picture = pictures[b.picture];
      const cited = [...new Set([...(b.sources ?? []), ...(picture.checked?.sources ?? []).map(idOf)])];
      return { ...b, picture, ...(cited.length ? { sources: cited } : {}) };
    });
    return { lesson: { ...lesson, blocks }, sources };
  }

  return { has: all.length > 0, fitting, wrong, told, explained, filled, modelText, modelsOf };
}
