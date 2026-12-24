// The area under a curve in numbers, and where the figure lies on the page. x to the right, z towards the reader, y up; the page is y = 0.
// The curve is y = ½x²(3 − x) from 0 to 3; the area under it is 27/8. A slice is as tall as the curve at its left edge: too short while the curve climbs, too tall where it falls.
export const END = 3, EXACT = 27 / 8, FIRST = 6, THIN = 96;   // … how many slices there are at first, and in the end
export const height = (x) => x * x * (END - x) / 2;
export const slices = (n) => Array.from({ length: n }, (_, i) => ({ x: i * END / n, w: END / n, h: height(i * END / n) }));
export const sum = (n) => slices(n).reduce((s, { w, h }) => s + w * h, 0), upto = (x) => x ** 3 / 2 - x ** 4 / 8, told = (v) => (Math.round(v * 1e3) / 1e3).toFixed(3);

// What cutting a slice in two adds to it, or takes away: its right half gets the height of the curve at its own left edge.
export const gain = ({ x, w, h }) => w / 2 * (height(x + w / 2) - h);
// What the slices miss, and what they have too much
export const missed = (n) => slices(n).reduce((s, { x, w, h }) => s + Math.max(0, upto(x + w) - upto(x) - w * h), 0), over = (n) => sum(n) + missed(n) - EXACT;

/* ---- On the page ---- */
// `square`: a square of the page's grid; the graph's units are four of them. `graph`: where its corner lies, and its unit; `sums`: the same for the tray beside it, where one square is an area of 1; on a phone it is `lying` below.
const FAR = 14.6;                       // how far off the reader stands (picture.js)
const at = ({ at: [x, y, z], rise }) => { const a = rise * Math.PI / 180; return [x, y + Math.sin(a) * FAR, z + Math.cos(a) * FAR]; };
const WIDE = { square: .6, eye: { at: [.35, -.12, .37], rise: 60 }, graph: [-5.4, 2.4, 2.4], sums: [3, 2.4, 1.5], bounds: [-6.4, -3.8, 6.2, 4] };
const PHONE = { square: .425, eye: { at: [0, -.12, .1], rise: 62 }, graph: [-2.72, .32, 1.7], sums: [-2.62, 3.3, 1.55], lying: true, bounds: [-3.6, -4.4, 3.6, 4] };
export const plan = (phone) => (phone ? PHONE : WIDE);
// How high things stand. Where a slice is right the figure is level, at HIGH. Where it misses something it goes down from the curve in steps, by DOWN in all, and where there is too much it goes up, by UP.
export const HIGH = .56, WIRE = .61, AXIS = .05, DOWN = .38, UP = .36;

// Everything lies on the reader's lines of sight, so that it is seen just where the grid of the page says it is, however high it stands: a place of the page, as it is at a height.
export const lift = (L) => { const [ex, ey, ez] = at(L.eye); return (x, z, h) => { const s = (ey - h) / ey; return [ex + (x - ex) * s, ez + (z - ez) * s]; }; };
// … and a place on the graph, or in the tray, by its numbers
export const places = (L, [X, Z, U]) => { const up = lift(L); return (x, y, h = 0) => up(X + x * U, Z - y * U, h); };
// From where the reader sees a place: how steeply, and from which side. Up close he keeps looking along the same line.
export function sight(L, [x, z]) { const [ex, ey, ez] = at(L.eye), far = Math.hypot(ex - x, ez - z); return { rise: Math.atan2(ey, far) * 180 / Math.PI, turn: Math.atan2(ex - x, ez - z) }; }

