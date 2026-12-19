// Puts the page together: the demo Mac, what its buttons do, and the winter around it.
import { computeLedges, FLOOR, DOCK } from './engine/ledges.js';
import { SnowField } from './engine/snow.js';
import { drawLights } from './engine/lights.js';
import { Friends } from './engine/friends.js';
import { SCENES, settingsFor } from './engine/presets.js';
import { loadSheet, flakeSprites } from './engine/sprites.js';
import { countdownMessage, clockText, treat, meetingBanner } from './engine/events.js';
import { createWindows } from './ui/windows.js';
import { createPrompt } from './ui/prompt.js';
import { createMenu } from './ui/menu.js';
import { magnify } from './ui/dock.js';
import { drawCalendar } from './ui/calendar.js';
import { sleepsUntilChristmas, sleepsLabel } from './ui/countdown.js';
import { createShader } from './fx/gl.js';
import { SKY } from './fx/shaders.js';
import { setSound, sleighBells } from './audio.js';
import { fetchReleases } from './releases.js';
import { showDownloads } from './ui/downloads.js';
import { createInstaller } from './ui/install.js';
import { SITE } from './config.js';

const MENU_BAR = 30;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const screen = $('#screen');
const canvas = $('#snow');
const dock = $('#dock');
const notes = $('.notes');
const calendar = $('.calendar');
const ctx = canvas.getContext('2d');

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 760px)');

/** The light each scene throws on the page. */
const GLOWS = {
  'Classic Christmas': '#2f55c8',
  'Cozy Cabin': '#a8521f',
  'Winter Wonderland': '#3d8fc4',
  'Candy Cane': '#b3284c',
  Blizzard: '#5d6f8c',
  "Santa's Night": '#5c3db8',
  'Bauble Garland': '#127a5a',
  'Quiet Workday': '#2f5577',
};
const BULBS = ['classic', 'fairy', 'globe', 'star', 'icicle', 'cane', 'bauble', 'lantern'];

const state = {
  scene: 'Classic Christmas',
  settings: settingsFor('Classic Christmas'),
  paused: false,
  blizzard: 0,
  parade: 0,
  golden: 0,
  storm: 0,
  timer: null,
  meetings: { on: false, lead: 5, events: [] },
  mac: { sounds: false, typingStorm: true, shakeToStir: true },
};

const field = new SnowField();
const friends = new Friends();
const windows = createWindows(screen, [notes, calendar], () => requestAnimationFrame(redraw));
const sprites = flakeSprites();
let sheet = null;
let pointer = null;
let size = { width: 0, height: 0 };
let seeded = false;
/** How far the whole Mac is shrunk to fit: 1 except on phones. */
let scale = 1;

// ---- What the buttons do.

const lookAtScreen = () => {
  const box = screen.getBoundingClientRect();
  const behavior = calm.matches ? 'auto' : 'smooth';
  // On a phone the Mac goes to the top, where the menu sheet leaves it in view.
  if (narrow.matches) {
    if (box.top < 56 || box.top > innerHeight * 0.25) screen.scrollIntoView({ behavior, block: 'start' });
  } else if (box.bottom < innerHeight * 0.5 || box.top > innerHeight * 0.4) screen.scrollIntoView({ behavior, block: 'center' });
};
/** Something is about to happen on the screen: show it, and let it move. */
const perform = () => {
  lookAtScreen();
  if (state.paused) app.setPaused(false);
};

/** For the actions that are about settled snow: makes sure some can settle. */
const needDrifts = () => {
  const snow = state.settings.snow;
  if (!(snow.enabled && snow.piles)) {
    snow.enabled = snow.piles = true;
    app.touched();
  }
  field.sync(currentLedges());
};

function showMood() {
  if (!GLOWS[state.scene]) return;
  target = rgb(GLOWS[state.scene]);
  sky?.redraw();
}

function markScene() {
  for (const button of $$('[data-scene]')) button.setAttribute('aria-pressed', String(button.dataset.scene === state.scene));
}

