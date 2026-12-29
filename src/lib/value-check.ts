import { fold, locate } from './match'
import type { FieldType, ValueStatus } from './types'

export { locate }

const NUMBER = String.raw`\d(?:[\d.,]*\d)?`
const SCALE = String.raw`(?:\s(?:thousand|million|billion|ribu|juta|miliar)\b)?`
const CURRENCY = String.raw`(?:(?:US|A|S)?\$|€|£|¥|(?<!\p{L})(?:Rp\.?|USD|EUR|GBP|IDR))`
const MONEY = new RegExp(
  `(?:[-−])?${CURRENCY}\\s?${NUMBER}${SCALE}|${NUMBER}${SCALE}\\s?(?:€|(?:USD|EUR|GBP|IDR)(?!\\p{L}))`,
  'gu',
)

const MONTH = String.raw`(?:January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b\.?)`
const DAY = String.raw`\d{1,2}(?:st|nd|rd|th)?`
const DATE = new RegExp(
  [
    String.raw`\b${DAY}\s${MONTH}\s\d{4}\b`,
    String.raw`\b${MONTH}\s${DAY},?\s\d{4}\b`,
    String.raw`\b\d{4}-\d{2}-\d{2}\b`,
    String.raw`\b\d{1,2}/\d{1,2}/\d{4}\b`,
  ].join('|'),
  'gi',
)

const PATTERNS: Partial<Record<FieldType, RegExp>> = { Money: MONEY, Date: DATE }

/** The paragraph's own value, only when it has exactly one of the kind. */
function onlyOne(type: FieldType, paragraph: string): string {
  const pattern = PATTERNS[type]
  if (!pattern) return ''
  const found = new Map((paragraph.match(pattern) ?? []).map((m) => [fold(m), m]))
  return found.size === 1 ? ([...found.values()][0] ?? '') : ''
}

export function checkValue(
  value: string,
  type: FieldType,
  paragraph: string | undefined,
): { status: ValueStatus; suggestion: string } {
  if (!value.trim()) return { status: 'none', suggestion: '' }
  if (paragraph === undefined) return { status: 'differs', suggestion: '' }
  if (locate(value, paragraph)) return { status: 'ok', suggestion: '' }
  return { status: 'differs', suggestion: onlyOne(type, paragraph) }
}
