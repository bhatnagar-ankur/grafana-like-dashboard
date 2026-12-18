/**
 * The gate. Everything else assumes this works.
 */

import { expect, test } from '@playwright/test'
import { signIn, TEST_USER } from './fixtures'

test.describe('authentication', () => {
  test('an unauthenticated visit is sent to login and returned afterwards', async ({ page }) => {
    await page.goto('/dashboards')

    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()

    await page.getByLabel('Email', { exact: true }).fill(TEST_USER)
    await page.getByLabel('Password', { exact: true }).fill('demo')
    await page.getByRole('button', { name: 'Log in' }).click()

    // Returned to where they were headed, not dumped on a default page.
    await expect(page).toHaveURL(/\/dashboards/)
    await expect(page.getByRole('heading', { name: 'BytePrism' })).toBeVisible()
  })

  test('a malformed email never reaches the dashboard', async ({ page }) => {
    await page.goto('/login')

    await page.getByLabel('Email', { exact: true }).fill('not-an-email')
    await page.getByLabel('Password', { exact: true }).fill('demo')
    await page.getByRole('button', { name: 'Log in' }).click()

    await expect(page.getByRole('alert')).toContainText('valid email address')
    await expect(page).toHaveURL(/\/login/)
  })

  test('a signed-in session survives a reload', async ({ page }) => {
    await signIn(page)
    await page.reload()

    await expect(page.getByRole('heading', { name: 'BytePrism' })).toBeVisible()
    await expect(page).not.toHaveURL(/\/login/)
  })
})
