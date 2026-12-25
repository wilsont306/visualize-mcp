// What is said about the thing one has gone up to, and the button that leads back to the whole picture.
export function slip(stage, back) {
  const about = stage.appendChild(document.createElement('div')); about.className = 'about'; about.inert = true;
  about.innerHTML = '<button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3 4.5 8l5 5"/></svg>Whole picture</button><div id="about"><b></b> <span></span></div>';
  const button = about.firstChild, [name, line] = about.lastChild.children; button.addEventListener('click', back); let came = null;   // the name on the picture that the keyboard went in by, or the button of the story
  return {
    // how far it reaches from the left, and what stands in the box now: the way back, and what is said
    get wide() { return about.lastChild.offsetLeft + about.lastChild.offsetWidth; }, get there() { return about.classList.contains('told') ? [button, about.lastChild] : [button]; },
    // `names`: the layer the names stand in
    tell(what, says, names) {
      const at = document.activeElement, focusVisible = at.matches(':focus-visible'); if (about.inert) came = names.contains(at) ? at : null;   // the ring goes along to the button, if the keyboard had one
      this.back(); name.textContent = what; line.textContent = says; void about.offsetWidth; about.classList.add('told'); button.setAttribute('aria-describedby', 'about'); button.focus({ preventScroll: true, focusVisible });   // who hears the page hears what is said, too
    },
    // Only the way back, with nothing said. `from`: the button that a story began with
    back(from = came) { came = from; about.inert = false; stage.classList.add('near'); about.classList.remove('told'); button.removeAttribute('aria-describedby'); },
    // Gives the name or the button to go back to, if one goes by the keyboard.
    close() { const keys = button.matches(':focus-visible'), home = keys ? came : null; if (document.activeElement === button) button.blur(); about.inert = true; came = null; stage.classList.remove('near'); return home; },
  };
}
