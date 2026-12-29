import { describe, expect, it } from 'vitest'
import { drawing, kindLabel, nameFromFile, openedLabel, whenLabel } from './format'

const at = (...parts: [number, number, number, number, number]) => new Date(...parts).toISOString()

describe('folder words', () => {
  it('says what a document is', () => {
    expect(kindLabel({ source: 'pdf', pages: 4, paragraphs: 26 })).toBe('PDF, 4 pages, 26 paragraphs')
    expect(kindLabel({ source: 'pdf', pages: 1, paragraphs: 1 })).toBe('PDF, 1 page, 1 paragraph')
    expect(kindLabel({ source: 'paste', pages: null, paragraphs: 31 })).toBe('Pasted text, 31 paragraphs')
  })

  it('says when in local time', () => {
    const now = new Date(2026, 11, 29, 12, 0)
    expect(whenLabel(at(2026, 11, 29, 11, 59), new Date(2026, 11, 29, 11, 59, 30))).toBe('Just now')
    expect(whenLabel(at(2026, 11, 29, 9, 12), now)).toBe('Today, 09:12')
    expect(whenLabel(at(2026, 11, 28, 23, 0), now)).toBe('Yesterday')
    expect(whenLabel(at(2026, 11, 21, 9, 0), now)).toBe('21 December')
    expect(whenLabel(at(2025, 11, 21, 9, 0), now)).toBe('21 December 2025')
    expect(openedLabel(at(2026, 11, 29, 9, 12), now)).toBe('Opened today, 09:12')
    expect(openedLabel(at(2026, 11, 21, 9, 0), now)).toBe('Opened 21 December')
  })

  it('draws the same folder for the same id', () => {
    expect(drawing('abc')).toEqual(drawing('abc'))
    expect(drawing('abc').widths.every((w) => w > 0 && w <= 100)).toBe(true)
  })

  it('names a PDF after its file', () => {
    expect(nameFromFile('oven_servicing-quote.pdf')).toBe('oven servicing quote')
    expect(nameFromFile('Oven servicing quote - v2.PDF')).toBe('Oven servicing quote - v2')
    expect(nameFromFile('.pdf')).toBe('Untitled PDF')
  })
})
