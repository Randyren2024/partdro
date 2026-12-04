// Export published content from the configured Strapi CMS into JSON snapshots for the Nuxt build.
// Run locally or in CI; production sync must explicitly set STRAPI_URL and STRAPI_TOKEN.
// The deployed storefront reads the exported files from `content/`, not Strapi at request time.
//
// Usage: node scripts/export-strapi-content.mjs [STRAPI_URL] [API_TOKEN]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const OUT = path.join(root, 'content')

/** Read a value from the repo .env (local dev only; the file is gitignored). */
function envFile(name) {
  try {
    const txt = fs.readFileSync(path.join(root, '.env'), 'utf8')
    return txt.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim() || ''
  } catch {
    return ''
  }
}

const STRAPI = (process.argv[2] || process.env.STRAPI_URL || envFile('NUXT_PUBLIC_STRAPI_URL') || 'http://localhost:1338').replace(/\/$/, '')
if (process.env.CI && !process.env.STRAPI_URL) {
  console.error('CI safety check: STRAPI_URL must explicitly target the intended CMS')
  process.exit(1)
}
const TOKEN = process.argv[3] || process.env.STRAPI_TOKEN || envFile('NUXT_STRAPI_TOKEN')
if (!TOKEN) { console.error('No API token: pass argv[3], set STRAPI_TOKEN, or add NUXT_STRAPI_TOKEN to .env'); process.exit(1) }

const PRODUCT_EXCLUSION_CONFIG = JSON.parse(
  fs.readFileSync(path.join(root, 'config/storefront-product-exclusions.json'), 'utf8'),
)
const EXCLUDED_PRODUCT_DOCUMENT_IDS = new Set(
  (PRODUCT_EXCLUSION_CONFIG.products ?? []).map((product) => String(product.documentId)),
)

const LOCALES = ['en', 'de', 'es', 'fr']
const MEDIA = ['url', 'alternativeText', 'width', 'height', 'mime', 'name']

/** Serialize a nested object into Strapi's bracket query format. */
function toStrapiQuery(params, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue
    const fullKey = prefix ? `${prefix}[${key}]` : key
    if (typeof value === 'boolean') out[fullKey] = value ? 'true' : 'false'
    else if (Array.isArray(value)) {
      value.forEach((v, i) => {
        if (v !== null && typeof v === 'object') toStrapiQuery(v, `${fullKey}[${i}]`, out)
        else out[`${fullKey}[${i}]`] = String(v)
      })
    } else if (typeof value === 'object') toStrapiQuery(value, fullKey, out)
    else out[fullKey] = String(value)
  }
  return out
}

