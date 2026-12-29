/** Sample data for the local app: the invented documents of the design. */
import type { ExtractRow, FieldType, ValueStatus, Block } from '@/lib/types'
import { ranWith } from '@/lib/rows'
import { openingOf, toStored } from '@/lib/split'
import deep from '../../docs/design/fixtures/deep-analysis.json'
import documentFixture from '../../docs/design/fixtures/document.json'
import checks from '../../docs/design/fixtures/extract-check.json'
import fast from '../../docs/design/fixtures/fast-scan.json'
import { newId } from '../store'

const DAY = 24 * 60 * 60 * 1000
const FAST_QUESTION = 'What does an emergency call-out cost?'
const DEEP_QUESTION = 'How do we end this agreement early?'
const blocks = documentFixture.blocks as unknown as Block[]

type NewDocument = {
  name: string
  source: 'paste' | 'pdf'
  pages: number | null
  paragraphs: number
  characters: number
  opening: string
  text: string
  marks: object
  openedAt: number
}

async function insertDocument(db: D1Database, userId: string, d: NewDocument): Promise<string> {
  const id = newId()
  await db
    .prepare(
      `INSERT INTO documents (id, user_id, name, source, pages, paragraphs, characters, opening,
         text, marks, opened_at, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)`,
    )
    .bind(
      id,
      userId,
      d.name,
      d.source,
      d.pages,
      d.paragraphs,
      d.characters,
      d.opening,
      d.text,
      JSON.stringify(d.marks),
      d.openedAt,
    )
    .run()
  return id
}

type SeedQuestion = {
  question: string
  mode: 'fast' | 'deep'
  short: string
  citations: { text: string; paragraph: number; sentence: number; source: string }[]
  near: number[]
  paragraphsRead: number[]
  createdAt: number
}

async function insertQuestion(db: D1Database, documentId: string, q: SeedQuestion): Promise<string> {
  const id = newId()
  await db
    .prepare(
      `INSERT INTO questions (id, document_id, question, mode, status, short, citations, near,
         paragraphs_read, text_version, created_at)
       VALUES (?1, ?2, ?3, ?4, 'done', ?5, ?6, ?7, ?8, 1, ?9)`,
    )
    .bind(
      id,
      documentId,
      q.question,
      q.mode,
      q.short,
      JSON.stringify(q.citations),
      JSON.stringify(q.near),
      JSON.stringify(q.paragraphsRead),
      q.createdAt,
    )
    .run()
  return id
}

async function insertExtraction(
  db: D1Database,
  documentId: string,
  itemName: string,
  fields: { id: string; name: string; type: FieldType }[],
  rows: ExtractRow[],
) {
  await db
    .prepare(
      `INSERT INTO extractions (id, document_id, mode, item_name, fields, rows, row_count, ran_with,
         paragraphs_read, text_version, updated_at)
       VALUES (?1, ?2, 'item', ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9)`,
    )
    .bind(
      newId(),
      documentId,
      itemName,
      JSON.stringify(fields),
      JSON.stringify(rows),
      rows.length,
      ranWith(itemName, fields),
      blocks.filter((b) => b.kind === 'p').length,
      Date.now(),
    )
    .run()
}

/** The checked item extraction of extract-check.json. */
function sampleExtraction() {
  const cases = checks.cases.filter((c) => c.mode === 'item')
  const names = [...new Set(cases.map((c) => c.field))]
  const fields = names.map((name, i) => ({
    id: `f${i + 1}`,
    name,
    type: cases.find((c) => c.field === name)!.type as FieldType,
  }))
  const rows = [...new Set(cases.map((c) => c.row))].map((key, i) => ({
    id: `r${i + 1}`,
    key,
    values: Object.fromEntries(
      cases
        .filter((c) => c.row === key)
        .map((c) => [
          fields.find((f) => f.name === c.field)!.id,
          {
            text: c.value,
            paragraph: c.paragraph,
            status: c.status as ValueStatus,
            suggestion: c.suggestion,
            settled: false,
          },
        ]),
    ),
  }))
  return { fields, rows }
}

