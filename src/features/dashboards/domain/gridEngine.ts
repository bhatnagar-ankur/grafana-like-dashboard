/**
 * Grid engine.
 *
 * Pure layout maths, deliberately separate from React and from dnd-kit, so it
 * can be unit-tested without a DOM and so the same rules drive the pointer
 * path and the keyboard path. react-grid-layout would have given this for
 * free; owning it is what buys a real keyboard and screen-reader story, which
 * the library cannot offer.
 *
 * Coordinates are grid units: 12 columns, rows of a fixed pixel height.
 */

export const COLUMNS = 12;
export const ROW_HEIGHT = 34;
export const GAP = 16;

export interface Box {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MIN_W = 2;
export const MIN_H = 3;
// Must match panelLayoutSchema's own h bound (panelSpec.ts) — a box clamp
// cannot let a keyboard resize walk past what a panel can actually be saved
// with. w already has a ceiling (the column count); h needs its own, since
// there is no equivalent natural limit to fall back on.
export const MAX_H = 16;

export function clamp(box: Box, columns = COLUMNS): Box {
  const w = Math.max(MIN_W, Math.min(box.w, columns));
  const h = Math.max(MIN_H, Math.min(box.h, MAX_H));
  const x = Math.max(0, Math.min(box.x, columns - w));
  const y = Math.max(0, box.y);
  return { ...box, x, y, w, h };
}

export function overlaps(a: Box, b: Box): boolean {
  if (a.id === b.id) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Push anything the moved box now covers downwards, recursively. The moved box
 * always wins its position — the alternative (refusing the move) feels broken
 * when dragging.
 */
export function resolve(boxes: Box[], movedId: string, columns = COLUMNS): Box[] {
  const result = boxes.map((b) => ({ ...b }));
  const byId = new Map(result.map((b) => [b.id, b]));
  const moved = byId.get(movedId);
  if (!moved) return result;

  const queue: string[] = [movedId];
  const guard = result.length * result.length + 16;
  let steps = 0;

  while (queue.length > 0 && steps < guard) {
    steps++;
    const currentId = queue.shift()!;
    const current = byId.get(currentId)!;
    for (const other of result) {
      if (other.id === current.id) continue;
      if (!overlaps(current, other)) continue;
      other.y = current.y + current.h;
      if (!queue.includes(other.id)) queue.push(other.id);
    }
  }

  return result.map((b) => clamp(b, columns));
}

/** Pull every box up into the first gap that fits it, preserving reading order. */
export function compact(boxes: Box[], columns = COLUMNS): Box[] {
  const sorted = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x).map((b) => ({ ...b }));
  const placed: Box[] = [];

  for (const box of sorted) {
    let y = box.y;
    while (y > 0) {
      const candidate = { ...box, y: y - 1 };
      if (placed.some((p) => overlaps(candidate, p))) break;
      y -= 1;
    }
    box.y = y;
    placed.push(box);
  }

  return placed.map((b) => clamp(b, columns));
}

/** The first row that can hold a box of this size, for "add panel". */
export function findSlot(boxes: Box[], w: number, h: number, columns = COLUMNS): { x: number; y: number } {
  for (let y = 0; y < 400; y++) {
    for (let x = 0; x + w <= columns; x++) {
      const candidate: Box = { id: "__probe", x, y, w, h };
      if (!boxes.some((b) => overlaps(candidate, b))) return { x, y };
    }
  }
  return { x: 0, y: boxes.reduce((max, b) => Math.max(max, b.y + b.h), 0) };
}

export function moveBy(boxes: Box[], id: string, dx: number, dy: number, columns = COLUMNS): Box[] {
  const next = boxes.map((b) => (b.id === id ? clamp({ ...b, x: b.x + dx, y: b.y + dy }, columns) : { ...b }));
  return compact(resolve(next, id, columns), columns);
}

export function resizeBy(boxes: Box[], id: string, dw: number, dh: number, columns = COLUMNS): Box[] {
  const next = boxes.map((b) => (b.id === id ? clamp({ ...b, w: b.w + dw, h: b.h + dh }, columns) : { ...b }));
  return compact(resolve(next, id, columns), columns);
}

/** Pixel geometry for a box, given the measured width of the grid. */
export function boxStyle(box: Box, gridWidth: number, columns = COLUMNS) {
  const colWidth = (gridWidth - GAP * (columns - 1)) / columns;
  return {
    left: Math.round(box.x * (colWidth + GAP)),
    top: Math.round(box.y * (ROW_HEIGHT + GAP)),
    width: Math.round(box.w * colWidth + (box.w - 1) * GAP),
    height: Math.round(box.h * ROW_HEIGHT + (box.h - 1) * GAP),
  };
}

export function gridHeight(boxes: Box[]): number {
  const rows = boxes.reduce((max, b) => Math.max(max, b.y + b.h), 0);
  return rows * ROW_HEIGHT + Math.max(rows - 1, 0) * GAP;
}

/** Convert a pixel delta from a drag into whole grid steps. */
export function deltaToGrid(dx: number, dy: number, gridWidth: number, columns = COLUMNS) {
  const colWidth = (gridWidth - GAP * (columns - 1)) / columns;
  return {
    dx: Math.round(dx / (colWidth + GAP)),
    dy: Math.round(dy / (ROW_HEIGHT + GAP)),
  };
}

/**
 * Responsive reflow. Below the desktop breakpoint the dashboard collapses to
 * fewer columns, in reading order, rather than scaling panels down to
 * illegibility.
 */
export function reflow(boxes: Box[], columns: number): Box[] {
  if (columns >= COLUMNS) return boxes;
  const sorted = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
  let y = 0;
  return sorted.map((b) => {
    const w = Math.min(Math.max(b.w, MIN_W), columns);
    const box = { ...b, x: 0, y, w };
    y += b.h;
    return box;
  });
}

export interface SizeHint {
  w: number;
  h: number;
}

/** Place boxes left to right in the given order, wrapping to a new row
 *  whenever the next one would not fit — a shelf packer, not a bin packer.
 *  Reading order in is reading order out, which a bin packer would not
 *  promise. */
function shelfPack(items: Array<{ id: string; w: number; h: number }>, columns: number): Box[] {
  const placed: Box[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;

  for (const item of items) {
    const w = Math.min(Math.max(item.w, 1), columns);
    if (x > 0 && x + w > columns) {
      x = 0;
      y += rowHeight;
      rowHeight = 0;
    }
    placed.push({ id: item.id, x, y, w, h: item.h });
    x += w;
    rowHeight = Math.max(rowHeight, item.h);
  }

  return placed;
}

function packedRows(boxes: Box[]): number {
  return boxes.reduce((max, b) => Math.max(max, b.y + b.h), 0);
}

/**
 * Auto-fit: repack every panel to use the fewest rows, without shrinking any
 * panel past the size its own visualization needs to stay readable.
 *
 * Tries the current sizes first — if they already fit the available rows,
 * nothing shrinks. Only when they don't does it scale width and height down
 * together, in steps, repacking at each step, until it fits or until every
 * panel is at its own floor. At the floor it stops: a dashboard that still
 * doesn't fit gets a little scroll instead of an illegible panel, because
 * "fits the page" was never the brief on its own — "without affecting
 * readability" was the other half of it.
 */
export function autoFit(boxes: Box[], minSize: (id: string) => SizeHint, availableRows: number, columns = COLUMNS): Box[] {
  const ordered = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
  const floor = Math.max(1, Math.floor(availableRows));

  const SCALES = [1, 0.85, 0.7, 0.6, 0.5, 0.4];
  let last: Box[] = ordered;

  for (const scale of SCALES) {
    const items = ordered.map((b) => {
      const min = minSize(b.id);
      return {
        id: b.id,
        w: Math.max(min.w, Math.min(columns, Math.round(b.w * scale))),
        h: Math.max(min.h, Math.round(b.h * scale)),
      };
    });
    const placed = shelfPack(items, columns);
    last = placed;
    if (packedRows(placed) <= floor) return placed;
  }

  // Nothing left to shrink — this is the floor-sized packing, honest about
  // not fitting rather than illegible.
  return last;
}
