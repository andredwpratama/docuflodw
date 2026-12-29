import type { Question } from '@/lib/api-types'
import { MAX_QUESTIONS_KEPT } from '@/lib/limits'
import { iso, newId } from './store'

type Row = Omit<Question, 'citations' | 'near' | 'paragraphsRead' | 'createdAt'> & {
  citations: string
  near: string
  paragraphsRead: string
  createdAt: number
}

const COLUMNS = `id, question, mode, status, short, citations, near,
  paragraphs_read AS paragraphsRead, text_version AS textVersion, created_at AS createdAt`

const toQuestion = (row: Row): Question => ({
  ...row,
  citations: JSON.parse(row.citations),
  near: JSON.parse(row.near),
  paragraphsRead: JSON.parse(row.paragraphsRead),
  createdAt: iso(row.createdAt),
})

export async function listQuestions(db: D1Database, documentId: string): Promise<Question[]> {
  const { results } = await db
    .prepare(
      `SELECT ${COLUMNS} FROM questions WHERE document_id = ?1 AND cleared_at IS NULL
       ORDER BY created_at, rowid`,
    )
    .bind(documentId)
    .all<Row>()
  return results.map(toQuestion)
}

export function trimQuestions(db: D1Database, documentId: string) {
  return db
    .prepare(
      `DELETE FROM questions WHERE id IN (
         SELECT id FROM questions WHERE document_id = ?1 AND cleared_at IS NULL
         ORDER BY created_at DESC, rowid DESC LIMIT -1 OFFSET ?2)`,
    )
    .bind(documentId, MAX_QUESTIONS_KEPT)
}

/**
 * Saves an answer. With the id of a question of this document, that row is replaced in place and
 * keeps its date. Any other id is ignored and a new question is made.
 */
export async function saveQuestion(
  db: D1Database,
  documentId: string,
  { id, ...q }: Omit<Question, 'id' | 'createdAt'> & { id?: string | undefined },
): Promise<{ question: Question; replaced: boolean }> {
  const values = [
    q.question,
    q.mode,
    q.status,
    q.short,
    JSON.stringify(q.citations),
    JSON.stringify(q.near),
    JSON.stringify(q.paragraphsRead),
    q.textVersion,
  ]
  if (id) {
    const row = await db
      .prepare(
        `UPDATE questions SET question = ?3, mode = ?4, status = ?5, short = ?6, citations = ?7,
           near = ?8, paragraphs_read = ?9, text_version = ?10
         WHERE id = ?1 AND document_id = ?2 AND cleared_at IS NULL
         RETURNING ${COLUMNS}`,
      )
      .bind(id, documentId, ...values)
      .first<Row>()
    if (row) return { question: toQuestion(row), replaced: true }
  }
  const [inserted] = await db.batch<Row>([
    db
      .prepare(
        `INSERT INTO questions (id, document_id, question, mode, status, short, citations, near,
           paragraphs_read, text_version, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
         RETURNING ${COLUMNS}`,
      )
      .bind(newId(), documentId, ...values, Date.now()),
    trimQuestions(db, documentId),
  ])
  return { question: toQuestion(inserted!.results[0]!), replaced: false }
}
