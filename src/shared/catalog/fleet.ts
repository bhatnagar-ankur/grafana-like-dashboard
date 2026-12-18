/**
 * Seeded fleet.
 *
 * Three fleets with deliberately different health profiles. The Pune pilot
 * exists so that stale, degraded and dead devices are real members of the data
 * set rather than a demo toggle — the six panel states have to be reachable by
 * filtering, not by faking.
 */

import { hashString, mulberry32 } from "../query/worker/prng";

export type HealthClass = "live" | "degraded" | "stale" | "dead";

export interface Fleet {
  id: string;
  name: string;
  region: string;
  operator: string;
  size: number;
  /** Weighted health mix: [live, degraded, stale, dead]. Must sum to 1. */
  mix: readonly [number, number, number, number];
}

export interface Device {
  id: string;
  fleetId: string;
  region: string;
  model: string;
  firmware: string;
  health: HealthClass;
  /** Seconds since this device last reported, as of "now". */
  silentForSec: number;
}

export const FLEETS: readonly Fleet[] = [
  {
    id: "zypp-del",
    name: "Zypp Delhi",
    region: "Delhi NCR",
    operator: "Zypp Electric",
    size: 1200,
    mix: [0.94, 0.04, 0.015, 0.005],
  },
  {
    id: "lectrix-blr",
    name: "Lectrix Bangalore",
    region: "Bangalore",
    operator: "Lectrix EV",
    size: 400,
    mix: [0.88, 0.08, 0.03, 0.01],
  },
  {
    id: "pilot-pnq",
    name: "Pune pilot",
    region: "Pune",
    operator: "Internal",
    size: 40,
    mix: [0.55, 0.2, 0.15, 0.1],
  },
] as const;

const MODELS = ["EV-2W-A1", "EV-2W-A2", "EV-2W-B1"] as const;
const FIRMWARES = ["2.4.1", "2.5.0", "2.5.1-rc2"] as const;

function pickHealth(r: number, mix: Fleet["mix"]): HealthClass {
  const [live, degraded, stale] = mix;
  if (r < live) return "live";
  if (r < live + degraded) return "degraded";
  if (r < live + degraded + stale) return "stale";
  return "dead";
}

/**
 * How long a device has been silent, by class. A "live" device is inside its
 * stream cadence; a "stale" one is minutes behind; a "dead" one is hours behind.
 * The panel never decides this — it reads it.
 */
function silenceFor(health: HealthClass, r: number): number {
  switch (health) {
    case "live":
      return Math.round(2 + r * 8);
    case "degraded":
      return Math.round(20 + r * 40);
    case "stale":
      return Math.round(180 + r * 600);
    case "dead":
      return Math.round(7200 + r * 36000);
  }
}

function buildDevices(): Device[] {
  const out: Device[] = [];
  for (const fleet of FLEETS) {
    const rand = mulberry32(hashString(fleet.id));
    for (let i = 1; i <= fleet.size; i++) {
      const health = pickHealth(rand(), fleet.mix);
      out.push({
        id: `${fleet.id.toUpperCase()}-${String(i).padStart(4, "0")}`,
        fleetId: fleet.id,
        region: fleet.region,
        model: MODELS[Math.floor(rand() * MODELS.length)]!,
        firmware: FIRMWARES[Math.floor(rand() * FIRMWARES.length)]!,
        health,
        silentForSec: silenceFor(health, rand()),
      });
    }
  }
  return out;
}

export const DEVICES: readonly Device[] = buildDevices();

const BY_FLEET = new Map<string, Device[]>();
for (const d of DEVICES) {
  const list = BY_FLEET.get(d.fleetId);
  if (list) list.push(d);
  else BY_FLEET.set(d.fleetId, [d]);
}

export function devicesIn(fleetId: string): readonly Device[] {
  return BY_FLEET.get(fleetId) ?? [];
}

export function getFleet(fleetId: string): Fleet | undefined {
  return FLEETS.find((f) => f.id === fleetId);
}

export function getDevice(deviceId: string): Device | undefined {
  return DEVICES.find((d) => d.id === deviceId);
}

export interface DeviceFilter {
  fleetId?: string;
  deviceId?: string;
  region?: string;
  model?: string;
  firmware?: string;
}

export function selectDevices(filter: DeviceFilter): readonly Device[] {
  if (filter.deviceId) {
    const one = getDevice(filter.deviceId);
    return one ? [one] : [];
  }
  let pool: readonly Device[] = filter.fleetId ? devicesIn(filter.fleetId) : DEVICES;
  if (filter.region) pool = pool.filter((d) => d.region === filter.region);
  if (filter.model) pool = pool.filter((d) => d.model === filter.model);
  if (filter.firmware) pool = pool.filter((d) => d.firmware === filter.firmware);
  return pool;
}
