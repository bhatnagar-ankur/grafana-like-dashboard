import { describe, expect, it } from "vitest";
import { autoFit, clamp, compact, findSlot, MAX_H, moveBy, overlaps, reflow, resizeBy, resolve, type Box } from "./gridEngine";

const box = (id: string, x: number, y: number, w = 3, h = 3): Box => ({ id, x, y, w, h });
const rows = (boxes: Box[]) => boxes.reduce((max, b) => Math.max(max, b.y + b.h), 0);

describe("overlaps", () => {
  it("is false for a box against itself", () => {
    expect(overlaps(box("a", 0, 0), box("a", 0, 0))).toBe(false);
  });

  it("is false for boxes that merely touch", () => {
    expect(overlaps(box("a", 0, 0, 3, 3), box("b", 3, 0, 3, 3))).toBe(false);
    expect(overlaps(box("a", 0, 0, 3, 3), box("b", 0, 3, 3, 3))).toBe(false);
  });

  it("is true for partial overlap", () => {
    expect(overlaps(box("a", 0, 0, 3, 3), box("b", 2, 2, 3, 3))).toBe(true);
  });
});

describe("resolve", () => {
  it("pushes a displaced box below the moved one", () => {
    const boxes = [box("a", 0, 0, 6, 4), box("b", 0, 4, 6, 4)];
    const moved = boxes.map((b) => (b.id === "a" ? { ...b, y: 2 } : b));
    const out = resolve(moved, "a");
    expect(out.find((b) => b.id === "b")!.y).toBe(6);
  });

  it("cascades through a stack without looping forever", () => {
    const boxes = [box("a", 0, 0, 12, 2), box("b", 0, 2, 12, 2), box("c", 0, 4, 12, 2)];
    const moved = boxes.map((b) => (b.id === "a" ? { ...b, y: 1 } : b));
    const out = resolve(moved, "a");
    expect(out.find((b) => b.id === "b")!.y).toBe(3);
    expect(out.find((b) => b.id === "c")!.y).toBe(5);
  });
});

describe("compact", () => {
  it("pulls boxes up into empty rows", () => {
    const out = compact([box("a", 0, 5, 6, 3), box("b", 6, 9, 6, 3)]);
    expect(out.find((b) => b.id === "a")!.y).toBe(0);
    expect(out.find((b) => b.id === "b")!.y).toBe(0);
  });

  it("does not pull a box through one above it", () => {
    const out = compact([box("a", 0, 0, 6, 3), box("b", 0, 7, 6, 3)]);
    expect(out.find((b) => b.id === "b")!.y).toBe(3);
  });
});

describe("findSlot", () => {
  it("finds the first free column on an occupied row", () => {
    expect(findSlot([box("a", 0, 0, 6, 4)], 6, 4)).toEqual({ x: 6, y: 0 });
  });

  it("drops to the next row when the first is full", () => {
    expect(findSlot([box("a", 0, 0, 12, 4)], 6, 4)).toEqual({ x: 0, y: 4 });
  });
});

describe("moveBy", () => {
  it("clamps to the grid rather than letting a panel leave it", () => {
    const out = moveBy([box("a", 0, 0, 4, 3)], "a", -5, -5);
    expect(out[0]).toMatchObject({ x: 0, y: 0 });
  });

  it("keeps a panel inside the right edge", () => {
    const out = moveBy([box("a", 8, 0, 4, 3)], "a", 5, 0);
    expect(out[0]!.x).toBe(8);
  });
});

describe("resizeBy", () => {
  it("enforces the minimum size", () => {
    const out = resizeBy([box("a", 0, 0, 3, 3)], "a", -10, -10);
    expect(out[0]!.w).toBeGreaterThanOrEqual(2);
    expect(out[0]!.h).toBeGreaterThanOrEqual(3);
  });

  it("never grows past panelLayoutSchema's own height cap", () => {
    // A persisted layout with h > 16 fails dashboardSchema outright — this
    // must stop at the cap, not just get rejected later at the store layer.
    const out = resizeBy([box("a", 0, 0, 3, 3)], "a", 0, 50);
    expect(out[0]!.h).toBe(MAX_H);
  });
});

