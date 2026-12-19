#!/usr/bin/env node
/**
 * require-tests — the test mandate, enforced.
 *
 * Registered as a `Stop` hook: when a turn is about to end, it checks whether
 * this session changed anything under `src/` or `api/` without changing a test
 * file. If so it exits 2, which blocks the stop and hands the reason back to
 * the agent, which then has to write the test.
 *
 * Why a Stop hook and not a PreToolUse one: you often cannot write a test
 * before the signature it tests exists. Blocking edits would fight the natural
 * order of work. Checking the end state is what actually matters.
 *
 * Two refinements keep the false-positive rate low enough that nobody reaches
 * for the escape hatch out of habit:
 *
 *   1. A baseline is written at SessionStart, so files that were already dirty
 *      when the session began are not blamed on this session.
 *   2. A source change whose diff is only comments or blank lines is exempt —
 *      documenting a function is not a behaviour change.
 *
 * Escape hatch, when a change genuinely needs no test:
 *     SKIP_TEST_GATE=1 claude …           (whole session)
 * It is deliberately visible rather than silent — see docs/adr/0001.
 *
 * Modes:
 *     node .claude/hooks/require-tests.mjs --baseline   # SessionStart
 *     node .claude/hooks/require-tests.mjs              # Stop
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const BASELINE = join('.claude', '.test-gate-baseline.json')

const SOURCE_RE = /^(src|api)\/.*\.(ts|tsx)$/
const TEST_RE = /(\.test\.tsx?|\.spec\.ts)$/
const TEST_SUPPORT_RE = /^(src\/test\/|e2e\/)/

function git(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return ''
  }
}

/** Every path with uncommitted work: unstaged, staged, or untracked. */
function changedPaths() {
  const out = new Set()
  const add = (text) => {
    for (const line of text.split('\n')) {
      const path = line.trim()
      if (path) out.add(path.replace(/\\/g, '/'))
    }
  }
  add(git(['diff', '--name-only']))
  add(git(['diff', '--cached', '--name-only']))
  add(git(['ls-files', '--others', '--exclude-standard']))
  return [...out]
}

function hashOf(path) {
  if (!existsSync(path)) return 'absent'
  try {
    return createHash('sha1').update(readFileSync(path)).digest('hex')
  } catch {
    return 'unreadable'
  }
}

function isSource(path) {
  return SOURCE_RE.test(path) && !TEST_RE.test(path) && !TEST_SUPPORT_RE.test(path)
}

function isTest(path) {
  return TEST_RE.test(path) || TEST_SUPPORT_RE.test(path)
}

/**
 * True when every added or removed line in this file is a comment or blank.
 * An untracked file is never exempt — all of it is new.
 */
function commentOnly(path) {
  const tracked = git(['ls-files', '--error-unmatch', path]).trim() !== ''
  if (!tracked) return false

  const diff = git(['diff', '-U0', 'HEAD', '--', path])
  if (!diff) return false

  const lines = diff
    .split('\n')
    .filter((l) => (l.startsWith('+') || l.startsWith('-')) && !l.startsWith('+++') && !l.startsWith('---'))
    .map((l) => l.slice(1).trim())
    .filter((l) => l !== '')

  if (lines.length === 0) return false
  return lines.every((l) => l.startsWith('//') || l.startsWith('/*') || l.startsWith('*') || l.startsWith('*/'))
}

// --- SessionStart: remember what was already dirty, so this session is only
// blamed for what it actually touched.
if (process.argv.includes('--baseline')) {
  try {
    const snapshot = Object.fromEntries(changedPaths().map((p) => [p, hashOf(p)]))
    mkdirSync(dirname(BASELINE), { recursive: true })
    writeFileSync(BASELINE, JSON.stringify({ at: Date.now(), files: snapshot }, null, 2))
  } catch {
    // A missing baseline only makes the gate stricter, never broken.
  }
  process.exit(0)
}

// --- Stop: the gate itself.
let input = ''
try {
  input = readFileSync(0, 'utf8')
} catch {
  /* no stdin — treat as an empty payload */
}

let payload = {}
try {
  payload = input ? JSON.parse(input) : {}
} catch {
  payload = {}
}

// Already blocked once this turn — let it stop, or the session loops forever.
if (payload.stop_hook_active) process.exit(0)

if (process.env.SKIP_TEST_GATE === '1') process.exit(0)

let baseline = {}
if (existsSync(BASELINE)) {
  try {
    baseline = JSON.parse(readFileSync(BASELINE, 'utf8')).files ?? {}
  } catch {
    baseline = {}
  }
}

const touchedThisSession = changedPaths().filter((p) => baseline[p] === undefined || baseline[p] !== hashOf(p))

const sourceChanged = touchedThisSession.filter(isSource)
const testChanged = touchedThisSession.filter(isTest)

if (sourceChanged.length === 0 || testChanged.length > 0) process.exit(0)

const behavioural = sourceChanged.filter((p) => !commentOnly(p))
if (behavioural.length === 0) process.exit(0)

const list = behavioural.map((p) => `  - ${p}`).join('\n')

process.stderr.write(
  `BLOCKED by .claude/hooks/require-tests.mjs — tests ship with the change (CLAUDE.md §2.1).

These source files changed with no accompanying test:
${list}

Write the tests now, at the right layer:
  - pure logic, stores, schemas, workers -> a *.test.ts beside the source   (npm run test:unit)
  - a component, hook, or user interaction -> a *.test.tsx beside the source (npm run test:component)
  - a journey across the whole app -> an e2e/*.spec.ts                       (npm run test:e2e)

For a bug fix, the regression test must be observed failing before the fix.

The 'test-engineer' subagent writes these; 'qa-engineer' decides what to cover.
See docs/playbooks/test-engineer.md for the patterns and the available helpers
(src/test/factories.ts, src/test/setup.ts, e2e/fixtures.ts).

If this change genuinely needs no test (a comment, a token value, a config
tweak), say so to the user and ask them to re-run with SKIP_TEST_GATE=1.
Do not edit, disable, or route around this hook.
`,
)
process.exit(2)
