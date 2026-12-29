import { figure } from './figure'
import { bestSentence, fits, rank } from './rank'
import { cut } from './text'
import type { Answer, Paragraph } from './types'

// The most that can be saved, api-types.ts. A paragraph without full stops can be longer.
const MAX_QUOTE = 4_000
const MAX_SHORT = 200

export function fastScan(paragraphs: Paragraph[], question: string): Answer & { near: number[] } {
  const { terms, hits } = rank(paragraphs, question)
  const near = hits.slice(0, 2).map((h) => h.paragraph)
  const hit = hits.find(fits)
  const paragraph = hit && paragraphs.find((p) => p.number === hit.paragraph)
  if (!paragraph) return { status: 'missing', short: '', citations: [], near }
  const sentence = bestSentence(paragraph, terms)
  const quote = paragraph.sentences[sentence] ?? paragraph.text
  const text = cut(quote, MAX_QUOTE)
  return {
    status: 'done',
    short: cut(figure(quote), MAX_SHORT),
    citations: [{ text, paragraph: paragraph.number, sentence, source: text }],
    near,
  }
}
