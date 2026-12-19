/**
 * Panel bodies — staleness must always get its own distinct treatment, never
 * the live colour. Each test below confirms the stale series/row actually
 * reads differently (colour, label) from a live one, not just that the
 * component renders.
 */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeSeries, makeSnapshotRow, makeStaleSeries } from '../../../test/factories'
import { BarBody, StatBody, TableBody } from './bodies'

describe('StatBody', () => {
  it('renders the live value and sparkline in the live colour, not stale', () => {
    const series = [makeSeries({ stale: false })]
    const { container } = render(<StatBody series={series} decimals={1} thresholds={[]} />)
    const value = container.querySelector('.font-mono.text-\\[clamp\\(26px\\,5cqw\\,40px\\)\\]') as HTMLElement
    expect(value.style.color).toBe('var(--color-ink)')
    const path = container.querySelector('path') as SVGPathElement
    expect(path.getAttribute('stroke')).toBe('var(--color-series-1)')
  })

  it('renders a stale series in the stale colour, both the number and the sparkline', () => {
    const series = [makeStaleSeries()]
    const { container } = render(<StatBody series={series} decimals={1} thresholds={[]} />)
    const value = container.querySelector('.font-mono.text-\\[clamp\\(26px\\,5cqw\\,40px\\)\\]') as HTMLElement
    expect(value.style.color).toBe('var(--color-stale)')
    const path = container.querySelector('path') as SVGPathElement
    expect(path.getAttribute('stroke')).toBe('var(--color-stale)')
  })
})

describe('BarBody', () => {
  it('colours a stale bar with the stale colour regardless of its threshold level', () => {
    const series = [
      makeSeries({ key: 'live', label: 'Live device', points: [[0, 100]], stale: false }),
      makeStaleSeries({ key: 'dead', label: 'Dead device', points: [[0, 100]] }),
    ]
    const { container } = render(<BarBody series={series} decimals={1} thresholds={[]} />)
    const fills = [...container.querySelectorAll('li .relative > span')] as HTMLElement[]
    const byLabel = new Map(
      [...container.querySelectorAll('li')].map((li, i) => [li.querySelector('span')!.textContent, fills[i]!]),
    )
    expect(byLabel.get('Dead device')!.style.background).toBe('var(--color-stale)')
    expect(byLabel.get('Live device')!.style.background).not.toBe('var(--color-stale)')
  })
})

describe('TableBody', () => {
  it('sorts stale rows first and labels them distinctly from live ones', () => {
    const rows = [
      makeSnapshotRow({ deviceId: 'LIVE-1', stale: false, lastAt: 1_700_000_000_000 }),
      makeSnapshotRow({ deviceId: 'DEAD-1', stale: true, lastAt: 1_699_000_000_000 }),
    ]
    render(<TableBody rows={rows} decimals={1} thresholds={[]} onPickDevice={vi.fn()} />)

    const bodyRows = screen.getAllByRole('row').slice(1) // drop the header row
    expect(bodyRows[0]).toHaveTextContent('DEAD-1')
    expect(bodyRows[0]).toHaveTextContent('stale ·')
    expect(bodyRows[1]).toHaveTextContent('LIVE-1')
    expect(bodyRows[1]).not.toHaveTextContent('stale ·')
  })

  it('calls onPickDevice with the row device id', async () => {
    const onPickDevice = vi.fn()
    const rows = [makeSnapshotRow({ deviceId: 'ZYPP-DEL-0007' })]
    render(<TableBody rows={rows} decimals={1} thresholds={[]} onPickDevice={onPickDevice} />)

    await userEvent.click(screen.getByRole('button', { name: 'ZYPP-DEL-0007' }))
    expect(onPickDevice).toHaveBeenCalledWith('ZYPP-DEL-0007')
  })

  it('caps the rendered rows at 60, keeping stale rows ahead of the cut', () => {
    const rows = [
      ...Array.from({ length: 65 }, (_, i) => makeSnapshotRow({ deviceId: `LIVE-${i}`, stale: false, lastAt: i })),
      makeSnapshotRow({ deviceId: 'DEAD-1', stale: true, lastAt: 0 }),
    ]
    render(<TableBody rows={rows} decimals={1} thresholds={[]} onPickDevice={vi.fn()} />)
    expect(screen.getAllByRole('row')).toHaveLength(61) // 60 body rows + header
    expect(screen.getByRole('button', { name: 'DEAD-1' })).toBeInTheDocument()
  })
})
