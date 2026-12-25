// What is said about the thing one has gone up to, and the button that leads back to the whole picture.
export function slip(stage, back) {
  const about = stage.appendChild(document.createElement('div')); about.className = 'about'; about.inert = true;
  about.innerHTML = '<button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3 4.5 8l5 5"/></svg>Whole picture</button><div id="about"><b></b> <span></span></div>';
  const button = about.firstChild, [name, line] = about.lastChild.children; button.addEventListener('click', back);
  return {
    // how far it reaches from the left, and what stands in the box now: the way back, and what is said
    get wide() { return about.lastChild.offsetLeft + about.lastChild.offsetWidth; }, get there() { return about.classList.contains('told') ? [button, about.lastChild] : [button]; },
    tell(what, says) {
      const focusVisible = document.activeElement.matches(':focus-visible'); this.back(); name.textContent = what; line.textContent = says; void about.offsetWidth; about.classList.add('told');   // the ring goes along to the button, if the keyboard had one
      button.setAttribute('aria-describedby', 'about'); button.focus({ preventScroll: true, focusVisible });   // who hears the page hears what is said, too
    },
    // Only the way back, with nothing said
    back() { about.inert = false; stage.classList.add('near'); about.classList.remove('told'); button.removeAttribute('aria-describedby'); },
    close() { about.inert = true; stage.classList.remove('near'); },
  };
}
