// Remove stale draft rows left behind by the locale migration.
// The published rows for de/es/fr already carry the correct category; these drafts are
// pre-backfill copies that would otherwise show up as "Draft" in the Content Manager.
//
// Usage: node scripts/prune-stale-drafts.mjs [STRAPI_TOKEN]
const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a read/write API token as argv[2]'); process.exit(1) }

const LOCALES = ['de', 'es', 'fr']

async function strapi(path, method) {
  const r = await fetch(`${STRAPI}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}` },
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Strapi ${r.status} ${method} ${path}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

async function main() {
  let deleted = 0
  for (const locale of LOCALES) {
    // status=draft lists only draft entries
    const r = await strapi(`/api/products?locale=${locale}&status=draft&pagination[pageSize]=100&fields[0]=slug&fields[1]=category`, 'GET')
    for (const doc of r.data || []) {
      await strapi(`/api/products/${doc.documentId}?locale=${locale}`, 'DELETE')
      console.log(`  deleted draft ${locale} ${doc.slug} (${doc.category})`)
      deleted++
    }
  }
  console.log(`Done: ${deleted} stale drafts deleted`)
}

main().catch((e) => { console.error(e); process.exit(1) })