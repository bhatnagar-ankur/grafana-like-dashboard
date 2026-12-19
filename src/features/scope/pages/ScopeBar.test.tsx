/**
 * Scope bar — the controls every panel inherits.
 *
 * The behaviour under test is the coupling the store encodes and the markup
 * must not break: picking a device is what switches the dashboard into device
 * scope, picking a fleet clears the device, and the range group reports its
 * selection through aria-pressed rather than colour alone.
 */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useScope } from '../data/scopeStore'
import { ScopeBar } from './ScopeBar'

describe('ScopeBar', () => {
  beforeEach(() => {
    useScope.setState({
      scope: 'fleet',
      fleetId: 'zypp-del',
      deviceId: null,
      region: null,
      range: '6h',
      live: true,
      tick: 0,
    })
  })

  it('switches the dashboard into device scope when a device is picked', async () => {
    render(<ScopeBar />)
    const device = screen.getByLabelText('Device')

    await userEvent.selectOptions(device, 'ZYPP-DEL-0001')

    expect(useScope.getState().deviceId).toBe('ZYPP-DEL-0001')
    expect(useScope.getState().scope).toBe('device')
  })

  it('returns to fleet scope when the device selection is cleared', async () => {
    render(<ScopeBar />)
    const device = screen.getByLabelText('Device')

    await userEvent.selectOptions(device, 'ZYPP-DEL-0001')
    await userEvent.selectOptions(device, '')

    expect(useScope.getState().deviceId).toBeNull()
    expect(useScope.getState().scope).toBe('fleet')
  })

  it('clears the selected device when the fleet changes', async () => {
    useScope.setState({ deviceId: 'ZYPP-DEL-0001', scope: 'device' })
    render(<ScopeBar />)

    await userEvent.selectOptions(screen.getByLabelText('Fleet'), 'lectrix-blr')

    expect(useScope.getState().fleetId).toBe('lectrix-blr')
    // A device from the old fleet must not survive the switch — it would query
    // a device that is not in scope.
    expect(useScope.getState().deviceId).toBeNull()
    expect(useScope.getState().scope).toBe('fleet')
  })

  it('reports the selected range through aria-pressed, not colour alone', async () => {
    render(<ScopeBar />)
    const group = screen.getByRole('group', { name: 'Time range' })

    expect(screen.getByRole('button', { name: '6h' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: '24h' }))

    expect(useScope.getState().range).toBe('24h')
    expect(screen.getByRole('button', { name: '24h' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '6h' })).toHaveAttribute('aria-pressed', 'false')
    expect(group).toBeVisible()
  })

  it('offers every region present in the selected fleet, plus an all-regions option', () => {
    render(<ScopeBar />)
    const region = screen.getByLabelText('Region')

    expect(region).toHaveValue('')
    expect(screen.getByRole('option', { name: 'All regions' })).toBeVisible()
    // Zypp Delhi's own region, not some other fleet's — this is what the
    // previous version of this test never actually checked for.
    expect(screen.getByRole('option', { name: 'Delhi NCR' })).toBeVisible()
    expect(screen.queryByRole('option', { name: 'Bangalore' })).toBeNull()
  })

  it('shows the scoped device even when it falls outside the visible slice', () => {
    // The dropdown only lists the fleet's first 40 devices; a device picked
    // some other way (a table row, a shared link) can easily fall outside
    // that window. The control must still show it, not silently fall back to
    // "All devices (fleet scope)" while every panel reads one device.
    useScope.setState({ deviceId: 'ZYPP-DEL-0050', scope: 'device' })
    render(<ScopeBar />)

    const device = screen.getByLabelText('Device', { exact: true }) as HTMLSelectElement
    expect(device.value).toBe('ZYPP-DEL-0050')
    expect(screen.getByRole('option', { name: /^ZYPP-DEL-0050/ })).toBeVisible()
  })
})
