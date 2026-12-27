// Runs before anything else on a lesson's page. A lesson here starts light, like the pages around it. In a frame on the home page it has no bar on top, as that page says the same, and it is told that the frame is always as tall as it is (TALL_FRAME in src/page/lesson.js).
const root = document.documentElement, frame = window.frameElement;
root.classList.add('scripted'); if (frame) { root.classList.add('framed'); root.dataset.frame = 'tall'; }
try { localStorage.setItem('learn-settings', JSON.stringify({ look: 'paper', ...JSON.parse(localStorage.getItem('learn-settings')) })); } catch { /* no storage: it follows the system */ }

// A file that does not come, or a script this browser can't run, before the lesson stands: the page says what it says without scripts (around.css), and the home page hears of it.
const lost = ({ target, error }) => {
  if (target === window && !error) return; // a remark of the browser's, not a script that broke
  root.classList.remove('scripted'); frame?.dispatchEvent(new Event('lost'));
};
addEventListener('error', lost, true);
// The lesson marks its page once it stands there. The address ends in #go where "Start the lesson" was pressed: past the opening, which the picture there has shown, to its first step; and in #test where that was "Test me first" on the picture. The step takes the keyboard, but in a frame the home page says who has it (show.js).
new MutationObserver((_, watch) => {
  watch.disconnect(); removeEventListener('error', lost, true);
  const go = document.querySelector('#cell-goal .btn-go'), ways = { '#go': go, '#test': document.querySelector('#cell-goal .sec button') ?? go }, way = ways[location.hash], { body } = document; if (!go) return lost({});
  if (way) { body.inert = Boolean(frame); way.click(); body.inert = false; }
  if (!frame) below();
  frame?.dispatchEvent(new Event('opened'));
}).observe(root, { attributeFilter: ['data-ready'] });
// In a low window, a phone's, the bar on top takes room that a step needs to show what it begins with. So once one has started, each step that opens stands at the window's top, and the bar is over it for who scrolls up.
const LOW = 700;
function below() {
  const bar = document.querySelector('.around'), lesson = document.querySelector('main');
  new MutationObserver((changes) => {
    const from = changes.find(({ oldValue, target }) => oldValue === 'now' && target.dataset.state !== 'now'); // not the first one, which comes with the page
    if (from && innerHeight < LOW && scrollY < bar.offsetHeight && !lesson.matches('.whole')) scrollTo({ top: bar.offsetHeight, behavior: 'instant' });
  }).observe(document.querySelector('#steps'), { subtree: true, attributeFilter: ['data-state'], attributeOldValue: true });
}
