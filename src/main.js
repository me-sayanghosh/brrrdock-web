// Puts the page together: the demo Mac, what its buttons do, and the winter around it.
import { computeLedges, FLOOR, DOCK } from './engine/ledges.js';
import { SnowField } from './engine/snow.js';
import { drawLights } from './engine/lights.js';
import { Friends } from './engine/friends.js';
import { SCENES, settingsFor } from './engine/presets.js';
import { loadSheet, flakeSprites } from './engine/sprites.js';
import { countdownMessage, clockText, treat, TREATS, canOpenDoor, nextOccurrence, takeDue, meetingBanner } from './engine/events.js';
import { createWindows } from './ui/windows.js';
import { createApp } from './ui/app.js';
import { createMenu } from './ui/menu.js';
import { magnify } from './ui/dock.js';
import { drawCalendar } from './ui/calendar.js';
import { sleepsUntilChristmas, sleepsLabel } from './ui/countdown.js';
import { drawCards } from './ui/features.js';
import { createShader } from './fx/gl.js';
import { SKY, FROST, FIRE } from './fx/shaders.js';
import { createGarland } from './fx/garland.js';
import { sparkTrail, magnetic, spotlight } from './fx/interact.js';
import { setSound, sleighBells } from './audio.js';
import { fetchReleases } from './releases.js';
import { showDownloads } from './ui/downloads.js';
import { SITE } from './config.js';

const MENU_BAR = 30;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const screen = $('#screen');
const canvas = $('#snow');
const dock = $('#dock');
const notes = $('.notes');
const calendar = $('.calendar');
const appWindowElement = $('.appwin');
const wallpaper = $('#wallpaper');
const ctx = canvas.getContext('2d');

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 760px)');

/** Each scene's hour on the Mac's wallpaper, and the colours of the sky around it. */
const MOODS = {
  'Classic Christmas': { wall: 'night', top: '#030817', low: '#12325a', aurora: '#19d98a', aurora2: '#3567ff' },
  'Cozy Cabin': { wall: 'night', top: '#0e0711', low: '#3d1a17', aurora: '#ff9b30', aurora2: '#c4153a' },
  'Winter Wonderland': { wall: 'day', top: '#061536', low: '#2c5d92', aurora: '#7fe4ff', aurora2: '#8f9bff' },
  'Candy Cane': { wall: 'dusk', top: '#160619', low: '#561330', aurora: '#ff3a5c', aurora2: '#ffd4dc' },
  Blizzard: { wall: 'day', top: '#111a2a', low: '#4a5d7c', aurora: '#8fb0d0', aurora2: '#dbe6f5' },
  "Santa's Night": { wall: 'night', top: '#02030c', low: '#21154d', aurora: '#ffc23c', aurora2: '#7043ff' },
  'Bauble Garland': { wall: 'dusk', top: '#04130f', low: '#0f4236', aurora: '#ffcc47', aurora2: '#17c98d' },
  'Quiet Workday': { wall: 'day', top: '#0a1424', low: '#233f60', aurora: '#53bdb6', aurora2: '#7ea2cf' },
};

const state = {
  scene: 'Classic Christmas',
  settings: settingsFor('Classic Christmas'),
  saved: [],
  dockHidden: false,
  paused: false,
  blizzard: 0,
  parade: 0,
  golden: 0,
  storm: 0,
  timer: null,
  timerMinutes: 25,
  breakAfter: false,
  post: { message: '', time: inAnHour(), daily: false, scheduled: [] },
  meetings: { on: false, lead: 5, titles: true, events: [], draft: '', when: '60' },
  advent: { opened: new Set(), last: null },
  mac: { quietInCalls: true, fullScreen: true, sounds: false, haptics: true, login: false, typingStorm: true, shakeToStir: true },
};

function inAnHour() {
  return new Date(Date.now() + 3_600_000).toTimeString().slice(0, 5);
}

const field = new SnowField();
const friends = new Friends();
const windows = createWindows(screen, [notes, calendar, appWindowElement], () => requestAnimationFrame(redraw));
const sprites = flakeSprites();
let sheet = null;
let pointer = null;
let size = { width: 0, height: 0 };
let seeded = false;
let nextId = 1;

// ---- What the buttons do.

const lookAtScreen = () => {
  const box = screen.getBoundingClientRect();
  if (box.bottom < innerHeight * 0.5 || box.top > innerHeight * 0.4) screen.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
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
    appWindow.render();
  }
  field.sync(currentLedges());
};

const everyScene = () => [...SCENES, ...state.saved];

