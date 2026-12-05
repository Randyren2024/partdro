/**
 * Build-time content source: local JSON snapshots exported from Supabase
 * content tables. The export job reads Supabase; the deployed storefront reads
 * these files only; it does not query any CMS at request time.
 * Re-export, rebuild and deploy after published content changes.
 *
 * Output shapes match the legacy Supabase models (Product / Post) so existing
 * components keep working unchanged.
 */
import type { Lang, Post, Product, ProductCategory } from '~/types'
import productRows from '../../content/products.json'
import newsRows from '../../content/news.json'
import landingRows from '../../content/landing-pages.json'
import storefrontProductExclusions from '../../config/storefront-product-exclusions.json'

type Media = { url: string; alternativeText?: string | null; width?: number; height?: number }

type ContentProduct = {
  slug: string
  code?: string | null
  name?: string | null
  tagline?: string | null
  subtitle?: string | null
  category?: string | null
  heroImage?: MediaLike
  heroStats?: Array<{ label?: string; value?: string }> | null
  quoteCta?: any
  seo?: any
  updatedAt?: string | null
  sections?: any[]
  __locale: Lang
}

type ContentNews = {
  slug: string
  title?: string | null
  summary?: string | null
  content?: string | null
  category?: string | null
  cover?: MediaLike
  seo?: any
  publishedAt?: string | null
  updatedAt?: string | null
  __locale: Lang
}

type ContentLanding = {
  slug: string
  name?: string | null
  layoutOrder?: any
  sections?: any[]
  seo?: any
  __locale: Lang
}

const FALLBACK_LOCALE: Lang = 'en'
const EXCLUDED_PRODUCT_SLUGS = new Set(
  (storefrontProductExclusions.products ?? []).map((product) => product.slug),
)

/** Media in the export can be a populated object or a bare documentId. */
type MediaLike = Media | string | null | undefined

function mediaUrl(media: MediaLike): string {
  if (!media) return ''
  if (typeof media === 'string') return ''
  return media.url ?? ''
}

/** Content category enum -> storefront catalogue category. */
const CATEGORY_MAP: Record<string, ProductCategory> = {
  agriculture: 'agricultural',
  'delivery-logistics': 'delivery',
  cleaning: 'cleaning',
  evtol: 'EVTOL',
  'multi-mission': 'multi-mission',
  'inspection-mapping': 'inspection-mapping',
  other: 'other',
}

export function toUiCategory(raw?: string | null): ProductCategory {
  return CATEGORY_MAP[raw ?? ''] ?? 'other'
}

/** First usable image anywhere in the product's sections (catalogue fallback). */
function firstSectionImage(row: ContentProduct): string {
  for (const section of row.sections ?? []) {
    const direct = mediaUrl(section?.image) || mediaUrl(section?.media)
    if (direct) return direct
    for (const item of section?.items ?? []) {
      const nested = mediaUrl(item?.image)
      if (nested) return nested
    }
  }
  return ''
}

/** Pick the row for `locale`, falling back to the English one. */
function pick<T extends { __locale: Lang }>(rows: T[], locale: Lang): T | undefined {
  return rows.find((r) => r.__locale === locale) ?? rows.find((r) => r.__locale === FALLBACK_LOCALE)
}

/**
 * Pick a product row, but fall back to the English row's `sections` when the
 * localized row exists yet carries no blocks. Content rows leave `sections` empty on
 * translations that were created before the blocks were authored, and an empty
 * array is truthy — without this the translated page renders a blank body.
 */
function pickProductRow(rows: ContentProduct[], locale: Lang): ContentProduct | undefined {
  const row = pick(rows, locale)
  if (!row) return undefined
  if ((row.sections ?? []).length > 0) return row
  const en = rows.find((r) => r.__locale === FALLBACK_LOCALE)
  if (!en || en === row) return row
  return { ...row, sections: en.sections ?? [] }
}

/** Group rows by slug so a document's locales can be read together. */
function groupBySlug<T extends { __locale: Lang; slug: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const row of rows) {
    if (!map.has(row.slug)) map.set(row.slug, [])
    map.get(row.slug)!.push(row)
  }
  return map
}

