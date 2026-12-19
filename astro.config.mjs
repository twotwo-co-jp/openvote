// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Pages are prerendered by default; only /poll/* opt out with `prerender = false`.
  adapter: cloudflare(),
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
  // No cookies or sessions anywhere: poll access is by capability URL only.
  session: false,
});
