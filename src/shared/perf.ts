/**
 * Performance instrumentation.
 *
 * The claim "smooth with 20+ panels" is worth nothing without a number next to
 * it, so the app measures itself and shows the result. Frame time is sampled
 * from requestAnimationFrame deltas, long tasks from PerformanceObserver, and
 * query latency from the round trip the query client already reports.
 */

const FRAME_SAMPLES = 180;
const QUERY_SAMPLES = 120;

const frames: number[] = [];
const queries: number[] = [];
let longTasks = 0;
let running = false;

export function recordQuery(ms: number): void {
  queries.push(ms);
  if (queries.length > QUERY_SAMPLES) queries.shift();
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(Math.floor(sorted.length * p), sorted.length - 1);
  return Math.round((sorted[index] ?? 0) * 10) / 10;
}

export interface PerfSnapshot {
  frameP50: number;
  frameP95: number;
  queryP50: number;
  queryP95: number;
  longTasks: number;
  samples: number;
}

export function snapshot(): PerfSnapshot {
  return {
    frameP50: percentile(frames, 0.5),
    frameP95: percentile(frames, 0.95),
    queryP50: percentile(queries, 0.5),
    queryP95: percentile(queries, 0.95),
    longTasks,
    samples: frames.length,
  };
}

export function reset(): void {
  frames.length = 0;
  queries.length = 0;
  longTasks = 0;
}

export function startMeasuring(): () => void {
  if (running) return () => undefined;
  running = true;

  let last = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    const delta = now - last;
    last = now;
    // Ignore the first frame after a tab becomes visible again; a 400ms
    // "frame" from a backgrounded tab is not a rendering problem.
    if (delta < 500) {
      frames.push(delta);
      if (frames.length > FRAME_SAMPLES) frames.shift();
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  let observer: PerformanceObserver | null = null;
  try {
    observer = new PerformanceObserver((list) => {
      longTasks += list.getEntries().length;
    });
    observer.observe({ entryTypes: ["longtask"] });
  } catch {
    // Long-task observation is not available in every browser; frame deltas
    // still give the headline number.
  }

  return () => {
    running = false;
    cancelAnimationFrame(raf);
    observer?.disconnect();
  };
}
