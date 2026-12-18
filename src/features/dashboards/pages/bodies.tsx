/**
 * Panel bodies.
 *
 * Everything except the line chart is hand-rolled SVG: at these point counts
 * SVG costs nothing and gives complete control over the visual language, which
 * a charting library would fight. They all receive data that the shell has
 * already proved is present, so none of them handles loading or error.
 */

import type { Series, SnapshotRow } from "../../../shared/query/types";
import type { PanelThreshold } from "../domain/panelSpec";
import { ago, formatValue } from "../../../shared/time";
import { getField } from "../../../shared/catalog/streams";

function thresholdLevel(value: number, thresholds: PanelThreshold[]): "ok" | "warn" | "crit" {
  let level: "ok" | "warn" | "crit" = "ok";
  for (const t of thresholds) {
    if (value >= t.value) level = t.level === "crit" ? "crit" : level === "crit" ? "crit" : "warn";
  }
  return level;
}

const LEVEL_COLOR: Record<"ok" | "warn" | "crit", string> = {
  ok: "var(--color-ink)",
  warn: "var(--color-warn-ink)",
  crit: "var(--color-crit-ink)",
};

function lastValue(series: Series[]): { value: number; stale: boolean } | null {
  const first = series[0];
  const point = first?.points.at(-1);
  if (!first || !point) return null;
  return { value: point[1], stale: first.stale };
}

/* ------------------------------------------------------------------ stat */

