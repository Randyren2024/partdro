# AGENTS.md

Partdro / droneworld.tech — Nuxt 4 storefront + Nitro server. Content is **build-time only**, exported from Supabase into `content/*.json`; the browser never queries a CMS or DB.

## Source of truth (verified against config, not docs)

- Nuxt 4 app: `srcDir: 'app/'` (`nuxt.config.ts:29`). Nitro server: `server/` (`server/api/`, `server/utils/`).
- Pages read `content/{products,news,landing-pages}.json` via static import in `app/composables/useContentJson.ts` at build time.
- `app/composables/useSupabase.ts` reads Supabase client-side (after hydration) only for `cases` and `documents` — Strapi has no Case/Document content type by design.
- `server/api/` = `inquiry-webhook.post.ts`, `inquiry.post.ts`, `sitemap/`, `supabase-config.ts`. `server/utils/` = `supabase.ts`, `directmail.ts`, `feishu.ts`, `index.ts`, `netlifyApi.ts`, `productMeta.ts`, `structuredData.ts`. No `dataSource.ts`/`snapshot.ts` exist; don't reference them.
- Production = Cloudflare Pages project `partdro-nuxt`, branch `main`, domain `www.droneworld.tech`. `wrangler.toml` → `pages_build_output_dir = "dist"`.
- `kilo.json` → skills in `./.kilo/skills` (composio-seo, partdro-content-deploy, partdro-ingest, partdro-seo, supabase-postgres-best-practices, supabase).
- `cms/`, `legacy-vite/`, `fc/`, `scripts/generate-sitemap.mjs`, `scripts/prerender.mjs`, `scripts/test-nuxt-premium-landings.mjs`, `scripts/refresh-snapshot.mjs` **do not exist**. Do not add features to or reference them.

## Content flow (the one command that matters)

```
Supabase (content_products / content_news / content_landing_pages)
  --npm run content:export--> content/*.json --npm run build--> dist/ --wrangler pages deploy dist --branch main--> prod
```

- `npm run content:export` — `node scripts/export-supabase-content.mjs`. Requires `NUXT_SUPABASE_URL` + `NUXT_SUPABASE_SERVICE_ROLE_KEY` (server-only). Writes `content/products.json`, `content/news.json`, `content/landing-pages.json`. **Run before every build** (the `nitro:build:before` hook reads these slugs).
- `npm run content:sync` — export + build.
- `npm run content:prod` — export + `node scripts/build-prod.mjs` + `wrangler pages deploy dist --branch main --commit-dirty=true` (**this is the production deploy**).
- `npm run deploy` — `wrangler pages deploy dist` **without** `--branch main`; lands on `https://<hash>.partdro-nuxt.pages.dev` and prod is **untouched**. Never use `npm run deploy` for prod.

## Commands

- Install: `npm install`. `npm ci` fails (lockfile out of sync); fallback `npm install --no-package-lock`.
- Dev: `npm run dev` (`nuxt dev`, port 3000; picks 3001 if occupied).
- Build: `NITRO_PRESET=cloudflare_pages npm run build` → `dist/`. **`NITRO_PRESET` is mandatory** — without it Nitro writes `.output/` and `dist/` keeps the old deploy. In PowerShell: `$env:NITRO_PRESET="cloudflare_pages"; npm run build`.
- `postbuild` runs `scripts/fix-pages-dist.mjs`.
- Typecheck: `npm run typecheck` (`nuxt typecheck`); `nuxt.config.ts` sets `typeCheck: false`, so `npm run build` is the practical type-check.
- No repo-wide test runner (no `test` script). `npm run sitemap`, `npm run prerender`, `npm run test:premium-landings`, `npm run build:legacy` all fail (their scripts are absent). Do not run them.

## Build / deploy gotchas (cost real time)

- `prerender.routes` **must list `/`** explicitly (nuxt.config.ts:189). Without it Nitro only renders `/index.html`, which matches no Nuxt route, so the homepage ships as an empty shell (`<div id="__nuxt">`, no `<title>`/description/canonical). Symptom: `class="home"` absent from `dist/index.html`.
- `autoSubfolderIndex: false` (nuxt.config.ts:184) — Cloudflare serves `route/index.html` with trailing slash, so Nitro emits `route.html` for no-slash canonical URLs.
- Dynamic slugs are pushed into `prerender.routes` in the `nitro:build:before` hook from `content/*.json`. If you skip `content:export`, dynamic product/news routes are never prerendered → Cloudflare 404s.
- `/sitemap_index.xml` must be in `prerender.routes` (i18n enables multi-sitemap mode; otherwise Cloudflare 404s).
- `NUXT_PUBLIC_*` values are frozen into `.nuxt` at build time; editing `.env` alone does nothing. Delete `.nuxt/`, `node_modules/.cache/`, `.output/` before rebuilding.
- `cloudflare_pages` `dist` can omit `_nuxt` chunks → blank root with `_nuxt/*.js` 404. `postbuild` copies from `.output/public/_nuxt`; if root is blank verify `dist/_nuxt/`.
- `npm run dev` cleans `dist/` (`Cleaning dist dir`). After it, `npm run start` serves an admin panel with no build and `/admin` 404s. Recovery: `npm run build`, then `start`.
- Build OOM is silent on 16 GB Windows + WSL (dies mid-prerender, no error line). Close Chrome, or set `$env:NODE_OPTIONS="--max-old-space-size=3584"`. Always check `dist/news` count after.
- `wrangler pages secret put` targets production. `CLOUDFLARE_ACCOUNT_ID` overrides the OAuth account.

## Env / secrets (security)

- `.env` is gitignored (local only); `.env.example` is the template. Never commit `.env`, keys, `supabase/.temp/`, or build output.
- Hosted Supabase project: `npxpxlosubxgkgsbyfnv` (`uphfcvquglafkszqqxiq` is dead).
- Public (safe in bundle): `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NUXT_PUBLIC_GTM_ID` (`GTM-KJ7GJ3V5`), `NUXT_PUBLIC_SITE_URL`.
- Server-only (never client-side): `NUXT_SUPABASE_URL`, `NUXT_SUPABASE_SECRET_KEY`, `NUXT_SUPABASE_SERVICE_ROLE_KEY`, `NUXT_DIRECTMAIL_*`, `NUXT_FEISHU_*`, `NUXT_INQUIRY_*`, `NUXT_DASHSCOPE_API_KEY`.
- `.gitignore` also blocks `artful-striker-*.json` / `*-service-account*.json` (Google service account keys), `supabase/.temp/`, `scripts/ingest/ai_config.json`, `.tmp/`.

## i18n / routing quirks

- Locales: `en`, `de`, `es`, `fr`; `prefix_except_default`, `baseUrl: https://www.droneworld.tech`, `fallbackLocale: 'en'`, `lazy: false`.
- Redirects: `/products/c500` → `/products/c500-delivery-drone` (308); `/admin/editor` → `/products/d15r` (302).
- `robots.txt` disallows `/api/`, `/admin/`; sitemap at `https://www.droneworld.tech/sitemap_index.xml`.
- GTM `GTM-KJ7GJ3V5` injected via `@nuxt/scripts` (fires GA4 + Google Ads), not `analytics.client.ts`.

## Workflow

- Branch from `main`, push, open a PR.
- New product landing pages: use the `product-page-from-source` skill; image localization is last.
- Before declaring a page done: `npm run build` + a Playwright pass at 1440×900 and 390×844.
- `docs/strapi-migration-progress.md` tracks the CMS migration; keep it current.
