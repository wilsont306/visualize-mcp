// The ready-made pictures in 3D (src/pictures/) and how a lesson gets one: research_plan names those that fit the topic, the
// lesson names one, and teach puts it in. (How pictures are drawn: scene.test.js.)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn } from '../src/learn.js';
import { ABOUT, pictureStock } from '../src/lesson/pictures.js';
import { cleanLesson, readLesson } from '../src/lesson/check.js';
import { readPictures } from '../src/pictures.js';
import { checkScene } from '../src/scene/check.js';
import { draw, print } from '../src/scene/draw.js';
import { model, present } from '../src/scene/model.js';
import { CELL, cross, frame, layout, placing, prints } from '../src/scene/names.js';
import { asSentence } from '../src/scene/sentence.js';
import { hostedStore } from '../src/store.js';

const PICTURES = await readPictures();
const NAMES = Object.keys(PICTURES);
const FORMAT = await readFile(new URL('../docs/lesson-format.md', import.meta.url), 'utf8');
const { research: BRIEF } = JSON.parse(await readFile(new URL('../docs/examples/quicksort.json', import.meta.url), 'utf8'));
const measure = (name) => ({ wide: name.length * 7.6 + 8, lines: 1 }); // about as wide as the page's font sets it

async function connect(pictures) {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>', pictures })()).connect(ours);
  const client = new Client({ name: 'learn-scene-stock-test', version: '0.0.0' });
  await client.connect(theirs);
  return client;
}
const client = await connect(PICTURES);
const without = await connect(undefined);
const call = async (name, args, on = client) => {
  const r = await on.callTool({ name, arguments: args });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
};
const save = async (brief) => (await call('save_research', brief)).data.research;
const RESEARCH = await save(BRIEF);
after(() => Promise.all([client.close(), without.close()]));

const note = { type: 'note', id: 'words', title: 'First', text: 'A few words.', sources: [1] };
const lessonWith = (picture, more = {}) => ({ topic: 'A picture', goal: 'Say what it shows.', keyPoints: ['One.', 'Two.'], blocks: [note, { type: 'scene', id: 'look', title: 'Look inside', picture, ...more }] });
const plan = async (topic, on) => (await call('research_plan', { topic, kind: 'concept' }, on)).text;
/** The names of the pictures that a plan offers. */
const offered = async (topic) => [...(await plan(topic)).matchAll(/^- "([\w-]+)": /gm)].map((m) => m[1]);

test('every ready-made picture passes the check, has the name of its file, words it is found by and a place in the format’s list', () => {
  assert.ok(NAMES.length >= 10);
  assert.deepEqual(Object.keys(ABOUT).sort(), NAMES);
  for (const [name, picture] of Object.entries(PICTURES)) {
    assert.equal(picture.id, name);
    assert.deepEqual(checkScene(picture, { stock: true }).problems, [], name);
    assert.deepEqual(cleanLesson(lessonWith(picture)), lessonWith(picture), `${name}: nothing in its texts that a reader can’t see`);
    assert.ok(FORMAT.includes(`\`${name}\``), `docs/lesson-format.md lists ${name}`);
  }
  for (const name of NAMES) assert.ok(PICTURES[name].checked?.sources.length >= 2, `${name} says what it was checked against`);
});

test('every ready-made picture is drawn at three widths and at every step, on the page and in 3D, with its names clear of each other', () => {
  for (const [name, picture] of Object.entries(PICTURES)) {
    const m = model(picture);
    for (const W of [270, 345, 620]) {
      const { v, H, names, faults } = layout(m, W, measure);
      if (!['ear', 'lungs'].includes(name) || W > 300) assert.equal(faults, 0, `${name}, ${W}px: no name’s line crosses another, or passes close to its dot`); // eight names round something small: there one passes close
      assert.equal(names.length, picture.parts.filter((p) => p.name).length, `${name}, ${W}px: a name for each part`);
      for (let stage = 0; stage <= m.count; stage++) {
        for (const drawn of [print, draw]) {
          const { who, rgba } = drawn(m.at(stage), v, { lit: stage > 0 });
          assert.equal(rgba.length, W * H * 4);
          assert.ok(who.filter(Boolean).length > (W * H) / 20, `${name}, ${W}px, step ${stage}, ${drawn.name}: something is there`);
        }
      }
    }
  }
});