export async function seedSample(
  db: D1Database,
  userId: string,
  { extraction = false, openedAt = Date.now() } = {},
) {
  const paragraphs = blocks.filter((b) => b.kind === 'p')
  const documentId = await insertDocument(db, userId, {
    name: documentFixture.name,
    source: 'pdf',
    pages: documentFixture.pages,
    paragraphs: paragraphs.length,
    characters: documentFixture.characters,
    opening: openingOf(blocks),
    openedAt,
    ...toStored(blocks),
  })
  const source = (number: number, sentence: number) =>
    paragraphs.find((p) => p.number === number)!.sentences[sentence]!

  const quick = fast.cases.find((c) => c.question === FAST_QUESTION)!
  const quote = quick.quote!
  const reply = deep.sampleReplies.find((r) => r.question === DEEP_QUESTION)!
  const questionIds = [
    await insertQuestion(db, documentId, {
      question: FAST_QUESTION,
      mode: 'fast',
      short: quick.big,
      citations: [{ ...quote, source: quote.text }],
      near: [],
      paragraphsRead: [],
      createdAt: openedAt - 120_000,
    }),
    await insertQuestion(db, documentId, {
      question: DEEP_QUESTION,
      mode: 'deep',
      short: reply.short,
      citations: reply.sentences.map((s) => ({ ...s, source: source(s.paragraph, s.sentence) })),
      near: [],
      paragraphsRead: [19, 17, 18],
      createdAt: openedAt - 60_000,
    }),
  ]
  if (extraction) {
    const { fields, rows } = sampleExtraction()
    await insertExtraction(db, documentId, 'refrigeration unit', fields, rows)
  }
  return { documentId, questionIds }
}

/** The other five rows of Library.dc.html. Only their facts matter, the text is filler. */
const OTHERS = [
  [
    'Harbour kiosk lease',
    'The landlord lets the kiosk at the north end of the quay to the tenant',
    11,
    94,
    7,
    1,
    1,
  ],
  [
    'Spring supplier quotes',
    'Flour, strong white, 25 kg, price per sack delivered before 07:00',
    null,
    31,
    0,
    14,
    4,
  ],
  [
    'Fire safety inspection, unit 4',
    'The inspection took place on 2 December with all alarms in service',
    6,
    48,
    3,
    9,
    7,
  ],
  [
    'Staff handbook 2026',
    'Welcome. This handbook sets out how we work and what you can expect',
    38,
    412,
    12,
    0,
    16,
  ],
  [
    'Packaging returns policy',
    'Clean pallets and crates are credited when they reach the depot within',
    null,
    17,
    2,
    0,
    43,
  ],
] as const

export async function seedLibrary(db: D1Database, userId: string) {
  const now = Date.now()
  const sample = await seedSample(db, userId, { extraction: true, openedAt: now })
  const documentIds = [sample.documentId]

  for (const [name, first, pages, count, asked, rowCount, daysAgo] of OTHERS) {
    const texts = Array.from({ length: count }, (_, i) =>
      i === 0 ? `${first}.` : `Sample paragraph ${i + 1} of ${name}.`,
    )
    const id = await insertDocument(db, userId, {
      name,
      source: pages ? 'pdf' : 'paste',
      pages,
      paragraphs: count,
      characters: texts.join('\n\n').length,
      opening: `${first.slice(0, 63)}…`,
      text: texts.join('\n\n'),
      marks: {
        headings: [],
        pages: pages
          ? Array.from({ length: pages - 1 }, (_, i) => [Math.floor(((i + 1) * count) / pages), i + 2])
          : [],
      },
      openedAt: now - daysAgo * DAY,
    })
    documentIds.push(id)

    for (let i = 0; i < asked; i++) {
      await insertQuestion(db, id, {
        question: `Sample question ${i + 1}`,
        mode: 'fast',
        short: '',
        citations: [{ text: `${first}.`, paragraph: 1, sentence: 0, source: `${first}.` }],
        near: [],
        paragraphsRead: [],
        createdAt: now - daysAgo * DAY - (asked - i) * 60_000,
      })
    }
    if (rowCount) {
      const rows = Array.from({ length: rowCount }, (_, i) => ({
        id: `r${i + 1}`,
        key: `Item ${i + 1}`,
        values: {
          f1: { text: `Item ${i + 1}`, paragraph: 1, status: 'ok' as const, suggestion: '', settled: true },
        },
      }))
      await insertExtraction(db, id, 'item', [{ id: 'f1', name: 'Item', type: 'Text' }], rows)
    }
  }
  return { documentId: sample.documentId, documentIds }
}
