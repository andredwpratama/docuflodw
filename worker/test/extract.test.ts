import { expect, test } from 'vitest'
import type { Extraction, ExtractResponse } from '@/lib/api-types'
import type { Block } from '@/lib/types'
import checks from '../../docs/design/fixtures/extract-check.json'
import document from '../../docs/design/fixtures/document.json'
import { toRows } from '../prompts'
import { addDocument, e, person } from './helpers'

const passages = (document.blocks as unknown as Block[]).flatMap((b) =>
  b.kind === 'p' ? [{ number: b.number, text: b.text }] : [],
)
const field = (name: string, i: number) => ({ id: `f${i + 1}`, name, type: 'Text' })
const request = (over: object = {}) => ({
  mode: 'item',
  itemName: 'refrigeration unit',
  fields: ['Unit', 'Annual fee', 'Colour'].map(field),
  passages,
  ...over,
})

async function setUp(used = 0) {
  const who = await person({ used })
  const { id } = await addDocument(who)
  return { who, id, at: `/api/documents/${id}` }
}

test('a run gives unchecked rows, costs 2 and saves nothing', async () => {
  const { who, at } = await setUp()
  const res = await who.post(`${at}/extract`, request())
  expect(res.status).toBe(200)
  const got = await res.json<ExtractResponse>()
  expect(got.balance.left).toBe(38)
  expect(got.rows).toHaveLength(6)
  expect(got.rows[3]?.values).toEqual([
    { text: 'C-02', paragraph: 23 },
    { text: '$1,810', paragraph: 23 },
    { text: '', paragraph: null },
  ])
  expect(await (await who.get(`${at}/extractions/item`)).json()).toBeNull()
})

test('document mode gives one row', async () => {
  const { who, at } = await setUp()
  const fields = checks.cases.filter((c) => c.mode === 'document').map((c, i) => field(c.field, i))
  const got = await (
    await who.post(`${at}/extract`, request({ mode: 'document', fields }))
  ).json<ExtractResponse>()
  expect(got.rows).toHaveLength(1)
  expect(got.rows[0]?.values[0]).toEqual({ text: 'Northmoor Refrigeration Services', paragraph: 1 })
})

test('it needs 2', async () => {
  const { who, at } = await setUp(39)
  const res = await who.post(`${at}/extract`, request())
  expect(res.status).toBe(429)
  expect(await res.json()).toMatchObject({ error: 'used_up', balance: { left: 1 } })
})

test.each(['quiet', 'bad-json'])('%s gives 502 and costs nothing', async (mode) => {
  const { who, at } = await setUp()
  await who.post('/api/dev/ai', { mode, delayMs: 0 })
  const res = await who.post(`${at}/extract`, request())
  expect(res.status).toBe(502)
  expect(await res.json()).toMatchObject({ error: 'ai_failed', balance: { left: 40 } })
})

test('the spent quota gives 429', async () => {
  const { who, at } = await setUp()
  await who.post('/api/dev/ai', { mode: 'quota', delayMs: 0 })
  const res = await who.post(`${at}/extract`, request())
  expect(res.status).toBe(429)
  expect(await res.json()).toMatchObject({ error: 'used_up', balance: { left: 0 } })
})

test('more than 24,000 characters is refused', async () => {
  const { who, at } = await setUp()
  const res = await who.post(
    `${at}/extract`,
    request({ passages: [{ number: 1, text: 'a'.repeat(24_001) }] }),
  )
  expect(res.status).toBe(413)
})

test('replies are cut to shape', () => {
  expect(toRows({ rows: [] }, 2, 'item')).toEqual([])
  expect(
    toRows(
      {
        rows: [
          [
            ['a', 1],
            ['b', 0],
            ['c', 2],
          ],
          'junk',
          [1, 2],
        ],
      },
      2,
      'item',
    ),
  ).toEqual([
    {
      values: [
        { text: 'a', paragraph: 1 },
        { text: 'b', paragraph: null },
      ],
    },
  ])
  expect(toRows({ rows: [[[5, '3']]] }, 2, 'item')).toEqual([
    {
      values: [
        { text: '5', paragraph: null },
        { text: '', paragraph: null },
      ],
    },
  ])
  expect(toRows({ rows: Array.from({ length: 301 }, () => [['a', 1]]) }, 1, 'item')).toHaveLength(300)
  expect(toRows({ rows: [[['a', 1]], [['b', 1]]] }, 1, 'document')).toHaveLength(1)
  expect(toRows({ rows: ['junk'] }, 1, 'item')).toBeNull()
  expect(toRows({}, 1, 'item')).toBeNull()
  expect(toRows(undefined, 1, 'item')).toBeNull()
})

test('saved rows come back as they were, one set per mode', async () => {
  const { who, at, id } = await setUp()
  const value = { text: '$1', paragraph: 1, status: 'ok', suggestion: '', settled: true }
  const body = {
    itemName: 'unit',
    fields: [field('Fee', 0)],
    rows: [{ id: 'r1', key: '$1', values: { f1: value } }],
    ranWith: 'sig',
    paragraphsRead: 3,
    textVersion: 1,
  }
  const put = await who.put(`${at}/extractions/item`, body)
  expect(put.status).toBe(200)
  const saved = await (await who.get(`${at}/extractions/item`)).json<Extraction>()
  expect(saved).toMatchObject({ ...body, mode: 'item' })
  expect(await put.json()).toEqual(saved)

  await who.put(`${at}/extractions/item`, { ...body, rows: null, ranWith: null })
  expect(await (await who.get(`${at}/extractions/item`)).json()).toMatchObject({ rows: null })
  const n = await e.DB.prepare('SELECT COUNT(*) AS n FROM extractions WHERE document_id = ?1')
    .bind(id)
    .first('n')
  expect(n).toBe(1)
  expect(await (await who.get(`${at}/extractions/document`)).json()).toBeNull()
  expect((await who.get(`${at}/extractions/other`)).status).toBe(404)
})
