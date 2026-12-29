import { describe, expect, it } from 'vitest'
import fixture from '../../docs/design/fixtures/citation-check.json'
import deep from '../../docs/design/fixtures/deep-analysis.json'
import documentFixture from '../../docs/design/fixtures/document.json'
import { checkReply } from './citations'
import type { Block, Paragraph, Passage } from './types'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)
const passagesOf = (numbers: number[]): Passage[] =>
  numbers.map((number) => ({ number, sentences: paragraphs[number - 1]?.sentences ?? [] }))
const brief = (passages: Passage[], reply: unknown) => {
  const got = checkReply(passages, reply)
  return {
    status: got.status,
    short: got.short,
    citations: got.citations.map((c) => `${c.paragraph}.${c.sentence}`),
    charged: got.charged,
  }
}

describe('citation-check.json', () => {
  it.each(fixture.cases)('$name', (c) => {
    expect(brief(passagesOf(c.send), c.reply)).toEqual(c.expected)
  })
})

describe('stubbed replies of deep-analysis.json', () => {
  it.each(deep.sampleReplies)('$question', (reply) => {
    const send = deep.retrieval.find((r) => r.question === reply.question)?.send ?? []
    const all = [...new Set([...send, ...reply.sentences.map((s) => s.paragraph)])]
    const got = checkReply(passagesOf(all), { found: true, ...reply })
    expect(got.status).toBe('done')
    expect(got.short).toBe(reply.short)
    expect(got.citations).toHaveLength(reply.sentences.length)
  })
})

describe('table of rule 4', () => {
  it('keeps only the sent sentence', () => {
    const reply = {
      found: true,
      short: '1.5%',
      sentences: [
        { text: 'a', paragraph: 11, sentence: 1 },
        { text: 'b', paragraph: 10, sentence: 0 },
      ],
    }
    expect(brief(passagesOf([11, 18]), reply)).toEqual({
      status: 'done',
      short: '1.5%',
      citations: ['11.1'],
      charged: true,
    })
  })

  it('fails on 17.5', () => {
    const reply = { found: true, sentences: [{ text: 'a', paragraph: 17, sentence: 5 }] }
    expect(brief(passagesOf([17, 18, 19]), reply)).toMatchObject({ status: 'failed', charged: false })
  })

  it('replaces $25,000', () => {
    const reply = { found: true, short: '$25,000', sentences: [{ text: 'a', paragraph: 15, sentence: 0 }] }
    expect(brief(passagesOf([15]), reply).short).toBe('$20,000')
  })
})

describe('a reply is never trusted', () => {
  const passages = passagesOf([11, 18])
  const sentence = { text: 'Due in 30 days.', paragraph: 11, sentence: 0 }
  const failed = { status: 'failed', short: '', citations: [], charged: false }

  it.each([
    null,
    undefined,
    'text',
    4,
    [],
    {},
    { found: true },
    { found: true, sentences: 'x' },
    { found: 'yes', sentences: [sentence] },
    { found: true, sentences: [] },
    { found: true, sentences: [null, 3, {}, { text: 'a' }] },
    { found: true, sentences: [{ ...sentence, text: '  ' }] },
    { found: true, sentences: [{ ...sentence, sentence: -1 }] },
    { found: true, sentences: [{ ...sentence, sentence: 0.5 }] },
    { found: true, sentences: [{ ...sentence, paragraph: '' }] },
    { found: true, sentences: [{ ...sentence, sentence: null }] },
  ])('%j fails', (reply) => {
    expect(brief(passages, reply)).toEqual(failed)
  })

  it('accepts numeric strings and extra keys, and takes the source from the document', () => {
    const got = checkReply(passages, {
      found: true,
      extra: 1,
      sentences: [{ ...sentence, paragraph: '11', sentence: '0', source: 'made up' }],
    })
    expect(got.citations).toEqual([
      { text: 'Due in 30 days.', paragraph: 11, sentence: 0, source: paragraphs[10]?.sentences[0] },
    ])
    expect(got.short).toBe('30 days')
  })

  it('caps sentences and lengths', () => {
    const long = { ...sentence, text: 'x'.repeat(5_000) }
    const got = checkReply(passages, { found: true, sentences: Array.from({ length: 12 }, () => long) })
    expect(got.citations).toHaveLength(8)
    expect(got.citations[0]?.text).toHaveLength(4_000)
    const big = 'y'.repeat(300)
    const wide = [{ number: 1, sentences: [big, 'z'.repeat(5_000)] }]
    const capped = checkReply(wide, {
      found: true,
      short: big,
      sentences: [{ text: 'a', paragraph: 1, sentence: 1 }],
    })
    expect(capped.short).toHaveLength(200)
    expect(capped.citations[0]?.source).toHaveLength(4_000)
  })

  it('wants the short value as a whole value', () => {
    const got = checkReply(passages, { found: true, short: '.5%', sentences: [sentence] })
    expect(got.short).toBe('30 days')
  })
})
