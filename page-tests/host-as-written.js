// npm run test:host (this file: node --test page-tests/host-as-written.js)
//
// What a lesson was given shows as it was written: the reason for a likely wrong answer, the lesson's own key points, code
// in backticks in every text, a script that reads from the right, a dashed line, and a 3D model's blue and green. On a
// phone and in the chat, light and dark.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TONES } from '../src/page/palette.js';
import { useHost, results, openHost, until, now, label, press, at, goTo, fitted, everyStep, claude, CHATS, paintChat, show, blockOf, shoot, SHOTS } from './harness.js';

useHost(['quicksort', 'python-basics', 'balisong-y2k']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const PLACES = [390, 717].flatMap((width) => ['dark', 'light'].map((theme) => [width, theme, `${width === 390 ? 'on a phone' : 'in the chat'}, ${theme}`]));

// Opens a lesson in one of them, with these changes to it, closed after use.
async function lessonIn([width, theme], { example, lesson }, use) {
  const phone = width < 600;
  const host = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(phone ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) }, { width, touch: phone });
  host.tab.setDefaultTimeout(20000);
  try {
    await paintChat(host.tab, theme);
    await use(host, await show(host, { example, lesson }));
    assert.deepEqual(host.seen.errors, []);
  } finally {
    await host.tab.close();
  }
}

// The pixels of a part of the page as it is drawn, for see(d, width, height), run in the browser: d is rgba, a byte each.
async function pixelsOf(tab, part, see) {
  const png = (await part.screenshot({ animations: 'disabled' })).toString('base64');
  return tab.evaluate(`(async () => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,${png}')).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    return (${see})(g.getImageData(0, 0, img.width, img.height).data, img.width, img.height);
  })()`);
}

// A number and a word to type, with the wrong answers that are likely there. Each comes back as a new case with its own.
const PROBLEMS = [
  {
    kind: 'number',
    q: 'A part has 8 numbers. How many comparisons does its partition make?',
    answer: 7,
    unit: 'comparisons',
    wrong: [{ answer: 8, why: 'That counts the pivot `7`, too, which is not compared with itself.' }],
    solution: ['The pivot is compared with each of the others: 8 − 1 = 7.'],
    again: { q: 'And with 12 numbers?', answer: 11, unit: 'comparisons', wrong: [{ answer: 12, why: 'One of the 12 is the pivot.' }], solution: ['12 − 1 = 11.'] },
  },
  {
    kind: 'text',
    q: 'What is the number called that the others are compared with?',
    accept: ['pivot'],
    wrong: [{ answer: 'middle', why: 'It can land anywhere, not only halfway.' }, { answer: 'key', why: 'That is its name in a search.' }],
    solution: ['It is the pivot.'],
    again: { q: 'Which number does Lomuto’s partition choose?', accept: ['last'], wrong: [{ answer: 'first', why: 'Hoare’s version starts at that end.' }], solution: ['The last one.'] },
  },
];
const POINTS = ['After a partition the pivot is `in place` for good.', 'An even split is fast, a lopsided one is slow.', 'Sorted input is the slow case when the pivot is the last number.'];

