/** Bindings and secrets. `AI` is absent locally, where worker/dev.ts passes a stub instead. */
export type Env = {
  DB: D1Database
  AI?: Ai
  BETTER_AUTH_URL: string
  BETTER_AUTH_SECRET: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
}
