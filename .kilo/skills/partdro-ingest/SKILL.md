---
name: partdro-ingest
description: Build a Partdro product page in the Nuxt + Supabase project from an external source (live URL / PDF / images / text), mirroring a reference page on droneworld.tech. Codifies the Acquire → Map → Assets → Code → Build → Verify → Audit → Fix workflow: extract reference copy, media and CSS; upload media to Supabase Storage; write block data into products/product_blocks via Supabase CLI; render through the blockMap component registry; verify via SSR checks and browser geometry scans.
---

# Partdro Ingest

Build a Partdro product page end-to-end from an external source, on the Nuxt 4.7 + Supabase block-based stack.

## When to use

Activate when the user asks to:
- "Build a product page from this URL / PDF / images"
- "把这个链接变成落地页" / "落地页" (landing page)
- "Add a new product: <name>"
- "接下来上这款产品" + a droneworld.tech product URL (the reference-site mirror workflow)

The source can be any of: live web page, local PDF, image folder, or pasted text/markdown.

## Target project

- Repo: `d:\2026 最新项目 moved from desktop\nuxt` — Nuxt 4.7, `srcDir = app/`. Read the workspace-level `AGENTS.md` first (block model, `serverSupabase()`, Supabase CLI ref `hqspivkpmqtvoanmhmoq`, Nitro cache gotchas, component registration conventions).
- Content: Supabase `products` + `product_blocks` (`type` + `sort_order` + `data jsonb`), rendered by `app/pages/products/[slug].vue` through a `blockMap: Record<string, Component>` registry (explicit component imports — Nuxt auto-registers them as `ProductsXxx`, so string lookup fails).
- Media: Supabase Storage public bucket `product-media`, paths `/<slug>/<file>`.
- Reference pages: droneworld.tech (same brand) — the source of truth for copy, structure and visual spec.

## Cross-cutting: image geometry discipline

