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
    needs: 'Apple, Outlook and others: a file to open.',
    there: (caps) => Boolean(caps.downloadFile),
    start: (host, given, when) => host.downloadFile({ contents: [{ type: 'resource', resource: { uri: `file:///${FILE.name}`, mimeType: FILE.type, text: calendarFile(given, when) } }] }, PATIENT),
    then: (own) => `Open the file and save the event. ${own ? 'On the day, paste the words in it into a new chat with Claude on this computer.' : 'On the day, press the link in it.'}`,
  },
  claude: { sign: 'ask', name: 'Ask Claude to remind me', needs: 'Needs a paid plan, or your calendar connected.' },
};

/**
 * c: the card. kit: the page's own parts, and host(); takesText(capability); given(), what comeback.js makes the words from,
 * or null where the student can't be brought back; days(), after how many; changed(), as the card's foot has to be drawn
 * again; show(part), to bring it into view, and sent(part), once a message went; held(list), the list that is open now, or null; and free(node), before what is in it goes.
 * Gives offers(): whether there is a way here and none was taken yet; label(), press() and off() for the button that offers
 * them, off being why it is off; isOpen(), first() and close() for the list.
 */
export function waysBack(c, kit) {
  const { el, btn, on, icon, eyebrow, host, takesText, given, days, post, noteOn, show, sent, changed, held, free } = kit;
  const node = el('div', { className: 'ways', role: 'group', hidden: true });
  c.acts.before(node);
  let when = null; // the hour, settled as they are offered, so that all of them say the same
  let screen = null; // 'list', or 'then': what comes next, once one is taken
  let taken = false; // one of them went through
  let last = null; // the one pressed last: only its answer counts
  let after = null; // what 'then' shows
  const waiting = new Set(); // those Claude is still asking about

  const caps = () => host()?.getHostCapabilities?.() ?? {};
  const ways = () => (given() ? Object.keys(WAYS).filter((way) => (way === 'claude' ? takesText(caps().message) : WAYS[way].there(caps()))) : []);
  const heading = () => Object.assign(eyebrow(`Remind me ${daySaid(when)}`), { id: `${c.step.id}-ways` });

  function draw(...parts) {
    free(node);
    node.replaceChildren(...(parts.length ? [heading(), ...parts] : []));
    node.setAttribute('aria-labelledby', `${c.step.id}-ways`);
    node.hidden = !parts.length;
    held(screen === 'list' ? api : null);
  }
  let status = null; // in the list: what became of the one pressed
  const list = () => {
    screen = 'list';
    status = el('p', { className: 'small-note', role: 'status' });
    draw(
      ...ways().map((way) => {
        const row = el('button', { type: 'button', className: 'btn-row' }, icon(WAYS[way].sign), el('span', { className: 'words' }, el('span', { className: 't' }, WAYS[way].name), el('span', { className: 'caption' }, WAYS[way].needs)), icon('arrow'));
        row.dataset.way = way;
        return on(row, () => take(way));
      }),
      status,
    );
  };
  const then = () => {
    screen = after ? 'then' : null;
    draw(...(after ? [after, ...(ways().length > 1 ? [on(btn('Another way', 'compact'), open)] : [])] : []));
  };
  function open() {
    if (!when || when <= new Date()) when = whenBack(days());
    list();
    changed();
    node.querySelector('button').focus({ preventScroll: true });
    show(node);
  }

  async function take(way) {
    last = way;
    if (waiting.has(way)) return way === 'claude' ? undefined : noteOn(status, ALLOW); // Claude is asking already: once will do
    waiting.add(way);
    let ok = false;
    try {
      if (way === 'claude') {
        after = el('p', { className: 'small-note said', ariaLive: 'polite' });
        then();
        taken = true; // the foot changes at once, and back if it did not go
        changed();
        c.refocus();
        ok = await post([{ type: 'text', text: askClaude(given(), when) }], after);
      } else {
        noteOn(status, ALLOW);
        ok = !(await WAYS[way].start(host(), given(), when))?.isError;
      }
    } catch {
      // no answer in all that time, or a chat that can't after all
    }
    waiting.delete(way);
    if (last !== way) return; // they have taken another since
    if (way === 'claude') taken = Boolean(ok); // where it did not go, its note says so
    else if (ok) {
      taken = true;
      after = el('p', { className: 'small-note said', role: 'status' }, WAYS[way].then(given().local));
      then();
    } else if (screen === 'list') noteOn(status, 'It didn’t open. Try it again, or pick another way.');
    if (!node.isConnected) return; // another page has the place: the card is drawn afresh as they come back to it
    changed();
    if (way === 'claude') return sent(node);
    if (!ok) return;
    c.refocus();
    show(node);
  }

  const api = {
    offers: () => !taken && ways().length > 0,
    label: () => (days() === 1 ? 'Come back tomorrow' : `Come back in ${days()} days`),
    press() {
      if (screen === 'list') return api.close();
      when = whenBack(days());
      const all = ways();
      // Claude's app has a way on every plan: a reminder on an iPhone, an event on Android.
      if (all.includes('claude') && host().getHostContext?.()?.platform === 'mobile') return void take('claude');
      if (all.length === 1 && all[0] === 'claude') return void take('claude');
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
  };
  return api;
}
