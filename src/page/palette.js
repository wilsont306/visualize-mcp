// The page's colours, defined once, in OKLCH. Most of the page is ink and graphite on paper; the few chromatic
// colours each stand for one physical idea and mean the same thing in every template, graph and energy bar.
// CSS gets them as custom properties (page.js writes them into the page); WebGL and canvas get sRGB.

// [lightness 0..1, chroma, hue in degrees]
export const PALETTE = {
  paper: [0.965, 0.014, 85],
  paperLight: [0.985, 0.008, 85], // the lit side of a paper-white solid
  ink: [0.26, 0.035, 262],
  graphite: [0.54, 0.012, 75], // pencil lines
  graphiteText: [0.46, 0.012, 75], // pencil-coloured text, 4.5:1 on paper
  rule: [0.86, 0.03, 235], // ruled lines and the page grid
  grid: [0.8, 0.04, 232],
  gridMajor: [0.72, 0.05, 232],
  kinetic: [0.64, 0.175, 42],
  kineticText: [0.52, 0.16, 38],
  potential: [0.56, 0.13, 248],
  potentialText: [0.47, 0.13, 252],
  velocity: [0.62, 0.12, 168],
  velocityText: [0.47, 0.1, 170],
  force: [0.55, 0.16, 345],
  forceText: [0.47, 0.15, 345],
  heat: [0.76, 0.15, 74],
  heatText: [0.53, 0.12, 66],
};

// Each idea a template can name (graph series, energy stores, arrows), the colour it is drawn in and the
// darker colour its text is written in.
export const IDEAS = {
  position: { colour: 'ink', text: 'ink' },
  momentum: { colour: 'ink', text: 'ink' },
  total: { colour: 'ink', text: 'ink' },
  velocity: { colour: 'velocity', text: 'velocityText' },
  force: { colour: 'force', text: 'forceText' },
  kinetic: { colour: 'kinetic', text: 'kineticText' },
  potential: { colour: 'potential', text: 'potentialText' },
  heat: { colour: 'heat', text: 'heatText' },
};

const percent = (v) => `${Math.round(v * 1000) / 10}%`;

// The CSS spelling, for custom properties.
export function css(name) {
  const [l, c, h] = PALETTE[name];
  return `oklch(${percent(l)} ${c} ${h})`;
}

// Gamma-encoded sRGB, each channel 0..1 and clipped to the gamut: what the shaders and the canvas draw with.
export function srgb(name) {
  const [L, C, h] = PALETTE[name];
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return linear.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  });
}

export function hex(name) {
  return `#${srgb(name).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}

const prop = (name) => `--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

// Every colour as a custom property: --paper, --ink, --kinetic-text and so on.
export function cssTokens() {
  return Object.keys(PALETTE)
    .map((name) => `${prop(name)}: ${css(name)};`)
    .join('\n  ');
}

// The rule for each idea, from IDEAS: [data-idea="kinetic"] { --idea: var(--kinetic); --idea-text: var(--kinetic-text); }
export function ideaRules() {
  return Object.entries(IDEAS)
    .map(([idea, { colour, text }]) => `[data-idea="${idea}"] { --idea: var(${prop(colour)}); --idea-text: var(${prop(text)}); }`)
    .join('\n');
}
