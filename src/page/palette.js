// The figures' colours: they are only ever a drawing's, never the page's own text, nor a result. The rest of the page
// takes its colours from Claude (docs/design/system.md, section 2).

// In a diagram and in the run, in a light look: the grey of a pencil line, and the few that each stand for one idea, the
// same one in every figure. In OKLCH: [lightness 0..1, chroma, hue in degrees]. page.js writes them into the page as
// custom properties; the dark look has its own (lesson.html, the tokens).
const PALETTE = {
  graphite: [0.54, 0.012, 75], // pencil lines
  kinetic: [0.64, 0.175, 42],
  kineticText: [0.52, 0.16, 38], // a lit label, 4.5:1 on a card
  potential: [0.56, 0.13, 248],
  velocity: [0.62, 0.12, 168],
  force: [0.55, 0.16, 345],
};

const percent = (v) => `${Math.round(v * 1000) / 10}%`;

// Every colour as a custom property: --graphite, --kinetic-text and so on.
export function cssTokens() {
  return Object.entries(PALETTE)
    .map(([name, [l, c, h]]) => `--${name.replace(/[A-Z]/g, (up) => `-${up.toLowerCase()}`)}: oklch(${percent(l)} ${c} ${h});`)
    .join('\n  ');
}

// ---- The 3D models (rigview.js and rig/) ----

// The parts of a 3D model, by the tone the lesson gives each. They are the same in both looks: a thing keeps its colour, and the
// paper and the line round it change. The skeleton drawn over a clip wears the accent.
export const TONES = {
  ink: '#3b4763',
  metal: '#ccd4e0',
  wood: '#c48a55',
  skin: '#f0c3a2',
  accent: '#e8703f',
  paper: '#f6ecd4',
  blue: '#5180df',
  green: '#3d9c7a',
  red: '#e4695a',
  yellow: '#f6c945',
  violet: '#a596ea',
  copper: '#dd8d55',
  brass: '#e8b956',
  glass: '#cfe3f5',
};
// What a builder of parts asks for by what it is, not by a tone of the lesson (rig/parts.js).
export const ROLES = {
  north: '#e4695a',
  south: '#5f8ce8',
  cell: '#2f3a55',
  cellPlus: '#dd8d55',
  push: '#4fae8a',
  move: '#f6c945',
  current: '#fdfdfb',
  nail: '#fbe3d6',
  cuff: '#38435f',
};
// The balls of a molecule, by the sign of the element, as models of plastic have them; "other" for the rest.
export const ATOMS = {
  H: '#fbfbf9',
  C: '#46516d',
  N: '#5f8ce8',
  O: '#e8604f',
  F: '#8fd0a4',
  Cl: '#4fae8a',
  Br: '#b0683c',
  I: '#8a74d6',
  S: '#f6c945',
  P: '#e8904a',
  Na: '#a596ea',
  K: '#8f6fd0',
  Mg: '#5fa070',
  Ca: '#84915f',
  Fe: '#c9784a',
  Cu: '#dd8d55',
  Si: '#d9c3a0',
  Zn: '#7f8fb8',
  He: '#bfe3ea',
  Ne: '#e79ab0',
  Ar: '#7cc4d4',
  Li: '#b77fd6',
  B: '#f0b69a',
  Al: '#b9c0cc',
  Mn: '#9a7ac4',
  Ni: '#6fae7c',
  Ag: '#ccd4e0',
  Au: '#e8b956',
  Pb: '#59627a',
  other: '#8d9bbb',
};
// Letters printed on a part: ink on a pale one, white on a dark one.
export const PRINT = { dark: '#1d2433', pale: '#ffffff' };
// The sheet a model stands on, in each look: the line round each part, the squares of the paper, the shadow on it, the light from
// above and off the paper, the sun, and the light from behind that parts a thing from its ground. How strong each is stands beside
// its colour. The paper itself is a token (--ds-paper).
export const SHEETS = {
  light: { line: '#1d2433', rule: '#c9d8f1', rules: 0.9, shade: '#24345e', shadow: 0.2, sky: '#ffffff', bounce: '#cfd3e4', fill: 1.15, sun: '#fff8ee', strong: 2.3, rim: '#dbe6ff', back: 0.7, shine: 1 },
  dark: { line: '#c3c8d6', rule: '#4a5268', rules: 0.62, shade: '#000000', shadow: 0.5, sky: '#e9edf8', bounce: '#6d7488', fill: 0.85, sun: '#fff3e2', strong: 1.9, rim: '#b9ccff', back: 1.3, shine: 0.75 },
};
// What shines in the metal: a pale room with a window over it, one at its left and a warm one behind who looks. [colour, how bright].
export const ROOM = { walls: ['#c9d2e4', 0.75], floor: ['#8b8f9c', 0.6], above: ['#ffffff', 6], left: ['#ffffff', 3.2], warm: ['#fff3df', 2.2] };
// The words on a part of each.
export const ON_TONES = { ink: '#ffffff', metal: '#141413', wood: '#ffffff', skin: '#141413', accent: '#141413', paper: '#141413', blue: '#ffffff', green: '#141413' };
// A shade under a white one on wood and blue: a face turned up to the light is too bright for white there (3:1), and with this
// it is 4.5:1 on any.
export const SHADED = ['wood', 'blue'];
export const SHADE = 'rgb(20 20 19 / 0.32)';
export const EDGES = { light: '#2b3448', dark: '#dedcd1' };
export const LIGHTS = { sky: '#ffffff', floor: '#b8b0a0' };
