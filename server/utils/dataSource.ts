/**
 * Data source with Strapi-first + snapshot fallback.
 *
 * Every read tries Strapi (strapiFetch fails fast). On success the assembled JSON
 * is written to `web_snapshot`; when Strapi is empty or unreachable the last
 * snapshot is served instead. This keeps the storefront rendering even when the
 * CMS host is not running.
 *
 * Pages and API handlers must go through these helpers so the fallback applies
 * uniformly (products, news, and the sitemap that reuses the list endpoints).
 */
import { productPopulate, strapiFetch } from './strapi'

const MEDIA = ['url', 'alternativeText', 'width', 'height', 'mime', 'name']

export type ProductListEntry = {
  slug: string
  code?: string | null
  name?: string | null
  tagline?: string | null
  subtitle?: string | null
  category?: string | null
  heroImage?: unknown
  seo?: unknown
  updatedAt?: string | null
}

export type NewsListEntry = {
  slug: string
  title?: string | null
  summary?: string | null
  category?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
  cover?: unknown
  seo?: unknown
}

/** Run a Strapi fetch; on empty/error fall back to the snapshot for `key`. */
async function withSnapshot<T>(
  key: string,
  fetcher: () => Promise<T>,
  isEmpty: (value: T) => boolean,
  // List endpoints are cheap and are the ones refresh-snapshot relies on, so they
  // await the write. Detail endpoints pass false to stay fire-and-forget.
  awaitWrite = true,
): Promise<T> {
  try {
    const value = await fetcher()
    if (isEmpty(value)) {
      const snap = await readSnapshot<T>(key)
      return snap ?? value
    }
    if (awaitWrite) await writeSnapshot(key, value)
    else void writeSnapshot(key, value)
    return value
  } catch (e) {
    const snap = await readSnapshot<T>(key)
    if (snap != null) return snap
    throw createError({
      statusCode: 502,
      statusMessage: 'Data source unavailable',
      cause: e,
    })
  }
}

const isEmptyArray = <T>(v: T[]) => v.length === 0
const notNull = <T>(v: T | null) => v != null

