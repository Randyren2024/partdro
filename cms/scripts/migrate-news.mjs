// Migrate legacy Supabase posts + post_langs -> Strapi cms_news_posts.
// Covers en (97) plus de/es/fr (5 each), the cover image, and the category string.
//
// Media: image_url is either a Supabase Storage absolute URL (downloaded and re-uploaded)
// or a site-root path under public/ (read from disk). Uploads go through the admin JWT.
//
// Usage: node scripts/migrate-news.mjs <ADMIN_EMAIL> <ADMIN_PASSWORD> [API_TOKEN]
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'

const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const REPO = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(REPO, 'public')
const EMAIL = process.argv[2] || process.env.STRAPI_ADMIN_EMAIL
const PASSWORD = process.argv[3] || process.env.STRAPI_ADMIN_PASSWORD
const API = process.argv[4] || process.env.STRAPI_TOKEN || '1b7fd7e49a1be87e129c899e39aac73106e5ae843d3caa354e90b3dd22755f3415f0d246f10e3472c4309a7eff6b5bec'
if (!EMAIL || !PASSWORD) { console.error('Usage: node scripts/migrate-news.mjs <email> <password> [apiToken]'); process.exit(1) }

const SUPA = 'https://npxpxlosubxgkgsbyfnv.supabase.co'
const SVC = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5weHB4bG9zdWJ4Z2tnc2J5Zm52Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NDQ2MTI3OCwiZXhwIjoyMTEwMDM3Mjc4fQ.sc4W9rnnCTYxPwyqHNqqPl49Q2vA5t9YejEDcy8Lxvk'
const LOCALES = ['de', 'es', 'fr']
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'news-media-'))

let JWT = ''

function supa(path) {
  const out = execFileSync('curl.exe', ['-s', `${SUPA}/rest/v1/${path}`, '-H', `apikey: ${SVC}`, '-H', `Authorization: Bearer ${SVC}`], { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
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

/** Return a local readable path for an image_url, downloading remote ones once. */
function resolveImage(url) {
  if (/^https?:\/\//i.test(url)) {
    const safe = url.split('/').pop().replace(/%20/g, '_').replace(/[^a-zA-Z0-9._-]/g, '_')
    const dest = path.join(TMP, safe)
    if (!fs.existsSync(dest)) {
      execFileSync('curl.exe', ['-s', '-L', '-o', dest, url], { maxBuffer: 64 * 1024 * 1024 })
    }
    return fs.existsSync(dest) && fs.statSync(dest).size > 0 ? dest : null
  }
  const p = path.join(PUBLIC, url.replace(/^\/+/, '').split('?')[0])
  return fs.existsSync(p) ? p : null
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

  const rows = supa('posts?select=id,slug,category,image_url,published_at&published=eq.true&order=published_at.desc')
  const langs = supa('post_langs?select=post_id,lang,title,summary,content')
  const byPost = new Map()
  for (const l of langs) {
    if (!byPost.has(l.post_id)) byPost.set(l.post_id, [])
    byPost.get(l.post_id).push(l)
  }
  console.log(`Supabase: ${rows.length} posts, ${langs.length} translations`)

  // Clear existing news documents so re-runs are clean.
  for (const locale of ['en', ...LOCALES]) {
    const ex = await api(`/api/news-posts?locale=${locale}&status=published&pagination[pageSize]=100&fields[0]=documentId`, 'GET').catch(() => ({ data: [] }))
    for (const d of ex.data || []) {
      await api(`/api/news-posts/${d.documentId}?locale=${locale}`, 'DELETE').catch(() => {})
    }
  }

  let ok = 0, noCover = 0
  for (const p of rows) {
    const tr = byPost.get(p.id) || []
    const en = tr.find((t) => t.lang === 'en')
    if (!en) { console.error(`  SKIP ${p.slug}: no en translation`); continue }

    let cover = null
    if (p.image_url) {
      const abs = resolveImage(p.image_url)
      if (abs) {
        try {
          cover = await upload(abs)
        } catch (e) {
          console.error(`  COVER-FAIL ${p.slug}: ${e.message}`)
          noCover++
        }
      } else {
        console.error(`  COVER-MISS ${p.slug}: ${p.image_url}`)
        noCover++
      }
    }

    const created = await api('/api/news-posts?status=published', 'POST', {
      data: {
        title: en.title,
        slug: p.slug,
        summary: en.summary || '',
        content: en.content || '',
        category: p.category || '',
        ...(cover ? { cover: cover.id } : {}),
      },
    })
    const docId = created.data.documentId

    for (const locale of LOCALES) {
      const t = tr.find((x) => x.lang === locale)
      if (!t) continue
      await api(`/api/news-posts/${docId}?locale=${locale}&status=published`, 'PUT', {
        data: {
          title: t.title,
          slug: p.slug,
          summary: t.summary || '',
          content: t.content || '',
          category: p.category || '',
          ...(cover ? { cover: cover.id } : {}),
        },
      })
    }
    ok++
    if (ok % 10 === 0) console.log(`  ... ${ok}/${rows.length}`)
  }
  console.log(`Done: ${ok}/${rows.length} news posts migrated, ${noCover} without cover`)
}

main().catch((e) => { console.error(e); process.exit(1) })