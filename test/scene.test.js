// The pictures in 3D (src/scene/): the six in docs/examples/scenes are laid out and drawn as a lesson does it, without a
// page, and what a student would see is read from the dots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { checkLesson, readLesson } from '../src/lesson/check.js';
import { checkScene } from '../src/scene/check.js';
import { draw, drawing, print, printing } from '../src/scene/draw.js';
import { INK, LOOKS, NOW, TONES } from '../src/scene/look.js';
import { model } from '../src/scene/model.js';
import { frame, layout, placing } from '../src/scene/names.js';
import { solids } from '../src/scene/solid.js';
import { scaled } from '../src/scene/view.js';

const EXAMPLES = new URL('../docs/examples/scenes/', import.meta.url);
const files = (await readdir(EXAMPLES)).filter((file) => file.endsWith('.json'));
const PICTURES = await Promise.all(files.map(async (file) => [file.replace('.json', ''), JSON.parse(await readFile(new URL(file, EXAMPLES), 'utf8'))]));
const WIDTHS = [230, 345, 620];
const measure = (name) => ({ wide: name.length * 7.6 + 8, lines: 1 }); // about as wide as the page's font sets it

/** Every moment of a picture: its start, and each stage with the way to it half gone. */
const moments = (m) => Array.from({ length: m.count + 1 }, (_, stage) => (stage ? [0.5, 1] : [1]).map((t) => ({ stage, t, pieces: m.at(stage, t) }))).flat();

test('the six pictures are drawn at every width and moment, and each name points at its own part, on the page and in 3D', () => {
  assert.equal(PICTURES.length, 6);
  for (const [name, picture] of PICTURES) {
    const m = model(picture);
    for (const W of WIDTHS) {
      const { v, H, names, faults } = layout(m, W, measure);
      assert.equal(faults, 0, `${name}, ${W}px: no name’s line crosses another`);
      for (const { stage, t, pieces } of moments(m)) {
        const how = { lit: stage > 0, quick: t < 1 };
        const drawn = { page: print(pieces, v, how), solid: draw(pieces, v, how) };
        for (const [side, { who, rgba }] of Object.entries(drawn)) {
          const what = `${name}, ${W}px, stage ${stage}, ${t}, ${side}`;
          assert.equal(rgba.length, W * H * 4, what);
          assert.ok(who.some(Boolean), `${what}: something is there`);
          if (t < 1) continue;
          for (const { id, tips } of names) {
            const tip = tips[stage]?.[side];
            const part = pieces.find((piece) => piece.id === id && !piece.hidden);
            assert.equal(Boolean(tip), Boolean(part), `${what}: ${id} has a name while it is there`);
            if (!tip || part.shape === 'arrow') continue;
            // Under the dot at the end of its line, 5 pixels wide, is the part, or what fills it. (Between the windings of a
            // spring there is what is behind it.)
            const under = [-2, -1, 0, 1, 2].flatMap((b) => [-2, -1, 0, 1, 2].map((a) => pieces[who[Math.floor(tip[1] + b) * W + Math.floor(tip[0] + a)] - 1]));
            assert.ok(under.some((piece) => piece?.id === id || piece?.home?.id === id), `${what}: the name of ${id} points at ${under[12]?.id}`);
          }
        }
      }
    }
  }
});

test('the flat page is the cut: the points of a cut face, and the front edges of the walls behind it, lie on the same dot on the page and in 3D', () => {
  const near = ([a, b], [c, d]) => Math.hypot(a - c, b - d) < 0.01;
  /** How far a point is from an outline. */
  const from = ([x, y], loops) =>
    Math.min(
      ...loops.map((loop) =>
        loop.reduce((least, [ax, ay], i) => {
          const [bx, by] = loop[(i + 1) % loop.length];
          const [dx, dy] = [bx - ax, by - ay];
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          return Math.min(least, Math.hypot(ax + dx * t - x, ay + dy * t - y));
        }, Infinity),
      ),
    );
  let [points, edges] = [0, 0];
  for (const [name, picture] of PICTURES) {
    const m = model(picture);
    const { v } = frame(m, Math.max(...WIDTHS), measure);
    const [ex, ey, D] = v.eye;
    // Where the eye sees a place in space, in pixels: how the drawing in 3D puts it.
    const seen = (x, y, z) => [(ex + ((x - ex) * D) / (D - z) - v.x0) * v.s, (v.y1 - ey - ((y - ey) * D) / (D - z)) * v.s];
    for (const { pieces } of moments(m)) {
      const { faces, pos, who, count } = solids(pieces, () => 12);
      for (const { g, z } of faces.filter((face) => face.page))
        for (const [x, y] of g.loops.flat()) {
          points += 1;
          assert.ok(near(seen(x, y, z), v.px(x, y)), `${name}: a point of ${g.id}`);
        }
      for (let i = 0; i < count * 4; i++) {
        const [x, y, z] = pos.subarray(i * 3, i * 3 + 3);
        const piece = pieces[who[Math.floor(i / 4)] - 1];
        if (Math.abs(z) > 1e-6 || !['back', 'stand', 'lie'].includes(piece.way)) continue;
        edges += 1;
        assert.ok(from([x, y], piece.loops) * v.s < 0.01, `${name}: a wall of ${piece.id} starts ${from([x, y], piece.loops) * v.s} pixels off its outline`);
      }
    }
  }
  assert.ok(points > 1000 && edges > 1000, `${points} points and ${edges} edges were looked at`);
});

