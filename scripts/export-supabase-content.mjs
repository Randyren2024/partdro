/**
 * Export published content from Supabase into JSON snapshots for the Nuxt build.
 * Supabase is now the content source of truth; the deployed storefront reads
 * these files only, same as before (previously they came from Strapi).
 *
 * Env: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (service role, server-side only).
 *
 * Usage: node scripts/export-supabase-content.mjs
 */
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
}

const sb = createClient(url, key)
const out = path.resolve(process.cwd(), 'content')
fs.mkdirSync(out, { recursive: true })

async function exportTable(table, file) {
  const { data, error } = await sb
    .from(table)
    .select('*')
    .eq('status', 'published')
    .order('slug, locale')
  if (error) throw error
  const rows = (data ?? []).map((row) => ({
    ...row.data,
    __locale: row.locale,
    updatedAt: row.updated_at,
  }))
  fs.writeFileSync(path.join(out, file), JSON.stringify(rows, null, 2))
  console.log(`${file}: ${rows.length} rows`)
}

await exportTable('content_products', 'products.json')
await exportTable('content_news', 'news.json')
await exportTable('content_landing_pages', 'landing-pages.json')
console.log(`done -> ${path.relative(process.cwd(), out)}/`)
