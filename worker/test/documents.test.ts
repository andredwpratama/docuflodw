import { createScheduledController } from 'cloudflare:test'
import { describe, expect, test } from 'vitest'
import type { DocumentSummary } from '@/lib/api-types'
import production from '../index'
import { addDocument, e, framed, meta, type Person, person } from './helpers'

const list = async (who: Person) => (await who.get('/api/documents')).json<DocumentSummary[]>()

async function read(who: Person, id: string) {
  const res = await who.get(`/api/documents/${id}`)
  const body = await res.text()
  const end = body.indexOf('\n')
  return { res, meta: JSON.parse(body.slice(0, end)), text: body.slice(end + 1) }
}

const count = (table: string) => e.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<number>('n')

test('text goes in and comes out unchanged', async () => {
  const who = await person()
  const text = 'Harga sewa “Rp 5” — 😀 漢字.\r\n\nSecond\tparagraph.\n{"not":"meta"}\n'
  const marks = { headings: [0], pages: [[1, 2]] as [number, number][] }
  const made = await addDocument(who, text, { name: ' Lease ', source: 'pdf', pages: 2, marks })
  expect(made).toMatchObject({ name: 'Lease', textVersion: 1, questions: 0, rows: 0, cited: [] })

  const got = await read(who, made.id)
  expect(got.res.headers.get('content-type')).toBe('text/plain; charset=utf-8')
  expect(got.text).toBe(text)
  expect(got.meta).toMatchObject({ id: made.id, name: 'Lease', source: 'pdf', pages: 2, marks })
  expect(got.meta).not.toHaveProperty('text')
})

test('500,000 characters fit and one more does not', async () => {
  const who = await person()
  const text = '漢'.repeat(500_000)
  const made = await addDocument(who, text, { characters: 500_000 })
  expect((await read(who, made.id)).text).toHaveLength(500_000)

  const res = await who.post('/api/documents', framed(meta(), `${text}a`))
  expect(res.status).toBe(413)
  expect(await res.json()).toEqual({ error: 'too_long' })
  const huge = await who.post('/api/documents', framed(meta(), 'a'.repeat(2_100_000)))
  expect(huge.status).toBe(413)
})

test.each([
  ['no text', framed(meta(), '')],
  ['only spaces', framed(meta(), ' \n ')],
  ['no first line', JSON.stringify(meta())],
  ['broken meta', 'nonsense\ntext'],
  ['no name', framed(meta({ name: ' ' }), 'text')],
])('refuses %s', async (_, body) => {
  const res = await (await person()).post('/api/documents', body)
  expect(res.status).toBe(400)
  expect(await res.json()).toEqual({ error: 'invalid' })
})

test('the 26th document is refused, also when two arrive at once', async () => {
  const who = await person()
  for (let i = 0; i < 24; i++) await addDocument(who)
  const both = await Promise.all([1, 2, 3].map(() => who.post('/api/documents', framed(meta(), 'x'))))
  expect(both.map((r) => r.status).toSorted()).toEqual([201, 409, 409])
  const refused = both.find((r) => r.status === 409)!
  expect(await refused.json()).toEqual({ error: 'too_many' })
  expect(await list(who)).toHaveLength(25)
})

test('removed documents beyond 25 are deleted for good', async () => {
  const who = await person()
  const ids: string[] = []
  for (let i = 0; i < 27; i++) {
    const { id } = await addDocument(who)
    ids.push(id)
    await who.del(`/api/documents/${id}`)
    await e.DB.prepare('UPDATE documents SET deleted_at = ?2 WHERE id = ?1')
      .bind(id, Date.now() - 1000 + i)
      .run()
  }
  await addDocument(who)
  const kept = await e.DB.prepare(
    'SELECT COUNT(*) AS n FROM documents WHERE user_id = ?1 AND deleted_at IS NOT NULL',
  )
    .bind(who.userId)
    .first('n')
  expect(kept).toBe(25)
  expect((await who.post(`/api/documents/${ids[0]}/restore`)).status).toBe(404)
  expect((await who.post(`/api/documents/${ids[26]}/restore`)).status).toBe(200)
})

