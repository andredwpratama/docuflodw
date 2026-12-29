import { describe, expect, it } from 'vitest'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/extract-check.json'
import { fileName, toCsv, toJson, toTsv } from './export'
import { rowsFromReply } from './rows'
import type { Block, ExtractField, ExtractRow, FieldType, Paragraph } from './types'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)
const d01 = fixture.cases.filter((c) => c.row === 'D-01')
const fields: ExtractField[] = d01.map((c) => ({ id: c.field, name: c.field, type: c.type as FieldType }))
let n = 0
const rows = rowsFromReply(
  [{ values: d01.map((c) => ({ text: c.value, paragraph: c.paragraph })) }],
  fields,
  paragraphs,
  null,
  () => `r${++n}`,
  'item',
)

const make = (...texts: string[]): [ExtractRow[], ExtractField[]] => {
  const list = texts.map((_, i): ExtractField => ({ id: `f${i}`, name: `F${i}`, type: 'Text' }))
  const values = Object.fromEntries(
    texts.map((text, i) => [
      `f${i}`,
      { text, paragraph: 1, status: 'ok' as const, suggestion: '', settled: false },
    ]),
  )
  return [[{ id: 'r', key: '', values }], list]
}
const cell = (text: string) => toTsv(...make(text)).split('\n')[1]

describe('copy rows', () => {
  it('writes the D-01 row of rule 6', () => {
    const [header, row] = toTsv(rows, fields).split('\n')
    expect(header).toBe('Unit\tType\tLocation\tAlarm\tServiced\tFirst visit\tAnnual fee')
    expect(row).toBe('D-01\tdisplay chiller\tshop counter\t7 °C\tevery 12 months\t\t$640')
  })

  it('turns tabs and line breaks into spaces', () => {
    expect(cell('a\tb\r\nc\nd')).toBe('a b c d')
  })

  it.each([
    ['=1+1', "'=1+1"],
    ['+49 30', "'+49 30"],
    ['@sum', "'@sum"],
    ['-15 °C', "'-15 °C"],
    ['\t=1', "' =1"],
    ['"=1"', '\'"=1"'],
    ['-15', '-15'],
    ['+1,200.50', '+1,200.50'],
    ['-4%', '-4%'],
    ['−15 °C', '−15 °C'],
  ])('guards %j', (value, expected) => {
    expect(cell(value)).toBe(expected)
  })
})

describe('CSV', () => {
  it('has a byte order mark, CRLF and a To check column', () => {
    expect(toCsv(rows, fields)).toBe(
      '﻿Unit,Type,Location,Alarm,Serviced,First visit,Annual fee,To check\r\n' +
        'D-01,display chiller,shop counter,7 °C,every 12 months,,$640,First visit\r\n',
    )
  })

  it('quotes per RFC 4180 and guards formulas', () => {
    const [list, two] = make('a,b "c"\nd', '=x')
    expect(toCsv(list, two)).toBe('﻿F0,F1,To check\r\n"a,b ""c""\nd",\'=x,\r\n')
  })

  it('joins several open fields', () => {
    const [list, two] = make('', '')
    for (const value of Object.values(list[0]!.values)) value.status = 'none'
    expect(toCsv(list, two)).toContain('\r\n,,F0; F1\r\n')
  })
})

describe('JSON', () => {
  it('uses the field names, and To check as a list', () => {
    expect(JSON.parse(toJson(rows, fields))).toEqual([
      {
        Unit: 'D-01',
        Type: 'display chiller',
        Location: 'shop counter',
        Alarm: '7 °C',
        Serviced: 'every 12 months',
        'First visit': '',
        'Annual fee': '$640',
        'To check': ['First visit'],
      },
    ])
  })

  it('keeps every field when names repeat or are missing', () => {
    const [list, sent] = make('1', '2', '3', '4', '=5')
    const named = sent.map((f, i) => ({ ...f, name: ['A', 'A', '', 'To check', '__proto__'][i]! }))
    const [object] = JSON.parse(toJson(list, named)) as Record<string, unknown>[]
    expect(Object.keys(object!)).toEqual(['A', 'A 2', 'New field', 'To check 2', '__proto__', 'To check'])
    expect(toJson(list, named)).toContain('"=5"')
  })
})

describe('file name', () => {
  it('uses the document name', () => {
    expect(fileName('Cold store maintenance agreement', 'csv')).toBe('Cold store maintenance agreement.csv')
    expect(fileName('a/b: c?', 'json')).toBe('a b c.json')
    expect(fileName(' ../ ', 'csv')).toBe('document.csv')
  })
})
