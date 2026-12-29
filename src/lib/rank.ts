/** BM25 ranking, docs/rules.md rule 2. Word lists and functions are the prototype's, known misses and all. */
import type { Paragraph } from './types'

const STOP = new Set(
  'a an the of to in for on at by is are be do does did we i you our my your this that it its and or if with from as can may will would should must have has had was were what when who which how why where there any about tell me say says document agreement much many long get happen happens mean'.split(
    ' ',
  ),
)
// A Map, so that a word such as "constructor" is not looked up on Object.prototype.
const SAME = new Map(
  Object.entries({
    cancel: 'end',
    terminate: 'end',
    leave: 'end',
    stop: 'end',
    exit: 'end',
    price: 'cost',
    charge: 'cost',
    expense: 'cost',
    overdue: 'late',
    spoil: 'lost',
    spoiled: 'lost',
    damage: 'lost',
    repair: 'service',
    maintain: 'service',
    increase: 'rise',
    yearly: 'annual',
    raise: 'rise',
    urgent: 'emergency',
    bill: 'invoice',
    begin: 'start',
  }),
)

export function stem(word: string): string {
  let x = word
  if (x.length > 4)
    x = x
      .replace(/(ies)$/, 'y')
      .replace(/(ing|ed)$/, '')
      .replace(/([^s])s$/, '$1')
  return SAME.get(word) ?? SAME.get(x) ?? x
}

export function words(text: string): string[] {
  return (
    text
      .toLowerCase()
      .replace(/call-outs?/g, 'callout')
      .match(/[a-z0-9$][a-z0-9$.,-]*[a-z0-9]|[a-z0-9]/g) ?? []
  )
}

export function terms(text: string): string[] {
  return words(text)
    .filter((w) => !STOP.has(w))
    .map(stem)
}

export type Hit = { paragraph: number; score: number; cover: number }

type Doc = { number: number; length: number; counts: Map<string, number> }
type Index = { docs: Doc[]; average: number; frequency: Map<string, number> }

const cache = new WeakMap<Paragraph[], Index>()

function indexOf(paragraphs: Paragraph[]): Index {
  const known = cache.get(paragraphs)
  if (known) return known
  const frequency = new Map<string, number>()
  const docs = paragraphs.map((p): Doc => {
    const list = terms(`${p.text} ${p.section}`)
    const counts = new Map<string, number>()
    for (const term of list) counts.set(term, (counts.get(term) ?? 0) + 1)
    for (const term of counts.keys()) frequency.set(term, (frequency.get(term) ?? 0) + 1)
    return { number: p.number, length: list.length, counts }
  })
  const average = docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1)
  const index = { docs, average, frequency }
  cache.set(paragraphs, index)
  return index
}

export function rank(paragraphs: Paragraph[], question: string): { terms: string[]; hits: Hit[] } {
  const asked = [...new Set(terms(question))]
  if (!asked.length) return { terms: asked, hits: [] }
  const { docs, average, frequency } = indexOf(paragraphs)
  const weighted = asked.map((term) => {
    const df = frequency.get(term) ?? 0
    return { term, idf: Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) }
  })
  const hits: Hit[] = []
  for (const doc of docs) {
    let score = 0
    let seen = 0
    for (const { term, idf } of weighted) {
      const f = doc.counts.get(term)
      if (!f) continue
      seen += 1
      score += (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * doc.length) / average))
    }
    if (score > 0) hits.push({ paragraph: doc.number, score, cover: seen / asked.length })
  }
  // The sort is stable, so ties keep document order.
  hits.sort((a, b) => b.score - a.score)
  return { terms: asked, hits }
}

export function fits(hit: Hit): boolean {
  return hit.cover > 0.5
}

/** The sentence with the most question terms, the first on a tie. */
export function bestSentence(paragraph: Paragraph, asked: string[]): number {
  let best = 0
  let top = -1
  paragraph.sentences.forEach((sentence, i) => {
    const found = terms(sentence)
    const count = asked.filter((term) => found.includes(term)).length
    if (count > top) {
      top = count
      best = i
    }
  })
  return best
}