async function get(pathname, query = {}) {
  const qs = new URLSearchParams(toStrapiQuery(query)).toString()
  const url = `${STRAPI}${pathname}${qs ? `?${qs}` : ''}`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} GET ${pathname}: ${text.slice(0, 300)}`)
  return JSON.parse(text)
}

/**
 * Fetch every page of a collection. Strapi caps `pageSize` at 100, so a single
 * request silently truncates once a locale exceeds 100 rows (news en was at 98).
 */
async function getAll(pathname, query = {}, pageSize = 100) {
  const all = []
  let page = 1
  for (;;) {
    const res = await get(pathname, {
      ...query,
      'pagination[page]': page,
      'pagination[pageSize]': pageSize,
    })
    const data = res.data || []
    all.push(...data)
    const total = res.meta?.pagination?.total ?? all.length
    if (all.length >= total || data.length === 0) break
    page += 1
  }
  return all
}

const PRODUCT_POPULATE = {
  heroImage: { fields: MEDIA },
  seo: { populate: { metaImage: { fields: MEDIA }, metaSocial: { populate: { image: { fields: MEDIA } } } } },
  sections: { on: {
    'sections.overview': { populate: { image: { fields: MEDIA }, stats: true } },
    'sections.feature-block': { populate: { image: { fields: MEDIA }, items: { populate: { image: { fields: MEDIA } } } } },
    'sections.endurance': { populate: { image: { fields: MEDIA }, points: true } },
    'sections.applications': { populate: { items: { populate: { image: { fields: MEDIA } } } } },
    'sections.showcase': { populate: { media: { fields: MEDIA } } },
    'sections.editions': true,
    'sections.specifications': { populate: { rows: true } },
    'sections.faq': { populate: { items: true } },
  } },
}

const NEWS_LIST_POPULATE = {
  cover: { fields: MEDIA },
  seo: { populate: { metaImage: { fields: MEDIA } } },
}

const NEWS_ONE_POPULATE = {
  cover: { fields: MEDIA },
  seo: { populate: { metaImage: { fields: MEDIA }, metaSocial: { populate: { image: { fields: MEDIA } } } } },
}

const LANDING_POPULATE = {
  seo: { populate: { metaImage: { fields: MEDIA } } },
  sections: {
    on: {
      'landing.hero': { populate: { image: { fields: MEDIA }, stats: true } },
      'landing.strip': { populate: { items: true } },
      'landing.card-grid': { populate: { cards: { populate: { image: { fields: MEDIA } } }, image: { fields: MEDIA } } },
      'landing.spec-list': { populate: { rows: true } },
      'landing.output': { populate: { rows: true } },
      'landing.compare': { populate: { rows: true } },
      'landing.video': true,
      'landing.spray': { populate: { nozzles: true } },
      'landing.cta': true,
      'landing.scenario-list': { populate: { items: { populate: { image: { fields: MEDIA } } } } },
    },
  },
}

function write(name, data) {
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 2))
  const size = fs.statSync(path.join(OUT, name)).size
  console.log(`  ${name.padEnd(28)} ${(size / 1024).toFixed(1)} KB`)
}

async function main() {
  console.log(`Strapi: ${STRAPI}`)
  fs.mkdirSync(OUT, { recursive: true })

  // ---- Products (en + localizations) ----
  const products = []
  for (const locale of LOCALES) {
    const rows = await getAll('/api/products', {
      locale,
      status: 'published',
      populate: PRODUCT_POPULATE,
    })
    products.push(...rows.map((p) => ({ ...p, __locale: locale })))
  }
  const storefrontProducts = products.filter(
    (product) => !EXCLUDED_PRODUCT_DOCUMENT_IDS.has(String(product.documentId)),
  )
  const excludedRows = products.length - storefrontProducts.length
  const matchedExclusions = new Set(
    products
      .filter((product) => EXCLUDED_PRODUCT_DOCUMENT_IDS.has(String(product.documentId)))
      .map((product) => String(product.documentId)),
  )
  write('products.json', storefrontProducts)
  console.log(`    ${storefrontProducts.length} rows (${LOCALES.length} locales; ${excludedRows} rows excluded for storefront; ${matchedExclusions.size}/${EXCLUDED_PRODUCT_DOCUMENT_IDS.size} configured products matched)`)

  // ---- News ----
  const news = []
  for (const locale of LOCALES) {
    const rows = await getAll('/api/news-posts', {
      locale,
      status: 'published',
      'sort[0]': 'publishedAt:desc',
      populate: NEWS_ONE_POPULATE,
    })
    news.push(...rows.map((p) => ({ ...p, __locale: locale })))
  }
  write('news.json', news)
  console.log(`    ${news.length} rows`)

  // ---- Landing pages ----
  const landing = []
  for (const locale of LOCALES) {
    const rows = await getAll('/api/landing-pages', {
      locale,
      status: 'published',
      populate: LANDING_POPULATE,
    })
    landing.push(...rows.map((p) => ({ ...p, __locale: locale })))
  }
  write('landing-pages.json', landing)
  console.log(`    ${landing.length} rows`)

  // ---- Inquiries (no list endpoint needed; skip) ----

  console.log(`\nDone -> ${path.relative(root, OUT)}/`)
}

main().catch((e) => { console.error('EXPORT FAILED:', e.message); process.exit(1) })