import { expect, type Page, test } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { seedLibrary, signIn } from './helpers'

const folder = (page: Page, name: string) => page.getByRole('article').filter({ hasText: name })

async function textPdf() {
  const pdf = await PDFDocument.create()
  const body = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  for (const [heading, lines] of [
    ['Rent and deposit', ['The rent is $900 a month, due on', 'the first day of each month.']],
    ['Ending the lease', ['Either side may end the lease with', '60 days of notice.']],
  ] as const) {
    const sheet = pdf.addPage([400, 500])
    sheet.drawText(heading, { x: 40, y: 440, size: 18, font: bold })
    lines.forEach((line, i) => sheet.drawText(line, { x: 40, y: 400 - i * 15, size: 11, font: body }))
  }
  return Buffer.from(await pdf.save())
}
async function scanPdf() {
  const pdf = await PDFDocument.create()
  pdf.addPage([400, 500]).drawRectangle({ x: 50, y: 50, width: 300, height: 400 })
  return Buffer.from(await pdf.save())
}
async function upload(page: Page, name: string, buffer: Buffer) {
  await page.getByRole('radio', { name: 'Upload PDF' }).check()
  await page.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/pdf', buffer })
}

test('adds, finds, removes and restores a pasted text', async ({ page }) => {
  await signIn(page)
  await page.goto('/library')
  await expect(page.getByRole('heading', { name: 'An empty shelf' })).toBeVisible()
  await page.getByRole('button', { name: 'Paste text' }).click()
  await page.getByLabel('Text', { exact: true }).fill('Garden rules\n\nThe gate closes at 21:00.')
  await page.getByRole('button', { name: 'Add document' }).click()
  await expect(folder(page, 'Garden rules')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Garden rules added' })).toBeVisible()

  const search = page.getByRole('searchbox')
  await search.fill('nothing like this')
  await expect(page.getByText('No folder has that')).toBeVisible()
  await search.fill('garden')
  await expect(page.getByRole('heading', { name: '1 of 1 match' })).toBeVisible()
  await search.fill('')

  await page.getByRole('button', { name: 'Remove Garden rules' }).click()
  await expect(page.getByRole('heading', { name: 'An empty shelf' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(folder(page, 'Garden rules')).toBeVisible()
  await page.reload()
  await expect(folder(page, 'Garden rules')).toBeVisible()
})

test('shows the shelf of the design', async ({ page }) => {
  await signIn(page)
  await seedLibrary(page)
  await page.goto('/library')
  await expect(page.getByRole('heading', { name: '6 documents' })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(6)
})

test('reads the text of a PDF and can answer from it', async ({ page }) => {
  await signIn(page)
  await page.goto('/library')
  await upload(page, 'studio_lease.pdf', await textPdf())
  await expect(folder(page, 'studio lease')).toContainText('PDF, 2 pages, 2 paragraphs')
  await page.getByRole('link', { name: 'Ask studio lease' }).click()
  await expect(page.getByRole('heading', { name: 'Ending the lease' })).toBeVisible()
  await page.getByRole('radio', { name: 'Fast scan' }).check()
  await page.getByLabel('Ask this document').fill('How much is the rent?')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-giant]')).toHaveText('$900')
})

test('says when a PDF is a scan, or is no PDF', async ({ page }) => {
  await signIn(page)
  await page.goto('/library')
  await upload(page, 'scan.pdf', await scanPdf())
  await expect(page.getByText('Only pictures inside')).toBeVisible()
  await upload(page, 'broken.pdf', Buffer.from('not a pdf'))
  await expect(page.getByText('This file does not open')).toBeVisible()
  await page.getByRole('button', { name: 'Paste text' }).last().click()
  await expect(page.getByLabel('Text', { exact: true })).toBeVisible()
})

test('refuses 612,400 characters and saves 500,000', async ({ page }) => {
  await signIn(page)
  await page.goto('/library')
  const words = 'word '.repeat(200_000)
  const text = page.getByLabel('Text', { exact: true })
  await text.fill(words.slice(0, 612_399) + '.')
  await page.getByRole('button', { name: 'Add document' }).click()
  await expect(page.getByText('112,400 too many', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Back to the text' }).click()
  await text.fill(words.slice(0, 499_999) + '.')
  await page.getByRole('button', { name: 'Add document' }).click()
  await expect(page.getByRole('heading', { name: '1 document' })).toBeVisible()
})
