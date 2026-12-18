import { describe, expect, it } from "vitest";
import { migrate } from "./dashboardsStore";
import { dashboardSchema } from "../domain/panelSpec";

/**
 * A dashboard saved by any released build must still open. These fixtures are
 * the shapes earlier versions actually wrote.
 */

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

describe("migrate", () => {
  it("turns v1 numeric thresholds into levelled ones", () => {
    const out = migrate(1, structuredClone(v1)) as typeof v1;
    const thresholds = out.panels[0]!.options.thresholds as unknown as Array<{ value: number; level: string }>;
    expect(thresholds[0]).toEqual({ value: 55, level: "warn" });
  });

  it("collapses v2 query.fields into a single field", () => {
    const out = migrate(1, structuredClone(v1)) as { panels: Array<{ query: Record<string, unknown> }> };
    expect(out.panels[0]!.query.field).toBe("cell_temp_max_c");
    expect(out.panels[0]!.query.fields).toBeUndefined();
  });

  it("produces something the current schema accepts", () => {
    const out = migrate(1, structuredClone(v1));
    const parsed = dashboardSchema.safeParse(out);
    expect(parsed.success).toBe(true);
  });

  it("leaves a current-version dashboard alone", () => {
    const current = migrate(3, structuredClone(v1));
    expect(current).toEqual(v1);
  });
});
