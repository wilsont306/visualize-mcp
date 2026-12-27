// The page takes two presses closer than a double tap for one (src/page/presses.js), and a test presses faster than any hand.
// So a press by Playwright waits until the last one in its page is over. A test of a double press uses mouse.dblclick, and one that
// presses in the page itself waits for this too (apart).
const HAND = 450; // ms
const last = new WeakMap(); // page -> when it was last pressed

/** Waits until the last press in this page is over. */
export async function apart(page) {
  const left = HAND - (Date.now() - (last.get(page) ?? 0));
  if (left > 0) await new Promise((done) => setTimeout(done, left));
}

export async function pressApart(browser) {
  const page = await browser.newPage();
  const Locator = Object.getPrototypeOf(page.locator('body'));
  const Keyboard = Object.getPrototypeOf(page.keyboard);
  await page.close();
  if (Locator.apart) return;
  Locator.apart = true;
  const slow = (of, name, isPress, keyOf) => {
    const plain = of[name];
    of[name] = async function (...args) {
      if (!isPress(args)) return plain.apply(this, args);
      const key = keyOf(this);
      await apart(key);
      try {
        return await plain.apply(this, args);
      } finally {
        last.set(key, Date.now());
      }
    };
  };
  slow(Locator, 'click', () => true, (it) => it.page());
  slow(Locator, 'tap', () => true, (it) => it.page());
  slow(Object.getPrototypeOf(page.mouse), 'click', () => true, (it) => it._page ?? it);
  slow(Object.getPrototypeOf(page.touchscreen), 'tap', () => true, (it) => it._page ?? it);
  slow(Locator, 'press', ([key]) => key === 'Enter', (it) => it.page());
  slow(Keyboard, 'press', ([key]) => key === 'Enter', (it) => it._page ?? it);
}
