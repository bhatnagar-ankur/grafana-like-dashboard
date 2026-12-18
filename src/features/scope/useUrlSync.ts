/**
 * URL synchronisation.
 *
 * The whole scope lives in the address bar, so a stale battery on one fleet at
 * one hour is a link somebody can paste into a ticket. Grafana does this too;
 * the difference is that here it covers the filters as well, because the
 * filters are not hidden in a variables screen.
 */

import { useEffect, useRef } from "react";
import { useScope } from "./data/scopeStore";
import { RANGES, type RangeKey } from "../../shared/time";

export function readScopeFromUrl(): Partial<{
  fleetId: string;
  deviceId: string | null;
  region: string | null;
  range: RangeKey;
}> {
  const params = new URLSearchParams(window.location.search);
  const out: ReturnType<typeof readScopeFromUrl> = {};

  const fleet = params.get("fleet");
  if (fleet) out.fleetId = fleet;

  if (params.has("device")) out.deviceId = params.get("device") || null;
  if (params.has("region")) out.region = params.get("region") || null;

  const range = params.get("range");
  if (range && RANGES.some((r) => r.key === range)) out.range = range as RangeKey;

  return out;
}

export function useUrlSync(): void {
  const scope = useScope();
  const applied = useRef(false);

  // Read once on mount, before the first query goes out.
  useEffect(() => {
    if (applied.current) return;
    applied.current = true;
    const parsed = readScopeFromUrl();
    if (parsed.fleetId) scope.setFleet(parsed.fleetId);
    if (parsed.region !== undefined) scope.setRegion(parsed.region);
    if (parsed.deviceId !== undefined) scope.setDevice(parsed.deviceId);
    if (parsed.range) scope.setRange(parsed.range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Write on change. replaceState, not pushState: a filter tweak should not
  // fill the back button with twenty entries.
  useEffect(() => {
    if (!applied.current) return;
    const params = new URLSearchParams();
    params.set("fleet", scope.fleetId);
    params.set("range", scope.range);
    if (scope.deviceId) params.set("device", scope.deviceId);
    if (scope.region) params.set("region", scope.region);
    const next = `${window.location.pathname}?${params.toString()}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", next);
    }
  }, [scope.fleetId, scope.deviceId, scope.region, scope.range]);
}
