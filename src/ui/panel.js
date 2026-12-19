// The controls window: the app's own pages, Home first, driving the screen behind it.
import { SCENES } from '../engine/presets.js';
import { sleepsUntilChristmas, sleepsLabel } from './countdown.js';

const PAGES = [['Home', 'Home'], ['Scenes', 'Scenes'], ['Snow', 'Snow'], ['Lights', 'Lights'], ['Friends', 'Santa & friends']];

function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value !== undefined) node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children);
  return node;
}

/**
 * @param {HTMLElement} root
 * @param {object} app `state`, `useScene(name)` and the one-off actions
 */
export function createPanel(root, app) {
  let current = 'Home';
  const tabs = el('div', { class: 'sidebar', role: 'tablist', 'aria-label': 'Brrrdock pages', 'aria-orientation': 'vertical' });
  const page = el('div', { class: 'page', role: 'tabpanel', id: 'panel-page', tabindex: 0 });
  root.replaceChildren(tabs, page);

  const slider = (label, group, key, min, max, step = 1) => {
    const input = el('input', { type: 'range', min, max, step });
    input.value = app.state.settings[group][key];
    input.addEventListener('input', () => (app.state.settings[group][key] = Number(input.value)));
    return el('label', { class: 'row' }, el('span', {}, label), input);
  };
  const choice = (label, group, key, options) => {
    const select = el('select', {}, ...options.map(([value, name]) => el('option', { value }, name)));
    select.value = app.state.settings[group][key];
    select.addEventListener('change', () => (app.state.settings[group][key] = select.value));
    return el('label', { class: 'row' }, el('span', {}, label), select);
  };
  const toggle = (label, checked, change) => {
    const input = el('input', { type: 'checkbox', role: 'switch' });
    input.checked = checked;
    input.addEventListener('change', () => change(input.checked));
    return el('label', { class: 'row switch' }, el('span', {}, label), input);
  };
  const setting = (label, group, key) => toggle(label, app.state.settings[group][key], (on) => (app.state.settings[group][key] = on));
  const tile = (label, detail, onclick) => el('button', { type: 'button', class: 'tile', onclick }, el('strong', {}, label), el('small', {}, detail));

  const pages = {
    Home: () => {
      const sleeps = sleepsUntilChristmas();
      return [
        el('div', { class: 'countdown' },
          sleeps
            ? el('p', {}, el('b', {}, String(sleeps)), ` ${sleeps === 1 ? 'sleep' : 'sleeps'} until Christmas`)
            : el('p', {}, el('b', {}, 'Merry Christmas')),
          el('button', { type: 'button', class: 'chip', onclick: () => open('Scenes') }, app.state.scene)),
        el('div', { class: 'tiles' },
          tile('Call Santa', 'Along the Dock', () => app.santa({})),
          tile('Fly the countdown', 'A banner behind the sleigh', () => app.santa({ flying: true, message: sleepsLabel(sleeps) })),
          tile('Drop a present', 'Click it to open', app.present),
          tile('Snow globe', 'A few seconds of blizzard', app.blizzard),
          tile('Fireworks', 'Coloured paper everywhere', app.fireworks),
          tile('Send the elves', 'Sweep up the deepest snow', app.elves)),
        el('div', { class: 'switches' },
          setting('Falling snow', 'snow', 'enabled'),
          setting('Christmas lights', 'lights', 'enabled'),
          setting('Santa visits', 'friends', 'santa'),
          setting('Elves clear snow', 'friends', 'elves'),
          setting('Snowman', 'friends', 'snowman'),
          setting('Christmas tree', 'friends', 'tree')),
      ];
    },
    Scenes: () => [
      el('div', { class: 'scenes' }, ...SCENES.map((scene) =>
        el('button', {
          type: 'button',
          class: 'tile',
          'aria-pressed': String(app.state.scene === scene.name),
          onclick: () => {
            app.useScene(scene.name);
            render();
            page.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
          },
        }, el('strong', {}, scene.name), el('small', {}, scene.summary)))),
    ],
    Snow: () => [
      setting('Falling snow', 'snow', 'enabled'),
      choice('Flakes', 'snow', 'style', [['soft', 'Soft dots'], ['crystal', 'Crystals'], ['mixed', 'Mixed']]),
      slider('Amount', 'snow', 'amount', 40, 900, 10),
      slider('Size', 'snow', 'size', 1.5, 7, 0.5),
      slider('Speed', 'snow', 'speed', 0.3, 2.5, 0.1),
      slider('Wind', 'snow', 'wind', -1, 1, 0.05),
      slider('Drift depth', 'snow', 'pileDepth', 6, 40),
      setting('Snow settles', 'snow', 'piles'),
      setting('Pointer brushes it off', 'snow', 'pointerSweeps'),
    ],
    Lights: () => [
      setting('Christmas lights', 'lights', 'enabled'),
      choice('Style', 'lights', 'style', [['classic', 'Classic bulbs'], ['fairy', 'Fairy lights'], ['globe', 'Globes'], ['star', 'Stars'], ['icicle', 'Icicles'], ['cane', 'Candy canes'], ['bauble', 'Baubles'], ['lantern', 'Lanterns']]),
      choice('Colours', 'lights', 'palette', [['multicolor', 'Multicolour'], ['warmWhite', 'Warm white'], ['coolWhite', 'Cool white'], ['redGreen', 'Red and green'], ['candyCane', 'Candy cane'], ['ice', 'Ice blue'], ['gold', 'Gold']]),
      choice('Pattern', 'lights', 'pattern', [['steady', 'Steady'], ['twinkle', 'Twinkle'], ['chase', 'Chase'], ['alternate', 'Alternate'], ['fade', 'Slow fade']]),
      slider('Spacing', 'lights', 'spacing', 22, 80),
      slider('Glow', 'lights', 'glow', 0, 1, 0.05),
    ],
    Friends: () => {
      const message = el('input', { type: 'text', maxlength: 40, placeholder: 'Lunch time', 'aria-label': 'Message for Santa to fly' });
      const fly = el('form', { class: 'fly' }, message, el('button', { type: 'submit', class: 'chip' }, 'Fly it'));
      fly.addEventListener('submit', (event) => {
        event.preventDefault();
        app.santa({ flying: true, message: message.value.trim() || message.placeholder });
      });
      return [
        fly,
        setting('Santa visits', 'friends', 'santa'),
        setting('Elves clear snow', 'friends', 'elves'),
        setting('Christmas tree', 'friends', 'tree'),
        setting('Snowman', 'friends', 'snowman'),
        slider('Penguins', 'friends', 'penguins', 0, 6),
        toggle('Hide the Dock', app.state.dockHidden, app.hideDock),
      ];
    },
  };

  function render() {
    tabs.replaceChildren(...PAGES.map(([id, label]) =>
      el('button', {
        type: 'button',
        role: 'tab',
        id: `tab-${id}`,
        'aria-selected': String(id === current),
        'aria-controls': 'panel-page',
        tabindex: id === current ? 0 : -1,
        onclick: () => open(id),
      }, label)));
    page.setAttribute('aria-labelledby', `tab-${current}`);
    page.replaceChildren(...pages[current]());
  }
  function show(id) {
    const changed = id !== current;
    current = id;
    render();
    if (changed) page.scrollTop = 0;
  }
  /** Shows a page from inside the window, keeping the keyboard on its tab. */
  function open(id) {
    show(id);
    tabs.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
  }
  tabs.addEventListener('keydown', (event) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const at = PAGES.findIndex(([id]) => id === current);
    open(PAGES[(at + by + PAGES.length) % PAGES.length][0]);
  });
  render();
  return { render, show };
}
