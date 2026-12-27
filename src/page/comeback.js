// Coming back tomorrow. A chat forgets the lesson and our server sends nothing by itself, so the student's own calendar, or
// Claude, keeps the words that bring three new questions on what they missed: which research it is, and what those questions
// asked. Here are the hour, the words, a link that opens Google Calendar filled in, a file for any other calendar, and the
// message that asks Claude to see to it. There is no page in here: lesson.js offers them.
import { claudeAddress, inAddress } from './alone.js';
import { cleanText } from '../lesson/check.js';
import { onOneLine } from '../lesson/lines.js';

// What comes up on the day. It may show on a locked phone or in a calendar others see, so it names no subject.
export const TITLE = '3 review questions in Claude';
const MINUTES = 15;
const NAMED = 3; // of the questions missed, not sure of or not checked
// The letters a question may take: the first that leaves room for all of the words.
const ROOMS = [300, 240, 190, 150, 120, 100, 80, 60, 45, 30, 20];
const LINK = 1900; // the longest link to Google: one of 2,440 letters is said to have been turned away
const [EARLY, LATE] = [9, 20]; // the hours a reminder may come between

/** So many days from now at this hour, to the quarter, but never before 9 or after 20 o'clock. By the clock on the wall there. */
export function whenBack(days, now = new Date()) {
  const quarter = Math.floor(now.getMinutes() / 15) * 15;
  const [h, m] = now.getHours() < EARLY ? [EARLY, 0] : now.getHours() >= LATE ? [LATE, 0] : [now.getHours(), quarter];
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h, m);
}
// "Saturday", "December 26" and "4:15 PM", in the page's own language.
const say = (when, how) => when.toLocaleString('en-US', how).replace(/\s/g, ' ');
export const daySaid = (when) => `${say(when, { weekday: 'long' })} at ${say(when, { hour: 'numeric', minute: '2-digit' })}`;

// ---- A question in few letters -------------------------------------------------------------------------------------------

