import deep from '../../docs/design/fixtures/deep-analysis.json'
import checks from '../../docs/design/fixtures/extract-check.json'
import fast from '../../docs/design/fixtures/fast-scan.json'
import { type AiClient, AiError, type AiRequest, estimateTokens, toAiError } from '../ai'

export type StubMode = 'ok' | 'quiet' | 'quota' | 'bad-json' | 'slow'
const DELAY_MS = 300
const SLOW_MS = 5_000

type State = { mode: StubMode; delayMs: number }

/** One for each session, so tests that run side by side do not change each other's AI. */
const states = new Map<string, State>()
let base = DELAY_MS

const sessionOf = (request: Request) =>
  /docuflow\.session_token=([^;]+)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? ''

export function setStub(request: Request, mode: StubMode, delayMs?: number) {
  states.set(sessionOf(request), { mode, delayMs: delayMs ?? (mode === 'slow' ? SLOW_MS : base) })
}
/** `delayMs` is the delay of a session that has not chosen one. Tests set it to 0. */
export function resetStubs(delayMs = DELAY_MS) {
  states.clear()
  base = delayMs
}

function askReply(user: string) {
  const question = user.slice(user.lastIndexOf('\nQuestion: ') + 11)
  const sample = deep.sampleReplies.find((r) => r.question === question)
  if (sample) return { found: true, short: sample.short, sentences: sample.sentences }
  if (fast.cases.some((c) => c.question === question && c.status === 'missing')) {
    return { found: false, short: '', sentences: [] }
  }
  const first = /^\[(\d+)\.(\d+)\] (.*)$/m.exec(user)
  return {
    found: Boolean(first),
    short: '',
    sentences: first ? [{ text: first[3], paragraph: Number(first[1]), sentence: Number(first[2]) }] : [],
  }
}

function extractReply(user: string) {
  const mode = /^Mode: (\w+)$/m.exec(user)?.[1]
  const head = user.slice(0, user.indexOf('<passages>'))
  const names = [...head.matchAll(/^\d+\. (.*) \(\w+\)$/gm)].map((m) => m[1])
  const cases = checks.cases.filter((c) => c.mode === mode)
  if (!user.includes('Unit F-01')) return { rows: [names.map(() => ['', null])] }
  const rows = [...new Set(cases.map((c) => c.row))]
  return {
    rows: rows.map((row) =>
      names.map((name) => {
        const found = cases.find((c) => c.row === row && c.field === name)
        return found ? [found.value, found.paragraph] : ['', null]
      }),
    ),
  }
}

export const stubAi = (request: Request): AiClient => ({
  async run(req: AiRequest) {
    const { mode, delayMs } = states.get(sessionOf(request)) ?? { mode: 'ok', delayMs: base }
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs))
    if (mode === 'quiet') throw new AiError('quiet')
    if (mode === 'quota') throw toAiError({ code: 3036, message: '3036: daily quota used up' })
    const isExtract = 'rows' in (req.schema as { properties: object }).properties
    const text =
      mode === 'bad-json'
        ? '{"found": tru'
        : JSON.stringify(isExtract ? extractReply(req.user) : askReply(req.user))
    return { text, tokensIn: estimateTokens(req.system + req.user), tokensOut: estimateTokens(text) }
  },
})
