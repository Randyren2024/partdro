// Remove landing-page documents that carry no sections (site-frame namespaces such
// as `hero` that only hold a stray title, not a real page).
//
// Usage: node scripts/prune-empty-landing-pages.mjs [STRAPI_TOKEN]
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
    const r = await strapi(`/api/landing-pages?locale=${locale}&status=published&pagination[pageSize]=100&fields[0]=documentId&fields[1]=slug&populate[sections][populate]=*`, 'GET')
    for (const doc of r.data || []) {
      if ((doc.sections || []).length > 0) continue
      await strapi(`/api/landing-pages/${doc.documentId}?locale=${locale}`, 'DELETE')
      console.log(`  deleted empty ${locale} ${doc.slug}`)
      deleted++
    }
  }
  console.log(`Done: ${deleted} empty landing pages deleted`)
}

main().catch((e) => { console.error(e); process.exit(1) })