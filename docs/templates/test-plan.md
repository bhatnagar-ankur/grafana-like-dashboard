# Test plan: <change / feature>

> Owner: `qa-engineer` · Implemented by: `test-engineer` · Date: <YYYY-MM-DD>

## Risk assessment

What could go wrong, and what it costs the user when it does. BytePrism's
defining risk is misrepresenting its own data — a dashboard that makes a dropped
device look healthy costs a depot visit. Weight accordingly.

| Risk | Likelihood | Cost if it happens |
| --- | --- | --- |
| | | |

## Cases

| # | Case | Expected result | Layer | Priority |
| --- | --- | --- | --- | --- |
| 1 | | | unit / component / e2e | must / should / nice |

Layer rule: the lowest layer that can prove the behaviour. Pure logic → unit.
Needs the DOM or a user event → component. Crosses the whole app → e2e.
Justify any case placed above the lowest layer that could prove it.

## Already covered

Tests that exist and cover part of this. Do not duplicate them.

- `path/to/existing.test.ts` — <what it covers>

## Not testing

| Not tested | Why |
| --- | --- |
| | |

## Exploratory findings

Anything already broken that you found while analysing. Each with a
reproduction.

- **<finding>** — repro: <steps>. Expected <x>, got <y>.
