// Full rebuild of cms_products from Supabase: en entries, then de/es/fr localizations,
// categories and media. Idempotent - safe to re-run.
//
// Order matters:
//   1. POST /api/products?status=published            -> creates the en entry, published
//   2. PUT  /api/products/:id?locale=xx&status=published -> creates/updates that locale, published
//   3. PUT  ... with category + heroImage + sections   -> same call, no extra round trip
//
// Media is uploaded once per unique local path and reused across locales.
//
// Usage: node scripts/rebuild-products.mjs <ADMIN_EMAIL> <ADMIN_PASSWORD> [API_TOKEN]
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const REPO = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(REPO, 'public')
const EMAIL = process.argv[2] || process.env.STRAPI_ADMIN_EMAIL
const PASSWORD = process.argv[3] || process.env.STRAPI_ADMIN_PASSWORD
const API = process.argv[4] || process.env.STRAPI_TOKEN || '1b7fd7e49a1be87e129c899e39aac73106e5ae843d3caa354e90b3dd22755f3415f0d246f10e3472c4309a7eff6b5bec'
if (!EMAIL || !PASSWORD) { console.error('Usage: node scripts/rebuild-products.mjs <email> <password> [apiToken]'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'

const CAT = { agricultural: 'agriculture', cargo: 'delivery-logistics', cleaning: 'cleaning', EVTOL: 'evtol' }
const LOCALES = ['de', 'es', 'fr']
const code = (slug) => 'PD-' + slug.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase()

let JWT = ''
const dz = (component, attrs) => ({ __component: component, ...attrs })

function supa(path) {
  const out = execFileSync('curl.exe', ['-s', `${SUPA}/rest/v1/${path}`, '-H', `apikey: ${SVC}`, '-H', `Authorization: Bearer ${SVC}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return JSON.parse(out)
}

async function api(path, method, body) {
  const r = await fetch(`${STRAPI}${path}`, {
    method,
    headers: { Authorization: `Bearer ${API}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`${r.status} ${method} ${path}: ${text.slice(0, 400)}`)
  return text ? JSON.parse(text) : null
}

/** Legacy image paths are site-root relative; some only exist inside a landing/ bundle. */
function resolveLocal(urlPath) {
  const clean = urlPath.replace(/^\/+/, '').split('?')[0]
  for (const c of [
    path.join(PUBLIC, clean),
    path.join(REPO, 'landing', clean),
    path.join(REPO, 'landing', 'vf50p', 'public', clean.replace(/^products\/[^/]+\/images\//, 'images/')),
    path.join(REPO, 'landing', 'vf50p', 'public', clean),
  ]) if (fs.existsSync(c)) return c
  return null
}

const uploadCache = new Map()
async function upload(absPath) {
  if (uploadCache.has(absPath)) return uploadCache.get(absPath)
  const buf = fs.readFileSync(absPath)
  const name = path.basename(absPath)
  const mime = name.endsWith('.png') ? 'image/png'
    : name.endsWith('.webp') ? 'image/webp'
      : /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'application/octet-stream'
  const fd = new FormData()
  fd.append('files', new Blob([buf], { type: mime }), name)
  const r = await fetch(`${STRAPI}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${JWT}` }, body: fd })
  const text = await r.text()
  if (!r.ok) throw new Error(`upload ${r.status}: ${text.slice(0, 300)}`)
  const f = JSON.parse(text)[0]
  uploadCache.set(absPath, f)
  return f
}

function buildSections(p, mediaByPath) {
  const sections = []
  const specs = p.specs && typeof p.specs === 'object' ? Object.entries(p.specs) : []
  if (specs.length) {
    sections.push(dz('sections.specifications', {
      title: 'Specifications',
      rows: specs.map(([label, value]) => ({ label, value: String(value) })),
    }))
  }
  if (Array.isArray(p.features) && p.features.length) {
    sections.push(dz('sections.feature-block', {
      title: 'Key Features',
      items: p.features.map((f) => ({ title: f.title, description: f.description })),
    }))
  }
  for (const g of (p.gallery || []).filter(Boolean)) {
    if (g === p.image_url) continue
    const f = mediaByPath.get(g)
    if (!f) continue
    sections.push(dz('sections.showcase', { title: '', media: f.id, caption: path.basename(g) }))
  }
  return sections
}

async function main() {
  const lr = await fetch(`${STRAPI}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  const lj = await lr.json()
  if (!lj.data?.token) throw new Error('admin login failed')
  JWT = lj.data.token
  console.log('admin login ok')

  const rows = supa('products?select=slug,category,specs,features,image_url,gallery,product_langs(lang,name,description,short_desc)&published=eq.true&order=sort_order.asc')
  console.log(`Supabase published products: ${rows.length}`)

  // Remove existing product documents (DELETE removes the whole document, all locales).
  for (const locale of ['en', ...LOCALES]) {
    const ex = await api(`/api/products?locale=${locale}&status=published&pagination[pageSize]=100&fields[0]=documentId`, 'GET')
    for (const d of ex.data || []) {
      await api(`/api/products/${d.documentId}?locale=${locale}`, 'DELETE')
      console.log(`  cleared ${locale} ${d.documentId}`)
    }
  }

  let ok = 0
  for (const p of rows) {
    // Upload media once per product, reuse for every locale.
    const mediaByPath = new Map()
    for (const g of [p.image_url, ...(p.gallery || [])].filter(Boolean)) {
      if (mediaByPath.has(g)) continue
      const abs = resolveLocal(g)
      if (!abs) { console.error(`  MEDIA-MISS ${p.slug}: ${g}`); continue }
      mediaByPath.set(g, await upload(abs))
    }

    const hero = p.image_url ? mediaByPath.get(p.image_url) : null
    const sections = buildSections(p, mediaByPath)
    const category = CAT[p.category] || 'other'

    const en = (p.product_langs || []).find((l) => l.lang === 'en') || {}
    const created = await api('/api/products?status=published', 'POST', {
      data: {
        slug: p.slug,
        code: code(p.slug),
        name: en.name || p.slug,
        tagline: en.short_desc || '',
        subtitle: en.description || '',
        category,
        ...(hero ? { heroImage: hero.id } : {}),
        ...(sections.length ? { sections } : {}),
      },
    })
    const docId = created.data.documentId
    console.log(`  en ${p.slug} [${category}] hero=${hero ? 'Y' : 'N'} sections=${sections.length}`)

    for (const locale of LOCALES) {
      const t = (p.product_langs || []).find((l) => l.lang === locale)
      if (!t || !t.name) continue
      // sections / heroImage are i18n-localized, so each locale row needs its own copy —
      // Strapi does not fall back to the default locale for localized fields.
      await api(`/api/products/${docId}?locale=${locale}&status=published`, 'PUT', {
        data: {
          slug: p.slug,
          name: t.name,
          tagline: t.short_desc || '',
          subtitle: t.description || '',
          ...(hero ? { heroImage: hero.id } : {}),
          ...(sections.length ? { sections } : {}),
        },
      })
    }
    ok++
  }
  console.log(`Done: ${ok}/${rows.length} products rebuilt (en + localizations + media)`)
}

main().catch((e) => { console.error(e); process.exit(1) })