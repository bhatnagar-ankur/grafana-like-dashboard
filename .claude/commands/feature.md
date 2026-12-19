---
description: Build a feature through the full role chain — PM scope, architecture review, UX spec, implementation, tests, lead review
argument-hint: <what to build>
---

Build this feature end to end, using the role subagents: **$ARGUMENTS**

Read `CLAUDE.md` first if you have not this session.

Run the chain below. Scale it to the work — a one-line copy change does not need
six agents, and each agent is instructed to get out of the way when the change is
small. Use judgement, and say in one line which steps you are skipping and why.

### 1. Scope — `product-manager`

Hand it the request. You need back: what ships, what is explicitly out, numbered
testable acceptance criteria, the behaviour in every data state, and any open
question that genuinely needs the user.

**If it returns open questions that would change the work, stop and ask the
user before going further.** Do not guess past a real ambiguity.

### 2. Structure — `architect` (skip only if the change is contained in one
feature's `pages/` and touches no contract)

Hand it the scope. You need back a verdict plus conditions naming files, and the
blast radius. If it says a `PanelSpec` change is involved, the migration and its
test are now part of this work.

### 3. Surface — `ux-designer` (skip only if nothing user-facing changes)

Hand it the scope and the architect's conditions. You need back the states, the
tokens, the final copy strings, and the accessibility contract — the role and
accessible name of every control. Those names are what the tests will query, so
carry them into the implementation exactly.

### 4. Test strategy — `qa-engineer`

Hand it the scope and the design spec. You need back cases with expected
results, each assigned a layer and a priority, plus what is deliberately not
tested.

### 5. Implement

Write the code yourself, to the architect's conditions and the designer's spec.
Follow `CLAUDE.md` §3 layering and §4 conventions.

### 6. Tests — `test-engineer`

Hand it the QA plan. Tests ship in this change; the `Stop` hook will enforce it
regardless, so write them now rather than discovering the block later.

### 7. Verify

Run `npm run verify`. Fix what it reports. Never weaken a test to get green.

### 8. Review — `tech-lead`

Hand it the diff. Work through its **must fix** findings. Report the nits to the
user rather than silently acting on all of them.

If the change touches auth, user input rendering, `api/`, or `package.json`,
also run `security-reviewer`.

### Report

Tell the user: what shipped, what was deliberately left out, which tests were
written and what they catch, the `verify` result, and any finding you chose not
to act on. Do not commit or push.