for (const place of PLACES) test(`${place[2]}: a likely wrong answer gets the reason written for it, in practice and when it comes back, and the recap has the lesson’s own key points`, { timeout: 120000 }, async () => {
  const blocks = [{ type: 'practice', id: 'practice', title: 'Count them', problems: PROBLEMS, sources: [1] }];
  await lessonIn(place, { lesson: { blocks, keyPoints: POINTS } }, async ({ tab, frame, seen }) => {
    const card = now(frame);
    // An answer, checked: the lines under "Not quite", in what the check said.
    const miss = async (answer) => {
      await card.locator('.answer').fill(answer);
      await press(frame);
      const comment = card.locator('.comment.wrong');
      await comment.waitFor();
      return comment.locator('p:not(.band-h)').allTextContents();
    };
    const WORKED = 'The worked solution is there when you want it.';
    const LATER = 'This problem comes back at the end.';
    await press(frame);
    assert.equal(await at(frame), 'step-practice');
    // One that nobody wrote a reason for has none. One that is named has its own, whatever is typed round the number.
    assert.deepEqual(await miss('3'), [`${WORKED} ${LATER}`]);
    assert.deepEqual(await miss('8.0 comparisons'), [`That counts the pivot 7, too, which is not compared with itself. ${WORKED}`]);
    assert.equal(await card.locator('.comment.wrong code').textContent(), '7', 'code in a reason shows as code');
    await card.locator('.answer').fill('7');
    await press(frame);
    await card.locator('.comment.right').waitFor();
    assert.equal(await card.locator('.comment.wrong').count(), 0, 'a right answer takes the reason away');
    await press(frame); // Next problem
    // A word is the same word with a capital, an article and a full stop, and the reason is the one written for it.
    assert.deepEqual(await miss('The Middle.'), [`It can land anywhere, not only halfway. ${WORKED} ${LATER}`]);
    assert.deepEqual(await miss('key'), [`That is its name in a search. ${WORKED}`]);
    await fitted(tab, frame, seen);
    await card.locator('.answer').fill('pivot');
    await press(frame);
    await card.locator('.comment.right').waitFor();
    // Both come back, each as its new case, with the wrong answers of that case.
    await press(frame);
    assert.equal(await at(frame), 'step-practice-0-review');
    assert.deepEqual(await miss('8'), [WORKED], 'the reason of the first case is not one of the new case');
    assert.deepEqual(await miss('12'), [`One of the 12 is the pivot. ${WORKED}`]);
    await card.locator('.answer').fill('11');
    await press(frame);
    await until(() => label(frame), (words) => words === 'Continue', 'the way on');
    await press(frame);
    assert.equal(await at(frame), 'step-practice-1-review');
    assert.deepEqual(await miss('first'), [`Hoare’s version starts at that end. ${WORKED}`]);
    await card.locator('.answer').fill('last');
    await press(frame);
    await until(() => label(frame), (words) => words === 'Continue', 'the way on');
    await press(frame);
    assert.equal(await at(frame), 'step-recap');
    const points = card.locator('details.key-points');
    if (!(await points.evaluate((d) => d.open))) await points.locator('summary').click();
    assert.deepEqual(await points.locator('li').allTextContents(), POINTS.map((p) => p.replaceAll('`', '')));
    assert.equal(await points.locator('li code').textContent(), 'in place');
  });
});

// A chance to work out, asked in percent and then as a share.
const CHANCES = [
  { kind: 'number', q: 'Of 86 lamps that light up, 38 are faulty. What is the chance that one of them is faulty, in percent?', answer: 44.2, tolerance: 0.7, unit: '%', wrong: [{ answer: 48, why: 'That counts the good ones.' }], solution: ['38 ÷ 86 = 0.442.'] },
  { kind: 'number', q: 'Of 8 slices, 2 are left. What fraction of the slices is that?', answer: 0.25, tolerance: 0.01, solution: ['2 ÷ 8 = 0.25.'] },
];
for (const place of PLACES) test(`${place[2]}: a chance typed as 0.442 where a percent is asked counts, with a line that says so, and the other way round; the answer is said without what is still accepted, which only helps a near miss`, { timeout: 120000 }, async () => {
  const blocks = [{ type: 'practice', id: 'practice', title: 'Chances', problems: CHANCES, sources: [1] }];
  await lessonIn(place, { lesson: { blocks } }, async (host) => {
    const { tab, frame, seen } = host;
    const card = now(frame);
    const answer = async (typed) => {
      await card.locator('.answer').fill(typed);
      await press(frame);
      await card.locator('.comment').first().waitFor();
      return card.locator('.comment').first().evaluate((comment) => [...comment.querySelectorAll(':scope > p')].map((p) => p.textContent));
    };
    const solved = async () => {
      await card.getByRole('button', { name: 'Show solution' }).click();
      return card.locator('.comment.hint > p').last().textContent();
    };
    await press(frame);
    assert.deepEqual(await answer('0.442'), ['Correct', '0.442 is 44.2 %.']);
    await fitted(tab, frame, seen);
    await press(frame); // Next problem
    assert.deepEqual(await answer('25'), ['Correct', '25 % is 0.25.']);
    // Afresh: a near miss, one the lesson knows, and one far off, each with its solution then. None says at first what the
    // answer is near.
    for (const [typed, says] of [['45', 'The answer is 44.2 %. Anything from 43.5 to 44.9 counts.'], ['48', 'The answer is 44.2 %.'], ['12', 'The answer is 44.2 %.']]) {
      await show(host, { lesson: { blocks } });
      await press(frame);
      assert.doesNotMatch((await answer(typed)).join(' '), /44|43|±/);
      assert.equal(await solved(), says, typed);
    }
  });
});

