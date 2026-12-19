// Small helpers for building the page. Text always goes in as text, never as markup.

export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value !== undefined && value !== null) node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

// Drawn on a 24×24 grid. A leading "f:" fills the shape; the rest are strokes.
const ICONS = {
  home: 'f:M12 3.2 2.8 11h2.7v9.3h5v-5.8h3v5.8h5V11h2.7Z',
  photo: 'M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1ZM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.2h.1',
  plane: 'f:M21.5 3 2.5 10.6l6.4 2.9L17 7.6l-6.2 7.6 7.1 4.3Z',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4.200l2.600 1.600M9.500 2.500h5',
  calendar: 'M4 6h16v14H4ZM4 10h16M8 3.500v4M16 3.500v4M8 14h.1M12 14h.1M16 14h.1M8 17h.1M12 17h.1',
  snowflake: 'M12 2.500v19M3.800 7.200l16.400 9.600M3.800 16.800l16.400-9.600M9.500 3.800 12 6.200l2.500-2.400M9.500 20.200 12 17.800l2.500 2.400M4 10.400l3.400-.9-.8-3.400M20 13.600l-3.400.9.800 3.400M4 13.600l3.400.9-.8 3.4M20 10.400l-3.400-.9.800-3.4',
  bulb: 'f:M12 2.500a6.500 6.500 0 0 1 4 11.600c-.7.6-1 1.300-1 2.200H9c0-.9-.3-1.600-1-2.200a6.500 6.500 0 0 1 4-11.600ZM9 17.800h6v1.400H9ZM10 20.400h4v1.400h-4Z',
  gift: 'M4 11h16v9.500H4ZM3 7.500h18V11H3ZM12 7.500v13M12 7.500C10 3.500 6.500 3.800 7 6s3 1.500 5 1.500c2 0 4.500.7 5-1.500s-3-2.500-5 1.500',
  desktop: 'M3 4.500h18v12H3ZM9 20.500h6M12 16.500v4',
  box: 'M12 2.800 20.500 7v10L12 21.200 3.500 17V7ZM3.500 7 12 11.200 20.500 7M12 11.200v10M7.800 4.900l8.400 4.200v3.400',
  wind: 'M3 8.500h10.500a2.500 2.500 0 1 0-2.400-3.200M3 12.500h15a2.800 2.800 0 1 1-2.7 3.600M3 16.500h7.500a2 2 0 1 1-1.9 2.600',
  sparkles: 'f:M9 4l1.900 5.100L16 11l-5.100 1.900L9 18l-1.900-5.100L2 11l5.100-1.900ZM17.500 2.500l.9 2.600 2.6.9-2.6.9-.9 2.600-.9-2.600L14 6l2.600-.9ZM18 14l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z',
  wand: 'M4 20 15 9M13.500 7.500l3 3M17 3v3M15.500 4.500h3M20 10v3M18.500 11.500h3M8 4v2M7 5h2',
  star: 'f:M12 2.800l2.8 5.900 6.4.8-4.700 4.400 1.200 6.300-5.700-3.100-5.7 3.100 1.200-6.300L2.8 9.500l6.400-.8Z',
  penguin: 'M12 3c-3 0-5 2.500-5 6v7c0 3 2 5 5 5s5-2 5-5V9c0-3.500-2-6-5-6ZM9 13c0-2 1.3-3 3-3s3 1 3 3v3.500c0 1.700-1.3 2.500-3 2.500s-3-.8-3-2.500ZM10.500 7h.1M13.500 7h.1M7 11l-2.5 5M17 11l2.5 5',
  lock: 'M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  play: 'f:M7 4.500 19.500 12 7 19.500Z',
  pause: 'f:M6.500 5h4v14h-4ZM13.500 5h4v14h-4Z',
  stop: 'f:M6 6h12v12H6Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.500 2',
  repeat: 'M5 11V9.500A3.500 3.500 0 0 1 8.500 6H18M15 3l3 3-3 3M19 13v1.500a3.500 3.500 0 0 1-3.500 3.500H6M9 21l-3-3 3-3',
  close: 'M7 7l10 10M17 7 7 17',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  chevron: 'M9.500 5.500 16 12l-6.500 6.500',
  flag: 'M6 21V4M6 4.500h11l-2 3.500 2 3.500H6',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15ZM10 21h4',
};

const SVG = 'http://www.w3.org/2000/svg';

export function icon(name, className = 'icon') {
  const data = ICONS[name] ?? ICONS.snowflake;
  const filled = data.startsWith('f:');
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', filled ? `${className} filled` : className);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', filled ? data.slice(2) : data);
  svg.append(path);
  return svg;
}
