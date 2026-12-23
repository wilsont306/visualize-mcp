// learn's page: copy buttons, the install tabs and the demos. The page reads whole without this file.
'use strict';

const one = (q, root = document) => root.querySelector(q);
const all = (q, root = document) => [...root.querySelectorAll(q)];

// ---------- Copy buttons ----------

const heard = one('#heard');

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { // opened from disk, or the browser said no: the way that needs no permission
    const field = Object.assign(document.createElement('textarea'), { value: text, className: 'sr' });
    document.body.append(field);
    field.focus({ preventScroll: true });
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  }
}

for (const button of all('.copy')) {
  const label = one('span', button), word = label?.textContent;
  let timer;
  button.addEventListener('click', async () => {
    const text = button.dataset.text ?? one(button.dataset.copy).textContent;
    const copied = await copy(text);
    button.focus({ preventScroll: true });
    if (!copied) return prompt('Copy this:', text);
    button.classList.add('copied');
    if (label) label.textContent = 'Copied';
    heard.textContent = '';
    requestAnimationFrame(() => { heard.textContent = 'Copied'; });
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.classList.remove('copied');
      if (label) label.textContent = word;
    }, 1800);
  });
}

// ---------- Install: the tabs, the system switch, and the picker beside the main button ----------

const tabs = all('[role=tab]'), tool = one('#tool'), pill = one('.pill');
const wayOf = (tab) => tab.getAttribute('aria-controls').slice('install-'.length);
const onPhone = matchMedia('(max-width: 640px), (hover: none) and (pointer: coarse)').matches; // as in style.css
let way = onPhone ? 'web' : tool.value;
let system = /^win/i.test(navigator.userAgentData?.platform ?? navigator.platform) ? 'windows' : 'unix';

function show() {
  const panel = one(`#install-${way}`);
  for (const tab of tabs) {
    const on = wayOf(tab) === way;
    tab.setAttribute('aria-selected', on);
    tab.tabIndex = on ? 0 : -1;
  }
  for (const each of all('.way')) each.classList.toggle('open', each === panel);
  for (const each of all('[data-system]')) each.classList.toggle('open', each.dataset.system === system);
  for (const button of all('[data-pick-system]')) button.setAttribute('aria-pressed', button.dataset.pickSystem === system);

  // The picker shows the same way: its command, or its button where there is nothing to copy.
  const code = one(':scope .open code[id]', panel) ?? one('code[id]', panel), button = one('.btn', panel), link = one('.pill-link');
  tool.value = way;
  for (const each of all('code, .copy', pill)) each.hidden = !code;
  link.hidden = Boolean(code);
  if (code) one('code', pill).textContent = code.textContent;
  else {
    link.href = button.href;
    one('use', link).setAttribute('href', one('use', button).getAttribute('href'));
    one('span', link).textContent = button.textContent;
  }
}

function pick(tab) {
  way = wayOf(tab);
  show();
  history.replaceState(null, '', `#install-${way}`); // so the address opens the same tab
}

const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
for (const [i, tab] of tabs.entries()) {
  tab.addEventListener('click', () => pick(tab));
  tab.addEventListener('keydown', (e) => {
    const to = { Home: 0, End: tabs.length - 1 }[e.key] ?? (e.key in STEP ? (i + STEP[e.key] + tabs.length) % tabs.length : null);
    if (to === null) return;
    e.preventDefault();
    pick(tabs[to]);
    tabs[to].focus();
  });
}
tool.addEventListener('change', () => {
  way = tool.value;
  show();
});
for (const button of all('[data-pick-system]')) {
  button.addEventListener('click', () => {
    system = button.dataset.pickSystem;
    show();
  });
}

// An address like #install-codex, or an old one like #install-npx, opens its tab and goes there, as the browser itself
// does while the page loads.
function open(behavior) {
  const panel = document.getElementById(location.hash.slice(1))?.closest('.way');
  if (!panel) return;
  way = panel.id.slice('install-'.length);
  show();
  panel.scrollIntoView({ behavior });
}

for (const each of all('.tabs, .system')) each.hidden = false;
one('.kit').classList.add('tabbed');
show();
open('instant');
addEventListener('hashchange', () => open('auto'));

// ---------- The menu on small screens ----------

const menu = one('.menu');
document.addEventListener('click', (e) => { if (!menu.contains(e.target) || e.target.closest('.menu a')) menu.open = false; });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  one('summary', menu).focus();
});

