// Migrate legacy landing_content (namespace + lang + jsonb) -> Strapi cms_landing_pages.
//
// Legacy shape per row:
//   { "<block>": {...}, ..., "__layout": [{id, visible}], "__images": {"<ns>.<block>.img": "file.png"}, "__videos": {...} }
//
// Target shape: one landing-page document per namespace, localized across locales, with
// `layoutOrder` holding __layout and `sections` (dynamiczone) holding the typed blocks.
// Images referenced by __images are uploaded and attached to the matching block/item.
//
// Usage: node scripts/migrate-landing-pages.mjs <ADMIN_EMAIL> <ADMIN_PASSWORD> [API_TOKEN]
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const REPO = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(REPO, 'public')
const EMAIL = process.argv[2] || process.env.STRAPI_ADMIN_EMAIL
const PASSWORD = process.argv[3] || process.env.STRAPI_ADMIN_PASSWORD
const API = process.argv[4] || process.env.STRAPI_TOKEN || '1b7fd7e49a1be87e129c899e39aac73106e5ae843d3caa354e90b3dd22755f3415f0d246f10e3472c4309a7eff6b5bec'
if (!EMAIL || !PASSWORD) { console.error('Usage: node scripts/migrate-landing-pages.mjs <email> <password> [apiToken]'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'
const LOCALES = ['en', 'de', 'es', 'fr']

// Legacy block name -> dynamiczone component. Blocks absent here are layout-only
// (video is stored separately in __videos) and are skipped.
const BLOCK_MAP = {
  hero: 'landing.hero',
  strip: 'landing.strip',
  why: 'landing.card-grid',
  safety: 'landing.card-grid',
  designed: 'landing.card-grid',
  intelligence: 'landing.card-grid',
  multiangle: 'landing.card-grid',
  specs: 'landing.spec-list',
  output: 'landing.output',
  compare: 'landing.compare',
  spray: 'landing.spray',
  cta: 'landing.cta',
  scenarios: 'landing.scenario-list',
}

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

/** __images keys look like "<namespace>.<block>.img" or "<ns>.<block>.<n>.img". */
function imageKeyParts(key, ns) {
  const rest = key.startsWith(`${ns}.`) ? key.slice(ns.length + 1) : key
  return rest.split('.')
}

function findImage(images, ns, block, index) {
  if (!images) return null
  const candidates = index == null
    ? [`${ns}.${block}.img`]
    : [`${ns}.${block}.${index}.img`, `${ns}.${block}.img`]
  for (const c of candidates) if (images[c]) return images[c]
  return null
}

const uploadCache = new Map()
async function upload(absPath) {
  if (uploadCache.has(absPath)) return uploadCache.get(absPath)
  try {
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
  } catch (e) {
    console.error(`  IMG-FAIL ${path.basename(absPath)}: ${e.message}`)
    return null
  }
}

/** Resolve a legacy image file name against public/images/<ns>/ then public/. */
function resolveImage(ns, file) {
  if (!file) return null
  for (const p of [path.join(PUBLIC, 'images', ns, file), path.join(PUBLIC, file)]) {
    if (fs.existsSync(p)) return p
  }
  return null
}

/** Convert a legacy object-of-objects ({"0": {...}, "1": {...}}) into an array. */
function toArray(v) {
  if (Array.isArray(v)) return v
  if (v && typeof v === 'object') {
    return Object.keys(v).sort((a, b) => Number(a) - Number(b)).map((k) => v[k])
  }
  return []
}

async function buildSections(ns, content) {
  const sections = []
  const images = content.__images || {}

  for (const [block, component] of Object.entries(BLOCK_MAP)) {
    const raw = content[block]
    if (raw === undefined || raw === null) continue
    const img = findImage(images, ns, block, null)
    const abs = resolveImage(ns, img)
    const media = abs ? await upload(abs) : null

    switch (component) {
      case 'landing.hero': {
        sections.push(dz(component, {
          kicker: raw.kicker ?? '',
          title1: raw.title1 ?? '',
          title2: raw.title2 ?? '',
          lead: raw.lead ?? '',
          badgeTitle: raw.badgeTitle ?? '',
          badgeText: raw.badgeText ?? '',
          ctaPrimary: raw.ctaPrimary ?? '',
          ctaSecondary: raw.ctaSecondary ?? '',
          stats: toArray(raw.stats).map((s) => ({ label: s.label ?? '', value: s.value ?? '' })),
          ...(media ? { image: media.id } : {}),
        }))
        break
      }
      case 'landing.strip': {
        sections.push(dz(component, {
          items: toArray(raw).map((s) => ({ label: s.label ?? '', value: s.value ?? '' })),
        }))
        break
      }
      case 'landing.card-grid': {
        const cards = []
        const list = toArray(raw.cards)
        for (let i = 0; i < list.length; i++) {
          const c = list[i]
          const cAbs = resolveImage(ns, findImage(images, ns, block, i))
          const cMedia = cAbs ? await upload(cAbs) : null
          cards.push({ title: c.title ?? '', desc: c.desc ?? '', ...(cMedia ? { image: cMedia.id } : {}) })
        }
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          lead: raw.lead ?? '',
          cards,
          ...(media ? { image: media.id } : {}),
        }))
        break
      }
      case 'landing.spec-list': {
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          lead: raw.lead ?? '',
          rows: toArray(raw.items).map((r) => ({ label: r.label ?? '', value: r.value ?? '' })),
        }))
        break
      }
      case 'landing.output': {
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          bigNumber: raw.bigNumber ?? '',
          unitTitle: raw.unitTitle ?? '',
          note: raw.note ?? '',
          rows: toArray(raw.rows).map((r) => ({ label: r.label ?? '', value: r.value ?? '' })),
        }))
        break
      }
      case 'landing.compare': {
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          colLeft: raw.colD15r ?? '',
          colRight: raw.colManual ?? '',
          rows: toArray(raw.rows).map((r) => ({ label: r.label ?? '', left: r.d15r ?? '', right: r.manual ?? '' })),
        }))
        break
      }
      case 'landing.spray': {
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          lead: raw.lead ?? '',
          nozzles: toArray(raw.nozzles).map((n) => ({ label: n.label ?? '', value: n.value ?? '', desc: n.desc ?? '' })),
        }))
        break
      }
      case 'landing.cta': {
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          text: raw.text ?? '',
          visit: raw.visit ?? '',
        }))
        break
      }
      case 'landing.scenario-list': {
        const items = []
        const list = toArray(raw)
        for (let i = 0; i < list.length; i++) {
          const s = list[i]
          const sAbs = resolveImage(ns, findImage(images, ns, block, i))
          const sMedia = sAbs ? await upload(sAbs) : null
          items.push({ title: s.title ?? '', desc: s.desc ?? '', ...(sMedia ? { image: sMedia.id } : {}) })
        }
        sections.push(dz(component, {
          eyebrow: raw.eyebrow ?? '',
          title: raw.title ?? '',
          lead: raw.lead ?? '',
          items,
        }))
        break
      }
    }
  }

  // video block lives in __videos as "<ns>.video.url"
  const videoUrl = content.__videos?.[`${ns}.video.url`]
  if (videoUrl) {
    sections.push(dz('landing.video', { eyebrow: '', title: '', url: videoUrl }))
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

  const rows = supa('landing_content?select=namespace,lang,content')
  const byNs = new Map()
  for (const r of rows) {
    if (!byNs.has(r.namespace)) byNs.set(r.namespace, [])
    byNs.get(r.namespace).push(r)
  }
  console.log(`Supabase: ${rows.length} landing_content rows across ${byNs.size} namespaces`)

  // Only namespaces that actually carry block content (skip the empty site-frame ones).
  const targets = [...byNs].filter(([, list]) =>
    list.some((r) => Object.keys(r.content || {}).some((k) => !k.startsWith('__'))),
  )
  console.log(`Namespaces with block content: ${targets.map(([ns]) => ns).join(', ')}`)

  for (const [ns, list] of targets) {
    const enRow = list.find((r) => r.lang === 'en') || list[0]

    // Clear previous documents for this slug.
    const ex = await api(`/api/landing-pages?filters[slug][$eq]=${encodeURIComponent(ns)}&status=published&pagination[pageSize]=100&fields[0]=documentId`, 'GET').catch(() => ({ data: [] }))
    for (const d of ex.data || []) {
      await api(`/api/landing-pages/${d.documentId}?locale=en`, 'DELETE').catch(() => {})
    }

    const enSections = await buildSections(ns, enRow.content || {})
    const created = await api('/api/landing-pages?status=published', 'POST', {
      data: {
        slug: ns,
        name: ns,
        layoutOrder: (enRow.content || {}).__layout || [],
        sections: enSections,
      },
    })
    const docId = created.data.documentId
    console.log(`  en ${ns}: ${enSections.length} sections`)

    for (const locale of LOCALES) {
      if (locale === 'en') continue
      const row = list.find((r) => r.lang === locale)
      if (!row) continue
      const sections = await buildSections(ns, row.content || {})
      await api(`/api/landing-pages/${docId}?locale=${locale}&status=published`, 'PUT', {
        data: {
          slug: ns,
          name: ns,
          layoutOrder: (row.content || {}).__layout || [],
          sections,
        },
      })
      console.log(`  ${locale} ${ns}: ${sections.length} sections`)
    }
  }

  console.log(`Done: ${targets.length} landing pages migrated`)
}

main().catch((e) => { console.error(e); process.exit(1) })