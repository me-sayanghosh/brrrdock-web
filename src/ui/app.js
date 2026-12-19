// The app's Settings window, page for page (SettingsView.swift), driving the demo behind it.
import { el, icon } from './dom.js';
import { SCENES } from '../engine/presets.js';
import { PALETTES } from '../engine/lights.js';
import { sleepsUntilChristmas } from './countdown.js';
import { MESSAGE_LIMIT, countdownMessage, clockText, treat, TREATS, canOpenDoor } from '../engine/events.js';
import { createPreview, paintScene, paintBulb, paintString, PREVIEW } from './preview.js';

const PAGES = {
  home: ['Home', 'home', "What's on your screen right now."],
  scenes: ['Scenes', 'photo', 'One click changes the snow, the lights and the cast.'],
  post: ["Santa's Post", 'plane', 'Santa flies your words across the screen, now or later.'],
  timer: ['Snow Timer', 'timer', "Work while the snow gathers. When it's deep, you're done."],
  advent: ['Advent Calendar', 'calendar', 'A door a day until Christmas Eve.'],
  snow: ['Snow', 'snowflake', 'How it falls, where it settles, and what stirs it.'],
  lights: ['Lights', 'bulb', 'The strings around your screen.'],
  friends: ['Santa & Friends', 'gift', 'Who visits, and how often.'],
  mac: ['Your Mac', 'desktop', 'Staying out of the way, sounds, shortcuts and start-up.'],
};
const GROUPS = [['NOW', ['home', 'scenes']], ['PLAY', ['post', 'timer', 'advent']], ['ADJUST', ['snow', 'lights', 'friends', 'mac']]];
/** Doors are hung out of order, as on a real calendar. */
const DOORS = [7, 19, 2, 14, 23, 9, 16, 4, 21, 11, 1, 18, 13, 24, 6, 20, 3, 15, 10, 22, 5, 17, 8, 12];
const READY = ['Lunch time!', 'Time to stretch', 'Drink some water', 'Stand-up in 5', "Go home, it's late"];
const SANTA_LINES = ['Cocoa break, if you please!', 'Ho ho ho! Ship it today', "You're on the nice list", 'The elves believe in you', 'Save your work, then snacks'];

const BULBS = [['classic', 'Classic bulbs'], ['fairy', 'Fairy lights'], ['globe', 'Globes'], ['star', 'Stars'], ['icicle', 'Icicles'], ['cane', 'Candy canes'], ['bauble', 'Baubles'], ['lantern', 'Lanterns']];
const COLOURS = [['multicolor', 'Multicolour'], ['warmWhite', 'Warm white'], ['coolWhite', 'Cool white'], ['redGreen', 'Red and green'], ['candyCane', 'Candy cane'], ['ice', 'Ice blue'], ['gold', 'Gold']];

const percent = (v) => `${Math.round(v * 100)}%`;
const times = (v) => `${v.toFixed(1)}×`;

/**
 * @param {HTMLElement} root the window
 * @param {object} app the demo's state and actions
 */