// ---------- Demos ----------
// A demo's markup is its last frame. With motion allowed, a demo becomes a set of animations of one length that loop
// together, starting from that last frame. Only transform and opacity move. Times are in milliseconds.

const OUT = 'cubic-bezier(.22, 1, .36, 1)', BOTH = 'cubic-bezier(.6, 0, .3, 1)';

// Quicksort with the last number as the pivot: the moves the lesson makes, said in fewer words.
function* quicksort(a, from = 0, to = a.length - 1) {
  if (from > to) return;
  if (from === to) {
    yield { does: 'done', at: from, says: `${a[from]} is on its own, so it’s in place.` };
    return;
  }
  const pivot = a[to];
  yield { does: 'split', says: to - from === a.length - 1 ? 'Split the whole list around a pivot.' : `Now split places ${from + 1} to ${to + 1}.` };
  yield { does: 'pivot', at: to, says: `The pivot is the last number, ${pivot}.` };
  let next = from; // where the next smaller number goes
  for (let j = from; j < to; j++) {
    const smaller = a[j] < pivot;
    yield { does: 'check', at: j, says: `Is ${a[j]} smaller than ${pivot}? ${smaller ? 'Yes.' : 'No.'}` };
    if (!smaller) continue;
    if (next !== j) {
      [a[next], a[j]] = [a[j], a[next]];
      yield { does: 'swap', at: next, and: j, says: `So ${a[next]} and ${a[j]} swap places.` };
    }
    next += 1;
  }
  if (next !== to) {
    [a[next], a[to]] = [a[to], a[next]];
    yield { does: 'swap', at: next, and: to, says: `${pivot} goes just after the smaller ones.` };
  }
  yield { does: 'done', at: next, says: `${pivot} is in its final place.` };
  yield* quicksort(a, from, next - 1);
  yield* quicksort(a, next + 1, to);
}