// A text on one line, without the marks of code; its quotes made single and its long signs short, as each of those takes nine
// letters in an address. So nothing in it can close the straight quotes it is put in.
const SHORT = [[/[“”„‟«»＂"]/g, "'"], [/[‘’‚‛]/g, "'"], [/…/g, '...'], [/[‐‑‒–—−]/g, '-'], [/`/g, ''], [/\s+/g, ' ']];
const straight = (text) => SHORT.reduce((t, [sign, to]) => t.replace(sign, to), onOneLine(cleanText(text))).trim();
// Its sentences. A full stop after a short form (e.g., vs., Fig.) or a single letter ends none.
const ENDS = /(?<!(?:^|[\s(])(?:e\.g|i\.e|vs|approx|ca|cf|fig|no|dr|mr|mrs|ms|st|\p{L}))[.!?؟]+['")\]]*(?=\s|$)|[。！？]+[」』']*/giu;
function sentencesOf(text) {
  const all = [];
  let from = 0;
  for (const end of text.matchAll(ENDS)) {
    const to = end.index + end[0].length;
    all.push(text.slice(from, to).trim());
    from = to;
  }
  return [...all, text.slice(from).trim()].filter(Boolean);
}
const ASKS = /[?？؟]['")\]」』]*$/;
// Chinese, Japanese and Thai put no spaces between their words: there two letters count as one.
const wordsIn = (text) => (/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]/u.test(text) ? Math.ceil([...text].length / 2) : text.split(' ').length);
const bare = (text) => text.replace(/[\s,;:.。、，([{-]+$/u, '');
// The first of a text's letters, at most max, and the last of them: whole words. The first don't end on a word or two of a
// sentence that is cut, which say nothing.
function startOf(text, max) {
  if (text.length <= max) return bare(text);
  const cut = text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '');
  const whole = text[cut.length] === ' ' ? cut : cut.replace(/\s\S{0,24}$/, '');
  const parts = sentencesOf(whole);
  if (!/[.!?؟。！？]['")\]」』]*$/.test(parts.at(-1)) && wordsIn(parts.at(-1)) <= 2) parts.pop();
  return bare(parts.join(' '));
}
const endOf = (text, max) => text.slice(-max).replace(/^[\uDC00-\uDFFF]/, '').replace(/^\S{0,24}\s/, '');

/**
 * A question in about so many letters (room): whole where it is that short. Else the sentence that asks, which a cut at the end
 * would lose, and of those before it the nearest, as many as fit: they say what it asks about. "..." stands for what is left out.
 */
export function inShort(question, room = ROOMS[0]) {
  const text = straight(question);
  if (text.length <= room) return text;
  const parts = sentencesOf(text);
  const asks = parts.findLastIndex((part) => ASKS.test(part));
  const at = asks < 0 ? parts.length - 1 : asks;
  const half = Math.floor(room / 2);
  const ask = parts[at].length <= 1.5 * room ? parts[at] : `${startOf(parts[at], half)}... ${endOf(parts[at], half)}`;
  let from = at; // the first sentence that is told whole
  let said = ask;
  const joined = (k) => `${k > 1 ? '... ' : ''}${parts[k - 1]} ${said}`;
  while (from > 0 && joined(from).length <= room) said = `${parts[--from]} ${said}`;
  const left = room - said.length - 4 - (from > 1 ? 4 : 0);
  // The nearest is too long by itself: how it begins. With none before it, what the question asks about stands after it, such as code.
  const start = from === at && from > 0 && left >= 15 ? startOf(parts[from - 1], left) : '';
  const after = !at && left >= 15 ? startOf(parts.slice(1).join(' '), left) : '';
  if (start) return `${from > 1 ? '... ' : ''}${start}... ${said}`;
  return `${from > 0 ? '... ' : ''}${said}${after && ` ${after}...`}`;
}
// A step with a task and no question: its name whole, and the task in the room that leaves.
function told(asked, room) {
  if (typeof asked === 'string') return inShort(asked, room);
  const name = straight(asked.name);
  const task = room > asked.name.length + 20 && inShort(asked.task, room - asked.name.length - 2);
  return task ? `${name}${/[.!?]$/.test(name) ? '' : '.'} ${task}` : name;
}
// "a", "b" and "c": in quotes, as nothing in one can close them.
function listed(all) {
  const each = all.map((words) => `"${words}"`);
  return [each.slice(0, -1).join(', '), each.at(-1)].filter(Boolean).join(' and ');
}

// ---- The words, and where they go ----------------------------------------------------------------------------------------

/**
 * What the student sends in a new chat. given: { topic, research, missed, unsure, unchecked, local }: the lesson's subject, the id
 * of its research, the questions to come back to, and whether only this computer has the research. Those are three lists, named
 * in this order: missed, the surest mistake first; unsure, right but not sure of; and unchecked, answered where the page could not
 * check it. All are empty after a set that was all right. A question is a text, or { name, task } for a step that asks none. The
 * id stands near the start, so that a program which cuts long text does not lose it. fits says whether there is room for the
 * words: until there is, the questions are told in fewer letters, then the subject, and only then fewer of them.
 */
export function wordsBack(given, fits = (words) => claudeAddress(words) !== null) {
  const most = Math.min(NAMED, AIMS.reduce((n, [list]) => n + (given[list]?.length ?? 0), 0));
  let words = '';
  for (let n = most; n >= 0; n--) {
    for (const letters of [200, 60, 30]) for (const room of n ? ROOMS : [0]) if (fits((words = put(given, n, letters, room)))) return words;
  }
  return words;
}
const AIMS = [['missed', 'what I missed'], ['unsure', 'what I got right but wasn\'t sure of'], ['unchecked', 'what the lesson page could not check']];
const begin = (research) => `Call research_plan with research ${research}, then practice.`;
// The words with n of the questions, the subject in so many letters and each question in so much room.
function put({ topic, research, ...lists }, n, letters, room) {
  const subject = straight(topic);
  const about = subject.length <= letters ? subject : `${startOf(subject, letters) || subject.slice(0, letters).replace(/[\uD800-\uDBFF]$/, '')}...`;
  let left = n;
  const aims = AIMS.flatMap(([list, what]) => {
    const named = (lists[list] ?? []).slice(0, left);
    left -= named.length;
    return named.length ? [`${what}, ${listed(named.map((q) => told(q, room)))}`] : [];
  });
  return `Give me 3 new questions on "${about}". ${begin(research)}${aims.map((aim, i) => `${i ? '. And' : ' Aim'} at ${aim}`).join('')}`;
}

const HERE = 'Paste this into a new chat with Claude on the computer you learnt it on.';
const stamp = (when) => when.toISOString().replace(/[-:]|\.\d+/g, ''); // 20261226T151500Z
const until = (when) => new Date(when.getTime() + MINUTES * 60 * 1000);
const inHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Google Calendar's form for a new event, filled in: private, and not marking the student as busy. They press Save there. The words
 * stand in it twice, in the link to Claude and to copy, where they fit so without a cut. Else the link has all the room, and
 * under it stands only what they can write by hand.
 */
export function googleLink(given, when) {
  const link = (details) => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${inAddress(TITLE)}&dates=${stamp(when)}/${stamp(until(when))}&icc=PRIVATE&crm=AVAILABLE&details=${inAddress(details)}`;
  const own = (words) => link(`${HERE}<br><br>${inHtml(words)}`);
  const open = (words, under) => link(`<a href="${claudeAddress(words)}">Open Claude with my 3 questions</a>, then press send.<br><br>${under}`);
  const twice = (words) => open(words, `Or paste this into a new chat with Claude.<br>${inHtml(words)}`);
  const once = (words) => open(words, `If it opens empty, write this.<br>Give me 3 new questions. ${begin(given.research)}`);
  const fits = (made) => (words) => made(words).length <= LINK;
  if (given.local) return own(wordsBack(given, fits(own)));
  const whole = wordsBack(given);
  return fits(twice)(whole) ? twice(whole) : once(wordsBack(given, (words) => claudeAddress(words) !== null && fits(once)(words)));
}

// A line of an .ics file (RFC 5545): at most 75 bytes a row, each further one after a space, and no letter cut in two.
function rows(line) {
  const all = [''];
  let bytes = 0;
  for (const letter of line) {
    const size = new TextEncoder().encode(letter).length;
    if (bytes + size > 75) {
      all.push(' ');
      bytes = 1;
    }
    all[all.length - 1] += letter;
    bytes += size;
  }
  return all.join('\r\n');
}
const inFile = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
export const FILE = { name: 'review-questions.ics', type: 'text/calendar' };
/** The same event as a file for any other calendar, with a reminder as it starts. id: a name nothing else has; now: when it is made. */
export function calendarFile(given, when, { id = crypto.randomUUID(), now = new Date() } = {}) {
  const words = wordsBack(given);
  const address = given.local ? null : claudeAddress(words);
  const says = given.local ? `${HERE}\n\n${words}` : `Open Claude with my 3 questions, then press send.\n${address}\n\nOr paste this into a new chat with Claude.\n${words}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//visualize-mcp//Come back//EN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(when)}`,
    `DTEND:${stamp(until(when))}`,
    `SUMMARY:${inFile(TITLE)}`,
    `DESCRIPTION:${inFile(says)}`,
    ...(address ? [`URL:${address}`] : []),
    'CLASS:PRIVATE',
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${inFile(TITLE)}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(rows).join('\r\n');
}

/** What the page asks Claude in this chat. What Claude has for it differs by app and plan, so the message names no one way. */
export function askClaude(given, when, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const on = `${say(when, { weekday: 'long', month: 'long', day: 'numeric' })} at ${say(when, { hour: 'numeric', minute: '2-digit' })}`;
  return [
    `Please remind me on ${on}${zone ? ` (${zone})` : ''}, or sooner if my exam is before that. Use what you have here, such as a task that runs once, a reminder, or a private calendar event. No alarm. Call it “${TITLE}”, and put these words in it as they are.`,
    wordsBack(given),
    given.local
      ? `In a reminder or an event, put this line over them. “${HERE}”`
      : 'In a reminder or an event, add a link that opens Claude with them typed in. It is https://claude.ai/new?q= and then the words, encoded.',
    'If you have none of these here, tell me in one line.',
  ].join('\n\n');
}
