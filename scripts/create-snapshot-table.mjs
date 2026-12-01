// Create the additive snapshot table the BFF uses when Strapi is unreachable.
// The table lives in the shared Supabase project (same one the legacy site uses);
// it is additive and touches no Strapi (cms_*) or legacy table.
//
// Connection comes from cms/.env.supabase.bak (DATABASE_URL), falling back to
// the local CMS Postgres when that file is absent.
//
// Usage: node scripts/create-snapshot-table.mjs
import { createRequire } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const require = createRequire(resolve(root, 'cms/package.json'))
const { Client } = require('pg')

function readEnv(file) {
  if (!existsSync(file)) return ''
  return readFileSync(file, 'utf8')
}

const supaEnv = readEnv(resolve(root, 'cms/.env.supabase.bak'))
const localEnv = readEnv(resolve(root, 'cms/.env'))
const dbUrl =
  supaEnv.match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim() ||
  localEnv.match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim()
if (!dbUrl) throw new Error('DATABASE_URL not found in cms/.env.supabase.bak or cms/.env')

const client = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } })
await client.connect()
await client.query(`
  create table if not exists web_snapshot (
    key text primary key,
    payload jsonb not null,
    updated_at timestamptz not null default now()
  );
`)
const res = await client.query(
  `select column_name, data_type from information_schema.columns
   where table_schema='public' and table_name='web_snapshot'
   order by ordinal_position;`,
)
console.log('web_snapshot columns:', res.rows)
await client.end()