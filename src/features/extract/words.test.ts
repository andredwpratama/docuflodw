import { describe, expect, it } from 'vitest'
import type { Extraction } from '@/lib/api-types'
import { ranWith } from '@/lib/rows'
import type { ExtractField, ExtractValue } from '@/lib/types'
import {
  cellText,
  changedSince,
  dotGrid,
  excerpt,
  keepLabel,
  runNote,
  starter,
  valueSize,
  whyText,
} from './words'

const value = (over: Partial<ExtractValue> = {}): ExtractValue => ({
  text: '$1,810',
  paragraph: 23,
  status: 'differs',
  suggestion: '$1,180',
  settled: false,
  ...over,
})
const fields: ExtractField[] = [
  { id: 'a', name: 'Unit', type: 'Text' },
  { id: 'b', name: 'Fee', type: 'Money' },
]
const ran = (over: Partial<Extraction> = {}): Extraction => ({
  ...starter('item', 1),
  itemName: 'unit',
  fields,
  rows: [{ id: 'r', key: 'x', values: { a: value(), b: value({ settled: true }) } }],
  ranWith: ranWith('unit', fields),
  paragraphsRead: 26,
  ...over,
})
const note = (extraction: Extraction, over = {}) =>
  runNote({ extraction, left: 31, backAt: '07:00', paragraphs: 26, textVersion: 1, ...over })

describe('fields changed since the last run', () => {
  it('counts a new, retyped or renamed item, but not a renamed or removed field', () => {
    expect(changedSince(ran())).toBe(false)
    expect(changedSince(ran({ fields: [fields[0]!] }))).toBe(false)
    expect(changedSince(ran({ fields: [{ ...fields[0]!, name: 'Code' }, fields[1]!] }))).toBe(false)
    expect(changedSince(ran({ fields: [...fields, { id: 'c', name: 'Date', type: 'Date' }] }))).toBe(true)
    expect(changedSince(ran({ fields: [{ ...fields[0]!, type: 'Number' }] }))).toBe(true)
    expect(changedSince(ran({ itemName: 'machine' }))).toBe(true)
  })
  it('ignores a field without a name, which is never sent', () => {
    expect(changedSince(ran({ fields: [...fields, { id: 'c', name: ' ', type: 'Text' }] }))).toBe(false)
  })
})

describe('the note under the button', () => {
  it('says what matters most', () => {
    expect(note(ran())).toBe('Uses about 2 AI answers. Checked values stay.')
    expect(note(ran({ rows: null }))).toBe('Uses about 2 AI answers.')
    expect(note(ran({ paragraphsRead: 60 }), { paragraphs: 412 })).toMatch(/^Read 60 of 412 paragraphs\./)
    expect(note(ran(), { textVersion: 2 })).toMatch(/^The text changed since this run\./)
    expect(note(ran({ itemName: 'x' }))).toMatch(/^Fields changed since the last run\./)
    expect(note(ran({ itemName: '' }))).toContain('what the item is')
    expect(note(ran({ fields: [] }))).toContain('Name at least one field')
    expect(note(ran(), { left: 0 })).toBe('Free AI answers are used up until 07:00.')
    expect(note(ran(), { left: 1 })).toContain('You have 1 left')
  })
})

describe('a value', () => {
  it('has words for each status', () => {
    expect(whyText(value(), false)).toBe('The AI wrote $1,810, which is not in the text.')
    expect(whyText(value({ status: 'ok' }), false)).toBe('Found word for word in paragraph 23.')
    expect(whyText(value({ status: 'ok' }), true)).toContain('text changed')
    expect(whyText(undefined, false)).toContain('Extract again')
    expect(cellText(value({ text: '', status: 'none' }))).toBe('Not stated')
    expect(cellText(value({ text: '', status: 'ok', settled: true }))).toBe('Left blank')
  })
  it('names the button after what it does', () => {
    expect(keepLabel(value(), '$1,810')).toBe('Keep $1,810')
    expect(keepLabel(value({ text: '', status: 'none' }), ' ')).toBe('Leave blank')
    expect(keepLabel(value({ status: 'ok' }), 'x')).toBe('Save value')
  })
  it('fits its block', () => {
    expect(valueSize('$640')).toBe(80)
    expect(valueSize('15 February 2027')).toBe(26)
  })
})

describe('excerpt', () => {
  it('keeps a short paragraph whole', () => {
    expect(excerpt('Annual fee $1,180.', '$1,180')).toEqual({
      before: 'Annual fee ',
      mark: '$1,180',
      after: '.',
    })
    expect(excerpt('Annual fee.', '')).toEqual({ before: '', mark: '', after: 'Annual fee.' })
  })
  it('cuts a long one around the value, between words', () => {
    const text = `${'before words '.repeat(60)}$1,180${' after words'.repeat(60)}`
    const { before, mark, after } = excerpt(text, '$1,180')
    expect(mark).toBe('$1,180')
    expect(before).toMatch(/^…(before|words) /)
    expect(after).toMatch(/ (after|words)…$/)
    expect((before + mark + after).length).toBeLessThanOrEqual(172)
  })
  it('starts at the beginning when the value is there or unknown', () => {
    const text = 'one two three '.repeat(60)
    expect(excerpt(text, 'missing').before).toBe('')
    expect(excerpt(text, 'missing').after.length).toBeGreaterThan(150)
  })
})

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `r${i}`, key: '', values: { a: value({ status: 'ok' }) } }))

describe('dots', () => {
  it('has one for each value', () => {
    const grid = dotGrid(rows(6), fields, { rowId: 'r0', fieldId: 'a' })
    expect(grid.columns).toBe(2)
    expect(grid.dots.slice(0, 2)).toEqual(['picked', 'empty'])
  })
  it('never draws more than 400 and keeps an open one visible', () => {
    const many = rows(300)
    many[211]!.values.a = value()
    const wide = Array.from({ length: 20 }, (_, i) => ({ ...fields[0]!, id: i ? `x${i}` : 'a' }))
    const grid = dotGrid(many, wide, null)
    expect(grid.dots.length).toBeLessThanOrEqual(400)
    expect(grid.dots.filter((d) => d === 'open')).toHaveLength(1)
  })
})
