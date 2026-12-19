---
description: Find untested behaviour and fill it — QA locates the gaps, test-engineer writes the tests
argument-hint: [area to audit, e.g. a feature folder; defaults to the whole of src/]
---

Audit test coverage and close the real gaps.

Target: **$ARGUMENTS** — if empty, audit all of `src/` and `api/`.

This is about risk coverage, not line coverage. A file with no tests that does
nothing dangerous matters less than a tested file whose dangerous branch is
untested.

### 1. Map what exists

List the test files in the target area and what each covers. Run
`npm run test` to confirm the current suite is green — auditing on top of a red
suite wastes the audit.

### 2. Find the gaps — `qa-engineer`

Hand it the target and the inventory of existing tests. Ask specifically for
behaviour that is **unprotected and risky**, measured against the standing risk
register in `docs/playbooks/qa.md`:

- staleness reaching an aggregate or rendering as live
- boundary series (empty, single point, all-null, downsampled)
- scope interaction and URL round-tripping
- persistence, migration, and a panel whose stream or field has left the catalog
- model output that should be rejected by the schema and isn't tested for
- grid mechanics, keyboard operation, focus return
- the component layer generally — it is the newest and thinnest

It must also flag **tests that cannot fail**: assertions that restate the
implementation, and anything asserting on a value it derived from the code under
test. Those are worse than gaps, because they read as coverage.

### 3. Prioritise with the user

Report the gaps ranked, with what each would catch. If there are more than a
handful, ask the user which to close now rather than writing thirty tests
unasked.

### 4. Fill them — `test-engineer`

Hand it the agreed list. Each new test must be one that would fail if the source
were wrong — name the one-character change that would break it.

### 5. Verify

`npm run verify`. Report the new test count and what the suite now protects that
it did not before.

### Report

The gaps found, which were closed, which were left and why, and any
cannot-fail test you rewrote. Do not commit or push.
