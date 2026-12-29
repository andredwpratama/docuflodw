/** How a value is compared with a paragraph, docs/rules.md rule 5. */

type Folded = { text: string; starts: number[]; ends: number[] }

function foldChar(char: string): string {
  if (char === '−' || char === '–') return '-'
  if (char === '’') return "'"
  return char.toLowerCase()
}

/** Folds the text and remembers where each folded unit came from. */
function foldWithPositions(original: string): Folded {
  // Collected in a list: reading a string while appending to it is quadratic on a long paragraph.
  const parts: string[] = []
  const starts: number[] = []
  const ends: number[] = []
  let at = 0
  let afterSpace = false
  for (const char of original) {
    const next = at + char.length
    const space = /\s/.test(char)
    if (space && afterSpace) {
      ends[ends.length - 1] = next
    } else {
      const out = space ? ' ' : foldChar(char)
      parts.push(out)
      for (let i = 0; i < out.length; i += 1) {
        starts.push(at)
        ends.push(next)
      }
    }
    afterSpace = space
    at = next
  }
  return { text: parts.join(''), starts, ends }
}

export function fold(text: string): string {
  return foldWithPositions(text).text.trim()
}

const WORD_BEFORE = /[\p{L}\p{M}\p{N}]$/u
const WORD_AFTER = /^[\p{L}\p{M}\p{N}]/u

function isWhole(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 3), start)
  const rest = text.slice(end, end + 2)
  if (WORD_BEFORE.test(before) || WORD_AFTER.test(rest)) return false
  const first = text.charAt(start)
  // A number must not be cut out of a longer one, such as "940" in "1,940".
  if (/\d/.test(first) && /\d[.,]$/.test(before)) return false
  if (/\d/.test(text.charAt(end - 1)) && /^[.,]\d/.test(rest)) return false
  // A "-" after a letter or digit is a hyphen; otherwise it is a minus sign that would be lost.
  const minus = before.endsWith('-') && !WORD_BEFORE.test(before.slice(0, -1))
  return !(minus && /[\d\p{Sc}]/u.test(first))
}

/** Position of the value in the original paragraph, only where it stands as a whole. */
export function locate(value: string, paragraph: string): [start: number, end: number] | null {
  const needle = fold(value)
  if (!needle) return null
  const hay = foldWithPositions(paragraph)
  for (let at = hay.text.indexOf(needle); at >= 0; at = hay.text.indexOf(needle, at + 1)) {
    const end = at + needle.length
    if (isWhole(hay.text, at, end)) return [hay.starts[at] ?? 0, hay.ends[end - 1] ?? paragraph.length]
  }
  return null
}
