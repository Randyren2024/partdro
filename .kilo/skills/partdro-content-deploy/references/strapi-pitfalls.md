# Strapi 5 pitfalls (Partdro CMS)

Hard-won notes from getting this instance working. Each entry is a real failure
that cost time, with the fix that resolved it.

## Admin UI spins forever on "Loading content."

**Cause:** two copies of `@strapi/admin` in `node_modules` (5.64.0 hoisted +
5.63.0 nested under `@strapi/strapi` and `@strapi/core`). The admin bundle ends up
with two RTK Query `adminApi` instances, so the Content Manager's
`dispatch(setInitialData)` never lands and `Layout.isLoading` stays true forever.
The browser console shows
`There is a mismatch between slice and middleware for the reducerPath "adminApi"`.

**Fix:** pin the whole `@strapi/*` family in `cms/package.json` `overrides` to one
version, `npm install`, then `npm run build`. Verify only one copy remains:
```powershell
Get-ChildItem cms\node_modules -Recurse -Filter package.json -Depth 6 |
  Where-Object { $_.FullName -match '@strapi\\admin\\package\.json$' } |
  ForEach-Object { (Get-Content $_ | ConvertFrom-Json).version }
```

## Editing `src/**` has no effect with `npm run start`

`start` serves the prebuilt `dist/`. Schema or component edits need
`npm run dev` (watch mode) or a rebuild. `npm run dev` also wipes `dist/` on
startup, so a later `npm run start` requires `npm run build` again.

## Components must live exactly two directories deep

The loader glob is `*/*.*(js|json)` (`@strapi/core/dist/loaders/components.js`).
`src/components/landing/blocks/hero.json` is three levels and is **silently not
registered**. A dynamiczone referencing it then fails at request time with
`Cannot read properties of undefined (reading 'attributes')` from
`getDeepPopulate`, surfacing as HTTP 500.

Correct layout: `src/components/landing/hero.json` → UID `landing.hero`.

## Changing an enum in `schema.json` is not enough

Strapi caches the content-type schema in `strapi_core_store_settings`
(key `strapi_content_types_schema`) and validates writes against that copy. After
editing `schema.json` you must rebuild (`dist/` is what `start` reads) and, on an
existing database, update the cached enum — see `scripts/sync-product-enum.mjs`.

## Dynamiczone entries: `__component` must be the first key

Strapi 5 reads the discriminator in order. Rebuilding an object by spreading an
API response puts `__component` last and the write fails with
`Invalid key __component at sections`. Always construct a fresh object:
```js
const dz = (component, attrs) => ({ __component: component, ...attrs })
```

## `DELETE /api/:plural-api/:id` deletes the whole document

Not one locale — every translation of that document goes with it. There is no
per-locale delete. To remove a single translation, edit the other locales back
instead.

## Draft vs published rows

Every locale is stored as a pair of rows: a draft (`published_at is null`) and a
published one. This is normal, not duplication. `Save` writes the draft;
`Publish` promotes it. Anything reading `status=published` (including the export
script) ignores drafts.

## Localized fields do not fall back to the default locale

`sections`, `heroImage`, `seo` and similar are marked
`pluginOptions.i18n.localized`. A document created for `en` has **no** content for
`de`/`es`/`fr` until each locale row is written explicitly — Strapi returns empty,
not the English value.

## `/upload` only accepts an admin JWT

The Content API token returns 401 on `/upload` and `/upload/files`. Migration
scripts must log in as an admin to get a JWT for uploads, while keeping the
read-only token for content reads.

## Local PostgreSQL for admin speed

The hosted Supabase pooler is ~230 ms RTT in this region and the admin issues
26–44 serial queries per request, which makes the UI unusable. A local PG 17
cluster on port 55432 (`cms/.pgdata`, trust auth) brings the same requests to
2–80 ms. `cms/.env.supabase.bak` holds the original connection string; Supabase
data was copied, never modified.

`PGSSLMODE` must be `disable` for the local cluster and `require` for Supabase.