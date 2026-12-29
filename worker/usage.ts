import type { Balance } from '@/lib/api-types'
import { resetsAt, usageDay } from '@/lib/balance'
import { ALLOWANCE, NEURON_STOP } from '@/lib/limits'

/** The `ai_usage` row that counts the neurons of the whole app. */
export const APP = '*'

export async function balance(db: D1Database, userId: string, now: Date): Promise<Balance> {
  const day = usageDay(now)
  const row = await db
    .prepare(
      `SELECT (SELECT answers FROM ai_usage WHERE user_id = ?1 AND day = ?3) AS answers,
              (SELECT neurons FROM ai_usage WHERE user_id = ?2 AND day = ?3) AS neurons`,
    )
    .bind(userId, APP, day)
    .first<{ answers: number | null; neurons: number | null }>()
  const stopped = (row?.neurons ?? 0) >= NEURON_STOP
  return {
    left: stopped ? 0 : Math.max(0, ALLOWANCE - (row?.answers ?? 0)),
    allowance: ALLOWANCE,
    resetsAt: resetsAt(now).toISOString(),
  }
}

/** Takes `cost` answers in one statement, so two tabs cannot spend the same one. */
export async function reserve(db: D1Database, userId: string, cost: number, now: Date): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO ai_usage (user_id, day, answers, neurons)
       SELECT ?1, ?2, ?3, 0
       WHERE ?3 <= ?4
         AND COALESCE((SELECT neurons FROM ai_usage WHERE user_id = ?6 AND day = ?2), 0) < ?5
       ON CONFLICT (user_id, day) DO UPDATE SET answers = answers + excluded.answers
         WHERE answers + excluded.answers <= ?4`,
    )
    .bind(userId, usageDay(now), cost, ALLOWANCE, NEURON_STOP, APP)
    .run()
  return result.meta.changes > 0
}

/** Gives answers back. `now` is the time they were reserved, so they return to that day. */
export async function refund(db: D1Database, userId: string, cost: number, now: Date): Promise<void> {
  await db
    .prepare('UPDATE ai_usage SET answers = MAX(answers - ?3, 0) WHERE user_id = ?1 AND day = ?2')
    .bind(userId, usageDay(now), cost)
    .run()
}

export async function addNeurons(db: D1Database, userId: string, amount: number, now: Date): Promise<void> {
  const add = db.prepare(
    `INSERT INTO ai_usage (user_id, day, answers, neurons) VALUES (?1, ?2, 0, ?3)
     ON CONFLICT (user_id, day) DO UPDATE SET neurons = neurons + excluded.neurons`,
  )
  const day = usageDay(now)
  await db.batch([add.bind(userId, day, amount), add.bind(APP, day, amount)])
}

/** Cloudflare says the quota is gone: everybody is used up until tomorrow. */
export async function exhaust(db: D1Database, now: Date): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ai_usage (user_id, day, answers, neurons) VALUES (?1, ?2, 0, ?3)
       ON CONFLICT (user_id, day) DO UPDATE SET neurons = MAX(neurons, excluded.neurons)`,
    )
    .bind(APP, usageDay(now), NEURON_STOP)
    .run()
}
