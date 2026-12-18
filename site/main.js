// learn: the project site's script. Tabs, copy buttons, and the hosted server's address.

// The public hosted server's address, ending in /mcp. Empty until one exists: the Hosted tab then shows a
// placeholder marked "Coming soon". Fill it in, e.g. 'https://learn-mcp.example.workers.dev/mcp', and the tab updates.
const HOSTED_MCP_URL = 'https://learn-mcp.wilstang306.workers.dev/mcp';

(function () {
  'use strict';

  // Hosted address
  if (HOSTED_MCP_URL) {
    const url = document.getElementById('hosted-url');
    const soon = document.getElementById('hosted-soon');
    const status = document.getElementById('hosted-status');
    if (url) url.textContent = HOSTED_MCP_URL;
    if (soon) soon.hidden = true;
    if (status) status.textContent = '';
  }

  // Tabs: the WAI-ARIA tabs pattern with automatic activation. Arrow keys move between tabs, Home and End jump.
  for (const root of document.querySelectorAll('[data-tabs]')) {
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const select = (tab, focus) => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      }
      if (focus) tab.focus();
      if (history.replaceState) history.replaceState(null, '', '#' + tab.id.replace(/^tab-/, 'install-'));
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          select(next, true);
        }
      });
    });
    // #install-code, #install-npx ... open that tab
    const fromHash = location.hash.match(/^#install-(\w+)$/);
    const wanted = fromHash && document.getElementById('tab-' + fromHash[1]);
    if (wanted && tabs.includes(wanted)) {
      select(wanted, false);
      const go = () => document.getElementById('install').scrollIntoView({ behavior: 'instant' });
      document.fonts.ready.then(go);
    }
  }

  // Copy buttons
  const status = document.getElementById('copy-status');
  const announce = (text) => {
    if (!status) return;
    status.textContent = '';
    setTimeout(() => (status.textContent = text), 30);
  };

  function fallbackCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'sr-only';
    document.body.appendChild(area);
    const selection = document.getSelection();
    const previous = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    if (previous && selection) {
      selection.removeAllRanges();
      selection.addRange(previous);
    }
    return ok;
  }

  async function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fall through to the old way (permissions, unfocused document ...)
      }
    }
    return fallbackCopy(text);
  }

  function selectText(node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  for (const button of document.querySelectorAll('[data-copy]')) {
    const code = button.closest('[data-copy-block]').querySelector('pre code');
    button.setAttribute('aria-label', 'Copy: ' + code.textContent.trim().split('\n')[0].slice(0, 60));
    let timer;
    button.addEventListener('click', async () => {
      const ok = await copy(code.textContent.trim());
      clearTimeout(timer);
      if (ok) {
        button.textContent = 'Copied';
        button.dataset.state = 'done';
        announce('Copied to the clipboard');
      } else {
        selectText(code);
        button.textContent = 'Press Ctrl+C';
        button.dataset.state = 'fail';
        announce('Could not copy automatically. The text is selected: press Control C, or Command C on a Mac.');
      }
      timer = setTimeout(() => {
        button.textContent = 'Copy';
        delete button.dataset.state;
      }, 2000);
    });
  }
})();
