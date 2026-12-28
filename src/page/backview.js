// Come back tomorrow, on the last card of a lesson, of a set of practice problems and of a test: over the card's foot, the ways
// this chat has to bring the student back, each with what it needs, and once one is taken what comes next. The words, the link
// and the file are comeback.js's.
//
// The page never says that a reminder is set, as it can't know: a yes to a link says neither that the tab opened nor that they
// pressed Save there, and what Claude makes of the message stands in the chat.
import { whenBack, daySaid, googleLink, calendarFile, askClaude, FILE } from './comeback.js';

// Claude's own question about a link or a file stands for as long as the student likes; the kit gives up after a minute.
const PATIENT = { timeout: 10 * 60 * 1000 };
const ALLOW = 'Allow it if Claude asks.';

const WAYS = {
  google: {
    sign: 'calendar',
    name: 'Google Calendar',
    needs: 'It opens filled in. You press Save.',
    there: (caps) => Boolean(caps.openLinks),
    start: (host, given, when) => host.openLink({ url: googleLink(given, when) }, PATIENT),
    then: (own) => `Press Save in the new tab. ${own ? 'On the day, paste the words in the event into a new chat with Claude on this computer.' : 'On the day, press the link in the event.'}`,
  },
  file: {
    sign: 'file',
    name: 'Another calendar',
    needs: 'A file to open in Apple, Outlook and others.',
    there: (caps) => Boolean(caps.downloadFile),
    start: (host, given, when) => host.downloadFile({ contents: [{ type: 'resource', resource: { uri: `file:///${FILE.name}`, mimeType: FILE.type, text: calendarFile(given, when) } }] }, PATIENT),
    then: (own) => `Open the file and save the event. ${own ? 'On the day, paste the words in it into a new chat with Claude on this computer.' : 'On the day, press the link in it.'}`,
  },
  // Claude's app has a way on every plan: a reminder on an iPhone, an event on Android.
  claude: { sign: 'ask', name: 'Ask Claude to remind me', needs: 'Needs a paid plan, or your calendar connected.', onPhone: 'A reminder or a calendar event.' },
};

/**
 * c: the card. kit: the page's own parts, and host(); takesText(capability); given(), what comeback.js makes the words from,
 * or null where there is nothing to come back for, or no way; days(), after how many; changed(), as the card's foot has to be
 * drawn again; show(part), to bring it into view, and sent(part), once a message went; held(list, open), whether this list is
 * the open one; and box(), the page's box for what became of a message (post), with free(node), before a part it stands in goes.
 * Gives offers(): whether there is a way here and none went through or is on its way to the chat; label() and press() for the
 * button that offers them; isOpen(), first() and close() for the list; and sync(), before the foot is drawn, as what was
 * missed may have changed.
 */
