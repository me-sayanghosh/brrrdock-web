// The December page in the demo's Calendar window.

/** The month a visitor should see: this December, whatever today is. */
export function decemberFor(today = new Date()) {
  const year = today.getFullYear();
  const lead = new Date(year, 11, 1).getDay();
  const cells = Array(lead).fill(null);
  for (let day = 1; day <= 31; day++) cells.push(day);
  return { year, cells, today: today.getMonth() === 11 ? today.getDate() : null };
}

export function drawCalendar(heading, grid, now = new Date()) {
  const { year, cells, today } = decemberFor(now);
  heading.textContent = `December ${year}`;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  grid.replaceChildren(
    ...['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((name) => make('b', name)),
    ...cells.map((day) => make(day ? 'span' : 'i', day ? String(day) : '', day === today ? 'today' : day === 25 ? 'christmas' : '')),
  );
}