function showMood() {
  const mood = MOODS[state.scene];
  if (!mood) return;
  wallpaper.src = `assets/wallpaper-${mood.wall}.svg`;
  target = skyColors(mood);
  document.documentElement.style.setProperty('--mood', mood.aurora);
  sky?.redraw();
}

function markScene() {
  for (const button of $$('[data-scene]')) button.setAttribute('aria-pressed', String(button.dataset.scene === state.scene));
}

const app = {
  state,
  sheet: () => sheet,
  time: (ms) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(ms),
  useScene(name) {
    const found = everyScene().find((s) => s.name === name);
    if (!found) return;
    state.scene = name;
    state.settings = structuredClone(found.settings);
    showMood();
    markScene();
    appWindow.render();
    redrawSoon();
  },
  /** A setting changed by hand: it is no longer the scene it started as. */
  touched() {
    const found = everyScene().find((s) => s.name === state.scene);
    if (found && JSON.stringify(found.settings) !== JSON.stringify(state.settings)) {
      state.scene = '';
      markScene();
    }
    redrawSoon();
  },
  toggle(group, key) {
    state.settings[group][key] = !state.settings[group][key];
    app.touched();
    appWindow.render();
  },
  saveScene(name) {
    if (!name || SCENES.some((s) => s.name === name)) return false;
    state.saved = [...state.saved.filter((s) => s.name !== name), { name, summary: 'Your own scene.', settings: structuredClone(state.settings) }];
    state.scene = name;
    markScene();
    return true;
  },
  deleteScene() {
    state.saved = state.saved.filter((s) => s.name !== state.scene);
    state.scene = '';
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
  startTimer(minutes, isBreak = false) {
    if (!isBreak) perform();
    needDrifts();
    // A minute passes in a second here.
    state.timer = { minutes, left: minutes, isBreak };
    field.lay(FLOOR, 0);
    field.lay(DOCK, 0);
    appWindow.render();
    showBadge();
  },
  stopTimer() {
    state.timer = null;
    appWindow.render();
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
    appWindow.render();
    run();
  },
  hideDock(hidden) {
    state.dockHidden = hidden;
    dock.classList.toggle('away', hidden);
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
    appWindow.render();
  },
  addEvent(title, seconds) {
    const { meetings } = state;
    meetings.events = [...meetings.events, { id: nextId++, title, at: Date.now() + seconds * 1000 }].sort((a, b) => a.at - b.at).slice(-4);
    meetings.on = true;
    meetings.draft = '';
    appWindow.render();
    showEvents();
    everySecond();
  },
  removeEvent(id) {
    state.meetings.events = state.meetings.events.filter((e) => e.id !== id);
    appWindow.render();
    showEvents();
  },
  nextMeeting: () => state.meetings.events.find((e) => !e.started),
  schedule(text) {
    const at = nextOccurrence(state.post.time);
    if (!at || state.post.scheduled.length >= 12) return;
    state.post.scheduled.push({ id: nextId++, text, at, daily: state.post.daily });
    state.post.scheduled.sort((a, b) => a.at - b.at);
  },
  unschedule(id) {
    state.post.scheduled = state.post.scheduled.filter((m) => m.id !== id);
    appWindow.render();
  },
  openDoor(day) {
    if (!canOpenDoor(day)) return;
    const found = treat(day);
    state.advent.opened.add(day);
    state.advent.last = `Door ${day}: ${TREATS[found.kind].title}`;
    appWindow.render();
    if (found.kind === 'flight') app.fly(found.message);
    else if (found.kind === 'presents') for (let i = 0; i < 3; i++) app.present();
    else if (found.kind === 'blizzard') app.blizzard();
    else if (found.kind === 'fireworks') app.fireworks();
    else {
      perform();
      state[found.kind === 'penguinParade' ? 'parade' : 'golden'] = 9;
    }
  },
  /** Opens the app's window at a page. */
  settings(page = appWindow.page, { focus } = {}) {
    menu.close();
    lookAtScreen();
    const wasClosed = !windows.isOpen(appWindowElement);
    windows.open(appWindowElement);
    if (wasClosed) centre();
    appWindow.open(page);
    if (focus) appWindow.focus(focus);
    else appWindowElement.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
  },
};

const appWindow = createApp(appWindowElement, app);
const menu = createMenu($('#menu'), $('#snowflake'), app);

// ---- Layout.

function centre() {
  if (narrow.matches) {
    appWindowElement.classList.add('zoomed');
    return;
  }
  const x = (screen.clientWidth - appWindowElement.offsetWidth) / 2;
  const spare = screen.clientHeight - appWindowElement.offsetHeight;
  // Above the Dock, under the menu bar.
  windows.move(appWindowElement, x, Math.max(34, Math.min(68, spare - 80)));
}

function arrange() {
  const width = screen.clientWidth;
  if (narrow.matches) {
    calendar.hidden = true;
    windows.move(notes, (width - notes.offsetWidth) / 2, 84);
  } else {
    const spare = width - notes.offsetWidth - calendar.offsetWidth;
    windows.move(notes, spare * 0.13, 112);
    windows.move(calendar, notes.offsetWidth + spare * 0.66, 164);
  }
  if (windows.isOpen(appWindowElement)) centre();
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
}

function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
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
  const top = r.top - origin.top;
  return computeLedges({
    width: size.width,
    height: size.height,
    windows: windows.rects(),
    dock: top < size.height - 3 ? { x0: r.left - origin.left, x1: r.right - origin.left, y: top, bottom: r.bottom - origin.top } : null,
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

  // Off over a zoomed window if the visitor asked for that, as the app does over full screen.
  const away = !state.mac.fullScreen && windows.isZoomed();
  ctx.clearRect(0, 0, size.width, size.height);
  if (!away) {
    field.drawPiles(ctx, ledges, snow.opacity);
    friends.draw(ctx, sheet, company, size.width, size.height, ledges);
    if (snow.enabled) field.drawFlakes(ctx, snow, sprites);
    drawLights(ctx, lights, size.width, MENU_BAR, time, pointer, size.height);
    drawTimer();
  }
  appWindow.paint(dt, time);
}

let lastSecond = -1;

function stepTimer(dt) {
  const timer = state.timer;
  if (!timer) return;
  timer.left -= dt;
  const done = 1 - Math.max(0, timer.left) / timer.minutes;
  if (!timer.isBreak) field.raise(FLOOR, done * 24);
  appWindow.tick();
  if (Math.ceil(timer.left) !== lastSecond) {
    lastSecond = Math.ceil(timer.left);
    showBadge();
  }
  if (timer.left > 0) return;
  state.timer = null;
  friends.sendSanta({ flying: true, message: timer.isBreak ? 'Break over. Back to it!' : 'Time for a break', altitude: 0.2 });
  sleighBells();
  if (!timer.isBreak) friends.sendElves(currentLedges(), field, size.width);
  if (!timer.isBreak && state.breakAfter) app.startTimer(5, true);
  appWindow.render();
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
  ctx.fillText(`${state.timer.isBreak ? 'Break' : 'Snow timer'}: ${Math.ceil(state.timer.left)} min left`, x, y + 1);
}

/** Banners that are waiting for their time. */
function everySecond() {
  if (state.paused || document.hidden || friends.santaIsOut) return;
  const due = takeDue(state.post.scheduled);
  const meeting = !due && state.meetings.on && meetingBanner(state.meetings.events, Date.now(), state.meetings.lead, state.meetings.titles);
  const line = due?.text ?? meeting;
  if (!line) return;
  friends.sendSanta({ flying: true, message: line, altitude: 0.2 });
  sleighBells();
  appWindow.render();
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
  pointer = { x: event.clientX - origin.left, y: event.clientY - origin.top };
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
  if (event.target.closest('.win, .menu, .dock, .menubar')) return;
  const origin = screen.getBoundingClientRect();
  friends.click(event.clientX - origin.left, event.clientY - origin.top);
});
// The menu closes on a click anywhere else.
document.addEventListener('pointerdown', (event) => {
  if (menu.isOpen && !event.target.closest('#menu, #snowflake')) menu.close();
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
$('#sound').addEventListener('click', () => {
  app.setSounds(!state.mac.sounds);
  appWindow.render();
});
for (const button of $$('[data-scene]')) button.addEventListener('click', () => app.useScene(button.dataset.scene));
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-do]');
  if (!trigger) return;
  const [action, argument] = trigger.dataset.do.split(':');
  if (action === 'settings') app.settings(argument);
  else if (action === 'event') app.settings('post', { focus: 'event' });
  else if (action === 'window') windows.open(argument === 'notes' ? notes : calendar);
  else if (action === 'santa') app.santa({});
  else if (action === 'mail') app.fly("You've got mail!");
  else if (action === 'music') {
    app.setSounds(!state.mac.sounds);
    appWindow.render();
  } else if (action === 'sweep') {
    for (const id of field.piles.keys()) field.lay(id, 0);
    redrawSoon();
  } else if (action === 'reopen') {
    windows.open(notes);
    if (!narrow.matches) windows.open(calendar);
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

// ---- The sky, the window and the fire.

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const skyColors = (mood) => ['top', 'low', 'aurora', 'aurora2'].map((key) => rgb(mood[key]));
let target = skyColors(MOODS[state.scene]);
const shown = target.map((c) => [...c]);
let mouse = { x: -9999, y: -9999 };
addEventListener('pointermove', (event) => (mouse = { x: event.clientX, y: event.clientY }), { passive: true });

const skyCanvas = $('#sky');
const sky = createShader(skyCanvas, SKY, {
  scale: 0.5,
  moving: () => !state.paused && !calm.matches,
  frame(set, dt) {
    const ratio = skyCanvas.width / skyCanvas.clientWidth;
    // Eases from one scene's colours to the next; at once when nothing is moving.
    const ease = dt ? Math.min(1, dt * 2.5) : 1;
    shown.forEach((colour, i) => colour.forEach((v, k) => (colour[k] = v + (target[i][k] - v) * ease)));
    ['u_top', 'u_low', 'u_aurora', 'u_aurora2'].forEach((name, i) => set(name, ...shown[i]));
    set('u_pointer', mouse.x * ratio, (skyCanvas.clientHeight - mouse.y) * ratio);
    set('u_scroll', scrollY * ratio);
    // Thinner further down, where there is more to read.
    set('u_snow', 0.75 - Math.min(0.4, scrollY / 2400));
  },
});

const pane = $('#frost');
if (pane) {
  const touches = new Float32Array(48);
  let at = 0;
  let last2 = null;
  pane.parentElement.addEventListener('pointermove', (event) => {
    const box = pane.getBoundingClientRect();
    const point = { x: event.clientX - box.left, y: event.clientY - box.top };
    if (last2 && Math.hypot(point.x - last2.x, point.y - last2.y) < 34) return;
    last2 = point;
    const ratio = pane.width / box.width;
    touches.set([point.x * ratio, (box.height - point.y) * ratio, 1, 0], at * 4);
    at = (at + 1) % 12;
  });
  createShader(pane, FROST, {
    scale: 0.6,
    moving: () => !calm.matches,
    frame(set, dt) {
      // The ice comes back, slowly.
      for (let i = 2; i < 48; i += 4) touches[i] = Math.max(0, touches[i] - dt * 0.32);
      set('u_touch', touches);
    },
  });
}

let stoke = 0;
let stoking = false;
for (const warm of $$('[data-stoke]')) {
  warm.addEventListener('pointerenter', () => (stoking = true));
  warm.addEventListener('pointerleave', () => (stoking = false));
}
createShader($('#fire'), FIRE, {
  scale: 0.7,
  moving: () => !calm.matches,
  frame(set, dt) {
    stoke += ((stoking ? 1 : 0) - stoke) * Math.min(1, dt * 3);
    set('u_stoke', stoke);
  },
});

// ---- Downloads.

// Chrome says "macOS", Safari says "MacIntel"; an iPad also claims to be a Mac, but has touch points.
const onMac = /mac/i.test(navigator.userAgentData?.platform ?? navigator.platform) && navigator.maxTouchPoints < 2;

// ---- Start.

createGarland($('#garland'));
sparkTrail($('#sparks'));
magnify(dock);
for (const element of $$('[data-magnetic]')) magnetic(element);
for (const element of $$('[data-spotlight]')) spotlight(element);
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
new ResizeObserver(() => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    if (screen.clientWidth !== size.width || screen.clientHeight !== size.height) resize();
  }, 120);
}).observe(screen);

// The lid opens once, then everything is measured where it came to rest.
const macbook = $('#macbook');
if (!calm.matches && scrollY < 40) {
  macbook.classList.add('waking');
  const settle = () => {
    if (!macbook.classList.contains('waking')) return;
    macbook.classList.remove('waking');
    seeded = false;
    arrange();
  };
  $('#lid').addEventListener('animationend', (event) => event.target.id === 'lid' && settle());
  setTimeout(settle, 2200);
}

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  run();
}).observe(screen);
document.addEventListener('visibilitychange', run);
document.fonts?.ready.then(placeHint);
for (const hour of ['day', 'dusk']) new Image().src = `assets/wallpaper-${hour}.svg`;
loadSheet('assets/atlas.png').then((image) => {
  sheet = image;
  drawCards($$('[data-card]'), sheet);
  redraw();
}).catch(() => {});
fetchReleases().then((found) => showDownloads(found, onMac));
run();