export function createApp(root, app) {
  let current = 'home';
  const preview = createPreview();
  const nav = el('nav', { class: 'app-nav', 'aria-label': 'Brrrdock pages' });
  const page = el('div', { class: 'app-page', tabindex: 0 });
  const body = root.querySelector('.app-body');
  body.replaceChildren(nav, page);
  /** What to repaint each frame on the page being shown. */
  let painters = [];
  let tickers = [];

  // ---- Controls.

  const panel = (title, ...children) => el('section', { class: 'panel' }, title ? el('h3', {}, title) : null, ...children);
  const note = (text) => el('p', { class: 'panel-note' }, text);
  const line = (...children) => el('div', { class: 'line' }, ...children);

  const button = (label, onclick, { loud = false, symbol = null, disabled = false, key = label } = {}) =>
    el('button', { type: 'button', class: loud ? 'pill loud' : 'pill', disabled, 'data-key': key, onclick }, symbol ? icon(symbol) : null, label);

  const toggle = (label, checked, change, { disabled = false } = {}) => {
    const input = el('input', { type: 'checkbox', role: 'switch', 'data-key': label, disabled });
    input.checked = checked;
    input.addEventListener('change', () => change(input.checked));
    return el('label', { class: 'toggle' }, el('span', {}, label), input);
  };
  const setting = (label, group, key, options) => toggle(label, app.state.settings[group][key], (on) => {
    app.state.settings[group][key] = on;
    app.touched();
    render();
  }, options);

  const slider = (label, group, key, min, max, step, format, { disabled = false } = {}) => {
    const settings = app.state.settings[group];
    const input = el('input', { type: 'range', min, max, step, 'data-key': label, disabled, 'aria-label': label });
    input.value = settings[key];
    const output = el('output', {}, format(settings[key]));
    const fill = () => input.style.setProperty('--fill', percent((input.value - min) / (max - min)));
    fill();
    input.addEventListener('input', () => {
      app.state.settings[group][key] = Number(input.value);
      output.textContent = format(Number(input.value));
      fill();
      app.touched();
    });
    return el('label', { class: 'knob' }, el('span', {}, label), input, output);
  };

  const chips = (label, options, value, choose, { disabled = false, even = false } = {}) =>
    el('div', { class: even ? 'chips even' : 'chips', role: 'group', 'aria-label': label }, ...options.map(([id, name]) =>
      el('button', {
        type: 'button', class: 'chip', 'data-key': `${label}-${id}`, disabled, 'aria-pressed': String(id === value),
        onclick: () => {
          choose(id);
          render();
        },
      }, name)));
  const pick = (group, key) => (id) => {
    app.state.settings[group][key] = id;
    app.touched();
  };

  // ---- Pages.

  const pages = {
    home: () => {
      const s = app.state;
      const sleeps = sleepsUntilChristmas();
      const canvas = el('canvas', { class: 'hero-preview', role: 'img', 'aria-label': `Preview of ${s.scene || 'your own scene'}` });
      canvas.width = PREVIEW.width;
      canvas.height = PREVIEW.height;
      painters.push((dt, time) => preview.paint(canvas, s.settings, app.sheet(), dt, time));
      const tile = (label, detail, symbol, run) =>
        el('button', { type: 'button', class: 'tile', 'data-key': label, onclick: run },
          el('span', { class: 'tile-icon' }, icon(symbol)),
          el('span', { class: 'tile-text' }, el('strong', {}, label), el('small', {}, detail)));
      return [
        canvas,
        el('div', { class: 'countdown' },
          el('p', {}, el('b', {}, sleeps ? String(sleeps) : 'Merry'), sleeps ? `${sleeps === 1 ? 'sleep' : 'sleeps'} until Christmas` : 'Christmas!'),
          el('span', { class: 'scene-name' }, s.scene || 'Your own scene'),
          button('Change', () => open('scenes')),
          button(s.paused ? 'Resume' : 'Pause', () => app.setPaused(!s.paused), { symbol: s.paused ? 'play' : 'pause', key: 'pause' })),
        el('div', { class: 'tiles' },
          tile('Call Santa', 'Along the Dock, ⌃⌥⌘S', 'gift', () => app.santa({})),
          tile('Fly the countdown', 'A banner behind the sleigh', 'plane', () => app.countdown()),
          tile('Drop a present', 'Click it to open', 'box', () => app.present()),
          tile('Snow globe', 'A few seconds of blizzard', 'wind', () => app.blizzard()),
          tile('Fireworks', 'Coloured paper everywhere', 'sparkles', () => app.fireworks()),
          tile('Send the elves', 'Sweep up the deepest snow', 'wand', () => app.elves())),
        panel('On your screen', el('div', { class: 'pairs' },
          setting('Falling snow', 'snow', 'enabled'),
          setting('Christmas lights', 'lights', 'enabled'),
          setting('Santa visits', 'friends', 'santa'),
          setting('Elves clear snow', 'friends', 'elves'),
          setting('Snowman', 'friends', 'snowman'),
          setting('Christmas tree', 'friends', 'tree'))),
      ];
    },

    scenes: () => {
      const all = [...SCENES, ...app.state.saved];
      const name = el('input', { type: 'text', class: 'field', placeholder: 'Name your scene', maxlength: 24, 'aria-label': 'Scene name', 'data-key': 'scene-name' });
      const save = () => {
        if (app.saveScene(name.value.trim())) render();
        else name.focus();
      };
      name.addEventListener('keydown', (event) => event.key === 'Enter' && save());
      const mine = app.state.saved.some((s) => s.name === app.state.scene);
      return [
        el('div', { class: 'scene-grid' }, ...all.map((scene) => {
          const canvas = el('canvas', { 'aria-hidden': 'true' });
          paintScene(canvas, scene.settings, app.sheet());
          const chosen = app.state.scene === scene.name;
          return el('button', { type: 'button', class: 'scene-card', 'data-key': scene.name, 'aria-pressed': String(chosen), onclick: () => app.useScene(scene.name) },
            canvas, el('strong', {}, scene.name, chosen ? icon('check') : null), el('small', {}, scene.summary));
        })),
        panel('Keep what you have now',
          line(name, button('Save', save, { loud: true }), button('Delete', () => {
            app.deleteScene();
            render();
          }, { disabled: !mine })),
          note('Changed something on the Snow, Lights or Santa pages? Name it and it joins the scenes.')),
      ];
    },

    post: () => {
      const { post, meetings } = app.state;
      const count = el('span', { class: 'count' }, `${post.message.length}/${MESSAGE_LIMIT}`);
      const message = el('input', { type: 'text', class: 'field big', maxlength: MESSAGE_LIMIT, placeholder: countdownMessage(sleepsUntilChristmas()), 'aria-label': 'Banner message', 'data-key': 'message' });
      message.value = post.message;
      message.addEventListener('input', () => {
        post.message = message.value;
        count.textContent = `${message.value.length}/${MESSAGE_LIMIT}`;
      });
      const text = () => post.message.trim() || message.placeholder;
      message.addEventListener('keydown', (event) => event.key === 'Enter' && app.fly(text()));
      const write = (value) => {
        post.message = value;
        render();
      };

      const at = el('input', { type: 'time', class: 'field', 'aria-label': 'Send at', 'data-key': 'send-time', required: true });
      at.value = post.time;
      at.addEventListener('change', () => (post.time = at.value));

      const title = el('input', { type: 'text', class: 'field', maxlength: 24, placeholder: 'Team stand-up', 'aria-label': 'Event name', 'data-key': 'event' });
      title.value = meetings.draft;
      title.addEventListener('input', () => (meetings.draft = title.value));
      const when = el('select', { class: 'field', 'aria-label': 'Event starts', 'data-key': 'event-when' },
        ...[['10', 'in 10 seconds'], ['60', 'in 1 minute'], ['300', 'in 5 minutes'], ['1800', 'in 30 minutes'], ['3600', 'in 1 hour']].map(([v, n]) => el('option', { value: v }, n)));
      when.value = meetings.when;
      when.addEventListener('change', () => (meetings.when = when.value));
      const add = el('form', { class: 'line' }, title, when, el('button', { type: 'submit', class: 'pill loud', 'data-key': 'add-event' }, 'Add event'));
      add.addEventListener('submit', (event) => {
        event.preventDefault();
        app.addEvent(title.value.trim() || title.placeholder, Number(when.value));
      });

      const item = (symbol, time, label, tag, remove) => el('li', {},
        icon(symbol), el('span', { class: 'when' }, time), el('span', { class: 'what' }, label), el('small', {}, tag),
        el('button', { type: 'button', class: 'remove', 'aria-label': `Remove ${label}`, onclick: remove }, icon('close')));

      return [el('div', { class: 'columns' },
        el('div', { class: 'column' },
          panel('Write a banner',
            message,
            el('div', { class: 'flow' }, ...READY.map((ready) => button(ready, () => write(ready)))),
            line(button('Fly it now', () => app.fly(text()), { loud: true, symbol: 'plane' }),
              button('Let Santa write it', () => write(SANTA_LINES[(SANTA_LINES.indexOf(post.message) + 1) % SANTA_LINES.length])),
              count)),
          panel('Or send it later',
            line(el('span', {}, 'At'), at, toggle('Every day', post.daily, (on) => (post.daily = on)), button('Schedule', () => {
              app.schedule(text());
              render();
            })),
            post.scheduled.length
              ? el('ul', { class: 'list' }, ...post.scheduled.map((m) => item(m.daily ? 'repeat' : 'clock', app.time(m.at), m.text,
                m.daily ? 'Daily' : new Date(m.at).toDateString() === new Date().toDateString() ? 'Today' : 'Tomorrow', () => app.unschedule(m.id))))
              : note('Nothing waiting. Write a banner above, pick a time and press Schedule.'),
            note('Banners fly while this page stays open.'))),
        el('div', { class: 'column' },
          panel('Your meetings',
            toggle('Santa announces your meetings', meetings.on, (on) => app.setMeetings(on)),
            el('div', { class: 'line stacked' }, el('span', { class: 'label' }, 'Warn me'),
              chips('Warn me', [1, 2, 5, 10, 15].map((m) => [m, `${m} min`]), meetings.lead, (m) => (meetings.lead = m), { disabled: !meetings.on, even: true })),
            toggle("Show the meeting's name", meetings.titles, (on) => (meetings.titles = on), { disabled: !meetings.on }),
            add,
            meetings.events.length
              ? el('ul', { class: 'list' }, ...meetings.events.map((e) => item('calendar', app.time(e.at), e.title, e.started ? 'Started' : 'Coming up', () => app.removeEvent(e.id))))
              : note('Add an event and Santa flies past before it, then again as it starts.'),
            line(button('Show me how it looks', () => app.fly(meetings.titles ? 'Stand-up in 5 min' : 'Your meeting in 5 min'))),
            note('In the app, meetings come from your Mac’s Calendar and never leave it. This demo only knows the ones you add here.'))))];
    },

    timer: () => {
      const s = app.state;
      const svg = (tag, attributes) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        return node;
      };
      const ring = svg('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true' });
      const arc = svg('circle', { cx: 100, cy: 100, r: 92, class: 'arc', pathLength: 100 });
      ring.append(svg('circle', { cx: 100, cy: 100, r: 92, class: 'track' }), arc);
      const left = el('b', {});
      const label = el('small', {});
      const update = () => {
        const seconds = s.timer ? Math.ceil(s.timer.left) * 60 : s.timerMinutes * 60;
        left.textContent = clockText(seconds);
        label.textContent = !s.timer ? 'Ready' : s.timer.isBreak ? 'Break' : 'Snowing';
        arc.style.strokeDasharray = `${s.timer ? (1 - s.timer.left / s.timer.minutes) * 100 : 0} 100`;
      };
      update();
      tickers.push(update);
      return [el('div', { class: 'columns' },
        el('div', { class: 'column' }, el('section', { class: 'panel timer' },
          el('div', { class: 'ring' }, ring, el('div', {}, left, label)),
          s.timer
            ? button('Stop', () => app.stopTimer(), { symbol: 'stop' })
            : el('div', { class: 'timer-start' },
              chips('Length', [15, 25, 45, 60].map((m) => [m, `${m} min`]), s.timerMinutes, (m) => (s.timerMinutes = m)),
              button('Start snowing', () => app.startTimer(s.timerMinutes), { loud: true, symbol: 'play' })),
          note('In this demo a minute passes in a second.'))),
        el('div', { class: 'column' }, panel('How it works',
          el('ul', { class: 'steps' },
            el('li', {}, icon('snowflake'), 'The ground is swept, then snow gathers along the bottom of your screen as you work.'),
            el('li', {}, icon('flag'), 'A ribbon in the drift counts down the minutes.'),
            el('li', {}, icon('plane'), 'At the end Santa flies by to tell you, and the elves shovel it away.')),
          toggle('Follow with a 5 minute break', s.breakAfter, (on) => (s.breakAfter = on)),
          note('The time left also shows beside the snowflake in the menu bar.'))))];
    },

    advent: () => {
      const { advent } = app.state;
      const now = new Date();
      const december = now.getMonth() === 11;
      return [
        panel(null, el('div', { class: 'doors' }, ...DOORS.map((day) => {
          const open = advent.opened.has(day);
          const ready = canOpenDoor(day, now);
          const found = TREATS[treat(day).kind];
          return el('button', {
            type: 'button',
            class: `door${open ? ' open' : ''}${december && day === now.getDate() ? ' today' : ''}`,
            'data-key': `door-${day}`,
            disabled: !ready,
            'aria-label': open ? `Door ${day}, ${found.title}` : ready ? `Open door ${day}` : `Door ${day}, locked until ${day} December`,
            onclick: () => app.openDoor(day),
          }, open ? icon(found.icon, 'icon treat') : el('b', {}, String(day)),
          open ? el('small', {}, String(day)) : ready ? el('i') : icon('lock', 'icon lock'));
        })),
        note(december ? 'Each door lets something loose on your screen. Open an old one again to replay it.' : 'In the app, doors unlock day by day in December. Here you can try them all.')),
        el('section', { class: 'panel line' }, icon('gift'), el('span', { 'aria-live': 'polite' }, advent.last ?? `${advent.opened.size} of 24 doors opened`)),
      ];
    },

    snow: () => {
      const snow = app.state.settings.snow;
      const off = { disabled: !snow.enabled };
      const flat = { disabled: !snow.enabled || !snow.piles };
      return [el('div', { class: 'columns' },
        el('div', { class: 'column' }, panel('Falling',
          setting('Snow', 'snow', 'enabled'),
          el('div', { class: 'line' }, el('span', { class: 'label' }, 'Flakes'),
            chips('Flakes', [['soft', 'Soft dots'], ['crystal', 'Crystals'], ['mixed', 'Mixed']], snow.style, pick('snow', 'style'), off)),
          slider('Amount', 'snow', 'amount', 20, 1000, 10, (v) => String(v), off),
          slider('Flake size', 'snow', 'size', 1.5, 8, 0.5, (v) => `${v.toFixed(1)} pt`, off),
          slider('Speed', 'snow', 'speed', 0.3, 3, 0.1, times, off),
          slider('Wind', 'snow', 'wind', -1, 1, 0.05, (v) => (Math.abs(v) < 0.03 ? 'Calm' : v < 0 ? `← ${percent(-v)}` : `${percent(v)} →`), off),
          slider('Opacity', 'snow', 'opacity', 0.3, 1, 0.05, percent, off),
          setting('Gusts', 'snow', 'gusts', off))),
        el('div', { class: 'column' },
          panel('Settling',
            setting('Let it collect', 'snow', 'piles', off),
            slider('How fast it builds', 'snow', 'buildUp', 0.2, 3, 0.1, times, flat),
            slider('How deep', 'snow', 'pileDepth', 6, 50, 1, (v) => `${v} pt`, flat),
            setting('Pointer sweeps it away', 'snow', 'pointerSweeps', flat),
            note('Snow collects on smaller windows, the Dock and the bottom of the screen. Move a window to shake it off.')),
          panel('Comes alive',
            toggle('Typing storm: the faster you type, the harder it snows', app.state.mac.typingStorm, (on) => (app.state.mac.typingStorm = on)),
            toggle('Shake to stir: wiggle the pointer quickly for a flurry', app.state.mac.shakeToStir, (on) => (app.state.mac.shakeToStir = on)),
            note('Typing storm only counts how many keys are pressed. Which keys is never read.'))))];
    },

    lights: () => {
      const lights = app.state.settings.lights;
      const off = { disabled: !lights.enabled };
      const strip = el('canvas', { class: 'string-preview', 'aria-hidden': 'true' });
      painters.push((dt, time) => paintString(strip, app.state.settings.lights, time));
      const edge = (label, key) => el('button', {
        type: 'button', class: 'chip', 'data-key': `edge-${key}`, disabled: !lights.enabled, 'aria-pressed': String(lights[key]),
        onclick: () => {
          app.state.settings.lights[key] = !app.state.settings.lights[key];
          app.touched();
          render();
        },
      }, label);
      const swatch = (key, id, label, art) => el('button', {
        type: 'button', class: 'swatch', 'data-key': `${key}-${id}`, disabled: !lights.enabled, 'aria-pressed': String(lights[key] === id),
        onclick: () => {
          pick('lights', key)(id);
          render();
        },
      }, art, el('span', {}, label));
      return [
        panel(null, strip, setting('Lights', 'lights', 'enabled'),
          el('div', { class: 'line' }, el('span', { class: 'label' }, 'Edges'),
            el('div', { class: 'chips', role: 'group', 'aria-label': 'Edges' }, edge('Top', 'top'), edge('Bottom', 'bottom'), edge('Left', 'left'), edge('Right', 'right')))),
        el('div', { class: 'columns' },
          el('div', { class: 'column' },
            panel('Bulbs', el('div', { class: 'swatches' }, ...BULBS.map(([id, label]) => {
              const canvas = el('canvas', { class: 'bulb-art', 'aria-hidden': 'true' });
              paintBulb(canvas, lights, id);
              return swatch('style', id, label, canvas);
            }))),
            panel('Movement',
              chips('Pattern', [['steady', 'Steady'], ['twinkle', 'Twinkle'], ['chase', 'Chase'], ['alternate', 'Alternate'], ['fade', 'Slow fade']], lights.pattern, pick('lights', 'pattern'), { ...off, even: true }),
              slider('Blink speed', 'lights', 'speed', 0.2, 3, 0.1, times, off))),
          el('div', { class: 'column' },
            panel('Colours', el('div', { class: 'swatches' }, ...COLOURS.map(([id, label]) => {
              const dot = el('i', { class: 'dot', 'aria-hidden': 'true' });
              const colors = PALETTES[id];
              dot.style.background = colors.length === 1 ? colors[0]
                : `conic-gradient(${colors.map((c, i) => `${c} ${(i / colors.length) * 360}deg ${((i + 1) / colors.length) * 360}deg`).join(', ')})`;
              return swatch('palette', id, label, dot);
            }))),
            panel('Shape of the string',
              slider('Bulb size', 'lights', 'size', 0.6, 2, 0.1, times, off),
              slider('Spacing', 'lights', 'spacing', 18, 100, 1, (v) => `${v} pt`, off),
              slider('Glow', 'lights', 'glow', 0, 1, 0.05, percent, off),
              slider('Sag', 'lights', 'sag', 0, 1, 0.05, percent, off)))),
      ];
    },

    friends: () => {
      const friends = app.state.settings.friends;
      const off = { disabled: !friends.santa };
      return [el('div', { class: 'columns' },
        el('div', { class: 'column' }, panel('Santa',
          setting('Santa visits', 'friends', 'santa'),
          slider('Between visits', 'friends', 'santaEveryMinutes', 0.5, 30, 0.5, (v) => (v < 1 ? `${Math.round(v * 60)} s` : `${Math.round(v)} min`), off),
          setting('Flies across as well as driving on the Dock', 'friends', 'santaFlies', off),
          setting('Drops presents (click one to open it)', 'friends', 'presents', off),
          line(button('Send him now  (⌃⌥⌘S)', () => app.santa({}))))),
        el('div', { class: 'column' }, panel('Friends',
          setting('Elves clear snow where it builds up', 'friends', 'elves'),
          slider('Penguins', 'friends', 'penguins', 0, 8, 1, (v) => String(v)),
          setting('Snowman who builds himself', 'friends', 'snowman'),
          setting('Christmas tree', 'friends', 'tree'))))];
    },

    mac: () => {
      const { mac } = app.state;
      const keep = (label, key, after) => toggle(label, mac[key], (on) => {
        mac[key] = on;
        after?.(on);
      });
      const link = (url, what, run) => el('li', {}, el('button', { type: 'button', class: 'link', 'data-key': url, onclick: run }, url), el('small', {}, what));
      return [el('div', { class: 'columns' },
        el('div', { class: 'column' },
          panel('Stay out of the way',
            keep('Hide during calls (camera or microphone in use)', 'quietInCalls'),
            keep('Show over full-screen apps', 'fullScreen'),
            note('Full-screen video always hides the decorations. Reduce Motion, in Accessibility settings, calms them.')),
          panel('Feel',
            keep('Sleigh bells and chimes', 'sounds', (on) => app.setSounds(on)),
            keep('Trackpad taps', 'haptics')),
          panel('Start-up', keep('Open at login', 'login'),
            toggle('Hide the Dock (to see the snow ride down)', app.state.dockHidden, (on) => app.hideDock(on)))),
        el('div', { class: 'column' }, panel('Control it from anywhere',
          el('ul', { class: 'links' },
            link('brrrdock://santa?message=Build+passed', 'Fly a message', () => app.fly('Build passed')),
            link('brrrdock://timer?minutes=25', 'Start a snow timer', () => app.startTimer(25)),
            link('brrrdock://fireworks', 'Fireworks', () => app.fireworks()),
            link('brrrdock://blizzard', 'Snow globe', () => app.blizzard()),
            link('brrrdock://present', 'Drop a present', () => app.present()),
            link('brrrdock://clean', 'Send the elves', () => app.elves()),
            link('brrrdock://scene?name=Blizzard', 'Change scene', () => app.useScene('Blizzard'))),
          note('Open these links from Shortcuts, Raycast, a script or the Terminal. Click one to try it here.'))))];
    },
  };

  // ---- Frame.

  function renderNav() {
    nav.replaceChildren(
      el('p', { class: 'app-brand' }, icon('snowflake'), 'Brrrdock'),
      ...GROUPS.flatMap(([group, ids]) => [
        el('p', { class: 'app-group' }, group),
        ...ids.map((id) => el('button', { type: 'button', 'data-key': `nav-${id}`, 'aria-current': id === current ? 'page' : null, onclick: () => open(id) },
          icon(PAGES[id][1]), el('span', {}, PAGES[id][0]),
          id === 'timer' && app.state.timer ? el('small', {}, clockText(Math.ceil(app.state.timer.left) * 60)) : null)),
      ]),
    );
  }

  function render() {
    if (root.hidden) return;
    const held = root.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null;
    const scroll = page.dataset.page === current ? page.scrollTop : 0;
    const across = nav.scrollLeft;
    painters = [];
    tickers = [];
    renderNav();
    const [title, , subtitle] = PAGES[current];
    page.dataset.page = current;
    page.setAttribute('aria-label', title);
    page.replaceChildren(el('header', { class: 'app-head' }, el('h2', {}, title), el('p', {}, subtitle)), ...pages[current]());
    page.scrollTop = scroll;
    nav.scrollLeft = across;
    for (const paint of painters) paint(0, performance.now() / 1000);
    if (held) root.querySelector(`[data-key="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  }

  function open(id) {
    current = id;
    render();
  }

  return {
    render,
    open,
    /** Puts the keyboard on a control of the page being shown. */
    focus(key) {
      const target = root.querySelector(`[data-key="${CSS.escape(key)}"]`);
      target?.focus({ preventScroll: true });
      // Scroll the page only: scrollIntoView would move the whole screen with it.
      if (target) page.scrollTop += target.getBoundingClientRect().top - page.getBoundingClientRect().top - page.clientHeight / 3;
    },
    get page() {
      return current;
    },
    paint(dt, time) {
      if (root.hidden) return;
      for (const paint of painters) paint(dt, time);
    },
    tick() {
      if (root.hidden) return;
      for (const update of tickers) update();
      const badge = nav.querySelector('[data-key="nav-timer"] small');
      if (badge && app.state.timer) badge.textContent = clockText(Math.ceil(app.state.timer.left) * 60);
    },
  };
}
