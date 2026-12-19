// The four cards' little pictures, from the app's own art. Each comes to life under the pointer.
import { drawSprite } from '../engine/sprites.js';
import { drawLights } from '../engine/lights.js';
import { settingsFor } from '../engine/presets.js';

const WIDTH = 220;
const HEIGHT = 120;

/** A mound of snow that thins to nothing at both ends. */
function snowLine(ctx) {
  ctx.fillStyle = '#e8eef9';
  ctx.beginPath();
  ctx.moveTo(8, HEIGHT - 3);
  ctx.bezierCurveTo(50, HEIGHT - 17, 90, HEIGHT - 8, WIDTH / 2 + 14, HEIGHT - 12);
  ctx.bezierCurveTo(WIDTH - 60, HEIGHT - 17, WIDTH - 30, HEIGHT - 9, WIDTH - 8, HEIGHT - 3);
  ctx.bezierCurveTo(WIDTH - 60, HEIGHT + 1, 60, HEIGHT + 1, 8, HEIGHT - 3);
  ctx.fill();
}

const SCENES = {
  post(ctx, sheet, t) {
    const x = 66 + Math.sin(t * 1.4) * 5;
    const y = 82 + Math.sin(t * 2.6) * 5;
    drawSprite(ctx, sheet, `reindeer${Math.floor(t * 10) % 8}`, x + 84, y + Math.sin(t * 5) * 3, { scale: 0.95 });
    drawSprite(ctx, sheet, `sleigh${Math.floor(t * 10) % 4}`, x, y + 6, { scale: 0.95 });
  },
  timer(ctx, sheet, t, held) {
    snowLine(ctx);
    // He builds himself again while you watch.
    const stage = held ? Math.min(2, Math.floor((held % 3) * 1.5)) : 2;
    drawSprite(ctx, sheet, `snowman${stage}`, WIDTH / 2, HEIGHT - 2, { scale: 1.15 });
  },
  advent(ctx, sheet, t, held) {
    snowLine(ctx);
    const fall = held ? Math.min(1, (held % 2.4) / 1.5) : 1;
    const y = 36 + fall * (HEIGHT - 44);
    if (fall < 1) drawSprite(ctx, sheet, 'parachute', WIDTH / 2, y - 26, { tilt: Math.sin(t * 3) * 0.1 });
    drawSprite(ctx, sheet, 'present0', WIDTH / 2, y, { scale: 1.5 });
    drawSprite(ctx, sheet, 'present2', WIDTH / 2 - 48, HEIGHT - 6, { scale: 1.15 });
    drawSprite(ctx, sheet, 'present1', WIDTH / 2 + 46, HEIGHT - 7, { scale: 1.15 });
  },
  lights(ctx, sheet, t) {
    const lights = settingsFor('Classic Christmas').lights;
    drawLights(ctx, { ...lights, size: 1.15, spacing: 34, sag: 0.8, glow: 1 }, WIDTH, 6, t, null);
    snowLine(ctx);
    drawSprite(ctx, sheet, 'tree', WIDTH / 2, HEIGHT - 2, { scale: 0.7 });
  },
};

export function drawCards(cards, sheet) {
  for (const card of cards) {
    const canvas = card.querySelector('canvas');
    const paint = SCENES[card.dataset.card];
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = WIDTH * ratio;
    canvas.height = HEIGHT * ratio;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    let handle = 0;
    let start = 0;
    const draw = (now) => {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      paint(ctx, sheet, now / 1000, start ? (now - start) / 1000 + 0.01 : 0);
    };
    const tick = (now) => {
      draw(now);
      handle = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (handle || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      start = performance.now();
      handle = requestAnimationFrame(tick);
    };
    const rest = () => {
      cancelAnimationFrame(handle);
      handle = 0;
      start = 0;
      draw(0);
    };
    card.addEventListener('pointerenter', wake);
    card.addEventListener('pointerleave', rest);
    card.addEventListener('focusin', wake);
    card.addEventListener('focusout', rest);
    draw(0);
  }
}
