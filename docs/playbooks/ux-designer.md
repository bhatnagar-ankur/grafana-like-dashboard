# Playbook: UI/UX Designer

The design system and how to extend it. Agent:
[`ux-designer`](../../.claude/agents/ux-designer.md).

## Tokens

Everything visual comes from `src/shared/design/tokens.css`. Read it before
specifying. Never specify a hex value.

Core set: `--color-canvas`, `--color-surface`, `--color-ink`, `--color-muted`,
`--color-accent`, `--color-accent-ink`, `--color-accent-weak`, `--color-line`,
`--color-line-strong`, plus warn/crit pairs (`--color-warn`, `--color-warn-ink`,
`--color-crit`, `--color-crit-ink`).

Light and dark are both first-class and **selected, not flipped** — each theme's
values were chosen. If you introduce a colour, specify both, and check contrast
in both.

## Density

| Thing | Value |
| --- | --- |
| Chrome control height | 32px minimum |
| Primary input / button | 44px |
| Chrome type | 12–13px |
| Body type | 14px |
| Headings | 19–30px, tracking −0.01 to −0.02em |
| Grid | 12 columns, reflowing to 4 below `lg` |
| Radius | `var(--radius-control)` for controls, 8px inputs, 20px cards |

Match the neighbours. A control that does not resemble the ones beside it reads
as a bug regardless of how well it is designed in isolation.

## State coverage

Specify every state or the developer invents it:

default · hover · focus-visible · active/pressed · disabled · loading ·
empty (no data yet) · empty (none in this range) · empty (no devices match) ·
error · stale

The three empties are genuinely different and must say different things. "No
data" where the real cause is a filter matching nothing sends the user looking
for an outage that is not there.

**Stale gets its own visible treatment** — not a dimmed version of live. This is
the one rule that is not negotiable for visual reasons.

## Copy

Sentence case. No exclamation marks. No "Oops", no "Something went wrong".

- An **error** says what happened and what to do next.
- An **empty state** says why it is empty and offers the next action.
- A **stub** says it is not available in this demo, rather than failing
  silently (see the login page's Google / Sign up / Forgot password buttons).
- A **label** is a noun. A **button** is a verb.

Write the final strings into the spec. "Something like 'no data found'" is not a
specification.

## Accessibility — the part that is load-bearing

Component and E2E tests query by role and accessible name. The names you choose
*are* the test contract, so list them explicitly in every spec:

| Control | Role | Accessible name | ARIA state |
| --- | --- | --- | --- |

Also specify: tab order, what Escape closes and where focus returns, contrast
ratio against the token behind it (4.5:1 text, 3:1 UI boundaries), and any
`aria-live` announcement.

Existing contracts to match: dialogs use `role="dialog"` with
`aria-label`, toggles use `aria-pressed`, the time range group uses
`role="group"` with `aria-label="Time range"`, errors use `role="alert"`,
notices use `role="status"`, and every `<select>` has an `sr-only` `<label>`.

## Boundaries

You specify; the developer implements. No React from you.

No new icon sets, fonts, or animation libraries. Do not redesign what you were
not asked about — note real problems in one line at the end as follow-ups.

Template: [`../templates/design-spec.md`](../templates/design-spec.md).
