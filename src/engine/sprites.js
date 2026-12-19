// The app's own character art, cut from one sheet, and the two shapes of snowflake.
import { ATLAS } from '../../assets/atlas.js';

/** The sheet is drawn at twice the size it is shown. */
const SHEET_SCALE = 2;

export function loadSheet(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

/** Draws a character standing on (x, y), facing right unless flipped. */
export function drawSprite(ctx, sheet, name, x, y, { flip = false, scale = 1, tilt = 0 } = {}) {
  const rect = ATLAS[name];
  if (!sheet || !rect) return;
  const [sx, sy, sw, sh] = rect;
  const w = (sw / SHEET_SCALE) * scale;
  const h = (sh / SHEET_SCALE) * scale;
  ctx.save();
  ctx.translate(x, y);
  if (tilt) ctx.rotate(tilt);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet, sx, sy, sw, sh, -w / 2, -h, w, h);
  ctx.restore();
}

/** Prerendered once: drawing a path per flake per frame would cost far more. */
export function flakeSprites() {
  const make = (draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const g = canvas.getContext('2d');
    g.translate(16, 16);
    g.fillStyle = g.strokeStyle = '#f7fbff';
    draw(g);
    return canvas;
  };
  return {
    dot: make((g) => {
      g.beginPath();
      g.arc(0, 0, 13, 0, Math.PI * 2);
      g.fill();
    }),
    crystal: make((g) => {
      g.lineWidth = 2.6;
      g.lineCap = 'round';
      for (let arm = 0; arm < 6; arm++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -14);
        g.moveTo(0, -8);
        g.lineTo(4, -12);
        g.moveTo(0, -8);
        g.lineTo(-4, -12);
        g.stroke();
        g.rotate(Math.PI / 3);
      }
    }),
  };
}
