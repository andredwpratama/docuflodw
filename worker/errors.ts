import type { Context } from 'hono'
import type { ApiErrorBody, ApiErrorCode, Balance } from '@/lib/api-types'

const STATUS = {
  unauthorized: 401,
  not_found: 404,
  invalid: 400,
  too_long: 413,
  too_many: 409,
  conflict: 409,
  used_up: 429,
  ai_failed: 502,
  server: 500,
} as const satisfies Record<ApiErrorCode, number>

export function fail(c: Context, error: ApiErrorCode, balance?: Balance) {
  const body: ApiErrorBody = balance ? { error, balance } : { error }
  return c.json(body, STATUS[error])
}
