import { betterAuth } from 'better-auth/minimal'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { drizzle } from 'drizzle-orm/d1'
import type { Env } from './env'
import { account, session, user, verification } from './schema'

/** The app never calls Google or GitHub after sign-in, so their tokens are not kept. */
const NO_TOKENS = { accessToken: null, refreshToken: null, idToken: null }
/** Sessions are stored without saying where or what they were opened from. */
const NO_TRACE = { ipAddress: '', userAgent: '' }

function providers(env: Env) {
  return {
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {}),
    ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? { github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET } }
      : {}),
  }
}

/** Built for each request: the bindings are only known then. */
export function createAuth(env: Env) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [new URL(env.BETTER_AUTH_URL).origin],
    database: drizzleAdapter(drizzle(env.DB), {
      provider: 'sqlite',
      schema: { user, session, account, verification },
    }),
    socialProviders: providers(env),
    emailAndPassword: { enabled: false },
    account: { encryptOAuthTokens: true },
    // Saves a D1 read on most requests.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    // Its own name: other local apps on Better Auth share the cookies of localhost.
    advanced: { cookiePrefix: 'docuflow', ipAddress: { disableIpTracking: true } },
    databaseHooks: {
      session: {
        create: { before: async (data) => ({ data: { ...data, ...NO_TRACE } }) },
      },
      account: {
        create: { before: async (data) => ({ data: { ...data, ...NO_TOKENS } }) },
        update: { before: async (data) => ({ data: { ...data, ...NO_TOKENS } }) },
      },
    },
    telemetry: { enabled: false },
  })
}
