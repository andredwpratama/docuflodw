/**
 * Turns the positioned text of a PDF into headings and numbered paragraphs.
 * docs/rules.md section 1. Pure: pdf.js is read in features/library/read-pdf.ts.
 */
import { buildBlocks } from './split'
import type { Block, Marks } from './types'

export type PdfItem = {
  text: string
  x: number
  /** Baseline, from the bottom of the page. */
  y: number
  width: number
  /** The size of the type. */
  height: number
  fontName: string
  hasEOL?: boolean
}

type Row = { y: number; size: number; items: PdfItem[] }
type Line = { text: string; x: number; right: number; y: number; size: number; bold: boolean }
type Draft = { heading: boolean; page: number; text: string }

const BOLD = /bold|black|heavy|semibold|demi/i
/** A gap wider than this share of the type size is a space between words. */
const SPACE = 0.15
const SENTENCE_END = /[.!?]["'’”)\]]*$/
const LIST_MARK = /^(\d{1,3}(\.\d{1,3})*[.)]|\([a-z\d]{1,3}\)|[a-z]\)|[•▪◦‣–-])\s/
const LOWER = /^\p{Ll}/u
const PAGE_NUMBER = /^(page\s*)?#+(\s*(of|\/)\s*#+)?$|^[-–—]\s*#+\s*[-–—]$/

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

/** The value that covers the most characters. */
function commonest<T>(entries: [value: T, characters: number][], fallback: T): T {
  const totals = new Map<T, number>()
  for (const [value, n] of entries) totals.set(value, (totals.get(value) ?? 0) + n)
  let best = fallback
  let most = 0
  for (const [value, total] of totals) if (total > most) [best, most] = [value, total]
  return best
}

/** Items that share a baseline, top row first. */
function rowsOf(items: PdfItem[]): Row[] {
  const rows: Row[] = []
  const sorted = items.filter((i) => i.text.trim()).toSorted((a, b) => b.y - a.y || a.x - b.x)
  for (const item of sorted) {
    const size = item.height || 10
    const row = rows.at(-1)
    if (row && row.y - item.y <= Math.min(row.size, size) * 0.5) {
      row.items.push(item)
      row.size = Math.max(row.size, size)
    } else rows.push({ y: item.y, size, items: [item] })
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x)
  return rows
}

function lineOf(items: PdfItem[], y: number): Line {
  let text = ''
  let right = -Infinity
  for (const item of items) {
    const gap = item.x - right
    if (text && gap > (item.height || 10) * SPACE && !/\s$/.test(text)) text += ' '
    text += item.text
    right = Math.max(right, item.x + item.width)
  }
  const size = commonest(
    items.map((i) => [Math.round((i.height || 10) * 2) / 2, i.text.length]),
    10,
  )
  return {
    text: text.replace(/\s+/g, ' ').trim(),
    x: items[0]!.x,
    right,
    y,
    size,
    bold: items.every((i) => BOLD.test(i.fontName)),
  }
}

/** The usual distance between baselines, capped so that loosely set pages still split. */
function spacing(lines: { y: number; size: number }[], size: number): number {
  const gaps = lines.slice(1).map((line, i) => lines[i]!.y - line.y)
  const usual = median(gaps.filter((gap) => gap > 0))
  return Math.min(usual || size * 1.2, size * 1.8)
}

/** Headers, footers and page numbers: the same words or number at the same place on most pages. */
function withoutRepeats(pages: Row[][]): Row[][] {
  if (pages.length < 3) return pages
  const needed = Math.floor(pages.length / 2) + 1
  const seen = new Map<string, { y: number; page: number; row: Row }[]>()

  pages.forEach((rows, page) => {
    const usual = spacing(rows, median(rows.map((r) => r.size)))
    const set = (from: Row[]) => {
      // Rows at the edge that a clear gap sets apart from the text.
      let apart = 0
      for (let k = 0; k < 2 && k + 1 < from.length; k += 1) {
        if (Math.abs(from[k]!.y - from[k + 1]!.y) > usual * 1.5) apart = k + 1
      }
      from.slice(0, 2).forEach((row, k) => {
        const text = lineOf(row.items, row.y).text.toLowerCase()
        const pattern = text.replace(/\d+/g, '#')
        const numbered = PAGE_NUMBER.test(pattern) || k < apart
        const key = numbered ? pattern : text
        const list = seen.get(key) ?? []
        list.push({ y: row.y, page, row })
        seen.set(key, list)
      })
    }
    set(rows)
    set(rows.toReversed())
  })

  const drop = new Set<Row>()
  for (const list of seen.values()) {
    for (const one of list) {
      const same = list.filter((other) => Math.abs(other.y - one.y) <= 6)
      if (new Set(same.map((s) => s.page)).size >= needed) drop.add(one.row)
    }
  }
  return pages.map((rows) => rows.filter((row) => !drop.has(row)))
}

