/** Shapes shared by the browser, the Worker and the tests. */

export type Heading = { kind: 'h'; page: number; text: string }
export type Paragraph = {
  kind: 'p'
  page: number
  /** From 1. This is the number people see and the AI cites. */
  number: number
  /** Text of the last heading before it, or an empty string. */
  section: string
  text: string
  sentences: string[]
}
export type Block = Heading | Paragraph

/** Stored beside the text. A block is a run of text between blank lines, counted from 0. */
export type Marks = {
  headings: number[]
  /** `[block, page]`, one entry each time the page changes. Empty for pasted text. */
  pages: [block: number, page: number][]
}

export type Mode = 'fast' | 'deep'
export type AnswerStatus = 'done' | 'missing' | 'failed'
export type Citation = {
  /** The sentence of the answer. In a Fast scan it is the quote itself. */
  text: string
  paragraph: number
  /** From 0. */
  sentence: number
  /** The sentence of the document that supports it. */
  source: string
}

export type Answer = { status: AnswerStatus; short: string; citations: Citation[] }

/** What Deep analysis sends: a paragraph cut into numbered sentences. */
export type Passage = { number: number; sentences: string[] }

export type FieldType = 'Text' | 'Number' | 'Money' | 'Date'
export type ExtractMode = 'item' | 'document'
export type ExtractField = { id: string; name: string; type: FieldType }
export type ValueStatus = 'ok' | 'differs' | 'none'
export type ExtractValue = {
  text: string
  paragraph: number | null
  status: ValueStatus
  /** The document's own value, offered when it is the only one of its kind. */
  suggestion: string
  /** A person used, kept, typed or left it blank. A new run keeps it. */
  settled: boolean
}
export type ExtractRow = {
  id: string
  /** The first field as the AI first gave it. Finds the same row again after a new run. */
  key: string
  /** By field id. A field added after the run has no entry. */
  values: Record<string, ExtractValue>
}
