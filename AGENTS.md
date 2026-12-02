# AGENTS.md

## Architecture (verified against config, not docs)

- Nuxt 4 app at repo root: `app/` (srcDir), `server/` (Nitro), `content/`, `public/`, `nuxt.config.ts`.
- **Content is build-time, not runtime.** Pages read `content/{products,news,landing-pages}.json`
  via static imports in `app/composables/useContentJson.ts`. The browser never queries a CMS or DB
  for catalogue content, and the prerenderer is fully offline.
- Production = Cloudflare Pages project `partdro-nuxt`, branch `main`, domain `www.droneworld.tech`
  (CNAME to `partdro-nuxt.pages.dev`). `wrangler.toml` → `pages_build_output_dir = "dist"`.
- `cms/` is the Strapi 5 authoring app (untracked in git). It runs locally **and** remotely at
  `https://cms.droneworld.tech` (Docker + Caddy on the VPS). Author there, export here.
- `legacy-vite/`, `landing/*`, `fc/`, Aliyun OSS chain are rollback/transitional only. Do not add features there.
- `roadready-auto` is a different Cloudflare project (VAKTRA). Never touch it.
- `CLAUDE.md` contains historical Aliyun/legacy deployment notes. Netlify is retired and is not part of the current build/deploy toolchain. Trust `README.md`, `package.json`, `nuxt.config.ts` and `wrangler.toml` for the current Cloudflare Pages deployment.

## BFF endpoints are not wired to pages

`server/utils/dataSource.ts` + `server/utils/snapshot.ts` + `server/api/{products,news}/*`
implement Strapi-first with a `web_snapshot` fallback, but **no page calls them** — pages read
`content/*.json` at build time. The only consumer is `scripts/refresh-snapshot.mjs`.

Keep them for a future "Strapi on a server" topology; do not assume the storefront uses this path.
`web_snapshot` (Supabase, ~424 keys) is a leftover from that design.

`app/composables/useSupabase.ts` still reads Supabase directly for `cases` and `documents`
(client-side, after hydration) — Strapi has no Case/Document content type by design.

## Content flow (the one command that matters)

```
Strapi (local :1338 or cms.droneworld.tech) --npm run content:export-->
content/*.json --npm run build--> dist/ --wrangler pages deploy dist --branch main--> prod
```

- `npm run content:export` — Strapi → `content/*.json`. Reads `NUXT_STRAPI_TOKEN` /
  `NUXT_PUBLIC_STRAPI_URL` from `.env`; no args needed.
- `npm run content:sync` — export + build.
- `npm run content:deploy` — export + build + `npm run deploy` (**current git branch alias, not prod**).
- Production deploy is always the explicit form:
  `npx wrangler pages deploy dist --branch main --commit-dirty=true`
  Without `--branch main` it lands on `https://<hash>.partdro-nuxt.pages.dev` and prod is untouched.

## Commands

- Install: `npm install`. `npm ci` fails (lockfile out of sync); fallback `npm install --no-package-lock`.
- Dev: `npm run dev` (port 3000; if occupied it picks 3001).
- Build: `$env:NITRO_PRESET="cloudflare_pages"; npm run build` → `dist/`.
  **`NITRO_PRESET` is mandatory** — without it Nitro writes `.output/` and `dist/` keeps the old deploy.
- `postbuild` runs `scripts/fix-pages-dist.mjs`.
- Deploy: `npm run deploy` (= `wrangler pages deploy dist`).
- `npm run typecheck` is optional; `npm run build` is the practical type-check.
- No repo-wide test runner. `npm run test:premium-landings` is the product-page check.
  `node --test scripts/prerender.test.mjs` fails on Node 24 (multi-line imports).
- `npm run sitemap` and `npm run build:legacy` fail: `scripts/generate-sitemap.mjs` is absent.

## Build gotchas (all cost real time)

- **`prerender.routes` must list `/`, not `/index.html`.** Nitro requests the literal string;
  `/index.html` matches no Nuxt page, so `<NuxtPage />` renders empty and the homepage ships as a
  ~6 KB shell with no `<title>`/description/canonical. Symptom: `class="home"` absent from `dist/index.html`.
- **`npm run dev` wipes `dist/`** (`Cleaning dist dir`). After it, `npm run start` serves an admin
  panel with no build and `/admin` 404s with `ENOENT .../admin/dist/server/server/build/index.html`.
  Recovery: `npm run build`, then `start`.
