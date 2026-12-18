import { useEffect, useState } from 'react'
import type { Dashboard } from '../domain/Dashboard'
import type { DashboardRepository } from '../data/DashboardRepository'

type DashboardState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; dashboards: Dashboard[] }

interface DashboardPageProps {
  repository: DashboardRepository
}

export function DashboardPage({ repository }: DashboardPageProps) {
  const [state, setState] = useState<DashboardState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    repository
      .listDashboards()
      .then((dashboards) => {
        if (active) {
          setState({ status: 'success', dashboards })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Unable to load dashboards.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [repository])

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Dashboards</h1>
          <p className="page-description">
            A home for the signals and views your team relies on.
          </p>
        </div>
      </div>

      {state.status === 'loading' && (
        <p role="status" className="message-card">
          Loading dashboards...
        </p>
      )}
      {state.status === 'error' && (
        <p role="alert" className="message-card message-error">
          Could not load dashboards: {state.message}
        </p>
      )}
      {state.status === 'success' && state.dashboards.length === 0 && (
        <p className="message-card">No dashboards are available yet.</p>
      )}
      {state.status === 'success' && state.dashboards.length > 0 && (
        <ul className="dashboard-list">
          {state.dashboards.map((dashboard) => (
            <li className="dashboard-card" key={dashboard.id}>
              <span className="dashboard-card-icon" aria-hidden="true">
                D
              </span>
              <div>
                <h2>{dashboard.name}</h2>
                <p>{dashboard.description}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
