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

// The parts of a 3D model, by the tone the lesson gives each, the same in both looks, and the line of their edges, which
// stands out on the ground of each look; the skeleton drawn over a clip wears the accent; and the light on the model,
// from above and off the floor.
export const TONES = { ink: '#2b3448', metal: '#b9bec7', wood: '#8d613d', skin: '#e2b89a', accent: '#d9733c', paper: '#f3eee2', blue: '#3f71a4', green: '#5f9a6b' };
// The words on a part of each, 4.5:1 on its colour.
export const ON_TONES = { ink: '#ffffff', metal: '#141413', wood: '#ffffff', skin: '#141413', accent: '#141413', paper: '#141413', blue: '#ffffff', green: '#141413' };
export const EDGES = { light: '#2b3448', dark: '#dedcd1' };
export const LIGHTS = { sky: '#ffffff', floor: '#b8b0a0' };