test('every kind of shape can be in every other, cut open, in rows, hidden and on its way: what passes the check is drawn', () => {
  const guess = { q: 'What is in {a}?', options: ['Water', 'Air'], answer: 0, because: 'It is full of water.' };
  const outer = {
    box: { shape: 'box', at: [0, 0], size: [12, 8] },
    oval: { shape: 'oval', at: [0, 0], size: [12, 8] },
    path: { shape: 'path', points: [[-6, -4], [6, -4], [6, 4], [-6, 4]] },
    pipe: { shape: 'pipe', points: [[-6, 0], [6, 0]], wide: 6 },
  };
  const inner = {
    box: { shape: 'box', at: [0, 0], size: [6, 3] },
    oval: { shape: 'oval', at: [0, 0], size: [6, 3] },
    path: { shape: 'path', points: [[-3, -1.5], [3, -1.5], [3, 1.5], [-3, 1.5]] },
    pipe: { shape: 'pipe', points: [[-3, 1], [0, -1], [3, 1]], wide: 1 },
  };
  const ways = { plain: {}, standing: { round: 'standing' }, lying: { round: 'lying' }, deep: { deep: 2 }, row: { row: { n: 2, step: 0.5, rows: 2 } } };
  // What is in the inner one, and what a stage changes of it.
  const things = {
    none: [],
    fill: [{ shape: 'fill', level: 0.5 }, { level: 0.9 }],
    full: [{ shape: 'fill', level: 1 }, { level: 0.2 }],
    box: [{ shape: 'box', size: [1, 1] }, { at: [0.8, 0.2] }],
    oval: [{ shape: 'oval', size: [1, 1] }, { at: [0.8, 0.2] }],
    pipe: [{ shape: 'pipe', points: [[-1, 0], [1, 0]], wide: 0.4 }, { points: [[-0.8, 0.1], [1.2, 0.1]] }],
    spring: [{ shape: 'spring', size: [1, 1.4] }, { at: [0.8, 0.2] }],
  };
  const SIDES = ['left', 'right', 'above', 'below', true];
  const all = [];
  for (const o of Object.keys(outer)) for (const oh of Object.keys(ways)) for (const i of Object.keys(inner)) for (const ih of Object.keys(ways)) for (const empty of [true, false]) for (const k of Object.keys(things)) for (const stage of ['none', 'moves', 'comes']) all.push([o, oh, i, ih, empty, k, stage]);
  let drawn = 0;
  for (const [n, [o, oh, i, ih, empty, k, stage]] of all.entries()) {
    const [thing, change] = things[k];
    // One in eight of them, evenly spread: all of them take a minute and a half.
    if ((n * 5) % 8 !== 3 || oh === 'row' || (stage !== 'none' && !thing) || (!empty && thing?.shape === 'fill')) continue;
    const parts = [{ id: 'a', name: 'Outer', tone: 'cream', ...outer[o], ...ways[oh] }, { id: 'b', name: 'Inner', in: 'a', tone: 'red', ...(empty && { empty }), ...inner[i], ...ways[ih] }];
    if (thing) parts.push({ id: 'c', name: 'Thing', in: 'b', tone: 'blue', ...thing, ...(stage === 'comes' && { hide: SIDES[n % 5] }) });
    const stages = { none: undefined, moves: [{ do: 'Go', then: 'It moves', change: { c: change } }], comes: [{ do: 'Go', then: 'It comes', show: 'c' }] }[stage];
    const picture = { v: 1, id: 'x', caption: 'Something cut open.', guess: stages ? { ...guess, after: 1 } : guess, parts, ...(stages && { stages }) };
    const what = JSON.stringify([o, oh, i, ih, empty, k, stage]);
    assert.doesNotThrow(() => {
      const { problems, m } = checkScene(picture);
      if (problems.length) return;
      const v = scaled(layout(m, n % 9 ? 230 : 570, measure).v, 1 / 2);
      for (const { stage: at, pieces } of moments(m)) {
        draw(pieces, v, { quick: true, lit: at > 0 });
        print(pieces, v, { lit: at > 0 });
      }
      drawn += 1;
    }, what);
  }
  assert.ok(drawn > 200, `${drawn} pictures were drawn`);
});

