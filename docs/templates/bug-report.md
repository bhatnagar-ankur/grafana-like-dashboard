# Bug: <one-line symptom>

- **Severity:** blocks use | wrong data shown | degraded | cosmetic
- **Found by:** <agent / user / test>
- **Date:** <YYYY-MM-DD>

## Reproduction

1. <step>
2. <step>

**Expected:** <what should happen>
**Actual:** <what happens>

Scope at the time: fleet `<id>`, device `<id|none>`, region `<x|all>`,
range `<6h>`, forced fault `<none|slow|empty|error>`, theme `<light|dark>`.

## Severity reasoning

If the bug causes wrong data to be shown — a stale device counted as live, an
aggregate over a dropped series — it is at least "wrong data shown" regardless
of how rare it is. That is the failure this product exists to avoid.

## Root cause

<Filled in during the fix. The actual mechanism, not the symptom.>

## Regression test

- File: `<path>`
- Name: `<it('...')>`
- **Confirmed failing before the fix:** yes / no — <paste the failure>

A bug fix without a test that failed before it is not finished.

## Siblings

Other places the same mistake could exist. Grep for the pattern and list what
you checked.

- [ ] <checked path> — clean / also affected
