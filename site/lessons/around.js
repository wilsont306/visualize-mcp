// Runs before the lesson shows. In a frame on the home page the bar on top of it is left out, as that page says the same; and a lesson here starts light, like the pages around it.
if (window !== window.top) document.documentElement.classList.add('framed');
try { if (!localStorage.getItem('learn-settings')) localStorage.setItem('learn-settings', JSON.stringify({ look: 'paper' })); } catch { /* no storage: it follows the system */ }
// The address ends in #go where "Start the lesson" was pressed: past the opening, which the picture there has shown, to its first step.
if (location.hash === '#go') new MutationObserver((_, watch) => {
  const go = document.querySelector('#cell-goal .btn-go'); if (!go) return;
  watch.disconnect(); go.click();
}).observe(document, { childList: true, subtree: true });
