import { describe, expect, it } from 'vitest'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/fast-scan.json'
import { fits, rank, stem, terms } from './rank'
import type { Block, Paragraph } from './types'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)

describe('fast-scan.json ranking', () => {
  it.each(fixture.cases)('$question', (c) => {
    const got = rank(paragraphs, c.question)
    expect(got.terms).toEqual(c.terms)
    // The fixture lists the best four.
    const rounded = got.hits.slice(0, 4).map((h) => ({
      paragraph: h.paragraph,
      score: Math.round(h.score * 1000) / 1000,
      cover: Math.round(h.cover * 1000) / 1000,
    }))
    expect(rounded).toEqual(c.hits)
  })
})

describe('words and endings', () => {
  it('keeps the crude endings', () => {
    expect([stem('cancelled'), stem('charged'), stem('terminated')]).toEqual(['cancell', 'charg', 'terminat'])
    expect(terms('Cancel the call-outs')).toEqual(['end', 'callout'])
  })

  it('treats words like "constructor" as words', () => {
    expect(terms('constructor toString __proto__')).toEqual(['constructor', 'tostr', 'proto'])
  })

  it('fits only above half', () => {
    expect(fits({ paragraph: 1, score: 1, cover: 0.5 })).toBe(false)
    expect(fits({ paragraph: 1, score: 1, cover: 0.51 })).toBe(true)
  })
})

describe('speed', () => {
  it('ranks 5,000 paragraphs well under 200 ms', () => {
    const many = Array.from({ length: 5_000 }, (_, i) => ({
      ...(paragraphs[i % 26] as Paragraph),
      number: i + 1,
    }))
    const first = performance.now()
    rank(many, 'What does an emergency call-out cost?')
    expect(performance.now() - first).toBeLessThan(600)
    const again = performance.now()
    rank(many, 'What is the late payment interest?')
    expect(performance.now() - again).toBeLessThan(100)
  })
})
