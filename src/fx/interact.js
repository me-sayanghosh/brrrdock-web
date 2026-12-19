// How the page answers the pointer: a trail of frost sparks, buttons that lean in, light that follows.

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = () => matchMedia('(pointer: fine)').matches;

/** Small four-pointed sparks behind the pointer, everywhere but on the demo's screen. */
export function sparkTrail(canvas) {
  const ctx = canvas.getContext('2d');
  const sparks = [];
  let handle = 0;
  let last = 0;
  let previous = null;

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 46 * dt;
      const r = s.size * Math.min(1, s.life * 2.4);
      ctx.globalAlpha = Math.min(1, s.life * 1.8);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const reach = k % 2 ? r * 0.28 : r;
        const a = (k * Math.PI) / 4 + s.turn;
        ctx.lineTo(s.x + Math.cos(a) * reach, s.y + Math.sin(a) * reach);
      }
      ctx.fill();
    }
    handle = sparks.length ? requestAnimationFrame(tick) : 0;
  };

  addEventListener('pointermove', (event) => {
    if (calm() || !fine() || event.target.closest?.('.screen')) {
      previous = null;
      return;
    }
    const moved = previous ? Math.hypot(event.clientX - previous.x, event.clientY - previous.y) : 0;
    if (previous && moved < 16) return;
    previous = { x: event.clientX, y: event.clientY };
    if (sparks.length < 70) {
      sparks.push({
        x: event.clientX + (Math.random() - 0.5) * 12, y: event.clientY + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 30, vy: Math.random() * 16 - 6, life: 0.5 + Math.random() * 0.5,
        size: 2.5 + Math.random() * 4, turn: Math.random(), color: Math.random() < 0.65 ? '#ffd98a' : '#e8f2ff',
      });
    }
    if (!handle) {
      last = performance.now();
      handle = requestAnimationFrame(tick);
    }
  }, { passive: true });
  addEventListener('resize', resize);
  resize();
}

/** Leans a button a few pixels toward the pointer. */
export function magnetic(element) {
  element.addEventListener('pointermove', (event) => {
    if (calm() || !fine()) return;
    const box = element.getBoundingClientRect();
    element.style.translate = `${(event.clientX - box.left - box.width / 2) * 0.12}px ${(event.clientY - box.top - box.height / 2) * 0.22}px`;
  });
  element.addEventListener('pointerleave', () => (element.style.translate = ''));
}

/** Gives an element `--x` and `--y`, the pointer's place over it, for CSS to light. */
export function spotlight(element) {
  element.addEventListener('pointermove', (event) => {
    const box = element.getBoundingClientRect();
    element.style.setProperty('--x', `${event.clientX - box.left}px`);
    element.style.setProperty('--y', `${event.clientY - box.top}px`);
  }, { passive: true });
}
