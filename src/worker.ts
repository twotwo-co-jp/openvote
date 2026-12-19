import { handle } from '@astrojs/cloudflare/handler';
import { purgeExpired } from './lib/poll/db';

/**
 * Worker entry: Astro handles HTTP; a daily cron trigger deletes polls past their retention date
 * (declared in cloudflare.config.ts). Without this, expired data would stay in the database
 * until someone happened to create a new poll.
 */
export default {
  fetch: handle,
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(purgeExpired(env.DB, Date.now()));
  },
} satisfies ExportedHandler<Env>;
