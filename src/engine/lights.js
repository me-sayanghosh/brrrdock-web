// Strings of lights along the top of the screen. A port of SnowCore/Lights.swift.

export const PALETTES = {
  multicolor: ['#ff2e29', '#29cc52', '#ffb81a', '#3380ff', '#d94dd9'],
  warmWhite: ['#ffcc73'],
  coolWhite: ['#dbedff'],
  redGreen: ['#ff2424', '#1abd47'],
  candyCane: ['#ff1f2e', '#fff5f0'],
  ice: ['#73c7ff', '#d1edff', '#4085ff'],
  gold: ['#ffb32e', '#ffdb80'],
};

/** Hung on a thread, so it points straight down. */
const HANGS = new Set(['icicle', 'cane', 'bauble', 'lantern']);

/** How bright bulb `index` is at `time`, from 0 to 1. */
export function brightness(pattern, index, time) {
  switch (pattern) {
    case 'twinkle': {
      const phase = ((index * 2654435761) % 628) / 100;
      return 0.35 + 0.65 * Math.sqrt(Math.max(0, Math.sin(time * (1.6 + (index % 5) * 0.23) + phase)));
    }
    case 'chase':
      return (((index - Math.floor(time * 6)) % 3) + 3) % 3 === 0 ? 1 : 0.25;
    case 'alternate':
      return (index + Math.floor(time * 1.5)) % 2 === 0 ? 1 : 0.25;
    case 'fade':
      return 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 1.4 + (index % 2) * Math.PI));
    default:
      return 1;
  }
}

const halos = new Map();

function halo(color) {
  let image = halos.get(color);
  if (!image) {
    image = document.createElement('canvas');
    image.width = image.height = 64;
    const g = image.getContext('2d');
    const fill = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    fill.addColorStop(0, `${color}cc`);
    fill.addColorStop(0.5, `${color}33`);
    fill.addColorStop(1, `${color}00`);
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
    halos.set(color, image);
  }
  return image;
}

export function drawLights(ctx, settings, width, top, time, pointer, height = 0) {
  if (!settings.enabled) return;
  if (settings.top !== false) drawString(ctx, settings, width, top, time, pointer, (p) => p);
  if (!height) return;
  // The other edges are the same string, turned to hang inwards.
  if (settings.bottom) {
    ctx.save();
    ctx.translate(width, height);
    ctx.rotate(Math.PI);
    drawString(ctx, settings, width, 0, time, pointer, (p) => ({ x: width - p.x, y: height - p.y }));
    ctx.restore();
  }
  if (settings.left) {
    ctx.save();
    ctx.translate(0, height);
    ctx.rotate(-Math.PI / 2);
    drawString(ctx, settings, height - top, 0, time, pointer, (p) => ({ x: p.y, y: height - p.x }));
    ctx.restore();
  }
  if (settings.right) {
    ctx.save();
    ctx.translate(width, top);
    ctx.rotate(Math.PI / 2);
    drawString(ctx, settings, height - top, 0, time, pointer, (p) => ({ x: width - p.y, y: top + p.x }));
    ctx.restore();
  }
}

