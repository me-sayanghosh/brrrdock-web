// Santa, the elves, penguins, presents and fireworks. A small cousin of SnowCore/Stage.swift and Crew.swift.
import { FLOOR, DOCK, isVisible } from './ledges.js';
import { drawSprite } from './sprites.js';

const between = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const BALLOON_TOOLS = ['broom', 'shovel', 'blower'];
/** The sleigh, then three reindeer: how far ahead of the sleigh each one runs. */
export const TEAM = [0, 90, 134, 178];

export class Friends {
  constructor() {
    this.sleigh = null;
    this.elves = [];
    this.penguins = [];
    this.presents = [];
    this.sparks = [];
    this.rockets = [];
    this.time = 0;
    this.nextVisit = 3;
    this.nextCheck = 4;
  }

  get santaIsOut() {
    return this.sleigh !== null;
  }

  /** @param {{flying?: boolean, message?: string, altitude?: number}} options altitude is from the top, 0 to 1 */
  sendSanta({ flying = false, message = '', altitude = 0.26 } = {}) {
    this.sleigh = { x: -200, y: null, team: null, flying: flying || message !== '', message: message.slice(0, 40), altitude, dropIn: between(1, 2.5) };
  }

  dropPresent(width) {
    this.presents.push({ x: between(width * 0.1, width * 0.9), y: -20, vy: 0, color: Math.floor(Math.random() * 4), ledge: null, age: 0 });
  }

  fireworks(width, height, count = 5) {
    for (let i = 0; i < count; i++) {
      this.rockets.push({ x: between(width * 0.12, width * 0.88), y: height, top: between(height * 0.16, height * 0.45), wait: i * 0.32 });
    }
  }

  /** Elves go to the deepest snow on the floor, the Dock and any window top. */
  sendElves(ledges, field, width, minimum = 2) {
    let sent = 0;
    for (const ledge of ledges) {
      if (this.elves.some((e) => e.ledge === ledge.id)) continue;
      const heap = field.heap(ledge, 80);
      if (!heap || heap.depth <= minimum) continue;
      const window = ledge.id > 0;
      const fromLeft = heap.x < width / 2;
      this.elves.push({
        ledge: ledge.id,
        tool: window ? pick(BALLOON_TOOLS) : pick([...BALLOON_TOOLS, 'plough']),
        x: window ? heap.x : fromLeft ? -40 : width + 40,
        y: window ? -40 : null,
        target: heap.x,
        state: window ? 'descend' : 'walk',
        age: 0,
        dir: fromLeft ? 1 : -1,
        balloon: Math.floor(Math.random() * 4),
      });
      sent++;
    }
    return sent;
  }

  /** Returns true if something was there to be clicked. */
  click(x, y, onOpen) {
    const at = (p, w, h) => Math.abs(x - p.x) < w && y > p.y - h && y < p.y + 6;
    const present = this.presents.find((p) => at(p, 16, 30));
    if (present) {
      this.presents.splice(this.presents.indexOf(present), 1);
      this.burst(present.x, present.y - 14, 36, 180);
      onOpen?.();
      return true;
    }
    const penguin = this.penguins.find((p) => p.y !== null && at(p, 14, 30));
    if (penguin) {
      penguin.hop = 0.6;
      return true;
    }
    return false;
  }

