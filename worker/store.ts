import type { DocumentSummary } from '@/lib/api-types'
import type { Citation } from '@/lib/types'

export const iso = (ms: number) => new Date(ms).toISOString()
export const newId = () => crypto.randomUUID()

/** The id and text version of a document this person can see, or `null`. */
export function findDocument(db: D1Database, userId: string, id: string) {
  return db
    .prepare(
      `SELECT id, text_version AS textVersion FROM documents
       WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL`,
    )
    .bind(id, userId)
    .first<{ id: string; textVersion: number }>()
}

type SummaryRow = Omit<DocumentSummary, 'openedAt' | 'createdAt' | 'cited'> & {
  openedAt: number
  createdAt: number
  latest: string | null
}

/** Never selects `text`. */
const SUMMARY = `
  SELECT d.id, d.name, d.source, d.pages, d.paragraphs, d.characters, d.opening,
    d.text_version AS textVersion, d.opened_at AS openedAt, d.created_at AS createdAt,
    (SELECT COUNT(*) FROM questions q WHERE q.document_id = d.id AND q.cleared_at IS NULL) AS questions,
    (SELECT COALESCE(SUM(e.row_count), 0) FROM extractions e WHERE e.document_id = d.id) AS rows,
    (SELECT q.citations FROM questions q
      WHERE q.document_id = d.id AND q.cleared_at IS NULL AND q.status = 'done'
        AND q.text_version = d.text_version
      ORDER BY q.created_at DESC, q.rowid DESC LIMIT 1) AS latest
  FROM documents d
  WHERE d.user_id = ?1 AND d.deleted_at IS NULL`

/** The first source sentence of up to two different paragraphs. */
function cited(latest: string | null): string[] {
  if (!latest) return []
  const byParagraph = new Map<number, string>()
  for (const c of JSON.parse(latest) as Citation[]) {
    if (!byParagraph.has(c.paragraph)) byParagraph.set(c.paragraph, c.source)
  }
  return [...new Set(byParagraph.values())].slice(0, 2)
}

function toSummary({ latest, openedAt, createdAt, ...row }: SummaryRow): DocumentSummary {
  return { ...row, openedAt: iso(openedAt), createdAt: iso(createdAt), cited: cited(latest) }
}

export async function listDocuments(db: D1Database, userId: string): Promise<DocumentSummary[]> {
  const { results } = await db
    .prepare(`${SUMMARY} ORDER BY d.opened_at DESC, d.created_at DESC`)
    .bind(userId)
    .all<SummaryRow>()
  return results.map(toSummary)
}

export async function getSummary(db: D1Database, userId: string, id: string) {
  const row = await db.prepare(`${SUMMARY} AND d.id = ?2`).bind(userId, id).first<SummaryRow>()
  return row ? toSummary(row) : null
}

/** Deletes documents and what belongs to them. `which` selects their ids. */
export function deleteDocuments(db: D1Database, which: string, ...params: unknown[]) {
  return [
    `DELETE FROM questions WHERE document_id IN (${which})`,
    `DELETE FROM extractions WHERE document_id IN (${which})`,
    `DELETE FROM documents WHERE id IN (${which})`,
  ].map((query) => db.prepare(query).bind(...params))
}
