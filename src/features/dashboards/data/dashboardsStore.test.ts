/**
 * Dashboard store mutators.
 *
 * The one invariant worth protecting here: nothing that fails `dashboardSchema`
 * ever reaches state or IndexedDB. Before this file, an invalid edit (an
 * emptied title, a resize past the schema's own cap, a too-long duplicate
 * title) persisted anyway — and the *next* `hydrate()` would fail to parse it
 * back and silently replace the whole saved dashboard with the seed, losing
 * every other panel the user had. idb-keyval is mocked so these tests assert
 * on what actually gets written, not just on in-memory state.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const store: Record<string, unknown> = {};
vi.mock("idb-keyval", () => ({
  get: vi.fn((key: string) => Promise.resolve(store[key])),
  set: vi.fn((key: string, value: unknown) => {
    store[key] = value;
    return Promise.resolve();
  }),
}));

const { useDashboard, SCHEMA_VERSION } = await import("./dashboardsStore");
const { dashboardSchema } = await import("../domain/panelSpec");

function freshDashboard() {
  return useDashboard.getState().dashboard;
}

beforeEach(() => {
  for (const key of Object.keys(store)) delete store[key];
  useDashboard.getState().resetToSeed();
});

describe("invalid edits are rejected, not persisted", () => {
  it("updatePanel: clearing a title does not corrupt state or storage", async () => {
    const before = freshDashboard();
    const target = before.panels[0]!;

    useDashboard.getState().updatePanel(target.id, { title: "" });

    // Nothing changed in memory...
    expect(freshDashboard()).toEqual(before);
    // ...and nothing invalid reached storage either.
    await vi.waitFor(() => {
      const persisted = store["byteprism.dashboard"] as { version: number; dashboard: unknown } | undefined;
      expect(persisted).toBeDefined();
      expect(dashboardSchema.safeParse(persisted!.dashboard).success).toBe(true);
    });
  });

  it("updatePanel: a title over 80 characters is rejected the same way", () => {
    const before = freshDashboard();
    const target = before.panels[0]!;
    useDashboard.getState().updatePanel(target.id, { title: "x".repeat(81) });
    expect(freshDashboard()).toEqual(before);
  });

  it("setLayouts: a height past the schema's own cap (16) is rejected", () => {
    const before = freshDashboard();
    const target = before.panels[0]!;
    useDashboard.getState().setLayouts([{ id: target.id, x: target.layout.x, y: target.layout.y, w: target.layout.w, h: 17 }]);
    expect(freshDashboard()).toEqual(before);
  });

  it("a rejected edit really would have broken hydrate() if it had been persisted", async () => {
    // This is the mechanism, spelled out: confirm the *invalid* dashboard
    // this test tried to commit would indeed fail dashboardSchema, so the
    // guard above is protecting against a real, not hypothetical, failure.
    const before = freshDashboard();
    const invalid = { ...before, panels: before.panels.map((p, i) => (i === 0 ? { ...p, title: "" } : p)) };
    expect(dashboardSchema.safeParse(invalid).success).toBe(false);
  });

  it("duplicatePanel: a near-the-limit title is clamped, not silently dropped", () => {
    const before = freshDashboard();
    const target = before.panels[0]!;
    useDashboard.getState().updatePanel(target.id, { title: "x".repeat(75) });
    useDashboard.getState().duplicatePanel(target.id);

    const after = freshDashboard();
    expect(after.panels.length).toBe(before.panels.length + 1);
    const copy = after.panels.at(-1)!;
    expect(copy.title.length).toBeLessThanOrEqual(80);
    expect(copy.title.endsWith(" (copy)")).toBe(true);
    expect(dashboardSchema.safeParse(after).success).toBe(true);
  });
});

describe("hydrate", () => {
  it("migrates a stored v1 dashboard and re-persists it at the current version", async () => {
    const v1 = {
      id: "default",
      name: "Fleet overview",
      panels: [
        {
          id: "p1",
          title: "Pack temperature",
          viz: "timeseries",
          query: { stream: "battery", fields: ["cell_temp_max_c"], scope: "inherit", aggregation: "max", groupBy: null },
          options: { thresholds: [55, 62], decimals: 1 },
          layout: { x: 0, y: 0, w: 6, h: 7 },
          meta: { createdBy: "seed", prompt: null, createdAt: 1 },
        },
      ],
    };
    store["byteprism.dashboard"] = { version: 1, dashboard: v1 };

    await useDashboard.getState().hydrate();

    const state = useDashboard.getState();
    expect(state.hydrated).toBe(true);
    expect(state.dashboard.panels[0]!.query.field).toBe("cell_temp_max_c");
    expect(state.dashboard.panels[0]!.options.thresholds[0]).toEqual({ value: 55, level: "warn" });

    const persisted = store["byteprism.dashboard"] as { version: number };
    expect(persisted.version).toBe(SCHEMA_VERSION);
  });

  it("falls back to the seed, without throwing, when the stored copy fails validation", async () => {
    store["byteprism.dashboard"] = { version: SCHEMA_VERSION, dashboard: { nonsense: true } };

    await expect(useDashboard.getState().hydrate()).resolves.toBeUndefined();

    const state = useDashboard.getState();
    expect(state.hydrated).toBe(true);
    expect(dashboardSchema.safeParse(state.dashboard).success).toBe(true);
  });

  it("falls back to the seed when idb-keyval itself throws", async () => {
    const idb = await import("idb-keyval");
    vi.mocked(idb.get).mockRejectedValueOnce(new Error("IndexedDB disabled"));

    await expect(useDashboard.getState().hydrate()).resolves.toBeUndefined();
    expect(useDashboard.getState().hydrated).toBe(true);
  });
});
