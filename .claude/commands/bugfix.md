---
description: Fix a bug the disciplined way — reproduce, failing regression test first, fix, verify, then hunt siblings
argument-hint: <the bug>
---

Fix this bug: **$ARGUMENTS**

Read `CLAUDE.md` first if you have not this session. The order below is not
optional — the regression test comes before the fix.

### 1. Reproduce

Find the actual failure before theorising. Read the code path, and where
possible reproduce it: run the relevant test, or drive the app with the preview
browser. Record the exact conditions — scope, device, region, range, forced
fault, theme.

If you cannot reproduce it, say so and ask the user for the missing conditions
rather than fixing something that might not be the bug.

### 2. Diagnose

Name the mechanism, not the symptom. "The fleet average includes devices whose
last sample is older than their reporting interval, because `isStale` is
evaluated after the aggregation" is a diagnosis. "Averages are wrong" is not.

If the mechanism suggests a structural problem, consult `architect` before
patching around it.

### 3. Failing regression test — `test-engineer`

Hand it the reproduction. It writes the test **and runs it against the unfixed
code**, confirming the failure. You need the actual failure output back.

A bug fix without a test that was observed failing is not finished. Do not skip
this to save a step, and do not accept a claim that it failed without the output.

### 4. Fix

The smallest change that addresses the mechanism. Resist the urge to refactor
the surrounding code in the same change — note it as a follow-up instead.

### 5. Verify

The regression test now passes. Then `npm run verify` — the whole suite, because
the fix may have been load-bearing for something else.

### 6. Siblings

The same mistake usually exists more than once. Grep for the pattern that caused
it — the same missing stale check, the same unvalidated parse, the same wrong
layer boundary. Report what you checked and whether it was clean.

### 7. Record

If the bug is worth remembering (a wrong-data bug, a migration failure, an
honesty failure), fill in `docs/templates/bug-report.md`. Routine bugs do not
need a file.

### Report

Tell the user: the mechanism, the fix, the test and its before/after result, the
siblings you checked, and the `verify` output. Do not commit or push.
