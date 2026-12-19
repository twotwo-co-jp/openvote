import { bindings, defineConfig, triggers } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'openvote',
    compatibilityDate: '2026-12-01',
    // Astro's handler plus a `scheduled` handler (see src/worker.ts).
    entrypoint: './src/worker.ts',
    env: {
      DB: bindings.d1({ name: 'openvote' }),
    },
    // Daily at 03:17 UTC (12:17 JST): purge expired polls and responses.
    triggers: [triggers.scheduled({ schedule: '17 3 * * *' })],
    observability: { enabled: true },
  },
});