// Each demo: how long it runs, when it stands as the page has it (it starts there), and what happens when.
const DEMOS = {
  show: {
    length: 20000,
    rest: 17600,
    script({ stage, part, spot, change, see, rise, pop, type, hand, run }) {
      const chat = part('chat'), lesson = part('lesson');
      const beside = spot(lesson).left > spot(chat).left;
      const aside = beside ? (stage.clientWidth - chat.offsetWidth) / 2 : 0; // the chat starts in the middle
      const up = spot(part('box-place')).top - spot(part('box')).top; // and its box right under the question
      const sent = 1980, opens = 4900, ends = 19000;

      // The chat: a question typed, the sources found, the lesson ready.
      change(part('hello'), 'opacity', 1, [sent, 0, 180], [ends + 600, 1, 280]);
      change(part('box'), 'transform', `translateY(${up}px)`, [sent + 60, 'none', 560, BOTH], [ends, `translateY(${up}px)`, 600, BOTH]);
      see(part('typed'), [690, sent]);
      change(part('empty'), 'opacity', 1, [690, 0], [sent + 70, 1]);
      type(part('words'), part('cover'), 760, 56);
      rise(part('you'), [2120, ends - 100]);
      rise(part('looking'), [2560, ends - 100]);
      for (const i of [1, 2, 3, 4]) {
        rise(part(`source-${i}`), [2620 + i * 260, ends - 100]);
        pop(part(`checked-${i}`), [3000 + i * 280]);
      }
      rise(part('ready'), [4450, ends - 100]);
      if (beside) change(chat, 'transform', `translateX(${aside}px)`, [opens, 'none', 760, BOTH], [ends - 50, `translateX(${aside}px)`, 760, BOTH]);
      else change(chat, 'opacity', 1, [opens, 0, 300], [ends + 200, 1, 300]);
      change(lesson, 'opacity', 0, [opens + 150, 1, 260], [ends - 250, 0, 300]);
      change(lesson, 'transform', 'translateX(70px)', [opens + 100, 'none', 720, OUT]);

      // Step 2: the sort plays to its end.
      const play = 6100;
      const beat = (move, i) => (i < 12 ? { split: 40, pivot: 160, check: 110, swap: 270, done: 200 } : { split: 10, pivot: 10, check: 14, swap: 170, done: 60 })[move.does];
      const sorted = run({ bars: one('.bars', stage), note: part('run-note'), count: part('run-count'), start: play + 60, beat });
      change(part('play'), 'opacity', 1, [play, 0], [sorted, 1]);
      see(part('pause'), [play, sorted]);
      see(part('next-move'), [0, sorted]);
      see(part('go-on'), [sorted]);

      // Step 3: a wrong guess, then the right one.
      const asks = sorted + 760, guess = asks + 1300, wrong = guess + 1050, again = wrong + 2700, guess2 = again + 800, right = guess2 + 850;
      see(part('step-2'), [0, asks]);
      see(part('step-3'), [asks]);
      change(part('step-3'), 'transform', 'translateX(24px)', [asks, 'none', 420, OUT]);
      change(part('here'), 'transform', 'translateY(-36px)', [asks, 'none', 300, BOTH]);
      for (const on of ['rail-2-on', 'track-2', 'rail-3-off', 'track-3-todo']) see(part(on), [0, asks]);
      for (const on of ['rail-2-off', 'rail-2-done', 'track-2-done', 'rail-3-on', 'track-3']) see(part(on), [asks]);
      change(part('track-ahead'), 'transform', 'translateX(-8px)', [asks, 'none', 300, BOTH]);
      see(part('b-picked'), [guess, wrong]);
      see(part('b-rule'), [wrong, again]);
      pop(part('b-wrong'), [wrong, again]);
      pop(part('rail-3-missed'), [wrong]); // it stays: a miss is put right in the review
      rise(part('not-quite'), [wrong + 60, again], 8);
      rise(part('review'), [wrong + 300], 8);
      change(part('flag'), 'transform', 'translateY(-36px)', [wrong + 200, 'none', 300, BOTH]);
      see(part('a-picked'), [guess2, right]);
      see(part('a-rule'), [right]);
      pop(part('a-right'), [right]);
      rise(part('correct'), [right + 60], 8);
      const above = spot(part('how-sure')).top < spot(part('hint')).top; // on a phone, where it doesn't take Hint's place
      see(part('hint'), ...(above ? [[0, right]] : [[0, guess], [wrong, right]]));
      see(part('how-sure'), [guess, wrong]);
      see(part('after-2'), [0, asks]);
      for (const line of ['next', 'after-3']) see(part(line), [right]);
      see(part('check-off'), [0, guess], [again, guess2]);
      see(part('check'), [guess, wrong], [guess2, right]);
      see(part('try-again'), [wrong, again]);
      see(part('done'), [right]);

      hand(
        [620, 'box', { dx: aside - 20, dy: up + 4, from: [70, 90] }], [sent - 60, 'send', { dx: aside + 2, dy: up + 4 }], [2600],
        [play - 60, 'play', { dx: 10, dy: 6 }], [play + 800],
        [asks - 60, 'go-on', { dx: 10, dy: 6 }], [guess - 60, 'b', { at: .3, dy: 6 }], [wrong - 60, 'check', { dy: 6 }], [again - 60, 'try-again', { dy: 6 }],
        [guess2 - 60, 'a', { at: .3, dy: 6 }], [right - 60, 'check', { dy: 6 }], [right + 700],
      );
      change(part('bar'), 'transform', 'scaleX(0)', [0, 'none', 20000]);
    },
  },

  reads: {
    length: 9600,
    rest: 8000,
    script({ part, rise, pop, strip, curtain }) {
      curtain();
      rise(part('you'), [250]);
      const found = [1100, 2300, 3500], checked = found.map((at) => at + 700);
      for (const i of [1, 2, 3]) {
        rise(part(`source-${i}`), [found[i - 1]]);
        pop(part(`checked-${i}`), [checked[i - 1]]);
      }
      strip(part('sources'), [0, 0], [checked[0], 1], [checked[1], 2], [checked[2], 3]);
      strip(part('sites'), [0, 0], [checked[0], 1], [checked[2], 2]); // two of the pages are on one site
      rise(part('ready'), [checked[2] + 600], 8);
    },
  },

  tides: {
    length: 13600,
    rest: 12000,
    script({ part, change, see, rise, pop, hand, curtain }) {
      curtain();
      const wrong = 1950, again = 5200, right = 6100;
      see(part('one-rule'), [wrong, again]);
      pop(part('one-wrong'), [wrong, again]);
      rise(part('not-quite'), [wrong + 60, again], 8);
      see(part('two-rule'), [right]);
      pop(part('two-right'), [right]);
      rise(part('correct'), [right + 60], 8);
      for (const [side, at] of [['near', wrong], ['far', right]]) {
        change(part(side), 'transform', 'scaleX(1)', [at + 150, 'scaleX(1.38)', 700, BOTH]);
        rise(part(`${side}-label`), [at + 500], 8);
      }
      change(part('turn'), 'transform', 'rotate(0deg)', [right + 1000, 'rotate(-360deg)', 4400, BOTH]); // one day, past both
      hand([wrong - 60, 'one', { dy: 6, from: [60, 110] }], [right - 60, 'two', { dy: 6 }], [right + 900]);
    },
  },

  sorts: {
    length: 19600,
    rest: 18000,
    script({ stage, part, run, curtain }) {
      curtain();
      const beat = (move) => ({ split: 420, pivot: 480, check: 380, swap: 640, done: 420 })[move.does];
      run({ bars: one('.bars', stage), note: part('run-note'), count: part('run-count'), start: 900, beat });
    },
  },

  moves: {
    length: 16800,
    rest: 15200,
    script({ part, change, strip, curtain }) {
      curtain();
      // The keyframes of docs/examples/balisong-y2k.json, four times slower: seconds, handle, blade, and the whole
      // thing's turn round the upright and to the side. (Its angles count the other way round from the page's.)
      const [start, ...keys] = [[0, 0, 0, 0, 0], [.8, 90, -45, 0, -20], [1.6, 200, -120, 90, -40], [2.4, 300, -165, 180, -20], [3.2, 360, -180, 180, 0]];
      const at = (key) => 900 + key[0] * 4000, held = (key) => `rotateY(${key[3]}deg) rotateZ(${key[4]}deg)`, spun = (n) => `rotateZ(${n}deg)`;
      const leg = keys.map((key, i) => [at(i ? keys[i - 1] : start), at(key) - at(i ? keys[i - 1] : start)]);
      change(part('held'), 'transform', held(start), ...keys.map((key, i) => [leg[i][0], held(key), leg[i][1]]));
      change(part('swung'), 'transform', spun(start[1]), ...keys.map((key, i) => [leg[i][0], spun(key[1]), leg[i][1]]));
      change(part('blade'), 'transform', spun(start[2]), ...keys.map((key, i) => [leg[i][0], spun(key[2]), leg[i][1]]));
      strip(part('caption'), [0, 0], [leg[0][0] + 200, 1], [leg[1][0] + 200, 2], [leg[2][0] + 200, 3], [at(keys[3]) - 400, 4]);
      const played = at(keys[3]) - at(start);
      change(part('played'), 'transform', 'scaleX(0)', [at(start), 'none', played]);
      change(part('knob'), 'transform', `translateX(${-part('played').offsetWidth}px)`, [at(start), 'none', played]);
    },
  },

  returns: {
    length: 8800,
    rest: 7200,
    script({ part, change, see, rise, pop, hand, curtain }) {
      curtain();
      const right = 3900;
      change(part('missed'), 'transform', 'none', [800, 'scale(1.25)', 220, BOTH], [1020, 'none', 320, OUT]);
      rise(part('review'), [1250], 40);
      see(part('lime-rule'), [right]);
      pop(part('lime-right'), [right]);
      hand([right - 60, 'lime', { dy: 6, from: [40, 90] }], [right + 900]);
    },
  },

  runs: {
    length: 10400,
    rest: 8800,
    script({ part, see, rise, type, hand, curtain }) {
      curtain();
      const ran = 3300;
      see(part('typed'), [560]);
      type(part('words'), part('cover'), 1000, 130, ran);
      see(part('output'), [ran + 450]);
      rise(part('correct'), [ran + 900], 8);
      hand([500, 'typed', { dy: 6, from: [40, 90] }], [ran - 60, 'run', { dy: 6 }], [ran + 900]);
    },
  },
};

