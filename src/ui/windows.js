// The demo screen's windows: moved by pointer or arrow keys, shaken, closed, minimised and zoomed.

const TOP = 34;

export function createWindows(screen, elements, moved = () => {}) {
  /** Front first, the order the snow needs. */
  let order = [...elements];
  let holding = false;
  let shaking = 0;
  const place = new Map();

  const stack = () => {
    order.forEach((el, i) => (el.style.zIndex = String(20 - i)));
    const active = order.find((el) => !el.hidden);
    for (const el of order) el.classList.toggle('inactive', el !== active);
  };
  const front = (el) => {
    order = [el, ...order.filter((other) => other !== el)];
    stack();
  };
  const move = (el, x, y) => {
    // Some of the title bar always stays on the screen, so a window can't be lost.
    const nx = Math.max(80 - el.offsetWidth, Math.min(screen.clientWidth - 80, x));
    const ny = Math.max(TOP, Math.min(screen.clientHeight - TOP - 80, y));
    place.set(el, { x: nx, y: ny });
    el.style.transform = `translate(${nx}px, ${ny}px)`;
    moved();
  };

  const api = {
    move,
    front,
    get dragged() {
      return holding || shaking > 0;
    },
    isOpen: (el) => !el.hidden,
    isZoomed: () => order.some((el) => !el.hidden && el.classList.contains('zoomed')),
    open(el) {
      el.hidden = false;
      el.classList.remove('leaving', 'minimising');
      el.classList.add('arriving');
      // Placed again now it has a size.
      const at = place.get(el);
      if (at) move(el, at.x, at.y);
      front(el);
      moved();
    },
    close(el, how = 'leaving') {
      if (el.hidden) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const gone = () => {
        el.hidden = true;
        el.classList.remove(how);
        stack();
        moved();
      };
      if (still) return gone();
      el.classList.remove('arriving');
      el.classList.add(how);
      setTimeout(gone, how === 'minimising' ? 300 : 140);
    },
    zoom(el) {
      el.classList.remove('arriving');
      el.classList.toggle('zoomed');
      front(el);
      moved();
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
      // On a phone the whole Mac is scaled down; the snow works in its unscaled size.
      const k = origin.width / screen.offsetWidth || 1;
      return order
        .filter((el) => !el.hidden && !el.classList.contains('minimising') && !el.classList.contains('leaving'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { id: Number(el.dataset.window), x: (r.left - origin.left) / k, y: (r.top - origin.top) / k, w: r.width / k, h: r.height / k, full: el.classList.contains('zoomed') };
        });
    },
  };

  for (const el of elements) {
    const bar = el.querySelector('.titlebar');
    let grip = null;
    el.addEventListener('pointerdown', () => front(el));
    el.addEventListener('focusin', () => front(el));
    el.addEventListener('animationend', (event) => event.target === el && el.classList.remove('arriving'));
    for (const light of bar.querySelectorAll('[data-light]')) {
      light.addEventListener('click', () => {
        if (light.dataset.light === 'zoom') api.zoom(el);
        else api.close(el, light.dataset.light === 'minimise' ? 'minimising' : 'leaving');
      });
    }
    bar.addEventListener('dblclick', (event) => !event.target.closest('button') && api.zoom(el));
    bar.addEventListener('pointerdown', (event) => {
      const at = place.get(el);
      if (!at || el.classList.contains('zoomed') || event.button !== 0 || event.target.closest('button')) return;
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
      if (!by || !at || el.classList.contains('zoomed') || event.target !== bar) return;
      event.preventDefault();
      holding = true;
      move(el, at.x + by[0], at.y + by[1]);
      clearTimeout(bar.release);
      bar.release = setTimeout(release, 180);
    });
  }
  stack();

  return api;
}
