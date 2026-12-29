/** The Extract table: rows from an AI reply, checking, and what a new run keeps. */
import { MAX_ROWS } from './limits'
import { fold } from './match'
import { cut } from './text'
import type { ExtractResponse } from './api-types'
import type { ExtractField, ExtractMode, ExtractRow, ExtractValue, Paragraph } from './types'
import { checkValue } from './value-check'

const MAX_VALUE = 2_000

type Given = ExtractResponse['rows'][number]
type Cell = { rowId: string; fieldId: string }

/** The paragraph most values of a row point at, the first on a tie. */
function commonParagraph(paragraphs: (number | null)[]): number | null {
  const counts = new Map<number, number>()
  for (const n of paragraphs) if (n !== null) counts.set(n, (counts.get(n) ?? 0) + 1)
  let best: number | null = null
  for (const [n, count] of counts) if (best === null || count > (counts.get(best) ?? 0)) best = n
  return best
}

const rowParagraph = (row: ExtractRow) => commonParagraph(Object.values(row.values).map((v) => v.paragraph))

function checkedRow(
  given: Given,
  fields: ExtractField[],
  texts: Map<number, string>,
  id: string,
): ExtractRow {
  const fallback = commonParagraph(given.values.map((v) => v.paragraph))
  const values = fields.map((field, i): [string, ExtractValue] => {
    const text = cut((given.values[i]?.text ?? '').trim(), MAX_VALUE)
    const cited = given.values[i]?.paragraph ?? fallback
    const source = cited === null ? undefined : texts.get(cited)
    const check = checkValue(text, field.type, source)
    const paragraph = source === undefined ? null : cited
    return [field.id, { text, paragraph, ...check, settled: false }]
  })
  const key = cut(fold(given.values[0]?.text ?? ''), MAX_VALUE)
  return { id, key, values: Object.fromEntries(values) }
}

/** Items grouped by a key, in their order. Items without a key are left out. */
function group<T, K>(items: T[], keyOf: (item: T) => K | null): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    if (key === null) continue
    const list = groups.get(key)
    if (list) list.push(item)
    else groups.set(key, [item])
  }
  return groups
}

/** Which previous row each new row continues. */
function matchRows(
  rows: ExtractRow[],
  previous: ExtractRow[],
  mode: ExtractMode,
): Map<ExtractRow, ExtractRow> {
  const matches = new Map<ExtractRow, ExtractRow>()
  // The one row of a document stays itself, whatever its values. A single item may be another item.
  if (mode === 'document' && rows.length === 1 && previous.length === 1)
    return matches.set(rows[0]!, previous[0]!)
  const byKey = group(previous, (r) => r.key || null)
  for (const row of rows) {
    const old = byKey.get(row.key)?.shift()
    if (old) matches.set(row, old)
  }
  const used = new Set(matches.values())
  const left = group(
    previous.filter((r) => !used.has(r)),
    rowParagraph,
  )
  const fresh = group(
    rows.filter((r) => !matches.has(r)),
    rowParagraph,
  )
  for (const [paragraph, list] of fresh) {
    const old = left.get(paragraph)
    if (list.length === 1 && old?.length === 1) matches.set(list[0]!, old[0]!)
  }
  return matches
}

/** Only the values of the fields that are still there. */
function valuesFor(row: ExtractRow, fields: ExtractField[]): [string, ExtractValue][] {
  return fields.flatMap(({ id }) => {
    const value = row.values[id]
    return value ? [[id, value] as [string, ExtractValue]] : []
  })
}

function carryOver(row: ExtractRow, old: ExtractRow, fields: ExtractField[]): ExtractRow {
  const settled = valuesFor(old, fields).filter(([, value]) => value.settled)
  return { ...row, id: old.id, values: { ...row.values, ...Object.fromEntries(settled) } }
}

export function rowsFromReply(
  reply: ExtractResponse['rows'],
  fields: ExtractField[],
  paragraphs: Paragraph[],
  previous: ExtractRow[] | null,
  newId: () => string,
  mode: ExtractMode,
): ExtractRow[] {
  const texts = new Map(paragraphs.map((p) => [p.number, p.text]))
  const rows = reply.map((given) => checkedRow(given, fields, texts, ''))
  const matches = matchRows(rows, previous ?? [], mode)
  const merged = rows.map((row) => {
    const old = matches.get(row)
    return old ? carryOver(row, old, fields) : { ...row, id: newId() }
  })
  const used = new Set(matches.values())
  const kept = (previous ?? [])
    .filter((row) => !used.has(row) && valuesFor(row, fields).some(([, v]) => v.settled))
    .map((row) => ({ ...row, values: Object.fromEntries(valuesFor(row, fields)) }))
  return [...merged.slice(0, Math.max(0, MAX_ROWS - kept.length)), ...kept].slice(0, MAX_ROWS)
}

export function isOpen(value: ExtractValue | undefined): boolean {
  return value !== undefined && !value.settled && value.status !== 'ok'
}

export function settle(rows: ExtractRow[], rowId: string, fieldId: string, text: string): ExtractRow[] {
  return rows.map((row) => {
    if (row.id !== rowId) return row
    const paragraph = row.values[fieldId]?.paragraph ?? rowParagraph(row)
    const value: ExtractValue = {
      text: cut(text, MAX_VALUE),
      paragraph,
      status: 'ok',
      suggestion: '',
      settled: true,
    }
    return { ...row, values: { ...row.values, [fieldId]: value } }
  })
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export function summarize(
  rows: ExtractRow[],
  fields: ExtractField[],
): { text: string; good: number; total: number; open: number } {
  const values = rows.flatMap((row) => valuesFor(row, fields).map(([, value]) => value))
  const total = values.length
  const open = values.filter(isOpen).length
  const state = open ? `${open} to check` : 'all checked'
  const text = `${plural(rows.length, 'row')}, ${plural(total, 'value')}, ${state}`
  return { text, good: total - open, total, open }
}

export function nextOpen(rows: ExtractRow[], fields: ExtractField[], after?: Cell): Cell | null {
  const cells = rows.flatMap((row) => fields.map((field) => ({ row, fieldId: field.id })))
  const from = after ? cells.findIndex((c) => c.row.id === after.rowId && c.fieldId === after.fieldId) : -1
  const ordered = [...cells.slice(from + 1), ...cells.slice(0, from + 1)]
  const found = ordered.find((c) => isOpen(c.row.values[c.fieldId]))
  return found ? { rowId: found.row.id, fieldId: found.fieldId } : null
}

export function rowLabel(row: ExtractRow, fields: ExtractField[], index: number): string {
  const first = fields[0] && row.values[fields[0].id]?.text.trim()
  return first || `Row ${index + 1}`
}

export function ranWith(itemName: string, fields: ExtractField[]): string {
  return JSON.stringify([itemName.trim(), fields.map((f) => [f.id, f.type])])
}
