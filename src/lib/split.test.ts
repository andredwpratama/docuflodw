import { describe, expect, it } from 'vitest'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/split-text.json'
import {
  buildBlocks,
  editText,
  facts,
  factsOfDraft,
  nameFrom,
  openingOf,
  paragraphsOf,
  splitSentences,
  toStored,
} from './split'
import type { Block } from './types'

const blocks = documentFixture.blocks as unknown as Block[]
const draftOf = (list: Block[]) => list.map((b) => b.text).join('\n\n')
const pagesOf = (list: Block[]) => list.map((b) => b.page)
const none = { headings: [], pages: [] }

describe('split-text.json', () => {
  it.each(fixture.cases)('$input', (c) => {
    expect(editText(blocks, c.input)).toEqual(c.blocks)
  })
})

describe('table of rule 1', () => {
  it('splits on blank lines', () => {
    const got = paragraphsOf(buildBlocks('One.\nTwo.\n\n\n\nThree.', none))
    expect(got).toHaveLength(2)
    expect(got[0]?.sentences).toEqual(['One.', 'Two.'])
  })

  it('keeps the known flaw after "e.g."', () => {
    expect(splitSentences('Costs $1.50 e.g. Monday. Next one? Yes. and then')).toEqual([
      'Costs $1.50 e.g.',
      'Monday.',
      'Next one?',
      'Yes. and then',
    ])
  })

  it('counts document.json', () => {
    expect(facts(blocks)).toEqual({ paragraphs: 26, characters: 3612, tokens: 903 })
  })
})

describe('stored form', () => {
  it('round trips document.json', () => {
    const stored = toStored(blocks)
    expect(stored.marks.pages).toEqual([
      [blocks.findIndex((b) => b.page === 2), 2],
      [blocks.findIndex((b) => b.page === 3), 3],
      [blocks.findIndex((b) => b.page === 4), 4],
    ])
    expect(buildBlocks(stored.text, stored.marks)).toEqual(blocks)
  })

  it('has no page marks for pasted text, and takes Windows line ends', () => {
    const built = buildBlocks('One.\r\n\r\nTwo.\r\n', none)
    expect(built.map((b) => b.text)).toEqual(['One.', 'Two.'])
    expect(toStored(built).marks).toEqual(none)
  })
})

describe('editing keeps pages', () => {
  it('changes nothing when nothing changed', () => {
    expect(editText(blocks, draftOf(blocks))).toEqual(blocks)
  })

  it('gives a new paragraph the page of the one before it', () => {
    const list = [...blocks]
    const at = list.findIndex((b) => b.page === 2)
    list.splice(at, 0, { ...(list[1] as Block), text: 'Inserted.' })
    const got = editText(blocks, draftOf(list))
    expect(got[at]).toMatchObject({ text: 'Inserted.', page: 1 })
    expect(pagesOf(got.slice(at + 1))).toEqual(pagesOf(blocks.slice(at)))
  })

  it('takes the next kept page for a new first paragraph', () => {
    const old = buildBlocks('Two.', { headings: [], pages: [[0, 3]] })
    expect(pagesOf(editText(old, 'New.\n\nTwo.'))).toEqual([3, 3])
  })

  it('gives a heading the page of the next kept paragraph, else the previous', () => {
    const old = buildBlocks('A.\n\nHead\n\nB.', { headings: [1], pages: [[1, 2]] })
    expect(pagesOf(editText(old, 'A.\n\nHead\n\nB.'))).toEqual([1, 2, 2])
    expect(pagesOf(editText(old, 'A.\n\nHead'))).toEqual([1, 1])
  })

  it('matches equal paragraphs in order', () => {
    const old = buildBlocks('A.\n\nSame.\n\nB.\n\nSame.', { headings: [], pages: [[2, 2]] })
    expect(pagesOf(editText(old, 'A.\n\nSame.\n\nB.\n\nSame.'))).toEqual([1, 1, 2, 2])
    expect(pagesOf(editText(old, 'A.\n\nB.\n\nSame.'))).toEqual([1, 2, 2])
    expect(pagesOf(editText(old, 'B.\n\nA.\n\nSame.\n\nSame.'))).toEqual([2, 1, 1, 2])
  })

  it('is fast for 5,000 equal paragraphs', () => {
    const text = Array.from({ length: 5_000 }, () => 'Same.').join('\n\n')
    const old = buildBlocks(text, none)
    const start = performance.now()
    expect(editText(old, text)).toHaveLength(5_000)
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('facts of a draft', () => {
  it('leaves headings out of the count', () => {
    const draft = draftOf(blocks)
    expect(factsOfDraft(blocks, draft)).toEqual({
      paragraphs: 26,
      characters: draft.length,
      tokens: Math.ceil(draft.length / 4),
    })
    expect(factsOfDraft(blocks, '')).toEqual({ paragraphs: 0, characters: 0, tokens: 0 })
  })
})

describe('opening and name', () => {
  it('cuts the first paragraph at 64 characters', () => {
    const got = openingOf(blocks)
    expect(got).toBe('This agreement is made between Northmoor Refrigeration Services …')
    expect(got).toHaveLength(65)
    expect(openingOf(buildBlocks('Short\nline.', none))).toBe('Short line.')
    expect(openingOf([])).toBe('')
    expect(openingOf(buildBlocks(`${'a'.repeat(63)}😀 end`, none))).toBe(`${'a'.repeat(63)}…`)
  })

  it('names a text from its first line', () => {
    expect(nameFrom('\n  A title  \nmore')).toBe('A title')
    expect(nameFrom('x'.repeat(80))).toHaveLength(60)
    expect(nameFrom('   ')).toBe('')
  })
})
