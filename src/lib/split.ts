import { cut } from './text'
import type { Block, Marks, Paragraph } from './types'

const OPENING = 64
const NAME = 60

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+(?=[A-Z])/)
}

function chunks(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean)
}

/** Numbers the paragraphs and gives each the last heading before it. */
function number(list: { heading: boolean; page: number; text: string }[]): Block[] {
  let count = 0
  let section = ''
  return list.map(({ heading, page, text }): Block => {
    if (heading) {
      section = text
      return { kind: 'h', page, text }
    }
    count += 1
    return { kind: 'p', page, number: count, section, text, sentences: splitSentences(text) }
  })
}

export function buildBlocks(text: string, marks: Marks): Block[] {
  const headings = new Set(marks.headings)
  const pages = new Map(marks.pages)
  let page = 1
  return number(
    chunks(text).map((chunk, i) => {
      page = pages.get(i) ?? page
      return { heading: headings.has(i), page, text: chunk }
    }),
  )
}

export function toStored(blocks: Block[]): { text: string; marks: Marks } {
  const marks: Marks = { headings: [], pages: [] }
  let page = 1
  blocks.forEach((block, i) => {
    if (block.kind === 'h') marks.headings.push(i)
    if (block.page !== page) marks.pages.push([i, block.page])
    page = block.page
  })
  return { text: blocks.map((b) => b.text).join('\n\n'), marks }
}

/** The first position in a sorted list above `value`, or the length. */
function firstAbove(sorted: number[], value: number): number {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (sorted[middle]! > value) high = middle
    else low = middle + 1
  }
  return low
}

/**
 * Returns a function that finds the old paragraph with the same text: the next unused one after the
 * last match, else (a paragraph moved up) the first unused one.
 */
function matcher(previous: Paragraph[]): (text: string) => Paragraph | undefined {
  const unused = new Map<string, number[]>()
  previous.forEach((p, i) => {
    const list = unused.get(p.text)
    if (list) list.push(i)
    else unused.set(p.text, [i])
  })
  let last = -1
  return (text) => {
    const list = unused.get(text)
    if (!list?.length) return undefined
    const at = firstAbove(list, last)
    last = list.splice(at < list.length ? at : 0, 1)[0]!
    return previous[last]
  }
}

function headingTexts(blocks: Block[]): Set<string> {
  return new Set(blocks.filter((b) => b.kind === 'h').map((b) => b.text))
}

export function editText(previous: Block[], draft: string): Block[] {
  const headings = headingTexts(previous)
  const old = paragraphsOf(previous)
  const match = matcher(old)
  const list = chunks(draft).map((text) => {
    const heading = headings.has(text)
    return { heading, text, kept: heading ? undefined : match(text)?.page }
  })

  // The page of the next kept paragraph, for headings and for new paragraphs at the very start.
  const following: (number | undefined)[] = []
  let next: number | undefined
  for (let i = list.length - 1; i >= 0; i -= 1) {
    next = list[i]!.kept ?? next
    following[i] = next
  }

  let before: number | undefined
  return number(
    list.map(({ heading, text, kept }, i) => {
      const borrowed = heading ? (following[i] ?? before) : (kept ?? before ?? following[i])
      const page = borrowed ?? old[0]?.page ?? 1
      if (!heading) before = page
      return { heading, page, text }
    }),
  )
}

export function paragraphsOf(blocks: Block[]): Paragraph[] {
  return blocks.filter((b): b is Paragraph => b.kind === 'p')
}

type Facts = { paragraphs: number; characters: number; tokens: number }

const factsFor = (paragraphs: number, characters: number): Facts => ({
  paragraphs,
  characters,
  tokens: Math.ceil(characters / 4),
})

export function facts(blocks: Block[]): Facts {
  const list = paragraphsOf(blocks)
  const characters = list.reduce((sum, p) => sum + p.text.length + 2, -2)
  return factsFor(list.length, Math.max(0, characters))
}

// Keyed by the saved blocks, so typing does not collect the headings again.
const headingCache = new WeakMap<Block[], Set<string>>()

export function factsOfDraft(previous: Block[], draft: string): Facts {
  let headings = headingCache.get(previous)
  if (!headings) headingCache.set(previous, (headings = headingTexts(previous)))
  const paragraphs = chunks(draft).filter((t) => !headings.has(t)).length
  return factsFor(paragraphs, draft.length)
}

export function openingOf(blocks: Block[]): string {
  const text = (paragraphsOf(blocks)[0]?.text ?? '').replace(/\s+/g, ' ')
  return text.length > OPENING ? `${cut(text, OPENING)}…` : text
}

export function nameFrom(text: string): string {
  const line = text.trim().split('\n', 1)[0] ?? ''
  return cut(line.trim(), NAME).trimEnd()
}
