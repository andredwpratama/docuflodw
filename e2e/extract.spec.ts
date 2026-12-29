import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'
import { seedSample, setAi, signIn } from './helpers'

async function open(page: Page, extraction = true, used = 9) {
  await signIn(page, used)
  const { documentId } = await seedSample(page, extraction)
  await page.goto(`/documents/${documentId}/extract`)
  await expect(page.getByRole('heading', { name: 'Cold store maintenance agreement' })).toBeVisible()
  return documentId
}
const summary = (page: Page, text: string) =>
  expect(page.getByRole('heading', { name: text, exact: true })).toBeVisible()
const cell = (page: Page, name: string) => page.getByRole('button', { name })

/** Settles both values to check: $1,180 and a blank first visit. */
async function settleBoth(page: Page) {
  await summary(page, '6 rows, 42 values, 2 to check')
  await page.getByRole('button', { name: 'Use $1,180' }).click()
  await summary(page, '6 rows, 42 values, 1 to check')
  await expect(page.getByText('You settled this value.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next to check' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('D-01, First visit', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Leave blank' }).click()
  await summary(page, '6 rows, 42 values, all checked')
}

test('every value is checked, and stays so after a second run and a reload', async ({ page }) => {
  await open(page)
  await settleBoth(page)
  await page.getByRole('checkbox', { name: 'Only rows to check' }).check()
  await expect(page.getByText('Every value is checked')).toBeVisible()

  await page.getByRole('button', { name: 'Extract again' }).click()
  await expect(page.getByRole('heading', { name: 'Reading' })).toBeVisible()
  await summary(page, '6 rows, 42 values, all checked')
  await expect(page.getByRole('button', { name: '29 AI answers left today' })).toBeVisible()
  await expect(cell(page, 'C-02, Annual fee: $1,180')).toBeVisible()
  await page.reload()
  await summary(page, '6 rows, 42 values, all checked')
})

test('a value is shown with its passage', async ({ page }) => {
  await open(page)
  const stage = page.getByRole('region', { name: 'Check a value' })
  await expect(stage).toContainText('Page 4, paragraph 23')
  await expect(stage.locator('mark')).toHaveText('$1,180')
  await cell(page, 'F-01, Location: loading bay').click()
  await expect(stage).toContainText('Found word for word in paragraph 20.')
  await expect(stage.locator('mark')).toHaveText('loading bay')
  await page.getByRole('checkbox', { name: 'Only rows to check' }).check()
  await expect(page.getByRole('row')).toHaveCount(3)
})

test('exports carry the open values by name', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  const exported = async (name: string) => {
    await page.getByRole('button', { name: 'Export' }).click()
    await expect(page.getByText('2 values still need a check.')).toBeVisible()
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name }).click(),
    ])
    return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') }
  }
  const csv = await exported('Download CSV')
  expect(csv.name).toBe('Cold store maintenance agreement.csv')
  expect(
    csv.text.startsWith('\uFEFFUnit,Type,Location,Alarm,Serviced,First visit,Annual fee,To check\r\n'),
  ).toBe(true)
  expect(csv.text).toContain(
    'C-02,walk-in chiller,dispatch,7 °C,every 6 months,15 February 2027,"$1,810",Annual fee',
  )
  const json = JSON.parse((await exported('Download JSON')).text)
  expect(json).toHaveLength(6)
  expect(json[5]['To check']).toEqual(['First visit'])

  await page.getByRole('button', { name: 'Export' }).click()
  await page.getByRole('button', { name: 'Copy rows for a spreadsheet' }).click()
  await expect(page.getByText('6 rows copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    'D-01\tdisplay chiller\tshop counter\t7 °C\tevery 12 months\t\t$640',
  )
})

test('fields can be added, removed and brought back', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Add field' }).click()
  await expect(page.getByLabel('Field name').last()).toBeFocused()
  await page.keyboard.type('Colour')
  await expect(page.getByText('Fields changed since the last run.')).toBeVisible()
  await expect(cell(page, 'F-01, Colour: Extract again')).toBeVisible()
  await summary(page, '6 rows, 42 values, 2 to check')
  await page.getByRole('button', { name: 'Remove field Colour' }).click()
  await expect(page.getByText('Fields changed')).toHaveCount(0)

  await page.getByRole('button', { name: 'Remove field Annual fee' }).click()
  await summary(page, '6 rows, 36 values, 1 to check')
  await page.getByRole('button', { name: 'Undo' }).click()
  await summary(page, '6 rows, 42 values, 2 to check')
  await page.waitForResponse((r) => r.request().method() === 'PUT' && r.ok())
  await page.reload()
  await summary(page, '6 rows, 42 values, 2 to check')
})

test('a first run on the whole document gives one row', async ({ page }) => {
  await open(page, false)
  await expect(page.getByRole('heading', { name: 'Pull rows out of prose' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Extract 3 fields' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Document' }).check()
  await page.getByLabel('Field name').nth(1).fill('Notice')
  await page.getByLabel('Type of Notice').selectOption('Text')
  await page.getByLabel('Field name').nth(2).fill('Annual fee')
  await page.getByRole('button', { name: 'Extract 3 fields' }).click()
  await summary(page, '1 row, 3 values, all checked')
  await expect(cell(page, '1 February 2027, Notice: 90 days')).toBeVisible()
  // The other table is untouched, and this one is what opens next time.
  await page.getByRole('radio', { name: 'Item' }).check()
  await expect(page.getByRole('heading', { name: 'Pull rows out of prose' })).toBeVisible()
  await page.reload()
  await summary(page, '1 row, 3 values, all checked')
})

test('a failed run costs nothing and keeps the table', async ({ page }) => {
  await open(page)
  await setAi(page, 'quiet')
  await page.getByRole('button', { name: 'Extract again' }).click()
  await expect(page.getByRole('alert')).toContainText('The AI went quiet')
  await summary(page, '6 rows, 42 values, 2 to check')
  await expect(page.getByRole('button', { name: '31 AI answers left today' })).toBeVisible()
  await setAi(page, 'ok')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: '29 AI answers left today' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('needs two answers, and says when the text has changed', async ({ page }) => {
  const id = await open(page, true, 39)
  await expect(page.getByRole('button', { name: 'Extract again' })).toBeDisabled()
  await expect(page.getByText('You have 1 left until 07:00.')).toBeVisible()
  await page.request.post('/api/dev/usage', { data: { answers: 0 } })
  await page.goto(`/documents/${id}/ask`)
  await page.getByRole('button', { name: 'Edit text' }).click()
  const text = page.getByLabel(/Leave a blank line/)
  await text.fill(`First.\n\n${await text.inputValue()}`)
  await page.getByRole('button', { name: 'Save text' }).click()
  await page.getByRole('link', { name: 'Extract' }).click()
  await expect(page.getByText(/^The text changed since this run\. Uses/)).toBeVisible()
})

test('changes that could not be saved are tried again', async ({ page }) => {
  await open(page)
  await page.route('**/extractions/item', (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue(),
  )
  await page.getByRole('button', { name: 'Use $1,180' }).click()
  await expect(page.getByText('Your changes are not saved. Trying again soon.')).toBeVisible()
  await page.unroute('**/extractions/item')
  await page.waitForResponse((r) => r.request().method() === 'PUT' && r.ok(), { timeout: 12_000 })
  await page.reload()
  await summary(page, '6 rows, 42 values, 1 to check')
})
