// Copy the (non-localized) category from each product's en row onto its de/es/fr rows.
// Strapi stores one row per locale, so a field without i18n options still needs per-row writes.
//
// Usage: node scripts/sync-product-category-locales.mjs [STRAPI_TOKEN]
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a read/write API token as argv[2]'); process.exit(1) }

const LOCALES = ['de', 'es', 'fr']

async function strapi(path, method, body) {
  const r = await fetch(`${STRAPI}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Strapi ${r.status} ${method} ${path}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

async function main() {
  const en = await strapi('/api/products?locale=en&status=published&pagination[pageSize]=100&fields[0]=slug&fields[1]=category', 'GET')
  const rows = en.data || []
  console.log(`en products: ${rows.length}`)

  let fixed = 0, ok = 0
  for (const p of rows) {
    for (const locale of LOCALES) {
      const r = await strapi(`/api/products?filters[slug][$eq]=${encodeURIComponent(p.slug)}&locale=${locale}&status=published&fields[0]=documentId&fields[1]=category`, 'GET')
      const doc = r.data?.[0]
      if (!doc) { console.log(`  -    ${locale} ${p.slug}: no row`); continue }
      if (doc.category === p.category) { ok++; continue }
      await strapi(`/api/products/${doc.documentId}?locale=${locale}`, 'PUT', { data: { category: p.category } })
      console.log(`  ->   ${locale} ${p.slug}: ${doc.category} -> ${p.category}`)
      fixed++
    }
  }
  console.log(`Done: ${fixed} fixed, ${ok} already correct`)
}

main().catch((e) => { console.error(e); process.exit(1) })