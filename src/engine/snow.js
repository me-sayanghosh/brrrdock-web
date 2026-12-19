// Falling snow and the piles it leaves. A port of SnowCore/SnowField.swift, with y downward.
import { FLOOR, DOCK, DOCK_TUCK, isVisible, subtract } from './ledges.js';

export const COLUMN = 4;
const FADE_OUT = 0.15;
const FADE_IN = 0.3;
const MAX_FLAKES = 900;
const MAX_LOOSE = 500;

const between = (a, b) => a + Math.random() * (b - a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const columnsFor = (ledge) => Math.max(1, Math.floor((ledge.x1 - ledge.x0) / COLUMN) + 1);
const newPile = (ledge) => ({ x0: ledge.x0, y: ledge.y, heights: new Float32Array(columnsFor(ledge)), tug: 0, shown: null });

export class SnowField {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.flakes = [];
    this.loose = [];
    /** @type {Map<number, {x0:number,y:number,heights:Float32Array,tug:number,shown:Float32Array|null}>} */
    this.piles = new Map();
    this.time = 0;
    this.relaxClock = 0;
    this.handling = 0;
    this.lastPointer = null;
    this.deepest = 18;
  }

  resize(width, height) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.flakes = [];
    this.piles.clear();
    this.loose = [];
  }

  newFlake(atTop) {
    return {
      x: between(0, this.width),
      y: atTop ? -between(0, 40) : between(0, this.height),
      depth: Math.random(),
      phase: between(0, 6.28),
      angle: between(0, 6.28),
      spin: between(-0.8, 0.8),
      crystal: Math.random() < 0.3,
    };
  }

  step(dt, settings, ledges, pointer) {
    this.time += dt;
    this.deepest = settings.pileDepth;
    const target = settings.enabled
      ? Math.min(MAX_FLAKES, Math.round((settings.amount * this.width * this.height) / (1440 * 900)))
      : 0;
    if (this.flakes.length > target) this.flakes.length = target;
    const scatter = this.flakes.length === 0 || target - this.flakes.length > target / 4;
    while (this.flakes.length < target) this.flakes.push(this.newFlake(!scatter));

    this.handling = Math.max(0, this.handling - dt);
    if (settings.enabled && settings.piles) {
      this.sync(ledges);
      this.fade(dt, ledges);
    } else {
      this.piles.clear();
      this.loose = [];
    }

    const gust = settings.gusts ? Math.max(0, Math.sin(this.time * 0.23) * Math.sin(this.time * 0.071 + 2)) * 2.5 : 0;
    const wind = settings.wind * (1 + gust) * 70;
    const added = settings.size * 0.5 * settings.buildUp;

    for (let i = 0; i < this.flakes.length; i++) {
      let f = this.flakes[i];
      const near = 0.45 + 0.55 * f.depth;
      const before = f.y;
      f.y += (28 + 42 * f.depth) * settings.speed * dt;
      f.x += (wind * near + Math.sin(this.time * 1.3 + f.phase) * 12 * near) * dt;
      f.angle += f.spin * dt;
      if (pointer) {
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 2500 && d2 > 1) {
          const d = Math.sqrt(d2);
          f.x += (dx / d) * 90 * dt;
          f.y += (dy / d) * 90 * dt;
        }
      }
      if (f.depth > 0.35 && this.piles.size && this.land(before, f, added * near, ledges)) f = this.newFlake(true);
      else if (f.y > this.height + 10) f = this.newFlake(true);
      if (f.x < -10) f.x += this.width + 20;
      if (f.x > this.width + 10) f.x -= this.width + 20;
      this.flakes[i] = f;
    }

    if (settings.enabled && settings.piles && this.flakes.length) {
      // Settling flakes per pixel of edge per second, as the ones drawn land on an open window.
      const flux = (this.flakes.length / Math.max(1, this.width * this.height)) * 0.65 * 56 * settings.speed * 0.65;
      this.snowBehind(ledges, flux * dt, added * 0.82 * 3);
    }

    if (settings.pointerSweeps && pointer) this.sweep(pointer, ledges);
    this.lastPointer = pointer ? { ...pointer } : null;

    this.relaxClock += dt;
    if (this.relaxClock > 0.1) {
      this.relaxClock = 0;
      for (const pile of this.piles.values()) relax(pile.heights);
    }

    for (const p of this.loose) {
      const before = p.y;
      p.vy += (p.carry > 0 ? 850 : 220) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.carry > 0 && p.vy > 0 && this.settle(p, before, ledges)) p.life = 0;
    }
    this.loose = this.loose.filter((p) => p.life > 0 && p.y < this.height + 10);
  }

  land(before, flake, added, ledges) {
    for (const ledge of ledges) {
      const pile = this.piles.get(ledge.id);
      if (!pile || flake.x < ledge.x0 || flake.x > ledge.x1) continue;
      const i = Math.floor((flake.x - ledge.x0) / COLUMN);
      if (i < 0 || i >= pile.heights.length) continue;
      const surface = ledge.y - pile.heights[i];
      if (before > surface || flake.y <= surface || !isVisible(ledge, flake.x)) continue;
      // Some drift past, so a window higher up doesn't leave a bare patch on the one below.
      if (ledge.id !== FLOOR && Math.random() < 0.35) continue;
      this.deposit(pile, i, ledge.id > 0 ? added * 3 : added, this.deepest);
      return true;
    }
    return false;
  }

  /** Spreads snow over the columns around `i`; piles thin out toward the ends of a ledge. */
  deposit(pile, i, amount, limit) {
    const h = pile.heights;
    for (let offset = -4; offset <= 4; offset++) {
      const j = i + offset;
      if (j < 0 || j >= h.length) continue;
      const edge = Math.min(j, h.length - 1 - j) * COLUMN;
      const top = limit * Math.min(1, 0.25 + edge / 40);
      h[j] = Math.max(h[j], Math.min(top, h[j] + amount * (1 - Math.abs(offset) / 5)));
    }
  }

  /** What another window hides goes on collecting, so one brought forward is already white. */
  snowBehind(ledges, flakes, added) {
    for (const ledge of ledges) {
      const pile = ledge.id > 0 && this.piles.get(ledge.id);
      if (!pile) continue;
      let hidden = [[ledge.x0, ledge.x1]];
      for (const part of ledge.visible) hidden = hidden.flatMap((h) => subtract(part, h));
      for (const [a, b] of hidden) {
        const expected = flakes * (b - a);
        const count = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
        for (let n = 0; n < count; n++) {
          this.deposit(pile, Math.floor((between(a, b) - ledge.x0) / COLUMN), added, this.deepest);
        }
      }
    }
  }

  /** One pile per ledge. Only a window you drag tips its snow off; otherwise the snow rides with it. */
  sync(ledges) {
    this.carryOverDock(ledges);
    const seen = new Set();
    for (const ledge of ledges) {
      seen.add(ledge.id);
      const columns = columnsFor(ledge);
      let pile = this.piles.get(ledge.id);
      if (!pile) this.piles.set(ledge.id, (pile = newPile(ledge)));
      if (!ledge.dragged) pile.tug = 0;
      const distance = Math.abs(pile.x0 - ledge.x0) + Math.abs(pile.y - ledge.y);
      if (distance <= 0.5 && pile.heights.length === columns) continue;
      pile.x0 = ledge.x0;
      pile.y = ledge.y;
      if (distance > 0.5 && ledge.id > 0 && ledge.dragged) {
        this.handling = 0.3;
        pile.tug += distance;
        // A click that slips a few pixels is not a shake.
        if (pile.tug > 12) this.dump(pile, ledge.id);
      }
      if (pile.heights.length !== columns) {
        const old = pile.heights;
        pile.heights = new Float32Array(columns);
        for (let i = 0; i < columns; i++) pile.heights[i] = old[Math.min(old.length - 1, Math.floor((i * old.length) / columns))];
        pile.shown = null;
      }
    }
    for (const id of [...this.piles.keys()]) if (!seen.has(id) && id !== FLOOR) this.piles.delete(id);
  }

  /** The Dock comes up through the drift and takes it along, and leaves it behind on its way down. */
  carryOverDock(ledges) {
    const floor = this.piles.get(FLOOR);
    if (!floor) return;
    const below = (j, x0) => {
      const i = Math.round((x0 + j * COLUMN - floor.x0) / COLUMN);
      return i >= 0 && i < floor.heights.length ? i : -1;
    };
    const setDown = (pile) => {
      pile.heights.forEach((h, j) => {
        const i = below(j, pile.x0);
        if (i >= 0) floor.heights[i] = Math.max(floor.heights[i], h);
      });
    };
    const dock = ledges.find((l) => l.id === DOCK);
    const old = this.piles.get(DOCK);
    if (!dock) {
      if (old) setDown(old);
      this.piles.delete(DOCK);
      return;
    }
    const columns = columnsFor(dock);
    if (old) {
      if (Math.abs(old.x0 - dock.x0) <= 0.5 && old.heights.length === columns) return;
      setDown(old);
    }
    const scooped = newPile(dock);
    for (let j = 0; j < columns; j++) {
      const i = below(j, dock.x0);
      if (i < 0) continue;
      scooped.heights[j] = floor.heights[i];
      const x = dock.x0 + j * COLUMN;
      if (x > dock.x0 + DOCK_TUCK && x < dock.x1 - DOCK_TUCK) floor.heights[i] = 0;
    }
    this.piles.set(DOCK, scooped);
  }

  fade(dt, ledges) {
    for (const ledge of ledges) {
      const pile = this.piles.get(ledge.id);
      if (!pile) continue;
      const fresh = !pile.shown || pile.shown.length !== pile.heights.length;
      if (fresh) pile.shown = new Float32Array(pile.heights.length);
      // Only one window covering another is worth easing; the ground moves with the Dock.
      const atOnce = fresh || this.handling > 0 || ledge.id <= FLOOR;
      for (let i = 0; i < pile.heights.length; i++) {
        const target = isVisible(ledge, pile.x0 + (i + 0.5) * COLUMN) ? 1 : 0;
        const now = atOnce ? target : pile.shown[i];
        pile.shown[i] = now + clamp(target - now, -dt / FADE_OUT, dt / FADE_IN);
      }
    }
  }

  /** Tips a whole pile off, in clumps that carry it down to whatever is below. */
  dump(pile, id) {
    const h = pile.heights;
    for (let start = 0; start < h.length; start += 3) {
      const end = Math.min(h.length, start + 3);
      let volume = 0;
      for (let j = start; j < end; j++) {
        volume += h[j];
        h[j] = 0;
      }
      if (volume > 1.5) {
        const x = pile.x0 + ((start + end) / 2) * COLUMN;
        this.knock(volume, x, pile.y - volume / (end - start) / 2, between(-35, 35), between(-70, 40), id);
      }
    }
  }

  knock(volume, x, y, vx, vy, source) {
    if (this.loose.length >= MAX_LOOSE) return;
    this.loose.push({ x, y, vx, vy, r: Math.min(6.5, 2.5 + Math.sqrt(volume) * 0.55), life: 6, carry: volume, source });
    this.puff(x + between(-5, 5), y + between(-6, 2), vx + between(-50, 50), vy - between(0, 80), between(0.3, 0.8));
  }

  puff(x, y, vx, vy, life) {
    if (this.loose.length >= MAX_LOOSE) return;
    this.loose.push({ x, y, vx, vy, r: between(1.2, 2.8), life, carry: 0, source: -2 });
  }

  /** Lands a falling clump on the first surface it crosses, other than the window it came off. */
  settle(p, before, ledges) {
    let hit = null;
    for (const ledge of ledges) {
      if (ledge.id === p.source && ledge.id > 0) continue;
      if (p.x < ledge.x0 || p.x > ledge.x1 || !isVisible(ledge, p.x)) continue;
      if (before > ledge.y + 1 || p.y < ledge.y - this.depth(ledge.id, p.x)) continue;
      if (!hit || ledge.y < hit.y) hit = ledge;
    }
    const pile = hit && this.piles.get(hit.id);
    if (!pile) return false;
    const i = Math.floor((p.x - pile.x0) / COLUMN);
    const h = pile.heights;
    for (let offset = -5; offset <= 5; offset++) {
      const j = i + offset;
      if (j < 0 || j >= h.length) continue;
      const edge = Math.min(j, h.length - 1 - j) * COLUMN;
      const limit = this.deepest * 1.6 * Math.min(1, 0.25 + edge / 40);
      h[j] = Math.max(h[j], Math.min(limit, h[j] + (p.carry * (6 - Math.abs(offset))) / 36));
    }
    for (let n = 0; n < 2; n++) this.puff(p.x, hit.y - this.depth(hit.id, p.x) - 2, between(-55, 55), -between(30, 90), between(0.2, 0.5));
    return true;
  }

  sweep(pointer, ledges) {
    const last = this.lastPointer;
    if (!last) return;
    const moveX = pointer.x - last.x;
    if (Math.abs(moveX) + Math.abs(pointer.y - last.y) <= 1.5) return;
    for (const ledge of ledges) {
      const pile = this.piles.get(ledge.id);
      if (!pile || pointer.y < ledge.y - 60 || pointer.y > ledge.y + 8) continue;
      const i = Math.floor((pointer.x - pile.x0) / COLUMN);
      let brushed = 0;
      for (let j = i - 3; j <= i + 3; j++) {
        if (j < 0 || j >= pile.heights.length || pile.heights[j] <= 1) continue;
        if (!isVisible(ledge, pile.x0 + (j + 0.5) * COLUMN) || pointer.y < ledge.y - pile.heights[j] - 8) continue;
        if (Math.random() < 0.3) {
          this.puff(pile.x0 + j * COLUMN, ledge.y - pile.heights[j], moveX * 6 + between(-30, 30), -between(20, 110), between(0.4, 0.9));
        }
        brushed += pile.heights[j] * 0.65;
        pile.heights[j] *= 0.35;
      }
      if (brushed > 1.5) this.knock(brushed, pointer.x, ledge.y - 3, moveX * 5 + between(-20, 20), -between(30, 90), ledge.id);
    }
  }

  depth(id, x) {
    const pile = this.piles.get(id);
    if (!pile) return 0;
    const i = Math.floor((x - pile.x0) / COLUMN);
    return i >= 0 && i < pile.heights.length ? pile.heights[i] : 0;
  }

  /** Takes snow off around `x`, leaving `keep` of it. Returns how much went. */
  clear(id, x, radius, keep) {
    const pile = this.piles.get(id);
    if (!pile) return 0;
    const middle = Math.floor((x - pile.x0) / COLUMN);
    const reach = Math.floor(radius / COLUMN);
    let taken = 0;
    for (let j = middle - reach; j <= middle + reach; j++) {
      if (j < 0 || j >= pile.heights.length) continue;
      const height = pile.heights[j];
      const left = height < 1.5 ? 0 : height * keep;
      pile.heights[j] = left;
      taken += height - left;
    }
    return taken;
  }

  /** Lays a lumpy drift along a ledge, so a visitor doesn't wait for the first flakes to add up. */
  lay(id, depth) {
    const pile = this.piles.get(id);
    if (!pile) return;
    const h = pile.heights;
    for (let i = 0; i < h.length; i++) {
      const edge = Math.min(i, h.length - 1 - i) * COLUMN;
      h[i] = depth * (1 + 0.25 * Math.sin(i * 0.13) + 0.15 * Math.sin(i * 0.31 + 2)) * Math.min(1, 0.25 + edge / 40);
    }
  }

  /** Brings a ledge's snow up to at least `depth`: the snow timer's rising drift. */
  raise(id, depth) {
    const pile = this.piles.get(id);
    if (!pile) return;
    const h = pile.heights;
    for (let i = 0; i < h.length; i++) {
      const edge = Math.min(i, h.length - 1 - i) * COLUMN;
      h[i] = Math.max(h[i], depth * Math.min(1, 0.25 + edge / 40));
    }
  }

  /** The deepest stretch of about `width` on a ledge, and its average depth. */
  heap(ledge, width) {
    const pile = this.piles.get(ledge.id);
    if (!pile) return null;
    const length = Math.max(1, Math.floor(width / COLUMN));
    let best = null;
    for (const [a, b] of ledge.visible) {
      const first = Math.max(0, Math.floor((a - pile.x0) / COLUMN));
      const last = Math.min(pile.heights.length - 1, Math.floor((b - pile.x0) / COLUMN));
      for (let start = first; start <= Math.max(first, last - length); start += 4) {
        const end = Math.min(last, start + length);
        if (end < start) break;
        let sum = 0;
        for (let i = start; i <= end; i++) sum += pile.heights[i];
        const mean = sum / (end - start + 1);
        if (mean > (best?.depth ?? 0)) best = { x: pile.x0 + ((start + end) / 2) * COLUMN, depth: mean };
      }
    }
    return best;
  }

  drawPiles(ctx, ledges, opacity) {
    for (const ledge of ledges) {
      const pile = this.piles.get(ledge.id);
      if (!pile || !pile.shown || pile.heights.length < 4) continue;
      const h = pile.heights;
      const last = h.length - 1;
      const seed = Math.abs(ledge.id) % 97;
      const reach = ledge.id === DOCK ? 38 : 16;
      // The drawn outline: well smoothed, with gentle lumps and rounded ends.
      const top = (i) => {
        let sum = 0;
        let weight = 0;
        for (let o = -6; o <= 6; o++) {
          const w = 7 - Math.abs(o);
          sum += h[clamp(i + o, 0, last)] * w;
          weight += w;
        }
        const lumps = 1 + 0.1 * Math.sin(i * 0.33 + seed) + 0.05 * Math.sin(i * 0.9 + seed * 2);
        const edge = Math.min(i, last - i) * COLUMN;
        return (sum / weight) * lumps * Math.min(1, Math.sqrt(edge / reach + 0.05));
      };
      // Under the Dock the floor's drift thins to fit the gap beneath it.
      const under = ledge.under;
      const free = (i) => {
        if (!under) return 1;
        const x = pile.x0 + i * COLUMN;
        return clamp((Math.max(under.x0 - x, x - under.x1) + 20) / 32, 0, 1);
      };
      const outline = under ? (i) => top(i) * free(i) + Math.max(0, under.height - 2) * (1 - free(i)) : top;
      const strengthAt = (i) => (free(i) < 1 ? 1 : Math.round(pile.shown[i] * 8) / 8);
      let i = 0;
      while (i < last) {
        // Draw each run of columns that shows, at its own strength.
        const strength = strengthAt(i);
        let j = i + 1;
        while (j < last && strengthAt(j) === strength) j++;
        if (strength > 0) this.drawRun(ctx, ledge, pile, outline, i, j, strength * opacity);
        i = j;
      }
    }
    ctx.globalAlpha = 1;
  }

  drawRun(ctx, ledge, pile, top, from, to, alpha) {
    // The Dock has rounded corners, and its drift curls over them.
    const sink = (x) => {
      if (ledge.id !== DOCK) return 0;
      const radius = 22;
      const inside = Math.max(0, Math.min(x - ledge.x0, ledge.x1 - x));
      if (inside >= radius) return 0;
      return Math.min(radius * 0.7, radius - Math.sqrt(radius * radius - (radius - inside) ** 2));
    };
    const at = (i) => Math.min(ledge.x1, pile.x0 + i * COLUMN);
    let tallest = 0;
    ctx.beginPath();
    for (let i = from; i <= to; i++) {
      const height = top(i);
      tallest = Math.max(tallest, height);
      ctx.lineTo(at(i), ledge.y + sink(at(i)) - (height < 0.05 ? -1 : height));
    }
    for (let i = to; i >= from; i--) ctx.lineTo(at(i), ledge.y + sink(at(i)) + 1);
    ctx.closePath();
    if (tallest < 0.4) return;
    const fill = ctx.createLinearGradient(0, ledge.y - tallest, 0, ledge.y + 1);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.55, '#e9eef7');
    fill.addColorStop(1, '#c3cfe2');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.fill();
  }

  drawFlakes(ctx, settings, sprites) {
    for (const f of this.flakes) {
      const near = 0.45 + 0.55 * f.depth;
      const crystal = settings.style === 'crystal' || (settings.style === 'mixed' && f.crystal);
      const r = settings.size * near * (crystal ? 1.9 : 1);
      ctx.globalAlpha = settings.opacity * (0.55 + 0.45 * f.depth);
      if (crystal) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);
        ctx.drawImage(sprites.crystal, -r, -r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.drawImage(sprites.dot, f.x - r, f.y - r, r * 2, r * 2);
      }
    }
    for (const p of this.loose) {
      ctx.globalAlpha = settings.opacity * Math.min(1, p.life * 5);
      ctx.drawImage(sprites.dot, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** Snow settles: a column much taller than its neighbour slides into it. */
function relax(h) {
  for (let i = 0; i < h.length - 1; i++) {
    const difference = h[i] - h[i + 1];
    if (Math.abs(difference) > 1) {
      const moved = ((Math.abs(difference) - 1) / 2) * Math.sign(difference);
      h[i] -= moved;
      h[i + 1] += moved;
    }
  }
}
