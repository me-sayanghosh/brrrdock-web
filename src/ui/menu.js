// The menu that drops from the snowflake, item for item the app's own (AppDelegate.swift).
import { el, icon } from './dom.js';
import { SCENES } from '../engine/presets.js';
import { sleepsUntilChristmas, sleepsLabel } from './countdown.js';
import { clockText } from '../engine/events.js';

/**
 * @param {HTMLElement} root the menu's box, inside the demo screen
 * @param {HTMLButtonElement} button the snowflake
 * @param {object} app the demo's state and actions
 */
export function createMenu(root, button, app) {
  const items = () => {
    const s = app.state;
    const next = app.nextMeeting();
    return [
      { note: sleepsLabel(sleepsUntilChristmas()) },
      { label: 'Send Santa Along the Dock', keys: '⌃⌥⌘S', run: () => app.santa({}) },
      { label: 'Fly Santa’s Countdown Banner', run: () => app.countdown() },
      { label: 'Drop a Present', run: () => app.present() },
      { label: 'Send an Elf to Clear Snow', run: () => app.elves() },
      { label: 'Snow Globe', run: () => app.blizzard() },
      { label: 'Fireworks', run: () => app.fireworks() },
      null,
      s.timer
        ? { label: `Stop Snow Timer (${clockText(s.timer.left)})`, run: () => app.stopTimer() }
        : { label: 'Start Snow Timer', submenu: [15, 25, 45, 60].map((minutes) => ({ label: `${minutes} Minutes`, run: () => app.startTimer(minutes) })) },
      { label: 'Write a Banner…', run: () => app.settings('post') },
      { label: 'Add a Calendar Event…', run: () => app.settings('post', { focus: 'event' }) },
      { label: 'Advent Calendar…', run: () => app.settings('advent') },
      null,
      { label: 'Santa Announces Meetings', checked: s.meetings.on, run: () => app.setMeetings(!s.meetings.on) },
      ...(s.meetings.on ? [{ note: next ? `Next: ${s.meetings.titles ? next.title : 'Meeting'} at ${app.time(next.at)}` : 'No meetings added yet' }] : []),
      null,
      { label: s.paused ? 'Resume' : 'Pause', run: () => app.setPaused(!s.paused) },
      null,
      { label: 'Falling Snow', checked: s.settings.snow.enabled, run: () => app.toggle('snow', 'enabled') },
      { label: 'Christmas Lights', checked: s.settings.lights.enabled, run: () => app.toggle('lights', 'enabled') },
      { label: 'Scenes', submenu: SCENES.map((scene) => ({ label: scene.name, checked: s.scene === scene.name, run: () => app.useScene(scene.name) })) },
      null,
      { label: 'Settings…', keys: '⌘,', run: () => app.settings('home'), strong: true },
    ];
  };

  const rows = (list) => list.map((item) => {
    if (item === null) return el('div', { class: 'menu-rule', role: 'separator' });
    if (item.note) return el('div', { class: 'menu-note' }, item.note);
    const checkable = 'checked' in item;
    const row = el('button', {
      type: 'button',
      class: item.strong ? 'menu-row strong' : 'menu-row',
      role: checkable ? 'menuitemcheckbox' : 'menuitem',
      'aria-checked': checkable ? String(item.checked) : null,
      'aria-haspopup': item.submenu ? 'menu' : null,
      'aria-expanded': item.submenu ? 'false' : null,
      tabindex: -1,
    },
    item.checked ? icon('check', 'icon tick') : null,
    el('span', {}, item.label),
    item.keys ? el('kbd', {}, item.keys) : null,
    item.submenu ? icon('chevron', 'icon more') : null);
    if (!item.submenu) {
      row.addEventListener('click', () => {
        close();
        item.run();
      });
      row.addEventListener('pointerenter', () => {
        closeSubmenus(row.parentElement);
        row.focus({ preventScroll: true });
      });
      return row;
    }
    const sub = el('div', { class: 'submenu', role: 'menu', 'aria-label': item.label, hidden: true }, ...rows(item.submenu));
    const holder = el('div', { class: 'has-sub' }, row, sub);
    const open = () => {
      closeSubmenus(holder.parentElement);
      sub.hidden = false;
      row.setAttribute('aria-expanded', 'true');
      // Open to the side there is room on.
      sub.classList.remove('flip');
      if (sub.getBoundingClientRect().right > root.closest('.screen').getBoundingClientRect().right - 4) sub.classList.add('flip');
    };
    row.addEventListener('pointerenter', () => {
      open();
      row.focus({ preventScroll: true });
    });
    row.addEventListener('click', open);
    row.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      open();
      sub.querySelector('button').focus();
    });
    return holder;
  });

  const closeSubmenus = (menu) => {
    for (const holder of menu.children) {
      if (!holder.classList.contains('has-sub')) continue;
      holder.lastElementChild.hidden = true;
      holder.firstElementChild.setAttribute('aria-expanded', 'false');
    }
  };

  function open() {
    root.replaceChildren(...rows(items()));
    root.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    place();
    root.focus({ preventScroll: true });
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }

  /** The menu hangs from the snowflake. */
  function place() {
    if (root.hidden) return;
    const screen = root.closest('.screen');
    const origin = screen.getBoundingClientRect();
    const at = button.getBoundingClientRect();
    const width = root.offsetWidth;
    root.style.left = `${Math.max(8, Math.min(origin.width - width - 8, at.left - origin.left - 8))}px`;
  }

  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      close();
      button.focus({ preventScroll: true });
      return;
    }
    const menu = document.activeElement.closest('[role="menu"]') ?? root;
    if (event.key === 'ArrowLeft' && menu !== root) {
      event.preventDefault();
      menu.hidden = true;
      menu.previousElementSibling.setAttribute('aria-expanded', 'false');
      menu.previousElementSibling.focus();
      return;
    }
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const list = [...menu.querySelectorAll('button')].filter((b) => b.closest('[role="menu"]') === menu);
    const at = list.indexOf(document.activeElement);
    list[at < 0 ? (by > 0 ? 0 : list.length - 1) : (at + by + list.length) % list.length].focus();
  });

  button.addEventListener('click', () => (root.hidden ? open() : close()));

  return { open, close, place, get isOpen() { return !root.hidden; } };
}
