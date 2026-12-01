// Migrate published legacy Supabase products -> Strapi cms_products (en first).
// Idempotent: updates by slug if it already exists.
// Usage: node scripts/migrate-products.mjs <STRAPI_TOKEN>
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1337'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a full-access token as argv[2]'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'

const CAT = { agricultural: 'agriculture', cargo: 'delivery-logistics', cleaning: 'other', EVTOL: 'other' }
const code = (slug) => 'PD-' + slug.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase()

async function supa(path) {
  // Use curl (honors the environment proxy); Node fetch does not reach external hosts here.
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
  return r.status === 204 ? null : JSON.parse(text)
}

function buildSections(p) {
  const sections = []
  const specs = p.specs && typeof p.specs === 'object' ? Object.entries(p.specs) : []
  if (specs.length) {
    sections.push({ __component: 'sections.specifications', title: 'Specifications', rows: specs.map(([label, value]) => ({ label, value: String(value) })) })
  }
  if (Array.isArray(p.features) && p.features.length) {
    sections.push({ __component: 'sections.feature-block', title: 'Key Features', items: p.features.map((f) => ({ title: f.title, description: f.description })) })
  }
  return sections
}

async function main() {
  const rows = await supa('products?select=slug,category,specs,features,product_langs(lang,name,description,short_desc)&published=eq.true&order=sort_order.asc')
  console.log(`Found ${rows.length} published products`)
  let ok = 0
  for (const p of rows) {
    const en = (p.product_langs || []).find((l) => l.lang === 'en') || {}
    const payload = {
      name: en.name || p.slug,
      slug: p.slug,
      code: code(p.slug),
      category: CAT[p.category] || 'other',
      tagline: en.short_desc || '',
      subtitle: en.description || '',
      sections: buildSections(p),
    }
    // find existing by slug
    let existing = null
    try {
      const found = await strapi(`/api/products?filters[slug][$eq]=${encodeURIComponent(p.slug)}&status=draft`, 'GET')
      existing = found.data?.[0] || null
    } catch {}
    try {
      if (existing) {
        await strapi(`/api/products/${existing.documentId}?status=published`, 'PUT', { data: payload })
        console.log(`  PUT  ${p.slug}`)
      } else {
        await strapi(`/api/products?status=published`, 'POST', { data: payload })
        console.log(`  POST ${p.slug}`)
      }
      ok++
    } catch (e) {
      console.error(`  FAIL ${p.slug}: ${e.message}`)
    }
  }
  console.log(`Done: ${ok}/${rows.length} migrated`)
}
main().catch((e) => { console.error(e); process.exit(1) })