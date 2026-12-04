// Verify that exported JSON snapshots exactly match Strapi's published content.
//
// Checks all published pages in each locale, not only totals. This catches
// stale JSON rows after deletion/unpublishing and missing rows after publishing.
//
// Usage: node scripts/verify-content-sync.mjs [STRAPI_URL] [API_TOKEN]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const CONTENT = path.join(root, 'content')

function envFile(name) {
  try {
    const txt = fs.readFileSync(path.join(root, '.env'), 'utf8')
    return txt.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim() || ''
  } catch {
    return ''
  }
}

const STRAPI = (
  process.argv[2] ||
  process.env.STRAPI_URL ||
  envFile('NUXT_PUBLIC_STRAPI_URL') ||
  'http://localhost:1338'
).replace(/\/$/, '')
const TOKEN = process.argv[3] || process.env.STRAPI_TOKEN || envFile('NUXT_STRAPI_TOKEN')
const ALLOW_EMPTY_NEWS = process.env.ALLOW_EMPTY_NEWS === 'true'
const LOCALES = ['en', 'de', 'es', 'fr']
const PRODUCT_EXCLUSION_CONFIG = JSON.parse(
  fs.readFileSync(path.join(root, 'config/storefront-product-exclusions.json'), 'utf8'),
)
const EXCLUDED_PRODUCT_DOCUMENT_IDS = new Set(
  (PRODUCT_EXCLUSION_CONFIG.products ?? []).map((product) => String(product.documentId)),
)

if (!TOKEN) {
  console.error('No Strapi API token. Set STRAPI_TOKEN or NUXT_STRAPI_TOKEN.')
  process.exit(1)
}
if (process.env.CI && !process.env.STRAPI_URL) {
  console.error('CI safety check: STRAPI_URL must explicitly target the intended CMS.')
  process.exit(1)
}