function toProduct(row: ContentProduct): Product {
  return {
    id: 0,
    slug: row.slug,
    category: toUiCategory(row.category),
    image_url: mediaUrl(row.heroImage) || firstSectionImage(row),
    gallery: [],
    specs: {},
    features: [],
    sort_order: 0,
    published: true,
    created_at: row.updatedAt ?? '',
    name: row.name ?? row.slug,
    description: row.subtitle ?? '',
    short_desc: row.tagline ?? '',
  }
}

function toPost(row: ContentNews, all: ContentNews[]): Post {
  const availableLangs = [...new Set(all.map((r) => r.__locale))]
  if (!availableLangs.includes('en')) availableLangs.unshift('en')
  return {
    id: 0,
    slug: row.slug,
    category: row.category ?? '',
    image_url: mediaUrl(row.cover),
    published: true,
    published_at: row.publishedAt ?? '',
    created_at: row.updatedAt ?? '',
    title: row.title ?? row.slug,
    summary: row.summary ?? '',
    content: row.content ?? '',
    availableLangs,
  }
}

export function useContentJson() {
  const products = productRows as unknown as ContentProduct[]
  const news = newsRows as unknown as ContentNews[]
  const landing = landingRows as unknown as ContentLanding[]

  const productsBySlug = groupBySlug(products)
  const newsBySlug = groupBySlug(news)
  const landingBySlug = groupBySlug(landing)

  function fetchProducts(locale: Lang): Product[] {
    return [...productsBySlug.values()]
      .map((rows) => pick(rows, locale))
      .filter((r): r is ContentProduct => Boolean(r) && !EXCLUDED_PRODUCT_SLUGS.has(String(r?.slug ?? '')))
      .map(toProduct)
  }

  function fetchProduct(slug: string, locale: Lang): Product | null {
    if (EXCLUDED_PRODUCT_SLUGS.has(slug)) return null
    const row = pickProductRow(productsBySlug.get(slug) ?? [], locale)
    return row ? toProduct(row) : null
  }

  /** Raw content row (keeps `sections`, `heroImage`, `quoteCta`). */
  function fetchProductRow(slug: string, locale: Lang): ContentProduct | null {
    if (EXCLUDED_PRODUCT_SLUGS.has(slug)) return null
    return pickProductRow(productsBySlug.get(slug) ?? [], locale) ?? null
  }

  function fetchPosts(locale: Lang, options: { limit?: number; category?: string } = {}): Post[] {
    let rows = [...newsBySlug.values()]
      .map((all) => ({ all, row: pick(all, locale) }))
      .filter((x): x is { all: ContentNews[]; row: ContentNews } => Boolean(x.row))
      .map((x) => toPost(x.row, x.all))
      .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
    if (options.category) rows = rows.filter((p) => p.category === options.category)
    if (options.limit) rows = rows.slice(0, options.limit)
    return rows
  }

  function fetchPost(slug: string, locale: Lang): Post | null {
    const all = newsBySlug.get(slug) ?? []
    const row = pick(all, locale)
    return row ? toPost(row, all) : null
  }

  function fetchRelatedPosts(category: string, excludeSlug: string, locale: Lang, limit = 4): Post[] {
    if (!category) return []
    return fetchPosts(locale, { category, limit: limit + 1 })
      .filter((p) => p.slug !== excludeSlug)
      .slice(0, limit)
  }

  function fetchProductsBySlugs(slugs: string[], locale: Lang): Product[] {
    const bySlug = new Map(fetchProducts(locale).map((p) => [p.slug, p]))
    return slugs.map((s) => bySlug.get(s)).filter((p): p is Product => Boolean(p))
  }

  /** Landing page rows for a slug (all locales), or null when absent. */
  function fetchLandingPage(slug: string) {
    const rows = landingBySlug.get(slug)
    if (!rows?.length) return null
    return {
      layoutOrder: (pick(rows, FALLBACK_LOCALE) ?? rows[0]).layoutOrder ?? [],
      byLocale: (locale: Lang) => pick(rows, locale) ?? null,
    }
  }

  return {
    fetchProducts,
    fetchProduct,
    fetchProductRow,
    fetchPosts,
    fetchPost,
    fetchRelatedPosts,
    fetchProductsBySlugs,
    fetchLandingPage,
  }
}