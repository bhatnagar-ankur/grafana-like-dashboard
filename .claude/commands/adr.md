---
description: Record an architecture decision — architect writes a numbered ADR into docs/adr/
argument-hint: <the decision or the question to decide>
---

Record an architecture decision: **$ARGUMENTS**

### 1. Check it deserves an ADR

An ADR is for a decision that **constrains future work**: a contract, a seam, a
dependency, a persistence format, a performance trade-off. Not a routine
implementation choice — an ADR per function is noise that makes the real ones
unfindable.

If this does not deserve one, say so in a line and offer to answer the question
directly instead.

### 2. Find the next number

List `docs/adr/` and take the next sequential number. Check whether an existing
ADR covers or contradicts this — if one does, this may be a supersession, and
the old ADR's status must be updated to point at the new one.

### 3. Delegate to `architect`

Hand it the decision, the relevant code, and the ADR number. It fills in
`docs/templates/adr.md` and writes `docs/adr/NNNN-<slug>.md`.

Require real content in these two sections — they are what makes an ADR worth
having:

- **Rejected alternatives**, one line each on why it lost. An ADR without them
  is a note, not a decision.
- **Revisit when** — the condition that reopens this. "Not expected to change"
  is acceptable only with a reason.

### 4. Cross-check

If the decision changes a rule in `CLAUDE.md` §3 or a standing rejection in
`docs/playbooks/architect.md`, update that text in the same change. An ADR that
contradicts the instruction file leaves agents with two answers.

### Report

The ADR path, the decision in one sentence, and anything it now constrains that
was previously open. Do not commit or push.
