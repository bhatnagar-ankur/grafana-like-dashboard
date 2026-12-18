# Design spec: <surface>

> Owner: `ux-designer` · Date: <YYYY-MM-DD>

## Closest existing pattern

<Which existing control or surface this resembles, and where it lives. A new
control that does not resemble its neighbours is a bug.>

## Layout

- Placement: <where in the page / grid>
- Size: <control height, min 32px chrome / 44px primary input>
- Spacing: <gap and padding, in the existing scale>
- Responsive: <behaviour below `lg`; grid reflow 12 → 4 columns>

## States

| State | Treatment | Copy |
| --- | --- | --- |
| Default | | |
| Hover | | |
| Focus-visible | | |
| Active / pressed | | |
| Disabled | | |
| Loading | | |
| Empty — no data yet | | |
| Empty — none in range | | |
| Empty — no match for filter | | |
| Error | | |
| Stale | | |

Stale gets its own visible treatment. Never a dimmed version of live.

## Tokens

Name every token used. No hex values. Specify light **and** dark if you
introduce anything new.

| Element | Token |
| --- | --- |
| Background | `var(--color-surface)` |
| Text | `var(--color-ink)` / `var(--color-muted)` |
| Border | `var(--color-line)` |
| Accent | `var(--color-accent)` |

## Copy

Final strings, literal. Sentence case. No exclamation marks, no "Oops". An error
says what happened and what to do next; an empty state says why it is empty and
offers the next action.

| Key | String |
| --- | --- |
| | |

## Accessibility contract

This section is load-bearing: component and E2E tests query by role and
accessible name, so these names are the test contract.

| Control | Role | Accessible name | ARIA state |
| --- | --- | --- | --- |
| | | | |

- Tab order: <sequence>
- Escape behaviour: <what it closes, where focus returns>
- Contrast: <4.5:1 text / 3:1 UI boundary, against which token>
- Screen reader announcement: <what `aria-live` says, if anything>

## Follow-ups

Problems noticed elsewhere, one line each. Not part of this change.
