/// <reference lib="webworker" />

/**
 * The query Worker.
 *
 * Generation, aggregation and downsampling all happen here. The main thread
 * never receives raw cadence data — at most one point per horizontal pixel of
 * the panel that asked. That is the single biggest reason 24 live panels stay
 * inside a 16ms frame.
 */

import { getField, getStream } from "../../catalog/streams";
import { selectDevices, type Device } from "../../catalog/fleet";
import { aggregateSeries, deviceSeries, lastSeenAt, sampleEnum, sampleField } from "./generator";
import { lttb } from "./lttb";
import type {
  Freshness,
  Point,
  QueryRequest,
  QueryResponse,
  Series,
  SnapshotRow,
  WorkerRequestMessage,
  WorkerResponseMessage,
} from "../types";

function groupKey(device: Device, groupBy: QueryRequest["groupBy"]): string {
  switch (groupBy) {
    case "region":
      return device.region;
    case "model":
      return device.model;
    case "firmware":
      return device.firmware;
    case "device":
      return device.id;
    case "fleet":
    default:
      return device.fleetId;
  }
}

function handle(request: QueryRequest, fault: WorkerRequestMessage["fault"]): QueryResponse {
  const started = performance.now();
  const took = () => Math.round((performance.now() - started) * 10) / 10;

  if (fault === "error") {
    return { status: "error", error: { code: "worker-fault", message: "Injected fault (demo control)" }, tookMs: took() };
  }
  if (fault === "empty") {
    return { status: "empty", reason: "no-data-in-range", tookMs: took() };
  }

  const stream = getStream(request.stream);
  if (!stream) {
    return { status: "error", error: { code: "bad-request", message: `Unknown stream "${request.stream}"` }, tookMs: took() };
  }
  const fieldKey = request.fields[0];
  if (!fieldKey || !stream.fields.some((f) => f.key === fieldKey)) {
    return {
      status: "error",
      error: { code: "bad-request", message: `Unknown field "${fieldKey}" on ${request.stream}` },
      tookMs: took(),
    };
  }

  const devices = selectDevices({
    fleetId: request.fleetId,
    deviceId: request.deviceId,
    region: request.region,
    model: request.model,
    firmware: request.firmware,
  });

  // Three different empties, three different fixes. The UI needs to tell them apart.
  if (devices.length === 0) {
    return { status: "empty", reason: "no-devices", tookMs: took() };
  }

  const now = Date.now();
  const maxPoints = request.maxPoints ?? 400;
  const series: Series[] = [];
  const rows: SnapshotRow[] = [];
  let staleTotal = 0;

  if (request.mode === "snapshot") {
    // One row per device at its own last reading. A device that stopped
    // reporting still appears — flagged, with the age of its last value —
    // rather than vanishing from the table as though it never existed.
    const field = getField(request.stream, fieldKey)!;
    const limit = request.seriesLimit ?? 200;
    for (const device of devices.slice(0, limit)) {
      const seen = Math.min(lastSeenAt(device, now), request.to);
      if (seen < request.from) continue;
      const stale = now - seen > stream.cadenceSec * 3000;
      if (stale) staleTotal++;
      rows.push({
        deviceId: device.id,
        value:
          field.kind === "enum"
            ? sampleEnum(device, request.stream, field, seen)
            : sampleField(device, request.stream, field, seen, now),
        lastAt: seen,
        stale,
        health: device.health,
        model: device.model,
        firmware: device.firmware,
        region: device.region,
      });
    }
    if (rows.length === 0) {
      return { status: "empty", reason: "no-data-in-range", tookMs: took() };
    }
  } else if (request.deviceId) {
    // Device scope: raw cadence, then shape-preserving downsample.
    const device = devices[0]!;
    const raw = deviceSeries(device, request.stream, fieldKey, request.from, request.to, now);
    if (raw && raw.points.length > 0) {
      const silentFor = (now - lastSeenAt(device, now)) / 1000;
      const stale = silentFor > stream.cadenceSec * 3;
      if (stale) staleTotal = 1;
      series.push({
        key: device.id,
        label: device.id,
        points: lttb(raw.points as Point[], maxPoints) as Point[],
        lastAt: raw.lastAt,
        stale,
        deviceCount: 1,
        staleCount: stale ? 1 : 0,
      });
    }
  } else {
    // Fleet scope: aggregate, optionally split into groups.
    const aggregation = request.aggregation ?? "avg";
    const groups = new Map<string, Device[]>();
    if (request.groupBy) {
      for (const d of devices) {
        const k = groupKey(d, request.groupBy);
        const list = groups.get(k);
        if (list) list.push(d);
        else groups.set(k, [d]);
      }
    } else {
      groups.set("all", devices as Device[]);
    }

    // Hard cap: a legend with 40 entries helps nobody, and the palette is
    // assigned in fixed order and never cycled.
    const ordered = [...groups.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, request.seriesLimit ?? 6);

    for (const [key, members] of ordered) {
      const agg = aggregateSeries(members, request.stream, fieldKey, request.from, request.to, now, aggregation, maxPoints);
      if (!agg || agg.points.length === 0) continue;
      staleTotal += agg.staleCount;
      series.push({
        key,
        label: key === "all" ? `${aggregation} across ${members.length}` : key,
        points: agg.points as Point[],
        lastAt: agg.lastAt,
        stale: false,
        deviceCount: members.length,
        staleCount: agg.staleCount,
      });
    }
  }

  if (series.length === 0 && rows.length === 0) {
    // Everything in scope is silent for the whole window, or the window predates the fleet.
    const everReported = devices.some((d) => lastSeenAt(d, now) > request.from);
    return { status: "empty", reason: everReported ? "no-data-in-range" : "never-reported", tookMs: took() };
  }

  // Freshness is a property of the devices, not of the chart's bucket size.
  // An aggregate bucket can legitimately end a minute before "now" on a 6h
  // window without anything being wrong — judging staleness on the last bucket
  // would flag every healthy fleet panel as stale.
  let newestReading = 0;
  for (const device of devices) {
    const seen = lastSeenAt(device, now);
    if (seen > newestReading) newestReading = seen;
  }
  const reportedAt = Math.min(newestReading, request.to);

  const freshness: Freshness = {
    lastAt: reportedAt,
    expectedEverySec: stream.cadenceSec,
    stale: now - reportedAt > stream.cadenceSec * 3000,
    staleCount: staleTotal,
    totalCount: devices.length,
  };

  return { status: "ok", series, rows, freshness, tookMs: took() };
}

self.onmessage = (event: MessageEvent<WorkerRequestMessage>) => {
  const { id, request, fault } = event.data;
  const response = handle(request, fault);
  const message: WorkerResponseMessage = { id, response };
  (self as unknown as Worker).postMessage(message);
};