async function publishedRows(collection, locale) {
  const all = []
  let page = 1

  for (;;) {
    const params = new URLSearchParams({
      locale,
      status: 'published',
      'pagination[page]': String(page),
      'pagination[pageSize]': '100',
    })
    const response = await fetch(`${STRAPI}/api/${collection}?${params}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    })
    if (!response.ok) {
      throw new Error(`${response.status} GET ${collection}/${locale}`)
    }

    const json = await response.json()
    const rows = Array.isArray(json.data) ? json.data : []
    all.push(...rows)

    const total = Number(json.meta?.pagination?.total ?? all.length)
    if (all.length >= total || rows.length === 0) break
    page += 1
    if (page > 1000) throw new Error(`Pagination safety limit exceeded for ${collection}/${locale}`)
  }

  return all
}

function load(name) {
  const file = path.join(CONTENT, name)
  if (!fs.existsSync(file)) return null
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function identity(row) {
  const id = row.documentId ?? row.slug ?? row.id
  return id == null ? '' : String(id)
}

/** Products that would render a broken/blank card on the storefront. */
function productIssues(rows) {
  const blocking = []
  const gaps = []
  for (const row of rows) {
    const hero = row.heroImage?.url
    const sectionImg = (row.sections || []).some(
      (section) => section.image?.url || section.media?.url || (section.items || []).some((item) => item.image?.url),
    )
    const problems = []
    if (!row.name) problems.push('name')
    if (!row.tagline) problems.push('tagline')
    if (!row.category) problems.push('category')
    if (!row.seo?.metaTitle) problems.push('seo.metaTitle')
    if (problems.length) blocking.push({ slug: row.slug, locale: row.__locale, problems })

    // Non-blocking: a product with no hero or section image renders a blank card,
    // but it is already published and live; images can be added in the CMS later.
    if (!hero && !sectionImg) {
      gaps.push({ slug: row.slug, locale: row.__locale, problems: ['no-image'] })
    }

    // Non-blocking: a translation row with no blocks falls back to English.
    if (row.__locale !== 'en' && !(row.sections || []).length) {
      gaps.push({ slug: row.slug, locale: row.__locale, problems: ['no-sections (falls back to en)'] })
    }
  }
  return { blocking, gaps }
}

function newsIssues(rows) {
  const blocking = []
  for (const row of rows) {
    const problems = []
    if (!row.slug) problems.push('slug')
    if (!row.title) problems.push('title')
    if (problems.length) blocking.push({ slug: row.slug || '(no slug)', locale: row.__locale, problems })
  }
  return blocking
}

async function main() {
  console.log(`Strapi: ${STRAPI}\n`)

  const specs = [
    { file: 'products.json', collection: 'products', check: productIssues },
    { file: 'news.json', collection: 'news-posts', check: newsIssues },
    { file: 'landing-pages.json', collection: 'landing-pages', check: null },
  ]

  let failed = false

  for (const spec of specs) {
    const localRows = load(spec.file)
    if (!localRows) {
      console.log(`MISSING  ${spec.file} (run npm run content:export)`)
      failed = true
      continue
    }

    console.log(`${spec.file}  (${localRows.length} rows)`)

    for (const locale of LOCALES) {
      const local = localRows.filter((row) => row.__locale === locale)
      const cmsRows = await publishedRows(spec.collection, locale)
      const remote = spec.collection === 'products'
        ? cmsRows.filter((row) => !EXCLUDED_PRODUCT_DOCUMENT_IDS.has(String(row.documentId)))
        : cmsRows
      const localKeys = local.map(identity).filter(Boolean).map((id) => `${locale}:${id}`)
      const remoteKeys = remote.map(identity).filter(Boolean).map((id) => `${locale}:${id}`)
      const localSet = new Set(localKeys)
      const remoteSet = new Set(remoteKeys)
      const missing = [...remoteSet].filter((key) => !localSet.has(key))
      const stale = [...localSet].filter((key) => !remoteSet.has(key))
      const duplicateLocal = localKeys.length !== localSet.size
      const ok =
        local.length === remote.length &&
        missing.length === 0 &&
        stale.length === 0 &&
        !duplicateLocal

      if (!ok) failed = true
      console.log(
        `  ${locale}  local=${local.length}  cms=${remote.length}  ${ok ? 'OK' : 'MISMATCH'}`,
      )
      if (missing.length) {
        console.log(`    missing in JSON: ${missing.slice(0, 10).join(', ')}`)
      }
      if (stale.length) {
        console.log(`    stale in JSON: ${stale.slice(0, 10).join(', ')}`)
      }
      if (duplicateLocal) {
        console.log('    duplicate document identities in JSON')
      }

      if (spec.collection === 'news-posts' && locale === 'en' && remote.length === 0 && !ALLOW_EMPTY_NEWS) {
        failed = true
        console.log('    BLOCKED: English News is empty. Set ALLOW_EMPTY_NEWS=true only when this is intentional.')
      }
    }

    if (spec.check) {
      const checked = spec.check(localRows)
      const blocking = Array.isArray(checked) ? checked : checked.blocking
      const gaps = Array.isArray(checked) ? [] : checked.gaps
      if (blocking.length) {
        failed = true
        console.log(`  BLOCKING content issues: ${blocking.length}`)
        for (const item of blocking.slice(0, 20)) {
          console.log(`    ${item.locale}  ${item.slug}  -> ${item.problems.join(', ')}`)
        }
        if (blocking.length > 20) console.log(`    ... ${blocking.length - 20} more`)
      } else {
        console.log('  blocking content issues: none')
      }
      if (gaps.length) {
        console.log(`  content gaps (translated row has no blocks; English fallback used): ${gaps.length}`)
        for (const item of gaps.slice(0, 8)) {
          console.log(`    ${item.locale}  ${item.slug}`)
        }
        if (gaps.length > 8) console.log(`    ... ${gaps.length - 8} more`)
      }
    }

    console.log('')
  }

  if (failed) {
    console.log('SYNC CHECK FAILED — production deployment was not started')
    process.exit(1)
  }
  console.log('SYNC CHECK PASSED')
}

main().catch((error) => {
  console.error('VERIFY FAILED:', error.message)
  process.exit(1)
})
