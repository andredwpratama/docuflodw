import { createMiddleware } from 'hono/factory'
import { createAuth } from './auth'
import type { AppEnv } from './context'
import { fail } from './errors'

/** Lets signed-in people through and tells the route who they are. */
export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const { headers, response } = await createAuth(c.env).api.getSession({
    headers: c.req.raw.headers,
    returnHeaders: true,
  })
  if (!response) return fail(c, 'unauthorized')
  c.set('userId', response.user.id)
  c.set('userName', response.user.name)
  await next()
  // The refreshed session cache, when there is one.
  for (const cookie of headers.getSetCookie()) c.header('Set-Cookie', cookie, { append: true })
})
