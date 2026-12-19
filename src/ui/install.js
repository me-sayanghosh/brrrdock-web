// The install pop-up: the Terminal command first, the disk image for anyone who prefers a file.

/**
 * @param {HTMLDialogElement} box the pop-up, written out in index.html
 * @param {boolean} onMac
 */
export function createInstaller(box, onMac) {
  const copy = box.querySelector('[data-copy]');
  const command = box.querySelector('[data-command]');
  const status = box.querySelector('[role="status"]');
  box.querySelector('[data-not-mac]').hidden = onMac;

  let reset = 0;
  const say = (label, spoken) => {
    copy.textContent = label;
    status.textContent = spoken;
    clearTimeout(reset);
    if (spoken) reset = setTimeout(() => say('Copy', ''), 2500);
  };
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(command.textContent);
      say('Copied', 'The command is copied.');
    } catch {
      // No clipboard access: select the command so it can be copied by hand.
      getSelection().selectAllChildren(command);
      say('Press ⌘C', 'The command is selected. Press Command C.');
    }
  });

  // The pop-up's own box has no padding, so a click that lands on it was on the backdrop.
  box.addEventListener('click', (event) => (event.target === box || event.target.closest('[data-close]')) && box.close());
  box.addEventListener('close', () => say('Copy', ''));

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-download]');
    // Nothing published yet, or the visitor asked for a new tab: leave the link alone.
    if (!link || link.getAttribute('aria-disabled') === 'true') return;
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    box.showModal();
  });
}
