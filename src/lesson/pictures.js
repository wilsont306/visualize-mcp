// The ready-made pictures in 3D (src/pictures/), as the tools offer them. research_plan names those that fit the topic, a
// lesson takes one by its name ({ type: 'scene', picture: 'heart' }), and teach puts the picture itself in its place, with
// the sources it was checked against. The model never writes the drawing: it reads what the picture asks and shows.

// What a topic is about when a picture may fit it: how a word in it begins, or a few words in a row. Rather a picture too
// many than one missed: the model reads what each shows, and leaves out what doesn't fit.
export const ABOUT = {
  battery: ['battery', 'batteries', 'galvanic', 'voltaic', 'electrochem', 'redox', 'anode', 'cathode', 'electrolyt', 'salt bridge'],
  cone: ['cone', 'conical', 'volume of'],
  eye: ['eye', 'lens', 'retina', 'cornea', 'pupil', 'vision', 'ciliary', 'optic nerve'],
  geyser: ['geyser', 'hot spring', 'geotherm', 'superheat'],
  heart: ['heart', 'cardiac', 'cardio', 'atrium', 'atria', 'atrio', 'ventric', 'systol', 'diastol', 'blood circul', 'blood flow', 'circulatory', 'mitral', 'aort'],
  lock: ['lock', 'pin tumbler'],
  'plant-cell': ['plant cell', 'leaf cell', 'cell structure', 'cell biology', 'cell wall', 'cell membrane', 'parts of a cell', 'parts of the cell', 'osmo', 'vacuole', 'turgor', 'plasmolys', 'organelle', 'chloroplast'],
  'roman-bath': ['roman bath', 'roman build', 'roman engineer', 'ancient rom', 'hypocaust', 'thermae', 'underfloor'],
  speaker: ['speaker', 'loudspeaker', 'headphone', 'voice coil', 'electromagnet', 'lorentz'],
  volcano: ['volcan', 'magma', 'lava', 'erupt'],
};
const MOST = 3; // pictures named at a time

const words = (text) => ` ${text.toLowerCase().split(/[^\p{L}\p{N}]+/u).join(' ')}`;
/** How many letters to change, add or take away to make one word of another. */
function steps(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const x of a) row = b.split('').reduce((next, y, i) => [...next, Math.min(next[i] + 1, row[i + 1] + 1, row[i] + (x !== y))], [row[0] + 1]);
  return row.at(-1);
}

/** A picture's text as the student reads it after the answer: each part, {plug} in it, by its name. */
function reader({ parts }) {
  const names = new Map(parts.map((p) => [p.id, p.name]));
  return (text) => text.replace(/\{([^}]*)\}/g, (_, id) => names.get(id));
}

/** What the tools do with pictures, { heart: the picture, … }. */
export function pictureStock(pictures) {
  const all = Object.keys(pictures);
  const has = (name) => Object.hasOwn(pictures, name);
  /** The names of those that may fit a topic. */
  const fitting = (topic) => all.filter((name) => ABOUT[name]?.some((start) => words(topic).includes(` ${start}`))).slice(0, MOST);

  /** The names nearest to one that there is not: what fits it as a topic, shares a word with it, or is spelled nearly so. */
  function nearest(asked) {
    const said = words(asked.slice(0, 60)).trim();
    const shares = (name) => name.split('-').some((word) => said.split(' ').includes(word));
    return [...new Set([...fitting(said), ...all.filter((name) => shares(name) || steps(said, name.replace('-', ' ')) <= 2)])].slice(0, MOST);
  }

  /** What is wrong with a picture that a lesson names, or ''. */
  function wrong(name) {
    if (typeof name !== 'string') return 'must be the name of a ready-made picture, as research_plan gives it';
    if (has(name)) return '';
    const near = nearest(name);
    return `there is no ready-made picture ${JSON.stringify(name.slice(0, 60))}${near.length ? `. The nearest: ${near.map((n) => `"${n}"`).join(', ')}. Take one only if it shows what the step teaches; otherwise` : ', nor one near it:'} use a diagram, or a photo from find_photos`;
  }

  /** What one asks and shows, in a line. */
  function told(name) {
    const { caption, guess, stages = [] } = pictures[name];
    const read = reader(pictures[name]);
    const right = read(guess.options[guess.answer]);
    return `"${name}": ${caption} It asks: "${read(guess.q)}" Right: "${right}". ${read(guess.because)}${stages.length ? ` Its steps: ${stages.map((s) => `${s.do} (${s.then.replace(/\.$/, '')})`).join('; ')}.` : ''}`;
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

  return { fitting, wrong, told, filled };
}
