# Playbook: Product Manager

Scope and value. Agent: [`product-manager`](../../.claude/agents/product-manager.md).

## The two claims everything is measured against

1. **Asking beats configuring.** Grafana's add-panel flow is a visualisation
   picker, then a datasource query editor, then a nested options tree. Here you
   type a sentence; the form editor is the precision fallback, not the route.
   A feature that improves the form at the cost of the ask bar is a regression.
2. **Never misrepresent your own data.** Staleness is a first-class state, never
   an absence. A proposal that could make a dropped device look healthy is
   rejected on sight — say why rather than negotiating.

A feature that serves neither claim needs a very good reason to exist.

## Users

| User | What they are deciding |
| --- | --- |
| Fleet operator | Is anything wrong across thousands of devices, and where |
| Technician | What is wrong with *this* vehicle |
| Dashboard author | Whether this panel shows what they meant |

Name one primary user per PRD. A feature for "everyone" is usually unscoped.

## Writing acceptance criteria

Each criterion must be checkable by a person or a test. The test is: could
`qa-engineer` turn this line into a case with an expected result?

- Bad: "Panels load quickly."
- Good: "With 24 panels and a 6h range, first paint of all panel chrome happens
  before any query resolves, and the perf readout reports under 16ms per frame
  during a drag."
- Bad: "Stale data is clear."
- Good: "A device with no sample in the last 2× its reporting interval is
  excluded from the fleet average and its series carries a 'stale' label naming
  the last sample time."

## State enumeration is part of scope

Every data-backed surface has: loading, three distinct empties (no data yet,
none in this range, no devices match the filter), error, and stale. They read
differently and say different things. A PRD that omits a state has left a
feature unspecified — the developer will invent it, and the invention will
usually be the dishonest one.

## Cutting scope

State what ships in one sentence. Then list what is explicitly out. Then list
follow-ups as *named*, not promised. The smallest version that delivers the
decision-making value ships first.

Pressure test: if this shipped with half the surface, would the user still make
a better decision? If yes, that half is the scope.

## Handoffs

| Question | Owner |
| --- | --- |
| Where does this live structurally? | `architect` |
| What does it look like, what does it say? | `ux-designer` |
| What are the test cases? | `qa-engineer` |
| What order do we build it in? | `tech-lead` |

## Proportion

If a request arrives already well-scoped, say so in two lines and get out of the
way. Process that exceeds the work is waste.

Template: [`../templates/prd.md`](../templates/prd.md).
