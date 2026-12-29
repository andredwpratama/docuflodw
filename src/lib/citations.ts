import { figure } from './figure'
import { locate } from './match'
import { cut } from './text'
import type { Answer, Citation, Passage } from './types'

const MAX_CITATIONS = 8
const MAX_TEXT = 4_000
const MAX_SHORT = 200

type Checked = Answer & { charged: boolean }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function index(value: unknown): number | null {
  const n = typeof value === 'string' && /^\s*\d+\s*$/.test(value) ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : null
}

/** One answer sentence, or null unless it names a sentence that was sent. */
function citation(item: unknown, passages: Passage[]): Citation | null {
  if (!isRecord(item) || typeof item['text'] !== 'string') return null
  const text = item['text'].trim()
  const paragraph = index(item['paragraph'])
  const sentence = index(item['sentence'])
  if (!text || paragraph === null || sentence === null) return null
  const source = passages.find((p) => p.number === paragraph)?.sentences[sentence]
  if (source === undefined) return null
  return { text: cut(text, MAX_TEXT), paragraph, sentence, source: cut(source, MAX_TEXT) }
}

/** The AI's short answer if a cited paragraph has it, else the figure of the first source. */
function shortOf(given: unknown, citations: Citation[], passages: Passage[]): string {
  const short = typeof given === 'string' || typeof given === 'number' ? String(given).trim() : ''
  const cited = passages.filter((p) => citations.some((c) => c.paragraph === p.number))
  const found = short !== '' && cited.some((p) => locate(short, p.sentences.join(' ')))
  return cut(found ? short : figure(citations[0]?.source ?? ''), MAX_SHORT)
}

/** `reply` is whatever the model sent back, parsed or not. Nothing in it is trusted. */
export function checkReply(passages: Passage[], reply: unknown): Checked {
  const failed: Checked = { status: 'failed', short: '', citations: [], charged: false }
  if (!isRecord(reply)) return failed
  if (reply['found'] === false) return { status: 'missing', short: '', citations: [], charged: true }
  const sentences = reply['sentences']
  if (reply['found'] !== true || !Array.isArray(sentences)) return failed
  const citations = sentences
    .map((item: unknown) => citation(item, passages))
    .filter((c): c is Citation => c !== null)
    .slice(0, MAX_CITATIONS)
  if (!citations.length) return failed
  return { status: 'done', short: shortOf(reply['short'], citations, passages), citations, charged: true }
}