/** Snapshot-only mode: skip Strapi entirely (used by the Cloudflare deployment). */
function strapiDisabled() {
  return useRuntimeConfig().strapiDisabled === true
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

async function fetchProducts(locale?: string): Promise<ProductListEntry[]> {
  const res = (await strapiFetch('/api/products', {
    status: 'published',
    ...(locale ? { locale } : {}),
    sort: ['createdAt:desc'],
    pagination: { page: 1, pageSize: 100 },
    populate: {
      heroImage: { fields: MEDIA },
      seo: { populate: { metaImage: { fields: MEDIA } } },
    },
  })) as { data?: ProductListEntry[] }

  return (res.data ?? []).map((p) => ({
    slug: p.slug,
    code: p.code ?? null,
    name: p.name ?? null,
    tagline: p.tagline ?? null,
    subtitle: p.subtitle ?? null,
    category: p.category ?? null,
    heroImage: p.heroImage ?? null,
    seo: p.seo ?? null,
    updatedAt: p.updatedAt ?? null,
  }))
}

export async function getProducts(locale = 'en') {
  const key = `products:list:${locale}`
  if (strapiDisabled()) return (await readSnapshot<ProductListEntry[]>(key)) ?? []
  return withSnapshot(key, () => fetchProducts(locale), isEmptyArray)
}

async function fetchOneProduct(slug: string, locale: string) {
  const res = (await strapiFetch('/api/products', {
    status: 'published',
    locale,
    'filters[slug][$eq]': slug,
    pagination: { page: 1, pageSize: 1 },
    populate: productPopulate as unknown as Record<string, unknown>,
  })) as { data?: unknown[] }
  return res.data?.[0] ?? null
}

export async function getProduct(slug: string, locale = 'en') {
  const key = `products:one:${locale}:${slug}`
  if (strapiDisabled()) return (await readSnapshot(key)) ?? null
  try {
    let product = await fetchOneProduct(slug, locale)
    // Fall back to the English original when a locale has no translation yet.
    if (!product && locale !== 'en') product = await fetchOneProduct(slug, 'en')
    if (notNull(product)) {
      void writeSnapshot(key, product)
      return product
    }
    return (await readSnapshot(key)) ?? null
  } catch {
    return (await readSnapshot(key)) ?? null
  }
}

// ---------------------------------------------------------------------------
// News
// ---------------------------------------------------------------------------

const NEWS_LIST_POPULATE = {
  cover: { fields: MEDIA },
  seo: { populate: { metaImage: { fields: MEDIA } } },
}

const NEWS_ONE_POPULATE = {
  cover: { fields: MEDIA },
  seo: {
    populate: {
      metaImage: { fields: MEDIA },
      metaSocial: { populate: { image: { fields: MEDIA } } },
    },
  },
}

async function fetchNews(locale: string | undefined, limit: number): Promise<NewsListEntry[]> {
  const res = (await strapiFetch('/api/news-posts', {
    status: 'published',
    ...(locale ? { locale } : {}),
    sort: ['publishedAt:desc'],
    pagination: { page: 1, pageSize: limit },
    fields: ['slug', 'title', 'summary', 'category', 'publishedAt', 'updatedAt'],
    populate: NEWS_LIST_POPULATE,
  })) as { data?: NewsListEntry[] }
  return res.data ?? []
}

/** The imported legacy rows exist twice per document (draft + published copy). */
function dedupeBySlug(entries: NewsListEntry[], limit: number) {
  const seen = new Set<string>()
  const unique: NewsListEntry[] = []
  for (const entry of entries) {
    if (seen.has(entry.slug)) continue
    seen.add(entry.slug)
    unique.push(entry)
    if (unique.length >= limit) break
  }
  return unique
}

function mapNewsList(entries: NewsListEntry[]) {
  return entries.map((p) => ({
    slug: p.slug,
    title: p.title ?? '',
    summary: p.summary ?? '',
    category: p.category ?? '',
    publishedAt: p.publishedAt ?? null,
    updatedAt: p.updatedAt ?? null,
    cover: p.cover ?? null,
    seo: p.seo ?? null,
  }))
}

async function fetchNewsList(locale: string, limit: number) {
  // Only a few legacy articles are translated. Merge the current locale with the
  // English originals so /de, /es and /fr still list every article.
  const fetchLimit = Math.min(limit * 2, 200)
  const localized = await fetchNews(locale, fetchLimit)
  let entries = localized
  if (locale !== 'en') {
    const originals = await fetchNews('en', fetchLimit)
    const bySlug = new Map<string, NewsListEntry>()
    for (const entry of [...localized, ...originals]) {
      if (!bySlug.has(entry.slug)) bySlug.set(entry.slug, entry)
    }
    entries = [...bySlug.values()].sort((a, b) =>
      (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''),
    )
  }
  return mapNewsList(dedupeBySlug(entries, limit))
}

export async function getNews(locale = 'en', limit = 100) {
  const key = `news:list:${locale}:${limit}`
  if (strapiDisabled()) return (await readSnapshot<NewsListEntry[]>(key)) ?? []
  return withSnapshot(key, () => fetchNewsList(locale, limit), isEmptyArray)
}

async function fetchOneNews(slug: string, locale: string): Promise<NewsListEntry | null> {
  const res = (await strapiFetch('/api/news-posts', {
    status: 'published',
    locale,
    'filters[slug][$eq]': slug,
    pagination: { page: 1, pageSize: 1 },
    populate: NEWS_ONE_POPULATE,
  })) as { data?: NewsListEntry[] }
  return res.data?.[0] ?? null
}

function mapNewsOne(post: NewsListEntry) {
  return {
    slug: post.slug,
    title: post.title ?? '',
    summary: post.summary ?? '',
    content: (post as unknown as { content?: string }).content ?? '',
    category: post.category ?? '',
    publishedAt: post.publishedAt ?? null,
    cover: post.cover ?? null,
    seo: post.seo ?? null,
  }
}

export async function getNewsOne(slug: string, locale = 'en') {
  const key = `news:one:${locale}:${slug}`
  if (strapiDisabled()) return (await readSnapshot(key)) ?? null
  try {
    let post = await fetchOneNews(slug, locale)
    if (!post && locale !== 'en') post = await fetchOneNews(slug, 'en')
    if (notNull(post)) {
      const mapped = mapNewsOne(post)
      void writeSnapshot(key, mapped)
      return mapped
    }
    return (await readSnapshot(key)) ?? null
  } catch {
    return (await readSnapshot(key)) ?? null
  }
}