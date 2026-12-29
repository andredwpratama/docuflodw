import { describe, expect, test, vi } from 'vitest'
import { AiError, MODEL, neurons, parseJson, workersAi } from '../ai'
import type { Env } from '../env'

const request = { system: 'abcd', user: 'efgh', schema: { type: 'object' }, maxTokens: 9, timeoutMs: 1_000 }
const env = (run: (...args: unknown[]) => Promise<unknown>) => ({ AI: { run } }) as unknown as Env

test('asks the model for JSON without thinking', async () => {
  const run = vi.fn(async () => ({ response: 'ok', usage: { prompt_tokens: 3, completion_tokens: 2 } }))
  expect(await workersAi(env(run)).run(request)).toEqual({ text: 'ok', tokensIn: 3, tokensOut: 2 })
  expect(run).toHaveBeenCalledWith(MODEL, {
    messages: [
      { role: 'system', content: 'abcd' },
      { role: 'user', content: 'efgh' },
    ],
    temperature: 0,
    max_completion_tokens: 9,
    chat_template_kwargs: { enable_thinking: false },
    response_format: { type: 'json_schema', json_schema: { name: 'reply', schema: request.schema } },
  })
})

describe('both reply shapes', () => {
  test('an object already parsed', async () => {
    const got = await workersAi(env(async () => ({ response: { found: false } }))).run(request)
    expect(got.text).toBe('{"found":false}')
  })

  test('OpenAI style, with tokens estimated when not given', async () => {
    const run = vi.fn(async () => ({ choices: [{ message: { content: '12345678' } }] }))
    expect(await workersAi(env(run)).run(request)).toEqual({ text: '12345678', tokensIn: 2, tokensOut: 2 })
  })
})

test.each([
  [{ code: 3036, message: 'x' }, 'quota'],
  [new Error('3036: You have used up your daily free allocation of 10,000 neurons.'), 'quota'],
  [new Error('3040: Capacity temporarily exceeded, please try again.'), 'quiet'],
  [new Error('boom'), 'quiet'],
])('%o is %s', async (error, reason) => {
  const call = workersAi(env(() => Promise.reject(error))).run(request)
  await expect(call).rejects.toMatchObject({ reason })
})

test('a call that hangs is given up', async () => {
  const call = workersAi(env(() => new Promise(() => {}))).run({ ...request, timeoutMs: 5 })
  await expect(call).rejects.toBeInstanceOf(AiError)
})

test('reads JSON with or without fences', () => {
  expect(parseJson('```json\n{"a":1}\n```')).toEqual({ a: 1 })
  expect(parseJson(' {"a":1} ')).toEqual({ a: 1 })
  expect(parseJson('{"a":')).toBeUndefined()
})

test('neurons at the model price', () => {
  expect(neurons(1_000_000, 1_000_000)).toBe(41_900)
})
