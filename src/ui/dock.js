// The Dock swells toward the pointer, as on a Mac. Only the icons move, so the snow's ledge stays put.

const REACH = 120;
const SWELL = 0.55;

export function magnify(dock) {
  const items = [...dock.querySelectorAll('.dock-item')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const rest = () => {
    for (const item of items) {
      item.style.transform = '';
      item.style.removeProperty('--s');
    }
    dock.style.setProperty('--grow', '0px');
  };

  dock.addEventListener('pointermove', (event) => {
    if (calm.matches || event.pointerType === 'touch') return;
    const x = event.clientX - dock.getBoundingClientRect().left;
    // offsetLeft ignores transforms, so the icons don't chase their own growth.
    const shown = items.filter((item) => item.offsetWidth);
    const sizes = shown.map((item) => {
      const distance = Math.abs(x - (item.offsetLeft + item.offsetWidth / 2));
      return distance > REACH ? 1 : 1 + SWELL * Math.cos((distance / REACH) * (Math.PI / 2)) ** 2;
    });
    const extra = shown.map((item, i) => (sizes[i] - 1) * item.offsetWidth);
    const total = extra.reduce((a, b) => a + b, 0);
    let before = 0;
    shown.forEach((item, i) => {
      item.style.transform = `translateX(${before + extra[i] / 2 - total / 2}px) scale(${sizes[i]})`;
      item.style.setProperty('--s', sizes[i]);
      before += extra[i];
    });
    dock.style.setProperty('--grow', `${total}px`);
  });
  dock.addEventListener('pointerleave', rest);
}
