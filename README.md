# BytePrism

A fleet telemetry dashboard for connected vehicles — a simplified, opinionated
take on the Grafana model, built against an EV fleet domain.

```powershell
npm install
npx playwright install chromium   # once, for the E2E suite
npm run dev        # http://localhost:5173
npm run test       # 67 unit + component tests
npm run test:e2e   # 10 end-to-end journeys
npm run typecheck
npm run verify     # the full gate: typecheck, lint, tests, E2E
npm run build      # type-check, then production build into dist/
```

Node 20.19+ or 22.12+ (Vite 8). Commands shown for PowerShell; identical on bash.

### Working with AI agents

This repository is set up for AI-assisted development. Before your first change —
human or agent — read [CLAUDE.md](CLAUDE.md): it holds the architecture rules,
conventions, and the one mandate that is enforced mechanically (tests ship with
the change).

Seven role subagents live in `.claude/agents/` — product-manager, architect,
tech-lead, ux-designer, qa-engineer, test-engineer, security-reviewer — each
backed by a playbook in [docs/playbooks/](docs/playbooks/). Slash commands in
`.claude/commands/` chain them: `/feature`, `/bugfix`, `/review`, `/adr`,
`/test-gap`.

A `Stop` hook (`.claude/hooks/require-tests.mjs`) refuses to end a Claude Code
turn when files under `src/` or `api/` changed with no accompanying test. See
[docs/adr/0001](docs/adr/0001-ai-agent-workflow.md) for why, and
[docs/](docs/README.md) for the full map.

---

## What it is trying to prove

Two claims. Every decision below serves one of them.

**1. It should be faster to ask for a panel than to configure one.** Grafana's
add-panel flow is a visualization picker, then a datasource-specific query
editor with Builder/Code modes, then a nested options tree. Here you type a
sentence; the form is the fallback for precision rather than the only route.

**2. It should never misrepresent its own data.** A pack-voltage line that goes
flat because a device dropped off the network looks identical to a healthy
battery at rest — and across a fleet of thousands, that difference decides
whether somebody drives to a depot. Staleness is a first-class state, not an
absence.

---

## Feature map

| Brief | Where it is |
| --- | --- |
| 4+ panel types | Seven: line, bar, single stat, table, state timeline, gauge, histogram |
| Add / edit / delete / drag / resize | Panel menu, side-sheet editor, custom grid on dnd-kit |
| Layout survives refresh | IndexedDB, schema-versioned with migrations |
| Time range + filter driving all panels | Scope bar: fleet, device, region, range — all URL-encoded |
| Natural-language panel creation | Ask bar, with repair chips and a clarification path |
| Loading / empty / error states | Six states, including three distinct empties and stale |
| Modern look, own style, light + dark | Token file, both themes selected not flipped |
| Responsive, keyboard friendly | 12/4-column reflow, full keyboard grid, Ctrl-K palette |
| *AI summary / anomaly highlighting* | "Explain" on every panel; outliers ringed on the chart |
| *Simulated live updates* | One shared ticker for the page |
| *Alert thresholds* | Per-panel or inherited from the stream catalog |
| *Smooth at 20+ panels* | 24-panel stress dashboard + an in-app perf readout |

---

## Architecture

The code is organised feature-first: a thin app composition layer, features that
own their own slice end-to-end (split into `data` / `domain` / `pages`), and a
`shared` layer for genuinely reusable UI and infrastructure. A feature keeps its
models and behaviour to itself; contracts that several features read — the
`PanelSpec` schema, the `QueryResult` union — live where they are shared.

