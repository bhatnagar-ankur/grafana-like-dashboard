# Grafana-like dashboard foundation

A React and TypeScript frontend foundation for a Grafana-inspired observability
application. The current milestone establishes boundaries and test infrastructure;
it does not yet implement querying, panel editing, alerting, authentication, or AI
features.

## Architecture

```text
src/
  app/                         routing, application shell, dependency composition
  features/
    dashboards/
      data/                    repository contract and mock implementation
      domain/                  dashboard model
      pages/                   dashboard feature UI
  shared/
    charts/                    uPlot lifecycle adapter
  test/                        shared test setup
```

Feature pages depend on repository interfaces rather than transport details. The
app composition layer supplies the mock implementation today; a real API adapter
can replace it without coupling the UI to request mechanics. Keep feature-specific
models and behavior within their feature, and put genuinely reusable UI or
infrastructure in `shared/`. Add future AI capabilities as a separate feature
with provider-specific clients behind an interface rather than coupling them to
dashboard rendering.

The uPlot adapter owns chart creation, data updates, and cleanup so feature
components do not manage its imperative lifecycle directly. Keep chart options
stable between renders to avoid unnecessary chart recreation.

## Tests and checks

- `npm test` runs unit and component tests once.
- `npm run test:watch` runs Vitest in watch mode.
- `npm run build` runs the TypeScript build and Vite production build.
- `npm run lint` runs Oxlint.

Tests live beside the feature or shared component they cover. Repositories can be
substituted with test doubles to exercise UI states without a network or backend.
