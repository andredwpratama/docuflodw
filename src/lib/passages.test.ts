import { describe, expect, it } from 'vitest'
import { askSchema, extractSchema } from './api-types'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/deep-analysis.json'
import { ASK_CHARACTERS, EXTRACT_CHARACTERS } from './limits'
import { askPassages, extractPassages } from './passages'
import type { Block, Paragraph } from './types'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)
const para = (number: number, sentences: string[]): Paragraph => ({
  kind: 'p',
  page: 1,
  number,
  section: '',
  text: sentences.join(' '),
  sentences,
})
const ofLength = (word: string, length: number) => `${word} `.repeat(length).slice(0, length - 1) + '.'
const sent = (list: Paragraph[], question: string) => askPassages(list, question).passages
const size = (list: { sentences: string[] }[]) => list.reduce((n, p) => n + p.sentences.join(' ').length, 0)
const accepted = (passages: unknown) =>
  askSchema.safeParse({ question: 'q', passages, near: [], textVersion: 1 }).success

describe('deep-analysis.json retrieval', () => {
  it.each(fixture.retrieval)('$question', (c) => {
    const got = askPassages(paragraphs, c.question)
    expect(got.passages.map((p) => p.number)).toEqual(c.send)
    expect(got.near).toEqual(c.send.slice(0, 2))
    for (const p of got.passages) expect(p.sentences).toEqual(paragraphs[p.number - 1]?.sentences)
  })
})

describe('ask size limit', () => {
  it('drops trailing sentences that do not fit', () => {
    const long = [ofLength('zebra', 3_000), ofLength('b', 3_000), ofLength('c', 3_000)]
    const got = sent([para(1, long)], 'zebra')
    expect(got[0]?.sentences).toEqual(long.slice(0, 2))
    expect(accepted(got)).toBe(true)
  })

  it('cuts a single sentence that alone is too long', () => {
    const got = sent([para(1, [ofLength('zebra', 9_000)])], 'zebra')
    expect(size(got)).toBe(ASK_CHARACTERS)
    expect(accepted(got)).toBe(true)
  })

  it('counts across passages the way askSchema does', () => {
    const list = [1, 2, 3, 4].map((n) => para(n, [ofLength('zebra', 1_500), ofLength('b', 1_500)]))
    const got = sent(list, 'zebra')
    expect(size(got)).toBeLessThanOrEqual(ASK_CHARACTERS)
    expect(got.map((p) => p.sentences.length)).toEqual([2, 2, 1])
    expect(accepted(got)).toBe(true)
  })

  it('sends at most 500 sentences of a passage', () => {
    const got = sent(
      [
        para(
          1,
          Array.from({ length: 600 }, () => 'Zebra.'),
        ),
      ],
      'zebra',
    )
    expect(got[0]?.sentences).toHaveLength(500)
  })

  it('sends nothing when nothing scores', () => {
    expect(askPassages(paragraphs, 'What is it?')).toEqual({ passages: [], near: [] })
  })
})

const fits = (passages: { number: number; text: string }[]) =>
  extractSchema.safeParse({
    mode: 'item',
    itemName: 'unit',
    fields: [{ id: 'a', name: 'A', type: 'Text' }],
    passages,
  }).success

describe('extract passages', () => {
  it('sends a short document whole', () => {
    const got = extractPassages(paragraphs, 'unit', ['Annual fee'])
    expect(got).toMatchObject({ read: 26, total: 26 })
    expect(got.passages[0]).toEqual({ number: 1, text: paragraphs[0]?.text })
  })

  it('takes the best of a long document and sends them in order', () => {
    const list = Array.from({ length: 100 }, (_, i) =>
      para(i + 1, [ofLength(i % 10 === 9 ? 'zebra' : 'filler', 1_000)]),
    )
    const got = extractPassages(list, 'zebra', ['stripes'])
    const numbers = got.passages.map((p) => p.number)
    expect(numbers).toEqual(numbers.toSorted((a, b) => a - b))
    for (let n = 10; n <= 100; n += 10) expect(numbers).toContain(n)
    expect(got).toMatchObject({ read: 24, total: 100 })
    expect(fits(got.passages)).toBe(true)
  })

  it('fills from the start when ranking finds nothing', () => {
    const list = Array.from({ length: 60 }, (_, i) => para(i + 1, [ofLength('filler', 1_000)]))
    const got = extractPassages(list, 'zebra', [])
    expect(got.passages.map((p) => p.number)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1))
  })

  it('stops at 2,000 paragraphs', () => {
    const list = Array.from({ length: 2_500 }, (_, i) => para(i + 1, ['Ab.']))
    const got = extractPassages(list, 'x', [])
    expect(got).toMatchObject({ read: 2_000, total: 2_500 })
    expect(fits(got.passages)).toBe(true)
  })

  it('cuts one paragraph that alone is too long', () => {
    const got = extractPassages([para(1, [ofLength('zebra', 30_000)])], 'zebra', [])
    expect(got.passages[0]?.text).toHaveLength(EXTRACT_CHARACTERS)
    expect(fits(got.passages)).toBe(true)
  })
})
