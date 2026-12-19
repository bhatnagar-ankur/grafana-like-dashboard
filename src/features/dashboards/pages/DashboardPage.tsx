/**
 * Dashboard page.
 *
 * The whole dashboard experience: header, scope bar, ask bar, the panel grid
 * and the panel editor. Rendered by the app shell's routed outlet.
 *
 * The live ticker is a single interval for the whole page, not one per panel —
 * twenty timers is the obvious implementation and the wrong one. Performance
 * measurement runs alongside it so the numbers in the footer are this
 * session's, not a claim from a README.
 */

import { useEffect, useState } from 'react'
import { ScopeBar } from '../../scope/pages/ScopeBar'
import { useUrlSync } from '../../scope/useUrlSync'
import { AskBar } from '../../ai/pages/AskBar'
import { DashboardGrid } from './DashboardGrid'
import { PanelEditor } from './PanelEditor'
import { useDashboard } from '../data/dashboardsStore'
import { useScope } from '../../scope/data/scopeStore'
import { snapshot, startMeasuring, type PerfSnapshot } from '../../../shared/perf'

function LiveTicker() {
  const live = useScope((s) => s.live)
  const bump = useScope((s) => s.bump)

  useEffect(() => {
    if (!live) return
    const id = window.setInterval(bump, 5000)
    return () => window.clearInterval(id)
  }, [live, bump])

  return null
}

function PerfReadout() {
  const [perf, setPerf] = useState<PerfSnapshot | null>(null)
  const panelCount = useDashboard((s) => s.dashboard.panels.length)

  useEffect(() => {
    const stop = startMeasuring()
    const id = window.setInterval(() => setPerf(snapshot()), 2000)
    return () => {
      stop()
      window.clearInterval(id)
    }
  }, [])

  if (!perf || perf.samples < 20) return null

  const budget = perf.frameP95 <= 16.7

  return (
    <p className="font-mono text-[12px] text-muted">
      {panelCount} panels · frame p50 {perf.frameP50}ms · p95{' '}
      <span className={budget ? 'text-ok' : 'text-warn-ink'}>{perf.frameP95}ms</span> · query p95 {perf.queryP95}ms ·{' '}
      {perf.longTasks} long tasks
    </p>
  )
}

export function DashboardPage() {
  const hydrate = useDashboard((s) => s.hydrate)
  const hydrated = useDashboard((s) => s.hydrated)
  const dashboardName = useDashboard((s) => s.dashboard.name)
  useUrlSync()

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  return (
    <div className="min-h-full bg-canvas text-ink">
      <LiveTicker />

      <a
        href="#dashboard"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink"
      >
        Skip to dashboard
      </a>

      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 pt-5 pb-2">
        <h1 className="text-[19px] font-semibold tracking-[-0.01em]">BytePrism</h1>
        <p className="text-[13px] text-muted">{dashboardName}</p>
        <span className="flex-1" />
        <p className="font-mono text-[12px] text-muted">
          <kbd className="rounded border border-line px-1 py-0.5">Ctrl</kbd>
          <span className="mx-0.5">+</span>
          <kbd className="rounded border border-line px-1 py-0.5">K</kbd> for commands
        </p>
      </header>

      <ScopeBar />

      <div className="px-5 pt-4">
        <AskBar />
      </div>

      <main id="dashboard" className="p-5">
        {hydrated ? (
          <DashboardGrid />
        ) : (
          <p className="py-10 text-center text-[13px] text-muted">Restoring your dashboard…</p>
        )}
      </main>

      <PanelEditor />

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 text-[12px] text-muted">
        <p className="max-w-[70ch] leading-relaxed">
          Telemetry is generated deterministically in a Worker — the same window always returns the same numbers, and
          nothing is persisted. Devices that stop reporting are excluded from aggregates and labelled, never drawn as
          live.
        </p>
        <PerfReadout />
      </footer>
    </div>
  )
}
