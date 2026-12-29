/** The words and numbers a folder shows. */
import type { DocumentSummary } from '@/lib/api-types'
import { MAX_NAME } from '@/lib/limits'
import { cut } from '@/lib/text'

export const count = (n: number) => n.toLocaleString('en-US')
export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? '' : 's'}`

export function kindLabel(d: Pick<DocumentSummary, 'source' | 'pages' | 'paragraphs'>): string {
  const what = d.source === 'pdf' ? `PDF, ${plural(d.pages ?? 1, 'page')}` : 'Pasted text'
  return `${what}, ${plural(d.paragraphs, 'paragraph')}`
}

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })

/** 'Just now', 'Today, 09:12', 'Yesterday', '21 December' or '21 December 2025', in local time. */
export function whenLabel(iso: string, now = new Date()): string {
  const then = new Date(iso)
  if (now.getTime() - then.getTime() < 60_000) return 'Just now'
  if (then.toDateString() === now.toDateString()) return `Today, ${time.format(then)}`
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (then.toDateString() === yesterday.toDateString()) return 'Yesterday'
  const date = dayMonth.format(then)
  return then.getFullYear() === now.getFullYear() ? date : `${date} ${then.getFullYear()}`
}

/** As it reads after "Opened": only month names keep their capital. */
export const openedLabel = (iso: string, now?: Date) =>
  `Opened ${whenLabel(iso, now).replace(/^(Just|Today|Yesterday)/, (word) => word.toLowerCase())}`

export function matches(d: Pick<DocumentSummary, 'name' | 'opening'>, query: string): boolean {
  return `${d.name} ${d.opening}`.toLowerCase().includes(query)
}

const TILTS = [-1.8, 1.4, -0.8, 2, -1.4]
const WIDTHS = [58, 96, 90, 97, 84, 92, 88]

/** The drawn paper of a folder: the same for the same document. */
export function drawing(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  const seed = (hash % 97) + 1
  return {
    tilt: `${TILTS[hash % TILTS.length]}deg`,
    widths: WIDTHS.map((w, i) => (i ? w - ((seed * (i + 3) * 7) % 26) : w)),
    /** Which line is the orange one, when questions were asked. */
    asked: 1 + (seed % 2),
  }
}

export function nameFromFile(file: string): string {
  let name = file.replace(/\.pdf$/i, '').trim()
  if (!name.includes(' ')) name = name.replace(/[_-]+/g, ' ').trim()
  return cut(name, MAX_NAME).trim() || 'Untitled PDF'
}
