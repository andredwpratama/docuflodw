/** Words, sizes and drawings of the Extract screen. No React, so they are tested on their own. */
import type { Extraction } from '@/lib/api-types'
import { COST } from '@/lib/limits'
import { isOpen, ranWith } from '@/lib/rows'
import { locate } from '@/lib/match'
import type { ExtractField, ExtractMode, ExtractRow, ExtractValue } from '@/lib/types'

const count = (n: number) => n.toLocaleString('en-US')
export const nameOf = (field: ExtractField) => field.name.trim() || 'New field'
export const named = (fields: ExtractField[]) => fields.filter((f) => f.name.trim())

/** What the form holds before anything was saved: common fields, there to be changed. */
export function starter(mode: ExtractMode, textVersion: number): Extraction {
  const fields: ExtractField[] =
    mode === 'item'
      ? [
          { id: 'f1', name: 'Name', type: 'Text' },
          { id: 'f2', name: 'Date', type: 'Date' },
          { id: 'f3', name: 'Amount', type: 'Money' },
        ]
      : [
          { id: 'f1', name: 'Start date', type: 'Date' },
          { id: 'f2', name: 'End date', type: 'Date' },
          { id: 'f3', name: 'Total', type: 'Money' },
        ]
  return {
    mode,
    itemName: '',
    fields,
    rows: null,
    ranWith: null,
    paragraphsRead: null,
    textVersion,
    updatedAt: '',
  }
}

/** What `ranWith` of src/lib/rows.ts writes. */
type Ran = [itemName: string, fields: [id: string, type: string][]]

/** Whether a new run would ask for something the last one did not. Removing a field does not. */
export function changedSince(e: Extraction): boolean {
  if (!e.rows || !e.ranWith) return false
  const [item, fields] = JSON.parse(e.ranWith) as Ran
  const [itemNow, fieldsNow] = JSON.parse(ranWith(e.itemName, named(e.fields))) as Ran
  const known = new Set(fields.map((f) => f.join(' ')))
  return (e.mode === 'item' && item !== itemNow) || fieldsNow.some((f) => !known.has(f.join(' ')))
}

export function runNote(o: {
  extraction: Extraction
  left: number
  backAt: string
  /** Of the document as it is now. */
  paragraphs: number
  textVersion: number
}): string {
  const { extraction: e, left, backAt } = o
  if (left < COST.extract) {
    return left === 0
      ? `Free AI answers are used up until ${backAt}.`
      : `Extract needs ${COST.extract} AI answers. You have ${left} left until ${backAt}.`
  }
  if (!named(e.fields).length) return 'Name at least one field first.'
  if (e.mode === 'item' && !e.itemName.trim()) return 'Say what the item is first, such as an invoice line.'
  const cost = `Uses about ${COST.extract} AI answers.`
  if (!e.rows) return cost
  if (e.textVersion < o.textVersion) return `The text changed since this run. ${cost}`
  if (changedSince(e)) return `Fields changed since the last run. ${cost}`
  const partly =
    e.paragraphsRead !== null && e.paragraphsRead < o.paragraphs
      ? `Read ${count(e.paragraphsRead)} of ${count(o.paragraphs)} paragraphs. `
      : ''
  return `${partly}${cost} Checked values stay.`
}

export function cellText(value: ExtractValue | undefined): string {
  if (!value) return 'Extract again'
  return value.text || (value.settled ? 'Left blank' : 'Not stated')
}

/** The headline of the value on stage. */
export const shownText = (value: ExtractValue | undefined) =>
  value ? value.text || (value.settled ? 'Blank' : 'Not stated') : 'Not filled'

export function whyText(value: ExtractValue | undefined, staleText: boolean): string {
  if (!value) return 'Extract again to fill this field.'
  if (value.settled) return 'You settled this value.'
  if (staleText) return 'The text changed since this run. Extract again to check this value.'
  if (value.status === 'differs') return `The AI wrote ${value.text}, which is not in the text.`
  if (value.status === 'none') return 'The document gives no value. Type one or leave it blank.'
  return `Found word for word in paragraph ${value.paragraph}.`
}

export function keepLabel(value: ExtractValue | undefined, draft: string): string {
  const text = draft.trim()
  if (value && isOpen(value)) {
    if (!text) return 'Leave blank'
    if (value.status === 'differs' && text.length <= 24) return `Keep ${text}`
  }
  return 'Save value'
}

export const valueSize = (text: string) =>
  Math.max(26, Math.min(80, Math.floor(430 / Math.max(5, text.length))))

export type Excerpt = { before: string; mark: string; after: string }
const EXCERPT = 170

/** The part of a paragraph around a value, short enough for the band on the sheet. */
export function excerpt(paragraph: string, value: string, max = EXCERPT): Excerpt {
  const at = value ? locate(value, paragraph) : null
  const [start, end] = at ?? [0, 0]
  if (paragraph.length <= max) {
    return {
      before: paragraph.slice(0, start),
      mark: paragraph.slice(start, end),
      after: paragraph.slice(end),
    }
  }
  const mark = paragraph.slice(start, Math.min(end, start + max))
  const room = max - mark.length
  const after = Math.min(paragraph.length, end + Math.max(Math.floor(room / 2), room - start))
  const before = Math.max(0, start - (room - (after - end)))
  // Cut between words.
  let head = paragraph.slice(before, start)
  if (before > 0) head = `…${head.replace(/^\S*\s/, '')}`
  let tail = paragraph.slice(end, after)
  if (after < paragraph.length || mark.length < end - start) tail = `${tail.replace(/\s\S*$/, '')}…`
  return { before: head, mark, after: tail }
}

export type Dot = 'good' | 'open' | 'empty' | 'picked'
const STRENGTH: Dot[] = ['good', 'empty', 'picked', 'open']
const MAX_DOTS = 400
const AREA = { width: 148, height: 120 }

/** One dot for each value; in a very large table, one for each run of values. */
export function dotGrid(
  rows: ExtractRow[],
  fields: ExtractField[],
  picked: { rowId: string; fieldId: string } | null,
): { dots: Dot[]; columns: number; gap: number } {
  const all = rows.flatMap((row) =>
    fields.map((field): Dot => {
      const value = row.values[field.id]
      if (isOpen(value)) return 'open'
      if (!value) return 'empty'
      return picked?.rowId === row.id && picked.fieldId === field.id ? 'picked' : 'good'
    }),
  )
  const size = Math.max(1, Math.ceil(all.length / MAX_DOTS))
  const dots: Dot[] = []
  for (let i = 0; i < all.length; i += size) {
    dots.push(STRENGTH[Math.max(...all.slice(i, i + size).map((d) => STRENGTH.indexOf(d)))]!)
  }
  const natural = Math.max(1, fields.length)
  if (size === 1 && natural <= 8 && rows.length <= 6) return { dots, columns: natural, gap: 5 }
  const columns = Math.max(
    natural > 8 ? 9 : 8,
    Math.ceil(Math.sqrt((dots.length * AREA.width) / AREA.height)),
  )
  return { dots, columns, gap: columns > 14 ? 2 : 3 }
}
