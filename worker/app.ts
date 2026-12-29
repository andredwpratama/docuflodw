import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import { HTTPException } from 'hono/http-exception'
import { type AiClient, workersAi } from './ai'
import { createAuth } from './auth'
import type { AppEnv } from './context'
import type { Env } from './env'
import { fail } from './errors'
import { requireUser } from './guard'
import { documents } from './routes/documents'
import { extractions } from './routes/extractions'
import { me } from './routes/me'
import { questions } from './routes/questions'

export type AppOptions = {
  ai?: (env: Env, request: Request) => AiClient
  /** Adds routes. Only the local entry uses it. */
  extend?: (app: Hono<AppEnv>) => void
}

export function createApp({ ai = workersAi, extend }: AppOptions = {}) {
  const app = new Hono<AppEnv>()

  app.use('/api/*', async (c, next) => {
    c.set('ai', ai(c.env, c.req.raw))
    await next()
    c.header('Cache-Control', 'no-store')
  })
  app.use('/api/*', csrf())

  app.get('/api/health', (c) => c.json({ ok: true }))
  app.on(['GET', 'POST'], '/api/auth/*', (c) => createAuth(c.env).handler(c.req.raw))

  app.use('/api/me', requireUser)
  app.use('/api/documents', requireUser)
  app.use('/api/documents/*', requireUser)
  app.route('/api/me', me)
  app.route('/api/documents', documents)
  app.route('/api/documents', questions)
  app.route('/api/documents', extractions)
  extend?.(app)

  app.notFound((c) => fail(c, 'not_found'))
  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse()
    // Not the whole error: a failed query carries its parameters, which can be a document.
    const cause = error.cause instanceof Error ? error.cause : error
    console.error(c.req.method, c.req.path, cause.name, cause.message.slice(0, 300))
    return fail(c, 'server')
  })
  return app
}
