import { Hono } from 'hono'
import { createDocumentSchema, type DocumentMeta, renameSchema, updateTextSchema } from '@/lib/api-types'
import { MAX_DOCUMENTS, PURGE_AFTER_MS } from '@/lib/limits'
import type { AppEnv } from '../context'
import { fail } from '../errors'
import { deleteDocuments, findDocument, getSummary, iso, listDocuments, newId } from '../store'
import { jsonBody, limitBody, readFramed } from '../validate'

/** How many documents a person has that are not removed. `?2` must be their id. */
const ACTIVE = '(SELECT COUNT(*) FROM documents WHERE user_id = ?2 AND deleted_at IS NULL)'

type ReadRow = Omit<DocumentMeta, 'openedAt' | 'createdAt' | 'marks'> & {
  openedAt: number
  createdAt: number
  marks: string
  text: string
}

export const documents = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await listDocuments(c.env.DB, c.get('userId'))))

  .post('/', async (c) => {
    const framed = await readFramed(c, createDocumentSchema)
    if ('response' in framed) return framed.response
    const { meta, text } = framed
    const userId = c.get('userId')
    const id = newId()
    const now = Date.now()

    const insert = c.env.DB.prepare(
      `INSERT INTO documents (id, user_id, name, source, pages, paragraphs, characters, opening,
         text, marks, text_version, opened_at, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 1, ?11, ?11
       WHERE ${ACTIVE} < ?12`,
    ).bind(
      id,
      userId,
      meta.name,
      meta.source,
      meta.pages,
      meta.paragraphs,
      meta.characters,
      meta.opening,
      text,
      JSON.stringify(meta.marks),
      now,
      MAX_DOCUMENTS,
    )
    // Removed documents wait 24 hours, but not more of them than a library holds.
    const overflow = `SELECT id FROM documents WHERE user_id = ?1 AND deleted_at IS NOT NULL
      ORDER BY deleted_at DESC LIMIT -1 OFFSET ?2`
    const [inserted] = await c.env.DB.batch([
      insert,
      ...deleteDocuments(c.env.DB, overflow, userId, MAX_DOCUMENTS),
    ])
    if (!inserted!.meta.changes) return fail(c, 'too_many')
    return c.json((await getSummary(c.env.DB, userId, id))!, 201)
  })

  .get('/:id', async (c) => {
    const row = await c.env.DB.prepare(
      `UPDATE documents SET opened_at = ?3 WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL
       RETURNING id, name, source, pages, paragraphs, characters, opening,
         text_version AS textVersion, opened_at AS openedAt, created_at AS createdAt, marks, text`,
    )
      .bind(c.req.param('id'), c.get('userId'), Date.now())
      .first<ReadRow>()
    if (!row) return fail(c, 'not_found')
    const { text, marks, openedAt, createdAt, ...rest } = row
    const meta = JSON.stringify({ ...rest, openedAt: iso(openedAt), createdAt: iso(createdAt) })
    // The stored marks go in as they are, without parsing them.
    return c.body(`${meta.slice(0, -1)},"marks":${marks}}\n${text}`, 200, {
      'Content-Type': 'text/plain; charset=utf-8',
    })
  })

  .put('/:id/text', async (c) => {
    const framed = await readFramed(c, updateTextSchema)
    if ('response' in framed) return framed.response
    const { meta, text } = framed
    const userId = c.get('userId')
    const id = c.req.param('id')

    const result = await c.env.DB.prepare(
      `UPDATE documents SET pages = ?4, paragraphs = ?5, characters = ?6, opening = ?7, text = ?8,
         marks = ?9, text_version = text_version + 1
       WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL AND text_version = ?3`,
    )
      .bind(
        id,
        userId,
        meta.textVersion,
        meta.pages,
        meta.paragraphs,
        meta.characters,
        meta.opening,
        text,
        JSON.stringify(meta.marks),
      )
      .run()
    if (!result.meta.changes) {
      return fail(c, (await findDocument(c.env.DB, userId, id)) ? 'conflict' : 'not_found')
    }
    return c.json((await getSummary(c.env.DB, userId, id))!)
  })

  .patch('/:id', limitBody(10_000), jsonBody(renameSchema), async (c) => {
    const userId = c.get('userId')
    const id = c.req.param('id')
    await c.env.DB.prepare(
      'UPDATE documents SET name = ?3 WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL',
    )
      .bind(id, userId, c.req.valid('json').name)
      .run()
    const summary = await getSummary(c.env.DB, userId, id)
    return summary ? c.json(summary) : fail(c, 'not_found')
  })

  .delete('/:id', async (c) => {
    const result = await c.env.DB.prepare(
      'UPDATE documents SET deleted_at = ?3 WHERE id = ?1 AND user_id = ?2 AND deleted_at IS NULL',
    )
      .bind(c.req.param('id'), c.get('userId'), Date.now())
      .run()
    return result.meta.changes ? c.body(null, 204) : fail(c, 'not_found')
  })

  .post('/:id/restore', async (c) => {
    const userId = c.get('userId')
    const id = c.req.param('id')
    const since = Date.now() - PURGE_AFTER_MS
    const result = await c.env.DB.prepare(
      `UPDATE documents SET deleted_at = NULL
       WHERE id = ?1 AND user_id = ?2 AND deleted_at > ?3 AND ${ACTIVE} < ?4`,
    )
      .bind(id, userId, since, MAX_DOCUMENTS)
      .run()
    const summary = await getSummary(c.env.DB, userId, id)
    if (summary) return c.json(summary)
    const waiting =
      !result.meta.changes &&
      (await c.env.DB.prepare('SELECT 1 FROM documents WHERE id = ?1 AND user_id = ?2 AND deleted_at > ?3')
        .bind(id, userId, since)
        .first())
    return fail(c, waiting ? 'too_many' : 'not_found')
  })
