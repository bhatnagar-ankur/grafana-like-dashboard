/**
 * Dashboard store.
 *
 * Panels live here and are persisted to IndexedDB with an explicit schema
 * version and a migration function. localStorage would have been one line, but
 * it has a 5MB ceiling and no migration story — and a dashboard tool whose
 * saved layouts break on the next release is worse than one that never saved.
 *
 * Telemetry is never persisted; only the panel definitions are.
 */

import { create } from "zustand";
import { get as idbGet, set as idbSet } from "idb-keyval";
import { dashboardSchema, makePanel, newPanelId, type Dashboard, type PanelSpec } from "../domain/panelSpec";
import { compact, findSlot, type Box } from "../domain/gridEngine";

const STORE_KEY = "byteprism.dashboard";
export const SCHEMA_VERSION = 3;

interface Persisted {
  version: number;
  dashboard: unknown;
}

/**
 * Migrations run oldest-first. Each step moves one version forward, so a
 * dashboard saved by any released build still opens.
 */
export function migrate(from: number, data: unknown): unknown {
  let current = data;

  if (from < 2) {
    // v1 stored thresholds as a bare number array.
    const d = current as { panels?: Array<Record<string, unknown>> };
    for (const panel of d.panels ?? []) {
      const options = panel.options as Record<string, unknown> | undefined;
      if (options && Array.isArray(options.thresholds) && typeof options.thresholds[0] === "number") {
        options.thresholds = (options.thresholds as number[]).map((value) => ({ value, level: "warn" }));
      }
    }
  }

  if (from < 3) {
    // v2 allowed query.fields: string[]; v3 is a single field per panel.
    const d = current as { panels?: Array<Record<string, unknown>> };
    for (const panel of d.panels ?? []) {
      const query = panel.query as Record<string, unknown> | undefined;
      if (query && Array.isArray(query.fields)) {
        query.field = query.fields[0] ?? "";
        delete query.fields;
      }
      if (query && query.useCatalogThresholds === undefined) {
        const options = (panel.options ?? {}) as Record<string, unknown>;
        if (options.useCatalogThresholds === undefined) options.useCatalogThresholds = true;
        panel.options = options;
      }
    }
  }

  return current;
}

function seedDashboard(): Dashboard {
  const panels: PanelSpec[] = [
    makePanel({
      title: "Pack temperature · max cell",
      viz: "timeseries",
      stream: "battery",
      field: "cell_temp_max_c",
      aggregation: "max",
      layout: { x: 0, y: 0, w: 6, h: 7 },
      createdBy: "seed",
    }),
    makePanel({
      title: "Fleet SOC",
      viz: "stat",
      stream: "battery",
      field: "soc_pct",
      aggregation: "avg",
      layout: { x: 6, y: 0, w: 3, h: 6 },
      createdBy: "seed",
    }),
    makePanel({
      title: "Cell temperature",
      viz: "gauge",
      stream: "battery",
      field: "cell_temp_max_c",
      aggregation: "max",
      layout: { x: 9, y: 0, w: 3, h: 6 },
      createdBy: "seed",
    }),
    makePanel({
      title: "Motor temperature by model",
      viz: "bar",
      stream: "motor",
      field: "motor_temp_c",
      aggregation: "avg",
      groupBy: "model",
      layout: { x: 6, y: 6, w: 6, h: 6 },
      createdBy: "seed",
    }),
    makePanel({
      title: "Vehicle mode",
      viz: "stateTimeline",
      stream: "vehicle",
      field: "mode",
      aggregation: "last",
      layout: { x: 0, y: 7, w: 6, h: 5 },
      createdBy: "seed",
    }),
    makePanel({
      title: "Devices by last reading",
      viz: "table",
      stream: "battery",
      field: "soc_pct",
      aggregation: "last",
      layout: { x: 0, y: 12, w: 7, h: 8 },
      createdBy: "seed",
    }),
    makePanel({
      title: "SOC distribution",
      viz: "histogram",
      stream: "battery",
      field: "soc_pct",
      aggregation: "last",
      layout: { x: 7, y: 12, w: 5, h: 8 },
      createdBy: "seed",
    }),
  ];

  return { id: "default", name: "Fleet overview", panels };
}

interface DashboardState {
  dashboard: Dashboard;
  hydrated: boolean;
  editingPanelId: string | null;

  hydrate: () => Promise<void>;
  addPanel: (spec: PanelSpec) => void;
  updatePanel: (id: string, patch: Partial<PanelSpec>) => void;
  removePanel: (id: string) => void;
  duplicatePanel: (id: string) => void;
  setLayouts: (boxes: Box[]) => void;
  setEditing: (id: string | null) => void;
  resetToSeed: () => void;
  loadStressDashboard: () => void;
}

function persist(dashboard: Dashboard): void {
  const payload: Persisted = { version: SCHEMA_VERSION, dashboard };
  void idbSet(STORE_KEY, payload).catch(() => {
    // Persistence is best-effort. A private window with IndexedDB disabled
    // should still be able to use the dashboard for the session.
  });
}