const app = {
  state,
  time: (ms) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(ms),
  useScene(name) {
    const found = SCENES.find((s) => s.name === name);
    if (!found) return;
    state.scene = name;
    state.settings = structuredClone(found.settings);
    showMood();
    markScene();
    redrawSoon();
  },
  /** A setting changed by hand: it is no longer the scene it started as. */
  touched() {
    const found = SCENES.find((s) => s.name === state.scene);
    if (found && JSON.stringify(found.settings) !== JSON.stringify(state.settings)) {
      state.scene = '';
      markScene();
    }
    redrawSoon();
  },
  toggle(group, key) {
    state.settings[group][key] = !state.settings[group][key];
    app.touched();
  },
  nextLights() {
    perform();
    const { lights } = state.settings;
    lights.style = BULBS[(BULBS.indexOf(lights.style) + 1) % BULBS.length];
    lights.enabled = true;
    app.touched();
  },
  santa(options) {
    perform();
    friends.sendSanta(options);
    sleighBells();
  },
  fly: (message) => app.santa({ flying: true, message, altitude: 0.2 }),
  countdown: () => app.fly(countdownMessage(sleepsUntilChristmas())),
  present() {
    perform();
    friends.dropPresent(size.width);
  },
  elves() {
    perform();
    needDrifts();
    // Give them something to do if the screen is nearly bare.
    if (field.depth(FLOOR, size.width * 0.3) < 8) field.lay(FLOOR, 18);
    friends.sendElves(currentLedges(), field, size.width);
  },
  fireworks() {
    perform();
    friends.fireworks(size.width, size.height);
  },
  blizzard() {
    perform();
    state.blizzard = 7;
  },
  startTimer(minutes) {
    perform();
    needDrifts();
    // A minute passes in a second here.
    state.timer = { minutes, left: minutes };
    field.lay(FLOOR, 0);
    field.lay(DOCK, 0);
    showBadge();
  },
  stopTimer() {
    state.timer = null;
    showBadge();
  },
  shake() {
    perform();
    if (!windows.isOpen(notes)) windows.open(notes);
    needDrifts();
    if (field.depth(1, notes.offsetWidth / 2) < 3) field.lay(1, 14);
    windows.shake(notes);
  },
  setPaused(paused) {
    state.paused = paused;
    $('#paused').hidden = !paused;
    $('#pause').textContent = paused ? 'Play the demo' : 'Pause the demo';
    run();
  },
  setSounds(on) {
    state.mac.sounds = on;
    setSound(on);
    $('#sound').setAttribute('aria-pressed', String(on));
    $('#sound span').textContent = on ? 'Sound on' : 'Sound off';
    if (on) sleighBells();
  },
  setMeetings(on) {
    state.meetings.on = on;
  },
  addEvent(title, seconds) {
    perform();
    const { meetings } = state;
    meetings.events = [...meetings.events, { title, at: Date.now() + seconds * 1000 }].sort((a, b) => a.at - b.at).slice(-4);
    meetings.on = true;
    showEvents();
    everySecond();
  },
  nextMeeting: () => state.meetings.events.find((e) => !e.started),
  /** Today's door of the advent calendar; outside December, any of them. */
  openDoor() {
    const now = new Date();
    const found = treat(now.getMonth() === 11 ? Math.min(24, now.getDate()) : 1 + Math.floor(Math.random() * 24));
    if (found.kind === 'flight') app.fly(found.message);
    else if (found.kind === 'presents') for (let i = 0; i < 3; i++) app.present();
    else if (found.kind === 'blizzard') app.blizzard();
    else if (found.kind === 'fireworks') app.fireworks();
    else {
      perform();
      state[found.kind === 'penguinParade' ? 'parade' : 'golden'] = 9;
    }
  },
  banner() {
    lookAtScreen();
    prompt.banner();
  },
  event() {
    lookAtScreen();
    prompt.event();
  },
  /** Opens the snowflake menu, for the buttons that point at it. */
  menu() {
    lookAtScreen();
    prompt.close();
    menu.open();
  },
};

const prompt = createPrompt($('#prompt'), $('#snowflake'), app);
const menu = createMenu($('#menu'), $('#snowflake'), app);

// ---- Layout.

function arrange() {
  const width = screen.clientWidth;
  // The windows keep to the edges, so the wallpaper shows between them.
  windows.move(notes, 18, 92);
  windows.move(calendar, width - calendar.offsetWidth - 18, 120);
  // Two windows would cover a mid-sized screen; the Dock still opens this one.
  if (width < 840) calendar.hidden = true;
  placeHint();
  menu.place();
}

/** The hint's arrow points at the snowflake. */
function placeHint() {
  const stage = $('#stage').getBoundingClientRect();
  const button = $('#snowflake').getBoundingClientRect();
  const hint = $('#hint');
  const middle = button.left - stage.left + button.width / 2;
  hint.style.left = `${Math.max(0, middle - hint.offsetWidth + 6)}px`;
  const ring = $('#ring');
  const circle = ring.getBoundingClientRect();
  ring.style.left = `${middle - circle.width / 2}px`;
  ring.style.top = `${button.top - stage.top + button.height / 2 - circle.height / 2}px`;
}

