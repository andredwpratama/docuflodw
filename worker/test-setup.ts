import { applyD1Migrations, env } from 'cloudflare:test'
import { beforeEach } from 'vitest'
import { resetStubs } from './dev/stub'

const e = env as unknown as { DB: D1Database; TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1] }
await applyD1Migrations(e.DB, e.TEST_MIGRATIONS)

// Storage is only isolated for each file, and the neuron stop is shared by everybody.
beforeEach(async () => {
  resetStubs(0)
  const tables = [
    'questions',
    'extractions',
    'documents',
    'ai_usage',
    'session',
    'account',
    'verification',
    'user',
  ]
  await e.DB.batch(tables.map((table) => e.DB.prepare(`DELETE FROM ${table}`)))
})
