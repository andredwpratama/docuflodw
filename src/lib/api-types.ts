/**
 * The contract between the browser and the Worker.
 *
 * Documents travel as text, not JSON, so the Worker never parses or splits one:
 * the first line is JSON metadata, everything after the first `\n` is the document text.
 * This holds for POST /api/documents, PUT /api/documents/:id/text and GET /api/documents/:id.
 */
import { z } from 'zod'
import {
  ASK_CHARACTERS,
  ASK_PASSAGES,
  EXTRACT_CHARACTERS,
  MAX_CHARACTERS,
  MAX_FIELDS,
  MAX_NAME,
  MAX_QUESTION,
  MAX_ROWS,
} from './limits'
import type { ExtractField, ExtractMode, ExtractRow } from './types'

const count = z.number().int().nonnegative()

export const marksSchema = z.object({
  headings: z.array(count).max(MAX_CHARACTERS),
  pages: z.array(z.tuple([count, z.number().int().positive()])).max(20_000),
})

const textFacts = {
  pages: count.nullable(),
  paragraphs: z.number().int().positive(),
  characters: count.max(MAX_CHARACTERS),
  /** At most 64 characters of the first paragraph. */
  opening: z.string().max(65),
  marks: marksSchema,
}

export const nameSchema = z.string().trim().min(1).max(MAX_NAME)
export const createDocumentSchema = z.object({
  name: nameSchema,
  source: z.enum(['paste', 'pdf']),
  ...textFacts,
})
/** `textVersion` is the version the edit started from. Another one answers 409 `conflict`. */
export const updateTextSchema = z.object({ textVersion: z.number().int().positive(), ...textFacts })
export const renameSchema = z.object({ name: nameSchema })

export const citationSchema = z.object({
  text: z.string().max(4_000),
  paragraph: z.number().int().positive(),
  sentence: count,
  source: z.string().max(4_000),
})

/** Saves an answer the browser worked out itself: any Fast scan, or a Deep analysis with nothing to send. */
export const saveQuestionSchema = z.object({
  /** Give the id of an earlier question to replace its answer. */
  id: z.string().max(64).optional(),
  question: z.string().trim().min(1).max(MAX_QUESTION),
  mode: z.enum(['fast', 'deep']),
  status: z.enum(['done', 'missing']),
  short: z.string().max(200),
  citations: z.array(citationSchema).max(8),
  near: z.array(z.number().int().positive()).max(2),
  textVersion: z.number().int().positive(),
})

export const askSchema = z
  .object({
    id: z.string().max(64).optional(),
    question: z.string().trim().min(1).max(MAX_QUESTION),
    passages: z
      .array(
        z.object({
          number: z.number().int().positive(),
          sentences: z.array(z.string().min(1)).min(1).max(500),
        }),
      )
      .min(1)
      .max(ASK_PASSAGES),
    near: z.array(z.number().int().positive()).max(2),
    textVersion: z.number().int().positive(),
  })
  .refine((v) => v.passages.reduce((n, p) => n + p.sentences.join(' ').length, 0) <= ASK_CHARACTERS, {
    message: 'too_long',
  })

export const fieldSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().max(80),
  type: z.enum(['Text', 'Number', 'Money', 'Date']),
})
export const extractModeSchema = z.enum(['item', 'document'])

export const extractSchema = z
  .object({
    mode: extractModeSchema,
    itemName: z.string().trim().max(80),
    /** Only named fields. */
    fields: z
      .array(fieldSchema.extend({ name: z.string().trim().min(1).max(80) }))
      .min(1)
      .max(MAX_FIELDS),
    passages: z
      .array(z.object({ number: z.number().int().positive(), text: z.string().min(1) }))
      .min(1)
      .max(2_000),
  })
  .refine((v) => v.passages.reduce((n, p) => n + p.text.length, 0) <= EXTRACT_CHARACTERS, {
    message: 'too_long',
  })

const valueSchema = z.object({
  text: z.string().max(2_000),
  paragraph: z.number().int().positive().nullable(),
  status: z.enum(['ok', 'differs', 'none']),
  suggestion: z.string().max(200),
  settled: z.boolean(),
})
export const saveExtractionSchema = z.object({
  itemName: z.string().max(80),
  fields: z.array(fieldSchema).max(MAX_FIELDS),
  /** `null` before the first run. */
  rows: z
    .array(
      z.object({
        id: z.string().max(64),
        key: z.string().max(2_000),
        values: z.record(z.string(), valueSchema),
      }),
    )
    .max(MAX_ROWS)
    .nullable(),
  /** Item name and field ids and types of the last run, to tell whether they changed since. */
  ranWith: z.string().max(4_000).nullable(),
  paragraphsRead: count.nullable(),
  textVersion: z.number().int().positive(),
})

export type CreateDocument = z.infer<typeof createDocumentSchema>
export type UpdateText = z.infer<typeof updateTextSchema>
export type SaveQuestion = z.infer<typeof saveQuestionSchema>
export type AskRequest = z.infer<typeof askSchema>
export type ExtractRequest = z.infer<typeof extractSchema>
export type SaveExtraction = z.infer<typeof saveExtractionSchema>

export type Balance = {
  /** 0 for everyone once the app reaches its daily stop. */
  left: number
  allowance: number
  /** ISO time of the next 00:00 UTC. */
  resetsAt: string
}
export type Me = { name: string; provider: 'google' | 'github'; balance: Balance }

export type DocumentSummary = {
  id: string
  name: string
  source: 'paste' | 'pdf'
  pages: number | null
  paragraphs: number
  characters: number
  opening: string
  textVersion: number
  openedAt: string
  createdAt: string
  questions: number
  rows: number
  /** Up to two source sentences of the latest answer that still fits the text. */
  cited: string[]
}
/** First line of GET /api/documents/:id. The text follows it. */
export type DocumentMeta = Omit<DocumentSummary, 'questions' | 'rows' | 'cited'> & {
  marks: z.infer<typeof marksSchema>
}

export type Question = {
  id: string
  question: string
  mode: 'fast' | 'deep'
  status: 'done' | 'missing' | 'failed'
  short: string
  citations: z.infer<typeof citationSchema>[]
  near: number[]
  /** Numbers of the paragraphs the AI was given. Empty for a Fast scan. */
  paragraphsRead: number[]
  /** Behind the document's version means the answer is stale. */
  textVersion: number
  createdAt: string
}

export type Extraction = {
  mode: ExtractMode
  itemName: string
  fields: ExtractField[]
  rows: ExtractRow[] | null
  ranWith: string | null
  paragraphsRead: number | null
  textVersion: number
  updatedAt: string
}

/** POST /ask answers 200 even when the AI failed: the question is saved with status `failed`. */
export type AskResponse = { question: Question; balance: Balance }
/** Values as the AI gave them, unchecked, in the order of the fields sent. */
export type ExtractResponse = {
  rows: { values: { text: string; paragraph: number | null }[] }[]
  balance: Balance
}

export type ApiErrorCode =
  | 'unauthorized' // 401
  | 'not_found' // 404
  | 'invalid' // 400
  | 'too_long' // 413
  | 'too_many' // 409, 25 documents
  | 'conflict' // 409, the text changed elsewhere
  | 'used_up' // 429, with `balance`
  | 'ai_failed' // 502, Extract only, with `balance`
  | 'server' // 500
export type ApiErrorBody = { error: ApiErrorCode; balance?: Balance }
