# Partdro CMS (Strapi 5)

Strapi 5 CMS for the legacy_partdro / DroneWorld site. Owns product, news and
inquiry content; stores media in Supabase Storage; uses the **same Supabase
project** as the site (`npxpxlosubxgkgsbyfnv`) but with **`cms_`-prefixed
tables** so it never touches the legacy `products` / `product_langs` /
`landing_content` tables.

- i18n: `en` (default) + `de` / `es` / `fr`, localized fields.
- SEO: `@strapi-community/plugin-seo` (`shared.seo` component on Product/News).
- Media: Supabase Storage bucket `product-media` (public) via the local
  `strapi-provider-upload-supabase` provider.

## Local development

```powershell
# 1. Fill cms/.env (see .env.example). The one value you must supply is the
#    Supabase DB password in DATABASE_URL (Project Settings → Database).
npm install
npm run develop      # http://localhost:1337  (admin at /admin)
```

`DATABASE_CLIENT=postgres` is required — the default is sqlite and would
silently write to `.tmp/data.db`.

## Production (Contabo Ubuntu, Docker)

DNS first: point `cms.droneworld.tech` at the server IP.

```bash
cp .env.example .env      # fill secrets + DATABASE_URL + Supabase keys
docker compose up -d --build
docker compose logs -f strapi
```

Caddy terminates HTTPS automatically. The Nuxt site then reads the CMS through
its BFF using `NUXT_PUBLIC_STRAPI_URL=https://cms.droneworld.tech` and a
server-only `NUXT_STRAPI_TOKEN`.

## Notes

- Build is memory-heavy; on the VPS add swap if the admin build is OOM-killed.
- Media is in Supabase Storage, not the container — no uploads volume needed.
- The legacy site keeps working throughout; Strapi only adds `cms_*` tables.