/* ---- Letters ---- */
// Cut out like the rest: outlines from the page's own Newsreader (SIL Open Font License), 200 to the line. How far a letter goes, then its outlines.
const LETTERS = {
  '0': '120|60 -10 69 -11 76 -16 82 -24 86 -35 89 -48 90 -65 89 -79 88 -92 85 -102 82 -111 78 -118 73 -123 67 -126 60 -127 51 -125 44 -120 38 -113 34 -102 31 -88 30 -72 31 -57 32 -45 35 -34 38 -25 42 -19 48 -14 54 -11|60 -139 75 -137 88 -130 98 -120 106 -106 111 -89 112 -69 111 -49 106 -31 98 -17 88 -7 75 0 60 2 45 0 32 -6 22 -17 14 -30 10 -47 8 -67 10 -88 14 -105 22 -119 32 -130 45 -136',
  '1': '120|57 -12 57 -116 19 -104 16 -112 68 -138 79 -138 79 -12 107 -7 107 0 27 0 27 -7',
  '2': '120|88 -19 102 -41 109 -41 102 4 96 4 87 0 13 0 13 -7 52 -50 61 -60 67 -69 72 -76 75 -83 77 -96 75 -106 70 -114 63 -119 52 -121 38 -118 32 -114 27 -109 23 -102 19 -92 10 -94 17 -113 28 -127 42 -136 60 -139 71 -137 81 -134 88 -129 94 -121 98 -112 99 -102 98 -89 92 -77 81 -63 73 -55 64 -45 36 -19',
  '3': '120|42 -64 40 -74 52 -77 62 -81 68 -86 73 -91 76 -103 75 -111 71 -117 64 -122 55 -123 45 -122 36 -117 30 -109 25 -98 16 -100 19 -112 25 -121 31 -129 40 -134 50 -137 61 -139 71 -138 80 -135 87 -131 92 -125 94 -118 95 -110 94 -102 92 -96 87 -89 80 -84 66 -78 77 -77 86 -75 94 -70 100 -63 104 -55 105 -44 103 -32 97 -21 88 -11 76 -4 60 1 42 2 33 2 25 0 20 -2 16 -5 13 -12 16 -20 23 -23 28 -22 33 -18 39 -14 45 -10 52 -9 61 -10 69 -12 75 -17 80 -23 83 -31 84 -41 83 -50 80 -57 75 -62 68 -66 60 -67 50 -65',
  '4': '120|85 -138 85 -57 97 -57 117 -60 111 -41 85 -41 85 -11 103 -6 103 0 43 0 43 -6 63 -11 63 -41 3 -41 3 -51 66 -138|63 -57 63 -114 20 -57',
  '5': '120|40 2 31 2 23 0 18 -2 14 -5 11 -12 12 -17 14 -20 21 -23 26 -22 31 -18 37 -14 43 -11 50 -9 59 -10 67 -13 74 -17 79 -23 82 -31 83 -40 81 -52 77 -57 72 -62 64 -66 53 -69 40 -71 23 -73 40 -136 81 -136 108 -140 100 -117 47 -117 39 -92 61 -88 71 -85 80 -81 92 -72 99 -60 101 -46 100 -36 96 -27 91 -19 84 -12 75 -6 65 -1 53 1',
  '6': '120|94 -141 99 -133 85 -128 74 -123 55 -111 43 -96 37 -77 35 -62 39 -66 50 -75 61 -80 73 -81 83 -80 92 -77 99 -72 105 -64 108 -55 109 -44 108 -31 103 -20 96 -11 87 -4 75 1 62 2 47 0 35 -5 26 -14 19 -25 15 -38 13 -54 16 -76 24 -96 30 -105 39 -114 49 -121 62 -129 77 -135|35 -55 36 -42 38 -30 42 -21 47 -15 54 -10 63 -9 71 -10 77 -13 82 -17 86 -23 88 -30 89 -38 88 -51 83 -60 75 -65 64 -67 55 -66 46 -63 39 -58',
  '7': '120|32 -117 21 -95 14 -95 16 -141 21 -141 32 -136 111 -136 111 -134 61 0 38 0 94 -117',
  '8': '120|62 -139 75 -138 85 -135 93 -130 99 -123 102 -116 103 -107 101 -95 94 -86 86 -80 76 -76 80 -75 94 -68 100 -63 104 -56 107 -48 108 -38 107 -26 102 -16 95 -8 85 -3 73 1 60 2 46 1 34 -2 25 -7 17 -14 13 -23 11 -33 12 -40 14 -47 23 -58 37 -66 41 -67 31 -73 25 -78 21 -84 18 -92 17 -102 18 -112 22 -121 29 -128 38 -134 49 -137|49 -64 42 -60 37 -55 33 -49 30 -35 31 -27 34 -21 38 -16 44 -12 52 -10 60 -9 69 -10 76 -12 82 -16 86 -21 89 -26 90 -33 89 -40 86 -46 75 -54 61 -60|79 -88 84 -95 85 -105 83 -117 75 -125 69 -127 61 -128 50 -126 42 -122 37 -115 35 -107 36 -100 39 -94 50 -86 64 -81 67 -80',
  '9': '120|28 5 23 -4 48 -15 65 -28 77 -43 83 -60 85 -75 81 -71 70 -63 59 -58 48 -57 37 -58 28 -62 21 -67 15 -74 12 -84 11 -95 12 -107 17 -118 24 -127 33 -133 45 -137 59 -139 73 -137 85 -131 95 -123 101 -111 105 -98 107 -83 104 -62 96 -42 90 -34 82 -25 71 -17 59 -9 45 -2|85 -83 84 -96 82 -106 78 -115 73 -122 66 -126 57 -128 49 -127 43 -124 38 -120 34 -114 32 -107 31 -99 32 -90 34 -83 38 -78 43 -74 56 -71 65 -72 73 -75 81 -79',
  '.': '49|25 -27 31 -26 35 -23 38 -18 39 -13 38 -7 35 -2 31 1 25 2 19 1 14 -2 11 -7 10 -13 11 -18 14 -23 19 -26',
  '+': '105|46 -85 58 -85 58 -52 91 -52 91 -40 58 -40 58 -8 46 -8 46 -40 14 -40 14 -52 46 -52',
  '−': '105|14 -52 91 -52 91 -40 14 -40',
  '=': '105|14 -70 91 -70 91 -58 14 -58|14 -35 91 -35 91 -22 14 -22',
  '(': '61|28 -59 29 -39 33 -20 42 0 55 21 49 26 38 14 29 3 17 -17 11 -37 9 -59 11 -80 17 -100 29 -121 38 -132 49 -144 55 -139 42 -118 33 -98 29 -79',
  ')': '61|33 -59 32 -79 27 -98 19 -118 6 -139 12 -144 23 -132 31 -121 44 -100 50 -80 52 -59 50 -37 44 -17 31 3 23 14 12 26 6 21 19 0 27 -20 32 -39',
  '½': '163|27 0 122 -136 135 -136 40 0|143 -15 151 -26 156 -26 151 3 148 3 142 0 97 0 97 -5 117 -26 126 -36 131 -44 133 -51 132 -56 129 -60 125 -62 119 -63 113 -62 108 -59 104 -55 101 -48 95 -50 99 -62 106 -70 115 -75 125 -76 136 -75 143 -71 149 -65 150 -56 148 -46 140 -36 134 -30 126 -23 117 -15|26 -70 26 -122 8 -116 6 -122 33 -137 43 -137 43 -70 55 -66 55 -62 13 -62 13 -66',
  '²': '73|54 -77 62 -88 67 -88 62 -59 59 -59 53 -62 9 -62 9 -67 28 -87 37 -98 42 -105 44 -113 43 -117 40 -121 36 -124 30 -124 24 -123 19 -121 15 -116 12 -110 6 -112 11 -123 17 -132 26 -136 37 -138 47 -137 55 -133 60 -126 61 -118 59 -108 52 -98 45 -92 37 -85 28 -77',
  '×': '105|18 -20 44 -46 18 -72 26 -81 52 -55 78 -81 87 -72 61 -46 87 -20 78 -12 52 -38 26 -12',
  'x': '106|100 -30 93 -19 86 -10 80 -4 75 0 64 2 59 1 56 -2 54 -8 47 -35 33 -16 24 -5 16 0 7 2 1 1 -3 -1 -5 -5 -6 -10 -4 -17 0 -22 6 -23 8 -22 11 -19 14 -17 16 -16 21 -17 27 -22 35 -32 45 -44 38 -74 37 -78 36 -78 32 -77 27 -73 22 -67 17 -58 11 -59 16 -71 21 -80 27 -86 32 -90 43 -93 48 -92 52 -89 54 -83 60 -58 72 -75 81 -86 90 -92 98 -93 104 -93 108 -90 111 -86 111 -82 110 -74 105 -70 100 -68 97 -69 95 -72 92 -75 89 -76 84 -74 78 -69 70 -60 62 -49 69 -18 70 -14 72 -13 77 -14 85 -20 89 -25 95 -32',
  'y': '103|11 -53 5 -54 8 -65 12 -73 19 -85 27 -92 35 -93 40 -92 43 -88 46 -80 48 -73 50 -64 53 -51 56 -36 58 -22 60 -6 67 -19 76 -40 81 -64 83 -91 90 -93 96 -93 101 -92 102 -88 100 -74 96 -59 89 -42 80 -23 68 -2 56 15 45 28 35 38 25 45 15 49 5 51 -2 50 -7 47 -9 43 -10 37 -10 33 -7 29 0 26 2 27 6 31 11 35 16 36 20 36 26 33 38 22 45 14 42 -10 38 -32 35 -48 33 -60 31 -66 30 -70 28 -75 27 -76 22 -74 17 -66 14 -60',
};
const read = (text) => { const [go, ...loops] = text.split('|'); return { go: +go, loops: loops.map((l) => { const v = l.split(' ').map(Number), out = []; for (let i = 0; i < v.length; i += 2) out.push([v[i] / 200, v[i + 1] / 200]); return out; }) }; }, cache = {};
// The outlines of a line of text: where it starts, how large, and at which point of it that is (0: its left end, .5: its middle).
export function letters(text, x, z, size, middle = 0) {
  const all = [...text].map((c) => (c === ' ' ? { go: 44, loops: [] } : cache[c] ??= read(LETTERS[c]))); let go = x - middle * size * all.reduce((s, { go }) => s + go / 200, 0);
  return all.flatMap(({ go: w, loops }) => { const l = loops.map((loop) => loop.map(([a, b]) => [go + a * size, z + b * size])); go += w / 200 * size; return l; });
}