export const useDashboard = create<DashboardState>((set, get) => {
  /**
   * The single write path every mutator funnels through. A dashboard that
   * fails `dashboardSchema` must never reach state or storage: if it did, the
   * *next* `hydrate()` would fail to parse it back and replace the whole
   * saved dashboard with the seed — one bad edit (an emptied title, a resize
   * past the schema's own height cap) would silently destroy every other
   * panel the user has. Rejected edits are a no-op rather than a crash;
   * giving the editor a visible "this can't be saved" message is a follow-up
   * (see docs/playbooks/qa.md's G5), not something this guard does on its own.
   */
  function commit(next: Dashboard, extra?: Partial<Pick<DashboardState, "editingPanelId">>): void {
    const parsed = dashboardSchema.safeParse(next);
    if (!parsed.success) {
      console.warn("Rejected a dashboard edit that would not validate; nothing was changed or saved.", parsed.error.issues);
      return;
    }
    set({ dashboard: parsed.data, ...extra });
    persist(parsed.data);
  }

  return {
    dashboard: seedDashboard(),
    hydrated: false,
    editingPanelId: null,

    hydrate: async () => {
      try {
        const stored = (await idbGet(STORE_KEY)) as Persisted | undefined;
        if (stored) {
          const migrated = stored.version < SCHEMA_VERSION ? migrate(stored.version, stored.dashboard) : stored.dashboard;
          const parsed = dashboardSchema.safeParse(migrated);
          if (parsed.success) {
            set({ dashboard: parsed.data, hydrated: true });
            if (stored.version < SCHEMA_VERSION) persist(parsed.data);
            return;
          }
          // A stored dashboard that no longer validates is not silently dropped
          // on the floor — it is replaced by the seed and the user is told.
          console.warn("Stored dashboard failed validation; falling back to the seed.", parsed.error.issues);
        }
      } catch {
        // Ignore and fall through to the seed.
      }
      set({ hydrated: true });
    },

    addPanel: (spec) => {
      const { dashboard } = get();
      const boxes: Box[] = dashboard.panels.map((p) => ({ id: p.id, ...p.layout }));
      const slot = findSlot(boxes, spec.layout.w, spec.layout.h);
      const placed: PanelSpec = { ...spec, layout: { ...spec.layout, ...slot } };
      commit({ ...dashboard, panels: [...dashboard.panels, placed] });
    },

    updatePanel: (id, patch) => {
      const { dashboard } = get();
      commit({
        ...dashboard,
        panels: dashboard.panels.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p)),
      });
    },

    removePanel: (id) => {
      const { dashboard } = get();
      const remaining = dashboard.panels.filter((p) => p.id !== id);
      const boxes = compact(remaining.map((p) => ({ id: p.id, ...p.layout })));
      commit(
        {
          ...dashboard,
          panels: remaining.map((p) => {
            const box = boxes.find((b) => b.id === p.id);
            return box ? { ...p, layout: { x: box.x, y: box.y, w: box.w, h: box.h } } : p;
          }),
        },
        { editingPanelId: null },
      );
    },

    duplicatePanel: (id) => {
      const { dashboard, addPanel } = get();
      const source = dashboard.panels.find((p) => p.id === id);
      if (!source) return;
      // Clamp rather than rely on commit()'s rejection: a title near the
      // schema's 80-character cap should still produce a visible duplicate, not
      // a click that silently does nothing.
      const suffix = " (copy)";
      const title =
        source.title.length + suffix.length > 80 ? `${source.title.slice(0, 80 - suffix.length)}${suffix}` : `${source.title}${suffix}`;
      addPanel({ ...source, id: newPanelId(), title });
    },

    setLayouts: (boxes) => {
      const { dashboard } = get();
      commit({
        ...dashboard,
        panels: dashboard.panels.map((p) => {
          const box = boxes.find((b) => b.id === p.id);
          return box ? { ...p, layout: { x: box.x, y: box.y, w: box.w, h: box.h } } : p;
        }),
      });
    },

    setEditing: (id) => set({ editingPanelId: id }),

    resetToSeed: () => {
      commit(seedDashboard(), { editingPanelId: null });
    },

    /** 24 panels, for measuring the performance budget rather than asserting it. */
    loadStressDashboard: () => {
      const fields: Array<[string, string, PanelSpec["viz"]]> = [
        ["battery", "cell_temp_max_c", "timeseries"],
        ["battery", "soc_pct", "timeseries"],
        ["battery", "pack_voltage_v", "timeseries"],
        ["motor", "motor_temp_c", "timeseries"],
        ["motor", "rpm", "timeseries"],
        ["vehicle", "speed_kmph", "timeseries"],
        ["battery", "soh_pct", "stat"],
        ["battery", "pack_current_a", "gauge"],
      ];
      const panels: PanelSpec[] = [];
      for (let i = 0; i < 24; i++) {
        const [stream, field, viz] = fields[i % fields.length]!;
        panels.push(
          makePanel({
            title: `${field} #${i + 1}`,
            viz,
            stream,
            field,
            aggregation: "avg",
            layout: { x: (i % 4) * 3, y: Math.floor(i / 4) * 5, w: 3, h: 5 },
            createdBy: "seed",
          }),
        );
      }
      const next: Dashboard = { id: "stress", name: "24-panel stress test", panels };
      commit(next, { editingPanelId: null });
    },
  };
});
