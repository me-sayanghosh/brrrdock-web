// Puts the demo screen together and keeps it moving.
import { computeLedges, FLOOR, DOCK } from './engine/ledges.js';
import { SnowField } from './engine/snow.js';
import { drawLights } from './engine/lights.js';
import { Friends } from './engine/friends.js';
import { settingsFor } from './engine/presets.js';
import { loadSheet, flakeSprites } from './engine/sprites.js';
import { createWindows } from './ui/windows.js';
import { createPanel } from './ui/panel.js';
import { drawCalendar } from './ui/calendar.js';
import { createBackdrop } from './ui/backdrop.js';
import { fetchReleases } from './releases.js';
import { showDownloads } from './ui/downloads.js';
import { SITE } from './config.js';

const MENU_BAR = 28;
const TIMER_SECONDS = 20;

const $ = (selector) => document.querySelector(selector);
const screen = $('#screen');
const canvas = $('#sky');
const dock = $('#dock');
const notes = $('.notes');
const calendar = $('.calendar');
const controls = $('#controls');
const snowflake = $('#snowflake');
const wallpaper = $('#wallpaper');
const ctx = canvas.getContext('2d');

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 760px)');

/** The hour each scene is set in. */
const SKY = {
  'Classic Christmas': 'dusk', 'Cozy Cabin': 'night', 'Winter Wonderland': 'day', 'Candy Cane': 'dusk',
  Blizzard: 'day', "Santa's Night": 'night', 'Bauble Garland': 'dusk', 'Quiet Workday': 'day',
};

const state = {
  scene: 'Classic Christmas',
  settings: settingsFor('Classic Christmas'),
  dockHidden: false,
  paused: false,
  blizzard: 0,
  timer: 0,
};

const field = new SnowField();
const friends = new Friends();
const windows = createWindows(screen, [notes, calendar], () => requestAnimationFrame(redraw));
const sprites = flakeSprites();
let sheet = null;
let pointer = null;
let size = { width: 0, height: 0 };
let seeded = false;

// ---- What the buttons do. Every one works on the screen at the top, so bring it into view.

const lookAtScreen = () => {
  const box = screen.getBoundingClientRect();
  if (box.bottom < 240 || box.top > innerHeight * 0.6) screen.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
  if (state.paused) setPaused(false);
};

/** For the actions that are about settled snow: makes sure some can settle. */
const needDrifts = () => {
  const snow = state.settings.snow;
  if (snow.enabled && snow.piles) return;
  snow.enabled = snow.piles = true;
  field.sync(currentLedges());
  panel.render();
};

const app = {
  state,
  useScene(name) {
    state.scene = name;
    state.settings = settingsFor(name);
    wallpaper.src = `assets/wallpaper-${SKY[name] ?? 'dusk'}.svg`;
    for (const button of document.querySelectorAll('[data-scene]')) {
      button.setAttribute('aria-pressed', String(button.dataset.scene === name));
    }
  },
  santa(options) {
    lookAtScreen();
    friends.sendSanta(options);
  },
  present() {
    lookAtScreen();
    friends.dropPresent(size.width);
  },
  elves() {
    lookAtScreen();
    needDrifts();
    // Give them something to do if the screen is nearly bare.
    if (field.depth(FLOOR, size.width * 0.3) < 8) field.lay(FLOOR, 18);
    friends.sendElves(currentLedges(), field, size.width);
  },
  fireworks() {
    lookAtScreen();
    friends.fireworks(size.width, size.height);
  },
  blizzard() {
    lookAtScreen();
    state.blizzard = 7;
  },
  timer() {
    lookAtScreen();
    needDrifts();
    state.timer = TIMER_SECONDS;
    field.lay(FLOOR, 0);
    field.lay(DOCK, 0);
  },
  shake() {
    lookAtScreen();
    needDrifts();
    if (field.depth(1, notes.getBoundingClientRect().width / 2) < 3) field.lay(1, 14);
    windows.shake(notes);
  },
  hideDock(hidden) {
    state.dockHidden = hidden;
    dock.classList.toggle('away', hidden);
  },
  peekDock() {
    lookAtScreen();
    app.hideDock(true);
    clearTimeout(app.peeking);
    app.peeking = setTimeout(() => {
      app.hideDock(false);
      panel.render();
    }, 1800);
  },
};

const panel = createPanel($('#panel'), app);

// ---- Layout.

function arrange() {
  const width = screen.clientWidth;
  calendar.hidden = narrow.matches;
  if (narrow.matches) {
    windows.move(notes, (width - notes.offsetWidth) / 2, 78);
  } else {
    const spare = width - notes.offsetWidth - calendar.offsetWidth;
    windows.move(notes, spare * 0.14, 108);
    windows.move(calendar, notes.offsetWidth + spare * 0.6, 168);
  }
  placeMenu();
}

/** The menu hangs from the snowflake, and the hint points at it. */
function placeMenu() {
  const origin = screen.getBoundingClientRect();
  const button = snowflake.getBoundingClientRect();
  const middle = button.left - origin.left + button.width / 2;
  const menu = Math.min(360, origin.width - 16);
  controls.style.left = `${Math.max(8, Math.min(origin.width - menu - 8, middle - menu * 0.66))}px`;
  const hint = $('#hint');
  // The arrow's tip is 0px from the hint's right edge, and 56px wide.
  hint.style.left = `${Math.max(0, middle - hint.offsetWidth + 6)}px`;
}

