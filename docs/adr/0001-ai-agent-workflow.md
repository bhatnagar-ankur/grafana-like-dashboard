# ADR 0001: Role subagents and mechanically enforced test coverage

- **Status:** accepted
- **Date:** 2026-12-19
- **Deciders:** project team

## Context

The team develops this codebase primarily through AI coding agents. Two problems
follow from that.

First, an agent given a one-line feature request will happily produce a
plausible implementation that was never scoped, never designed, and never
reviewed — the roles a human team performs implicitly (product, architecture,
design, review, QA) simply do not happen unless something makes them happen.

Second, and more concretely: agents under-test. Asked to fix a bug, an agent
fixes the bug. Asked to add a feature, it adds the feature. Tests are the first
thing dropped when the request does not mention them, and instructions in a
markdown file are advisory — a model can read "always write tests" and still not
write them, with no signal that it skipped the step.

The repository had no `CLAUDE.md`, no agent definitions, and six logic test
files covering `domain/` with no component or E2E layer at all.

## Decision

Three things, together:

1. **Seven role subagents** in `.claude/agents/` — product-manager, architect,
   tech-lead, ux-designer, qa-engineer, test-engineer, security-reviewer — each
   with scoped tools and a playbook in `docs/playbooks/`. QA (what to test) and
   test-engineer (writing the tests) are deliberately separate roles.

2. **Slash commands** in `.claude/commands/` that chain those roles into the
   flows a developer actually runs: `/feature`, `/bugfix`, `/review`, `/adr`,
   `/test-gap`. A developer types one line instead of orchestrating by hand.

3. **A `Stop` hook** (`.claude/hooks/require-tests.mjs`) that refuses to end a
   Claude Code turn when files under `src/` or `api/` changed and no test file
   changed with them. The test mandate is a gate, not a suggestion.

Test infrastructure was extended to three layers to make the mandate
satisfiable: Vitest `node` project for `*.test.ts`, Vitest `jsdom` project for
`*.test.tsx`, and Playwright for `e2e/*.spec.ts`.

## Consequences

**Accepted costs**

- The hook can fire on changes that genuinely need no test — a comment, a token
  value, a type-only edit. It reports the reason and the escape (stage nothing
  under `src/`, or set `SKIP_TEST_GATE=1` for one command) rather than being
  silently bypassable, so the escape is visible in the transcript.
- Playwright adds a browser download to the dev setup and the slowest part of
  `npm run verify`.
- Seven agent definitions and seven playbooks are documentation that must be
  kept true as the codebase changes. Stale role docs are worse than none.
- Process overhead on small changes, mitigated only by each agent being told
  explicitly to stay proportionate and get out of the way.

**Gains**

- Tests cannot be silently skipped by an agent that was not asked for them.
- A feature request reaches implementation with scope, structure and surface
  already decided, by roles that know this codebase's specific rules.
- The accessibility contract becomes load-bearing: tests query by role and
  accessible name, so a missing name breaks a test.

**Blast radius**

`CLAUDE.md`, `.claude/` (agents, commands, hooks, settings), `docs/`,
`vitest.config.ts` (now two projects), `package.json` (scripts and dev
dependencies), `playwright.config.ts`, `e2e/`, `src/test/`.

## Alternatives rejected

| Alternative | Why it lost |
| --- | --- |
| Instructions in `CLAUDE.md` alone | The failure mode being fixed is precisely an agent reading the instruction and not following it. No signal when skipped. |
| CI gate only | There is no remote yet, and feedback arrives after the work is handed back rather than before the turn ends. The `verify` script keeps the same gate runnable locally and drops into CI unchanged when a remote exists. |
| A `PreToolUse` hook blocking edits to `src/` until a test exists | Blocks the natural order of work — you often cannot write the test before the signature exists. `Stop` checks the end state, which is what actually matters. |
| Role docs with no subagents | Nothing invocable; a developer has to paste a playbook into context by hand, which they will not do. |
| One generalist "reviewer" agent | Collapses genuinely different judgements — scope, structure, risk, and exploitability are not the same question and conflating them produces shallow reviews. |
| Coverage thresholds | Line coverage rewards testing what is easy. The risk register in the QA playbook targets what actually breaks. Can be added later as a ratchet. |

## Revisit when

- A remote is added — the `verify` script becomes a CI workflow and the hook
  becomes the fast local half of a two-stage gate.
- The hook's false-positive rate becomes the reason people reach for
  `SKIP_TEST_GATE`. At that point tighten the change detection rather than
  removing the gate.
- A real backend arrives, which changes the security playbook's threat model
  from "latent" to "exploitable" for several items.
