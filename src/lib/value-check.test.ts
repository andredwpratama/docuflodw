import { describe, expect, it } from 'vitest'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/extract-check.json'
import type { Block, FieldType, Paragraph } from './types'
import { checkValue, locate } from './value-check'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)
const textOf = (number: number) => paragraphs[number - 1]?.text

describe('extract-check.json', () => {
  it('has the 48 cases and 11 edge cases', () => {
    expect(fixture.cases).toHaveLength(48)
    expect(fixture.edgeCases).toHaveLength(11)
  })

  it.each([...fixture.cases, ...fixture.edgeCases])('$value in $paragraph is $status', (c) => {
    expect(checkValue(c.value, c.type as FieldType, textOf(c.paragraph))).toEqual({
      status: c.status,
      suggestion: c.suggestion,
    })
  })
})

describe('table of rule 5', () => {
  it.each([
    ['$1,810', 'Money', 23, 'differs', '$1,180'],
    ['', 'Date', 25, 'none', ''],
    ['$1,940', 'Money', 20, 'ok', ''],
    ['15 °C', 'Text', 20, 'differs', ''],
    ['$100', 'Money', 8, 'differs', ''],
  ] as const)('%s', (value, type, number, status, suggestion) => {
    expect(checkValue(value, type, textOf(number))).toEqual({ status, suggestion })
  })
})

describe('as a whole', () => {
  it.each([
    ['1', '$1,940 a year', 'differs'],
    ['940', '$1,940 a year', 'differs'],
    ['1', 'interest of 1.5% a month', 'differs'],
    ['$15', 'a change of -$15 today', 'differs'],
    ['5 days', 'within 3–5 days', 'ok'],
    ["the customer's", 'at the customer’s request', 'ok'],
    ['$1,940', 'The fee is $1,940.', 'ok'],
    ['cat', 'concatenate the cat', 'ok'],
  ] as const)('%s in %s', (value, paragraph, status) => {
    expect(checkValue(value, 'Text', paragraph).status).toBe(status)
  })

  it('differs when the paragraph does not exist', () => {
    expect(checkValue('$5', 'Money', undefined)).toEqual({ status: 'differs', suggestion: '' })
    expect(checkValue(' ', 'Money', undefined)).toEqual({ status: 'none', suggestion: '' })
  })
})

describe('amounts offered', () => {
  it.each([
    ['Total $1,234.56 due.', '$1,234.56'],
    ['Total €1.200,50 due.', '€1.200,50'],
    ['Total £75 due.', '£75'],
    ['Total Rp 1.500.000 due.', 'Rp 1.500.000'],
    ['Total Rp1.500 due.', 'Rp1.500'],
    ['Total USD 1,200 due.', 'USD 1,200'],
    ['Total 1,200 EUR due.', '1,200 EUR'],
    ['Total US$40 due.', 'US$40'],
    ['Total $2 million due.', '$2 million'],
    ['$5 now and $5 later.', '$5'],
    ['Nothing about 12 months.', ''],
    ['$5 now and €6 later.', ''],
  ])('%s', (paragraph, suggestion) => {
    expect(checkValue('$999', 'Money', paragraph).suggestion).toBe(suggestion)
  })
})

describe('dates offered', () => {
  it.each([
    ['Due 8 February 2027.', '8 February 2027'],
    ['Due February 8, 2027.', 'February 8, 2027'],
    ['Due 2027-02-08.', '2027-02-08'],
    ['Due 08/02/2027.', '08/02/2027'],
    ['From 1 March 2027 to 2 March 2027.', ''],
    ['Every 6 months.', ''],
  ])('%s', (paragraph, suggestion) => {
    expect(checkValue('9 May 2030', 'Date', paragraph).suggestion).toBe(suggestion)
  })

  it('offers nothing for Text and Number', () => {
    expect(checkValue('6', 'Number', 'Pay $5.').suggestion).toBe('')
    expect(checkValue('x', 'Text', 'Due 2027-02-08.').suggestion).toBe('')
  })
})

const slice = (value: string, paragraph: string) => {
  const at = locate(value, paragraph)
  return at && paragraph.slice(...at)
}

describe('locate', () => {
  it('returns positions in the original text', () => {
    expect(slice('walk-in freezer', 'A  Walk-in \n\t Freezer, bay.')).toBe('Walk-in \n\t Freezer')
    expect(slice('-15 °C', 'İ alarm −15 °C.')).toBe('−15 °C')
    expect(slice('$1', '$1,940 then $1.')).toBe('$1')
    expect(locate('$1', '$1,940 then $1.')).toEqual([12, 14])
  })

  it('is null when the value is absent or empty', () => {
    expect(locate('', 'text')).toBeNull()
    expect(locate('15 °C', 'at −15 °C')).toBeNull()
  })
})
