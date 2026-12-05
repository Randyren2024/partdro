---
name: partdro-seo
description: >-
  Use when running keyword research and on-page SEO optimization for the Partdro
  Nuxt app. Covers the Composio + Firecrawl keyword research loop (Google Ads,
  Search Console, Ahrefs, Semrush), block-based on-page mapping, and post-launch
  GSC verification.
license: MIT
metadata:
  category: seo
  author: Kilo
---

# Partdro SEO

Keyword research + on-page optimization for the block-based Nuxt app.

## Phase 1 — Keyword research loop (Composio + Firecrawl)
- Use `composio_COMPOSIO_SEARCH_TOOLS` first, then `COMPOSIO_MULTI_EXECUTE_TOOL`.
- **Google Ads ideas + 12-mo trend**: `GOOGLEADS_GENERATE_KEYWORD_IDEAS`
  (`keyword_seed.keywords`); read `avg_monthly_searches`, `competition`,
  `monthly_search_volumes` (trend = last 3 mo vs first 3 mo).
- **GSC current reality**: `GOOGLE_SEARCH_CONSOLE_SEARCH_ANALYTICS_QUERY`
  with `site_url` (domain property), `dimensions: ["query"]` and `["page"]`;
  find striking-distance (position 8–20 with impressions).
- **Difficulty**: `AHREFS_EXPLORE_KEYWORDS_OVERVIEW` /
  `AHREFS_SEARCH_SUGGESTIONS_EXPLORER` and `SEMRUSH_V4_KEYWORD_METRICS`
  (20 units/req). Report the Composio wallet cost.
- **SERP / content gaps**: `firecrawl_search` per head term; note competitor
  angles (best/price/choose/regulations/use-case).
- Large responses are saved to the workbench (`/mnt/files/...`); parse with
  `COMPOSIO_REMOTE_WORKBENCH` Python, don't eyeball.

## Phase 2 — On-page mapping (block-based content)
Content lives in `product_blocks.data jsonb`; map keywords to blocks:
- hero/title/tagline ← primary keyword + key spec
- overview/feature_list H2 ← secondary + rising terms
- applications ← use-case keywords
- faq ← question/price/"best" long-tails (also feeds AI Overview)
- spec_table ← structured rows for rich results
- quote/editions ← commercial terms (for sale, price)
Add internal links where relevant.

## Phase 3 — GSC verification loop
1. `npm run build` (the only typecheck/build gate).
2. Submit sitemap; URL-Inspection key pages.
3. Weekly GSC pull (query+page): track high-opportunity + striking-distance terms.
4. For pos 8–20: strengthen H2/FAQ + internal links. For CTR<2% & pos<10: rewrite
   title/meta. Track per locale/country.

## Pitfalls
- **GSC lag**: data lags ~2–3 days; use end_date a few days back.
- **i18n `@`**: literal `@` in vue-i18n messages must be `{'@'}`.
- **`langDir`**: each locale needs explicit `file` when `langDir` is set.
- **Arabic**: RTL; set `dir` via `useLocaleHead`, mirror directional spacing.
- **Sitemap sources**: only emit URLs the app actually serves.
- **Costs**: Ahrefs/Semrush instant bill the Composio wallet; state the amount.

## Key files
- `nuxt.config.ts` — i18n, sitemap, robots
- `server/api/content/product/[slug].ts`, `products.ts` — locale filtering
- `app/pages/products/[slug].vue` — blockMap, SEO meta, JSON-LD
- `app/locales/*.json` — UI strings
- `shared/types/database.ts` — generated (do not hand-edit)