// Visualize's page: copy buttons, the install tabs, the line for one's own topic, and what comes in when it is reached. The page reads whole without this file. The lessons have their own, lessons/show.js.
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

// Its word changes to “Copied” for a moment, or to what it has to say itself (.says-then).
for (const button of all('.copy')) {
  const then = one('.says-then', button), label = then ? null : one('span', button), word = label?.textContent;
  let timer;
  button.addEventListener('click', async () => {
    const text = one(button.dataset.copy).textContent;
    const copied = await copy(text);
    button.focus({ preventScroll: true });
    if (!copied) return prompt('Copy this', text);
    button.classList.add('copied');
    if (label) label.textContent = 'Copied';
    heard.textContent = '';
    requestAnimationFrame(() => { heard.textContent = then?.textContent ?? 'Copied'; });
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.classList.remove('copied');
      if (label) label.textContent = word;
    }, then ? 3200 : 1800);
  });
}

// ---------- Install: the tabs, the system switch, and the buttons for another app beside the main button ----------

const tabs = all('[role=tab]'), tool = one('#tool'), another = one('.another');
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

  // The buttons at the top do the same for the app: they copy what is to be pasted, or add it, or lead to the steps it takes. Claude Desktop has the main button.
  const option = [...tool.options].find(({ value }) => value === way);
  if (!option) return;
  tool.value = way;
  const adds = one('.btn', panel), code = one(':scope .open code[id]', panel) ?? one('code[id]', panel), copies = one('.copy', another), link = one('a', another);
  link.hidden = !(adds || way === 'web');
  copies.hidden = !link.hidden;
  link.href = adds?.href ?? `#install-${way}`;
  one('span', link).textContent = `Add to ${option.text}`;
  copies.dataset.copy = `#${code?.id}`;
  copies.classList.remove('copied');
  one('.says-now', copies).textContent = way === 'agent' ? 'Copy message for your agent' : `Copy command for ${option.text}`;
  one('.says-then', copies).textContent = way === 'agent' ? 'Copied. Paste it to your agent' : 'Copied. Paste it in a terminal';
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

// ---------- One's own topic ----------
// What is typed stays in this field and in the last step of the install box, always as plain words, and is kept nowhere.

const topic = one('#topic'), line = topic.closest('.topic'), asked = one('#asked'), plate = one('.plate'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const picks = all('li', plate).map((item) => {
  const button = Object.assign(document.createElement('button'), { type: 'button' });
  button.append(...item.childNodes);
  item.append(button);
  button.addEventListener('click', () => {
    topic.value = one('.says', button).textContent;
    say();
    if (!calm.matches) topic.parentElement.animate({ clipPath: ['inset(0 100% 0 0)', 'inset(0)'] }, { duration: 450, easing: 'cubic-bezier(.3, .1, .2, 1)' }); // as if written, from the left
  });
  return button;
});
function say() {
  const words = topic.value.trim().replace(/^teach me\b[\s:,]*/i, '') || topic.defaultValue; // who writes that too does not say it twice
  topic.parentElement.dataset.words = topic.value || topic.placeholder;
  line.style.setProperty('--letters', topic.parentElement.dataset.words.length); // the type gets smaller for a long line (style.css)
  asked.textContent = `Teach me ${words}`;
  for (const button of picks) button.setAttribute('aria-pressed', one('.says', button).textContent === words);
}
topic.addEventListener('input', say);
topic.addEventListener('keydown', (e) => { if (e.key === 'Enter') one('.copy', line).click(); });
say();

// ---------- The lines of the sheet ----------
// They run on from the first screen, whose height goes by the window. The lesson's part starts on one, so its words stand on them.

const LINE = 28, taken = one('.taken'), lines = new ResizeObserver(() => taken.style.setProperty('--to-line', `${(LINE - (taken.getBoundingClientRect().top - taken.parentElement.getBoundingClientRect().top) % LINE) % LINE}px`));
for (const above of all('.hero-first, .sides')) lines.observe(above);

// ---------- What comes in once, when it is reached ----------

const arrive = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.classList.add('here');
    arrive.unobserve(target);
  }
}, { rootMargin: '0px 0px -12% 0px' });
for (const each of all('.arrives')) arrive.observe(each);
document.documentElement.classList.add('scripted');
