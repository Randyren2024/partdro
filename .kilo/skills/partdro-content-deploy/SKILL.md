---
name: partdro-content-deploy
description: Edit content in the local Strapi CMS and ship it to production www.droneworld.tech. Use when the user edited (or wants to edit) news, products or landing pages in Strapi and needs to publish, export, build and deploy. Triggers: "内容更新", "发布新闻", "改完 Strapi", "content:deploy", "部署到生产", "npm run content:sync", "更新网站内容".
---

# Partdro Content Deploy

Strapi is the only authoring surface; the deployed Cloudflare site never talks to
it. The build reads `content/*.json` exported from Strapi, so the flow is always
**edit → publish → export → build → deploy**.

```
Strapi (local 1338, or remote cms.droneworld.tech)
        ↓ npm run content:export
content/{products,news,landing-pages}.json
        ↓ npm run build
dist/ (481 HTML)
        ↓ wrangler pages deploy dist --branch main
www.droneworld.tech  (Cloudflare Pages)
```

Nuxt is **not** deployed anywhere. It is a build-time generator; the production
artifact is static HTML on Cloudflare Pages. Only Strapi runs as a server.

## Preconditions

1. **Local PostgreSQL is up** (Strapi's DB, port 55432, trust auth):
   ```powershell
   & "C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe" `
     -D "C:\Users\81102\Desktop\legacy_partdro\partdro\cms\.pgdata" `
     -o "-p 55432 -c listen_addresses=127.0.0.1" `
     -l "C:\Users\81102\Desktop\legacy_partdro\partdro\cms\.pgdata\server.log" start
   ```
   Verify: `psql -h 127.0.0.1 -p 55432 -U postgres -d partdro_cms -tAc "select 1"`
   (`PGSSLMODE=disable` for the local cluster, `require` for Supabase.)

2. **Strapi is running.** `cms/.env` points at the local cluster
   (`DATABASE_URL=postgresql://postgres@127.0.0.1:55432/partdro_cms`,
   `DATABASE_SSL=false`). The Supabase string is kept in `cms/.env.supabase.bak`.
   ```powershell
   cd cms
   $env:PORT=1338; npm run start   # serves dist/ — needs a prior npm run build
   ```
   1337 is often occupied; 1338 is the reliable port.

3. **Wrangler is logged in** (`npx wrangler whoami` → partdro2023@gmail.com,
   account `f7baff0f09564f34ec470d7f7d0ce474`).

## Step 1 — Edit + Publish (browser)

Open `http://localhost:1338/admin` → **Content Manager** → pick a collection
(News Post / Product / Landing Page) → edit → **Publish**.

**Save alone is not enough.** Save only writes a draft row (`published_at = null`)
and the export reads `status=published`, so unpublished edits never reach the site.
Always click **Publish**.

The same UI is available remotely at `https://cms.droneworld.tech/admin` once the
VPS deploy is done; the export still runs locally.

## Step 2 — Export

```powershell
cd C:\Users\81102\Desktop\legacy_partdro\partdro
npm run content:export
```

Writes `content/products.json`, `content/news.json`, `content/landing-pages.json`.
The script reads `NUXT_STRAPI_TOKEN` and `NUXT_PUBLIC_STRAPI_URL` from `.env`, so
no arguments are needed; it falls back to `http://localhost:1338`.

Expect `Done -> content/`. `0 rows` means Strapi is down or the token is wrong.

## Step 3 — Build

```powershell
$env:NITRO_PRESET="cloudflare_pages"
npm run build
```

Takes ~2–3 min and must end with `Build complete in Xm XXs!`.
`NITRO_PRESET` is mandatory — without it Nitro writes to `.output/` and `dist/`
keeps the previous deploy.

Healthy output:
```
[prerender] products: 9 × 4 locales = 36
[prerender] news: 97 × 4 locales = 388
Prerendered 955 routes
```