export function waysBack(c, kit) {
  const { el, btn, on, icon, eyebrow, host, takesText, given, days, post, say, noteOn, show, sent, changed, held, box, free } = kit;
  const node = el('div', { className: 'ways', role: 'group', hidden: true });
  c.acts.before(node);
  // What became of each way, from which all the rest is worked out. state: 'idle', 'waiting' (on Claude's question, or on the
  // way to the chat), 'done' or 'failed', at its last press; through: { text, when } once it went through, whatever comes of
  // another press; when: the hour it was pressed for.
  const is = Object.fromEntries(Object.keys(WAYS).map((way) => [way, { state: 'idle', through: null, when: null }]));
  let pressed = []; // the ways taken, the last one last
  let when = null; // the hour the list offers, settled as it opens, so that all of them say the same
  let screen = null; // 'list', or 'then': what comes next, once one is taken
  let note = null; // what became of the message to Claude, which post writes
  let status = null; // in the list: what became of the one pressed last

  const phone = () => host()?.getHostContext?.()?.platform === 'mobile';
  const caps = () => host()?.getHostCapabilities?.() ?? {};
  const ways = () => (given() ? Object.keys(WAYS).filter((way) => (way === 'claude' ? takesText(caps().message) : WAYS[way].there(caps()))) : []);
  const sending = () => is.claude.state === 'waiting';
  const taken = () => sending() || Object.values(is).some((one) => one.through);
  // The one the card tells of: the last that went through, or a message on its way.
  const told = () => pressed.findLast((way) => is[way].through || (way === 'claude' && sending()));
  const heading = (hour) => Object.assign(eyebrow(`Remind me ${daySaid(hour)}`), { id: `${c.step.id}-ways` });

  // The page's box stays under the note it belongs to, where that is still shown.
  function draw(...parts) {
    const under = node.contains(box()) && box().previousElementSibling === note && parts.includes(note) ? box() : null;
    if (!under) free(node);
    node.replaceChildren(...parts.flatMap((part) => (under && part === note ? [part, under] : [part])));
    node.setAttribute('aria-labelledby', `${c.step.id}-ways`);
    node.hidden = !parts.length;
    held(api, screen === 'list');
  }
  const outcome = () => {
    const { state, again } = is[pressed.at(-1)] ?? {};
    if (pressed.at(-1) === 'claude') return state === 'waiting' && again ? ALLOW : '';
    return state === 'waiting' ? ALLOW : state === 'failed' ? 'It didn’t open. Try it again, or pick another way.' : '';
  };
  const tellOutcome = () => screen === 'list' && (outcome() ? noteOn(status, outcome()) : (status.textContent = ''));
  // why: the note that says why the message has to wait.
  const list = (why = null) => {
    screen = 'list';
    status = el('p', { className: 'small-note', role: 'status' }, outcome());
    draw(
      heading(when),
      ...ways().map((way) => {
        const needs = (phone() && WAYS[way].onPhone) || WAYS[way].needs;
        const row = el('button', { type: 'button', className: 'btn-row' }, icon(WAYS[way].sign), el('span', { className: 'words' }, el('span', { className: 't' }, WAYS[way].name), el('span', { className: 'caption' }, needs)), icon('arrow'));
        row.dataset.way = way;
        return on(row, () => take(way));
      }),
      status,
      ...(sending() ? [note] : why ? [why] : []),
    );
  };
  const then = () => {
    const way = told();
    screen = way ? 'then' : null;
    if (!way) return draw();
    const { through, when: hour } = is[way];
    const shown = way === 'claude' && sending() ? { text: note, when: hour } : through;
    draw(heading(shown.when), shown.text, on(btn('Another way', 'compact'), open));
    sync();
  };
  function open() {
    if (!when || when <= new Date()) when = whenBack(days());
    list();
    changed();
    node.querySelector('button').focus({ preventScroll: true });
    show(node);
  }
  function sync() {
    const left = ways().length;
    if (!left && screen === 'list') then();
    const another = node.querySelector(':scope > .btn');
    if (another) another.hidden = left < 2;
  }
  const inSight = () => node.getClientRects().length > 0;
  const redraw = () => node.isConnected && changed(); // while another page has the place the card waits: it is drawn as they come back

  async function take(way) {
    const one = is[way];
    const before = pressed;
    pressed = [...pressed.filter((other) => other !== way), way];
    if (one.state === 'waiting') {
      one.again = true;
      return tellOutcome(); // Claude is asking already: once will do
    }
    if (when <= new Date()) {
      when = whenBack(days()); // the list was open past its hour
      if (screen === 'list') {
        const now = heading(when);
        node.querySelector('.eyebrow').replaceWith(now);
        say(now.textContent);
      }
    }
    const words = given();
    Object.assign(one, { state: 'waiting', again: false, when });
    if (way === 'claude') return askInChat(one, words, before);
    if (note && node.contains(note) && !sending()) {
      free(node);
      note.remove();
    }
    tellOutcome();
    let ok = false;
    try {
      ok = !(await WAYS[way].start(host(), words, when))?.isError;
    } catch {
      // no answer in all that time, or a chat that can't after all
    }
    one.state = ok ? 'done' : 'failed';
    if (ok) one.through = { text: el('p', { className: 'small-note said' }, WAYS[way].then(words.local)), when: one.when };
    const later = pressed.slice(pressed.indexOf(way) + 1).some((other) => is[other].through || is[other].state === 'waiting');
    if (!ok || later) {
      if (!later) tellOutcome();
      return redraw(); // they have taken another since: the card tells of that one
    }
    const had = screen === 'list';
    then();
    redraw();
    if (inSight()) say(one.through.text.textContent);
    if (!had || !node.isConnected) return; // they closed the list, and may be at something else
    c.refocus();
    show(node);
  }

  async function askInChat(one, words, before) {
    const mine = (note = el('p', { className: 'small-note said' }));
    then();
    redraw(); // the foot changes at once, and back if it did not go
    c.refocus();
    const ok = await post([{ type: 'text', text: askClaude(words, one.when) }], mine, { dropped: () => node.isConnected && !node.contains(mine), bare: 'It may not have reached the chat.' });
    one.state = ok ? 'done' : ok === null ? 'idle' : 'failed';
    if (ok) {
      if (!mine.isConnected) mine.textContent = 'Check the chat. Send it there if Claude asks.'; // post wrote it on the page they are on
      one.through = { text: mine, when: one.when };
    } else if (ok === null) {
      // Another message is still on its way, and nothing was sent: the ways again, with post's words on it.
      pressed = before;
      list(mine);
    } else if (!mine.isConnected && screen === 'then') then();
    tellOutcome();
    redraw();
    if (ok === null) {
      node.querySelector('[data-way="claude"]')?.focus({ preventScroll: true });
      show(node);
    } else if (ok && screen === 'then' && told() === 'claude') sent(node);
  }

  const api = {
    offers: () => !taken() && ways().length > 0,
    label: () => (days() === 1 ? 'Come back tomorrow' : `Come back in ${days()} days`),
    press() {
      if (screen === 'list') return api.close();
      when = whenBack(days());
      const all = ways();
      if (all.includes('claude') && (phone() || all.length === 1)) return void take('claude');
      open();
      if (all.length === 1) take(all[0]);
    },
    isOpen: () => screen === 'list',
    first: () => node.querySelector('.btn-row'),
    close({ refocus = true } = {}) {
      if (screen !== 'list') return;
      const had = node.contains(document.activeElement);
      then();
      changed();
      if (refocus && had) c.refocus();
    },
    sync,
  };
  return api;
}
