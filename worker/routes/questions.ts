import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { type AskResponse, askSchema, saveQuestionSchema } from '@/lib/api-types'
import { checkReply } from '@/lib/citations'
import { COST } from '@/lib/limits'
import { neurons, parseJson, toAiError } from '../ai'
import type { AppEnv } from '../context'
import { fail } from '../errors'
import { askPrompt } from '../prompts'
import { listQuestions, saveQuestion, trimQuestions } from '../questions-store'
import { findDocument } from '../store'
import { addNeurons, balance, exhaust, refund, reserve } from '../usage'
import { jsonBody, limitBody } from '../validate'

/** 404 unless the document is this person's and not removed. */
export const ownDocument = createMiddleware<AppEnv>(async (c, next) => {
  const found = await findDocument(c.env.DB, c.get('userId'), c.req.param('id') ?? '')
  if (!found) return fail(c, 'not_found')
  await next()
})

const FAILED: ReturnType<typeof checkReply> = { status: 'failed', short: '', citations: [], charged: false }

export const questions = new Hono<AppEnv>()
  .get('/:id/questions', ownDocument, async (c) => c.json(await listQuestions(c.env.DB, c.req.param('id'))))

  .post('/:id/questions', ownDocument, limitBody(200_000), jsonBody(saveQuestionSchema), async (c) => {
    const { question, replaced } = await saveQuestion(c.env.DB, c.req.param('id'), {
      ...c.req.valid('json'),
      paragraphsRead: [],
    })
    return c.json(question, replaced ? 200 : 201)
  })

  .delete('/:id/questions', ownDocument, async (c) => {
    await c.env.DB.prepare(
      'UPDATE questions SET cleared_at = ?2 WHERE document_id = ?1 AND cleared_at IS NULL',
    )
      .bind(c.req.param('id'), Date.now())
      .run()
    return c.body(null, 204)
  })

  /** Undoes the latest clear only. */
  .post('/:id/questions/restore', ownDocument, async (c) => {
    const documentId = c.req.param('id')
    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE questions SET cleared_at = NULL WHERE document_id = ?1
           AND cleared_at = (SELECT MAX(cleared_at) FROM questions WHERE document_id = ?1)`,
      ).bind(documentId),
      trimQuestions(c.env.DB, documentId),
    ])
    return c.json(await listQuestions(c.env.DB, documentId))
  })

  .post('/:id/ask', ownDocument, limitBody(100_000), jsonBody(askSchema), async (c) => {
    const request = c.req.valid('json')
    const db = c.env.DB
    const userId = c.get('userId')
    const now = new Date()
    if (!(await reserve(db, userId, COST.ask, now))) {
      return fail(c, 'used_up', await balance(db, userId, now))
    }

    // Set once the answer is paid for or given back.
    let settled = false
    const giveBack = async () => {
      if (settled) return
      await refund(db, userId, COST.ask, now)
      settled = true
    }
    try {
      let result: ReturnType<typeof checkReply> = FAILED
      let quota = false
      try {
        const reply = await c.get('ai').run(askPrompt(request))
        await addNeurons(db, userId, neurons(reply.tokensIn, reply.tokensOut), now)
        const json = parseJson(reply.text)
        if (json !== undefined) result = checkReply(request.passages, json)
      } catch (error) {
        const failure = toAiError(error)
        quota = failure.reason === 'quota'
        if (quota) await exhaust(db, now)
        else if (failure.spent) await addNeurons(db, userId, failure.spent, now)
      }

      const { question } = await saveQuestion(db, c.req.param('id'), {
        id: request.id,
        question: request.question,
        mode: 'deep',
        status: result.status,
        short: result.short,
        citations: result.citations,
        near: request.near,
        paragraphsRead: request.passages.map((p) => p.number),
        textVersion: request.textVersion,
      })
      if (result.charged) settled = true
      else await giveBack()

      const left = await balance(db, userId, now)
      if (quota) return fail(c, 'used_up', left)
      const body: AskResponse = { question, balance: left }
      return c.json(body)
    } catch (error) {
      // Nothing was saved, so nothing is owed.
      await giveBack()
      throw error
    }
  })
