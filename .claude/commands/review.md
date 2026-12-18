---
description: Review the current diff with tech-lead, QA and security against the definition of done
argument-hint: [files or branch to review, defaults to the working diff]
---

Review the current change against the definition of done.

Target: **$ARGUMENTS** — if empty, review the working diff (`git diff` plus
`git diff --staged`, and untracked files under `src/`, `api/` and `e2e/`).

Read `docs/templates/definition-of-done.md` first.

### 1. Establish the diff

Run the git commands and read the actual changed files. Do not review from a
description — descriptions omit exactly the things reviews are for.

If the diff is empty, say so and stop.

### 2. Run the reviewers in parallel

Launch these together, each with the diff and the list of changed files:

- **`tech-lead`** — correctness, whether the tests could actually fail,
  layering, data honesty, conventions, scope creep.
- **`qa-engineer`** — risk coverage: which of the standing risks this change
  touches, and whether any is now untested. Edge cases the author missed.
- **`security-reviewer`** — only if the diff touches auth, rendering of user or
  model input, `api/`, client storage, or `package.json`. Skip it otherwise and
  say you did.

### 3. Consolidate

Merge the findings. Where two agents raise the same thing, report it once.
Drop anything that is not anchored to a line in the diff.

Rank by severity and split:

- **Must fix** — wrong behaviour, a test that cannot fail, a broken layering
  rule, a missing migration, an exploitable finding, a missing accessible name.
- **Nits** — style, naming, proportion.

### 4. Check the gate

Run `npm run verify` and report the result as part of the review. A review that
did not run the suite is incomplete.

### Report

Findings in one list, most severe first, each with file, line, what is wrong,
and the concrete failure it causes. Then a one-line verdict: ready to merge, or
what blocks it.

Ask the user whether to apply the must-fix items. Do not apply them unasked, and
do not commit, push, or merge.

If nothing is wrong, say so in one line. Do not manufacture findings.
