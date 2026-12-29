import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('a stranger is sent to the sign-in page', async ({ page }) => {
  await page.goto('/library')
  await expect(page).toHaveURL(/\/sign-in$/)
  await expect(page.getByRole('heading', { name: 'Ask. Then see where it says so.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible()
})

test('a provider that does not answer says so and can be tried again', async ({ page }) => {
  await page.route('**/api/auth/sign-in/social', (route) => route.fulfill({ status: 500, json: {} }))
  await page.goto('/sign-in')
  await page.getByRole('button', { name: 'Continue with GitHub' }).click()
  await expect(page.getByRole('alert')).toContainText('GitHub did not answer')
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeEnabled()
})

test('the account menu closes on Escape and signs out', async ({ page }) => {
  await signIn(page)
  await page.goto('/library')
  const account = page.getByRole('button', { name: 'Account' })
  await account.click()
  await expect(page.getByText('Signed in with Google')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Signed in with Google')).toBeHidden()
  await expect(account).toBeFocused()

  await account.click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
  await page.goto('/library')
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('the balance shows 31 answers, 16 lit bars and the local reset time', async ({ page }) => {
  await signIn(page, 9)
  await page.goto('/library')
  const quota = page.getByRole('button', { name: '31 free AI answers left today' })
  await expect(quota.locator('[aria-hidden] > span:not(.opacity-30)')).toHaveCount(16)
  await quota.click()
  await expect(page.getByText('Free AI answers, back at 07:00')).toBeVisible()
})
