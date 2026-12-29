import { usageDay } from '@/lib/balance'
import { PURGE_AFTER_MS } from '@/lib/limits'
import { deleteDocuments } from './store'

const USAGE_KEPT_MS = 35 * 24 * 60 * 60 * 1000

/** Hourly: removes for good what people removed, and what has expired. */
export async function purge(db: D1Database, now: Date): Promise<void> {
  const cutoff = now.getTime() - PURGE_AFTER_MS
  await db.batch([
    ...deleteDocuments(db, 'SELECT id FROM documents WHERE deleted_at < ?1', cutoff),
    db.prepare('DELETE FROM questions WHERE cleared_at < ?1').bind(cutoff),
    db.prepare('DELETE FROM ai_usage WHERE day < ?1').bind(usageDay(new Date(now.getTime() - USAGE_KEPT_MS))),
    db.prepare('DELETE FROM session WHERE expires_at < ?1').bind(now.getTime()),
    db.prepare('DELETE FROM verification WHERE expires_at < ?1').bind(now.getTime()),
  ])
}