/** Where the names stand and where everything is, at every step, in a picture so wide and at most so high. A long name takes two lines, as on the page. */
function placed(m, W, high) {
  const steps = placing(m, frame(m, W, (name) => (name.length > 13 && name.includes(' ') ? { wide: Math.max(...name.split(' ').map((word) => word.length)) * 7.6 + 8, lines: 2 } : measure(name)), 1, high));
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
// As a phone, a chat and a wide window show them, the last also with four answers under them, and as low as it gets there.
const SIZES = [[230, 300], [324, 216], [345, 300], [620, 300], [828, 204], [828, 224], [828, 280], [828, 304]];
let laid = null;
const heartAtEverySize = () => (laid ??= SIZES.map(([W, H]) => ({ W, H, ...placed(model(PICTURES.heart), W, H) })));

test('the names of the heart stand on the side of their part, so that the line of one ventricle does not run across the other, at every width', () => {
  for (const { W, H, names } of heartAtEverySize()) {
    const on = (side) => names.filter((l) => l.side === side).map((l) => l.id);
    for (const id of ['ra', 'rv', 'tri1']) assert.ok(on(0).includes(id), `${W} by ${H}: ${id} is on the left, and so is its name`);
    for (const id of ['la', 'lv', 'mit2']) assert.ok(on(1).includes(id), `${W} by ${H}: ${id} is on the right, and so is its name`);
  }
});

test('hardly a name of a ready-made picture has a line that runs further over other named parts than it would from the other side', () => {
  const far = [];
  for (const [name, picture] of Object.entries(PICTURES)) {
    const m = model(picture);
    const named = new Set(picture.parts.filter((p) => p.name).map((p) => p.id));
    const home = (g) => (!g || named.has(g.id) ? g?.id : home(g.home)); // what is in a part and has no name of its own is the part's
    for (const [W, H] of [[324, 216], [620, 300], [828, 280]]) {
      const { names, seen } = placed(m, W, H);
      const [{ page, pieces, W: wide }] = seen;
      const whose = pieces.map(home);
      const over = (x, y, [a, b], id) => {
        const n = Math.round(Math.abs(a - x));
        const met = Array.from({ length: n }, (_, i) => whose[page[Math.floor((y + ((b - y) * i) / n) / CELL) * wide + Math.floor((x + ((a - x) * i) / n) / CELL)] - 1]);
        return met.filter((other) => other && other !== id).length;
      };
      for (const { id, end: [x, y], tips: [tip] } of names) {
        if (!tip) continue; // not there yet
        const [here, there] = [x, W - x].map((from) => over(from, y, tip.page, id));
        if (here > there + 12) far.push(`${name}, ${W} by ${H}: ${id}, ${here}px and not ${there}px`);
      }
    }
  }
  assert.deepEqual(far.filter((f) => f.startsWith('heart')), []);
  assert.ok(far.length <= 6, far.join('; ')); // where eight names stand round something small, some have to
});

test('the word on a sign of the heart stands in the middle of it, also where an arrow comes out of the sign', () => {
  for (const { W, H, seen } of heartAtEverySize()) {
    let signs = 0;
    prints(seen).at.forEach((words, stage) => {
      const { page, pieces, W: wide } = seen[stage];
      for (const { id, text, page: at } of words) {
        const rows = [...page].flatMap((k, o) => (k && pieces[k - 1].id === id ? [Math.floor(o / wide)] : []));
        const middle = ((rows[0] + rows.at(-1) + 1) / 2) * CELL;
        assert.ok(Math.abs(at[1] - middle) <= 2, `${W} by ${H}, step ${stage}: "${text}" stands ${Math.round(at[1] - middle)}px off the middle of ${id}`);
        signs++;
      }
    });
    assert.ok(signs >= (H < 224 ? 5 : 7), `${W} by ${H}: ${signs} words`); // in the lowest, two signs are too small for a word
  }
});

test('balls of one size have their letter in one size, and no dot of a name lies on a letter, at any step, on the page or in 3D', () => {
  for (const name of ['battery', 'salt-dissolving', 'water-molecules']) {
    const m = model(PICTURES[name]);
    let compared = 0;
    for (const W of [345, 620, 860]) {
      const { seen, words, names } = layout(m, W, measure);
      const sizes = {};
      words.forEach((printed, stage) => {
        const where = `${name}, ${W}px, step ${stage}`;
        const { page, pieces } = seen[stage];
        for (const word of printed) {
          for (const side of ['page', 'solid'])
            for (const { id, tips } of names) {
              const [at, dot] = [word[side], tips[stage]?.[side]];
              if (!at || !dot || dot[4] !== undefined) continue; // there the line ends at the edge and has no dot
              assert.ok(Math.abs(dot[0] - at[0]) > at[2] * word.text.length * 0.3 || Math.abs(dot[1] - at[1]) > at[2] * 0.37, `${where}, ${side}: the dot of ${id} lies on the "${word.text}" of ${word.id}`);
            }
          const i = pieces.findIndex((g) => g.id === word.id && !g.hidden);
          if (word.page) (sizes[`${word.text} ${pieces[i].shape} ${pieces[i].w.toFixed(2)}`] ??= []).push({ id: word.id, size: word.page[2], shows: page.filter((k) => k === i + 1).length, where: `${where}: ${word.id}` });
        }
      });
      for (const kind of Object.values(sizes)) {
        if (kind.every((k) => k.id === kind[0].id)) continue;
        const most = Math.max(...kind.map((k) => k.shows));
        const whole = kind.filter((k) => k.shows >= 0.8 * most); // the others are half covered and have less room
        compared += whole.length;
        for (const { size, where } of whole) assert.equal(size, whole[0].size, `${where} and ${whole[0].where}`);
      }
    }
    assert.ok(compared > 50, `${name}: ${compared} letters`);
  }
});

test('every atom of the water keeps its letter at every step and width of a phone, also where it stands further back in 3D', () => {
  const m = model(PICTURES['water-molecules']);
  for (let W = 270; W <= 500; W += 10) {
    const { words } = layout(m, W, measure);
    for (let stage = 0; stage <= m.count; stage++)
      for (const { id, print: letter } of m.at(stage).filter((g) => g.print && !g.hidden)) {
        const word = words[stage].find((w) => w.id === id);
        assert.ok(word?.page && word.solid, `${W}px, step ${stage}: ${id} has no ${letter}`);
      }
  }
});

test('what is said under a picture is true at every step: it speaks of no moment', () => {
  for (const [name, { caption }] of Object.entries(PICTURES)) assert.doesNotMatch(caption, /\b(resting|at rest|just (after|before)|about to|now|not yet|still|before the|will)\b/i, name);
});

test('a lesson with each picture by its name builds, and the page gets the picture whole and can read it', async () => {
  for (const [name, picture] of Object.entries(PICTURES)) {
    const { refused, text, data } = await call('teach', { research: RESEARCH, lesson: lessonWith(name) });
    assert.equal(refused, false, `${name}: ${text}`);
    assert.deepEqual(data.lesson.blocks[1].picture, picture);
    const read = readLesson(data.lesson, { brief: data.brief });
    assert.deepEqual([read.problems, read.lesson?.blocks.length], [[], 2], name);
    // What the tutor has to know of it, with the names of its parts.
    assert.ok(text.includes(`- "${name}": ${picture.caption} It asks: "`), text);
    if (picture.simplified) assert.ok(text.includes(picture.simplified), `${name}: and what is drawn otherwise than it is`);
    assert.doesNotMatch(text, /\{\w+\}|undefined/, name);
    assert.match(text, /marks 1 question beside a 3D picture by itself/);
  }
  const two = lessonWith('heart');
  two.blocks.push({ type: 'scene', id: 'more', title: 'Another', picture: 'eye' });
  assert.match((await call('teach', { research: RESEARCH, lesson: two })).text, /marks 2 questions beside 3D pictures by itself/);
});

test('a word that a picture has named and explained is given: teach does not say afterwards that it comes too early', async () => {
  const words = { type: 'note', id: 'after', title: 'Then', text: 'The diaphragm rises when you breathe out. The diaphragm needs no help for that. The capillaries stay where they are. The capillaries are thin.', sources: [1] };
  const research = await save({ ...BRIEF, topic: 'Breathing', facts: [...BRIEF.facts, { text: 'The diaphragm moves. The capillaries take up oxygen.', sources: [1] }] });
  const taught = async (blocks) => (await call('teach', { research, lesson: { ...lessonWith('lungs'), topic: 'Breathing', blocks } })).text;
  const scene = lessonWith('lungs').blocks[1];
  assert.match(await taught([words]), /"diaphragm" comes before what it is/);
  assert.doesNotMatch(await taught([scene, words]), /comes before what it is/);
});

test('while the call is on its way the page counts a picture that is only named yet as a step', () => {
  const read = readLesson(lessonWith('heart'), { wrongPicture: () => '' });
  assert.deepEqual([read.problems, read.lesson.blocks.map((b) => b.title)], [[], ['First', 'Look inside']]);
  assert.equal(readLesson(lessonWith('heart')).lesson.blocks.length, 1, 'but a lesson to show needs the picture itself');
});

test('what a picture was checked against stands among the lesson’s sources, under ids that no source of the research has', async () => {
  const { data } = await call('teach', { research: RESEARCH, lesson: lessonWith('heart') });
  const [cited, look] = [data.brief.sources, data.lesson.blocks[1]];
  const { sources } = PICTURES.heart.checked;
  assert.deepEqual(look.sources.map((id) => cited.find((s) => s.id === id).url), sources.map((s) => s.url));
  assert.ok(look.sources.every((id) => BRIEF.sources.every((s) => s.id !== id)));
  assert.deepEqual(cited.map((s) => s.id), [1, ...look.sources], 'and of the research, those that the lesson cites');
  // One that the research has too is not listed twice.
  const own = await save({ ...BRIEF, sources: [...BRIEF.sources, { ...BRIEF.sources[0], id: 77, url: sources[0].url }] });
  const again = (await call('teach', { research: own, lesson: lessonWith('heart') })).data;
  assert.equal(again.lesson.blocks[1].sources[0], 77);
  assert.equal(again.brief.sources.filter((s) => s.url === sources[0].url).length, 1);
  // A lesson that cites nothing itself lists all of its research, and the picture's.
  const alone = (await call('teach', { research: RESEARCH, lesson: { ...lessonWith('heart'), blocks: [lessonWith('heart').blocks[1]] } })).data;
  assert.deepEqual(alone.brief.sources.map((s) => s.url), [...BRIEF.sources, ...sources].map((s) => s.url));
});

test('what a picture says it was checked against are pages to read, and none that nobody here could open', () => {
  for (const [name, { checked }] of Object.entries(PICTURES)) {
    for (const { url } of checked?.sources ?? []) {
      assert.doesNotMatch(url, /github\.com|githubusercontent\.com/, `${name}: a page, not the file it is made from`);
      assert.doesNotMatch(url, /usgs\.gov|nps\.gov/, `${name}: read only as a search quoted it`);
    }
  }
});

test('research_plan names the pictures that fit the topic, with what each asks and how to take it; for another topic it says that none does', async () => {
  const topics = { heart: 'How the heart pumps blood', eye: 'How our eyes focus', volcano: 'Why do volcanoes erupt?', battery: 'Batteries', cone: 'Volume of a cone', lock: 'Pick a pin tumbler lock', 'plant-cell': 'Osmosis', 'animal-cell': 'How a cell makes proteins', ear: 'How the ear hears', lungs: 'How we breathe', tooth: 'Tooth decay', 'roman-bath': 'Daily life in ancient Rome', speaker: 'How loudspeakers make sound', geyser: 'Geysers', skin: 'The human skin', leaf: 'How a leaf makes sugar', 'earth-layers': 'The layers of the Earth', 'earthquake-fault': 'How earthquakes start', 'car-engine': 'How a car engine works', 'electric-motor': 'How an electric motor works', 'salt-dissolving': 'How salt dissolves in water', 'water-molecules': 'Why ice floats' };
  assert.deepEqual(Object.keys(topics).sort(), NAMES);
  for (const [name, topic] of Object.entries(topics)) assert.deepEqual(await offered(topic), [name], topic);
  const heart = await plan(topics.heart);
  assert.match(heart, /Which valves are open while they eject blood\?" Right: "The pulmonary valve and the aortic valve"/);
  assert.match(heart, /until they answer, its parts go by letters, in the options too, then by name\./);
  assert.doesNotMatch(heart, /No ready-made/);
  assert.match(heart, /\{ "type": "scene", "id": "heart", "title": "…", "picture": "heart" \}/);
  assert.match(heart, /give its answer away nowhere before it: not in the goal, a title, a summary or a block/);
  assert.equal((await offered('Heart, eye, volcano, battery and lock')).length, 3, 'at most three');
  for (const topic of ['Quicksort', 'Baseball batters', 'How the blockchain works', 'A deadlock', 'Fractions']) {
    assert.deepEqual(await offered(topic), [], topic);
    const said = '\nNo ready-made 3D picture fits this topic.\n';
    assert.ok((await plan(topic)).includes(said), topic);
    assert.equal((await plan(topic)).replace(`${said}\n`, '\n'), await plan(topic, without), topic); // a server without pictures says nothing of them
  }
  // After the search it is named once more, beside the blocks to build with, with the time it takes.
  assert.match((await call('save_research', { ...BRIEF, topic: topics.heart })).text, /, and one question and one problem beside a ready-made 3D picture\.$/m);
  assert.match((await call('save_research', { ...BRIEF, topic: topics.heart })).text, /^- a scene with the ready-made 3D picture "heart"/m);
  assert.doesNotMatch((await call('save_research', BRIEF)).text, /3D picture/);
});

test('a picture’s words name its parts as a sentence does, wherever they stand without the drawing', () => {
  const names = new Map([['a', 'Tricuspid valve'], ['b', 'Mitral valve'], ['pin', 'Upper pin'], ['dna', 'DNA']]);
  for (const [text, said] of [
    ['The blood pushes {a} and {b} shut.', 'The blood pushes the tricuspid valve and the mitral valve shut.'],
    ['{a} and {b}', 'The tricuspid valve and the mitral valve'],
    ['It stops: {a} is shut. {b} opens.', 'It stops: the tricuspid valve is shut. The mitral valve opens.'],
    ['The third {pin} still stands, a stiff {pin}, on its {pin}.', 'The third upper pin still stands, a stiff upper pin, on its upper pin.'],
    ['On this page {a} is flat', 'On this page the tricuspid valve is flat'],
    ['Copy {dna}', 'Copy the DNA'],
  ]) assert.equal(asSentence(text, names), said);
  // So do all of them as the tools print them: no name with its capital inside a sentence, and no "the" twice.
  const { explained } = pictureStock(PICTURES);
  for (const [name, { parts, guess }] of Object.entries(PICTURES)) {
    const said = explained(name);
    assert.doesNotMatch(said, /[{}]|undefined|\b(the|a|an|its) the\b/i, name);
    const used = [guess.q, ...guess.options, guess.because].join(' ');
    for (const { id, name: part } of parts.filter((p) => used.includes(`{${p.id}}`))) assert.doesNotMatch(said, new RegExp(`[^.!?] ${part}`), `${name}: "${part}" inside a sentence`);
  }
});

test('a topic finds its picture in the words that people use, and not where they mean something else', async () => {
  const { fitting } = pictureStock(PICTURES);
  const fits = {
    'roman-bath': ['How Romans heated their baths', 'Central heating in Roman times', 'The hypocaust'],
    'plant-cell': ['Why do plants wilt', 'Plant cells'],
    'animal-cell': ['Animal cells', 'The Golgi apparatus', 'Ribosomes', 'Exocytosis', 'How proteins are made'],
    lungs: ['The human lungs', 'Gas exchange in the alveoli', 'What the diaphragm does', 'Respiratory system', 'Asthma', 'How oxygen gets into the blood'],
    tooth: ['The parts of a tooth', 'Dental cavities', 'Why teeth decay', 'What is a root canal'],
    ear: ['Hearing', 'How do we hear', 'The human ear', 'The cochlea'],
    volcano: ['Stratovolcano', 'Supervolcano', 'Lava', 'Volcanic eruptions'],
    battery: ['The Daniell cell', 'Half-cells', 'Electrolysis', 'Redox reactions'],
    eye: ['Nearsightedness', 'How we see', 'How glasses correct short sight', 'The human eye', 'Vision'],
    lock: ['How do keys work', 'Door locks', 'Lockpicking'],
    geyser: ['Old Faithful'],
    heart: ['Blood pressure', 'Arteries and veins', 'What is a heartbeat', 'The heart’s valves'],
    cone: ['Volumes of cones and cylinders', 'Volume of solids'],
    speaker: ['How do headphones work', 'How a speaker works'],
    'car-engine': ['Four-stroke engines', 'The internal combustion engine', 'What a spark plug does', 'Pistons and crankshafts', 'How engines work', 'The Otto cycle'],
    skin: ['Why do we sweat', 'The epidermis and the dermis', 'How the body keeps its temperature: thermoregulation', 'Goosebumps'],
    leaf: ['Photosynthesis', 'Stomata', 'Transpiration', 'Gas exchange in leaves', 'Gas exchange in plants', 'Photosynthesis and respiration', 'Why are leaves green'],
    'earth-layers': ['Earth’s interior', 'What is inside the Earth', 'Plate tectonics', 'Continental drift', 'Why the Earth’s core is hot'],
    'earthquake-fault': ['What is an earthquake', 'Seismic waves', 'The San Andreas Fault', 'Epicentre and hypocentre'],
    'electric-motor': ['How do motors work', 'What the split ring does', 'The motor effect', 'How electric cars work', 'The force on a current-carrying wire', 'The commutator of a motor'],
    'salt-dissolving': ['Why does table salt dissolve', 'Solubility', 'Solutes and solvents', 'Ionic bonds', 'Why is the sea salty', 'The crystal lattice of sodium chloride'],
    'water-molecules': ['Hydrogen bonds', 'States of matter', 'Why does ice float on water', 'The structure of water molecules', 'Covalent bonds', 'Surface tension', 'Solids, liquids and gases', 'What happens when water freezes'],
  };
  for (const [name, topics] of Object.entries(fits)) for (const topic of topics) assert.deepEqual(fitting(topic), [name], topic);
  for (const topic of ['Plant and animal cells', 'Eukaryotic cells', 'Organelles']) assert.deepEqual(fitting(topic), ['animal-cell', 'plant-cell'], topic);
  assert.deepEqual(fitting('The Lorentz force'), ['electric-motor', 'speaker']);
  for (const topic of ['Chemical bonds', 'Ionic and covalent bonds']) assert.deepEqual(fitting(topic), ['salt-dissolving', 'water-molecules'], topic);
  assert.deepEqual(fitting('Electric car batteries'), ['battery', 'electric-motor']);
  assert.deepEqual(fitting('What the salt bridge does'), ['battery']);
  for (const topic of ['Motorcycle maintenance', 'Motor neurons', 'The structure of a motor neuron', 'The motor cortex', 'Fine motor skills', 'Motor proteins', 'The history of General Motors', 'Outboard motors', 'The Lorentz transformation', 'The commutator of two operators', 'Salted caramel', 'Salty snacks', 'Salt Lake City', 'Gandhi and the Salt March', 'Basalt columns', 'Bath salts', 'The dissolution of the monasteries', 'Parliament is dissolved', 'Dissociative disorders', 'Waterfalls', 'How waterfalls form', 'Watercolour painting', 'The water cycle', 'Water polo', 'Ice ages', 'Ice hockey', 'How to make ice cream', 'The hydrogen bomb', 'Polar bears', 'Polar coordinates', 'The Battle of Waterloo', 'Cohesion in writing', 'Respiration in plants', 'How search engines work', 'Steam engines', 'How a jet engine works', 'Diesel engines', 'Engineering ethics', 'The skin effect in wires', 'Skin in the game', 'Leaf nodes of a tree', 'Leaf springs', 'Gold leaf', 'What happens when a country leaves the EU', 'Rare earths', 'Fault tolerance', 'Sweaters', 'Diaphragm pump', 'Alveolar consonants', 'Teeth of a gear', 'Resonant cavities', 'Enamel pins', 'Ears of corn', 'Play guitar by ear', 'Cellular respiration', 'Aerobic and anaerobic respiration', 'How gear teeth mesh', 'Ear training for musicians', 'Playing by ear', 'What happens at a court hearing', 'Speaker of the House', 'How to become a better speaker', 'John Locke', 'Database locks', 'Lockdown policies', 'Computer vision', 'Camera lenses', 'Pupils and teachers', 'Assault and battery', 'Volume of trade', 'Volume of a sphere', 'Tooth eruption', 'Lavash bread', 'Heartburn', 'The heart sutra']) assert.deepEqual(fitting(topic), [], topic);
});

test('for a topic in another language the model hears that a picture’s words are English and stay so', async () => {
  const topic = 'Pourquoi un volcan explose';
  assert.deepEqual(await offered(topic), ['volcano']);
  assert.match(await plan(topic), /Its words are English and can't be changed: take one only for a lesson in English\./);
  assert.match((await call('save_research', { ...BRIEF, topic })).text, /^- a scene with the ready-made 3D picture "volcano", .* and the lesson is in English, as its words are$/m);
  assert.match(FORMAT, /in English, and can't be changed: take one only for a lesson in English/);
});

// On the narrowest phone, of 320 pixels, a picture is about 250 wide.
test('at every width of a phone each part that is there has its letter, and no two lines cross, at any step, on the page or in 3D', () => {
  for (const [name, picture] of Object.entries(PICTURES)) {
    const m = model(picture);
    for (let W = 250; W <= 500; W += 10) {
      const { names } = layout(m, W, measure);
      for (let stage = 0; stage <= m.count; stage++)
        for (const side of ['page', 'solid']) {
          const there = new Set(m.at(stage).filter(present).map((g) => g.id));
          for (const n of names) if (there.has(n.id)) assert.ok(n.tips[stage]?.[side], `${name}, ${W}px, step ${stage}, ${side}: ${n.id} has no line`);
          const lines = names.filter((n) => n.tips[stage]?.[side]).map((n) => [n.id, n.end, n.tips[stage][side]]);
          for (const [i, [a, ...one]] of lines.entries()) for (const [b, ...other] of lines.slice(0, i)) assert.ok(!cross(...one, ...other), `${name}, ${W}px, step ${stage}, ${side}: ${a} and ${b}`);
        }
    }
  }
});

test('an unknown name is refused with the nearest ones and what to use in their place, with all else that is wrong', async () => {
  const { wrong } = pictureStock(PICTURES);
  for (const [asked, near] of [['human-heart', 'heart'], ['Heart', 'heart'], ['hart', 'heart'], ['animal-cells', 'animal-cell'], ['cardiac cycle', 'heart'], ['volcanoe', 'volcano'], ['speaker_cut', 'speaker'], ['dry-cell', 'battery']]) {
    assert.match(wrong(asked), new RegExp(`^there is no ready-made picture "${asked}"\\. The nearest: "${near}"\\. .*use a diagram, or a photo from find_photos$`), asked);
  }
  for (const asked of ['suspension-bridge', 'nose', 'constructor', '', '🫀', 'x'.repeat(10_000)]) assert.match(wrong(asked), /^there is no ready-made picture ".{0,60}", nor one near it: use a diagram, or a photo from find_photos$/u, asked.slice(0, 20));
  const { refused, text } = await call('teach', { research: RESEARCH, lesson: { ...lessonWith('hart'), goal: '' } });
  assert.ok(refused);
  assert.match(text, /^- goal: /m);
  assert.match(text, /^- blocks\[1\]\.picture: there is no ready-made picture "hart"\. The nearest: "heart"/m);
});

test('a chat gives a name and never the drawing', async () => {
  for (const [picture, on] of [[PICTURES.lock, client], ['lock', without], [undefined, client]]) {
    assert.ok((await call('teach', { research: RESEARCH, lesson: lessonWith(picture) }, on).catch(() => ({ refused: true }))).refused);
  }
  assert.match(pictureStock(PICTURES).wrong(PICTURES.lock), /^must be the name of a ready-made picture/);
});
