// Draggable windows on the demo screen: by pointer, by arrow keys, or shaken from a button.

const BAR = 34;

export function createWindows(screen, elements, moved = () => {}) {
  /** Front first, the order the snow needs. */
  let order = [...elements];
  let holding = false;
  let shaking = 0;
  const place = new Map();

  const stack = () => order.forEach((el, i) => (el.style.zIndex = String(20 - i)));
  const front = (el) => {
    order = [el, ...order.filter((other) => other !== el)];
    stack();
  };
  const move = (el, x, y) => {
    // Some of the title bar always stays on the screen, so a window can't be lost.
    const nx = Math.max(80 - el.offsetWidth, Math.min(screen.clientWidth - 80, x));
    const ny = Math.max(40, Math.min(screen.clientHeight - BAR - 80, y));
    place.set(el, { x: nx, y: ny });
    el.style.transform = `translate(${nx}px, ${ny}px)`;
    moved();
  };

  for (const el of elements) {
    const bar = el.querySelector('.titlebar');
    let grip = null;
    el.addEventListener('pointerdown', () => front(el));
    el.addEventListener('focusin', () => front(el));
    bar.addEventListener('pointerdown', (event) => {
      const at = place.get(el);
      // A window moved out of the screen (the phone layout) stays put.
      if (!at || el.parentElement !== screen || event.button !== 0 || event.target.closest('button')) return;
      grip = { dx: event.clientX - at.x, dy: event.clientY - at.y };
      holding = true;
      bar.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    bar.addEventListener('pointermove', (event) => {
      if (grip) move(el, event.clientX - grip.dx, event.clientY - grip.dy);
    });
    const release = () => {
      grip = null;
      holding = false;
    };
    bar.addEventListener('pointerup', release);
    bar.addEventListener('pointercancel', release);
    bar.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 48 : 16;
      const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      const at = place.get(el);
      if (!by || !at || el.parentElement !== screen || event.target !== bar) return;
      event.preventDefault();
      holding = true;
      move(el, at.x + by[0], at.y + by[1]);
      clearTimeout(bar.release);
      bar.release = setTimeout(release, 180);
    });
  }
  stack();

  return {
    move,
    front,
    get dragged() {
      return holding || shaking > 0;
    },
    /** A quick side-to-side, as a hand would. */
    shake(el) {
      const from = place.get(el);
      if (!from || shaking > 0) return;
      front(el);
      const start = performance.now();
      shaking = 1;
      const tick = (now) => {
        const t = (now - start) / 750;
        if (t >= 1) {
          move(el, from.x, from.y);
          shaking = 0;
          return;
        }
        move(el, from.x + Math.sin(t * Math.PI * 9) * 34 * (1 - t), from.y);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    /** Window rectangles in screen coordinates, front to back, for those on the screen. */
    rects() {
      const origin = screen.getBoundingClientRect();
      return order
        .filter((el) => el.parentElement === screen && !el.hidden)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { id: Number(el.dataset.window), x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
        });
    },
  };
}