  burst(x, y, count, speed) {
    const colors = ['#ff453a', '#ffd60a', '#32d74b', '#ffffff', '#ff9f0a'];
    const color = pick(colors);
    for (let i = 0; i < count && this.sparks.length < 600; i++) {
      const a = between(0, Math.PI * 2);
      const v = between(speed * 0.3, speed);
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: between(0.6, 1.4), color: Math.random() < 0.7 ? color : pick(colors) });
    }
  }

  /** Where a walker stands at x: on the Dock if it is under them, else the floor. */
  road(x, ledges, height) {
    const dock = ledges.find((l) => l.id === DOCK);
    if (dock && x > dock.x0 - 14 && x < dock.x1 + 14) return Math.min(height, dock.y);
    return height;
  }

  step(dt, settings, ledges, field, width, height) {
    this.time += dt;
    this.stepSanta(dt, settings, ledges, field, width, height);
    this.stepPenguins(dt, settings, ledges, width, height);
    this.stepElves(dt, ledges, field, width, height);
    this.stepPresents(dt, ledges, field, height);
    this.stepSparks(dt);

    this.nextCheck -= dt;
    if (this.nextCheck <= 0) {
      this.nextCheck = 3;
      if (settings.elves && this.elves.length < 2) this.sendElves(ledges, field, width, 15);
    }
  }

  stepSanta(dt, settings, ledges, field, width, height) {
    if (!this.sleigh) {
      if (!settings.santa) return;
      this.nextVisit -= dt;
      if (this.nextVisit <= 0) {
        this.nextVisit = settings.santaEveryMinutes * 60;
        this.sendSanta({ flying: settings.santaFlies !== false && Math.random() < 0.25 });
      }
      return;
    }
    const s = this.sleigh;
    s.x += (s.flying ? 190 : 150) * dt;
    const scale = width < 700 ? 0.8 : 1;
    if (s.flying) {
      s.y = height * s.altitude + Math.sin(this.time * 1.6) * 14;
      s.team = TEAM.map(() => s.y);
    } else {
      // Each climbs onto the Dock as it gets there, so nobody cuts through it.
      s.team ??= TEAM.map(() => height);
      s.team = TEAM.map((ahead, i) => {
        const target = this.road(s.x + ahead * scale + 24, ledges, height);
        return s.team[i] + clamp(target - s.team[i], -dt * 420, dt * 420);
      });
      s.y = s.team[0];
      // The runners clear a path as they go.
      for (const ledge of ledges) if (ledge.id <= FLOOR && Math.abs(ledge.y - s.y) < 14) field.clear(ledge.id, s.x, 24, 0.9);
    }
    s.dropIn -= dt;
    if (settings.presents !== false && s.dropIn <= 0 && s.x > 40 && s.x < width - 80) {
      s.dropIn = between(2.5, 5);
      this.presents.push({ x: s.x, y: s.y - 40, vy: -80, color: Math.floor(Math.random() * 4), ledge: null, age: 0 });
    }
    if (s.x - (s.message ? 470 : 230) > width) this.sleigh = null;
  }

  stepPenguins(dt, settings, ledges, width, height) {
    const wanted = Math.min(settings.penguins, width < 700 ? 2 : 6);
    while (this.penguins.length > wanted) this.penguins.pop();
    while (this.penguins.length < wanted) {
      this.penguins.push({ x: between(30, width - 30), y: null, dir: pick([-1, 1]), idle: between(0, 3), walk: 0, hop: 0 });
    }
    for (const p of this.penguins) {
      p.hop = Math.max(0, p.hop - dt);
      if (p.idle > 0) p.idle -= dt;
      else {
        p.x += p.dir * 22 * dt;
        p.walk += dt;
        if (Math.random() < dt * 0.25) p.idle = between(1, 3);
        if (Math.random() < dt * 0.1) p.dir *= -1;
      }
      if (p.x < 16 || p.x > width - 16) {
        p.dir = p.x < 16 ? 1 : -1;
        p.x = clamp(p.x, 16, width - 16);
      }
      const target = this.road(p.x, ledges, height);
      p.y ??= target;
      p.y += clamp(target - p.y, -dt * 220, dt * 220);
    }
  }

  stepElves(dt, ledges, field, width, height) {
    for (const elf of this.elves) {
      elf.age += dt;
      const ledge = ledges.find((l) => l.id === elf.ledge);
      // The window was closed or the Dock went away: the elf goes too.
      if (!ledge) {
        elf.done = true;
        continue;
      }
      const ground = elf.ledge > 0 ? ledge.y : this.road(elf.x, ledges, height);
      if (elf.state === 'descend') {
        elf.y += 120 * dt;
        elf.x = clamp(elf.x, ledge.x0 + 30, ledge.x1 - 30);
        if (elf.y >= ground) {
          elf.y = ground;
          elf.state = 'work';
          elf.age = 0;
        }
      } else if (elf.state === 'walk') {
        elf.y = ground;
        const speed = elf.tool === 'plough' ? 110 : 70;
        elf.dir = Math.sign(elf.target - elf.x) || 1;
        elf.x += elf.dir * speed * dt;
        if (Math.abs(elf.target - elf.x) < 8) {
          elf.state = 'work';
          elf.age = 0;
        }
      } else if (elf.state === 'work') {
        elf.y = ground;
        const reach = elf.tool === 'plough' ? 36 : 22;
        const head = elf.x + elf.dir * reach;
        if (field.clear(elf.ledge, head, 14, 1 - dt * 2.4) > 0.4 && Math.random() < dt * 14) {
          field.puff(head, ground - 8, elf.dir * between(20, 120), -between(40, 160), between(0.4, 0.9));
        }
        elf.x += elf.dir * 16 * dt;
        if (elf.x < ledge.x0 + 24 || elf.x > ledge.x1 - 24) elf.dir *= -1;
        if (elf.age > 6) {
          elf.state = elf.ledge > 0 ? 'ascend' : 'leave';
          elf.dir = elf.x < width / 2 ? -1 : 1;
        }
      } else if (elf.state === 'ascend') {
        elf.y -= 110 * dt;
        elf.done = elf.y < -60;
      } else {
        elf.y = ground;
        elf.x += elf.dir * 80 * dt;
        elf.done = elf.x < -60 || elf.x > width + 60;
      }
    }
    this.elves = this.elves.filter((e) => !e.done);
  }

  stepPresents(dt, ledges, field, height) {
    for (const p of this.presents) {
      p.age += dt;
      if (p.ledge !== null) {
        const ledge = ledges.find((l) => l.id === p.ledge);
        if (ledge && isVisible(ledge, p.x)) p.y = ledge.y;
        else p.ledge = null;
        continue;
      }
      const before = p.y;
      p.vy = Math.min(p.vy + 500 * dt, 120);
      p.y += p.vy * dt;
      const hit = ledges.find((l) => isVisible(l, p.x) && before <= l.y && p.y >= l.y);
      if (hit) {
        p.y = hit.y;
        p.ledge = hit.id;
        p.vy = 0;
      } else if (p.y > height) {
        p.y = height;
        p.ledge = FLOOR;
      }
    }
    this.presents = this.presents.filter((p) => p.age < 45).slice(-8);
  }

  stepSparks(dt) {
    for (const r of this.rockets) {
      if (r.wait > 0) {
        r.wait -= dt;
        continue;
      }
      r.y -= 520 * dt;
      if (r.y <= r.top) {
        this.burst(r.x, r.y, 70, 230);
        r.done = true;
      }
    }
    this.rockets = this.rockets.filter((r) => !r.done);
    for (const s of this.sparks) {
      s.vy += 140 * dt;
      s.vx *= 1 - dt * 1.2;
      s.vy *= 1 - dt * 0.8;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  draw(ctx, sheet, settings, width, height, ledges) {
    const small = width < 700 ? 0.8 : 1;
    if (settings.tree) drawSprite(ctx, sheet, 'tree', 52 * small, this.road(52, ledges, height) + 4, { scale: small });
    if (settings.snowman) drawSprite(ctx, sheet, 'snowman2', width - 46 * small, height + 3, { scale: small });

    for (const p of this.penguins) {
      if (p.y === null) continue;
      const lift = p.hop > 0 ? Math.sin((p.hop / 0.6) * Math.PI) * 18 : 0;
      const frame = p.idle > 0 ? 0 : Math.floor(p.walk * 8) % 4;
      drawSprite(ctx, sheet, `penguin${frame}`, p.x, p.y + 2 - lift, { flip: p.dir < 0, scale: small });
    }
    for (const p of this.presents) {
      if (p.ledge === null) drawSprite(ctx, sheet, 'parachute', p.x, p.y - 20, { scale: small });
      drawSprite(ctx, sheet, `present${p.color}`, p.x, p.y + 2, { scale: small });
    }
    for (const e of this.elves) {
      const working = e.state === 'work';
      const frame = (working ? 4 : 0) + (Math.floor(e.age * 9) % 4);
      if (e.state === 'descend' || e.state === 'ascend') {
        drawSprite(ctx, sheet, `balloon${e.balloon}`, e.x - e.dir * 10, e.y - 34, { scale: small });
      }
      drawSprite(ctx, sheet, `${e.tool}${frame}`, e.x, e.y + 3, { flip: e.dir < 0, scale: small });
    }
    this.drawSleigh(ctx, sheet, small);

    for (const r of this.rockets) {
      if (r.wait > 0) continue;
      ctx.fillStyle = '#fff';
      ctx.fillRect(r.x - 1.5, r.y, 3, 12);
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 1.6);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  drawSleigh(ctx, sheet, scale) {
    const s = this.sleigh;
    if (!s || s.y === null) return;
    const frame = Math.floor(this.time * 10);
    const bob = (i) => (s.flying ? Math.sin(this.time * 6 + i * 1.3) * 3 : 0);
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x + 30 * scale, s.y - 30 * scale);
    for (let i = 1; i < TEAM.length; i++) ctx.lineTo(s.x + TEAM[i] * scale, s.team[i] - 24 * scale + bob(i));
    ctx.stroke();
    for (let i = 1; i < TEAM.length; i++) {
      drawSprite(ctx, sheet, `reindeer${(frame + i * 3) % 8}`, s.x + TEAM[i] * scale, s.team[i] + 3 + bob(i), { scale });
    }
    drawSprite(ctx, sheet, `sleigh${frame % 4}`, s.x, s.y + 3, { scale });
    if (s.message) banner(ctx, s.message, s.x - 46 * scale, s.y - 34 * scale);
  }
}

/** A red ribbon towed behind the sleigh, ending at `right`. */
function banner(ctx, message, right, middle) {
  const w = 270;
  const x = right - w - 20;
  ctx.strokeStyle = '#e8b64c';
  ctx.beginPath();
  ctx.moveTo(right - 20, middle);
  ctx.lineTo(right + 4, middle);
  ctx.stroke();
  ctx.fillStyle = '#c2141f';
  ctx.beginPath();
  for (const [px, py] of [[0, -16], [w, -16], [w - 10, 0], [w, 16], [0, 16], [10, 0]]) ctx.lineTo(x + px, middle + py);
  ctx.fill();
  ctx.strokeStyle = '#ffcc47';
  ctx.strokeRect(x + 14, middle - 11, w - 28, 22);
  ctx.fillStyle = '#fff';
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(message, x + w / 2, middle + 1, w - 40);
}
