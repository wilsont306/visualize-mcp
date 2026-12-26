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
// The lesson marks its page once it stands there. The address ends in #go where "Start the lesson" was pressed: past the opening, which the picture there has shown, to its first step. That step takes the keyboard, but in a frame the home page says who has it (show.js).
new MutationObserver((_, watch) => {
  watch.disconnect(); removeEventListener('error', lost, true);
  const go = document.querySelector('#cell-goal .btn-go'), { body } = document; if (!go) return lost({});
  if (location.hash === '#go') { body.inert = Boolean(frame); go.click(); body.inert = false; }
  frame?.dispatchEvent(new Event('opened'));
}).observe(root, { attributeFilter: ['data-ready'] });