```
src/
  app/            routing + auth guard, app shell (react-router), command
                  palette, app-wide UI state (theme, demo faults), composition root
  features/
    auth/
      data/       authStore — client-only mock sign-in, persisted to localStorage
      pages/      LoginPage (full-screen, outside the app shell)
    dashboards/
      data/       dashboardsStore — IndexedDB persistence, schema migrations
      domain/     panelSpec (the schema contract), gridEngine (pure layout maths)
      pages/      DashboardPage, DashboardGrid, PanelShell, PanelEditor,
                  Panel (dispatch), bodies (SVG visualizations)
    scope/
      data/       scopeStore — fleet, device, region, range
      pages/      ScopeBar
      useUrlSync  reflect the scope into the URL
    ai/
      data/       providers, repair, recorded fixtures
      domain/     stats, narrate
      pages/      AskBar
  shared/
    charts/       UplotChart — the uPlot lifecycle adapter
    query/        types (the contract), queryClient, useQuery,
                  worker/ (prng, generator, lttb, query.worker)
    catalog/      streams.ts (field vocabulary), fleet.ts (seeded devices)
    design/       tokens.css
    time.ts  perf.ts
api/
  nl-panel.ts     Vercel edge function; the API key lives here, never in the bundle
```

Feature pages read from their stores and call `useQuery`; they never import a
transport. The worker-backed query client is the single data seam, composed in
`app/dependencies.ts`, so a real HTTP backend can replace the Worker without the
features knowing. Future capabilities (more AI, more datasources) arrive as new
features or new clients behind the same contracts, not as changes to panel
rendering.

Access is gated by a sign-in page. It is a client-only mock today — any
username and password are accepted — but it is a real route guard: the
`authStore` is the single seam where a backend session would later be
exchanged, and nothing else in the app would change.

### PanelSpec — the single contract

One Zod schema serves the editor, IndexedDB, the query layer and the model. The
model returns *this object* and nothing else — no UI, no code, no numbers.

```ts
{ id, title, viz, query: { stream, field, scope, groupBy, aggregation },
  options: { unit, decimals, thresholds, useCatalogThresholds },
  layout: { x, y, w, h },
  meta: { createdBy, prompt, createdAt } }
```

It lives in `features/dashboards/domain/panelSpec.ts`. Because `meta.prompt` is
persisted, every AI-created panel can show the sentence that produced it and be
edited by hand afterwards. AI output is a starting point, never a black box.

### Determinism

No `Math.random()` in the data layer. A reading is a pure function of
`(device, stream, field, timestamp)`, so any window can be queried directly, the
same window always returns the same numbers, and a reported bug is reproducible.
Telemetry is never persisted — only panel definitions are.

### Six states, not three

```ts
type QueryResult =
  | { status: "loading" }
  | { status: "ok"; series; rows; freshness; tookMs }
  | { status: "empty"; reason: "no-devices" | "no-data-in-range" | "never-reported" }
  | { status: "error"; error; retry }
```

A discriminated union (`shared/query/types.ts`), so a panel cannot forget a
state — the type checker will not allow it. The sixth is **stale**: data arrived,
but older than the stream's cadence allows, so it is drawn desaturated and dashed
with its age. Grafana draws that case as a healthy flat line.

Grafana also shows "No data" for all three empties. They need different words
and different actions:

| Reason | What happened | What the panel offers |
| --- | --- | --- |
| `no-devices` | Filters excluded everything | Clear filters |
| `no-data-in-range` | Devices in scope, silent here | Widen the range |
| `never-reported` | This stream never arrived | Check the device |

### Fleet and device scope

A dashboard carries a scope, and the same spec is read against it: under fleet
scope `aggregation` is required, under device scope it is ignored. Clicking a
device in the table re-reads the whole dashboard for that device. One dashboard
definition, two reading levels, drill-down for free.

### The AI pipeline

```
prompt → provider → PanelDraft → Zod + catalog validation → repair → PanelSpec
```

- **Provider order**: serverless proxy (key hidden, rate-limited) → recorded
  fixtures → local grammar. The demo works with no key, no network and no quota.
- **Repairs are shown, not absorbed.** `battery.cell temp max` becomes a chip
  reading *Read "cell temp max" as battery.cell_temp_max_c*.
- **Ambiguity produces a question.** "show me temperature" matches three fields,
  so it returns chips rather than picking one. Try the brief's own example,
  "show CPU usage" — this fleet has no CPU, and the honest answer is to ask.
- Every provider goes through the *same* validation, so the recorded path cannot
  be more permissive than the live one.

