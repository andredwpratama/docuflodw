import { expect, type Page, test } from '@playwright/test'
import fast from '../docs/design/fixtures/fast-scan.json' with { type: 'json' }
import { seedSample, setAi, signIn } from './helpers'

const giant = (page: Page) => page.locator('[data-giant]')
const source = (page: Page, n: number) => page.locator(`[data-source="${n}"]`)

async function open(page: Page, used = 9) {
  await signIn(page, used)
  const { documentId } = await seedSample(page)
  await page.goto(`/documents/${documentId}/ask`)
  await expect(giant(page)).toHaveText('90 days')
  return documentId
}
async function ask(page: Page, question: string, mode: 'Fast scan' | 'Deep analysis') {
  await page.getByRole('radio', { name: mode }).check()
  await page.getByLabel('Ask this document').fill(question)
  await page.keyboard.press('Enter')
}
const left = (page: Page, n: number) =>
  expect(page.getByRole('button', { name: `${n} AI answers left today` })).toBeVisible()

/** How far the ribbon starts from the top of the visible part of its passage. */
const gap = (page: Page, n: number) =>
  page.evaluate((number) => {
    const text = document.querySelector('[aria-label="Document text"]')!.getBoundingClientRect()
    const band = document.querySelector(`[data-p="${number}"]`)!.getBoundingClientRect()
    const stage = document.querySelector('main')!.getBoundingClientRect()
    const d = document.querySelector(`[data-ribbon="${number}"]`)!.getAttribute('d')!
    const y = Number(/^M[\d.-]+ ([\d.-]+)/.exec(d)![1]) + stage.top
    const visible = Math.max(text.top, Math.min(Math.min(text.bottom, stage.bottom), band.top))
    return Math.abs(y - visible)
  }, n)

test('Fast scan gives every answer of the fixture and spends nothing', async ({ page }) => {
  test.setTimeout(90_000)
  await open(page)
  for (const c of fast.cases) {
    await ask(page, c.question, 'Fast scan')
    const article = page.getByRole('article')
    await expect(article.getByRole('heading', { name: c.question, exact: true })).toBeVisible()
    if (c.status === 'missing') {
      await expect(article.getByText('Not in here')).toBeVisible()
      continue
    }
    if (c.big) await expect(giant(page)).toHaveText(c.big)
    else await expect(giant(page)).toHaveCount(0)
    await expect(article.getByText(c.quote!.text)).toBeVisible()
    await expect(source(page, c.quote!.paragraph)).toHaveAttribute('aria-pressed', 'true')
  }
  await left(page, 31)
})

test('Deep analysis reads, answers, points at its sources and costs one', async ({ page }) => {
  await open(page)
  await setAi(page, 'ok', 1_000)
  await ask(page, 'What happens if we pay late?', 'Deep analysis')
  await expect(page.getByText('Reading 2 paragraphs')).toBeVisible()
  await expect(page.locator('[data-bar="reading"]')).toHaveCount(2)
  await expect(giant(page)).toHaveText('1.5%')
  await left(page, 30)
  await expect(source(page, 11)).toBeVisible()
  await expect(page.locator('[data-p="11"]')).toBeInViewport()
  // It is still there after a reload.
  await page.reload()
  await expect(giant(page)).toHaveText('1.5%')
})

test('the ribbon follows scrolling, resizing and the chosen source', async ({ page }) => {
  await open(page)
  await expect.poll(() => gap(page, 17)).toBeLessThan(1.5)
  const text = page.getByRole('region', { name: 'Document text' })
  await text.hover()
  await page.mouse.wheel(0, 70)
  await expect.poll(() => gap(page, 17)).toBeLessThan(1.5)
  await page.mouse.wheel(0, -4_000)
  await expect.poll(() => gap(page, 17)).toBeLessThan(1.5)
  await source(page, 18).click()
  await expect(source(page, 18)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-p="18"]')).toBeInViewport()
  await page.setViewportSize({ width: 1180, height: 820 })
  await expect.poll(() => gap(page, 18)).toBeLessThan(1.5)
  await expect(page.locator('[data-p="18"]')).toBeInViewport()
})

test('a question the document does not answer can go on to Deep analysis', async ({ page }) => {
  await open(page)
  await ask(page, 'What happens if we pay late?', 'Fast scan')
  await expect(page.getByText('Not in here')).toBeVisible()
  await page.getByRole('button', { name: /^Show paragraph 18/ }).click()
  await expect(page.locator('[data-p="18"]')).toBeInViewport()
  await page.getByRole('button', { name: 'Try Deep analysis' }).click()
  await expect(giant(page)).toHaveText('1.5%')
  // It replaced the first answer.
  await page.reload()
  await expect(page.getByText('Asked before').locator('..').getByRole('button')).toHaveCount(2)
})

