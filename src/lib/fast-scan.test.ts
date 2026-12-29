import { describe, expect, it } from 'vitest'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/fast-scan.json'
import { fastScan } from './fast-scan'
import type { Block, Paragraph } from './types'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)

describe('fast-scan.json', () => {
  it('has 16 questions', () => {
    expect(fixture.cases).toHaveLength(16)
  })

  it.each(fixture.cases)('$question', (c) => {
    const quote = c.quote
    expect(fastScan(paragraphs, c.question)).toEqual({
      status: c.status,
      short: c.big,
      near: c.near,
      citations: quote ? [{ ...quote, source: quote.text }] : [],
    })
  })
})

describe('table of rule 3', () => {
  it.each([
    ['What does an emergency call-out cost?', 'done', [8, 0], '$185'],
    ['What is the late payment interest?', 'done', [11, 1], '1.5%'],
    ['annual fee F-02', 'done', [21, 3], '$1,940'],
    ['How do we end this agreement early?', 'done', [19, 0], ''],
  ] as const)('%s', (question, status, [paragraph, sentence], short) => {
    const got = fastScan(paragraphs, question)
    expect(got).toMatchObject({ status, short })
    expect(got.citations[0]).toMatchObject({ paragraph, sentence })
  })

  it.each([
    ['What happens if we pay late?', [11, 18]],
    ['What is it?', []],
  ] as const)('%s is missing', (question, near) => {
    expect(fastScan(paragraphs, question)).toEqual({ status: 'missing', short: '', citations: [], near })
  })

  it('keeps a huge sentence within what can be saved', () => {
    const text = `zebra ${'x '.repeat(4_000)}`.trim()
    const one: Paragraph = { kind: 'p', page: 1, number: 1, section: '', text, sentences: [text] }
    const [citation] = fastScan([one], 'zebra').citations
    expect(citation?.text).toHaveLength(4_000)
    expect(citation?.source).toBe(citation?.text)
  })
})
