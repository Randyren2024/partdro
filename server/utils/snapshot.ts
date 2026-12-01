/**
 * Snapshot store (server-only).
 *
 * Every BFF read tries Strapi first. On success the assembled JSON is written
 * here; when Strapi is empty or unreachable the last snapshot is served instead,
 * so the storefront keeps rendering while the CMS host is down.
 *
 * Table (additive; lives in the shared Supabase project, touches no cms_* or
 * legacy table):
 *   create table if not exists web_snapshot (
 *     key text primary key,
 *     payload jsonb not null,
 *     updated_at timestamptz not null default now()
 *   );
 */
import { getSupabaseServer } from './supabase'

export async function readSnapshot<T = unknown>(key: string): Promise<T | null> {
  try {
    const supabase = getSupabaseServer()
    const { data, error } = await supabase
      .from('web_snapshot')
      .select('payload')
      .eq('key', key)
      .maybeSingle()
    if (error || !data) return null
    return (data.payload as T) ?? null
  } catch {
    return null
  }
}

/**
 * Upsert a snapshot payload. Best-effort: never throws, never blocks a response.
 * A missing table or an unreachable Supabase must not break the page render.
 */
export async function writeSnapshot(key: string, payload: unknown): Promise<void> {
  try {
    const supabase = getSupabaseServer()
    await supabase
      .from('web_snapshot')
      .upsert({ key, payload, updated_at: new Date().toISOString() })
  } catch {
    // Snapshot writes are an optimization; ignore failures.
  }
}