/** On phones the Mac keeps its desktop size and is scaled to the width there is. */
function fit() {
  const mac = $('#macbook');
  scale = narrow.matches ? $('#stage').clientWidth / mac.offsetWidth : 1;
  mac.style.setProperty('--k', String(scale));
  // A scaled box still takes its full height in the page: give the rest back.
  mac.style.marginBottom = narrow.matches ? `${mac.offsetHeight * (scale - 1)}px` : '';
}

/** The menu and the panel leave the shrunken screen on phones, to be full-size sheets. */
function seatSheets() {
  for (const box of [$('#menu'), $('#prompt')]) {
    box.classList.toggle('sheet', narrow.matches);
    const home = narrow.matches ? document.body : screen;
    if (box.parentElement !== home) home.insertBefore(box, narrow.matches ? null : canvas);
  }
}

function resize() {
  seatSheets();
  fit();
  const ratio = Math.min(2, (window.devicePixelRatio || 1) * scale);
  size = { width: screen.clientWidth, height: screen.clientHeight };
  canvas.width = Math.round(size.width * ratio);
  canvas.height = Math.round(size.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  field.resize(size.width, size.height);
  seeded = false;
  arrange();
  redraw();
}

function currentLedges() {
  const origin = screen.getBoundingClientRect();
  const r = dock.getBoundingClientRect();
  const top = (r.top - origin.top) / scale;
  return computeLedges({
    width: size.width,
    height: size.height,
    windows: windows.rects(),
    dock: top < size.height - 3 ? { x0: (r.left - origin.left) / scale, x1: (r.right - origin.left) / scale, y: top, bottom: (r.bottom - origin.top) / scale } : null,
    // Paused, snow rides along: clumps shaken loose would hang in mid-air.
    dragged: windows.dragged && !state.paused,
  });
}

// ---- The loop.

/** One still picture, for while the demo is paused. */
function redraw() {
  if (state.paused) frame(0, performance.now() / 1000);
}
const redrawSoon = () => requestAnimationFrame(redraw);

function frame(dt, time, elapsed = dt) {
  const settings = state.settings;
  const snow = { ...settings.snow };
  let lights = { ...settings.lights };
  const company = { ...settings.friends };
  if (state.storm > 0.01) {
    state.storm *= Math.exp(-dt * 0.9);
    snow.amount *= 1 + state.storm * 2.5;
    snow.speed *= 1 + state.storm * 0.6;
  }
  if (state.blizzard > 0) {
    state.blizzard -= dt;
    Object.assign(snow, { enabled: true, amount: Math.max(700, snow.amount * 3), speed: snow.speed * 1.8, wind: 0.9 });
  }
  if (state.parade > 0) {
    state.parade -= dt;
    company.penguins = 10;
  }
  if (state.golden > 0) {
    state.golden -= dt;
    lights = { ...lights, enabled: true, style: 'star', palette: 'gold', pattern: 'chase' };
  }
  if (calm.matches) {
    snow.speed *= 0.5;
    snow.gusts = false;
    lights.pattern = 'steady';
    company.santa = false;
  }

  const ledges = currentLedges();
  field.step(dt, snow, ledges, pointer);
  if (!seeded && field.piles.has(1)) {
    // Nobody should have to wait for the first drift.
    for (const id of field.piles.keys()) field.lay(id, id === FLOOR ? 12 : 9);
    seeded = true;
  }
  // Clocks keep real time even when frames come slowly.
  stepTimer(elapsed);
  friends.step(dt, company, ledges, field, size.width, size.height);

  ctx.clearRect(0, 0, size.width, size.height);
  field.drawPiles(ctx, ledges, snow.opacity);
  friends.draw(ctx, sheet, company, size.width, size.height, ledges);
  if (snow.enabled) field.drawFlakes(ctx, snow, sprites);
  drawLights(ctx, lights, size.width, MENU_BAR, time, pointer, size.height);
  drawTimer();
}

let lastSecond = -1;

function stepTimer(dt) {
  const timer = state.timer;
  if (!timer) return;
  timer.left -= dt;
  field.raise(FLOOR, (1 - Math.max(0, timer.left) / timer.minutes) * 24);
  if (Math.ceil(timer.left) !== lastSecond) {
    lastSecond = Math.ceil(timer.left);
    showBadge();
  }
  if (timer.left > 0) return;
  state.timer = null;
  friends.sendSanta({ flying: true, message: 'Time for a break', altitude: 0.2 });
  sleighBells();
  friends.sendElves(currentLedges(), field, size.width);
  showBadge();
}

/** The time left, beside the snowflake. */
function showBadge() {
  const badge = $('#timer-badge');
  badge.hidden = !state.timer;
  if (state.timer) badge.textContent = clockText(Math.ceil(state.timer.left) * 60);
  menu.place();
}

function drawTimer() {
  if (!state.timer) return;
  const x = size.width / 2;
  const y = size.height - 112;
  ctx.fillStyle = '#c2141f';
  ctx.beginPath();
  ctx.roundRect(x - 104, y - 17, 208, 34, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Snow timer: ${Math.ceil(state.timer.left)} min left`, x, y + 1);
}

/** Santa announces a meeting when its time comes. */
function everySecond() {
  if (state.paused || document.hidden || friends.santaIsOut || !state.meetings.on) return;
  const line = meetingBanner(state.meetings.events, Date.now(), state.meetings.lead, true);
  if (!line) return;
  friends.sendSanta({ flying: true, message: line, altitude: 0.2 });
  sleighBells();
}

let last = 0;
let visible = true;
let handle = 0;
function tick(now) {
  const elapsed = Math.min(1, Math.max(0, (now - last) / 1000) || 0);
  last = now;
  frame(Math.min(0.05, elapsed), now / 1000, elapsed);
  handle = requestAnimationFrame(tick);
}
/** Runs only while there is something to look at. */
function run() {
  const wanted = visible && !document.hidden && !state.paused;
  if (wanted && !handle) {
    last = performance.now();
    handle = requestAnimationFrame(tick);
  } else if (!wanted && handle) {
    cancelAnimationFrame(handle);
    handle = 0;
  }
}

// ---- The demo's pointer and keys.

let shake = { x: 0, way: 0, turns: [] };
screen.addEventListener('pointermove', (event) => {
  const origin = screen.getBoundingClientRect();
  pointer = { x: (event.clientX - origin.left) / scale, y: (event.clientY - origin.top) / scale };
  screen.style.setProperty('--x', `${pointer.x}px`);
  screen.style.setProperty('--y', `${pointer.y}px`);
  const moved = event.clientX - shake.x;
  if (!state.mac.shakeToStir || event.buttons || Math.abs(moved) < 24) return;
  const way = Math.sign(moved);
  const now = performance.now();
  if (shake.way && way !== shake.way) shake.turns = [...shake.turns.filter((t) => now - t < 1200), now];
  shake = { ...shake, x: event.clientX, way };
  if (shake.turns.length >= 6) {
    shake.turns = [];
    state.blizzard = 3;
  }
});
screen.addEventListener('pointerleave', () => (pointer = null));
screen.addEventListener('click', (event) => {
  if (event.target.closest('.win, .menu, .prompt, .dock, .menubar, .tap')) return;
  const origin = screen.getBoundingClientRect();
  friends.click((event.clientX - origin.left) / scale, (event.clientY - origin.top) / scale);
});
// The menu closes on a click anywhere else.
document.addEventListener('pointerdown', (event) => {
  // A sheet's backdrop is the body itself: that closes on the click, so nothing underneath gets the tap.
  if (narrow.matches && event.target === document.body) return;
  if (menu.isOpen && !event.target.closest('#menu, #snowflake')) menu.close();
});

document.addEventListener('click', (event) => {
  if (!narrow.matches || event.target !== document.body) return;
  menu.close();
  prompt.close();
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.altKey && event.metaKey && event.code === 'KeyS') {
    event.preventDefault();
    app.santa({});
    return;
  }
  if (state.mac.typingStorm && visible && event.key.length === 1) state.storm = Math.min(1, state.storm + 0.12);
});

$('#pause').addEventListener('click', () => app.setPaused(!state.paused));
$('#sound').addEventListener('click', () => app.setSounds(!state.mac.sounds));
for (const button of $$('[data-scene]')) button.addEventListener('click', () => app.useScene(button.dataset.scene));
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-do]');
  if (!trigger) return;
  const [action, argument] = trigger.dataset.do.split(':');
  if (action === 'window') windows.open(argument === 'notes' ? notes : calendar);
  else if (action === 'timer') app.startTimer(25);
  else if (action === 'mail') app.fly("You've got mail!");
  else if (action === 'music') app.setSounds(!state.mac.sounds);
  else if (action === 'sweep') {
    for (const id of field.piles.keys()) field.lay(id, 0);
    redrawSoon();
  } else if (action === 'reopen') {
    windows.open(notes);
    windows.open(calendar);
  } else app[action]?.();
});

// ---- The Mac's clock and calendar.

function clock() {
  $('#clock').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date()).replaceAll(',', '');
}

function showEvents() {
  const next = app.nextMeeting();
  $('#next-event').textContent = next ? `${next.title} at ${app.time(next.at)}` : 'No events today';
}

// ---- The sky.

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
let target = rgb(GLOWS[state.scene]);
const glow = [...target];
let mouse = { x: -9999, y: -9999 };
addEventListener('pointermove', (event) => (mouse = { x: event.clientX, y: event.clientY }), { passive: true });

const skyCanvas = $('#sky');
const sky = createShader(skyCanvas, SKY, {
  scale: 0.75,
  moving: () => !state.paused && !calm.matches,
  frame(set, dt) {
    // Eases from one scene's light to the next; at once when nothing is moving.
    const ease = dt ? Math.min(1, dt * 2.5) : 1;
    glow.forEach((v, k) => (glow[k] = v + (target[k] - v) * ease));
    set('u_glow', ...glow);
    set('u_ratio', skyCanvas.width / skyCanvas.clientWidth);
    set('u_pointer', mouse.x, skyCanvas.clientHeight - mouse.y);
    set('u_scroll', scrollY);
  },
});

// The bar floats once the page has moved.
const top = $('#top');
// Two thresholds, so it doesn't flicker between shapes when resting near the top.
const stuck = () => top.classList.toggle('stuck', scrollY > (top.classList.contains('stuck') ? 8 : 36));
addEventListener('scroll', stuck, { passive: true });
stuck();

// ---- Downloads.

// Chrome says "macOS", Safari says "MacIntel"; an iPad also claims to be a Mac, but has touch points.
const onMac = /mac/i.test(navigator.userAgentData?.platform ?? navigator.platform) && navigator.maxTouchPoints < 2;

// ---- Start.

magnify(dock);
drawCalendar($('#month'), $('#days'));
showEvents();
$('#dock-day').textContent = String(new Date().getDate());
$('#sleeps').textContent = sleepsLabel(sleepsUntilChristmas());
clock();
setInterval(clock, 20_000);
setInterval(everySecond, 1000);
showMood();
markScene();

if (SITE.notarised) for (const step of $$('[data-unnotarised]')) step.remove();

// A link to a closed question opens it.
function openTarget() {
  const found = location.hash && document.getElementById(location.hash.slice(1));
  if (found?.tagName === 'DETAILS') found.open = true;
}
addEventListener('hashchange', openTarget);
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  const found = link && document.getElementById(link.getAttribute('href').slice(1));
  if (found?.tagName === 'DETAILS') found.open = true;
});
openTarget();

resize();
let resizing = 0;
const watcher = new ResizeObserver(() => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    const before = scale;
    fit();
    if (screen.clientWidth !== size.width || screen.clientHeight !== size.height || scale !== before) resize();
    else placeHint();
  }, 120);
});
watcher.observe(screen);
watcher.observe($('#stage'));
narrow.addEventListener('change', resize);

// The lid opens once, then everything is measured where it came to rest.
const macbook = $('#macbook');
// The hint points at the snowflake once there is an open Mac to point at.
const stage = $('#stage');
// Each letter is its own span, so the words can be drawn one after another.
const words = $('#words text');
if (narrow.matches) words.textContent = $('#hint .sr').textContent = 'Tap the penguin';
words.replaceChildren(...[...words.textContent].map((letter, i) => {
  const span = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
  span.textContent = letter;
  span.style.animationDelay = `${i * 75}ms`;
  return span;
}));
/** Waits for the handwriting font, so the words are measured and drawn in it. */
const writeHint = () => Promise.resolve(document.fonts?.load('500 20px Caveat')).catch(() => {}).then(() => {
  $('#words').setAttribute('width', String(Math.ceil(words.getComputedTextLength()) + 4));
  placeHint();
  stage.classList.add('write');
});
if (!calm.matches && scrollY < 40) {
  macbook.classList.add('waking');
  const settle = () => {
    if (!macbook.classList.contains('waking')) return;
    macbook.classList.remove('waking');
    writeHint();
    seeded = false;
    arrange();
  };
  $('#lid').addEventListener('animationend', (event) => event.animationName === 'wake' && settle());
  setTimeout(settle, 2200);
} else {
  writeHint();
}

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  run();
}).observe(screen);
document.addEventListener('visibilitychange', run);
document.fonts?.ready.then(placeHint);
loadSheet('assets/atlas.png').then((image) => {
  sheet = image;
  redraw();
}).catch(() => {});
createInstaller($('#installer'), onMac);
fetchReleases().then((found) => showDownloads(found, onMac));
run();
