/**
 * Query client.
 *
 * A thin lifecycle in front of the Worker: one promise per request, cancellable
 * through an AbortSignal, with injected latency and a fault rate so loading and
 * error are genuine async states rather than booleans on a component.
 *
 * The abort path matters more than it looks. Without it, changing a filter
 * twice quickly can let the first response land after the second and paint data
 * that does not match the controls on screen — which is exactly the dishonesty
 * this product is built to avoid.
 */

import type { QueryRequest, QueryResponse, WorkerRequestMessage, WorkerResponseMessage } from "./types";

export interface FaultSettings {
  /** Extra latency range in ms, to make loading states visible and real. */
  latencyMs: [number, number];
  /** Probability 0..1 that a request fails. */
  errorRate: number;
  /** Force every request into one state. Demo control. */
  forced: "error" | "empty" | "slow" | null;
}

export const defaultFaults: FaultSettings = {
  latencyMs: [120, 400],
  errorRate: 0,
  forced: null,
};

let faults: FaultSettings = { ...defaultFaults };

export function setFaults(next: Partial<FaultSettings>): void {
  faults = { ...faults, ...next };
}

export function getFaults(): FaultSettings {
  return faults;
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (response: QueryResponse) => void>();

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./worker/query.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<WorkerResponseMessage>) => {
    const resolve = pending.get(event.data.id);
    if (resolve) {
      pending.delete(event.data.id);
      resolve(event.data.response);
    }
  };
  return worker;
}

/** Deterministic-ish jitter so repeated runs feel alive without being random per render. */
function latency(): number {
  const [lo, hi] = faults.latencyMs;
  const base = lo + Math.random() * (hi - lo);
  return faults.forced === "slow" ? base + 2400 : base;
}

export class AbortError extends Error {
  constructor() {
    super("aborted");
    this.name = "AbortError";
  }
}

export function query(request: QueryRequest, signal?: AbortSignal): Promise<QueryResponse> {
  if (signal?.aborted) return Promise.reject(new AbortError());

  const id = nextId++;
  const w = ensureWorker();

  return new Promise<QueryResponse>((resolve, reject) => {
    let settled = false;

    const onAbort = () => {
      if (settled) return;
      settled = true;
      pending.delete(id);
      clearTimeout(timer);
      reject(new AbortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    const finish = (response: QueryResponse) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      resolve(response);
    };

    const timer = setTimeout(() => {
      if (settled) return;

      if (faults.forced !== "error" && faults.errorRate > 0 && Math.random() < faults.errorRate) {
        finish({
          status: "error",
          error: { code: "worker-fault", message: "Upstream query failed" },
          tookMs: 0,
        });
        return;
      }

      pending.set(id, finish);
      const message: WorkerRequestMessage = { id, request, fault: faults.forced };
      w.postMessage(message);
    }, latency());
  });
}
