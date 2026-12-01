// Migrate legacy product media (Supabase image_url / gallery) -> Strapi heroImage + sections.showcase.
// Uploads files through the Strapi admin JWT (the Content API token cannot use /upload).
// Idempotent: re-running overwrites heroImage and replaces the showcase section.
//
// Usage: node scripts/migrate-product-media.mjs <ADMIN_EMAIL> <ADMIN_PASSWORD>
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const REPO = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(REPO, 'public')
const EMAIL = process.argv[2] || process.env.STRAPI_ADMIN_EMAIL
const PASSWORD = process.argv[3] || process.env.STRAPI_ADMIN_PASSWORD
if (!EMAIL || !PASSWORD) { console.error('Usage: node scripts/migrate-product-media.mjs <email> <password>'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'

function supa(path) {
  const out = execFileSync('curl.exe', ['-s', `${SUPA}/rest/v1/${path}`, '-H', `apikey: ${SVC}`, '-H', `Authorization: Bearer ${SVC}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return JSON.parse(out)
}

let JWT = ''
// Content API calls use the read-only token; /upload and /admin/* need the admin JWT.
const API_TOKEN = process.env.STRAPI_TOKEN || '1b7fd7e49a1be87e129c899e39aac73106e5ae843d3caa354e90b3dd22755f3415f0d246f10e3472c4309a7eff6b5bec'

async function strapi(path, method, body) {
  const r = await fetch(`${STRAPI}${path}`, {
    method,
    headers: { Authorization: `Bearer ${API_TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Strapi ${r.status} ${method} ${path}: ${text.slice(0, 400)}`)
  return text ? JSON.parse(text) : null
}

/** Legacy image_url values are site-root relative but some point at files that only exist
 *  in a landing/ bundle. Resolve against public/ first, then the known fallbacks. */
function resolveLocal(urlPath) {
  const clean = urlPath.replace(/^\/+/, '').split('?')[0]
  const candidates = [
    path.join(PUBLIC, clean),
    path.join(REPO, 'landing', clean),
    path.join(REPO, 'landing', 'vf50p', 'public', clean.replace(/^products\/[^/]+\/images\//, 'images/')),
    path.join(REPO, 'landing', 'vf50p', 'public', clean),
  ]
  for (const c of candidates) if (fs.existsSync(c)) return c
  return null
}

/** Strapi 5 validates dynamic-zone entries by reading `__component` first, so the key
 *  must be the first one in the serialized object. Rebuild rather than spread. */
function dz(component, attrs) {
  return { __component: component, ...attrs }
}

/** Strip ids so Strapi treats entries as new rather than updating in place. */
function clean(node) {
  if (Array.isArray(node)) return node.map(clean)
  if (node && typeof node === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(node)) {
      if (k === 'id' || k === 'documentId') continue
      out[k] = clean(v)
    }
    return out
  }
  return node
}

async function uploadFile(absPath) {
  const buf = fs.readFileSync(absPath)
  const name = path.basename(absPath)
  const mime = name.endsWith('.png') ? 'image/png'
    : name.endsWith('.webp') ? 'image/webp'
      : name.endsWith('.jpg') || name.endsWith('.jpeg') ? 'image/jpeg'
        : 'application/octet-stream'
  const fd = new FormData()
  fd.append('files', new Blob([buf], { type: mime }), name)
  const r = await fetch(`${STRAPI}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${JWT}` }, body: fd })
  const text = await r.text()
  if (!r.ok) throw new Error(`upload ${r.status}: ${text.slice(0, 300)}`)
  return JSON.parse(text)[0]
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

  const rows = supa('products?select=slug,image_url,gallery&published=eq.true&order=sort_order.asc')
  console.log(`Found ${rows.length} published products`)

  let okHero = 0, okShowcase = 0, missing = 0
  for (const p of rows) {
    // dynamiczone cannot be selected via `fields`; populate it explicitly.
    const found = await strapi(`/api/products?filters[slug][$eq]=${encodeURIComponent(p.slug)}&locale=en&status=published&fields[0]=slug&populate[sections][populate]=*`, 'GET')
    const doc = found.data?.[0]
    if (!doc) { console.error(`  MISS ${p.slug}: no en entry`); continue }

    const data = { slug: p.slug }

    if (p.image_url) {
      const abs = resolveLocal(p.image_url)
      if (!abs) { console.error(`  HERO-MISS ${p.slug}: ${p.image_url}`); missing++ }
      else {
        const f = await uploadFile(abs)
        data.heroImage = f.id
        console.log(`  hero ${p.slug} -> ${path.basename(abs)}`)
        okHero++
      }
    }

    // gallery[0] duplicates image_url in most rows; showcase uses the rest.
    const gallery = (p.gallery || []).filter(Boolean)
    const rest = gallery.filter((g) => g !== p.image_url)
    const showcaseItems = []
    for (const g of rest) {
      const abs = resolveLocal(g)
      if (!abs) { console.error(`  SHOW-MISS ${p.slug}: ${g}`); missing++; continue }
      const f = await uploadFile(abs)
      showcaseItems.push(dz('sections.showcase', { title: '', media: f.id, caption: path.basename(abs) }))
    }

    if (showcaseItems.length) {
      const kept = (doc.sections || [])
        .filter((s) => s.__component !== 'sections.showcase')
        .map((s) => clean(dz(s.__component, s)))
      data.sections = [...kept, ...showcaseItems]
      okShowcase += showcaseItems.length
      console.log(`  showcase ${p.slug} +${showcaseItems.length}`)
    }

    if (Object.keys(data).length > 1) {
      await strapi(`/api/products/${doc.documentId}?locale=en&status=published`, 'PUT', { data })
    }
  }
  console.log(`Done: ${okHero} hero images, ${okShowcase} showcase items, ${missing} unresolved paths`)
}

main().catch((e) => { console.error(e); process.exit(1) })