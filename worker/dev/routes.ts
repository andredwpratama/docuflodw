import { type Context, Hono } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import { usageDay } from '@/lib/balance'
import { createAuth } from '../auth'
import type { AppEnv } from '../context'
import { fail } from '../errors'
import { requireUser } from '../guard'
import { newId } from '../store'
import { APP } from '../usage'
import { jsonBody } from '../validate'
import { seedLibrary, seedSample } from './seed'
import { setStub } from './stub'

const DEMO_ID = 'demo-user'
const WEEK_SECONDS = 7 * 24 * 60 * 60

type Provider = 'google' | 'github'

async function createUser(db: D1Database, id: string, name: string, provider: Provider) {
  const now = Date.now()
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO user (id, name, email, email_verified, created_at, updated_at)
         VALUES (?1, ?2, ?3, 1, ?4, ?4)`,
      )
      .bind(id, name, `${id}@example.com`, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO account (id, account_id, provider_id, user_id, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?2, ?4, ?4)`,
      )
      .bind(`account-${id}`, id, provider, now),
    db
      .prepare('INSERT OR IGNORE INTO ai_usage (user_id, day) VALUES (?1, ?2)')
      .bind(id, usageDay(new Date(now))),
  ])
}

/** Better Auth's cookie signature. Hono's signed cookies are not the same format. */
async function sign(value: string, secret: string): Promise<string> {
  const bytes = new TextEncoder()
  const algorithm = { name: 'HMAC', hash: 'SHA-256' }
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), algorithm, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, bytes.encode(value))
  return `${value}.${btoa(String.fromCharCode(...new Uint8Array(signature)))}`
}

/** A real session row and the cookie Better Auth would have set for it. */
async function signIn(c: Context<AppEnv>, userId: string) {
  const now = Date.now()
  const token = newId()
  await c.env.DB.prepare(
    `INSERT INTO session (id, token, user_id, expires_at, created_at, updated_at, ip_address, user_agent)
     VALUES (?1, ?2, ?3, ?4, ?5, ?5, '', '')`,
  )
    .bind(newId(), token, userId, now + WEEK_SECONDS * 1000, now)
    .run()
  const { authCookies, secret } = await createAuth(c.env).$context
  const { name, attributes } = authCookies.sessionToken
  // setCookie URL-encodes the value, as Better Auth does.
  setCookie(c, name, await sign(token, secret), {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: attributes.secure ?? false,
    maxAge: WEEK_SECONDS,
  })
  // Otherwise the cached session of the person signed in before would win.
  deleteCookie(c, authCookies.sessionData.name, { secure: attributes.secure ?? false })
}

const sessionSchema = z.object({
  name: z.string().min(1).default('Test Person'),
  provider: z.enum(['google', 'github']).default('google'),
  used: z.number().int().nonnegative().default(0),
})

const routes = new Hono<AppEnv>()
  .post('/session', jsonBody(sessionSchema), async (c) => {
    const { name, provider, used } = c.req.valid('json')
    const userId = newId()
    await createUser(c.env.DB, userId, name, provider)
    await c.env.DB.prepare('UPDATE ai_usage SET answers = ?2 WHERE user_id = ?1').bind(userId, used).run()
    await signIn(c, userId)
    return c.json({ userId })
  })

  .get('/sign-in', async (c) => {
    if (c.req.query('as') !== 'demo') return fail(c, 'invalid')
    await createUser(c.env.DB, DEMO_ID, 'Demo Person', 'google')
    await signIn(c, DEMO_ID)
    const to = c.req.query('to') ?? '/library'
    return c.redirect(/^\/(?![/\\])/.test(to) ? to : '/library')
  })

  .post(
    '/ai',
    jsonBody(
      z.object({
        mode: z.enum(['ok', 'quiet', 'quota', 'bad-json', 'slow']),
        delayMs: z.number().int().min(0).max(120_000).optional(),
      }),
    ),
    (c) => {
      const { mode, delayMs } = c.req.valid('json')
      setStub(c.req.raw, mode, delayMs)
      return c.json({ ok: true })
    },
  )

  .post(
    '/seed',
    requireUser,
    jsonBody(z.object({ scene: z.enum(['sample', 'library']), extraction: z.boolean().optional() })),
    async (c) => {
      const { scene, extraction } = c.req.valid('json')
      const userId = c.get('userId')
      return c.json(
        scene === 'sample'
          ? await seedSample(c.env.DB, userId, { extraction: extraction ?? false })
          : await seedLibrary(c.env.DB, userId),
      )
    },
  )

  .post(
    '/usage',
    requireUser,
    jsonBody(
      z.object({
        neurons: z.number().nonnegative().optional(),
        answers: z.number().int().nonnegative().optional(),
      }),
    ),
    async (c) => {
      const { neurons, answers } = c.req.valid('json')
      const day = usageDay(new Date())
      if (neurons !== undefined) {
        await c.env.DB.prepare(
          `INSERT INTO ai_usage (user_id, day, neurons) VALUES (?1, ?2, ?3)
           ON CONFLICT (user_id, day) DO UPDATE SET neurons = excluded.neurons`,
        )
          .bind(APP, day, neurons)
          .run()
      }
      if (answers !== undefined) {
        await c.env.DB.prepare(
          `INSERT INTO ai_usage (user_id, day, answers) VALUES (?1, ?2, ?3)
           ON CONFLICT (user_id, day) DO UPDATE SET answers = excluded.answers`,
        )
          .bind(c.get('userId'), day, answers)
          .run()
      }
      return c.json({ ok: true })
    },
  )

export function devRoutes(app: Hono<AppEnv>) {
  app.route('/api/dev', routes)
}
