// Window tops, the Dock and the floor as surfaces snow can rest on. Screen coordinates, y downward.
// A port of SnowCore/Ledges.swift.

export const FLOOR = 0;
export const DOCK = -1;
/** How far in from each end the floor's drift carries on under the Dock's rounded corners. */
export const DOCK_TUCK = 16;

/** Removes `cut` from `range`, both [from, to]. */
export function subtract(cut, range) {
  if (cut[1] <= range[0] || cut[0] >= range[1]) return [range];
  const parts = [];
  if (cut[0] > range[0]) parts.push([range[0], cut[0]]);
  if (cut[1] < range[1]) parts.push([cut[1], range[1]]);
  return parts;
}

export function isVisible(ledge, x) {
  return ledge.visible.some(([a, b]) => x >= a && x <= b);
}

/**
 * @param {object} scene
 * @param {number} scene.width
 * @param {number} scene.height
 * @param {{id:number,x:number,y:number,w:number,h:number,full?:boolean}[]} scene.windows front to back
 * @param {{x0:number,x1:number,y:number}|null} scene.dock its top edge, while any of it shows
 * @param {boolean} scene.dragged a window is in the pointer's grip
 */
export function computeLedges({ width, height, windows, dock = null, dragged = false }) {
  const ledges = [];
  let floor = [[0, width]];
  if (dock) {
    floor = subtract([dock.x0 + DOCK_TUCK, Math.max(dock.x0 + DOCK_TUCK, dock.x1 - DOCK_TUCK)], [0, width]);
    ledges.push({ id: DOCK, x0: dock.x0, x1: dock.x1, y: dock.y, visible: [[dock.x0, dock.x1]] });
  }
  // `under` is the gap beneath the Dock, which a thin drift still fills.
  const under = dock ? { x0: dock.x0, x1: dock.x1, height: Math.max(0, height - (dock.bottom ?? height)) } : null;
  ledges.push({ id: FLOOR, x0: 0, x1: width, y: height, visible: floor, under });

  windows.forEach((win, index) => {
    const x0 = Math.max(0, win.x);
    const x1 = Math.min(width, win.x + win.w);
    // A zoomed window hides what is behind it but, as in the app, collects nothing itself.
    if (win.full || x1 - x0 <= 60) return;
    let visible = [[x0, x1]];
    for (const front of windows.slice(0, index)) {
      if (front.y < win.y && front.y + front.h >= win.y) {
        visible = visible.flatMap((part) => subtract([front.x, front.x + front.w], part));
      }
    }
    ledges.push({ id: win.id, x0, x1, y: win.y, visible, dragged });
  });
  return ledges;
}