// Every line of a drawing: a dashed one and the same one solid under it. How often each comes to a gap, and the share of its
// length that is drawn. The lines run by hand, so ink counts anywhere within 8px of where a line was asked for.
for (const place of PLACES) test(`${place[2]}: a dashed line is drawn in dashes`, { timeout: 60000 }, async () => {
  const across = (id, y, style) => ({ kind: 'path', id, points: [[10, y], [150, y]], ...(style ? { style } : {}) });
  const blocks = [{ type: 'diagram', id: 'lines', title: 'Two lines', view: [160, 60], shapes: [across('dashes', 15, 'dashed'), across('solid', 45)], text: 'One is dashed.', sources: [1] }];
  await lessonIn(place, { lesson: { blocks } }, async ({ tab, frame, seen }) => {
    await press(frame);
    assert.equal(await at(frame), 'step-lines');
    await fitted(tab, frame, seen);
    const drawing = now(frame).locator('.doodle');
    const lines = await drawing.evaluate((svg) => {
      const box = svg.getBoundingClientRect();
      return ['dashes', 'solid'].map((id) => {
        const r = svg.querySelector(`[data-shape="${id}"]`).getBoundingClientRect();
        return [r.left - box.left, r.right - box.left, (r.top + r.bottom) / 2 - box.top].map(Math.round);
      });
    });
    const [dashes, solid] = await pixelsOf(tab, drawing, `(d, width, height) => ${JSON.stringify(lines)}.map(([left, right, y]) => {
      const lum = (x, row) => { const k = 4 * (row * width + x); return (d[k] + d[k + 1] + d[k + 2]) / 3; };
      const inked = [];
      for (let x = left + 8; x < right - 8; x++) {
        let most = 0;
        for (let row = Math.max(0, y - 8); row <= Math.min(height - 1, y + 8); row++) most = Math.max(most, Math.abs(lum(x, row) - lum(2, 2)));
        inked.push(most > 40);
      }
      const gaps = inked.filter((ink, i) => !ink && inked[i - 1]).length;
      return { gaps, drawn: inked.filter(Boolean).length / inked.length, length: inked.length };
    })`);
    assert.ok(dashes.gaps >= dashes.length / 20 && dashes.drawn < 0.9, `the dashed line has gaps all along it: ${JSON.stringify(dashes)}`);
    assert.deepEqual({ gaps: solid.gaps, drawn: solid.drawn }, { gaps: 0, drawn: 1 }, 'and the other has none');
  });
});

for (const place of PLACES) test(`${place[2]}: a 3D model’s blue and green parts show in those colours, and stand out 3 to 1 from its ground in the key`, { timeout: 60000 }, async () => {
  const [width, theme] = place;
  const parts = [
    { id: 'sea', shape: 'box', size: [4, 0.8, 4], tone: 'blue' },
    { id: 'island', parent: 'sea', axis: 'y', shape: 'sphere', size: [2.4, 1.6, 2.4], at: [0, 0.4, 0], tone: 'green' },
  ];
  const blocks = [{ type: 'rig', id: 'tide', title: 'An island in the sea', parts, keyframes: [{ t: 0, caption: 'The sea is low.' }, { t: 2, caption: 'The sea is high.', move: [0, 1, 0] }] }];
  await lessonIn(place, { lesson: { blocks } }, async ({ tab, frame, seen }) => {
    await press(frame);
    assert.equal(await at(frame), 'step-tide');
    await fitted(tab, frame, seen);
    const key = now(frame).locator('.rig-key');
    const colours = await key.locator('.sw').evaluateAll((all) => all.map((sw) => getComputedStyle(sw).backgroundColor));
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.deepEqual(colours, parts.map(({ tone }) => `rgb(${rgb(TONES[tone]).join(', ')})`));
    const light = (hex) => rgb(hex).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const between = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
    for (const tone of ['blue', 'green']) for (const ground of CHATS[theme]) assert.ok(between(TONES[tone], ground) >= 3, `${tone} on ${ground}: ${between(TONES[tone], ground).toFixed(2)}`);
    // In the picture the light falls on each face in its own way, so a colour is told by which of its three lights is most.
    const share = await pixelsOf(tab, now(frame).locator('.rig-stage'), `(d) => {
      const n = { blue: 0, green: 0 };
      for (let k = 0; k < d.length; k += 4) {
        const [r, g, b] = [d[k], d[k + 1], d[k + 2]];
        if (b > g * 1.12 && b > r * 1.3) n.blue += 1;
        if (g > b * 1.12 && g > r * 1.12) n.green += 1;
      }
      return { blue: (400 * n.blue) / d.length, green: (400 * n.green) / d.length };
    }`);
    if (SHOTS) await shoot(tab, frame, `tones-${width}-${theme}`);
    assert.ok(share.blue > 5 && share.green > 2, `both colours in the picture (% of the stage): ${JSON.stringify(share)}`);
  });
});

