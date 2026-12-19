/**
 * Scope store.
 *
 * Fleet, device, region and time range — the controls every panel inherits.
 * Kept in its own slice so that changing a filter re-renders the panels that
 * read it and nothing else; panels subscribe through selectors rather than to
 * the whole store.
 */

import { create } from "zustand";
import type { RangeKey } from "../../../shared/time";

export type DashboardScope = "fleet" | "device";

interface ScopeState {
  scope: DashboardScope;
  fleetId: string;
  deviceId: string | null;
  region: string | null;
  range: RangeKey;
  /** Bumped by the live ticker; panels depend on it to refetch. */
  tick: number;
  live: boolean;

  setFleet: (fleetId: string) => void;
  setDevice: (deviceId: string | null) => void;
  setRegion: (region: string | null) => void;
  setRange: (range: RangeKey) => void;
  toggleLive: () => void;
  bump: () => void;
}

export const useScope = create<ScopeState>((set) => ({
  scope: "fleet",
  fleetId: "zypp-del",
  deviceId: null,
  region: null,
  range: "6h",
  tick: 0,
  live: true,

  // Region is cleared along with device: a region from the old fleet is not
  // guaranteed to exist in the new one, and a leftover value that silently
  // matches nothing would strand every panel on an empty dashboard while the
  // region control itself still reads "All regions".
  setFleet: (fleetId) => set({ fleetId, deviceId: null, region: null, scope: "fleet" }),
  // Picking a device is what switches the dashboard into device scope — one
  // dashboard definition, two reading levels.
  setDevice: (deviceId) => set({ deviceId, scope: deviceId ? "device" : "fleet" }),
  setRegion: (region) => set({ region }),
  setRange: (range) => set({ range }),
  toggleLive: () => set((s) => ({ live: !s.live })),
  bump: () => set((s) => ({ tick: s.tick + 1 })),
}));