const citation = (paragraph: number, source: string) => ({ text: 't', paragraph, sentence: 0, source })

test('the list is newest opened first, with counts and cited sentences', async () => {
  const who = await person()
  const a = await addDocument(who, 'a', { name: 'A' })
  const b = await addDocument(who, 'b', { name: 'B' })
  await e.DB.prepare('UPDATE documents SET opened_at = opened_at - 5000').run()
  await read(who, a.id)

  const base = { mode: 'fast', status: 'done', short: '', near: [], textVersion: 1 }
  await who.post(`/api/documents/${a.id}/questions`, {
    ...base,
    question: '1',
    citations: [citation(9, 'Old.')],
  })
  await who.post(`/api/documents/${a.id}/questions`, {
    ...base,
    question: '2',
    citations: [citation(2, 'Two.'), citation(2, 'Two again.'), citation(1, 'One.'), citation(3, 'Three.')],
  })
  await who.put(`/api/documents/${a.id}/extractions/item`, {
    itemName: 'unit',
    fields: [],
    rows: [
      { id: '1', key: 'a', values: {} },
      { id: '2', key: 'b', values: {} },
    ],
    ranWith: null,
    paragraphsRead: null,
    textVersion: 1,
  })

  const rows = await list(who)
  expect(rows.map((d) => d.id)).toEqual([a.id, b.id])
  expect(rows[0]).toMatchObject({ questions: 2, rows: 2, cited: ['Two.', 'One.'] })
  expect(rows[1]).toMatchObject({ questions: 0, rows: 0, cited: [] })
  expect(rows[0]).not.toHaveProperty('text')
  expect(rows[0]).not.toHaveProperty('marks')

  // Answers to an older text are not shown.
  await who.put(`/api/documents/${a.id}/text`, framed({ ...meta(), textVersion: 1 }, 'new'))
  expect((await list(who))[0]?.cited).toEqual([])
})

test('a text can only be saved over the version it came from', async () => {
  const who = await person()
  const { id } = await addDocument(who)
  const save = (textVersion: number, text: string) =>
    who.put(`/api/documents/${id}/text`, framed({ ...meta({ paragraphs: 2 }), textVersion }, text))

  const first = await save(1, 'new\n\ntext')
  expect(first.status).toBe(200)
  expect(await first.json()).toMatchObject({ textVersion: 2, paragraphs: 2 })
  const stale = await save(1, 'other')
  expect(stale.status).toBe(409)
  expect(await stale.json()).toEqual({ error: 'conflict' })
  expect((await read(who, id)).text).toBe('new\n\ntext')
})

test('rename', async () => {
  const who = await person()
  const { id } = await addDocument(who)
  const res = await who.patch(`/api/documents/${id}`, { name: 'Renamed' })
  expect(await res.json()).toMatchObject({ name: 'Renamed' })
  expect((await who.patch(`/api/documents/${id}`, { name: '' })).status).toBe(400)
})