/** Where a clear vertical gutter splits the page into two columns of running text, or `null`. */
function gutterOf(rows: Row[]): number | null {
  const items = rows.flatMap((r) => r.items)
  if (rows.length < 5) return null
  const min = Math.min(...items.map((i) => i.x))
  const max = Math.max(...items.map((i) => i.x + i.width))
  const size = median(items.map((i) => i.height || 10))
  // A title or a note may run across both columns.
  const allowed = Math.max(1, Math.floor(rows.length * 0.15))

  let best: { from: number; to: number } | null = null
  let from: number | null = null
  for (let x = min + (max - min) * 0.3; x <= min + (max - min) * 0.7; x += 1) {
    const crossing = items.filter((i) => i.x < x && i.x + i.width > x).length
    if (crossing > allowed) from = null
    else {
      from ??= x
      if (!best || x - from > best.to - best.from) best = { from, to: x }
    }
  }
  if (!best || best.to - best.from < size * 1.2) return null
  const middle = (best.from + best.to) / 2

  const widths: [number[], number[]] = [[], []]
  for (const row of rows) {
    const sides = splitRow(row, middle)
    if (!sides) continue
    sides.forEach((side, i) => {
      if (!side.length) return
      const last = side.at(-1)!
      widths[i]!.push(last.x + last.width - side[0]!.x)
    })
  }
  // A table also has a gutter, but its cells do not fill their column.
  const column = Math.min(middle - min, max - middle)
  return widths.every((list) => list.length >= 5 && median(list) >= column * 0.6) ? middle : null
}

/** The left and right parts of a row, or `null` when something runs across the gutter. */
function splitRow(row: Row, gutter: number): [PdfItem[], PdfItem[]] | null {
  if (row.items.some((i) => i.x < gutter && i.x + i.width > gutter)) return null
  return [row.items.filter((i) => i.x < gutter), row.items.filter((i) => i.x >= gutter)]
}

/** The runs of lines of one page, in reading order. */
function segmentsOf(rows: Row[]): Line[][] {
  const gutter = gutterOf(rows)
  if (gutter === null) return [rows.map((r) => lineOf(r.items, r.y))]
  const segments: Line[][] = []
  let across: Line[] = []
  let left: Line[] = []
  let right: Line[] = []
  const flush = (...lists: Line[][]) => segments.push(...lists.filter((l) => l.length))
  for (const row of rows) {
    const sides = splitRow(row, gutter)
    if (!sides) {
      flush(left, right)
      left = []
      right = []
      across.push(lineOf(row.items, row.y))
      continue
    }
    flush(across)
    across = []
    if (sides[0].length) left.push(lineOf(sides[0], row.y))
    if (sides[1].length) right.push(lineOf(sides[1], row.y))
  }
  flush(across, left, right)
  return segments
}

/** Joins the next line on, mending a word hyphenated at the end of the line. */
function join(text: string, next: string): string {
  if (text.endsWith('\u00ad')) return text.slice(0, -1) + next
  if (!/\p{L}-$/u.test(text)) return `${text} ${next}`
  return LOWER.test(next) ? text.slice(0, -1) + next : text + next
}

export function itemsToBlocks(pages: PdfItem[][]): Block[] {
  const kept = withoutRepeats(pages.map(rowsOf))
  const segmented = kept.map(segmentsOf)
  const all = segmented.flat(2)
  const body = commonest(
    all.map((l) => [l.size, l.text.length]),
    10,
  )
  const bodyIsBold = commonest(
    all.map((l) => [l.bold, l.text.length]),
    false,
  )
  const isHeading = (line: Line) =>
    line.text.length <= 90 &&
    !/[.,;]$/.test(line.text) &&
    /\p{L}/u.test(line.text) &&
    (line.size >= body * 1.15 || (line.bold && !bodyIsBold && line.size >= body))

  const drafts: Draft[] = []
  let previous: Line | undefined

  segmented.forEach((segments, index) => {
    const usual = spacing(
      segments.flat().filter((l) => l.size === body),
      body,
    )
    for (const segment of segments) {
      const margin = Math.min(...segment.map((l) => l.x))
      const edge = Math.max(...segment.map((l) => l.right))
      segment.forEach((line, i) => {
        const current = drafts.at(-1)
        const before = previous
        previous = line
        const heading = isHeading(line)
        const far =
          i > 0 && before !== undefined && before.y - line.y > Math.max(usual, line.size * 1.2) * 1.3
        const sized = before !== undefined && Math.abs(before.size - line.size) > 0.75

        let fresh = !current || !before || current.heading !== heading || sized || far
        if (!fresh && !heading && i === 0) {
          // A new page or column carries the paragraph on only in the middle of a sentence.
          fresh = SENTENCE_END.test(current!.text) || !LOWER.test(line.text)
        } else if (!fresh && !heading) {
          const ended = SENTENCE_END.test(current!.text)
          const indented = line.x > margin + line.size * 0.8 && before!.x <= margin + line.size * 0.3
          const listed =
            LIST_MARK.test(line.text) &&
            (ended ||
              /[:;]$/.test(current!.text) ||
              LIST_MARK.test(current!.text) ||
              before!.right < edge * 0.8)
          fresh = (indented && ended) || listed
        } else if (heading && i === 0) fresh = true

        if (fresh) drafts.push({ heading, page: index + 1, text: line.text })
        else current!.text = join(current!.text, line.text)
      })
    }
  })

  // A document set all in one style has no headings to speak of.
  if (!drafts.some((d) => !d.heading)) for (const draft of drafts) draft.heading = false

  const marks: Marks = { headings: [], pages: [] }
  let page = 1
  drafts.forEach((draft, i) => {
    if (draft.heading) marks.headings.push(i)
    if (draft.page !== page) marks.pages.push([i, draft.page])
    page = draft.page
  })
  return buildBlocks(drafts.map((d) => d.text).join('\n\n'), marks)
}
