/** The words, sizes and bars of an answer. No React, so they are tested on their own. */
import { fastScan } from '@/lib/fast-scan'
import { rank } from '@/lib/rank'
import type { Block, Mode, Paragraph } from '@/lib/types'
import type { Question } from '@/lib/api-types'

const count = (n: number) => n.toLocaleString('en-US')
export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? '' : 's'}`

/** `10, 11 and 18`, in document order. */
export function numberList(numbers: number[]): string {
  const sorted = numbers.toSorted((a, b) => a - b)
  const last = sorted.pop()
  if (last === undefined) return ''
  return sorted.length ? `${sorted.join(', ')} and ${last}` : String(last)
}

export function bestFit(numbers: number[]): string {
  return numbers.length === 1
    ? `Paragraph ${numbers[0]} fits the question best`
    : `Paragraphs ${numberList(numbers)} fit the question best`
}

export function howAnswered(q: Question, stale: boolean, total: number): string {
  if (stale) return 'Answered from an earlier version of the text'
  if (q.mode === 'fast') return `Fast scan searched all ${plural(total, 'paragraph')}`
  if (!q.paragraphsRead.length) return 'No paragraph shares a word with the question'
  return `Deep analysis read ${count(q.paragraphsRead.length)} of ${plural(total, 'paragraph')}`
}

export const whyMissing = (mode: Mode) =>
  mode === 'deep'
    ? 'Deep analysis found no answer in the passages it read.'
    : 'Fast scan found no line that matches.'

/** What an earlier question shows in display type. */
export function shortAnswer(q: Pick<Question, 'status' | 'short'>): string {
  if (q.status === 'failed') return 'No reply'
  if (q.status === 'missing') return 'Not in here'
  return q.short || 'Quote'
}

/** Beyond this a short answer is a phrase: it wraps instead of shrinking to nothing. */
const PHRASE = 18
export function giantSize(short: string): { desktop: string; phone: string } {
  const length = short.length
  if (length > PHRASE) return { desktop: '40px', phone: '28px' }
  return {
    desktop: `min(10.4vw, ${(52 / Math.max(4, length)).toFixed(2)}vw)`,
    phone: `${Math.min(76, Math.floor(470 / Math.max(5, length)))}px`,
  }
}

export function copyText(q: Question): string {
  return `${q.question}\n${q.citations.map((c) => `${c.text} [paragraph ${c.paragraph}]`).join(' ')}`
}

const GENERIC = [
  'How can this be ended?',
  'What does it cost?',
  'When does it start?',
  'What happens if payment is late?',
  'Who is responsible?',
]
const MAX_HEADING = 60

/** Three questions this document can answer: common ones Fast scan finds, then its own headings. */
export function exampleQuestions(blocks: Block[], paragraphs: Paragraph[]): string[] {
  const common = GENERIC.filter((q) => fastScan(paragraphs, q).status === 'done').slice(0, 2)
  const headings = blocks
    .filter((b) => b.kind === 'h' && b.text.length <= MAX_HEADING && !b.text.includes('\n'))
    .map((b) => `What does it say about “${b.text}”?`)
    .filter((q) => rank(paragraphs, q).hits.length > 0)
  const found = [...new Set([...common, ...headings])].slice(0, 3)
  return found.length ? found : GENERIC.slice(0, 3)
}

export type BarKind = 'focus' | 'cited' | 'reading' | 'plain'
export type Bar = { grow: number; kind: BarKind }
const MAX_BARS = 64
const STRENGTH: BarKind[] = ['plain', 'reading', 'cited', 'focus']

/** One bar for each paragraph, or for each run of paragraphs in a long document. */
export function mapBars(paragraphs: Paragraph[], kindOf: (number: number) => BarKind): Bar[] {
  const size = Math.max(1, Math.ceil(paragraphs.length / MAX_BARS))
  const bars: Bar[] = []
  for (let i = 0; i < paragraphs.length; i += size) {
    const run = paragraphs.slice(i, i + size)
    const strongest = Math.max(...run.map((p) => STRENGTH.indexOf(kindOf(p.number))))
    bars.push({ grow: run.reduce((sum, p) => sum + p.text.length, 0), kind: STRENGTH[strongest]! })
  }
  return bars
}
