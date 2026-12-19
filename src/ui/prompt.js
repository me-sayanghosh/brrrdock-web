// The two things the snowflake menu needs typed, a banner and an event, in a small Mac panel.
import { el } from './dom.js';
import { countdownMessage, MESSAGE_LIMIT } from '../engine/events.js';
import { sleepsUntilChristmas } from './countdown.js';

const WHEN = [[10, '10 seconds'], [60, '1 minute'], [300, '5 minutes']];

/**
 * @param {HTMLFormElement} root the panel's box, inside the demo screen
 * @param {HTMLElement} fallback takes the focus back when whatever opened the panel has gone
 * @param {{fly: (message: string) => void, addEvent: (title: string, seconds: number) => void}} app
 */
export function createPrompt(root, fallback, app) {
  let opener = null;
  let done = null;

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    (opener?.isConnected && !opener.closest('[hidden]') ? opener : fallback).focus({ preventScroll: true });
  }

  function open(title, placeholder, extra, action, run) {
    if (root.hidden) opener = document.activeElement;
    const input = el('input', { type: 'text', placeholder, maxlength: MESSAGE_LIMIT, 'aria-label': title, autocomplete: 'off' });
    done = () => run(input.value.trim() || placeholder);
    root.replaceChildren(...[
      el('h2', {}, title),
      input,
      extra,
      el('div', { class: 'prompt-buttons' },
        el('button', { type: 'button', class: 'soft-button', 'data-cancel': '' }, 'Cancel'),
        el('button', { type: 'submit', class: 'soft-button go' }, action)),
    ].filter(Boolean));
    root.setAttribute('aria-label', title);
    root.hidden = false;
    input.focus({ preventScroll: true });
  }

  root.addEventListener('submit', (event) => {
    event.preventDefault();
    const run = done;
    close();
    run?.();
  });
  root.addEventListener('click', (event) => event.target.closest('[data-cancel]') && close());
  root.addEventListener('keydown', (event) => event.key === 'Escape' && close());

  return {
    close,
    banner() {
      open('Write a banner', countdownMessage(sleepsUntilChristmas()), null, 'Fly it', (message) => app.fly(message));
    },
    event() {
      const when = el('div', { class: 'prompt-when', role: 'radiogroup', 'aria-label': 'Starts in' }, ...WHEN.map(([seconds, label], i) => {
        const radio = el('input', { type: 'radio', name: 'when', value: seconds });
        radio.checked = i === 0;
        return el('label', {}, radio, el('span', {}, label));
      }));
      open('Add a calendar event', 'Team stand-up', when, 'Add event', (title) => app.addEvent(title, Number(when.querySelector(':checked').value)));
    },
  };
}
