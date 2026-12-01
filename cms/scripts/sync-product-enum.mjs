// Sync the cached content-type schema enum for api::product.product with src/api/product/.../schema.json.
// Strapi keeps a copy in strapi_core_store_settings (key: strapi_content_types_schema) and validates
// against it, so editing schema.json alone is not enough on an existing database.
//
// Usage: node scripts/sync-product-enum.mjs
import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const CMS = path.resolve(import.meta.dirname, '..')
const SCHEMA_FILE = path.join(CMS, 'src/api/product/content-types/product/schema.json')
const KEY = 'strapi_content_types_schema'
const UID = 'api::product.product'

const fileSchema = JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8'))
const fileEnum = fileSchema.attributes.category.enum

const client = new pg.Client({
  connectionString: 'postgresql://postgres@127.0.0.1:55432/partdro_cms',
})
await client.connect()

const { rows } = await client.query('select value from strapi_core_store_settings where key = $1', [KEY])
if (!rows.length) { console.error('store key not found'); process.exit(1) }

const store = JSON.parse(rows[0].value)
const current = store[UID]?.attributes?.category?.enum
console.log('file enum :', fileEnum.join(', '))
console.log('store enum:', (current || []).join(', '))

if (!current) { console.error('product schema missing from store'); process.exit(1) }

const same = current.length === fileEnum.length && current.every((v, i) => v === fileEnum[i])
if (same) { console.log('already in sync'); process.exit(0) }

store[UID].attributes.category.enum = fileEnum
await client.query('update strapi_core_store_settings set value = $1 where key = $2', [
  JSON.stringify(store),
  KEY,
])
console.log('store enum updated ->', fileEnum.join(', '))
await client.end()