// A lesson, or its research, with each of its texts written anew. Names, kinds, addresses and the code of a code step stay
// as they are.
const TEXTS = new Set(['topic', 'goal', 'keyPoints', 'alt', 'caption', 'title', 'summary', 'ask', 'text', 'tip', 'mistake', 'why', 'what', 'name', 'items', 'columns', 'aspect', 'cells', 'front', 'back', 'q', 'options', 'because', 'hint', 'solution', 'prompt', 'note', 'unit']);
function written(value, write, key = '', of = null) {
  if (typeof value === 'string') return TEXTS.has(key) ? write(value) : value;
  if (Array.isArray(value)) return value.map((x) => written(x, write, key, of));
  if (value === null || typeof value !== 'object') return value;
  const kind = value.type ?? of;
  return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, kind === 'code' && ['code', 'solution', 'also'].includes(k) ? x : written(x, write, k, kind)]));
}
// Walks every step of the three lessons with their texts so written: look(scene, host) gives what is wrong there.
async function faultsIn([width, theme], write, look) {
  const given = Object.fromEntries(Object.entries(results).map(([name, { result }]) => [name, result.structuredContent]));
  const faults = new Set();
  try {
    for (const [name, content] of Object.entries(given)) results[name].result.structuredContent = { ...content, lesson: written(content.lesson, write), brief: written(content.brief, write) };
    await everyStep({ theme, width }, async (scene, host) => {
      for (const fault of await look(scene, host)) faults.add(`${scene}: ${fault}`);
    });
  } finally {
    for (const [name, content] of Object.entries(given)) results[name].result.structuredContent = content;
  }
  return [...faults];
}
const WALKS = [[390, 'dark'], [717, 'light']];

for (const walk of WALKS) test(`at ${walk.join('px, ')}: code in backticks shows as code in every text of a lesson, and no backtick shows, or is read out`, { timeout: 180000 }, async () => {
  const heads = [];
  const faults = await faultsIn(walk, (text) => text.replace(/([^\s`]+)$/, '`$1`'), async (scene, { frame }) => {
    if (scene === 'a comparison table') heads.push(...(await now(frame).locator('th').evaluateAll((all) => all.map((th) => th.querySelector('code')?.textContent ?? null))));
    return frame.evaluate(() => {
      const out = [];
      const text = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
      while (text.nextNode()) if (text.currentNode.data.includes('`') && !text.currentNode.parentElement.matches('script, style')) out.push(`"${text.currentNode.data}" in ${text.currentNode.parentElement.outerHTML.slice(0, 80)}`);
      for (const e of document.querySelectorAll('body *')) for (const { name, value } of e.attributes) if (value.includes('`')) out.push(`${name}="${value}"`);
      return out;
    });
  });
  assert.deepEqual(faults, []);
  const { columns, rows } = blockOf('quicksort', 'compare');
  assert.deepEqual(heads, [...columns, ...rows.map((r) => r.aspect)].map((words) => words.split(/\s+/).at(-1)), 'the last word of each head of the table, as code');
});

