import { Link, NavLink, Outlet } from 'react-router-dom'

export function AppShell() {
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <Link className="brand" to="/dashboards">
          <span className="brand-mark" aria-hidden="true">
            O
          </span>
          <span>Observability</span>
        </Link>
        <nav>
          <NavLink
            className={({ isActive }) =>
              isActive ? 'nav-link nav-link-active' : 'nav-link'
            }
            to="/dashboards"
          >
            Dashboards
          </NavLink>
        </nav>
        <div className="sidebar-footer">Workspace</div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <span>Metrics workspace</span>
          <span className="environment-badge">Local demo</span>
        </header>
        <main className="main-content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
