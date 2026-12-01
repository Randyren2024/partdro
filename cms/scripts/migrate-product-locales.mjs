// Migrate legacy product translations (de/es/fr) from Supabase product_langs -> Strapi localizations.
// Idempotent: PUT on the document with ?locale=xx creates or updates that localization.
// Usage: node scripts/migrate-product-locales.mjs [STRAPI_TOKEN]
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a full-access token as argv[2]'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'
const LOCALES = ['de', 'es', 'fr']

function supa(path) {
  const out = execFileSync('curl.exe', ['-s', `${SUPA}/rest/v1/${path}`, '-H', `apikey: ${SVC}`, '-H', `Authorization: Bearer ${SVC}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return JSON.parse(out)
}

async function strapi(path, method, body) {
  const r = await fetch(`${STRAPI}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Strapi ${r.status} ${method} ${path}: ${text.slice(0, 400)}`)
  return text ? JSON.parse(text) : null
}

async function main() {
  const rows = supa('products?select=slug,product_langs(lang,name,description,short_desc)&published=eq.true&order=sort_order.asc')
  console.log(`Found ${rows.length} published products`)
  let ok = 0
  let skipped = 0
  for (const p of rows) {
    const found = await strapi(`/api/products?filters[slug][$eq]=${encodeURIComponent(p.slug)}&locale=en&status=published&fields[0]=slug`, 'GET')
    const doc = found.data?.[0]
    if (!doc) {
      console.error(`  MISS ${p.slug}: no published en entry in Strapi`)
      continue
    }
    for (const lang of LOCALES) {
      const t = (p.product_langs || []).find((l) => l.lang === lang)
      if (!t || !t.name) { skipped++; continue }
      try {
        await strapi(`/api/products/${doc.documentId}?locale=${lang}&status=published`, 'PUT', {
          data: {
            slug: p.slug,
            name: t.name,
            tagline: t.short_desc || '',
            subtitle: t.description || '',
          },
        })
        console.log(`  ${lang.toUpperCase()} ${p.slug}`)
        ok++
      } catch (e) {
        console.error(`  FAIL ${lang} ${p.slug}: ${e.message}`)
      }
    }
  }
  console.log(`Done: ${ok} localizations written, ${skipped} missing source translations skipped`)
}

main().catch((e) => { console.error(e); process.exit(1) })
