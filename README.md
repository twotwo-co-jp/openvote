# Astro Starter Kit: Minimal

```sh
pnpm create astro@latest -- --template minimal
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `pnpm install`             | Installs dependencies                            |
| `pnpm dev`             | Starts local dev server at `localhost:4321`      |
| `pnpm build`           | Build your production site to `./dist/`          |
| `pnpm preview`         | Preview your build locally, before deploying     |
| `pnpm astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `pnpm astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## Cloudflare deployment

The adapter (`@astrojs/cloudflare` v15) does not read `wrangler.jsonc`; the Worker is described in
[`cloudflare.config.ts`](./cloudflare.config.ts) and deployed with the `cf` CLI.

Workers Builds settings:

- Build command: `npx cf build`
- Deploy command: `npx cf deploy --prebuilt`

One-time setup for community polls (needs a logged-in `cf`):

1. Deploy once so the `DB` D1 binding is provisioned, then apply the schema:
   `npx cf d1 migrations apply <database-id>` (find the ID with `npx cf d1 list`).
2. Optional bot protection: create a Turnstile widget, then set `TURNSTILE_SITE_KEY` (text variable)
   and `TURNSTILE_SECRET` (secret). Without them the check is skipped.

Local development: `pnpm cf:types` once, load any `/poll/` page, then `pnpm db:local` to create the
tables in the local D1 database. Poll pages are on-demand; everything else is prerendered.

## Real data and how it is produced

Most content is still fictional sample data and is labelled as such on the page. Two parts are real:

| What | Where | How to regenerate |
|---|---|---|
| Turnout (national and per prefecture, 10 national elections) | `src/data/turnout/*.json` | `python3 scripts/fetch-turnout.py` (needs `xlrd`, `openpyxl`). Values are copied from the tables published by 総務省 (the exact file URL is stored in each record); nothing is adjusted or estimated. |
| Prefecture map | `src/data/map/prefectures.json` | `node scripts/build-map.mjs` downloads Natural Earth admin-1 (public domain), simplifies it and projects it to SVG. Small outlying islands are omitted and Okinawa is drawn in an inset. |

Never mix the two kinds in one chart: sections must say which one they show.
