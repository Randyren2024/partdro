// Verify the local content/*.json export matches the CMS exactly.
//
// Checks, per content type and locale:
//   - row count vs Strapi's published total
//   - required fields present (so the storefront never renders a blank card)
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

const STRAPI = (process.argv[2] || process.env.STRAPI_URL || envFile('NUXT_PUBLIC_STRAPI_URL') || 'http://localhost:1338').replace(/\/$/, '')
const TOKEN = process.argv[3] || process.env.STRAPI_TOKEN || envFile('NUXT_STRAPI_TOKEN')
if (!TOKEN) { console.error('No API token'); process.exit(1) }

const LOCALES = ['en', 'de', 'es', 'fr']

async function total(collection, locale) {
  const qs = new URLSearchParams({ locale, status: 'published', 'pagination[pageSize]': '1' })
  const res = await fetch(`${STRAPI}/api/${collection}?${qs}`, { headers: { Authorization: `Bearer ${TOKEN}` } })
  if (!res.ok) throw new Error(`${res.status} ${collection}/${locale}`)
  const json = await res.json()
  return json.meta?.pagination?.total ?? 0
}

function load(name) {
  const file = path.join(CONTENT, name)
  if (!fs.existsSync(file)) return null
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

/** Products that would render a broken/blank card on the storefront. */
function productIssues(rows) {
  const blocking = []
  const gaps = []
  for (const r of rows) {
    const hero = r.heroImage?.url
    const sectionImg = (r.sections || []).some(
      (s) => s.image?.url || s.media?.url || (s.items || []).some((i) => i.image?.url),
    )
    const problems = []
    if (!r.name) problems.push('name')
    if (!r.tagline) problems.push('tagline')
    if (!r.category) problems.push('category')
    if (!(r.seo?.metaTitle)) problems.push('seo.metaTitle')
    if (!hero && !sectionImg) problems.push('no-image')
    if (problems.length) blocking.push({ slug: r.slug, locale: r.__locale, problems })

    // Non-blocking: a translation row with no blocks falls back to English.
    if (r.__locale !== 'en' && !(r.sections || []).length) {
      gaps.push({ slug: r.slug, locale: r.__locale, problems: ['no-sections (falls back to en)'] })
    }
  }
  return { blocking, gaps }
}

async function main() {
  console.log(`Strapi: ${STRAPI}\n`)

  const specs = [
    { file: 'products.json', collection: 'products', check: productIssues },
    { file: 'news.json', collection: 'news-posts', check: null },
    { file: 'landing-pages.json', collection: 'landing-pages', check: null },
  ]

  let failed = false

  for (const spec of specs) {
    const rows = load(spec.file)
    if (!rows) {
      console.log(`MISSING  ${spec.file} (run npm run content:export)`)
      failed = true
      continue
    }
    console.log(`${spec.file}  (${rows.length} rows)`)
    for (const locale of LOCALES) {
      const local = rows.filter((r) => r.__locale === locale).length
      const remote = await total(spec.collection, locale)
      const ok = local === remote
      if (!ok) failed = true
      console.log(`  ${locale}  local=${local}  cms=${remote}  ${ok ? 'OK' : 'MISMATCH'}`)
    }
    if (spec.check) {
      const { blocking, gaps } = spec.check(rows)
      if (blocking.length) {
        failed = true
        console.log(`  BLOCKING (renders blank/broken): ${blocking.length}`)
        for (const i of blocking.slice(0, 20)) {
          console.log(`    ${i.locale}  ${i.slug}  -> ${i.problems.join(', ')}`)
        }
        if (blocking.length > 20) console.log(`    ... ${blocking.length - 20} more`)
      } else {
        console.log('  blocking: none')
      }
      if (gaps.length) {
        console.log(`  content gaps (translated row has no blocks, en fallback used): ${gaps.length}`)
        for (const i of gaps.slice(0, 8)) {
          console.log(`    ${i.locale}  ${i.slug}`)
        }
        if (gaps.length > 8) console.log(`    ... ${gaps.length - 8} more`)
      }
    }
    console.log('')
  }

  if (failed) {
    console.log('SYNC CHECK FAILED')
    process.exit(1)
  }
  console.log('SYNC CHECK PASSED')
}

main().catch((e) => { console.error('VERIFY FAILED:', e.message); process.exit(1) })