describe('removing', () => {
  test('hides at once and can be undone', async () => {
    const who = await person()
    const { id } = await addDocument(who)
    expect((await who.del(`/api/documents/${id}`)).status).toBe(204)
    expect(await list(who)).toEqual([])
    expect((await who.get(`/api/documents/${id}`)).status).toBe(404)
    expect((await who.get(`/api/documents/${id}/questions`)).status).toBe(404)
    expect((await who.del(`/api/documents/${id}`)).status).toBe(404)
    const back = await who.post(`/api/documents/${id}/restore`)
    expect(await back.json()).toMatchObject({ id })
    expect(await list(who)).toHaveLength(1)
  })

  test('cannot be undone into a full library', async () => {
    const who = await person()
    const { id } = await addDocument(who)
    await who.del(`/api/documents/${id}`)
    for (let i = 0; i < 25; i++) await addDocument(who)
    const res = await who.post(`/api/documents/${id}/restore`)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'too_many' })
  })

  test('is for good after 24 hours', async () => {
    const who = await person()
    const old = await addDocument(who)
    const fresh = await addDocument(who)
    await who.post(`/api/documents/${old.id}/questions`, {
      question: 'q',
      mode: 'fast',
      status: 'missing',
      short: '',
      citations: [],
      near: [],
      textVersion: 1,
    })
    await who.del(`/api/documents/${old.id}`)
    await who.del(`/api/documents/${fresh.id}`)
    const hour = 3_600_000
    await e.DB.batch([
      e.DB.prepare('UPDATE documents SET deleted_at = ?2 WHERE id = ?1').bind(old.id, Date.now() - 25 * hour),
      e.DB.prepare("INSERT INTO ai_usage (user_id, day) VALUES ('old', '2000-01-01')"),
      e.DB.prepare(
        "INSERT INTO verification (id, identifier, value, expires_at, created_at, updated_at) VALUES ('v','i','v',1,1,1)",
      ),
      e.DB.prepare('UPDATE session SET expires_at = 1 WHERE user_id = ?1').bind(who.userId),
    ])
    expect((await who.post(`/api/documents/${old.id}/restore`)).status).toBe(401)

    await production.scheduled(createScheduledController({ scheduledTime: new Date() }), e)

    expect(await count('documents')).toBe(1)
    expect(await count('questions')).toBe(0)
    expect(await count('verification')).toBe(0)
    expect(await count('session WHERE expires_at = 1')).toBe(0)
    expect(await count("ai_usage WHERE day = '2000-01-01'")).toBe(0)
  })

  test('restore after 24 hours is 404 even before the purge', async () => {
    const who = await person()
    const { id } = await addDocument(who)
    await who.del(`/api/documents/${id}`)
    await e.DB.prepare('UPDATE documents SET deleted_at = 1 WHERE id = ?1').bind(id).run()
    expect((await who.post(`/api/documents/${id}/restore`)).status).toBe(404)
  })
})

test('another account gets 404 on every document route', async () => {
  const owner = await person()
  const other = await person()
  const { id } = await addDocument(owner)
  const question = {
    question: 'q',
    mode: 'fast',
    status: 'missing',
    short: '',
    citations: [],
    near: [],
    textVersion: 1,
  }
  const extraction = {
    itemName: '',
    fields: [],
    rows: null,
    ranWith: null,
    paragraphsRead: null,
    textVersion: 1,
  }
  const at = `/api/documents/${id}`
  const calls: [string, string, unknown?][] = [
    ['GET', at],
    ['PATCH', at, { name: 'x' }],
    ['PUT', `${at}/text`, framed({ ...meta(), textVersion: 1 }, 'x')],
    ['DELETE', at],
    ['POST', `${at}/restore`],
    ['GET', `${at}/questions`],
    ['POST', `${at}/questions`, question],
    ['DELETE', `${at}/questions`],
    ['POST', `${at}/questions/restore`],
    [
      'POST',
      `${at}/ask`,
      { question: 'q', passages: [{ number: 1, sentences: ['a'] }], near: [], textVersion: 1 },
    ],
    ['GET', `${at}/extractions/item`],
    ['PUT', `${at}/extractions/item`, extraction],
    [
      'POST',
      `${at}/extract`,
      {
        mode: 'item',
        itemName: 'u',
        fields: [{ id: 'a', name: 'A', type: 'Text' }],
        passages: [{ number: 1, text: 'a' }],
      },
    ],
  ]
  for (const [method, path, body] of calls) {
    const res = await other.request(method, path, body)
    expect(res.status, `${method} ${path}`).toBe(404)
    expect(await res.json()).toEqual({ error: 'not_found' })
  }
  expect((await read(owner, id)).meta).toMatchObject({ name: 'Lease', textVersion: 1 })
  expect(await list(other)).toEqual([])
  expect(await (await other.get('/api/me')).json()).toMatchObject({ balance: { left: 40 } })

  // Removed: still 404 for the other person.
  await owner.del(at)
  expect((await other.post(`${at}/restore`)).status).toBe(404)
})
