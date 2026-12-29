import { describe, expect, it } from 'vitest'
import { buildBlocks, paragraphsOf } from '@/lib/split'
import type { Question } from '@/lib/api-types'
import type { Block } from '@/lib/types'
import fixture from '../../../docs/design/fixtures/document.json'
import {
  bestFit,
  copyText,
  exampleQuestions,
  giantSize,
  howAnswered,
  mapBars,
  numberList,
  shortAnswer,
} from './words'

const blocks = fixture.blocks as unknown as Block[]
const paragraphs = paragraphsOf(blocks)
const question = (over: Partial<Question> = {}): Question => ({
  id: 'q',
  question: 'How do we end it?',
  mode: 'deep',
  status: 'done',
  short: '90 days',
  citations: [
    { text: 'Give notice.', paragraph: 17, sentence: 0, source: 's' },
    { text: 'Or at once.', paragraph: 18, sentence: 0, source: 's' },
  ],
  near: [],
  paragraphsRead: [19, 17, 18],
  textVersion: 1,
  createdAt: '',
  ...over,
})

describe('words of an answer', () => {
  it('lists paragraph numbers in document order', () => {
    expect(numberList([19, 17, 18])).toBe('17, 18 and 19')
    expect(bestFit([11])).toBe('Paragraph 11 fits the question best')
    expect(bestFit([18, 11])).toBe('Paragraphs 11 and 18 fit the question best')
  })
  it('says how it was answered', () => {
    expect(howAnswered(question(), false, 26)).toBe('Deep analysis read 3 of 26 paragraphs')
    expect(howAnswered(question({ mode: 'fast' }), false, 1)).toBe('Fast scan searched all 1 paragraph')
    expect(howAnswered(question({ paragraphsRead: [] }), false, 26)).toContain('No paragraph')
    expect(howAnswered(question(), true, 26)).toContain('earlier version')
  })
  it('shortens an earlier answer', () => {
    expect(shortAnswer(question())).toBe('90 days')
    expect(shortAnswer(question({ short: '' }))).toBe('Quote')
    expect(shortAnswer(question({ status: 'missing' }))).toBe('Not in here')
    expect(shortAnswer(question({ status: 'failed' }))).toBe('No reply')
  })
  it('sizes the figure as the design does, and never below reading size', () => {
    expect(giantSize('90 days')).toEqual({ desktop: 'min(10.4vw, 7.43vw)', phone: '67px' })
    expect(giantSize('4%').desktop).toBe('min(10.4vw, 13.00vw)')
    expect(giantSize('a phrase that goes on for a while').desktop).toBe('40px')
  })
  it('copies the answer with its paragraphs', () => {
    expect(copyText(question())).toBe(
      'How do we end it?\nGive notice. [paragraph 17] Or at once. [paragraph 18]',
    )
  })
})

describe('example questions', () => {
  it('offers three the document can answer', () => {
    const list = exampleQuestions(blocks, paragraphs)
    expect(list).toHaveLength(3)
    expect(new Set(list).size).toBe(3)
  })
  it('still offers some for a text it knows nothing about', () => {
    const other = buildBlocks('Lorem ipsum dolor.', { headings: [], pages: [] })
    expect(exampleQuestions(other, paragraphsOf(other))).toHaveLength(3)
  })
})

describe('document map', () => {
  it('has a bar for each of 26 paragraphs', () => {
    const bars = mapBars(paragraphs, (n) => (n === 17 ? 'focus' : n === 18 ? 'cited' : 'plain'))
    expect(bars).toHaveLength(26)
    expect(bars[16]!.kind).toBe('focus')
    expect(bars[17]!.kind).toBe('cited')
  })
  it('joins the paragraphs of a long document without losing a mark', () => {
    const text = Array.from({ length: 5_000 }, (_, i) => `Paragraph ${i}.`).join('\n\n')
    const long = paragraphsOf(buildBlocks(text, { headings: [], pages: [] }))
    const bars = mapBars(long, (n) => (n === 4_321 ? 'focus' : 'plain'))
    expect(bars.length).toBeLessThanOrEqual(64)
    expect(bars.filter((b) => b.kind === 'focus')).toHaveLength(1)
  })
})
