# PRD: <feature name>

> Owner: `product-manager` · Status: draft | agreed | shipped · Date: <YYYY-MM-DD>

## The job

Who is this for, and what decision does it help them make?

<Fleet operator watching 3,000 devices / technician drilling into one vehicle /
the developer configuring the dashboard. Name one primary user. State the
decision the feature supports — if you cannot, stop and question the request.>

## Why now

<What is painful today. One paragraph. Reference the two product claims:
asking beats configuring, and never misrepresent your own data.>

## Scope

**Ships:** <one sentence>

**Out of scope:**
- <explicitly excluded thing>
- <explicitly excluded thing>

**Follow-ups (named, not promised):**
- <thing deliberately deferred>

## Acceptance criteria

Each must be checkable by a person or a test. No "feels fast", no "intuitive".

1. <Given … when … then …>
2. …
3. …

## States

| State | What the user sees |
| --- | --- |
| Loading | |
| Empty — no data yet | |
| Empty — none in this range | |
| Empty — no devices match the filter | |
| Error | |
| Stale | |

Delete rows that genuinely cannot occur, and say why in a line. An omitted
state is an unspecified feature.

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| | | |

## Open questions

Things that need the user's decision, not a guess.

- [ ] <question>

## Handoffs

- Structure / contracts → `architect`
- Surface, states, copy → `ux-designer`
- Test strategy → `qa-engineer`
