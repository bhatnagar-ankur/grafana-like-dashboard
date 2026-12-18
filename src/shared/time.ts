/**
 * Time ranges.
 *
 * One model, not two. Grafana splits relative and absolute ranges into separate
 * mental models; here a range is always a relative key that resolves to an
 * absolute window at query time, so "last 6 hours" keeps meaning the last six
 * hours as the clock moves.
 */

export const RANGES = [
  { key: "15m", label: "Last 15m", ms: 15 * 60_000 },
  { key: "1h", label: "Last 1h", ms: 60 * 60_000 },
  { key: "6h", label: "Last 6h", ms: 6 * 60 * 60_000 },
  { key: "24h", label: "Last 24h", ms: 24 * 60 * 60_000 },
  { key: "7d", label: "Last 7d", ms: 7 * 24 * 60 * 60_000 },
] as const;

export type RangeKey = (typeof RANGES)[number]["key"];

export function rangeMs(key: RangeKey): number {
  return RANGES.find((r) => r.key === key)?.ms ?? RANGES[2].ms;
}

export function resolveRange(key: RangeKey, now: number): { from: number; to: number } {
  return { from: now - rangeMs(key), to: now };
}

/** "4m ago", "8s ago" — the wording every freshness badge uses. */
export function ago(fromMs: number, now = Date.now()): string {
  const s = Math.max(Math.round((now - fromMs) / 1000), 0);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function clockHM(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function formatValue(value: number, unit?: string, decimals = 1): string {
  const n = Math.abs(value) >= 1000 ? Math.round(value).toLocaleString() : value.toFixed(decimals);
  return unit ? `${n} ${unit}` : n;
}
