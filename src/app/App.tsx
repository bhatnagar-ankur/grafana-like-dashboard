import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { dashboardRepository } from './dependencies'
import { AppShell } from './AppShell'
import { DashboardPage } from '../features/dashboards/pages/DashboardPage'

function NotFoundPage() {
  return (
    <section className="page-content">
      <h1>Page not found</h1>
      <p>The page you requested does not exist.</p>
    </section>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboards" replace />} />
          <Route
            path="/dashboards"
            element={<DashboardPage repository={dashboardRepository} />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
