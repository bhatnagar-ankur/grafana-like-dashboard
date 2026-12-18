import type { Dashboard } from '../domain/Dashboard'

export interface DashboardRepository {
  listDashboards(): Promise<Dashboard[]>
}
