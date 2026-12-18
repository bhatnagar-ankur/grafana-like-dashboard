/**
 * PanelSpec — the single contract.
 *
 * The panel editor writes this, IndexedDB stores this, the query layer reads
 * this, and the model returns this. One schema means the four cannot drift,
 * and it means an AI response is validated structurally rather than trusted.
 */

import { z } from "zod";
import { getField, getStream, STREAMS } from "../../../shared/catalog/streams";

export const VIZ_TYPES = ["timeseries", "stat", "bar", "table", "stateTimeline", "gauge", "histogram"] as const;
export type VizType = (typeof VIZ_TYPES)[number];

export const VIZ_LABELS: Record<VizType, string> = {
  timeseries: "Line chart",
  stat: "Single stat",
  bar: "Bar chart",
  table: "Table",
  stateTimeline: "State timeline",
  gauge: "Gauge",
  histogram: "Histogram",
};

/** Which visualizations read per-device snapshot rows rather than a time series. */
export const SNAPSHOT_VIZ: readonly VizType[] = ["table", "histogram"];

/**
 * The smallest a panel of this kind can go before it stops being readable —
 * not gridEngine's generic MIN_W/MIN_H (2x3), which is sized to let a drag
 * land anywhere, not to keep a chart legible. Auto-fit shrinks down to this
 * floor and no further.
 */
export const READABLE_MIN: Record<VizType, { w: number; h: number }> = {
  timeseries: { w: 4, h: 6 },
  stat: { w: 3, h: 5 },
  bar: { w: 4, h: 5 },
  table: { w: 5, h: 6 },
  stateTimeline: { w: 4, h: 4 },
  gauge: { w: 3, h: 6 },
  histogram: { w: 4, h: 6 },
};

export function readableMin(viz: VizType): { w: number; h: number } {
  return READABLE_MIN[viz];
}

export const thresholdSchema = z.object({
  value: z.number(),
  level: z.enum(["warn", "crit"]),
});

export const panelLayoutSchema = z.object({
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0),
  w: z.number().int().min(2).max(12),
  h: z.number().int().min(2).max(16),
});

export const panelSpecSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(80),
  viz: z.enum(VIZ_TYPES),

  query: z.object({
    stream: z.string().min(1),
    field: z.string().min(1),
    scope: z.enum(["inherit", "fleet", "device"]).default("inherit"),
    groupBy: z.enum(["fleet", "region", "model", "firmware", "device"]).nullish(),
    aggregation: z.enum(["avg", "min", "max", "sum", "count", "last", "p95"]).default("avg"),
  }),

  options: z.object({
    unit: z.string().nullish(),
    decimals: z.number().int().min(0).max(4).default(1),
    thresholds: z.array(thresholdSchema).default([]),
    /** Inherit the catalog's thresholds when the panel defines none. */
    useCatalogThresholds: z.boolean().default(true),
  }),

  layout: panelLayoutSchema,

  meta: z.object({
    createdBy: z.enum(["user", "ai", "seed"]),
    prompt: z.string().nullish(),
    createdAt: z.number(),
  }),
});

export type PanelSpec = z.infer<typeof panelSpecSchema>;
export type PanelThreshold = z.infer<typeof thresholdSchema>;

export const dashboardSchema = z.object({
  id: z.string(),
  name: z.string(),
  panels: z.array(panelSpecSchema),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

let counter = 0;
export function newPanelId(): string {
  counter += 1;
  return `p${Date.now().toString(36)}${counter.toString(36)}`;
}

/** Thresholds actually drawn: the panel's own, or the catalog's if it defers. */
export function effectiveThresholds(spec: PanelSpec): PanelThreshold[] {
  if (spec.options.thresholds.length > 0) return spec.options.thresholds;
  if (!spec.options.useCatalogThresholds) return [];
  const field = getField(spec.query.stream, spec.query.field);
  const out: PanelThreshold[] = [];
  if (field?.warnAbove !== undefined) out.push({ value: field.warnAbove, level: "warn" });
  if (field?.critAbove !== undefined) out.push({ value: field.critAbove, level: "crit" });
  return out;
}

export function unitFor(spec: PanelSpec): string | undefined {
  return spec.options.unit ?? getField(spec.query.stream, spec.query.field)?.unit;
}

/** A spec with everything defaulted — what the editor and the AI layer build on. */
export function makePanel(partial: {
  title: string;
  viz: VizType;
  stream: string;
  field: string;
  aggregation?: PanelSpec["query"]["aggregation"];
  groupBy?: PanelSpec["query"]["groupBy"];
  layout?: Partial<PanelSpec["layout"]>;
  createdBy?: PanelSpec["meta"]["createdBy"];
  prompt?: string;
}): PanelSpec {
  return panelSpecSchema.parse({
    id: newPanelId(),
    title: partial.title,
    viz: partial.viz,
    query: {
      stream: partial.stream,
      field: partial.field,
      scope: "inherit",
      groupBy: partial.groupBy ?? null,
      aggregation: partial.aggregation ?? "avg",
    },
    options: { thresholds: [], useCatalogThresholds: true, decimals: 1 },
    layout: { x: 0, y: 0, w: 6, h: 7, ...partial.layout },
    meta: {
      createdBy: partial.createdBy ?? "user",
      prompt: partial.prompt ?? null,
      createdAt: Date.now(),
    },
  });
}

/** Does this stream/field pair exist? Used before accepting any model output. */
export function fieldExists(stream: string, field: string): boolean {
  return Boolean(getStream(stream) && getField(stream, field));
}

export interface CatalogEntry {
  stream: string;
  field: string;
  label: string;
  unit?: string;
  kind: string;
}

/** Flat catalog, handed to the model as its entire vocabulary. */
export function catalogEntries(): CatalogEntry[] {
  return STREAMS.flatMap((s) =>
    s.fields.map((f) => ({
      stream: s.name,
      field: f.key,
      label: f.label,
      unit: f.unit,
      kind: f.kind,
    })),
  );
}
