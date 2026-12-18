# Definition of done

A change is done when every box holds. Not before. The agents and the
`require-tests` hook enforce parts of this automatically; the rest is judgement.

## Gate

- [ ] `npm run verify` passes — typecheck, lint, unit, component, E2E
- [ ] No test was skipped, loosened, or had its tolerance widened to get green

## Tests

- [ ] Tests accompany the change in the same commit
- [ ] At the lowest layer that proves the behaviour (unit → component → e2e)
- [ ] For a bug fix: the regression test was **observed failing** before the fix
- [ ] Each test would fail if the source were wrong — no tautological assertions
- [ ] Zustand stores and storage are reset between tests

## Correctness

- [ ] Edge cases walked: empty series, single point, all-stale, 24 panels,
      a panel whose stream/field no longer exists
- [ ] Loading / empty (all three) / error / stale all handled
- [ ] No path where stale data can render as live or enter an aggregate

## Structure

- [ ] No cross-feature imports into another feature's `data/` or `domain/`
- [ ] `domain/` still pure — no React, no browser APIs, no I/O
- [ ] `shared/` does not import from `features/`
- [ ] `PanelSpec` changes carry a migration **and** a migration test
- [ ] No new dependency without an ADR in `docs/adr/`

## Surface

- [ ] Keyboard reachable and operable; focus returns correctly after a dialog
- [ ] Every control has an accessible name; tests query by role and name
- [ ] Both light and dark themes checked
- [ ] Colours come from tokens — no hardcoded hex
- [ ] Copy is sentence case, says what happened and what to do next

## Hygiene

- [ ] Strict TypeScript: no `any`, no unjustified `!`
- [ ] Comments explain why, not what
- [ ] No dead code, no stray `console.log`, no commented-out blocks
- [ ] The diff contains nothing nobody asked for
- [ ] Nothing committed or pushed unless the user asked
