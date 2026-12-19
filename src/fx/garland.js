// The string of bulbs across the top of the page. Brush a bulb and it swings; with sound on, it plays.
import { el } from '../ui/dom.js';
import { chime } from '../audio.js';

const SWAG = 240;
const SVG = 'http://www.w3.org/2000/svg';

export function createGarland(root) {
  let built = 0;

  const build = () => {
    const width = root.clientWidth;
    if (!width || width === built) return;
    built = width;
    const swags = Math.max(2, Math.round(width / SWAG));
    const swag = width / swags;
    const wire = document.createElementNS(SVG, 'svg');
    wire.setAttribute('viewBox', `0 0 ${width} 44`);
    wire.setAttribute('preserveAspectRatio', 'none');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', Array.from({ length: swags }, (_, i) => `${i ? '' : 'M0 3 '}Q${(i + 0.5) * swag} 39 ${(i + 1) * swag} 3`).join(' '));
    wire.append(path);

    const spacing = width < 600 ? 40 : 52;
    const bulbs = [];
    for (let x = spacing / 2, i = 0; x < width; x += spacing, i++) {
      const t = (x % swag) / swag;
      const bulb = el('span', { class: `bulb c${i % 5}` }, el('i'));
      bulb.style.left = `${x}px`;
      // The same curve the wire follows.
      bulb.style.top = `${3 + 72 * t * (1 - t)}px`;
      bulb.style.setProperty('--wait', `${(i % 7) * -0.43}s`);
      bulb.addEventListener('pointerenter', () => {
        bulb.classList.remove('swing');
        void bulb.offsetWidth;
        bulb.classList.add('swing');
        chime(i);
      });
      bulb.addEventListener('click', () => bulb.classList.toggle('out'));
      bulbs.push(bulb);
    }
    root.replaceChildren(wire, ...bulbs);
  };

  new ResizeObserver(build).observe(root);
  build();
}
