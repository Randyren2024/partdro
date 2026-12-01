// Backfill product.category from the legacy Supabase taxonomy onto the Strapi enum.
// Legacy values: agricultural | cargo | cleaning | EVTOL
// Strapi enum:   agriculture | delivery-logistics | cleaning | evtol | multi-mission | inspection-mapping | other
// Localized field? No - category is not i18n-localized, so one write per document (en) is enough.
//
// Usage: node scripts/backfill-product-category.mjs [STRAPI_TOKEN]
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a read/write API token as argv[2]'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'

const CAT = {
  agricultural: 'agriculture',
  cargo: 'delivery-logistics',
  cleaning: 'cleaning',
  EVTOL: 'evtol',
}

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
  const rows = supa('products?select=slug,category&published=eq.true&order=sort_order.asc')
  console.log(`Found ${rows.length} published products`)

  let changed = 0, same = 0
  for (const p of rows) {
    const target = CAT[p.category]
    if (!target) { console.error(`  SKIP ${p.slug}: unmapped legacy category "${p.category}"`); continue }

    const found = await strapi(`/api/products?filters[slug][$eq]=${encodeURIComponent(p.slug)}&locale=en&fields[0]=slug&fields[1]=category`, 'GET')
    const doc = found.data?.[0]
    if (!doc) { console.error(`  MISS ${p.slug}: not in Strapi`); continue }

    if (doc.category === target) { console.log(`  =    ${p.slug} (${target})`); same++; continue }

    await strapi(`/api/products/${doc.documentId}?locale=en`, 'PUT', { data: { category: target } })
    console.log(`  ->   ${p.slug}: ${doc.category} -> ${target}`)
    changed++
  }
  console.log(`Done: ${changed} updated, ${same} already correct`)
}

main().catch((e) => { console.error(e); process.exit(1) })