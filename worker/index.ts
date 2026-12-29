/** Production entry. Nothing local or test-only may be imported from here. */
import { createApp } from './app'
import type { Env } from './env'
import { purge } from './purge'

const app = createApp()

export default {
  fetch: app.fetch,
  async scheduled(controller: ScheduledController, env: Env) {
    await purge(env.DB, new Date(controller.scheduledTime))
  },
}
