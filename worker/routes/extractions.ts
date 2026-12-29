import { Hono } from 'hono'
import { extractModeSchema, type ExtractResponse, extractSchema, saveExtractionSchema } from '@/lib/api-types'
import { COST } from '@/lib/limits'
import { neurons, parseJson, toAiError } from '../ai'
import type { AppEnv } from '../context'
import { fail } from '../errors'
import { extractPrompt, toRows } from '../prompts'
import { iso, newId } from '../store'
import { addNeurons, balance, exhaust, refund, reserve } from '../usage'
import { jsonBody, limitBody } from '../validate'
import { ownDocument } from './questions'

type Row = {
  mode: string
  itemName: string
  fields: string
  rows: string | null
  ranWith: string | null
  paragraphsRead: number | null
  textVersion: number
  updatedAt: number
}

/** The stored JSON goes into the reply as it is, so hundreds of rows are never parsed here. */
async function readExtraction(db: D1Database, documentId: string, mode: string): Promise<string> {
  const row = await db
    .prepare(
      `SELECT mode, item_name AS itemName, fields, rows, ran_with AS ranWith,
         paragraphs_read AS paragraphsRead, text_version AS textVersion, updated_at AS updatedAt
       FROM extractions WHERE document_id = ?1 AND mode = ?2`,
    )
    .bind(documentId, mode)
    .first<Row>()
  if (!row) return 'null'
  const { fields, rows, updatedAt, ...rest } = row
  const head = JSON.stringify({ ...rest, updatedAt: iso(updatedAt) })
  return `${head.slice(0, -1)},"fields":${fields},"rows":${rows ?? 'null'}}`
}

const JSON_TYPE = { 'Content-Type': 'application/json' }

export const extractions = new Hono<AppEnv>()
  .get('/:id/extractions/:mode', ownDocument, async (c) => {
    const mode = extractModeSchema.safeParse(c.req.param('mode'))
    if (!mode.success) return fail(c, 'not_found')
    return c.body(await readExtraction(c.env.DB, c.req.param('id'), mode.data), 200, JSON_TYPE)
  })

  .put(
    '/:id/extractions/:mode',
    ownDocument,
    limitBody(1_900_000),
    jsonBody(saveExtractionSchema),
    async (c) => {
      const mode = extractModeSchema.safeParse(c.req.param('mode'))
      if (!mode.success) return fail(c, 'not_found')
      const v = c.req.valid('json')
      const documentId = c.req.param('id')
      await c.env.DB.prepare(
        `INSERT INTO extractions (id, document_id, mode, item_name, fields, rows, row_count,
           ran_with, paragraphs_read, text_version, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
         ON CONFLICT (document_id, mode) DO UPDATE SET item_name = excluded.item_name,
           fields = excluded.fields, rows = excluded.rows, row_count = excluded.row_count,
           ran_with = excluded.ran_with, paragraphs_read = excluded.paragraphs_read,
           text_version = excluded.text_version, updated_at = excluded.updated_at`,
      )
        .bind(
          newId(),
          documentId,
          mode.data,
          v.itemName,
          JSON.stringify(v.fields),
          v.rows && JSON.stringify(v.rows),
          v.rows?.length ?? 0,
          v.ranWith,
          v.paragraphsRead,
          v.textVersion,
          Date.now(),
        )
        .run()
      return c.body(await readExtraction(c.env.DB, documentId, mode.data), 200, JSON_TYPE)
    },
  )

  /** Runs the AI. Saves nothing: the browser checks the values and puts them. */
  .post('/:id/extract', ownDocument, limitBody(200_000), jsonBody(extractSchema), async (c) => {
    const request = c.req.valid('json')
    const db = c.env.DB
    const userId = c.get('userId')
    const now = new Date()
    if (!(await reserve(db, userId, COST.extract, now))) {
      return fail(c, 'used_up', await balance(db, userId, now))
    }

    let rows: ExtractResponse['rows'] | null = null
    let quota = false
    try {
      try {
        const reply = await c.get('ai').run(extractPrompt(request))
        await addNeurons(db, userId, neurons(reply.tokensIn, reply.tokensOut), now)
        rows = toRows(parseJson(reply.text), request.fields.length, request.mode)
      } catch (error) {
        const failure = toAiError(error)
        quota = failure.reason === 'quota'
        if (quota) await exhaust(db, now)
        else if (failure.spent) await addNeurons(db, userId, failure.spent, now)
      }
    } finally {
      if (!rows) await refund(db, userId, COST.extract, now)
    }

    const left = await balance(db, userId, now)
    if (!rows) return fail(c, quota ? 'used_up' : 'ai_failed', left)
    const body: ExtractResponse = { rows, balance: left }
    return c.json(body)
  })
