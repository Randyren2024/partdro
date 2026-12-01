// Remove the duplicate draft rows created by publish-all-products.mjs.
// Each document should have exactly one published row; drafts left over from the locale
// migration are duplicates of that published row (same document_id + locale).
//
// Usage: node scripts/prune-duplicate-drafts.mjs [STRAPI_TOKEN]
const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a read/write API token as argv[2]'); process.exit(1) }

const LOCALES = ['en', 'de', 'es', 'fr']

async function strapi(path, method) {
  const r = await fetch(`${STRAPI}${path}`, { method, headers: { Authorization: `Bearer ${TOKEN}` } })
  const text = await r.text()
  if (!r.ok) throw new Error(`Strapi ${r.status} ${method} ${path}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

async function main() {
  let deleted = 0
  for (const locale of LOCALES) {
    const pub = await strapi(`/api/products?locale=${locale}&status=published&pagination[pageSize]=100&fields[0]=slug`, 'GET')
    const publishedSlugs = new Set((pub.data || []).map((d) => d.slug))

    const draft = await strapi(`/api/products?locale=${locale}&status=draft&pagination[pageSize]=100&fields[0]=slug`, 'GET')
    for (const d of draft.data || []) {
      if (!publishedSlugs.has(d.slug)) {
        console.log(`  keep ${locale} ${d.slug}: no published counterpart`)
        continue
      }
      await strapi(`/api/products/${d.documentId}?locale=${locale}`, 'DELETE')
      console.log(`  deleted duplicate draft ${locale} ${d.slug}`)
      deleted++
    }
  }
  console.log(`Done: ${deleted} duplicate drafts deleted`)
}

main().catch((e) => { console.error(e); process.exit(1) })