// Every text in Arabic: as many words as it had, with code among them, and a full stop where it had an end. No text gets
// longer than it was, but for one of a single word: past its limit the page would leave its step out.
const ARABIC = 'يقارن الترتيب السريع كل عنصر بالعنصر المحوري ثم يضع الأصغر عن يساره واستعمل `len(x)` لمعرفة الطول'.split(' ');
for (const walk of WALKS) test(`at ${walk.join('px, ')}: a lesson in a right-to-left script reads from the right, each paragraph from its right end, each full stop where its sentence ends, and its code as it was written`, { timeout: 180000 }, async () => {
  let at = 0;
  const arabic = (text) => {
    if (/^[\d\s.,+-]+$/.test(text)) return text;
    const end = /[.!?]$/.test(text) ? '.' : '';
    const words = text.split(/\s+/).map(() => ARABIC[at++ % ARABIC.length]);
    while (words.length > 1 && `${words.join(' ')}${end}`.length > text.length) words.pop();
    return words.join(' ') + end;
  };
  const seen = { stops: 0, starts: 0 };
  const faults = await faultsIn(walk, arabic, async (scene, { frame }) => {
    const { out, stops, starts } = await frame.evaluate(() => {
      const out = [];
      const sides = (node, k) => {
        const range = document.createRange();
        range.setStart(node, k);
        range.setEnd(node, k + 1);
        return range.getBoundingClientRect();
      };
      const texts = (within) => {
        const all = [];
        const walker = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) if (walker.currentNode.data.trim() && walker.currentNode.parentElement.checkVisibility() && !walker.currentNode.parentElement.closest('.sr-only')) all.push(walker.currentNode);
        return all;
      };
      // A full stop after an Arabic letter stands to its left, and code ends at its right.
      let stops = 0;
      for (const node of texts(document.body)) {
        if (node.data === 'len(x)' && node.parentElement.matches('code') && sides(node, 0).left > sides(node, 5).left) out.push('code is turned round');
        for (const { index } of node.data.matchAll(/(?<=[\u0600-\u06ff])\./g)) {
          const [letter, stop] = [sides(node, index - 1), sides(node, index)];
          if (!stop.width) continue;
          stops += 1;
          if (stop.left > letter.left) out.push(`the full stop is before "${node.data.slice(0, index + 1).slice(-30)}"`);
        }
      }
      // A paragraph that begins in Arabic begins at its right end.
      let starts = 0;
      for (const p of document.querySelectorAll('.body :is(p, .key-points li, td, th, .item, .opt > span, .btn-row > span)')) {
        const [first] = texts(p);
        if (!first || !/^\s*[\u0600-\u06ff]/.test(first.data) || getComputedStyle(p).textAlign === 'center') continue;
        const { right } = p.getBoundingClientRect();
        starts += 1;
        const gap = right - parseFloat(getComputedStyle(p).paddingRight) - sides(first, first.data.search(/\S/)).right;
        if (Math.abs(gap) > 1.5) out.push(`"${first.data.slice(0, 30)}" begins ${Math.round(gap)}px from its right end`);
      }
      return { out, stops, starts };
    });
    seen.stops += stops;
    seen.starts += starts;
    if (scene === 'the recap') {
      const words = now(frame).locator('#explain-text');
      await words.fill('الترتيب السريع يقسم القائمة.');
      if ((await words.evaluate((box) => getComputedStyle(box).direction)) !== 'rtl') out.push('what they type reads from the left');
      await words.fill('');
    }
    return out;
  });
  assert.deepEqual(faults, []);
  assert.ok(seen.stops > 50 && seen.starts > 50, `the walk saw them: ${JSON.stringify(seen)}`);
});

test('a formula, a fraction and a number typed as a keyboard has them are right, and a spelling the lesson names as wrong is not', { timeout: 60000 }, async () => {
  const solution = ['Look it up.'];
  const problems = [
    { kind: 'text', q: 'What gas do you breathe out?', accept: ['CO₂'], solution },
    { kind: 'text', q: 'How is it written, with its small number?', accept: ['CO₂'], wrong: [{ answer: 'CO2', why: 'The number stands lower.' }], solution },
    { kind: 'number', q: 'Two share a cake. How much does each get?', answer: 0.5, solution },
    { kind: 'number', q: 'Three share a cake. How much does each get, to two decimals?', answer: 0.33, solution },
    { kind: 'number', q: 'How many grams are in twelve and a half kilos?', answer: 12500, solution },
    { kind: 'number', q: 'How many fingers has a hand?', answer: 5, solution },
  ];
  await lessonIn(PLACES[0], { lesson: { blocks: [{ type: 'practice', id: 'practice', title: 'Type it', problems, sources: [1] }] } }, async ({ frame }) => {
    const card = now(frame);
    const check = async (answer, how) => {
      await card.locator('.answer').fill(answer);
      await press(frame);
      await card.locator(`.comment.${how}`).waitFor();
    };
    await press(frame);
    await check('co2', 'right');
    await press(frame);
    await check('CO2', 'wrong');
    assert.match(await card.locator('.comment.wrong').textContent(), /The number stands lower/);
    for (const [k, answer] of ['CO₂', '1/2', '1/3', '12 500', '٥'].entries()) {
      await check(answer, 'right');
      if (k < 4) await press(frame);
    }
  });
});

test('an accepted answer in a few words more is right, and one with another beside it is wrong', { timeout: 60000 }, async () => {
  const problems = [
    { kind: 'text', q: 'Which element in water turns to the salt?', accept: ['hydrogen', 'H'], wrong: [{ answer: 'oxygen', why: 'That end turns away.' }], solution: ['Hydrogen.'] },
    { kind: 'text', q: 'Is it the stroma or the grana?', accept: ['stroma'], solution: ['The stroma.'] },
  ];
  await lessonIn(PLACES[0], { lesson: { blocks: [{ type: 'practice', id: 'practice', title: 'Type it', problems, sources: [1] }] } }, async ({ frame }) => {
    const card = now(frame);
    for (const [answer, how] of [['the element hydrogen (H)', 'right'], ['grana stroma', 'wrong']]) {
      await press(frame);
      await card.locator('.answer').fill(answer);
      await press(frame);
      await card.locator(`.comment.${how}`).waitFor();
    }
  });
});
