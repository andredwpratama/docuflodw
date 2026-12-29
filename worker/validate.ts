import { zValidator } from '@hono/zod-validator'
import type { Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { z } from 'zod'
import { MAX_CHARACTERS } from '@/lib/limits'
import { fail } from './errors'

/** A framed document bigger than this cannot fit a D1 row. */
const MAX_FRAMED_BYTES = 2_000_000

export const limitBody = (maxSize: number) => bodyLimit({ maxSize, onError: (c) => fail(c, 'too_long') })

export const jsonBody = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result, c) => {
    if (result.success) return
    const tooLong = result.error.issues.some((issue) => issue.message === 'too_long')
    return fail(c, tooLong ? 'too_long' : 'invalid')
  })

/**
 * Reads `metaJson\ntext`. Only the first line is parsed: the text is passed on as it came,
 * because parsing or splitting a whole document does not fit in the CPU limit.
 */
export async function readFramed<T extends z.ZodType>(
  c: Context,
  schema: T,
): Promise<{ meta: z.output<T>; text: string } | { response: Response }> {
  const tooLong = () => ({ response: fail(c, 'too_long') })
  const invalid = () => ({ response: fail(c, 'invalid') })

  if (Number(c.req.header('content-length') ?? 0) > MAX_FRAMED_BYTES) return tooLong()
  const body = await c.req.text()
  if (body.length > MAX_FRAMED_BYTES) return tooLong()

  const end = body.indexOf('\n')
  if (end < 0) return invalid()
  const text = body.slice(end + 1)
  if (text.length > MAX_CHARACTERS) return tooLong()
  if (!/\S/.test(text)) return invalid()

  let json: unknown
  try {
    json = JSON.parse(body.slice(0, end))
  } catch {
    return invalid()
  }
  const parsed = schema.safeParse(json)
  return parsed.success ? { meta: parsed.data, text } : invalid()
}
