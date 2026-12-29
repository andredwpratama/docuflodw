import { SELF } from 'cloudflare:test'
import { expect, test } from 'vitest'

test('health answers', async () => {
  const res = await SELF.fetch('http://localhost/api/health')
  expect(await res.json()).toEqual({ ok: true })
})
