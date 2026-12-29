import type { ApiErrorBody, ApiErrorCode, Balance } from '@/lib/api-types'

/** `offline` means no answer came back at all. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode | 'offline',
    readonly balance?: Balance,
  ) {
    super(code)
  }
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch (error) {
    if (init?.signal?.aborted) throw error
    throw new ApiError('offline')
  }
  if (response.ok) return response
  const body = (await response.json().catch(() => ({ error: 'server' }))) as ApiErrorBody
  throw new ApiError(body.error ?? 'server', body.balance)
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body ?? {}),
})

export const api = {
  get: async <T>(path: string, signal?: AbortSignal) => (await send(path, { signal })).json() as Promise<T>,
  send: async <T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown) => {
    const response = await send(path, json(method, body))
    return (response.status === 204 ? undefined : await response.json().catch(() => undefined)) as T
  },
  /** Metadata on the first line, the document after it. See src/lib/api-types.ts. */
  sendText: async <T>(method: 'POST' | 'PUT', path: string, meta: unknown, text: string) => {
    const response = await send(path, {
      method,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
      body: `${JSON.stringify(meta)}\n${text}`,
    })
    return response.json() as Promise<T>
  },
  getText: async <T>(path: string, signal?: AbortSignal) => {
    const body = await (await send(path, { signal })).text()
    const end = body.indexOf('\n')
    return { meta: JSON.parse(body.slice(0, end)) as T, text: body.slice(end + 1) }
  },
}

/** Plain words for a failure that has no screen of its own. */
export function explain(error: unknown): string {
  const code = error instanceof ApiError ? error.code : 'server'
  switch (code) {
    case 'offline':
      return 'No connection. Nothing was saved.'
    case 'too_many':
      return 'You can keep 25 documents. Remove one first.'
    case 'too_long':
      return 'That text is too long to save.'
    case 'conflict':
      return 'This text was changed in another tab. Reload to see it.'
    case 'not_found':
      return 'That document is no longer here.'
    default:
      return 'That did not work. Nothing was saved.'
  }
}
