// Publish every draft product row (localizations created by the locale migration land as drafts).
// Usage: node scripts/publish-all-products.mjs [STRAPI_TOKEN]
const STRAPI = process.env.STRAPI_URL || 'http://localhost:1338'
const TOKEN = process.argv[2] || process.env.STRAPI_TOKEN
if (!TOKEN) { console.error('Pass a read/write API token as argv[2]'); process.exit(1) }

const LOCALES = ['en', 'de', 'es', 'fr']

async function strapi(path, method, body) {
  const r = await fetch(`${STRAPI}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Strapi ${r.status} ${method} ${path}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

async function main() {
  let published = 0
  for (const locale of LOCALES) {
    const r = await strapi(`/api/products?locale=${locale}&status=draft&pagination[pageSize]=100&fields[0]=slug`, 'GET')
    const drafts = r.data || []
    console.log(`${locale}: ${drafts.length} drafts`)
    for (const d of drafts) {
      await strapi(`/api/products/${d.documentId}?locale=${locale}`, 'PUT', { data: { publishedAt: new Date().toISOString() } })
      published++
    }
  }
  console.log(`Done: ${published} published`)
}

main().catch((e) => { console.error(e); process.exit(1) })