describe("clamp", () => {
  it("caps height at MAX_H in both directions", () => {
    expect(clamp(box("a", 0, 0, 3, 999)).h).toBe(MAX_H);
    expect(clamp(box("a", 0, 0, 3, -999)).h).toBeGreaterThanOrEqual(3);
  });
});

describe("reflow", () => {
  it("stacks panels in reading order on a narrow grid", () => {
    const out = reflow([box("a", 6, 0, 6, 3), box("b", 0, 0, 6, 3), box("c", 0, 3, 12, 4)], 4);
    expect(out.map((b) => b.id)).toEqual(["b", "a", "c"]);
    expect(out.every((b) => b.x === 0)).toBe(true);
    expect(out.every((b) => b.w <= 4)).toBe(true);
  });
});

describe("autoFit", () => {
  const noMin = () => ({ w: 2, h: 3 });

  it("leaves sizes untouched when the current layout already fits", () => {
    const boxes = [box("a", 0, 0, 6, 4), box("b", 6, 0, 6, 4)];
    const out = autoFit(boxes, noMin, 10);
    expect(out.find((b) => b.id === "a")).toMatchObject({ w: 6, h: 4 });
    expect(out.find((b) => b.id === "b")).toMatchObject({ w: 6, h: 4 });
    expect(rows(out)).toBeLessThanOrEqual(10);
  });

  it("shrinks panels to fit a shorter viewport", () => {
    // Three panels stacked at full width and height 10 each (30 rows) into a
    // budget of 12 rows — must shrink, and must end up within budget.
    const boxes = [box("a", 0, 0, 12, 10), box("b", 0, 10, 12, 10), box("c", 0, 20, 12, 10)];
    const out = autoFit(boxes, noMin, 12);
    expect(rows(out)).toBeLessThanOrEqual(12);
    // Still three distinct panels, none dropped.
    expect(out.map((b) => b.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("never shrinks a panel below its own readable minimum", () => {
    const boxes = [box("a", 0, 0, 12, 20)];
    const tallMin = () => ({ w: 5, h: 18 });
    // Budget far too small for even the floor size — it should still refuse
    // to go under 18 rows tall rather than produce an illegible panel.
    const out = autoFit(boxes, tallMin, 3);
    expect(out[0]!.h).toBeGreaterThanOrEqual(18);
    expect(out[0]!.w).toBeGreaterThanOrEqual(5);
  });

  it("packs panels left to right before wrapping, preserving reading order", () => {
    const boxes = [box("a", 0, 0, 4, 4), box("b", 4, 0, 4, 4), box("c", 8, 0, 4, 4)];
    const out = autoFit(boxes, noMin, 4, 12);
    // All three fit on one row (4+4+4=12) at their current size.
    expect(out.map((b) => b.id)).toEqual(["a", "b", "c"]);
    expect(out.find((b) => b.id === "a")).toMatchObject({ x: 0, y: 0 });
    expect(out.find((b) => b.id === "b")).toMatchObject({ x: 4, y: 0 });
    expect(out.find((b) => b.id === "c")).toMatchObject({ x: 8, y: 0 });
  });

  it("produces a layout with no overlaps", () => {
    const boxes = [
      box("a", 0, 0, 6, 7),
      box("b", 6, 0, 3, 6),
      box("c", 9, 0, 3, 6),
      box("d", 6, 6, 6, 6),
      box("e", 0, 7, 6, 5),
    ];
    const out = autoFit(boxes, noMin, 14);
    for (const a of out) {
      for (const b of out) {
        if (a.id !== b.id) expect(overlaps(a, b)).toBe(false);
      }
    }
  });
});
