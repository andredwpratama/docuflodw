import { describe, expect, it } from 'vitest'
import { saveExtractionSchema } from './api-types'
import documentFixture from '../../docs/design/fixtures/document.json'
import fixture from '../../docs/design/fixtures/extract-check.json'
import { isOpen, nextOpen, ranWith, rowLabel, rowsFromReply, settle, summarize } from './rows'
import type { Block, ExtractField, ExtractMode, ExtractRow, FieldType, Paragraph } from './types'

const paragraphs = (documentFixture.blocks as unknown as Block[]).filter(
  (b): b is Paragraph => b.kind === 'p',
)
const items = fixture.cases.filter((c) => c.mode === 'item')
const names = [...new Set(items.map((c) => c.field))]
const fields: ExtractField[] = names.map((name) => ({
  id: name,
  name,
  type: items.find((c) => c.field === name)?.type as FieldType,
}))
const reply = [...new Set(items.map((c) => c.row))].map((row) => ({
  values: items
    .filter((c) => c.row === row)
    .map((c) => ({ text: c.value, paragraph: c.paragraph as number | null })),
}))
const ids = () => {
  let n = 0
  return () => `r${++n}`
}
const run = (
  previous: ExtractRow[] | null = null,
  rows = reply,
  sent = fields,
  mode: ExtractMode = 'item',
) => {
  let n = 100
  return rowsFromReply(rows, sent, paragraphs, previous, () => `r${previous ? ++n : n++ - 99}`, mode)
}
const first = () => rowsFromReply(reply, fields, paragraphs, null, ids(), 'item')

const two: ExtractField[] = [
  { id: 'u', name: 'Unit', type: 'Text' },
  { id: 'f', name: 'Fee', type: 'Money' },
]
const item = (unit: string, fee: string, paragraph: number | null = null) => ({
  values: [
    { text: unit, paragraph },
    { text: fee, paragraph },
  ],
})
const small = (previous: ExtractRow[] | null, ...rows: ReturnType<typeof item>[]) => run(previous, rows, two)

describe('the sample run', () => {
  it('marks every value as extract-check.json does', () => {
    const rows = first()
    expect(rows).toHaveLength(6)
    for (const c of items) {
      const row = rows.find((r) => r.values['Unit']?.text === c.row)
      expect(row?.values[c.field]).toEqual({
        text: c.value,
        paragraph: c.paragraph,
        status: c.status,
        suggestion: c.suggestion,
        settled: false,
      })
    }
  })

  it('follows the summary table of rule 5', () => {
    let rows = first()
    expect(summarize(rows, fields)).toEqual({
      text: '6 rows, 42 values, 2 to check',
      good: 40,
      total: 42,
      open: 2,
    })
    const c02 = rows[3] as ExtractRow
    rows = settle(rows, c02.id, 'Annual fee', '$1,180')
    expect(summarize(rows, fields)).toMatchObject({ text: '6 rows, 42 values, 1 to check', good: 41 })
    rows = settle(rows, (rows[5] as ExtractRow).id, 'First visit', '')
    expect(summarize(rows, fields)).toMatchObject({ text: '6 rows, 42 values, all checked', good: 42 })
  })

  it('leaves a field added after the run out of both numbers', () => {
    const added = [...fields, { id: 'new', name: 'Note', type: 'Text' } as const]
    expect(summarize(first(), added)).toMatchObject({ good: 40, total: 42, open: 2 })
  })

  it('uses singular words', () => {
    const rows = small(null, item('A', 'x'))
    expect(summarize(rows, two.slice(0, 1)).text).toBe('1 row, 1 value, 1 to check')
  })

  it('makes rows that can be saved', () => {
    const body = { itemName: 'unit', fields, rows: first(), ranWith: ranWith('unit', fields) }
    expect(saveExtractionSchema.safeParse({ ...body, paragraphsRead: 26, textVersion: 1 }).success).toBe(true)
  })
})

describe('paragraph of a value', () => {
  it('borrows the most common one of the row', () => {
    const [row] = run(
      null,
      [
        {
          values: [
            { text: 'D-01', paragraph: 25 },
            { text: '$640', paragraph: null },
          ],
        },
      ],
      two,
    )
    expect(row?.values['f']).toMatchObject({ paragraph: 25, status: 'ok' })
  })

  it('differs without any paragraph, or with one that does not exist', () => {
    const [a, b] = small(null, item('D-01', ''), item('D-01', '$640', 99))
    expect(a?.values['u']).toMatchObject({ paragraph: null, status: 'differs' })
    expect(a?.values['f']).toMatchObject({ paragraph: null, status: 'none' })
    expect(b?.values['f']).toMatchObject({ paragraph: null, status: 'differs' })
  })
})

