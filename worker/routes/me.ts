import { Hono } from 'hono'
import type { Me } from '@/lib/api-types'
import type { AppEnv } from '../context'
import { balance } from '../usage'

export const me = new Hono<AppEnv>().get('/', async (c) => {
  const userId = c.get('userId')
  const account = await c.env.DB.prepare(
    'SELECT provider_id AS provider FROM account WHERE user_id = ?1 ORDER BY updated_at DESC LIMIT 1',
  )
    .bind(userId)
    .first<{ provider: Me['provider'] }>()
  const body: Me = {
    name: c.get('userName'),
    provider: account?.provider ?? 'google',
    balance: await balance(c.env.DB, userId, new Date()),
  }
  return c.json(body)
})
