// The settings window's pictures: the moving preview on Home, scene cards, bulbs and strings.
import { SnowField } from '../engine/snow.js';
import { Friends } from '../engine/friends.js';
import { computeLedges, FLOOR } from '../engine/ledges.js';
import { drawLights } from '../engine/lights.js';
import { drawSprite, flakeSprites } from '../engine/sprites.js';

export const PREVIEW = { width: 620, height: 210 };

/** A canvas sized for the screen it is on, with a context that draws in the given units. */
function prepare(canvas, width, height) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

/** A small stage of its own, running the settings as they are now. */
export function createPreview() {
  const { width, height } = PREVIEW;
  const field = new SnowField();
  field.resize(width, height);
  const friends = new Friends();
  const sprites = flakeSprites();
  const ledges = computeLedges({ width, height, windows: [] });
  let laid = false;
  let nextFlight = 1.5;

  return {
    paint(canvas, settings, sheet, dt, time) {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * ratio)) prepare(canvas, width, height);
      const ctx = canvas.getContext('2d');
      // A small stage needs more flakes for its size than a whole screen does.
      const snow = { ...settings.snow, amount: settings.snow.amount * 3.5, pileDepth: Math.min(16, settings.snow.pileDepth) };
      const company = { ...settings.friends, santa: false, elves: false, presents: false, penguins: Math.min(2, settings.friends.penguins) };
      field.step(dt, snow, ledges, null);
      if (!laid && field.piles.has(FLOOR)) {
        field.lay(FLOOR, 10);
        laid = true;
      }
      nextFlight -= dt;
      if (settings.friends.santa && nextFlight <= 0 && !friends.santaIsOut) {
        friends.sendSanta({ flying: true, altitude: 0.56 });
        nextFlight = 9;
      }
      friends.step(dt, company, ledges, field, width, height);
      ctx.clearRect(0, 0, width, height);
      field.drawPiles(ctx, ledges, snow.opacity);
      friends.draw(ctx, sheet, company, width, height, ledges);
      if (snow.enabled) field.drawFlakes(ctx, snow, sprites);
      drawLights(ctx, { ...settings.lights, bottom: false, left: false, right: false, top: true }, width, 0, time, null);
    },
  };
}

/** One still picture of a scene, for its card. */
export function paintScene(canvas, settings, sheet) {
  const width = 280;
  const height = 130;
  const ctx = prepare(canvas, width, height);
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0d0e12');
  sky.addColorStop(1, '#1b1d24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  drawLights(ctx, { ...settings.lights, size: settings.lights.size * 0.72, spacing: Math.max(18, settings.lights.spacing * 0.62) }, width, 0, 1.2, null);
  const floor = height - 6 - Math.min(14, settings.snow.pileDepth * 0.35);
  if (settings.friends.tree) drawSprite(ctx, sheet, 'tree', 38, floor + 10, { scale: 0.55 });
  if (settings.friends.snowman) drawSprite(ctx, sheet, 'snowman2', width - 34, floor + 9, { scale: 0.62 });
  for (let i = 0; i < Math.min(3, settings.friends.penguins); i++) drawSprite(ctx, sheet, 'penguin0', 118 + i * 34, floor + 8, { scale: 0.75 });
  ctx.fillStyle = '#e6edf8';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 4) ctx.lineTo(x, floor + 4 + Math.sin(x * 0.05) * 2 + Math.sin(x * 0.013 + 2) * 3);
  ctx.lineTo(width, height);
  ctx.fill();
  const count = Math.min(160, settings.snow.amount / 3);
  for (let i = 0; i < count; i++) {
    const seed = Math.sin(i * 91.7) * 43758.5453;
    const x = (seed - Math.floor(seed)) * width;
    const y = (((i * 0.618034) % 1) * (height - 20)) + 4;
    ctx.globalAlpha = 0.45 + (i % 5) * 0.11;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + (i % 4) * 0.22 * (settings.snow.size / 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function paintBulb(canvas, lights, style) {
  const ctx = prepare(canvas, 46, 48);
  drawLights(ctx, { ...lights, enabled: true, style, pattern: 'steady', size: style === 'icicle' ? 0.9 : 1, spacing: 46, sag: 0, glow: 0.8, top: true }, 46, style === 'icicle' || style === 'bauble' ? 0 : 6, 0, null);
}

export function paintString(canvas, lights, time) {
  const width = canvas.clientWidth || 500;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * ratio)) prepare(canvas, width, 62);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, 62);
  drawLights(ctx, { ...lights, enabled: true, top: true }, width, 2, time, null);
}
