import { env, SELF } from 'cloudflare:test'
import type { CreateDocument, DocumentSummary } from '@/lib/api-types'
import type { Env } from '../env'

export const e = env as unknown as Env
export const ORIGIN = 'http://localhost:5182'

export type Person = ReturnType<typeof client> & { userId: string }

export function client(cookie: string) {
  const request = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    SELF.fetch(ORIGIN + path, {
      method,
      headers: {
        Origin: ORIGIN,
        Cookie: cookie,
        'Content-Type': typeof body === 'string' ? 'text/plain' : 'application/json',
        ...headers,
      },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
  return {
    request,
    get: (path: string) => request('GET', path),
    post: (path: string, body?: unknown) => request('POST', path, body),
    put: (path: string, body?: unknown) => request('PUT', path, body),
    patch: (path: string, body?: unknown) => request('PATCH', path, body),
    del: (path: string) => request('DELETE', path),
  }
}

/** A new person with a real session, made through the local-only route. */
export async function person(
  options: { used?: number; provider?: 'google' | 'github' } = {},
): Promise<Person> {
  const res = await client('').post('/api/dev/session', options)
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0]!)
    .filter((c) => !c.endsWith('='))
    .join('; ')
  const { userId } = await res.json<{ userId: string }>()
  return { ...client(cookie), userId }
}

export const meta = (over: Partial<CreateDocument> = {}): CreateDocument => ({
  name: 'Lease',
  source: 'paste',
  pages: null,
  paragraphs: 1,
  characters: 10,
  opening: 'One two.',
  marks: { headings: [], pages: [] },
  ...over,
})

export const framed = (head: object, text: string) => `${JSON.stringify(head)}\n${text}`

export async function addDocument(who: Person, text = 'One two.', over: Partial<CreateDocument> = {}) {
  const res = await who.post('/api/documents', framed(meta(over), text))
  if (res.status !== 201) throw new Error(`create failed: ${res.status}`)
  return res.json<DocumentSummary>()
}
