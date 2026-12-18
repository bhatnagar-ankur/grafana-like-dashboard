/**
 * Stream catalog.
 *
 * This is the single source of truth for what data exists. The panel editor
 * populates its dropdowns from here, the Worker generates values from the
 * field descriptors here, and the AI layer is handed this catalog as context so
 * it can only ever name a field that exists.
 */

export type FieldKind = "numeric" | "enum" | "text";

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  unit?: string;
  /** Plausible operating range. The generator stays inside it; gauges use it as a scale. */
  min?: number;
  max?: number;
  /** Typical resting value — the centre the generator wanders around. */
  base?: number;
  /** For enum fields, the complete set of states. */
  values?: readonly string[];
  /** Default warning / critical thresholds, where the domain has an obvious one. */
  warnAbove?: number;
  critAbove?: number;
}

export interface StreamSpec {
  name: string;
  label: string;
  /** Expected reporting interval. Freshness is judged against this, not a guess. */
  cadenceSec: number;
  fields: readonly FieldSpec[];
}

export const STREAMS: readonly StreamSpec[] = [
  {
    name: "device_shadow",
    label: "Device shadow",
    cadenceSec: 60,
    fields: [
      { key: "soc_pct", label: "State of charge", kind: "numeric", unit: "%", min: 0, max: 100, base: 62 },
      { key: "odometer_km", label: "Odometer", kind: "numeric", unit: "km", min: 0, max: 60000, base: 14200 },
      { key: "online", label: "Online", kind: "numeric", min: 0, max: 1, base: 1 },
    ],
  },
  {
    name: "battery",
    label: "Battery",
    cadenceSec: 10,
    fields: [
      { key: "pack_voltage_v", label: "Pack voltage", kind: "numeric", unit: "V", min: 44, max: 59, base: 52 },
      { key: "pack_current_a", label: "Pack current", kind: "numeric", unit: "A", min: -40, max: 90, base: 18 },
      { key: "soc_pct", label: "State of charge", kind: "numeric", unit: "%", min: 0, max: 100, base: 62 },
      {
        key: "cell_temp_max_c",
        label: "Max cell temperature",
        kind: "numeric",
        unit: "°C",
        min: 18,
        max: 72,
        base: 41,
        warnAbove: 55,
        critAbove: 62,
      },
      { key: "cell_temp_min_c", label: "Min cell temperature", kind: "numeric", unit: "°C", min: 15, max: 60, base: 36 },
      { key: "soh_pct", label: "State of health", kind: "numeric", unit: "%", min: 70, max: 100, base: 96 },
    ],
  },
  {
    name: "motor",
    label: "Motor",
    cadenceSec: 10,
    fields: [
      { key: "rpm", label: "Motor RPM", kind: "numeric", unit: "rpm", min: 0, max: 6500, base: 2400 },
      { key: "torque_nm", label: "Torque", kind: "numeric", unit: "Nm", min: 0, max: 120, base: 42 },
      {
        key: "motor_temp_c",
        label: "Motor temperature",
        kind: "numeric",
        unit: "°C",
        min: 20,
        max: 130,
        base: 68,
        warnAbove: 105,
        critAbove: 118,
      },
      {
        key: "controller_temp_c",
        label: "Controller temperature",
        kind: "numeric",
        unit: "°C",
        min: 20,
        max: 105,
        base: 54,
        warnAbove: 85,
        critAbove: 95,
      },
    ],
  },
  {
    name: "vehicle",
    label: "Vehicle",
    cadenceSec: 10,
    fields: [
      { key: "speed_kmph", label: "Speed", kind: "numeric", unit: "km/h", min: 0, max: 95, base: 28 },
      { key: "trip_distance_km", label: "Trip distance", kind: "numeric", unit: "km", min: 0, max: 180, base: 22 },
      { key: "regen_power_w", label: "Regen power", kind: "numeric", unit: "W", min: 0, max: 2800, base: 420 },
      { key: "mode", label: "Mode", kind: "enum", values: ["ride", "charge", "idle", "fault"] },
    ],
  },
  {
    name: "charging",
    label: "Charging",
    cadenceSec: 300,
    fields: [
      { key: "energy_kwh", label: "Energy delivered", kind: "numeric", unit: "kWh", min: 0, max: 7, base: 2.4 },
      { key: "duration_s", label: "Session duration", kind: "numeric", unit: "s", min: 0, max: 9000, base: 2700 },
      { key: "charger_type", label: "Charger type", kind: "enum", values: ["ac_slow", "ac_fast", "swap"] },
    ],
  },
  {
    name: "gps",
    label: "GPS",
    cadenceSec: 30,
    fields: [
      { key: "lat", label: "Latitude", kind: "numeric", min: 12.8, max: 13.1, base: 12.93 },
      { key: "lon", label: "Longitude", kind: "numeric", min: 77.5, max: 77.8, base: 77.68 },
      { key: "hdop", label: "HDOP", kind: "numeric", min: 0.6, max: 5, base: 1.2 },
    ],
  },
  {
    name: "logs",
    label: "Logs",
    cadenceSec: 120,
    fields: [
      { key: "level", label: "Level", kind: "enum", values: ["info", "warn", "error"] },
      { key: "code", label: "Code", kind: "text" },
      { key: "message", label: "Message", kind: "text" },
    ],
  },
] as const;

const STREAM_INDEX = new Map(STREAMS.map((s) => [s.name, s]));

export function getStream(name: string): StreamSpec | undefined {
  return STREAM_INDEX.get(name);
}

export function getField(streamName: string, fieldKey: string): FieldSpec | undefined {
  return getStream(streamName)?.fields.find((f) => f.key === fieldKey);
}

/** Flat "stream.field" list — what the AI layer is given as its vocabulary. */
export function fieldPaths(): string[] {
  return STREAMS.flatMap((s) => s.fields.map((f) => `${s.name}.${f.key}`));
}
