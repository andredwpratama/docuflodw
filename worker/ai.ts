import type { Env } from './env'

/** The only place that names the model and its price. */
export const MODEL = '@cf/zai-org/glm-4.7-flash'
// Fallback if its JSON proves unreliable: '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
// (26,668 and 204,805 neurons per million tokens, 24,000 tokens of context, and `json_schema`
// takes the schema itself rather than `{ name, schema }`).
export const NEURONS_PER_MILLION = { in: 5_500, out: 36_400 }

export type AiRequest = {
  system: string
  user: string
  schema: object
  maxTokens: number
  timeoutMs: number
}
export type AiReply = { text: string; tokensIn: number; tokensOut: number }
export type AiClient = { run(req: AiRequest): Promise<AiReply> }

export class AiError extends Error {
  /** `quota`: the day's free neurons are gone. `quiet`: anything else. */
  readonly reason: 'quota' | 'quiet'
  /** Neurons a call may have used although no answer came, as after a timeout. */
  readonly spent: number
  constructor(reason: 'quota' | 'quiet', message: string = reason, spent = 0) {
    super(message)
    this.spent = spent
    this.name = 'AiError'
    this.reason = reason
  }
}

export function neurons(tokensIn: number, tokensOut: number): number {
  return (tokensIn * NEURONS_PER_MILLION.in + tokensOut * NEURONS_PER_MILLION.out) / 1_000_000
}

/** Workers AI error 3036 is the spent daily quota. 3040 (no capacity) and the rest are `quiet`. */
export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error
  const { code, message = String(error) } = (error ?? {}) as { code?: unknown; message?: string }
  const quota = Number(code) === 3036 || /\b3036\b|daily free allocation/i.test(message)
  return new AiError(quota ? 'quota' : 'quiet', message.slice(0, 200))
}

/** The JSON in a model reply, with or without code fences. `undefined` when there is none. */
export function parseJson(text: string): unknown {
  const bare = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
  try {
    return JSON.parse(bare)
  } catch {
    return undefined
  }
}

export const estimateTokens = (text: string) => Math.ceil(text.length / 4)

type RawReply = {
  response?: unknown
  choices?: { message?: { content?: unknown } }[]
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

export function workersAi(env: Env): AiClient {
  return {
    async run({ system, user, schema, maxTokens, timeoutMs }) {
      const ai = env.AI as { run(model: string, input: object): Promise<unknown> } | undefined
      if (!ai) throw new AiError('quiet', 'no AI binding')

      let timer: ReturnType<typeof setTimeout> | undefined
      let raw: RawReply
      try {
        raw = (await Promise.race([
          ai.run(MODEL, {
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
            temperature: 0,
            max_completion_tokens: maxTokens,
            chat_template_kwargs: { enable_thinking: false },
            response_format: { type: 'json_schema', json_schema: { name: 'reply', schema } },
          }),
          new Promise<never>((_, reject) => {
            // The model may still be writing, so count the most it could write.
            const spent = neurons(estimateTokens(system + user), maxTokens)
            timer = setTimeout(() => reject(new AiError('quiet', 'timeout', spent)), timeoutMs)
          }),
        ])) as RawReply
      } catch (error) {
        const failure = toAiError(error)
        console.warn('AI call failed:', failure.reason, failure.message)
        throw failure
      } finally {
        clearTimeout(timer ?? null)
      }

      const content = raw?.response ?? raw?.choices?.[0]?.message?.content ?? ''
      const text = typeof content === 'string' ? content : JSON.stringify(content)
      return {
        text,
        tokensIn: raw?.usage?.prompt_tokens ?? estimateTokens(system + user),
        tokensOut: raw?.usage?.completion_tokens ?? estimateTokens(text),
      }
    },
  }
}
