// Quiet snow over the night sky behind the whole page.

const between = (a, b) => a + Math.random() * (b - a);

export function createBackdrop(canvas, moving) {
  const ctx = canvas.getContext('2d');
  let flakes = [];
  let width = 0;
  let height = 0;
  let last = 0;
  let handle = 0;

  const draw = (dt) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#eaf2ff';
    for (const f of flakes) {
      f.y += f.speed * dt;
      f.x += Math.sin(f.y * 0.01 + f.phase) * 6 * dt;
      if (f.y > height + 4) {
        f.y = -4;
        f.x = between(0, width);
      }
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.round((width * height) / 11_000);
    flakes = Array.from({ length: Math.min(160, count) }, () => ({
      x: between(0, width), y: between(0, height), r: between(0.6, 2.2), speed: between(8, 26), alpha: between(0.2, 0.7), phase: between(0, 6),
    }));
    draw(0);
  };

  // Half the frame rate is plenty for slow snow, and spares the battery.
  const tick = (now) => {
    handle = requestAnimationFrame(tick);
    if (now - last < 32) return;
    draw(Math.min(0.1, (now - last) / 1000));
    last = now;
  };

  const run = () => {
    const wanted = moving() && !document.hidden;
    if (wanted && !handle) {
      last = performance.now();
      handle = requestAnimationFrame(tick);
    } else if (!wanted && handle) {
      cancelAnimationFrame(handle);
      handle = 0;
    }
  };

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', run);
  resize();
  run();
  return { run };
}