function showMenu(open, { focus = true } = {}) {
  controls.hidden = !open;
  snowflake.setAttribute('aria-expanded', String(open));
  if (!open) return;
  panel.render();
  placeMenu();
  if (focus) controls.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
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

function frame(dt, time) {
  const settings = state.settings;
  const snow = { ...settings.snow };
  const lights = { ...settings.lights };
  const company = { ...settings.friends };
  if (state.blizzard > 0) {
    state.blizzard -= dt;
    Object.assign(snow, { enabled: true, amount: Math.max(700, snow.amount * 3), speed: snow.speed * 1.8, wind: 0.9 });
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
  stepTimer(dt);
  friends.step(dt, company, ledges, field, size.width, size.height);

  ctx.clearRect(0, 0, size.width, size.height);
  field.drawPiles(ctx, ledges, snow.opacity);
  friends.draw(ctx, sheet, company, size.width, size.height, ledges);
  if (snow.enabled) field.drawFlakes(ctx, snow, sprites);
  drawLights(ctx, lights, size.width, MENU_BAR, time, pointer);
  drawTimer();
}

function stepTimer(dt) {
  if (state.timer <= 0) return;
  state.timer -= dt;
  const done = 1 - Math.max(0, state.timer) / TIMER_SECONDS;
  field.raise(FLOOR, done * 24);
  if (state.timer <= 0) {
    friends.sendSanta({ flying: true, message: 'Time for a break' });
    friends.sendElves(currentLedges(), field, size.width);
  }
}

function drawTimer() {
  if (state.timer <= 0) return;
  const left = Math.ceil((state.timer / TIMER_SECONDS) * 25);
  const x = size.width / 2;
  const y = size.height - 130;
  ctx.fillStyle = '#c2141f';
  ctx.beginPath();
  ctx.roundRect(x - 100, y - 17, 200, 34, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Snow timer: ${left} min left`, x, y + 1);
}

let last = 0;
let visible = true;
let handle = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  frame(dt, now / 1000);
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

function setPaused(paused) {
  state.paused = paused;
  const button = $('#pause');
  button.textContent = paused ? 'Play' : 'Pause';
  run();
  backdrop.run();
}

// ---- Pointer, menu bar, Dock, feature buttons.

screen.addEventListener('pointermove', (event) => {
  const origin = screen.getBoundingClientRect();
  pointer = { x: event.clientX - origin.left, y: event.clientY - origin.top };
});
screen.addEventListener('pointerleave', () => (pointer = null));
screen.addEventListener('click', (event) => {
  if (event.target.closest('.win, .popover, .dock, .menubar')) return;
  const origin = screen.getBoundingClientRect();
  friends.click(event.clientX - origin.left, event.clientY - origin.top);
});

$('#pause').addEventListener('click', () => setPaused(!state.paused));
for (const type of ['input', 'change', 'click']) $('#panel').addEventListener(type, () => requestAnimationFrame(redraw));
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-do]');
  if (!trigger) return;
  const action = trigger.dataset.do;
  if (action === 'controls') showMenu(controls.hidden);
  else if (action === 'santa') app.santa({});
  else app[action]?.();
});

function clock() {
  $('#clock').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date());
}
clock();
setInterval(clock, 20_000);

// The menu closes on Escape, or a click anywhere else on the desktop.
controls.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  showMenu(false);
  snowflake.focus({ preventScroll: true });
});
screen.addEventListener('pointerdown', (event) => {
  if (!controls.hidden && !event.target.closest('.popover, #snowflake')) showMenu(false);
});
for (const button of document.querySelectorAll('[data-scene]')) {
  button.addEventListener('click', () => {
    app.useScene(button.dataset.scene);
    if (!controls.hidden) panel.render();
    requestAnimationFrame(redraw);
  });
}

// A link to a closed question opens it.
function openTarget() {
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target?.tagName === 'DETAILS') target.open = true;
}
addEventListener('hashchange', openTarget);
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  const target = link && document.getElementById(link.getAttribute('href').slice(1));
  if (target?.tagName === 'DETAILS') target.open = true;
});

// ---- Downloads.

// Chrome says "macOS", Safari says "MacIntel"; an iPad also claims to be a Mac, but has touch points.
const onMac = /mac/i.test(navigator.userAgentData?.platform ?? navigator.platform) && navigator.maxTouchPoints < 2;

// ---- Start.

const backdrop = createBackdrop($('#backdrop'), () => !state.paused && !calm.matches);
drawCalendar($('#month'), $('#days'));
$('#dock-day').textContent = String(new Date().getDate());
openTarget();

if (SITE.notarised) for (const step of document.querySelectorAll('[data-unnotarised]')) step.remove();

resize();
let resizing = 0;
new ResizeObserver(() => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    if (screen.clientWidth !== size.width || screen.clientHeight !== size.height) resize();
  }, 120);
}).observe(screen);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  run();
}).observe(screen);
document.addEventListener('visibilitychange', run);
document.fonts?.ready.then(placeMenu);
for (const hour of ['day', 'night']) new Image().src = `assets/wallpaper-${hour}.svg`;
loadSheet('assets/atlas.png').then((image) => (sheet = image)).catch(() => {});
fetchReleases().then((found) => showDownloads(found, onMac));
run();
