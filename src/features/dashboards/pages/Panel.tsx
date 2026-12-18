/**
 * Panel — one PanelSpec, rendered.
 *
 * Builds the query from the spec plus the current scope, picks the right body,
 * and offers the narration. Every visualization goes through the same shell,
 * so the six states and the freshness badge are implemented once.
 */

import { useMemo, useState, type ReactNode } from "react";
import { PanelShell } from "./PanelShell";
import { UplotChart } from "../../../shared/charts/UplotChart";
import { BarBody, GaugeBody, HistogramBody, StateTimelineBody, StatBody, TableBody } from "./bodies";
import { useQuery } from "../../../shared/query/useQuery";
import type { QueryRequest } from "../../../shared/query/types";
import { getField } from "../../../shared/catalog/streams";
import { effectiveThresholds, SNAPSHOT_VIZ, unitFor, type PanelSpec } from "../domain/panelSpec";
import { RANGES, resolveRange } from "../../../shared/time";
import { useScope } from "../../scope/data/scopeStore";
import { useUi } from "../../../app/uiStore";
import { computeStats } from "../../ai/domain/stats";
import { narrate, narrateLocally } from "../../ai/domain/narrate";

interface PanelProps {
  spec: PanelSpec;
  /** Panels inside the grid get their height from the grid, not from the spec. */
  fill?: boolean;
  /** Drag handle and panel menu, supplied by the grid. */
  actions?: ReactNode;
}

export function Panel({ spec, fill = false, actions }: PanelProps) {
  const fleetId = useScope((s) => s.fleetId);
  const deviceId = useScope((s) => s.deviceId);
  const region = useScope((s) => s.region);
  const range = useScope((s) => s.range);
  const tick = useScope((s) => s.tick);
  const setRange = useScope((s) => s.setRange);
  const setRegion = useScope((s) => s.setRegion);
  const setDevice = useScope((s) => s.setDevice);
  const theme = useUi((s) => s.theme);
  const forcedFault = useUi((s) => s.forcedFault);

  const [summary, setSummary] = useState<{ text: string; source: "model" | "computed" } | null>(null);
  const [summarising, setSummarising] = useState(false);

  const fieldSpec = getField(spec.query.stream, spec.query.field);
  const unit = unitFor(spec);
  const thresholds = useMemo(() => effectiveThresholds(spec), [spec]);
  const snapshot = SNAPSHOT_VIZ.includes(spec.viz);

  // A panel pinned to a scope ignores the bar; "inherit" follows it. This is
  // what lets one dashboard definition be read at two levels.
  const effectiveDevice = spec.query.scope === "fleet" ? undefined : (deviceId ?? undefined);

  const request = useMemo<QueryRequest>(() => {
    const { from, to } = resolveRange(range, Date.now());
    return {
      mode: snapshot ? "snapshot" : "timeseries",
      stream: spec.query.stream,
      fields: [spec.query.field],
      fleetId,
      deviceId: effectiveDevice,
      region: region ?? undefined,
      from,
      to,
      aggregation: effectiveDevice ? undefined : spec.query.aggregation,
      groupBy: effectiveDevice ? undefined : (spec.query.groupBy ?? undefined),
      maxPoints: spec.viz === "stat" || spec.viz === "gauge" ? 90 : 360,
      seriesLimit: snapshot ? 200 : 6,
    };
  }, [
    snapshot,
    spec.query.stream,
    spec.query.field,
    spec.query.aggregation,
    spec.query.groupBy,
    fleetId,
    effectiveDevice,
    region,
    range,
    spec.viz,
    tick,
    forcedFault,
  ]);

  const { result, refreshing } = useQuery(request, [request]);

  const widen = () => {
    const i = RANGES.findIndex((r) => r.key === range);
    const next = RANGES[Math.min(i + 1, RANGES.length - 1)];
    if (next) setRange(next.key);
  };

  const explain = async () => {
    if (result.status !== "ok") return;
    setSummarising(true);
    const stats = computeStats(result.series, result.rows, result.freshness, thresholds);
    const fallback = narrateLocally(stats, spec.title, unit, spec.options.decimals);
    const out = await narrate({ title: spec.title, unit: unit ?? undefined, stats, fallback });
    setSummary(out);
    setSummarising(false);
  };

  const subtitle = effectiveDevice
    ? `${spec.query.stream}.${spec.query.field} · ${effectiveDevice}`
    : `${spec.query.stream}.${spec.query.field} · ${spec.query.aggregation}${spec.query.groupBy ? ` by ${spec.query.groupBy}` : ""}`;

  return (
    <PanelShell
      title={spec.title}
      subtitle={subtitle}
      result={result}
      refreshing={refreshing}
      fill={fill}
      actions={actions}
      onWidenRange={widen}
      onClearFilters={() => setRegion(null)}
      onExplain={explain}
      explaining={summarising}
      summary={summary}
      onDismissSummary={() => setSummary(null)}
    >
      {({ series, rows }) => {
        switch (spec.viz) {
          case "stat":
            return <StatBody series={series} unit={unit} decimals={spec.options.decimals} thresholds={thresholds} />;
          case "gauge":
            return (
              <GaugeBody
                series={series}
                unit={unit}
                decimals={spec.options.decimals}
                thresholds={thresholds}
                min={fieldSpec?.min ?? 0}
                max={fieldSpec?.max ?? 100}
              />
            );
          case "bar":
            return <BarBody series={series} unit={unit} decimals={spec.options.decimals} thresholds={thresholds} />;
          case "table":
            return (
              <TableBody
                rows={rows}
                unit={unit}
                decimals={spec.options.decimals}
                thresholds={thresholds}
                onPickDevice={setDevice}
              />
            );
          case "histogram":
            return <HistogramBody rows={rows} unit={unit} decimals={spec.options.decimals} />;
          case "stateTimeline":
            return <StateTimelineBody series={series} stream={spec.query.stream} field={spec.query.field} />;
          case "timeseries":
          default:
            return (
              <>
                <UplotChart
                  series={series}
                  fill={fill}
                  unit={unit}
                  thresholds={thresholds}
                  themeKey={theme}
                  outliers={computeStats(series, rows, result.status === "ok" ? result.freshness : ({} as never), thresholds).outliers}
                />
                {series.length > 1 && (
                  <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                    {series.map((s, i) => (
                      <li key={s.key} className="flex items-center gap-1.5 text-[12px] text-muted">
                        <span
                          aria-hidden="true"
                          className="inline-block h-0.5 w-3 rounded-full"
                          style={
                            s.stale
                              ? {
                                  // Matches the chart's own dash pattern for this
                                  // series, so the legend swatch isn't the one
                                  // place staleness is colour-only.
                                  backgroundImage:
                                    "repeating-linear-gradient(90deg, var(--color-stale) 0 3px, transparent 3px 5px)",
                                }
                              : { background: `var(--color-series-${(i % 4) + 1})` }
                          }
                        />
                        {s.label}
                        {s.stale && " (stale)"}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            );
        }
      }}
    </PanelShell>
  );
}
