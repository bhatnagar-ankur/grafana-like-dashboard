import type { Dashboard } from '../domain/Dashboard'
import type { DashboardRepository } from './DashboardRepository'

const dashboards: Dashboard[] = [
  {
    id: 'service-health',
    name: 'Service health',
    description: 'A starting point for service-level signals.',
  },
  {
    id: 'platform-overview',
    name: 'Platform overview',
    description: 'A starting point for infrastructure metrics.',
  },
]

export class MockDashboardRepository implements DashboardRepository {
  async listDashboards(): Promise<Dashboard[]> {
    return dashboards.map((dashboard) => ({ ...dashboard }))
  }
}