/** A swagged string along the x axis; `onScreen` says where a point of it really is, for the pointer. */
function drawString(ctx, settings, width, top, time, pointer, onScreen) {
  const scale = settings.size;
  const spacing = Math.max(12, settings.spacing);
  const clock = time * settings.speed;
  const swags = Math.max(1, Math.round(width / Math.max(170, spacing * 4)));
  const swag = width / swags;
  const point = (d) => {
    const t = d >= width ? 0 : (d % swag) / swag;
    return { x: d, y: top + 4 + settings.sag * Math.min(30, swag * 0.13) * 4 * t * (1 - t) };
  };

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1c5438';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, point(0).y);
  for (let d = 5; d <= width; d += 5) ctx.lineTo(d, point(d).y);
  ctx.stroke();

  const colors = PALETTES[settings.palette] ?? PALETTES.multicolor;
  let index = 0;
  for (let d = spacing / 2; d < width; d += spacing, index++) {
    const anchor = point(d);
    const level = brightness(settings.pattern, index, clock);
    const color = colors[index % colors.length];
    const tilt = HANGS.has(settings.style) ? 0 : ((index % 7) - 3) * 0.045;
    // Bulbs near the pointer fade, so they never hide what you are reaching for.
    const at = pointer && onScreen(anchor);
    const fade = pointer ? Math.min(1, Math.max(0.12, (Math.hypot(at.x - pointer.x, at.y - pointer.y) - 30) / 80)) : 1;
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(tilt);
    bulb(ctx, settings, color, level, scale, index, fade);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** One bulb hanging from (0, 0). */
function bulb(ctx, settings, color, level, scale, index, fade) {
  const glow = (y, radius, strength) => {
    const amount = settings.glow * level * level * strength * fade;
    if (amount <= 0.02) return;
    ctx.globalAlpha = Math.min(1, amount);
    ctx.drawImage(halo(color), -radius, y - radius, radius * 2, radius * 2);
  };
  const lit = () => {
    ctx.fillStyle = color;
    ctx.globalAlpha = (0.35 + 0.65 * level) * fade;
  };
  const metal = (w, h, y = 0, fill = '#ccd3e0') => {
    ctx.globalAlpha = fade;
    ctx.fillStyle = fill;
    ctx.fillRect(-w, y, w * 2, h);
  };
  const oval = (y, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const thread = (length, stroke) => {
    ctx.globalAlpha = fade;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, length);
    ctx.stroke();
  };
  const shine = (x, y, r) => {
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.55 * level * fade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  switch (settings.style) {
    case 'fairy':
    case 'classic': {
      const [rx, ry] = settings.style === 'fairy' ? [3 * scale, 4.6 * scale] : [5.5 * scale, 8.5 * scale];
      const cap = Math.max(3.6, ry * 0.52);
      glow(cap + ry, ry * 2.5, 0.6);
      metal(Math.max(1.7, rx * 0.5), cap);
      lit();
      oval(cap + ry - 1.2, rx, ry);
      shine(-rx * 0.35, cap + ry * 0.55, rx * 0.22);
      break;
    }
    case 'globe': {
      const r = 6.5 * scale;
      glow(4 + r, r * 2.5, 0.6);
      metal(3, 4);
      lit();
      oval(4 + r - 1, r, r);
      shine(-r * 0.35, r * 0.8 + 3, r * 0.22);
      break;
    }
    case 'star': {
      const r = 9.5 * scale;
      glow(5 + r, r * 2.4, 0.6);
      metal(2.6, 5);
      lit();
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const reach = i % 2 === 0 ? r : r * 0.46;
        ctx.lineTo(Math.cos(a) * reach, 4 + r + Math.sin(a) * reach);
      }
      ctx.fill();
      break;
    }
    case 'icicle': {
      const drops = [3, 1, 4, 2, 3, 1, 2][index % 7];
      const step = 8 * scale;
      thread(drops * step, '#d6e6ff');
      glow(drops * step, 12 * scale, 0.5);
      lit();
      for (let drop = 1; drop <= drops; drop++) oval(drop * step, 2.4 * scale, 4 * scale);
      break;
    }
    case 'cane': {
      const h = 11 * scale;
      glow(h, h * 1.7, 0.25);
      ctx.globalAlpha = (0.55 + 0.45 * level) * fade;
      ctx.lineWidth = 4.2 * scale;
      for (const [stroke, dash] of [['#fff5f0', []], [color === '#fff5f0' ? '#ff1f2e' : color, [3.4 * scale, 4.4 * scale]]]) {
        ctx.strokeStyle = stroke;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(-4 * scale, 5 * scale);
        ctx.arc(0, 5 * scale, 4 * scale, Math.PI, 0);
        ctx.lineTo(4 * scale, 2 * h - 3 * scale);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }
    case 'bauble': {
      const r = 8 * scale;
      const drop = (3 + [0, 9, 4, 12, 6][index % 5]) * scale;
      thread(drop, '#edc25c');
      glow(drop + r, r * 2.2, 0.2);
      metal(3 * scale, 5 * scale, drop, '#ffd161');
      ctx.fillStyle = color;
      ctx.globalAlpha = fade;
      oval(drop + r + 3 * scale, r, r);
      shine(-r * 0.35, drop + r * 0.7 + 3 * scale, r * 0.26);
      break;
    }
    case 'lantern': {
      const [w, h] = [7.5 * scale, 10 * scale];
      thread(4 * scale, '#735c47');
      const y = 3 * scale + h;
      glow(y, h * 2.4, 0.7);
      metal(w * 0.6, 3 * scale, 3 * scale, '#8a7355');
      lit();
      ctx.beginPath();
      ctx.roundRect(-w, 5 * scale, w * 2, h * 1.7, 5 * scale);
      ctx.fill();
      metal(w * 0.6, 3 * scale, 5 * scale + h * 1.7, '#8a7355');
      break;
    }
  }
}