test('a drawing never holds the page up: it pauses at least every 60 milliseconds', () => {
  /** The longest a piece of work takes without a pause, in milliseconds. */
  const longest = (work) => {
    let most = 0;
    for (;;) {
      const [from, cpu] = [performance.now(), process.cpuUsage()];
      const { done } = work.next();
      const { user, system } = process.cpuUsage(cpu);
      most = Math.max(most, Math.min(performance.now() - from, (user + system) / 1000)); // not what other programs took
      if (done) return most;
    }
  };
  const middle = (work) => [1, 2, 3].map(() => longest(work())).sort((a, b) => a - b)[1];
  for (const [name, picture] of PICTURES) {
    const m = model(picture);
    const v = scaled(layout(m, 620, measure).v, 2);
    const last = m.at(m.count);
    const works = { 'the names': () => placing(m, frame(m, 620, measure)), 'the page': () => printing(last, v), '3D': () => drawing(last, v, { lit: true }) };
    for (const [what, work] of Object.entries(works)) {
      const most = middle(work);
      assert.ok(most < 60, `${name}, ${what}: ${Math.round(most)} ms without a pause`);
    }
  }
});

test('eight names of two lines all find a place, clear of each other, at every width and text size', () => {
  const box = (id, at, size, name) => ({ id, name, shape: 'box', at, size });
  for (const high of [1, 4, 8, 16]) {
    const lids = Array.from({ length: 7 }, (_, i) => box(`lid${i}`, [i * 2 - 7, high + 0.5], [1, 1], `Round lid ${i}`));
    const m = model({ id: 'tank', caption: 'A tank with seven lids.', guess: { q: 'q', options: ['a', 'b'], answer: 0, because: 'b' }, parts: [box('tank', [0, high / 2], [16, high], 'Stone tank'), ...lids] });
    for (const text of [1, 1.25, 1.5, 2, 3])
      for (const W of [230, 322, 480, 560, 620, 717, 900]) {
        const { names, small, H } = layout(m, W, () => ({ wide: 6 * 7.6 * text + 8, lines: 2 }), text);
        const what = `${W}px, text ${text}, a tank ${high} high`;
        assert.equal(names.length, 8, `${what}: every name has a place`);
        for (const side of [0, 1]) {
          const column = names.filter((name) => name.side === side).map((name) => name.end[1]).sort((a, b) => a - b);
          // A name takes two lines; where only letters stand, each has its ring.
          const tall = small ? 24 : 34 * text;
          column.forEach((y, i) => assert.ok(y >= tall / 2 - 1 && y <= H - tall / 2 && (!i || y - column[i - 1] >= tall), `${what}: names in a column at ${column}, of ${H}`));
        }
      }
  }
});

// ---- Its look -------------------------------------------------------------------------------------------------------------
test('only look.js holds a colour of a picture', async () => {
  const scene = new URL('../src/scene/', import.meta.url);
  const code = (await readdir(scene)).filter((file) => file !== 'look.js').map((file) => new URL(file, scene));
  for (const file of [...code, new URL('../src/page/scene.js', import.meta.url)]) {
    const found = (await readFile(file, 'utf8')).match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\([\d.]/gi) ?? [];
    assert.deepEqual(found, [], String(file));
  }
  const css = await readFile(new URL('../src/page/lesson.html', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/^\s*(\.scene[^{}]*)\{([^{}]*)\}/gm)];
  assert.ok(rules.length > 20, `${rules.length} rules of a picture`);
  for (const [, selector, body] of rules) for (const [, colour] of body.matchAll(/(?:^|[;\s])(?:color|background|fill|stroke):\s*([^;]+)/g)) assert.match(colour.trim(), /^(var\(--scene-[a-z-]+\)|none)$/, selector);
});