export function StatBody({
  series,
  unit,
  decimals,
  thresholds,
}: {
  series: Series[];
  unit?: string;
  decimals: number;
  thresholds: PanelThreshold[];
}) {
  const latest = lastValue(series);
  if (!latest) return null;

  const points = series[0]!.points;
  const first = points[0]?.[1] ?? latest.value;
  const delta = latest.value - first;
  const level = thresholdLevel(latest.value, thresholds);

  // Sparkline over the same window, so the number has a shape behind it.
  const values = points.map((p) => p[1]);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i / Math.max(points.length - 1, 1)) * 100},${28 - ((p[1] - lo) / span) * 24}`)
    .join(" ");

  return (
    <div className="flex h-full min-h-0 flex-col justify-center overflow-hidden">
      <div
        className="font-mono text-[clamp(26px,5cqw,40px)] leading-none font-medium tabular-nums"
        style={{ color: latest.stale ? "var(--color-stale)" : LEVEL_COLOR[level] }}
      >
        {latest.value.toFixed(decimals)}
        {unit && <span className="ml-1 text-[0.45em] text-muted">{unit}</span>}
      </div>
      <div className="mt-1.5 font-mono text-[12px] text-muted">
        {delta >= 0 ? "+" : ""}
        {delta.toFixed(decimals)} over the window
      </div>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="mt-2 h-7 w-full shrink-0" aria-hidden="true">
        <path d={path} fill="none" stroke={latest.stale ? "var(--color-stale)" : "var(--color-series-1)"} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/* ----------------------------------------------------------------- gauge */

export function GaugeBody({
  series,
  unit,
  decimals,
  thresholds,
  min,
  max,
}: {
  series: Series[];
  unit?: string;
  decimals: number;
  thresholds: PanelThreshold[];
  min: number;
  max: number;
}) {
  const latest = lastValue(series);
  if (!latest) return null;

  const span = max - min || 1;
  const frac = Math.min(Math.max((latest.value - min) / span, 0), 1);
  const level = thresholdLevel(latest.value, thresholds);

  // 240-degree arc, opening downwards.
  const start = Math.PI * 0.9;
  const sweep = Math.PI * 1.2;
  const r = 42;
  const pointOn = (f: number) => {
    const a = start + sweep * f;
    return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] as const;
  };
  const arc = (from: number, to: number) => {
    const [x1, y1] = pointOn(from);
    const [x2, y2] = pointOn(to);
    // large-arc-flag is set by the actual swept angle, not the fraction: the
    // gauge's full sweep is 216°, so a fraction only exceeds 180° past ~0.83.
    const largeArc = (to - from) * sweep > Math.PI ? 1 : 0;
    return `M${x1},${y1} A${r},${r} 0 ${largeArc} 1 ${x2},${y2}`;
  };

  return (
    <div className="flex h-full flex-col items-center justify-center">
      <svg viewBox="0 0 100 70" className="w-full max-w-[180px]" role="img" aria-label={`${latest.value.toFixed(decimals)} ${unit ?? ""}`}>
        <path d={arc(0, 1)} fill="none" stroke="var(--color-grid)" strokeWidth="8" strokeLinecap="round" />
        {thresholds.map((t) => {
          const f = Math.min(Math.max((t.value - min) / span, 0), 1);
          const [x, y] = pointOn(f);
          return (
            <circle
              key={`${t.level}-${t.value}`}
              cx={x}
              cy={y}
              r="2.6"
              fill={t.level === "crit" ? "var(--color-crit)" : "var(--color-warn)"}
            />
          );
        })}
        <path
          d={arc(0, Math.max(frac, 0.001))}
          fill="none"
          stroke={latest.stale ? "var(--color-stale)" : level === "ok" ? "var(--color-series-1)" : level === "warn" ? "var(--color-warn)" : "var(--color-crit)"}
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>
      <div className="-mt-3 font-mono text-[22px] font-medium tabular-nums" style={{ color: LEVEL_COLOR[level] }}>
        {latest.value.toFixed(decimals)}
        {unit && <span className="ml-0.5 text-[12px] text-muted">{unit}</span>}
      </div>
      <div className="mt-0.5 font-mono text-[12px] text-muted">
        {min}–{max}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- bar */

export function BarBody({
  series,
  unit,
  decimals,
  thresholds,
}: {
  series: Series[];
  unit?: string;
  decimals: number;
  thresholds: PanelThreshold[];
}) {
  const bars = series
    .map((s) => ({ key: s.key, label: s.label, value: s.points.at(-1)?.[1] ?? 0, stale: s.stale }))
    .sort((a, b) => b.value - a.value);
  if (bars.length === 0) return null;

  const max = Math.max(...bars.map((b) => b.value), ...thresholds.map((t) => t.value)) * 1.08;

  return (
    <ul className="flex flex-col gap-2.5">
      {bars.map((bar, i) => {
        const level = thresholdLevel(bar.value, thresholds);
        return (
          <li key={bar.key} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-2.5">
            <span className="truncate text-[12px] text-muted">{bar.label}</span>
            <span className="relative h-5 rounded-[3px] bg-grid">
              <span
                className="absolute inset-y-0 left-0 rounded-[3px]"
                style={{
                  width: `${(bar.value / max) * 100}%`,
                  background: bar.stale
                    ? "var(--color-stale)"
                    : level === "ok"
                      ? `var(--color-series-${(i % 4) + 1})`
                      : level === "warn"
                        ? "var(--color-warn)"
                        : "var(--color-crit)",
                }}
              />
              {thresholds.map((t) => (
                <span
                  key={`${t.level}-${t.value}`}
                  aria-hidden="true"
                  className="absolute inset-y-0 w-px"
                  style={{
                    left: `${(t.value / max) * 100}%`,
                    background: t.level === "crit" ? "var(--color-crit)" : "var(--color-warn)",
                  }}
                />
              ))}
            </span>
            <span className="font-mono text-[12px] tabular-nums" style={{ color: LEVEL_COLOR[level] }}>
              {formatValue(bar.value, unit, decimals)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ----------------------------------------------------------------- table */

export function TableBody({
  rows,
  unit,
  decimals,
  thresholds,
  onPickDevice,
}: {
  rows: SnapshotRow[];
  unit?: string;
  decimals: number;
  thresholds: PanelThreshold[];
  onPickDevice: (deviceId: string) => void;
}) {
  // Stale first: the rows that need attention should not be below the fold.
  const sorted = [...rows].sort((a, b) => Number(b.stale) - Number(a.stale) || a.lastAt - b.lastAt).slice(0, 60);

  return (
    <div className="-mx-1 overflow-auto">
      <table className="w-full border-collapse text-[12px]">
        <caption className="sr-only">Devices with their latest reading and age</caption>
        <thead>
          <tr className="text-left text-[12px] text-muted">
            <th scope="col" className="px-1 pb-1.5 font-medium">Device</th>
            <th scope="col" className="px-1 pb-1.5 font-medium">Model</th>
            <th scope="col" className="px-1 pb-1.5 text-right font-medium">Value</th>
            <th scope="col" className="px-1 pb-1.5 text-right font-medium">Last reading</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const level = thresholdLevel(row.value, thresholds);
            return (
              <tr key={row.deviceId} className="border-t border-grid">
                <td className="px-1 py-1.5">
                  <button
                    type="button"
                    onClick={() => onPickDevice(row.deviceId)}
                    className="font-mono text-[12px] text-accent underline-offset-2 hover:underline"
                    title="Open this device in device scope"
                  >
                    {row.deviceId}
                  </button>
                </td>
                <td className="px-1 py-1.5 text-muted">{row.model}</td>
                <td
                  className="px-1 py-1.5 text-right font-mono tabular-nums"
                  style={{ color: row.stale ? "var(--color-stale)" : LEVEL_COLOR[level] }}
                >
                  {formatValue(row.value, unit, decimals)}
                </td>
                <td className="px-1 py-1.5 text-right font-mono text-[12px]">
                  <span className={row.stale ? "text-warn-ink" : "text-muted"}>
                    {row.stale ? `stale · ${ago(row.lastAt)}` : ago(row.lastAt)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* --------------------------------------------------------- state timeline */

export function StateTimelineBody({ series, stream, field }: { series: Series[]; stream: string; field: string }) {
  const spec = getField(stream, field);
  const values = spec?.values ?? [];
  const points = series[0]?.points ?? [];
  if (points.length === 0 || values.length === 0) return null;

  const from = points[0]![0];
  const to = points.at(-1)![0];
  const span = to - from || 1;

  // Collapse consecutive identical states into bands.
  const bands: Array<{ state: number; from: number; to: number }> = [];
  for (const [t, v] of points) {
    const state = Math.round(v);
    const last = bands.at(-1);
    if (last && last.state === state) last.to = t;
    else bands.push({ state, from: t, to: t });
  }

  const colorFor = (state: number) => {
    const name = values[state];
    if (name === "fault") return "var(--color-warn)";
    if (name === "charge") return "var(--color-series-3)";
    if (name === "ride") return "var(--color-series-1)";
    return "var(--color-grid)";
  };

  return (
    <div>
      <div className="flex h-5 w-full gap-px overflow-hidden rounded-[4px]" role="img" aria-label={`${field} over time`}>
        {bands.map((band, i) => (
          <span
            key={`${band.from}-${i}`}
            title={`${values[band.state] ?? band.state} · ${ago(band.from)}`}
            style={{ width: `${Math.max(((band.to - band.from) / span) * 100, 0.4)}%`, background: colorFor(band.state) }}
          />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[12px] text-muted">
        {values.map((name, state) => (
          <li key={name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-2 w-2 rounded-[2px]" style={{ background: colorFor(state) }} />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------- histogram */

export function HistogramBody({
  rows,
  unit,
  decimals,
}: {
  rows: SnapshotRow[];
  unit?: string;
  decimals: number;
}) {
  const live = rows.filter((r) => !r.stale);
  if (live.length === 0) return null;

  const values = live.map((r) => r.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const binCount = Math.min(14, Math.max(5, Math.round(Math.sqrt(values.length))));
  const width = (hi - lo) / binCount || 1;

  const bins = new Array(binCount).fill(0) as number[];
  for (const v of values) {
    const i = Math.min(Math.floor((v - lo) / width), binCount - 1);
    bins[i] = (bins[i] ?? 0) + 1;
  }
  const peak = Math.max(...bins);

  return (
    <div className="flex h-full flex-col justify-end">
      <div className="flex h-full min-h-[90px] items-end gap-[2px]">
        {bins.map((count, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-[3px] bg-[var(--color-series-1)]"
            style={{ height: `${Math.max((count / peak) * 100, 1.5)}%` }}
            title={`${count} devices · ${formatValue(lo + i * width, unit, decimals)}–${formatValue(lo + (i + 1) * width, unit, decimals)}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[12px] text-muted">
        <span>{formatValue(lo, unit, decimals)}</span>
        <span>{live.length} devices</span>
        <span>{formatValue(hi, unit, decimals)}</span>
      </div>
    </div>
  );
}
