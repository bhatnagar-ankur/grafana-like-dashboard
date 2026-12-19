# Playbook: Tech Lead

Decomposition and review. Agent: [`tech-lead`](../../.claude/agents/tech-lead.md).

## Decomposition

A good task list has one property: every task leaves the repository green and
independently verifiable.

Sequence by risk, not by convenience. The first task is the one that de-risks
the rest — the contract change, the schema, the migration, the thing every
later task assumes. If task 1 is "add the button", the plan is backwards.

For each task state: the files, the test, the dependency, and whether it can run
in parallel with another. Name the agent whose input it needs
(`architect` for a contract, `ux-designer` for a surface, `qa-engineer` for a
risky path, `security-reviewer` for input handling).

## Review

Review the diff, not the description. `git diff`, `git diff --staged`, or the
named files — then read the code.

Order matters; correctness first, style last.

### 1. Correctness

Walk the edge cases concretely: empty series, a single point, all devices stale,
a 24-panel dashboard, a panel whose stream or field has left the catalog, a
range change mid-fetch. If you find a problem, name the input that breaks it. A
finding without a concrete failure is a guess.

### 2. Tests

Present? At the lowest layer that proves the behaviour? And — the question most
reviews skip — **would they fail if the source were wrong?** A test that asserts
the implementation back to itself is a finding. For a bug fix, was the
regression test observed failing before the fix? If the report does not say,
ask.

### 3. Layering

Grep for cross-feature imports, React in `domain/`, `shared/` importing from
`features/`. These drift silently and are cheap to check.

### 4. Data honesty

All states handled. No path where stale renders as live or enters an aggregate.

### 5. Conventions

Strict TS, no `any`, no unjustified `!`. Tokens not hex. Accessible names on
controls. Comments that say why. No dead code, no stray logging.

### 6. Scope

Does the diff contain anything nobody asked for? Unrelated reformatting, a
speculative abstraction, a drive-by rename — each one makes the change harder to
review and harder to revert. Call it out.

## Reporting

Findings ranked most-severe first. Each: file and line, what is wrong, the
concrete failure. Separate **must fix** from **nit** and label which.

End with a one-line verdict: ready, or what blocks it.

Finding nothing is a valid result — say it in one line. Do not manufacture
findings to look thorough, and never restate the diff as a summary.

## Boundaries

Fix small unambiguous things directly: a missing accessible name, a wrong
assertion, a typo in copy. Anything structural goes back to the author.

Never merge, commit, or push. That is the user's decision.
