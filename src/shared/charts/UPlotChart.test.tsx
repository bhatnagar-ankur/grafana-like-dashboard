import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AlignedData, Options } from 'uplot'
import { UPlotChart } from './UPlotChart'

const chartMocks = vi.hoisted(() => ({
  constructor: vi.fn(),
  destroy: vi.fn(),
  setData: vi.fn(),
}))

vi.mock('uplot', () => ({
  default: vi.fn().mockImplementation(function () {
    chartMocks.constructor()
    return {
      destroy: chartMocks.destroy,
      setData: chartMocks.setData,
    }
  }),
}))

const options = { width: 400, height: 200 } as Options
const firstData = [[1, 2], [3, 4]] as AlignedData
const nextData = [[1, 2, 3], [3, 4, 5]] as AlignedData

describe('UPlotChart', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('creates, updates, and destroys the chart instance', () => {
    const { rerender, unmount } = render(
      <UPlotChart data={firstData} options={options} label="Request rate" />,
    )

    expect(chartMocks.constructor).toHaveBeenCalledOnce()

    rerender(
      <UPlotChart data={nextData} options={options} label="Request rate" />,
    )

    expect(chartMocks.setData).toHaveBeenCalledWith(nextData)
    expect(chartMocks.destroy).not.toHaveBeenCalled()

    unmount()

    expect(chartMocks.destroy).toHaveBeenCalledOnce()
  })
})
