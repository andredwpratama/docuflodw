/** What the browser picks to send to the AI, within the limits the Worker checks. */
import { ASK_CHARACTERS, ASK_PASSAGES, EXTRACT_CHARACTERS } from './limits'
import { rank } from './rank'
import { cut } from './text'
import type { Paragraph, Passage } from './types'

const MAX_SENTENCES = 500
const MAX_EXTRACT_PASSAGES = 2_000

/** Leading sentences whose joined length is at most `room`. */
function leading(sentences: string[], room: number): string[] {
  let length = -1
  let count = 0
  for (const sentence of sentences.slice(0, MAX_SENTENCES)) {
    length += sentence.length + 1
    if (length > room) break
    count += 1
  }
  return sentences.slice(0, count)
}

export function askPassages(
  paragraphs: Paragraph[],
  question: string,
): { passages: Passage[]; near: number[] } {
  const { hits } = rank(paragraphs, question)
  const byNumber = new Map(paragraphs.map((p) => [p.number, p]))
  const passages: Passage[] = []
  let room = ASK_CHARACTERS
  for (const hit of hits.slice(0, ASK_PASSAGES)) {
    const paragraph = byNumber.get(hit.paragraph)
    if (!paragraph) continue
    let sentences = leading(paragraph.sentences, room)
    const first = paragraph.sentences[0] ?? ''
    // Cut a sentence only if it could never be sent whole, or nothing else is there to send.
    const mustCut = !passages.length || first.length > ASK_CHARACTERS
    if (!sentences.length && mustCut && room > 0) sentences = [cut(first, room)]
    if (!sentences.length) continue
    passages.push({ number: paragraph.number, sentences })
    room -= sentences.join(' ').length
  }
  return { passages, near: hits.slice(0, 2).map((h) => h.paragraph) }
}

type Extracted = { number: number; text: string }

/** Takes candidates in the order given while they fit. */
function take(candidates: Paragraph[]): Extracted[] {
  const taken = new Map<number, string>()
  let room = EXTRACT_CHARACTERS
  for (const { number, text } of candidates) {
    if (taken.size >= MAX_EXTRACT_PASSAGES || room <= 0) break
    if (taken.has(number)) continue
    const tooLong = !taken.size && text.length > EXTRACT_CHARACTERS
    if (text.length > room && !tooLong) continue
    const piece = cut(text, room)
    taken.set(number, piece)
    room -= piece.length
  }
  return [...taken].map(([number, text]) => ({ number, text })).toSorted((a, b) => a.number - b.number)
}

export function extractPassages(
  paragraphs: Paragraph[],
  itemName: string,
  fieldNames: string[],
): { passages: Extracted[]; read: number; total: number } {
  const characters = paragraphs.reduce((sum, p) => sum + p.text.length, 0)
  let candidates = paragraphs
  if (characters > EXTRACT_CHARACTERS || paragraphs.length > MAX_EXTRACT_PASSAGES) {
    const byNumber = new Map(paragraphs.map((p) => [p.number, p]))
    const best = rank(paragraphs, [itemName, ...fieldNames].join(' ')).hits
    // Best first, then from the start of the document with whatever room is left.
    candidates = [...best.flatMap((h) => byNumber.get(h.paragraph) ?? []), ...paragraphs]
  }
  const passages = take(candidates)
  return { passages, read: passages.length, total: paragraphs.length }
}
