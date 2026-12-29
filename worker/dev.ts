/** Local entry only (wrangler.local.jsonc): a stubbed AI and a test sign-in. Never deployed. */
import { createApp } from './app'
import { devRoutes } from './dev/routes'
import { stubAi } from './dev/stub'
import type { Env } from './env'
import { purge } from './purge'

const app = createApp({ ai: (_env, request) => stubAi(request), extend: devRoutes })

export default {
  fetch: app.fetch,
  async scheduled(controller: ScheduledController, env: Env) {
    await purge(env.DB, new Date(controller.scheduledTime))
  },
}