**Verify before deploying** (a silent OOM produces a half-written `dist/`):
```powershell
(Get-ChildItem dist\news -Filter *.html).Count   # expect 97 (98 after adding one)
(Get-Item dist).LastWriteTime                     # expect "just now"
```

## Step 4 — Deploy to production

```powershell
npx wrangler pages deploy dist --branch main --commit-dirty=true
```

`--branch main` is what makes it a **production** deploy bound to
`www.droneworld.tech`. Without it the upload lands on a per-branch preview alias
(`https://<hash>.partdro-nuxt.pages.dev`) and production is untouched.

Ends with `Deployment complete!`.

## Step 5 — Verify

```powershell
node -e "(async()=>{const r=await fetch('https://www.droneworld.tech/news');const h=await r.text();console.log(r.status,'links',(h.match(/href=\"/news\\/[^\"]+\"/g)||[]).length)})()"
```

Check the canonical is `https://www.droneworld.tech/...` — if it shows `localhost`,
the build read a stale `.env`/`.nuxt` cache (see Pitfalls).

## One-shot variants

```powershell
npm run content:sync      # export + build (no deploy)
npm run content:deploy    # export + build + deploy to the CURRENT git branch alias
```

`content:deploy` uses plain `npm run deploy`, which targets the current branch —
use the explicit `wrangler ... --branch main` form above for production.

## Remote CMS (VPS)

`cms.droneworld.tech` runs Strapi in Docker on the Ubuntu VPS
(`169.58.136.188`, Docker + Caddy, DB in a local Postgres container).
Editing there is identical to local; the export still runs on the developer
machine because that is where the build lives.

## Pitfalls

- **`prerender.routes` must list `/`, not `/index.html`.** Nitro requests the
  literal route string; `/index.html` matches no Nuxt page, so `<NuxtPage />`
  renders nothing and the static HTML ships an empty `<div id="__nuxt">`
  (~6 KB with layout CSS but no content). Symptom: the homepage has no
  `<title>`, no description, no canonical, and `class="home"` is absent.
- **`npm run dev` wipes `dist/`.** It logs `Cleaning dist dir`, after which
  `npm run start` serves an admin panel with no build and `/admin` 404s with
  `ENOENT .../admin/dist/server/server/build/index.html`. Recovery:
  `npm run build` (needs ~4 GB free RAM), then `start`.
- **Build OOM is silent.** 16 GB Windows with WSL + Memory Compression leaves
  ~2.4 GB free and `npm run build` dies mid-prerender without an error line.
  Close Chrome first, or set
  `$env:NODE_OPTIONS="--max-old-space-size=3584"`. Always check `dist/news` count.
- **Stale `siteUrl` / `strapiUrl`.** `NUXT_PUBLIC_*` values are frozen into
  `.nuxt` at build time; editing `.env` alone does not help. Delete `.nuxt/`,
  `node_modules/.cache/` and `.output/` before rebuilding.
- **Editing `src/**` while `strapi start` runs does nothing** — `start` serves
  `dist/`. Use `npm run dev` for schema edits, then rebuild.
- **Deleting a document in Strapi removes every locale of that document**, not one
  translation. There is no per-locale delete.
- **`/api/*` 401 or 502 on the deployed site is expected** — pages read the
  bundled JSON, not the BFF.
- **Local PG vs remote Supabase.** The admin issues 26–44 serial queries per
   request; at ~230 ms RTT (Supabase us-east-1) that is 6–10 s per page. The
   local cluster brings it to 2–80 ms. Switch by editing `cms/.env`
   (`DATABASE_URL` + `DATABASE_SSL`).

## Reference

- Progress tracker: `docs/strapi-migration-progress.md`
- Export script: `scripts/export-strapi-content.mjs`
- Content layer: `app/composables/useContentJson.ts`, `useLandingJson.ts`
- Strapi pitfalls: `references/strapi-pitfalls.md`