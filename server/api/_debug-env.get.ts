// GET /api/_debug-env — temporary: dump every env-ish surface so we can see where
// the Supabase secrets actually live on Cloudflare Pages. Delete after fixing.
export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const cfEnv = event.context?.cloudflare?.env || {}
  const mask = (v) => (typeof v === 'string' && v ? `<set:${v.length}>` : v ?? null)
  const procKeys = Object.keys(process.env).filter((k) => /SUPABASE|NUXT/i.test(k))
  const procView = {}
  for (const k of procKeys) procView[k] = mask(process.env[k])
  return {
    processEnv: procView,
    cfEnvKeys: Object.keys(cfEnv),
    cfEnvView: Object.fromEntries(Object.keys(cfEnv).map((k) => [k, mask(cfEnv[k])])),
    configSupabase: {
      supabaseUrl: mask(config.supabaseUrl),
      supabaseSecretKey: mask(config.supabaseSecretKey),
      supabaseServiceKey: mask(config.supabaseServiceKey),
      supabaseServiceRoleKey: mask(config.supabaseServiceRoleKey),
      publicUrl: mask(config.public?.supabaseUrl),
    },
  }
})