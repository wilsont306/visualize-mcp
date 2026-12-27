// Coming back tomorrow. A chat forgets the lesson and our server sends nothing by itself, so the student's own calendar, or
// Claude, keeps the words that bring three new questions on what they missed: which research it is, and how those questions
// began. Here are the hour, the words, a link that opens Google Calendar filled in, a file for any other calendar, and the
// message that asks Claude to see to it. There is no page in here: lesson.js offers them.
import { claudeAddress, inAddress } from './alone.js';
import { cleanText } from '../lesson/check.js';
import { onOneLine } from '../lesson/lines.js';

// What comes up on the day. It may show on a locked phone or in a calendar others see, so it names no subject.
export const TITLE = '3 review questions in Claude';
const MINUTES = 15;
const NAMED = 3; // of the questions missed or not checked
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
 * A question in about so many letters (room): whole where it is that short, else how it begins and the sentence that asks,
 * which a cut at the end would lose.
 */
export function inShort(question, room = 140) {
  const text = straight(question);
  if (text.length <= room) return text;
  const parts = sentencesOf(text);
  const asks = parts.findLastIndex((part) => ASKS.test(part));
  const at = asks < 0 ? parts.length - 1 : asks;
  const half = Math.floor(room / 2);
  const ask = parts[at].length <= 1.5 * room ? parts[at] : `${startOf(parts[at], half)}... ${endOf(parts[at], half)}`;
  const before = parts.slice(0, at).join(' ');
  const left = room - ask.length - 4;
  if (before.length <= left) return `${before} ${ask}`.trim();
  const start = left < 15 ? '' : startOf(before, left);
  return start ? `${start}... ${ask}` : ask;
}

// ---- The words, and where they go ----------------------------------------------------------------------------------------

/**
 * What the student sends in a new chat. given: { topic, research, missed, unchecked, local }: the lesson's subject, the id of
 * its research, the questions missed with the surest mistake first (none after a set that was all right), those they answered
 * and the page could not check, named after the missed ones, and whether only this computer has the research. The id stands near the start, so that a program which cuts long text does not lose it. fits says
 * whether there is room for the words: until there is, the questions are told in fewer letters, then the subject, and only
 * then fewer of them.
 */
export function wordsBack({ topic, research, missed = [], unchecked = [] }, fits = (words) => claudeAddress(words) !== null) {
  const subject = straight(topic);
  const put = (n, letters, room) => {
    const named = (list, most) => list.slice(0, Math.max(0, most)).map((q) => `"${inShort(q, room)}"`).join('; ');
    const [wrong, open] = [named(missed, n), named(unchecked, n - missed.length)];
    const aim = [wrong && `Aim at what I missed: ${wrong}`, open && `${wrong ? 'And' : 'Aim'} at what the lesson page could not check: ${open}`].filter(Boolean).join('. ');
    const about = subject.length <= letters ? subject : `${startOf(subject, letters) || subject.slice(0, letters)}...`;
    return `Give me 3 new questions on "${about}": call research_plan with research ${research}, then practice.${aim && ` ${aim}`}`;
  };
  let words = '';
  for (let n = Math.min(NAMED, missed.length + unchecked.length); n >= 0; n--) {
    for (const letters of [200, 60, 30]) {
      for (const room of n ? [140, 120, 100, 80, 60, 45, 30, 20] : [0]) if (fits((words = put(n, letters, room)))) return words;
    }
  }
  return words;
}

const HERE = 'Paste this into a new chat with Claude on the computer you learnt it on:';
const stamp = (when) => when.toISOString().replace(/[-:]|\.\d+/g, ''); // 20261226T151500Z
const until = (when) => new Date(when.getTime() + MINUTES * 60 * 1000);
const inHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Google Calendar's form for a new event, filled in: private, and not marking the student as busy. They press Save there. */
export function googleLink(given, when) {
  const link = (words) => {
    const details = given.local ? `${HERE}<br><br>${inHtml(words)}` : `<a href="${claudeAddress(words)}">Open Claude with my 3 questions</a>, then press send.<br><br>Or paste this into a new chat with Claude:<br>${inHtml(words)}`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${inAddress(TITLE)}&dates=${stamp(when)}/${stamp(until(when))}&icc=PRIVATE&crm=AVAILABLE&details=${inAddress(details)}`;
  };
  return link(wordsBack(given, (words) => link(words).length <= LINK));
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
  const says = given.local ? `${HERE}\n\n${words}` : `Open Claude with my 3 questions, then press send:\n${address}\n\nOr paste this into a new chat with Claude:\n${words}`;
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
    `Please remind me on ${on}${zone ? ` (${zone})` : ''}, or sooner if my exam is before that. Use what you have here: a task that runs once, a reminder, or a private calendar event. No alarm. Call it “${TITLE}”, and put these words in it as they are:`,
    wordsBack(given),
    given.local
      ? `In a reminder or an event, put this line over them: “${HERE}”`
      : 'In a reminder or an event, add a link that opens Claude with them typed in: https://claude.ai/new?q= and then the words, encoded.',
    'If you have none of these here, tell me in one line.',
  ].join('\n\n');
}
