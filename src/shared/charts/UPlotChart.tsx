import { useEffect, useRef } from 'react'
import uPlot from 'uplot'
import type { AlignedData, Options } from 'uplot'
import 'uplot/dist/uPlot.min.css'

interface UPlotChartProps {
  data: AlignedData
  options: Options
  label: string
}

export function UPlotChart({ data, options, label }: UPlotChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const plotRef = useRef<uPlot | null>(null)
  const latestDataRef = useRef(data)
  const appliedDataRef = useRef(data)

  useEffect(() => {
    latestDataRef.current = data

    if (plotRef.current && appliedDataRef.current !== data) {
      plotRef.current.setData(data)
      appliedDataRef.current = data
    }
  }, [data])

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }

    const plot = new uPlot(options, latestDataRef.current, container)
    plotRef.current = plot
    appliedDataRef.current = latestDataRef.current

    return () => {
      plot.destroy()
      plotRef.current = null
    }
  }, [options])

  return <div ref={containerRef} role="img" aria-label={label} />
}