function demo(root) {
  const { length, rest, script } = DEMOS[root.dataset.demo];
  const stage = one('[data-stage]', root), button = one('[data-pause]', root);
  let plan = [], list = [], now = rest, near = false, held = false;

  const kit = {
    stage,
    part: (name) => one(`[data-part="${name}"]`, root),
    spot(el) {
      const a = stage.getBoundingClientRect(), b = el.getBoundingClientRect();
      return { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height };
    },

    // Everything below comes down to this: a value to start from, then [when, new value, over how long, easing].
    change(el, prop, first, ...moves) {
      const keys = [{ offset: 0, [prop]: first }];
      let value = first;
      for (const [when, to, over = 1, easing = 'linear'] of moves) {
        keys.push({ offset: when / length, [prop]: value, easing }, { offset: Math.min(1, (when + over) / length), [prop]: to });
        value = to;
      }
      keys.push({ offset: 1, [prop]: value });
      plan.push([el, keys]);
    },

    // Shown for each [from, until]; with no until, to the end.
    see(el, ...spans) {
      kit.change(el, 'opacity', spans[0][0] === 0 ? 1 : 0, ...spans.flatMap(([from, until]) => [...(from ? [[from, 1, 100]] : []), ...(until ? [[until, 0, 100]] : [])]));
    },
    rise(el, [from, until], by = 14) {
      kit.change(el, 'opacity', 0, [from, 1, 200], ...(until ? [[until, 0, 100]] : []));
      kit.change(el, 'transform', `translateY(${by}px)`, [from, 'none', 420, OUT]);
    },
    pop(el, [from, until]) {
      kit.change(el, 'opacity', 0, [from, 1, 90], ...(until ? [[until, 0, 100]] : []));
      kit.change(el, 'transform', 'scale(.5)', [from, 'none', 260, OUT]);
    },
    // The whole demo fades out and in where the loop starts over.
    curtain: () => kit.change(stage, 'opacity', 0, [0, 1, 260], [length - 340, 0, 320]),

    // One line of a strip at a time: [when, which], ... At rest it shows the last.
    strip(el, [, first], ...stops) {
      const lines = el.children.length, at = (n) => `translateY(${(100 * (lines - 1 - n)) / lines}%)`;
      kit.change(el, 'transform', at(first), ...stops.map(([when, n]) => [when, at(n)]));
    },

    // Letters appear one by one as the cover steps off them; its left edge is the caret, there until `until`.
    type(words, cover, start, each, until) {
      const text = words.firstChild, range = document.createRange(), home = cover.getBoundingClientRect().left;
      range.setStart(text, 0);
      const steps = [...text.data].map((_, i) => {
        range.setEnd(text, i + 1);
        return [start + i * each, `translateX(${range.getBoundingClientRect().right - home}px)`];
      });
      if (until) steps.push([until, 'none']);
      kit.change(cover, 'transform', `translateX(${words.getBoundingClientRect().left - home}px)`, ...steps);
    },

    // The pointer goes from part to part and presses each: [when, part, { at: how far across, dx, dy, from }], ...
    // A stop with no part sends it away.
    hand(...stops) {
      const go = [], fade = [], press = [], ring = [], grow = [];
      let shown = false, first;
      for (const [when, name, { at = .5, dx = 0, dy = 0, from = [0, 60] } = {}] of stops) {
        if (!name) {
          fade.push([when, 0, 220]);
          shown = false;
          continue;
        }
        const { left, top, width, height } = kit.spot(kit.part(name)), x = left + width * at + dx, y = top + height / 2 + dy;
        if (!shown) {
          const start = `translate(${x + from[0]}px, ${y + from[1]}px)`;
          first ??= start;
          go.push([when - 500, start]);
          fade.push([when - 480, 1, 160]);
          shown = true;
        }
        go.push([when - 460, `translate(${x}px, ${y}px)`, 440, BOTH]);
        press.push([when, 'scale(.86)', 70], [when + 90, 'none', 160, OUT]);
        ring.push([when + 20, 1, 30], [when + 60, 0, 380]);
        grow.push([when + 20, 'none', 400, OUT], [when + 460, 'scale(.3)']);
      }
      kit.change(kit.part('hand'), 'transform', first, ...go);
      kit.change(kit.part('hand'), 'opacity', 0, ...fade);
      kit.change(kit.part('pointer'), 'transform', 'none', ...press);
      kit.change(kit.part('ripple'), 'opacity', 0, ...ring);
      kit.change(kit.part('ripple'), 'transform', 'scale(.3)', ...grow);
    },

    // Sorts the bars from `start`, one move for each `beat`, and says when it ends.
    run({ bars, note, count, start, beat }) {
      const numbers = bars.dataset.bars.split(',').map(Number), moves = [...quicksort([...numbers])];
      const items = all('li', bars), pitch = kit.spot(items[1]).left - kit.spot(items[0]).left;
      const sorted = [...numbers].sort((a, b) => a - b), place = (n, i) => `translateX(${(i - sorted.indexOf(n)) * pitch}px)`;
      const drawn = new Map(sorted.map((n, i) => {
        const el = items[i];
        if (!el.children.length) el.append(...['plain', 'checked', 'pivot', 'swapped'].map((className) => Object.assign(document.createElement('i'), { className })));
        return [n, { el, go: [], lit: { checked: [], pivot: [], swapped: [] } }];
      }));
      const row = [...numbers], shown = [];
      let time = start, pivot;
      for (const [i, move] of moves.entries()) {
        const over = beat(move, i), n = row[move.at];
        shown.push([time, i + 1]);
        if (move.does === 'pivot') pivot = { n, since: time };
        if (move.does === 'check') drawn.get(n).lit.checked.push([time, time + over]);
        if (move.does === 'swap') {
          const other = row[move.and];
          [row[move.at], row[move.and]] = [other, n];
          for (const [moved, to] of [[n, move.and], [other, move.at]]) {
            drawn.get(moved).go.push([time, place(moved, to), over * .75, BOTH]);
            drawn.get(moved).lit.swapped.push([time, time + over]);
          }
        }
        if (move.does === 'done') {
          drawn.get(n).done = time;
          if (pivot?.n === n) drawn.get(n).lit.pivot.push([pivot.since, time]);
        }
        time += over;
      }
      for (const [n, { el, go, lit, done }] of drawn) {
        kit.change(el, 'transform', place(n, numbers.indexOf(n)), ...go);
        kit.change(one('.plain', el), 'opacity', 1, [done, 0, 40]);
        for (const [name, spans] of Object.entries(lit)) {
          kit.change(one(`.${name}`, el), 'opacity', 0, ...spans.flatMap(([from, until]) => [[from, 1, 8], [until, 0, 1]]));
        }
      }
      const line = (says) => Object.assign(document.createElement('u'), { textContent: says });
      const last = note.lastElementChild;
      note.replaceChildren(line('Eight numbers, out of order.'), ...moves.map((move) => line(move.says)), last);
      count.replaceChildren(...[...moves.keys(), moves.length].map((i) => line(`Move ${i} of ${moves.length}`)));
      kit.strip(note, [0, 0], ...shown, [time, moves.length + 1]);
      kit.strip(count, [0, 0], ...shown);
      return time;
    },
  };

  const sync = () => {
    now = list[0]?.currentTime ?? now;
    for (const animation of list) {
      animation.currentTime = now;
      if (near && !held) animation.play();
      else animation.pause();
    }
  };
  const build = () => {
    now = list[0]?.currentTime ?? now;
    for (const animation of list) animation.cancel();
    plan = [];
    if (!still.matches) script(kit); // plans everything first, so that nothing is measured half moved
    list = plan.map(([el, keys]) => el.animate(keys, { duration: length, iterations: Infinity }));
    for (const animation of list) animation.currentTime = now;
    (button.closest('.deck') ?? button).hidden = !list.length;
    sync();
  };

  button.addEventListener('click', () => {
    held = !held;
    button.classList.toggle('stopped', held);
    button.setAttribute('aria-label', button.getAttribute('aria-label').replace(/^\w+/, held ? 'Play' : 'Pause'));
    sync();
  });
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    sync();
  }, { threshold: .15 }).observe(stage);
  let width;
  new ResizeObserver(() => {
    if (stage.clientWidth === width) return;
    width = stage.clientWidth;
    build();
  }).observe(stage);
  still.addEventListener('change', build);
}

const still = matchMedia('(prefers-reduced-motion: reduce)');
document.fonts.ready.then(() => all('[data-demo]').forEach(demo)); // once the type is in, sizes are right

// The 3D demo turns when dragged, like the lesson's.
const camera = one('.camera'), turned = one('[data-turn]');
let yaw = -30, from = null;
turned.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  from = e.clientX;
  turned.setPointerCapture(e.pointerId);
});
turned.addEventListener('pointermove', (e) => {
  if (from === null) return;
  yaw += (e.clientX - from) * .6;
  from = e.clientX;
  camera.style.setProperty('--yaw', `${yaw}deg`);
});
for (const end of ['pointerup', 'pointercancel']) turned.addEventListener(end, () => { from = null; });