- **Build OOM is silent.** 16 GB Windows + WSL + Memory Compression leaves ~2.4 GB free and the build
  dies mid-prerender with no error line. Close Chrome, or
  `$env:NODE_OPTIONS="--max-old-space-size=3584"`. Always check `dist/news` count after.
- **Stale `siteUrl`/`strapiUrl`.** `NUXT_PUBLIC_*` are frozen into `.nuxt` at build time; editing
  `.env` alone does nothing. Delete `.nuxt/`, `node_modules/.cache/`, `.output/` before rebuilding.
- `cloudflare_pages` `dist` can omit `_nuxt` chunks → blank root with `_nuxt/*.js` 404.
  `postbuild` copies from `.output/public/_nuxt`; if root is blank verify `dist/_nuxt/`.
- `wrangler pages secret put` targets production. `CLOUDFLARE_ACCOUNT_ID` overrides the OAuth account.

## CMS (Strapi 5) rules

- Local DB: PostgreSQL 17 cluster `cms/.pgdata` on **port 55432** (trust auth), database `partdro_cms`.
  `cms/.env` points there; the Supabase string is in `cms/.env.supabase.bak`.
  Start: `pg_ctl -D cms\.pgdata -o "-p 55432 -c listen_addresses=127.0.0.1" start`
  (`PGSSLMODE=disable` local, `require` for Supabase).
- Port 1337 is often taken; **1338 is the reliable local port**.
- `npm run start` serves `dist/` — schema/component edits need `npm run dev` **and then a rebuild**.
- **Components must be exactly two directories deep** (`src/components/landing/hero.json`).
  The loader glob is `*/*.*(js|json)`; three levels is silently unregistered and the dynamiczone
  500s with `Cannot read properties of undefined (reading 'attributes')`.
- **Dynamiczone entries: `__component` must be the first key** or writes 400 with
  `Invalid key __component at sections`. Build fresh objects: `({ __component, ...attrs })`.
- **`DELETE /api/:plural/:id` deletes the whole document (all locales)**, not one translation.
- Localized fields (`sections`, `heroImage`, `seo`, `name`…) do **not** fall back to `en`;
  each locale row must be written explicitly.
- `Save` writes a draft; only `Publish` reaches `status=published` reads and the export.
- **Media upload uses `/api/upload` (not `/upload`)** and accepts an API token — no admin JWT needed.
  `/upload` and `/upload/files` 401 because those routes do not exist in Strapi 5.
- Changing an enum in `schema.json` is not enough: Strapi caches it in
  `strapi_core_store_settings` (`strapi_content_types_schema`) and rebuilds from `dist` at boot.
  Use `cms/scripts/sync-product-enum.mjs` after a rebuild.
- Remote VPS specifics (deployed, differs from the repo's `cms/docker-compose.yml`):
  Strapi joins the external `supabase_default` network and uses `supabase-db:5432`
  (host `127.0.0.1:5432` is the Supavisor **pooler**, which rejects plain Postgres clients with
  `(ENOIDENTIFIER) no tenant identifier`). Caddy uses the default bridge so it resolves `strapi:1337`.
  `API_TOKEN_SALT` must match the salt that hashed the restored tokens, or every token 401s.

## Supabase

- Hosted project `npxpxlosubxgkgsbyfnv` (`uphfcvquglafkszqqxiq` is dead).
  `NUXT_PUBLIC_*` values are public; `NUXT_SUPABASE_SECRET_KEY` is server-only — never client-side.
- `public.products` is the legacy catalogue (`bigint` id, `product_langs`); `supplier_products`,
  `suppliers`, `supplier_profiles` are internal and locked. Anon has SELECT on `products` only.
  Do not rename back to `legacy_products`.
- `web_snapshot` (key/payload/updated_at) is the BFF fallback cache; additive, touches no other table.
- Local WSL Supabase (if used): REST `http://127.0.0.1:54321`, DB
  `postgresql://postgres:postgres@127.0.0.1:54322/postgres`, publishable key
  `sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH`. Query via
  `docker exec -i supabase_db_user1102 psql -U postgres -d postgres` (here-string; nested quoting breaks).

## Workflow

- Branch from `main`, push, open a PR. Never commit `.env`, keys, `supabase/.temp/`, or build output.
- New product landing pages: use the `product-page-from-source` skill; image localization is last.
- Before declaring a page done: `npm run build` + a Playwright pass at 1440×900 and 390×844.
- `docs/strapi-migration-progress.md` tracks the CMS migration; keep it current.