test('the design system’s tables have the colours of look.js', async () => {
  const design = await readFile(new URL('../docs/design/system.md', import.meta.url), 'utf8');
  const { light, dark } = LOOKS;
  const rows = [
    ...Object.entries({ paper: [light.paper, dark.paper], ink: [light.ink, dark.ink], under: [light.under, dark.under], edge: [INK, INK], now: [NOW, NOW] }).map(([name, colours]) => [`--scene-${name}`, ...colours]),
    ...Object.entries(TONES).map(([tone, [colour, ink, grey]]) => [tone, colour, ink, grey ? `${Math.round(grey * 100)}%` : 'none']),
  ];
  for (const [name, ...cells] of rows) assert.ok(design.includes(`\n| \`${name}\` | ${cells.join(' | ').replace(/#\w+/g, (hex) => hex.toUpperCase())} |`), name);
});

test('the words on a picture can be read, in both looks and where they are lit', () => {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => {
    const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  for (const [name, { ink, paper }] of Object.entries(LOOKS)) assert.ok(contrast(ink, paper) >= 7, name);
  assert.ok(contrast(INK, NOW) >= 7);
});

test('a picture in a lesson has the ink, the yellow, the paper and the shadow of the website’s first screen', async (t) => {
  const site = new URL('../site/hero/', import.meta.url);
  const [desk, css] = await Promise.all(['desk.js', 'hero.css'].map((file) => readFile(new URL(file, site), 'utf8').catch(() => null)));
  if (!desk) return t.skip('the drawn first screen (site/hero/) is not on this branch yet: once it is, this test reads its colours');
  const found = (text, where) => `#${text.match(where)?.[1].toLowerCase()}`;
  const website = {
    ink: found(desk, /\bink: 0x([0-9a-f]{6})/i),
    yellow: found(desk, /\byellow: 0x([0-9a-f]{6})/i),
    shadow: found(desk, /ShadowMaterial\(\{ color: 0x([0-9a-f]{6})/i),
    paper: found(css, /\.hero-card \{[^}]*background: #([0-9a-f]{6})/i),
  };
  assert.deepEqual({ ink: INK, yellow: NOW, shadow: LOOKS.light.shade, paper: LOOKS.light.paper }, website);
});

// ---- As a block of a lesson ------------------------------------------------------------------------------------------------
const BRIEF = { topic: 'Locks', sources: [{ id: 1, title: 'A book on locks', url: 'https://example.com/locks', kind: 'book' }], references: [], safety: [] };
const lessonWith = (picture, more = {}) => ({ topic: 'Locks', level: 'beginner', goal: 'Say what a key does.', blocks: [{ id: 'words', type: 'note', title: 'A lock', text: 'It has pins.', sources: [1] }, { id: 'lock', type: 'scene', title: 'What the key does', picture, sources: [1], ...more }] });
const LOCK = PICTURES.find(([name]) => name === 'lock')[1];

test('the six pictures pass the check, and a lesson may hold them', () => {
  for (const [name, picture] of PICTURES) {
    const { problems, notes } = checkScene(picture);
    assert.deepEqual([problems, notes], [[], []], name);
    assert.deepEqual(checkLesson(lessonWith(picture), { brief: BRIEF }), [], name);
  }
});

test('what is wrong with a picture is said as its own check says it, and a lesson that is read leaves it out and keeps the rest', () => {
  const part = (id, more) => ({ ...LOCK, parts: LOCK.parts.map((p) => (p.id === id ? { ...p, ...more } : p)) });
  const wrong = {
    'another version': { ...LOCK, v: 2 },
    'no picture': undefined,
    'no parts': { ...LOCK, parts: undefined },
    'a row of a million': part('shaft', { row: { n: 1e6, step: 2 } }),
    'a size made of words': part('body', { size: ['wide', 'high'] }),
    'a part in one that is not there': part('plug', { in: 'house' }),
  };
  for (const [what, picture] of Object.entries(wrong)) {
    const said = checkLesson(lessonWith(picture), { brief: BRIEF });
    assert.ok(said.length > 0, what);
    assert.ok(said.every((line) => line.startsWith('blocks[1].picture')), `${what}: ${said.join(' | ')}`);
    if (picture?.v === 1) assert.deepEqual(said, checkScene(picture, { wordsOnly: true }).problems.map((line) => `blocks[1].picture: ${line}`), what);
    assert.deepEqual(readLesson(lessonWith(picture), { brief: BRIEF }).lesson.blocks.map((b) => b.id), ['words'], what);
  }
  const untitled = checkLesson(lessonWith(LOCK, { title: undefined }), { brief: BRIEF });
  assert.ok(untitled.length === 1 && untitled[0].startsWith('blocks[1].title'), untitled.join(' | '));
  assert.equal(readLesson(lessonWith(LOCK), { brief: BRIEF }).lesson.blocks[1].picture.guess.q, LOCK.guess.q);
});