### Narration: computed numbers, generated words

The Worker computes trend, min/max, variance, z-score outliers, threshold
crossings and stale counts. The model only phrases them, so a figure in a
summary cannot be hallucinated. The same computed stats drive the rings on the
chart and the screen-reader description, so the visual flag, the sentence and
the alt text can never disagree.

### Keyboard and accessibility

| Action | Keys |
| --- | --- |
| Focus panels | `Tab` |
| Lift / drop a panel | `Space` |
| Move a lifted panel | arrows |
| Resize a lifted panel | `Shift` + arrows |
| Cancel a lift | `Escape` |
| Command palette | `Ctrl`/`Cmd` + `K` |

Moves and resizes are announced through a live region. This keyboard path is the
entire justification for writing the grid engine instead of using
react-grid-layout, which has no equivalent.

---

## Key decisions

**uPlot plus hand-rolled SVG, not ECharts or Recharts.** uPlot renders to canvas
in ~45 KB and updates via `setData` without remounting. Everything else — stat,
gauge, bar, table, state timeline, histogram — is SVG, where at these point
counts the cost is nothing and the control is total.

**A custom grid on dnd-kit, not react-grid-layout.** Bought a real keyboard and
screen-reader story; cost a day of collision and compaction maths, which is
unit-tested in `features/dashboards/domain/gridEngine.test.ts`.

**Aggregation at output resolution.** 1,200 devices over 6 hours is 400 buckets,
not 2,160 timestamps per device. Silent devices contribute nothing and are
counted separately.

**LTTB, not decimation.** Taking every Nth point deletes thermal spikes — a
correctness bug dressed as a performance win. There is a test for exactly this.

**Worker behind a typed query client, not MSW.** Promise, `AbortSignal`,
injected latency and fault rate. The abort matters: without it two quick filter
changes can let the first response land after the second and paint data that
does not match the controls.

**IndexedDB with migrations, not localStorage.** One line versus a ceiling and
no upgrade path. `features/dashboards/data/migrate.test.ts` opens a v1 dashboard.

---

## Performance

| Metric | Target | Status |
| --- | --- | --- |
| Initial bundle, gzipped | ≤ 250 KB | **~162 KB** |
| Frame time p95, 24 panels | ≤ 16.7 ms | measured in-app, footer readout |
| Query round trip p95 | ≤ 50 ms | measured in-app |

How the budget is met: the Worker owns generation and downsampling; one shared
`requestAnimationFrame` drives every live panel rather than one timer each;
uPlot instances are reused through `setData`; panels subscribe to their own
store slices so one filter change does not re-render twenty-three unrelated
panels.

Load the stress dashboard from the command palette and read the footer. The
numbers shown are this session's, measured on your machine — not a claim copied
from a README.

---

## Tests and checks

- `npm test` runs the suite once (55 tests).
- `npm run test:watch` runs Vitest in watch mode.
- `npm run typecheck` runs the TypeScript project build with no emit.
- `npm run build` runs the TypeScript build and the Vite production build.
- `npm run lint` runs Oxlint.

55 tests, each defending something that could actually break. They live beside
the code they cover:

```
gridEngine   collision, cascade, compaction, clamping, slot finding, reflow
lttb         point count, endpoints, ordering, spike preservation
generator    determinism, range bounds, silence cutoff, aggregation sanity
repair       edit distance, snapping, stream correction, refusal, ambiguity
providers    draft validation, bogus viz fallback, clarification passthrough
migrate      v1 → v3 upgrade, schema validity, no-op at current version
stats        delta, slope, breach detection, outlier detection
narrate      every number in the sentence comes from the data
```

---

## Known gaps

- Map panels (Locate / Track Devices) are not built — half a day plus tile
  hosting, and the brief does not ask for them.
- The device picker lists the first 40 devices of a fleet; a searchable picker
  would be next.
- The serverless function is written but not deployed here, so the shipped demo
  uses the recorded and local providers.
- Thresholds on snapshot visualizations colour values but have no marker line.
- Perf numbers are instrumented and displayed, but no CI budget gate.