describe('a new run', () => {
  it('keeps settled values and row ids, also when the order changes', () => {
    const rows = settle(first(), 'r4', 'Annual fee', '$1,180')
    const next = run(rows, reply.toReversed())
    expect(next.map((r) => r.id)).toEqual(['r6', 'r5', 'r4', 'r3', 'r2', 'r1'])
    expect(next[2]?.values['Annual fee']).toMatchObject({ text: '$1,180', settled: true, status: 'ok' })
  })

  it('matches equal keys in order', () => {
    const old = settle(small(null, item('A', '1', 1), item('a ', '2', 2)), 'r2', 'f', 'two')
    const next = small(old, item('A', '1', 3), item('A', '2', 4))
    expect(next.map((r) => r.id)).toEqual(['r1', 'r2'])
    expect(next[1]?.values['f']?.text).toBe('two')
  })

  it('finds a renamed row by its paragraph when that is unambiguous', () => {
    const old = small(null, item('A', '1', 1), item('B', '2', 2))
    expect(small(old, item('Unit A', '1', 1), item('B', '2', 2)).map((r) => r.id)).toEqual(['r1', 'r2'])
    const shared = small(null, item('A', '1', 1), item('B', '2', 1))
    expect(small(shared, item('C', '1', 1), item('D', '2', 1)).map((r) => r.id)).toEqual(['r101', 'r102'])
  })

  it('keeps an unmatched row only if something in it was settled', () => {
    const old = settle(small(null, item('A', '1', 1), item('B', '2', 2)), 'r2', 'f', 'mine')
    const next = small(old, item('C', '3', 3), item('D', '4', 4))
    expect(next.map((r) => r.id)).toEqual(['r101', 'r102', 'r2'])
    expect(next[2]?.values['f']?.text).toBe('mine')
    expect(run(old, [item('C', '3', 3)], two.slice(0, 1)).map((r) => r.id)).toEqual(['r101'])
  })

  it('matches the single row of document mode', () => {
    const old = settle(small(null, item('A', '1', 1)), 'r1', 'f', 'mine')
    const [row] = run(old, [item('Other', '2', 2)], two, 'document')
    expect(row).toMatchObject({ id: 'r1', key: 'other' })
    expect(row?.values['f']?.text).toBe('mine')
  })

  it('does not give the settled values of a single item to a different one', () => {
    const old = settle(small(null, item('A', '1', 1)), 'r1', 'f', 'mine')
    const next = small(old, item('Other', '2', 2))
    expect(next.map((r) => r.id)).toEqual(['r101', 'r1'])
    expect(next[0]?.values['f']?.text).toBe('2')
  })

  it('drops values of removed fields', () => {
    const next = run(first(), [item('F-01', '$1,940', 20)], two)
    expect(Object.keys(next[0]?.values ?? {})).toEqual(['u', 'f'])
  })
})

describe('checking', () => {
  it('knows what is open', () => {
    const rows = first()
    expect(isOpen(rows[3]?.values['Annual fee'])).toBe(true)
    expect(isOpen(rows[0]?.values['Annual fee'])).toBe(false)
    expect(isOpen(undefined)).toBe(false)
  })

  it('settles without changing the old rows, also an empty cell', () => {
    const rows = small(null, item('A', '1', 1))
    const added = settle(rows, 'r1', 'z', 'typed')
    expect(rows[0]?.values['z']).toBeUndefined()
    expect(added[0]?.values['z']).toEqual({
      text: 'typed',
      paragraph: 1,
      status: 'ok',
      suggestion: '',
      settled: true,
    })
  })

  it('goes row by row, then field by field, and wraps', () => {
    const rows = first()
    const a = { rowId: 'r4', fieldId: 'Annual fee' }
    const b = { rowId: 'r6', fieldId: 'First visit' }
    expect(nextOpen(rows, fields)).toEqual(a)
    expect(nextOpen(rows, fields, a)).toEqual(b)
    expect(nextOpen(rows, fields, b)).toEqual(a)
    expect(nextOpen(settle(rows, 'r6', 'First visit', ''), fields, a)).toEqual(a)
    expect(nextOpen([], fields)).toBeNull()
  })

  it('labels a row by its first field', () => {
    const rows = small(null, item('A', '1'), item('', '2'))
    expect(rowLabel(rows[0] as ExtractRow, two, 0)).toBe('A')
    expect(rowLabel(rows[1] as ExtractRow, two, 1)).toBe('Row 2')
  })

  it('tells when the fields changed, not when one was renamed', () => {
    const base = ranWith('unit', two)
    expect(ranWith('unit', [{ ...two[0]!, name: 'X' }, two[1]!])).toBe(base)
    expect(ranWith('room', two)).not.toBe(base)
    expect(ranWith('unit', [two[0]!, { ...two[1]!, type: 'Text' }])).not.toBe(base)
    expect(ranWith('unit', two.slice(1))).not.toBe(base)
  })
})