**The most common post-build defect is cropped subjects** (drone fuselage/wings cut off because the container ratio doesn't match the source image). Never invent container aspect ratios. Two sources of truth:

1. **The image's natural ratio** — from the downloaded file dimensions, or from the reference page's chunk-JS image map (see Phase 1).
2. **The reference page's own CSS** — extract the inline `<style>` rules from the downloaded HTML and copy the intended ratios per section:
   - media-card img → `aspect-ratio: 3/4` (vertical card images)
   - stack figure → `aspect-ratio: 4/3` + `object-position: center bottom` (crop empty sky, keep subject)
   - split figure → natural height, no fixed ratio
   - wide feature cards → `11/6`; square-ish cards → `6/5`
   - app-card img → `16/10`
   - tether / callout verticals → `4/5`
   - hero 16:9 source → hero box `min-height: min(100svh, 56.25vw)` so cover crops nothing at 16:9 viewports; on narrow screens fall back to `contain` (or stack the image above the copy)

Rules:
- When a grid mixes ratios (e.g. 11/6 + 6/5 in one section), store a per-item `ratio` string in the block data and bind `:style="{ aspectRatio: item.ratio }"` — do NOT force one ratio on all cards.
- After rendering, **verify geometrically** (Phase 7): for every `object-fit: cover` image compute `loss = |1 − (boxRatio ÷ naturalRatio)|`; flag anything > 6% unless the crop is intentional via `object-position`.
- A container wider than the image (`boxRatio > naturalRatio`) crops top/bottom; taller crops sides. Know which edge you're losing before you ship it.

## The 8 phases

### [1] Acquire & Extract

Goal: Pull all extractable content from the source into structured fields.

`WebFetch` alone gives clean text but NOT the full image list, video URL, or section CSS. Do all of these:

1. **WebFetch** with detailed extraction prompt — name, tagline, description, section-by-section copy (eyebrows, titles, ledes, bullets), specs rows, FAQs, application cards, quote form text. Request "保留完整 URL" and "标注 hero/feature/gallery/spec/faq/application".
2. **Download the HTML**: `curl.exe -sL <url> -o page.html` (Windows PowerShell: always `curl.exe`, never the `curl` alias).
3. **Image list**: parse `src=`/`href=`/`srcSet=` attributes — reference paths are relative (`/products/<slug>/images/<name>.webp`). Download each with the same base URL.
4. **Page chunk JS → image map + video**: the SSR HTML references `/_nuxt/<hash>.js`; the page's own chunk (named after the slug, e.g. `u15-multi-mission-drone.<hash>.js`) contains a map like `O={hero:{file:'images/hero.webp',width:1600,height:900},...}`. This gives semantic names AND natural dimensions (needed for image geometry). The video URL is usually ONLY in this chunk (e.g. `` te=`${k}video/u15-water-sampling.mp4` ``), not in the SSR HTML.
5. **Reference CSS**: the inline `<style>` blocks in the HTML contain the exact section styles (`media-card img{aspect-ratio:3/4}`, paddings, `object-position`). Extract them — they are the spec for Phase 4 ratios.
6. **Quote form + footnotes**: search the HTML for the quote section text (bullets, form labels, footnote list with `*`/`**`/`1.` marks) — WebFetch often misses or renumbers these.

The reference page copy is the source of truth: reproduce every section verbatim (headings, ledes, bullets, spec rows, FAQ items, footnotes).

### [2] Map & Decide

Decide upfront, before downloading anything:
- **slug** — the URL segment (e.g. `u15`, `vf50p`)
- **model / code** — the SKU-prefix-style identifier. On the reference site the hero eyebrow is `PD-<model> · <tagline>`; the nav shows the bare model (strip `PD-` and anything after `·`).
- **name** (human-readable), **template** — free text label in `products.template` (`vtol`, `multirotor`, …)
- **flags** — `status: 'published'`, `published_at: now()`
- **anchor plan** — which sections exist and, if the same block type repeats (e.g. `numbered_cards` ×2, `applications` ×2), what per-block `anchor` override each duplicate gets

### [3] Assets → Supabase Storage

Download reference media to a temp folder (NOT the repo — media lives in Storage), semantic names (`hero`, `feature-fpv`, `quickshot-rise`), then upload to the public bucket `product-media` under `/<slug>/<semantic-name>.<ext>`. Public URL pattern:
`https://hqspivkpmqtvoanmhmoq.supabase.co/storage/v1/object/public/product-media/<slug>/<file>`

```powershell
# Windows PowerShell single upload:
curl.exe -s -X POST 'https://hqspivkpmqtvoanmhmoq.supabase.co/storage/v1/object/product-media/u15/hero.webp' `
  -H 'Authorization: Bearer <NUXT_SUPABASE_SECRET_KEY from .env>' `
  -H 'x-upsert: true' `
  -H 'Content-Type: image/webp' `
  --data-binary '@C:\...\hero.webp'
```

Gotchas (all hit in practice):
- **MIME type is mandatory** — the bucket rejects `application/octet-stream` with 415 `invalid_mime_type`. Map by extension: `webp → image/webp`, `mp4 → video/mp4`, `jpg → image/jpeg`, `png → image/png`.
- **Success check = response body contains `"Key"`**, not the HTTP status code (`-w %{http_code}` can mislead through PowerShell).
- `x-upsert: true` makes re-runs idempotent.
- Bucket accepts only whitelisted media types — don't upload random binaries.
- Verify: after upload, `curl.exe -sI '<public-url>'` should return 200; page checks later confirm `naturalWidth > 0`.

### [4] Code & Data Generation

Content lives in Supabase, so this phase means: **extend components' data contracts + write SQL** — not hardcode copy.

Block-type → component contract (as of the U15 build; extend in place, don't fork):

| Block type | Component | Data fields (jsonb) |
|---|---|---|
| `hero` | ProductHero | `model` (`PD-U15 · …`), `title`, `tagline`, `hero_image_url`, `cta_label`, `cta_url` (`#<slug>-quote`), optional `video_url`/`video_label` |
| `metrics` | KeyMetrics | `metrics: [{label, value, unit}]` |
| `overview` | OverviewSection | `eyebrow`, `title`, `image`, `paragraphs[]`, `meta{label:value}` (2×2 grid) |
| `feature_list` | FeatureList | `eyebrow`, `title`, `description`, `image` (shared top figure), `items[{title, kicker, description, image?}]` — text-only items render full-width rows |
| `endurance_curve` | EnduranceCurve | `caption`, `points[{value, label}]` (bars), `callout{title, description, image?}` (4/5 vertical image), `note` |
| `numbered_cards` | NumberedCards | `eyebrow`, `title`, `description`, optional `image` (side split figure), `items[{title, description, image?}]` — media cells use `aspect-ratio: 3/4` |
| `applications` | Applications | `eyebrow`, `title`, `description`, `numbered` (false to hide numbers — used for the Autonomy section), `items[{title, description, image?, ratio?}]` |
| `payload_grid` | PayloadGrid | `title`, `description`, `items[{code, name, desc}]` (badge + name + desc, up to 12), `note` |
| `video` | VideoDemo | `title`, `description`, `poster`, `video_url` (Storage mp4) or `embed_url`, `caption`, `cta_label`; `<dialog>` lightbox |
| `deployments` | Deployments | `title`, `description`, `items[{tag, title, desc}]` |
| `editions` | EditionsTable | `title`, `description`, `columns[]`, `rows[{feature, values[]}]`, `kit_title`, `kit`, `cta_url` |
| `spec_table` | SpecTable | `title`, `rows[{key, value}]` |
| `faq` | FaqList | `title`, `items[{question, answer}]` |
| `quote` | QuoteForm | `eyebrow`, `title`, `description`, `bullets[]`, `editions[]` (select options), `select_label` / `select_placeholder` (reference says "Edition of interest" / "Select an edition"), `footnotes[]` (keep `*` / `**` / `***` / `1.` marks — ProductNotes renders them verbatim) |

Page-level wiring ([slug].vue): `sectionIds` maps block type → `${slug}-<section>`; **when the same block type appears twice** (U15: `numbered_cards` ×2 for Safety + Ground control, `applications` ×2 for Autonomy + Applications), give each duplicate block an explicit `"anchor": "<slug>-<name>"` in its data and read it in the template (`b.data.anchor || sectionIds[b.type]`) — otherwise both sections get the same element id.

SQL pattern — write to a temp file, execute with CLI (`supabase db query --remote --yes -f <file>`; add `--read-only` for SELECTs; CLI 3.4.0 prints a `Target: project …` banner first — strip it if you write output to files):

```sql
with p as (
  insert into products (slug, name, tagline, description, hero_image_url, cta_label, cta_url, status, seo_title, seo_description, template, published_at)
  values ('u15', 'U15 Multi-Mission Drone', '…', '…', 'https://…/storage/v1/object/public/product-media/u15/hero.webp',
          'Request a quote', '#u15-quote', 'published', '… | Partdro', '…', 'multirotor', now())
  on conflict (slug) do update set name = excluded.name /* …all mutable fields… */
  returning id
),
del as (delete from product_blocks where product_id in (select id from p))
insert into product_blocks (product_id, type, sort_order, data, is_published)
select p.id, v.type, v.sort_order, v.data::jsonb, true
from p, (values
  ('hero', 0, $j${ "model": "PD-U15 · …", … }$j$),
  ('metrics', 1, $j${ … }$j$)
) as v(type, sort_order, data)
on conflict do nothing;
```

Notes:
- `products.slug` has a unique constraint → upsert works. `product_blocks` has **no** unique constraint on `(product_id, sort_order)` → **delete-then-insert** is the idempotent pattern (`on conflict do nothing` on the insert).
- Dollar-quote the JSON with `$j$…$j$` so single quotes inside the JSON don't need escaping.
- Every block type must be registered in `blockMap`; if the reference has a section with no matching component (payload ecosystem / editions / deployments were the three added for U15), **build the component first**, then insert.
- **After data changes, clear the Nitro cache**: `Remove-Item -Recurse -Force ".nuxt\cache\nitro\handlers\*"` — the content endpoints use `cachedEventHandler({ maxAge: 300 })` and otherwise serve stale blocks.
- Quote form already wired: `POST /api/leads` from QuoteForm, passes `product_id`; no work needed for new products.
- Partial updates: `jsonb_set(b.data, '{path,to,field}', '"value"')` via CLI for single-field tweaks (e.g. adding `ratio` to one item).

### [5] Build Verify

```bash
npm run build    # also regenerates .nuxt types — this IS the typecheck
```

Fail = fix before verifying in the browser.

### [6] Render & Verify

1. Dev server on http://localhost:3000 (`npm run dev`; if npm/nuxi can't reach the network, prefix with `$env:NODE_USE_ENV_PROXY="1"`).
2. **SSR smoke test** — `curl.exe -s http://localhost:3000/products/<slug>` and regex-count section markers (titles, `payload__code` = 12, `faq__q` = N, spec rows = 18, `id="<slug>-quote"` present, `droneworld.tech` resource hotlinks = 0 except the footer mailto).
3. **Browser checks via Exec** (`browser_navigate` + `browser_evaluate`): sections rendered, broken images (`naturalWidth === 0`), no horizontal overflow, fixed nav position, video dialog `open` + `readyState === 4`, FAQ `aria-expanded` toggles, deep-link offset (quote top ≈ nav height + 20px after hash jump). Note: in this environment `browser_take_screenshot` images may not reach the model — geometric `browser_evaluate` checks are the reliable visual substitute; use screenshots only as a bonus.

### [7] Detail Audit

Read every section (via evaluate geometry + any screenshots that come through). Common issues to look for:

| Section | Things to check |
|---|---|
| Hero | Title redundancy (model+name overlap), tagline length, **hero image not cropped at the sides** (16:9 source in a taller box cuts the wings — see image geometry discipline) |
| Image geometry | For every `cover` image: `boxRatio vs naturalRatio` loss < 6% (or intentional `object-position` crop). Vertical sources (3/4, 4/5) in 16:10 boxes crop the fuselage in half — the classic bug |
| Gallery / feature cards | Image matches card topic, title and description match the visual |
| Core Applications | Each app should have a real image, not a generic icon — missing entries show fallbacks |
| Specifications | All spec rows populated, values in correct units (km vs mi), no NaN/empty strings |
| FAQs | At least 5–10 questions, mix of registration/usage/spec/warranty topics |
| CTA section | Brand name + Request-a-Demo / Get-a-Quote buttons; select label matches reference ("Edition of interest", not a generic "Configuration") |
| Footer / notes | No broken links, contact info current, footnote marks (`*`, `1.`) not double-numbered |
| Anchors / nav | Same-type sections have distinct element ids (per-block `anchor` override); nav links only for sections present |
| Homepage | `GET /api/content/products` includes the new product with hero image |

### [8] Fix

For each issue from Phase 7:
1. Update components or block data (SQL) — remember: data edits need the Nitro cache cleared before re-checking
2. `npm run build` if code changed
3. Re-run the Phase 6 verification (SSR curl + browser evaluate)
4. Re-check affected sections

Repeat until user signals done or two consecutive passes have no new issues. User directive: **"循序渐进式的改进"** — incremental, not big-bang. Ship a working v1 first, then improve section by section.

## Reference: nuxt target essentials

- Project: `d:\2026 最新项目 moved from desktop\nuxt` — read the workspace `AGENTS.md` first (block model, `serverSupabase()`, CLI ref `hqspivkpmqtvoanmhmoq`, cache gotchas).
- DB: `supabase db query --remote --read-only "…"` (reads) / `--yes -f <file.sql>` (writes). Secret key is server-only, in `.env` as `NUXT_SUPABASE_SECRET_KEY`.
- Media: bucket `product-media` (public). Paths `/<slug>/<file>`; URL `https://hqspivkpmqtvoanmhmoq.supabase.co/storage/v1/object/public/product-media/<slug>/<file>`.
- Cache: `.nuxt/cache/nitro/handlers/*` — clear after every data write.
- Verification: SSR curl regex counts + browser Exec evaluate checks (aspect-ratio loss scan, broken-image scan, interaction checks).
- Components: `app/components/products/*.vue`; page `app/pages/products/[slug].vue`; endpoints `server/api/content/*`; generated types `shared/types/database.ts` (regenerate after remote schema changes with `supabase gen types --remote`, strip the `Target:` banner).
