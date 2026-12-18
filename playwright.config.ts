/**
 * E2E configuration.
 *
 * Playwright owns the dev server: `webServer` starts it and waits for the port,
 * so `npm run test:e2e` works from a cold checkout and nobody has to remember
 * to start Vite first. `reuseExistingServer` keeps a developer's running dev
 * server if there is one.
 *
 * Chromium only, on purpose. These tests exist to prove the journeys work, not
 * to sweep browser engines — cross-browser rendering is not the risk this
 * product has. Add a project here if that ever changes.
 */

import { defineConfig, devices } from '@playwright/test'

const PORT = 5173
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  webServer: {
    command: 'npm run dev',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
