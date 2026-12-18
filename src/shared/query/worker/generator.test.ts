import { describe, expect, it } from "vitest";
import { DEVICES, devicesIn, selectDevices } from "../../catalog/fleet";
import { getField } from "../../catalog/streams";
import { aggregateSeries, deviceSeries, lastSeenAt, sampleField } from "./generator";

const device = DEVICES.find((d) => d.health === "live")!;
const dead = DEVICES.find((d) => d.health === "dead")!;
const field = getField("battery", "cell_temp_max_c")!;
const NOW = 1_700_000_000_000;

describe("determinism", () => {
  it("returns the same value for the same inputs", () => {
    const a = sampleField(device, "battery", field, NOW, NOW);
    const b = sampleField(device, "battery", field, NOW, NOW);
    expect(a).toBe(b);
  });

  it("returns different values for different devices", () => {
    const other = DEVICES.find((d) => d.id !== device.id && d.health === "live")!;
    expect(sampleField(device, "battery", field, NOW, NOW)).not.toBe(
      sampleField(other, "battery", field, NOW, NOW),
    );
  });

  it("stays inside the field's declared range", () => {
    for (let i = 0; i < 400; i++) {
      const value = sampleField(device, "battery", field, NOW - i * 60_000, NOW);
      expect(value).toBeGreaterThanOrEqual(field.min!);
      expect(value).toBeLessThanOrEqual(field.max!);
    }
  });
});

describe("silence", () => {
  it("stops producing points after a device's last reading", () => {
    const series = deviceSeries(dead, "battery", "cell_temp_max_c", NOW - 6 * 3_600_000, NOW, NOW);
    const cutoff = lastSeenAt(dead, NOW);
    expect(series).not.toBeNull();
    for (const [t] of series!.points) expect(t).toBeLessThanOrEqual(cutoff);
  });

  it("counts silent devices rather than averaging over them", () => {
    const devices = devicesIn("pilot-pnq");
    const out = aggregateSeries(
      devices,
      "battery",
      "cell_temp_max_c",
      NOW - 3_600_000,
      NOW,
      NOW,
      "avg",
      30,
    );
    expect(out).not.toBeNull();
    expect(out!.staleCount).toBeGreaterThan(0);
    expect(out!.staleCount).toBeLessThan(devices.length);
  });
});

describe("aggregation", () => {
  it("max is never below avg over the same devices", () => {
    const devices = devicesIn("lectrix-blr").slice(0, 60);
    const args = [devices, "battery", "cell_temp_max_c", NOW - 3_600_000, NOW, NOW] as const;
    const avg = aggregateSeries(...args, "avg", 20)!;
    const max = aggregateSeries(...args, "max", 20)!;
    for (let i = 0; i < Math.min(avg.points.length, max.points.length); i++) {
      expect(max.points[i]![1]).toBeGreaterThanOrEqual(avg.points[i]![1] - 1e-9);
    }
  });

  it("count never exceeds the device count", () => {
    const devices = devicesIn("pilot-pnq");
    const out = aggregateSeries(devices, "battery", "soc_pct", NOW - 3_600_000, NOW, NOW, "count", 20)!;
    for (const [, v] of out.points) expect(v).toBeLessThanOrEqual(devices.length);
  });
});

describe("device selection", () => {
  it("narrows by fleet", () => {
    expect(selectDevices({ fleetId: "pilot-pnq" }).length).toBe(40);
  });

  it("returns nothing for an unknown device", () => {
    expect(selectDevices({ deviceId: "NOPE-0001" })).toHaveLength(0);
  });
});
