import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { DashboardRepository } from '../data/DashboardRepository'
import { DashboardPage } from './DashboardPage'

describe('DashboardPage', () => {
  it('renders dashboard records provided by its repository', async () => {
    const repository: DashboardRepository = {
      listDashboards: vi.fn().mockResolvedValue([
        {
          id: 'service-health',
          name: 'Service health',
          description: 'Requests and latency',
        },
      ]),
    }

    render(<DashboardPage repository={repository} />)

    expect(await screen.findByText('Service health')).toBeInTheDocument()
    expect(screen.getByText('Requests and latency')).toBeInTheDocument()
  })

  it('shows repository failures instead of hiding them', async () => {
    const repository: DashboardRepository = {
      listDashboards: vi.fn().mockRejectedValue(new Error('Service unavailable')),
    }

    render(<DashboardPage repository={repository} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load dashboards: Service unavailable',
    )
  })
})