test('a silent AI costs nothing and offers two ways on', async ({ page }) => {
  await open(page)
  await setAi(page, 'quiet')
  await ask(page, 'What does an emergency call-out cost?', 'Deep analysis')
  await expect(page.getByRole('alert')).toContainText('The AI went quiet')
  await left(page, 31)
  await setAi(page, 'bad-json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert')).toContainText('no answer was used up')
  await page.getByRole('button', { name: 'Use Fast scan' }).click()
  await expect(giant(page)).toHaveText('$185')
  await left(page, 31)
})

test('a lost connection keeps the question', async ({ page }) => {
  await open(page)
  await page.route('**/ask', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  )
  await ask(page, 'What happens if we pay late?', 'Deep analysis')
  await expect(page.getByRole('alert')).toContainText('not saved yet')
  await page.unroute('**/ask')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(giant(page)).toHaveText('1.5%')
  await page.reload()
  await expect(giant(page)).toHaveText('1.5%')
})

test('with no answers left only Fast scan can be used', async ({ page }) => {
  await open(page, 40)
  await expect(page.getByRole('radio', { name: 'Deep analysis' })).toBeDisabled()
  await expect(page.getByRole('radio', { name: 'Fast scan' })).toBeChecked()
  await expect(page.getByText('used up until 07:00')).toBeVisible()
  await expect(page.getByText('AI back at 07:00')).toBeVisible()
})

test('editing the text takes the sources from earlier answers', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Edit text' }).click()
  const text = page.getByLabel(/Leave a blank line/)
  await expect(page.getByLabel('Ask this document')).toBeDisabled()
  await text.fill((await text.inputValue()).replace('giving 90 days', 'giving 45 days'))
  await page.getByRole('button', { name: 'Save text' }).click()
  await expect(page.getByText('Answered from an earlier version of the text')).toBeVisible()
  await expect(page.locator('[data-source]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Ending the agreement' })).toBeAttached()
  await page.getByRole('radio', { name: 'Fast scan' }).check()
  await page.getByRole('button', { name: 'Ask again' }).click()
  await expect(source(page, 17)).toBeVisible()
  await page.reload()
  await expect(page.locator('[data-p="17"]')).toContainText('45 days')
})

test('an unchanged edit keeps the sources, and a change made elsewhere is not overwritten', async ({
  page,
}) => {
  const id = await open(page)
  await page.getByRole('button', { name: 'Edit text' }).click()
  await page.getByRole('button', { name: 'Save text' }).click()
  await expect(source(page, 17)).toBeVisible()

  await page.getByRole('button', { name: 'Edit text' }).click()
  const meta = {
    textVersion: 1,
    pages: null,
    paragraphs: 1,
    characters: 4,
    opening: 'New.',
    marks: { headings: [], pages: [] },
  }
  const other = await page.request.put(`/api/documents/${id}/text`, {
    headers: { 'content-type': 'text/plain', origin: 'http://localhost:5182' },
    data: `${JSON.stringify(meta)}\nNew.`,
  })
  expect(other.ok()).toBe(true)
  await page.getByLabel(/Leave a blank line/).fill('My own text.')
  await page.getByRole('button', { name: 'Save text' }).click()
  await expect(page.getByRole('alert')).toContainText('another tab')
  await expect(page.getByLabel(/Leave a blank line/)).toHaveValue('My own text.')
})

test('clearing the questions can be undone', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Clear questions' }).click()
  await expect(page.getByRole('heading', { name: 'What do you need to know?' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(giant(page)).toHaveText('90 days')
  await page.reload()
  await expect(giant(page)).toHaveText('90 days')
  await page.getByRole('button', { name: 'Clear questions' }).click()
  await page.getByRole('button', { name: /\?$/ }).first().click()
  await expect(page.getByRole('article')).toBeVisible()
})

test('a removed document can be restored from the page', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByRole('heading', { name: 'Removed' })).toBeVisible()
  await expect(page.getByLabel('Ask this document')).toBeDisabled()
  await page.getByRole('button', { name: 'Restore document' }).click()
  await expect(source(page, 17)).toBeVisible()
  await page.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('link', { name: 'Go to library' }).click()
  await expect(page.getByRole('heading', { name: 'An empty shelf' })).toBeVisible()
})

test('the answer can be copied with its paragraphs', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  await page.getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('[paragraph 17]')
})

test("someone else's document is not there", async ({ page }) => {
  const id = await open(page)
  await signIn(page)
  await page.goto(`/documents/${id}/ask`)
  await expect(page.getByRole('heading', { name: 'Nothing here' })).toBeVisible()
})
