# Strapi → Nuxt → Cloudflare Pages content sync

## Purpose

News, CMS Products and Landing Pages are exported from the production Strapi instance into `content/*.json`. Nuxt imports those files and prerenders the public pages. A Strapi change therefore does not affect the website until the JSON snapshot is refreshed, verified, built and deployed.

This workflow automates that path for the Cloudflare Pages project `partdro-nuxt`, whose production branch is `main` and whose custom domain includes `www.droneworld.tech`.

## Flow

```mermaid
flowchart TD
  A["Strapi: publish / unpublish / delete"] --> B["Strapi webhook"]
  B --> C["POST www.droneworld.tech/api/strapi-content-webhook"]
  C --> D["Verify shared secret"]
  D --> E["GitHub Actions workflow_dispatch"]
  E --> F["Export all published locales from cms.droneworld.tech"]
  F --> G["Compare JSON IDs and counts with Strapi"]
  G --> H["Nuxt production build"]
  H --> I["Wrangler Pages direct deployment"]
  I --> J["www.droneworld.tech"]
```

The webhook relay only dispatches the workflow. It does not receive or store article content. The workflow always pulls the current published state from Strapi; it does not replay individual webhook payloads. This makes deletions and unpublishing behave correctly.

Bulk operations may emit many webhook events. GitHub Actions uses a shared concurrency group and cancels older runs so the newest request rebuilds from the latest CMS state rather than deploying stale snapshots.

## One-time configuration

### 1. Add GitHub repository secrets

In GitHub → `Randyren2024/partdro` → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value / permission |
| --- | --- |
| `STRAPI_CONTENT_API_TOKEN` | A Strapi Content API token with read-only access to published Products, News Posts and Landing Pages |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with Cloudflare Pages edit permission for the account containing `partdro-nuxt` |

The Cloudflare account ID is already specified in the workflow. Do not put either token into source code or a committed `.env` file.

### 2. Add private Cloudflare Pages runtime variables

In Cloudflare Dashboard → Workers & Pages → `partdro-nuxt` → Settings → Variables and Secrets → Production, add:

| Name | Purpose |
| --- | --- |
| `NUXT_STRAPI_WEBHOOK_SECRET` | A newly generated random secret (at least 32 bytes); shared with the Strapi webhook header |
| `NUXT_GITHUB_CONTENT_SYNC_TOKEN` | GitHub fine-grained Personal Access Token for `Randyren2024/partdro`, with **Actions: write** permission; used only to dispatch the workflow |

Set both as secret values, not plaintext variables. A new deployment is required before the webhook endpoint can read newly added runtime variables.

### 3. Deploy the webhook relay once

The route `server/api/strapi-content-webhook.post.ts` is part of the Nuxt Pages Worker. After merging this change and configuring the two Cloudflare production secrets, manually run **GitHub Actions → Sync Strapi content to production → Run workflow** once. This first run exports the current CMS state and deploys the webhook route to `partdro-nuxt`. The route is under `/api/*`, which is included in the Pages Worker routes.

**Production deployment must use the GitHub Actions workflow and Wrangler Direct Upload.** The Cloudflare Pages Git integration is intentionally configured with production deployments disabled. Do not use the Cloudflare Dashboard's Retry deployment for production releases: that path invokes Cloudflare's own build pipeline (`npm clean-install`) and may fail on the repository's existing peer-dependency constraints. For recovery, trigger **Sync Strapi content to production** in GitHub Actions; it runs the repository's verified export, validation, build and direct-upload commands.

### 4. Configure a Strapi webhook

Only after the first deployment has completed, open Strapi Admin → Settings → Webhooks → Create new webhook:

- Name: `Partdro production content sync`
- URL: `https://www.droneworld.tech/api/strapi-content-webhook`
- Add request header: `X-Partdro-Webhook-Secret: <same random secret as NUXT_STRAPI_WEBHOOK_SECRET>`
- For each content type below, subscribe to `entry.publish`, `entry.unpublish` and `entry.delete`:
  - News Post (`api::news-post.news-post`)
  - Product (`api::product.product`)
  - Landing Page (`api::landing-page.landing-page`)
- Also subscribe to `media.update` and `media.delete` if media changes should refresh published pages.

Do not subscribe to every `entry.update` or `entry.create` event: ordinary draft edits do not change the storefront and would cause unnecessary builds. Publishing will trigger the publish event.

## How to operate

- Normal edit: Save draft in Strapi — no production build is expected.
- Publish: the publish event dispatches the workflow; all current published locales are re-exported and deployed.
- Unpublish or delete: the same process exports the new published collection, so the removed article disappears from the next production build.
- Bulk delete: older builds are cancelled and the latest run exports the final state.
- Manual recovery: GitHub → Actions → Sync Strapi content to production → Run workflow.
- If every English News Post has intentionally been removed, run the workflow manually with `allow_empty_news=true`. By default, an empty English News collection blocks deployment as a safeguard.

## Validation and expected result

The workflow:

1. Fetches all pages of all published content in en/de/es/fr from `https://cms.droneworld.tech`.
2. Exports `content/news.json`, `content/products.json` and `content/landing-pages.json`.
3. Compares each locale's row count and document identity set with the CMS. A stale slug/document left in the JSON is a hard failure.
4. Builds with `node scripts/build-prod.mjs`, which sets `NITRO_PRESET=cloudflare_pages` and writes the production artifact to `dist/`.
5. Direct-deploys `dist/` to Cloudflare Pages project `partdro-nuxt` on branch `main`.

A successful GitHub run and a successful Cloudflare Pages deployment are both required. A successful CMS Publish action alone is not evidence that the public site has updated.

## Operational boundaries

- This changes the current Cloudflare Pages production project, not Supabase or the CMS database.
- The workflow does not commit refreshed JSON snapshots back to Git. It exports them inside the CI workspace and deploys the resulting static artifact.
- The Cloudflare Pages Git production deployment toggle can remain disabled because this workflow uses an explicit Wrangler direct deployment.
- Never expose the GitHub dispatch token, Strapi API token or webhook secret in logs, browser code or Notion pages.
