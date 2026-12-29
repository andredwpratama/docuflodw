import { SELF } from 'cloudflare:test'
import { describe, expect, test, vi } from 'vitest'
import { createApp } from '../app'
import production from '../index'
import { createAuth } from '../auth'
import { addDocument, client, e, framed, meta, ORIGIN, person } from './helpers'

const nobody = client('')

test('health answers without signing in', async () => {
  const res = await nobody.get('/api/health')
  expect(await res.json()).toEqual({ ok: true })
  expect(res.headers.get('cache-control')).toBe('no-store')
})

test('unknown API paths are 404 JSON', async () => {
  const res = await nobody.get('/api/nothing')
  expect(res.status).toBe(404)
  expect(await res.json()).toEqual({ error: 'not_found' })
})

test.each([
  ['GET', '/api/me'],
  ['GET', '/api/documents'],
  ['POST', '/api/documents'],
  ['GET', '/api/documents/x'],
  ['DELETE', '/api/documents/x/questions'],
  ['POST', '/api/documents/x/ask'],
  ['PUT', '/api/documents/x/extractions/item'],
  ['POST', '/api/documents/x/extract'],
])('%s %s needs a session', async (method, path) => {
  const res = await nobody.request(method, path)
  expect(res.status).toBe(401)
  expect(await res.json()).toEqual({ error: 'unauthorized' })
})

test('a made-up cookie is not a session', async () => {
  const res = await client('docuflow.session_token=abc.def').get('/api/me')
  expect(res.status).toBe(401)
})

test('me gives the name, provider and balance', async () => {
  const who = await person({ provider: 'github', used: 9 })
  const res = await who.get('/api/me')
  expect(res.status).toBe(200)
  expect(await res.json()).toMatchObject({
    name: 'Test Person',
    provider: 'github',
    balance: { left: 31, allowance: 40 },
  })
})

test('a write from another site is refused', async () => {
  const who = await person()
  const res = await who.request('POST', '/api/documents', framed(meta(), 'One two.'), {
    Origin: 'https://elsewhere.example.com',
  })
  expect(res.status).toBe(403)
})

describe('no passwords', () => {
  test.each(['/api/auth/sign-up/email', '/api/auth/sign-in/email', '/api/auth/request-password-reset'])(
    '%s does nothing',
    async (path) => {
      const body = { email: 'a@example.com', password: 'correct horse battery', name: 'A' }
      const res = await nobody.post(path, body)
      expect(res.status).toBeGreaterThanOrEqual(400)
      expect(res.headers.getSetCookie()).toEqual([])
      const made = await e.DB.prepare("SELECT COUNT(*) AS n FROM user WHERE email = 'a@example.com'").first()
      expect(made).toEqual({ n: 0 })
    },
  )
})

test('a provider without its keys is left out', async () => {
  expect(Object.keys(createAuth(e).options.socialProviders)).toEqual([])
  const one = createAuth({ ...e, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' })
  expect(Object.keys(one.options.socialProviders)).toEqual(['github'])
})

test('a GitHub sign-in stores no IP address, user agent or provider token', async () => {
  const github = { ...e, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' }
  const app = createApp()
  const call = (path: string, init: RequestInit) => app.fetch(new Request(ORIGIN + path, init), github)
  const trace = { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '203.0.113.7', 'user-agent': 'Probe' }

  const start = await call('/api/auth/sign-in/social', {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...trace },
    body: JSON.stringify({ provider: 'github', callbackURL: '/library' }),
  })
  const state = new URL((await start.json<{ url: string }>()).url).searchParams.get('state')!
  const cookie = start.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')

  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = new Request(input).url
    if (url.includes('access_token')) {
      return Response.json({ access_token: 'provider-token', token_type: 'bearer', scope: 'user:email' })
    }
    if (url.endsWith('/user/emails')) {
      return Response.json([{ email: 'gh@example.com', primary: true, verified: true }])
    }
    return Response.json({ id: 1, login: 'sample', name: 'Sample', email: 'gh@example.com' })
  })
  const back = await call(`/api/auth/callback/github?code=x&state=${state}`, {
    headers: { Cookie: cookie, ...trace },
  })
  vi.unstubAllGlobals()

  expect(back.status).toBe(302)
  expect(back.headers.get('location')).toBe('/library')
  const signedIn = back.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  const who = await call('/api/me', { headers: { Cookie: signedIn } })
  expect(await who.json()).toMatchObject({ name: 'Sample', provider: 'github' })
  expect(await e.DB.prepare('SELECT ip_address, user_agent FROM session').first()).toEqual({
    ip_address: '',
    user_agent: '',
  })
  expect(
    await e.DB.prepare('SELECT access_token, refresh_token, id_token, password FROM account').first(),
  ).toEqual({ access_token: null, refresh_token: null, id_token: null, password: null })
})

test('signing out ends the session', async () => {
  const who = await person()
  const out = await who.post('/api/auth/sign-out', {})
  expect(out.status).toBe(200)
  expect((await who.get('/api/me')).status).toBe(401)
})

const openDemo = (to: string) =>
  SELF.fetch(`${ORIGIN}/api/dev/sign-in?as=demo&to=${encodeURIComponent(to)}`, { redirect: 'manual' })

test('the demo sign-in reuses one person and stays on this site', async () => {
  const first = await openDemo('/library')
  expect(first.status).toBe(302)
  expect(first.headers.get('location')).toBe('/library')
  expect((await openDemo('//example.com')).headers.get('location')).toBe('/library')
  const cookie = first.headers.getSetCookie()[0]!.split(';')[0]!
  expect((await client(cookie).get('/api/me')).status).toBe(200)
  const users = await e.DB.prepare("SELECT COUNT(*) AS n FROM user WHERE id = 'demo-user'").first()
  expect(users).toEqual({ n: 1 })
})

describe('production entry', () => {
  test.each([
    ['POST', '/api/dev/session'],
    ['GET', '/api/dev/sign-in?as=demo'],
    ['POST', '/api/dev/ai'],
    ['POST', '/api/dev/seed'],
    ['POST', '/api/dev/usage'],
  ])('%s %s is not there', async (method, path) => {
    const res = await production.fetch(new Request(ORIGIN + path, { method, headers: { Origin: ORIGIN } }), e)
    expect(res.status).toBe(404)
  })

  test('answers 404 for dev routes even when signed in', async () => {
    const who = await person()
    await addDocument(who)
    const res = await production.fetch(
      new Request(`${ORIGIN}/api/dev/seed`, { method: 'POST', headers: { Origin: ORIGIN } }),
      e,
    )
    expect(res.status).toBe(404)
  })
})
