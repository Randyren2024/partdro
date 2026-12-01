// GET /api/sitemap/urls — dynamic URLs for @nuxtjs/sitemap.
// The module expands each entry across i18n locales with hreflang alternates.
//
// Slugs come from the local Strapi export (content/*.json) so the sitemap works
// on the deployed static site with no runtime data source.

import { readFileSync } from 'node:fs'

type Entry = { url: string; lastmod?: string }

function readSlugs(file: string): { slug: string; updatedAt?: string }[] {
  try {
    const rows = JSON.parse(
      readFileSync(new URL(`../../../content/${file}`, import.meta.url), 'utf8'),
    )
    // One entry per slug: the export repeats a document once per locale.
    const seen = new Set<string>()
    return (rows as any[]).filter((r) => {
      if (!r?.slug || seen.has(r.slug)) return false
      seen.add(r.slug)
      return true
    })
  } catch {
    return []
  }
}

export default defineEventHandler((): Entry[] => {
  const products = readSlugs('products.json')
  const news = readSlugs('news.json')

  const productUrls: Entry[] = products.map((p) => ({
    url: `/products/${p.slug}`,
    lastmod: p.updatedAt,
  }))
  const newsUrls: Entry[] = news.map((n) => ({
    url: `/news/${n.slug}`,
    lastmod: n.updatedAt,
  }))

  return [...productUrls, ...newsUrls]
})