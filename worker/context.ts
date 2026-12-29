import type { AiClient } from './ai'
import type { Env } from './env'

export type AppEnv = {
  Bindings: Env
  Variables: { ai: AiClient; userId: string; userName: string }
}
