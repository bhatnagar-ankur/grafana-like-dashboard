/**
 * Composition root.
 *
 * The scaffold injected a dashboard repository here. This app's data access is
 * the worker-backed query client instead: panels never import a transport, they
 * call `useQuery`, which talks to the one query client composed here. Swapping
 * the Worker for a real HTTP backend is a change to this seam and the query
 * client alone — the features stay untouched.
 */

export { query, defaultFaults, setFaults, getFaults } from '../shared/query/queryClient'
export type { FaultSettings } from '../shared/query/queryClient'
