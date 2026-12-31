// A test: its questions one at a time, with no help and no marks until it is handed in; then how each topic went, what to
// go over first, and every answer with its reason.
//
// There are two, on the same cards. One Claude wrote with the exam tool: a lesson of one block, with an opening card, and in
// its results a short lesson on a topic a press away. The other the page makes at the end of a lesson, of the lesson's new
// cases that nobody has been asked yet (short): it opens at once on its first question, its topics are the lesson's steps,
// and its results lead back to them.
import { checkAsks, teachAsk, clip, closed, ended, quoted, sentences } from './asks.js';
import { countsFrom } from './answers.js';

const RULES = 'No help and no marks until you hand it in.';

// questions: as the lesson has them (quiz questions and practice problems). topics: [{ name, step, of }], of being the places
// of its questions among them, and step, in a short test, the number of the lesson's step. kit: the page's own parts, and for
// this test view(i), the view of a question; sources(i), what it draws on; toChange, what the student's own notes get wrong,
// { title, list: [{ text, cites }] }, or null; size, how long it is, in words; for one from Claude ways(c), the ways back tomorrow
// from its last card (backview.js), and startsOver, whether it begins anew when the page loads again, as nothing is kept of it; and
// for a short test short: { back(i), more(from) }, back to the lesson (to its last card, or to the step that has the question i is a
// new case of, on that question), and new questions from Claude.
export function examSteps({ questions, topics }, kit) {
  const { el, btn, on, track, rich, plain, makeStep, jump, progress, fill, post, tutorNote, say, tell, subject, paced, short, leaves, toChange = null } = kit;
  const n = questions.length;
  const all = questions.map((_, i) => i);
  // All the student has given, as plain data: each question's answer (null for none), whether they said they are not sure of
  // it, whether they counted a miss as right, and whether the test is handed in.
  const t = { answers: all.map(() => null), unsure: all.map(() => false), counted: all.map(() => false), done: false };
  const topicOf = (i) => topics.find((x) => x.of.includes(i));

  // ---- How each went ----------------------------------------------------------------------------------------------
  const given = (i) => t.answers[i] !== null;
  const results = []; // once it is handed in, for each question as the page marks it: { right, said, truth, counts, why, near, because }
  const right = (i) => results[i].right || t.counted[i];
  // 'ok', 'miss', 'decide' (a right answer is in it, with words the page can't judge: the student says whether it means the same),
  // 'unsure' (right, but they said not sure) or 'open' (not answered).
  const stateOf = (i) => (!given(i) ? 'open' : !right(i) ? (results[i].may ? 'decide' : 'miss') : t.unsure[i] ? 'unsure' : 'ok');
  const toSee = () => all.filter((i) => stateOf(i) !== 'ok');
  const LISTS = { miss: 'missed', open: 'missed', unsure: 'unsure', decide: 'unchecked' };
  const count = (list) => {
    const of = (state) => list.filter((i) => stateOf(i) === state).length;
    return { right: list.filter((i) => results[i].right).length, counted: list.filter((i) => t.counted[i]).length, decide: of('decide'), tried: list.length - of('open'), open: of('open'), unsure: of('unsure') };
  };
  // In words: how many are right of the ones they answered, and apart from those how many they counted as right themselves.
  // What was left open is not called wrong. you: who counted, by who says it.
  const told = ({ right, counted, decide, tried, open, unsure }, you = 'you') => [tried && `${right} of ${tried} correct`, counted && `${counted} counted by ${you}`, decide && `${decide} to decide`, open && `${open} left open`, unsure && `${unsure} not sure`].filter(Boolean);
  // The same where it shows: a line ends between two of them, not inside one.
  const shown = (words, between) => words.map((some) => some.replaceAll(' ', '\u00a0')).join(between);
  // Beside a topic's marks, which show each of its questions: how many are right, and at most one thing more. All of it is there
  // for a screen reader, which has no marks.
  const inShort = (x) => [el('span', { className: 'sr-only' }, told(x).join(', ')), el('span', { ariaHidden: 'true' }, shown(told(x).slice(0, 2), ', '))];
  // The topics, the one to go over first on top: the smallest share right of what they answered, then the most they were
  // not sure of. So those with nothing against them but questions left open (ahead) come after these, and last those they know.
  const share = (x) => (x.tried ? (x.right + x.counted) / x.tried : 1);
  const byTopic = () =>
    topics
      .map((topic, k) => {
        const c = count(topic.of);
        const marks = topic.of.map(stateOf).map((state) => ({ open: 'todo', decide: 'unsure' }[state] ?? state));
        return { ...topic, k, ...c, marks, knows: c.right + c.counted === topic.of.length && !c.unsure, ahead: c.open > 0 && c.right + c.counted === c.tried && !c.unsure };
      })
      .sort((x, y) => x.knows - y.knows || share(x) - share(y) || y.unsure - x.unsure || y.tried - x.tried || x.k - y.k);

  // ---- The opening card -------------------------------------------------------------------------------------------
  // Its subject, its size and its level. Not its topics: "Backside attack" on the first card can answer the first question.
  const opening = makeStep({ kind: 'intro', id: 'goal', title: 'Start', heading: subject });
  opening.what = () => kit.size;
  opening.went = () => (opening.seen ? { mark: 'done', word: 'seen' } : null); // built or not: a test the browser kept opens further on
  opening.build = () => {
    const { c } = opening;
    opening.cell.classList.add('opening');
    c.eyebrow('Test');
    c.body.append(el('p', { className: 'eyebrow plan-h' }, kit.size), el('p', { className: 'rules' }, `${RULES} You can skip, go back, or hand it in early.${kit.startsOver ? ' If you close this page or load it again, the test starts over.' : ''}`));
    opening.refresh = () => {
      if (t.done) c.primary('See how it went', () => go(last));
      else if (t.answers.some((v) => v !== null)) c.primary('Go on', () => go(cards[t.answers.indexOf(null)] ?? last));
      else c.primary('Start');
    };
    opening.refresh();
  };

  // ---- A question -------------------------------------------------------------------------------------------------
  let fromEnd = false; // the question is open from the last card, and the way on leads back there
  const looked = new Set(); // the answers looked at since it was handed in
  let browsing = false; // with nothing to go over, they go through all the answers
  const cards = questions.map((q, i) => {
    const step = makeStep({ kind: 'question', id: `question-${i + 1}`, title: `Question ${i + 1}`, acts: true });
    step.label = String(i + 1); // its number in the lists of steps; on its card the heading has it
    step.name = () => `question ${i + 1} of ${n}`;
    step.says = () => (t.done ? `Question ${i + 1}, ${step.went().word}` : `Question ${i + 1} of ${n}`);
    step.what = () => (step.seen || given(i) || t.done ? clip(plain(q.q), 90) : ''); // one they have not opened yet is not told
    // Until it is handed in an answer has no mark, only a dot.
    step.went = () => {
      if (!t.done) return t.unsure[i] ? { mark: 'unsure', word: 'not sure' } : given(i) ? { mark: 'given', word: 'answered' } : { mark: null, word: 'not answered' };
      return { ok: { mark: 'right', word: 'correct' }, miss: { mark: 'wrong', word: 'not quite' }, decide: { mark: 'unsure', word: 'you decide' }, unsure: { mark: 'unsure', word: 'not sure' }, open: { mark: 'open', word: 'left open' } }[stateOf(i)];
    };
    step.build = () => {
      const { c } = step;
      const v = (step.v = kit.view(i));
      if (given(i)) v.put(t.answers[i]);
      const of = el('span', { className: 'of' }, ` of ${n}`); // what counts once it is handed in is how many there are to go over
      step.cell.querySelector('h2 .words').append(of);
      const doubt = el('input', { type: 'checkbox', checked: t.unsure[i] });
      const tick = el('label', { className: 'tick doubt' }, doubt, 'Not sure');
      const rules = short && !i ? el('p', { className: 'rules' }, RULES) : null; // it has no opening card to say so
      c.body.append(...[rules, v.node, tick].filter(Boolean));
      const off = () => v.unread?.() ?? '';
      v.onChange = () => {
        t.answers[i] = v.value();
        c.gate(off());
        progress();
      };
      doubt.addEventListener('change', () => {
        t.unsure[i] = doubt.checked;
        progress();
      });
      const back = i ? on(btn('Back'), () => go(cards[i - 1])) : short ? on(btn('Back to the lesson'), () => short.back()) : null;
      const toResults = on(btn('Results'), () => go(last));
      let settled = false;
      const settle = () => {
        settled = true;
        for (const part of [of, tick, rules]) part?.remove();
        showAnswer(step, i, q);
      };
      step.refresh = () => {
        if (!t.done) {
          c.secondary(paced() && !fromEnd ? back : null);
          if (fromEnd) c.primary('Back to hand in', () => go(last), off());
          else c.primary(i === n - 1 ? 'Finish' : 'Next', undefined, off());
          return;
        }
        if (!settled) settle();
        if (kit.isOpen(step)) looked.add(i);
        // From one to go over to the next. With nothing to go over, all of them, to look at; but not from the last miss, which
        // they have just counted as right themselves.
        const list = toSee().length ? toSee() : browsing || !t.counted.includes(true) ? all : [];
        const at = toSee().indexOf(i);
        const next = list.find((k) => k > i);
        c.eyebrow(at < 0 ? '' : `${at + 1} of ${list.length} to go over · `, rich(topicOf(i).name));
        c.secondary(paced() && next !== undefined ? toResults : null);
        if (!paced()) c.primary('Continue'); // on one page they are all in view
        else if (next === undefined) c.primary('Back to the results', () => go(last));
        else c.primary('Next', () => go(cards[next]));
      };
      c.asks = () => {
        const r = results[i];
        if (stateOf(i) === 'decide') {
          return {
            about: `Question ${i + 1} of ${n} is ${closed(quoted(q.q))} I answered ${closed(quoted(clip(r.said, 200)))} The page can’t tell if that means the same as its answer, ${closed(quoted(clip(r.truth, 200)))}`,
            list: [['Does my answer mean the same?', 'Check it against the sources and tell me plainly.'], 'Why is that the right answer?', 'Can you ask me another one like this?'],
          };
        }
        const about = checkAsks(`Question ${i + 1} of ${n} is ${closed(quoted(q.q))}`, given(i) ? r : null, true);
        return {
          about: given(i) ? sentences(about.about, t.counted[i] ? 'I counted it as right myself, because I think it means the same.' : '') : `Question ${i + 1} of ${n} is ${closed(quoted(q.q))} I left it open. The answer was ${closed(quoted(clip(r.truth, 200)))}${r.counts && ` ${r.counts}`}`,
          list: [about.list[0], ...(stateOf(i) === 'miss' || t.counted[i] ? [['Could my answer be right too?', 'Check it against the sources and tell me plainly.']] : []), ...about.list.slice(1)],
        };
      };
    };
    return step;
  });
  const go = (step) => jump([...head, ...cards, last].indexOf(step));

  // The answer on its card, once the test is handed in: the student's own, marked, and the right one, with why. The options
  // that are neither go, so that the reason stands close under the two; and of a question left open the empty box, or the
  // order it was dealt in, which was never the student's.
  function showAnswer({ c, v }, i, q) {
    const r = results[i];
    if (given(i)) v.mark(marked(i));
    v.lock();
    if (!right(i)) v.reveal();
    v.narrow(given(i));
    v.look?.tell?.();
    explain({ c, v }, i, q);
  }
  const marked = (i) => ({ ...results[i], right: right(i), decide: stateOf(i) === 'decide', sure: stateOf(i) === 'unsure' ? 'guess' : null });
  function explain({ c, v }, i, q) {
    const r = results[i];
    const state = stateOf(i);
    // Whether the right one is on the card already: among the options, by the parts of a drawing, or as their own.
    const shows = Boolean(q.options) || (q.kind === 'label' && given(i)) || r.right;
    // An order as a list, a line for each: in one line its items run into each other.
    const answer = shows ? null : q.items ? el('div', {}, el('p', {}, el('b', {}, 'The right order')), el('ol', {}, ...q.items.map((item) => el('li', {}, rich(item))))) : el('p', {}, el('b', {}, 'The answer is '), rich(ended(r.truth)));
    const steps = q.solution ? el('ol', {}, ...q.solution.map((line) => el('li', {}, rich(line)))) : null;
    // What a page reads of a word or a number can fall short of what was meant, and the student knows what they meant. Not where
    // it can't mean the same (near, by the question's view). They can take it back.
    const mine = t.counted[i] ? btn('Undo', 'compact') : (state === 'miss' && r.near) || state === 'decide' ? btn('Mine means the same', 'compact') : null;
    if (mine) on(mine, () => {
      t.counted[i] = !t.counted[i];
      v.mark(marked(i));
      c.clear();
      explain({ c, v }, i, q)?.focus({ preventScroll: true });
      for (const step of [cards[i], last]) step.refresh?.(); // the results may not have been drawn yet: a page opened again on a question
      progress();
      tell({ type: 'test', handedIn: true });
      say(t.counted[i] ? 'Counted as correct.' : 'Not counted as correct any more.');
    });
    // It is there as its card opens, which has its heading read and its top in view: nothing here moves the page.
    c.leaving = true;
    c.tell(
      { ok: 'right', miss: 'wrong', decide: 'unsure', unsure: 'unsure', open: 'open' }[state],
      t.counted[i] ? 'Counted as correct' : { ok: 'Correct', miss: 'Not quite', decide: 'Does yours mean the same?', unsure: 'Correct, but you weren’t sure', open: 'You left this one open' }[state],
      state !== 'miss' ? null : q.kind === 'order' ? `${t.answers[i].filter((item, k) => item === k).length} of ${q.items.length} in the right place.` : r.why,
      r.note, // how a share in its other form was read
      answer,
      shows ? null : r.counts,
      r.may ? mine : null, // right under what it is to be held against
      r.because ? c.reason(r.because, { lead: 'Why?' }) : null,
      steps,
      v.figure?.(),
      r.may ? null : mine,
      c.more([v.fold?.()], kit.sources(i)),
    );
    c.leaving = false;
    return mine;
  }

  // ---- Handing it in, and how it went ------------------------------------------------------------------------------
  const last = makeStep({ kind: 'results', id: 'results', title: 'Hand in', acts: true });
  const heading = (text) => {
    const words = last.cell.querySelector('h2 .words');
    if (words.textContent !== text) words.textContent = text;
  };
  last.name = () => (t.done ? 'results' : 'hand in');
  last.says = () => last.cell.querySelector('h2').textContent;
  last.what = () => (t.done ? 'How each topic went' : 'All the marks come then');
  last.went = () => ({ mark: null, word: t.done ? '' : 'not handed in' });
  last.build = () => {
    const { c } = last;
    const box = el('div', { className: 'results' });
    c.body.append(box);
    // Its rows are drawn again only as they change: the keyboard, and what became of a message under one, stay.
    const button = (key, words, name, press) => {
      const b = on(btn(words, 'compact'), press);
      b.setAttribute('aria-label', name);
      b.dataset.step = key;
      return b;
    };
    const backOne = on(btn('Back'), () => go(cards.at(-1)));
    const toLesson = short ? on(btn('Back to the lesson'), () => short.back()) : null;
    const ways = kit.ways?.(c);
    const comeBack = ways && on(btn('Come back tomorrow'), ways.press);

    // Before: what is still open, and what they were not sure of, each a press away.
    const before = () => {
      const open = all.filter((i) => !given(i));
      const doubts = all.filter((i) => given(i) && t.unsure[i]);
      const numbers = (words, list) =>
        list.length
          ? [el('dt', {}, words), el('dd', {}, ...list.map((i) => button(`question-${i + 1}`, String(i + 1), `Question ${i + 1}`, () => {
              fromEnd = paced();
              go(cards[i]);
            })))]
          : [];
      const still = [...numbers('Not answered', open), ...numbers('Not sure', doubts)];
      heading(open.length ? `${n - open.length} of ${n} answered` : `All ${n} answered`);
      fill(box, [...(still.length ? [el('dl', { className: 'still' }, ...still)] : []), el('p', { className: 'rules' }, 'Once you hand it in, you see how it went and why each answer is right.')]);
      c.secondary(paced() ? backOne : null);
      c.primary('Hand in', handIn, open.length === n ? 'Answer at least one first' : '');
    };

    const after = () => {
      const list = byTopic();
      const weak = list.filter((x) => !x.knows);
      last.title = 'Results';
      const summed = weak.length > 0 || t.counted.includes(true); // not all correct by the page's own marks
      heading(summed ? 'Results' : `All ${n} correct`);
      const words = (x) => el('span', { className: 'words' }, el('span', { className: 't', dir: 'auto' }, rich(x.name)), el('span', { className: 'caption' }, track(x.marks), ...inShort(x)));
      // On to a short lesson from Claude; or, after a lesson, back to its step, which is still here.
      const row = (x) => {
        const to = short
          ? button(`topic-${x.k}`, `Step ${x.step}`, `Go to step ${x.step}, ${plain(x.name)}`, () => short.back(x.of.find((i) => stateOf(i) === 'miss') ?? x.of.find((i) => stateOf(i) !== 'ok')))
          : button(`topic-${x.k}`, 'Teach me', `Teach me ${plain(x.name)}`, (e) => teach(x, e.currentTarget));
        return el('li', {}, words(x), to);
      };
      const group = (title, rows) => (rows.length ? [el('h3', { className: 'eyebrow' }, title), el('ul', { className: 'by-topic' }, ...rows)] : []);
      fill(box, [
        ...(summed ? [el('p', { className: 'caption score' }, shown(told(count(all)), '\u00a0· '))] : []),
        ...group('Go over these', weak.filter((x) => !x.ahead).map(row)),
        ...group('Left open', weak.filter((x) => x.ahead).map(row)),
        // Whatever was missed: with its question right, nothing else on the way through would say it.
        ...(toChange ? [el('h3', { className: 'eyebrow' }, toChange.title), el('ul', { className: 'to-change' }, ...toChange.list.map((x) => el('li', {}, el('p', { dir: 'auto' }, rich(x.text)), x.cites())))] : []),
        ...(short && weak.length ? [] : group('What you know', list.filter((x) => x.knows).map((x) => el('li', {}, words(x))))),
      ]);
      // The answers first, which are here already; once they were looked at, what Claude can do next.
      const see = toSee();
      const unread = see.some((i) => !looked.has(i));
      ways?.sync();
      comeBack?.setAttribute('aria-expanded', String(ways.isOpen()));
      c.secondary(toLesson ?? (see.length && !unread && ways?.offers() ? comeBack : null));
      if (unread) {
        c.primary(see.length === 1 ? 'See the answer' : `See the ${see.length} answers`, () => {
          if (!paced()) see.forEach((i) => looked.add(i)); // they are all on the page
          go(cards[see[0]]);
          last.refresh();
        });
      } else if (short) c.primary('Ten new ones from Claude', () => short.more(c.acts));
      else if (weak.length) c.primary([`Teach me “${plain(weak[0].name)}”`, 'Teach me the first topic'], () => teach(weak[0], c.acts));
      else c.primary('See the answers', () => ((browsing = true), go(cards[0])));
      if (leaves && !unread && (short || weak.length)) c.aside(leaves);
      c.asks = () => ({
        about: sentences(`My results are ${told(count(all), 'me').join(', ')}. This is how each ${short ? 'step' : 'topic'} went.`, ...list.map((x) => `${quoted(x.name)}, ${told(x, 'me').join(', ')}.`)),
        list: [...(weak.length ? ['What should I go over first, and why?'] : ['What should I learn next?']), ['Make me a plan until my exam.', 'Ask me first when it is and how long I have a day.'], ...(all.filter((i) => stateOf(i) === 'miss').length > 1 ? ['What do my mistakes have in common?'] : [])],
      });
    };
    const handIn = () => {
      grade();
      t.done = true;
      fromEnd = false;
      progress();
      if (!paced()) for (const step of cards) step.refresh();
      const [first] = byTopic();
      tell({ type: 'test', handedIn: true });
      go(last);
      if (!first.knows) say(`${told(count(all)).join(', ')}. Go over this first. ${plain(first.name)}`);
    };
    last.refresh = () => {
      if (kit.isOpen(last)) fromEnd = false;
      if (t.done) after();
      else before();
    };
  };

  // Marks them all. What the student counted as right by their own word stays so, where they could.
  function grade() {
    questions.forEach((q, i) => {
      kit.build(cards[i]);
      const r = cards[i].v.grade();
      // How near is near enough is said here with every rounded answer: a test has no second try that it would help.
      const counts = q.kind === 'number' && q.tolerance ? `Anything from ${countsFrom(q.answer, q.tolerance)} counts.` : '';
      results[i] = { ...(given(i) ? r : { said: null, truth: r.truth, why: '', right: false }), counts, because: q.because ?? null };
      t.counted[i] &&= !results[i].right && Boolean(results[i].near);
    });
  }

  // One press: a short lesson on a topic, asked for in the chat, with what went wrong there. What became of the message shows
  // under what was pressed (from).
  function teach(x, from) {
    const next = byTopic().find((y) => !y.knows && y.k !== x.k);
    const each = x.of.filter((i) => stateOf(i) !== 'ok').slice(0, 4).map((i) => ({ n: i + 1, q: questions[i].q, state: stateOf(i), said: results[i].said, truth: results[i].truth, counts: results[i].counts }));
    post([{ type: 'text', text: teachAsk({ topic: x.name, subject, got: x.tried ? told(x, 'me').join(', ') : '', each, next: next?.name, alone: Boolean(leaves) }) }], tutorNote(from));
  }

  const head = short ? [] : [opening];
  return {
    // What they gave, for the browser to keep (kept.js), and the same put back, before the first card is drawn.
    state: () => structuredClone(t),
    putBack(kept) {
      const { answers, unsure, counted, done } = kept;
      Object.assign(t, { answers, unsure, counted });
      if (!done) return;
      grade();
      t.done = true;
    },
    steps: [...head, ...cards, last],
    running: () => !t.done,
    answered: () => all.filter(given).length,
    // What was missed, left open, not sure of or not decided, for a message that asks for more on it. list: which of the three
    // lists to come back to it is in: 'missed', 'unsure', or 'unchecked' where a right answer may be meant, which is no miss.
    missed: () => (t.done ? toSee().map((i) => ({ i, state: stateOf(i), list: LISTS[stateOf(i)], said: results[i].said })) : []),
    // The same as { list, q, rank }, to come back to another day: 0 for a mistake they were sure of, 1 for another, 3 for one
    // left open.
    toComeBack: () => (t.done ? toSee().map((i) => ({ list: LISTS[stateOf(i)], q: questions[i].q, rank: { miss: t.unsure[i] ? 1 : 0, open: 3 }[stateOf(i)] ?? 2 })) : []),
    score: (you) => told(count(all), you).join(', '),
    // What Claude can read of it. Until it is handed in, only how many are answered: no question, no topic and no answer.
    snapshot() {
      if (!t.done) return { handedIn: false, answered: `${all.filter(given).length} of ${n}` };
      const numbers = (list) => list.map((i) => i + 1);
      const [decide, unsure, open, counted] = [all.filter((i) => stateOf(i) === 'decide'), all.filter((i) => stateOf(i) === 'unsure'), all.filter((i) => stateOf(i) === 'open'), all.filter((i) => t.counted[i])];
      return {
        handedIn: true,
        results: told(count(all), 'the student').join(', '),
        [short ? 'steps' : 'topics']: byTopic().map((x) => `${x.name}: ${told(x, 'the student').join(', ')}`),
        missed: all.filter((i) => stateOf(i) === 'miss').map((i) => ({ question: i + 1, topic: topicOf(i).name, q: questions[i].q, said: results[i].said, answer: results[i].truth, ...(results[i].counts ? { counts: results[i].counts } : {}) })),
        // A right answer stands in these, with more words: whether they mean the same the student has not said yet.
        ...(decide.length ? { toDecide: decide.map((i) => ({ question: i + 1, said: results[i].said, answer: results[i].truth })) } : {}),
        ...(unsure.length ? { notSure: numbers(unsure) } : {}),
        ...(open.length ? { leftOpen: numbers(open) } : {}),
        // Marked wrong by the page, and right by the student's own word: worth a look.
        ...(counted.length ? { countedRightByTheStudent: counted.map((i) => ({ question: i + 1, said: results[i].said, answer: results[i].truth, ...(results[i].counts ? { counts: results[i].counts } : {}) })) } : {}),
      };
    },
  };
}
