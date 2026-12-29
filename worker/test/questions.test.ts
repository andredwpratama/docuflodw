import { describe, expect, test } from 'vitest'
import type { Question } from '@/lib/api-types'
import { addDocument, e, person } from './helpers'

const body = (question: string, over: object = {}) => ({
  question,
  mode: 'fast',
  status: 'done',
  short: '$1',
  citations: [{ text: 'It is $1.', paragraph: 1, sentence: 0, source: 'It is $1.' }],
  near: [1],
  textVersion: 1,
  ...over,
})

async function setUp() {
  const who = await person()
  const { id } = await addDocument(who)
  const at = `/api/documents/${id}/questions`
  const all = async () => (await who.get(at)).json<Question[]>()
  const add = async (q: string, over?: object) => (await who.post(at, body(q, over))).json<Question>()
  return { who, at, all, add }
}

test('saved answers come back oldest first', async () => {
  const { all, add } = await setUp()
  const first = await add('one')
  await add('two')
  expect(first).toMatchObject({ question: 'one', paragraphsRead: [], near: [1], textVersion: 1 })
  expect((await all()).map((q) => q.question)).toEqual(['one', 'two'])
})

test('an id replaces that answer in place', async () => {
  const { who, at, all, add } = await setUp()
  const first = await add('one')
  await add('two')
  const res = await who.post(at, body('one again', { id: first.id, textVersion: 2 }))
  expect(res.status).toBe(200)
  expect(await res.json()).toMatchObject({ id: first.id, createdAt: first.createdAt, textVersion: 2 })
  expect((await all()).map((q) => q.question)).toEqual(['one again', 'two'])
})

test("another document's question id is not touched", async () => {
  const a = await setUp()
  const b = await setUp()
  const theirs = await a.add('theirs')
  const made = await b.add('mine', { id: theirs.id })
  expect(made.id).not.toBe(theirs.id)
  expect(await a.all()).toEqual([theirs])
})

test('the browser cannot save a failed answer', async () => {
  const { who, at } = await setUp()
  expect((await who.post(at, body('q', { status: 'failed' }))).status).toBe(400)
})

test('clear and undo only the latest clear', async () => {
  const { who, at, all, add } = await setUp()
  await add('one')
  expect((await who.del(at)).status).toBe(204)
  await new Promise((resolve) => setTimeout(resolve, 5))
  await add('two')
  await add('three')
  await who.del(at)
  expect(await all()).toEqual([])
  const back = await (await who.post(`${at}/restore`)).json<Question[]>()
  expect(back.map((q) => q.question)).toEqual(['two', 'three'])
  expect(await all()).toEqual(back)
})

describe('history limit', () => {
  test('keeps the newest 200', async () => {
    const { all, add } = await setUp()
    // The first 199 go straight into the table: only the ones that pass the limit matter here.
    const id = (await e.DB.prepare('SELECT id FROM documents').first<{ id: string }>())!.id
    const row = e.DB.prepare(
      `INSERT INTO questions (id, document_id, question, mode, status, short, citations, near,
         paragraphs_read, text_version, created_at)
       VALUES (?1, ?2, ?1, 'fast', 'missing', '', '[]', '[]', '[]', 1, ?3)`,
    )
    await e.DB.batch(Array.from({ length: 199 }, (_, i) => row.bind(`q${i}`, id, i + 1)))
    for (let i = 199; i < 202; i++) await add(`q${i}`)
    const kept = await all()
    expect(kept).toHaveLength(200)
    expect(kept[0]?.question).toBe('q2')
  })
})
