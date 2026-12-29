import type { APIResponse, Page } from '@playwright/test'

/** Uses the routes of worker/dev, which exist only in the local Worker. */
async function dev<T>(page: Page, path: string, data: unknown): Promise<T> {
  const response: APIResponse = await page.request.post(`/api/dev/${path}`, { data })
  if (!response.ok()) throw new Error(`${path}: ${response.status()} ${await response.text()}`)
  return (await response.json().catch(() => undefined)) as T
}

/** A new person each time, so tests never share documents. `used` answers are already spent today. */
export async function signIn(page: Page, used = 9) {
  await dev(page, 'ai', { mode: 'ok' })
  await dev(page, 'reset-ai', {})
  return dev<{ userId: string }>(page, 'session', { used, provider: 'google' })
}

export const seedSample = (page: Page, extraction = false) =>
  dev<{ documentId: string }>(page, 'seed', { scene: 'sample', extraction })
export const seedLibrary = (page: Page) => dev<unknown>(page, 'seed', { scene: 'library' })

export type AiMode = 'ok' | 'quiet' | 'quota' | 'bad-json' | 'slow'
export const setAi = (page: Page, mode: AiMode, delayMs?: number) => dev(page, 'ai', { mode, delayMs })
