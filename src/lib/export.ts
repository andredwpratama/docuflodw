/** Copy rows, CSV and JSON, docs/rules.md rule 6. */
import { isOpen } from './rows'
import type { ExtractField, ExtractRow } from './types'

const TO_CHECK = 'To check'
const NUMBER = /^[+-]?\d+(?:[.,]\d+)*%?$/

/** A leading quote mark keeps a spreadsheet from running the text as a formula. */
function guard(text: string, start: string = text.trimStart()): string {
  return /^[=+\-@]/.test(start) && !NUMBER.test(text.trim()) ? `'${text}` : text
}

const nameOf = (field: ExtractField) => field.name.trim() || 'New field'
const textOf = (row: ExtractRow, field: ExtractField) => row.values[field.id]?.text ?? ''

function tsvCell(value: string): string {
  const flat = value.replace(/\r\n|[\t\n\r\u2028\u2029]/g, ' ')
  // A pasted cell may lose its double quotes, so look behind them too.
  return guard(flat, flat.replace(/^[\s"]+/, ''))
}

export function toTsv(rows: ExtractRow[], fields: ExtractField[]): string {
  const table = [fields.map(nameOf), ...rows.map((row) => fields.map((f) => textOf(row, f)))]
  return table.map((line) => line.map(tsvCell).join('\t')).join('\n')
}

function quote(value: string): string {
  return /[",\r\n]|^\s|\s$/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

export function toCsv(rows: ExtractRow[], fields: ExtractField[]): string {
  const lines = rows.map((row) => {
    const open = fields.filter((f) => isOpen(row.values[f.id])).map(nameOf)
    return [...fields.map((f) => textOf(row, f)), open.join('; ')]
  })
  const table = [[...fields.map(nameOf), TO_CHECK], ...lines]
  return `\uFEFF${table.map((line) => `${line.map((v) => quote(guard(v))).join(',')}\r\n`).join('')}`
}

/** Field names as object keys, numbered from 2 when they repeat. */
function keysOf(fields: ExtractField[]): string[] {
  const used = new Set([TO_CHECK])
  return fields.map((field) => {
    const name = nameOf(field)
    let key = name
    for (let n = 2; used.has(key); n += 1) key = `${name} ${n}`
    used.add(key)
    return key
  })
}

export function toJson(rows: ExtractRow[], fields: ExtractField[]): string {
  const keys = keysOf(fields)
  const objects = rows.map((row) => {
    const values = fields.map((f, i) => [keys[i]!, textOf(row, f)])
    const open = fields.flatMap((f, i) => (isOpen(row.values[f.id]) ? [keys[i]!] : []))
    return Object.fromEntries([...values, [TO_CHECK, open]])
  })
  return JSON.stringify(objects, null, 2)
}

export function fileName(documentName: string, extension: 'csv' | 'json'): string {
  const safe = documentName
    // oxlint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '')
  return `${safe || 'document'}.${extension}`
}
