/** Every screen at desktop and phone width: no accessibility findings, nothing wider than the window. */
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { seedLibrary, seedSample, setAi, signIn } from './helpers'

const SHOTS = process.env['SHOTS']

async function check(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(450)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` })
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(wider).toBeLessThanOrEqual(0)
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 900, height: 900 },
  { width: 390, height: 844 },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport })
    const phone = viewport.width < 768

    test('pages without a sign-in', async ({ page }) => {
      await page.goto('/sign-in')
      await check(page, 'sign-in')
      await page.goto('/security')
      await check(page, 'security')
      await page.goto('/privacy')
      await check(page, 'privacy')
    })

    test('library', async ({ page }) => {
      await signIn(page)
      await page.goto('/library')
      await expect(page.getByRole('heading', { name: 'An empty shelf' })).toBeVisible()
      await check(page, 'library-empty')
      await seedLibrary(page)
      await page.reload()
      await expect(page.getByRole('article')).toHaveCount(6)
      await check(page, 'library')
    })

    test('ask', async ({ page }) => {
      await signIn(page)
      const { documentId } = await seedSample(page)
      await page.goto(`/documents/${documentId}/ask`)
      await expect(page.locator('[data-giant]')).toHaveText('90 days')
      await check(page, 'ask')
      const field = page.getByLabel('Ask this document')
      await page.getByRole('radio', { name: 'Fast scan' }).check()
      await field.fill('What happens if we pay late?')
      await page.keyboard.press('Enter')
      await expect(page.getByText('Not in here').first()).toBeVisible()
      await check(page, 'ask-missing')
      await setAi(page, 'quiet')
      await page.getByRole('button', { name: 'Try Deep analysis' }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await check(page, 'ask-failed')
      if (phone) {
        await page.getByRole('button', { name: 'Document' }).click()
        await check(page, 'ask-document')
      }
      await page.getByRole('button', { name: 'Edit text' }).click()
      await check(page, 'ask-edit')
      await page.getByRole('button', { name: 'Cancel' }).click()
      await page.getByRole('button', { name: 'Remove' }).click()
      await expect(page.getByRole('heading', { name: 'Removed' })).toBeVisible()
      await check(page, 'ask-removed')
      await page.getByRole('button', { name: 'Restore document' }).click()
      if (phone) await page.getByRole('button', { name: 'Answer' }).click()
      await page.getByRole('button', { name: 'Clear questions' }).click()
      await expect(page.getByRole('heading', { name: 'What do you need to know?' })).toBeVisible()
      await check(page, 'ask-empty')
      // The toast has come to rest by now, above the question form.
      const toast = await page.locator('.toast').boundingBox()
      const form = await page.locator('form').last().boundingBox()
      if (phone) expect(toast!.y + toast!.height).toBeLessThanOrEqual(form!.y)
    })

    test('extract', async ({ page }) => {
      await signIn(page)
      const { documentId } = await seedSample(page, true)
      await page.goto(`/documents/${documentId}/extract`)
      await expect(page.getByRole('row')).toHaveCount(7)
      await check(page, 'extract')
      await page.getByRole('button', { name: 'Export' }).click()
      await check(page, 'extract-export')
      await page.keyboard.press('Escape')
      await page.getByRole('radio', { name: 'Document' }).check()
      await expect(page.getByRole('heading', { name: 'Pull rows out of prose' })).toBeVisible()
      await check(page, 'extract-empty')
      await setAi(page, 'ok', 2_500)
      await page.getByRole('button', { name: 'Extract 3 fields' }).click()
      await expect(page.getByRole('heading', { name: 'Reading' })).toBeVisible()
      await check(page, 'extract-reading')
      await expect(page.getByRole('row')).toHaveCount(2)
      await check(page, 'extract-document')
      const other = await seedSample(page, false)
      await setAi(page, 'quiet')
      await page.goto(`/documents/${other.documentId}/extract`)
      await page.getByRole('radio', { name: 'Document' }).check()
      await page.getByRole('button', { name: 'Extract 3 fields' }).click()
      await expect(page.getByRole('alert')).toBeVisible()
      await check(page, 'extract-failed')
      await page.request.post('/api/dev/usage', { data: { answers: 40 } })
      await page.reload()
      await expect(page.getByText('07:00').first()).toBeVisible()
      await check(page, 'extract-used-up')
    })
  })
}

test('with reduced motion nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signIn(page)
  const { documentId } = await seedSample(page)
  await setAi(page, 'ok', 800)
  await page.goto(`/documents/${documentId}/ask`)
  await page.getByLabel('Ask this document').fill('What happens if we pay late?')
  await page.keyboard.press('Enter')
  await expect(page.locator('.spin')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('.flow')).toHaveCSS('animation-name', 'fade')
})
