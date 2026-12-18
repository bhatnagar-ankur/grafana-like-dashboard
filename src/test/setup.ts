/**
 * Component test setup — runs before every `*.test.tsx`.
 *
 * jsdom implements the DOM but not the browser APIs this app leans on:
 * matchMedia (theme detection), ResizeObserver (the panel grid and uPlot),
 * and IndexedDB (dashboard persistence). Shimming them here rather than in
 * each test keeps the shims consistent and keeps tests honest about what they
 * are actually exercising.
 *
 * Also resets the three singletons that leak between tests: the DOM, Web
 * Storage, and any fake timers a test installed.
 */

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// --- matchMedia: the theme store reads prefers-color-scheme on init.
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}

// --- ResizeObserver: the grid and every chart wrapper observe their box.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

// --- Canvas: uPlot asks for a 2d context on mount. jsdom has no canvas
// backend, so give it an inert one. Tests must not assert on drawn pixels —
// assert on the data that went in, or the accessible description that came out.
if (typeof HTMLCanvasElement !== 'undefined' && !HTMLCanvasElement.prototype.getContext) {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
